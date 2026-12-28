import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  atualizarStatusOrcamentoOrg,
  buscarOrcamentoOrg,
  inativarOrcamentoOrg,
  salvarOrcamentoOrg,
} from "@/lib/metrikgraf/orcamentos/repo";
import {
  podeVerCustosMargem,
  resolvePapelVisibilidade,
  sanitizarOrcamentoPorPapel,
} from "@/lib/metrikgraf/orcamentos/visibilidade";
import { OrcamentoStatusEnum } from "@/lib/metrikgraf/validators/orcamentos";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const paramsSchema = z.object({ id: z.string().uuid("ID de orçamento inválido.") });
const quickStatusPatchSchema = z.object({
  status: OrcamentoStatusEnum.optional(),
  ativo: z.boolean().optional(),
  enviadoWhatsappEm: z.string().nullable().optional(),
  revalidar: z.boolean().optional(),
  validadeDias: z.number().int().min(1).max(365).optional(),
});

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const parsedParams = paramsSchema.safeParse(await ctx.params);
  if (!parsedParams.success) {
    return fail("validation_failed", "ID de orçamento inválido.", 422, { requestId });
  }

  const visRole = resolvePapelVisibilidade({
    role: authz.org.role,
    isPlatformAdmin: authz.user.is_platform_admin,
    support: Boolean(authz.user.support),
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  try {
    const supabase = await createClient();
    const record = await buscarOrcamentoOrg(supabase, authz.org.orgId, parsedParams.data.id);
    const sanitized = sanitizarOrcamentoPorPapel({ record, podeVerCustos }, visRole);
    return ok(sanitized, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao consultar orçamento técnico.");
  }
}

export async function PATCH(req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const parsedParams = paramsSchema.safeParse(await ctx.params);
  if (!parsedParams.success) {
    return fail("validation_failed", "ID de orçamento inválido.", 422, { requestId });
  }
  const id = parsedParams.data.id;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail("validation_failed", "Corpo JSON inválido.", 422, { requestId });
  }
  const rawObj = body as Record<string, unknown>;

  const visRole = resolvePapelVisibilidade({
    role: authz.org.role,
    isPlatformAdmin: authz.user.is_platform_admin,
    support: Boolean(authz.user.support),
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  try {
    const supabase = await createClient();

    if (
      !("itens" in rawObj) &&
      ("status" in rawObj ||
        "ativo" in rawObj ||
        "enviadoWhatsappEm" in rawObj ||
        "revalidar" in rawObj)
    ) {
      const quickParsed = quickStatusPatchSchema.safeParse(rawObj);
      if (!quickParsed.success) {
        return fail("validation_failed", "Campos de status inválidos.", 422, { requestId });
      }
      if (quickParsed.data.ativo === false) {
        const mgrCheck = await requireRole("manager", { requestId, resource: "mg_orcamentos" });
        if (!mgrCheck.ok) return mgrCheck.response;
      }

      const record = await atualizarStatusOrcamentoOrg(
        supabase,
        authz.org.orgId,
        id,
        quickParsed.data,
      );

      await audit({
        action:
          quickParsed.data.ativo === false ? "mg.orcamento_inactivated" : "mg.orcamento_saved",
        actorUserId: authz.user.id,
        organizationId: authz.org.orgId,
        resourceType: "mg_orcamentos",
        resourceId: id,
        requestId,
        metadata: {
          status: record.status,
          ativo: record.ativo,
        },
      });

      return ok(sanitizarOrcamentoPorPapel({ record, podeVerCustos }, visRole), { requestId });
    }

    const res = await salvarOrcamentoOrg(
      supabase,
      authz.org.orgId,
      authz.user.id,
      rawObj,
      id,
      { preserveHiddenOverrides: !podeVerCustos },
    );

    await audit({
      action: "mg.orcamento_saved",
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "mg_orcamentos",
      resourceId: res.record.id,
      requestId,
      metadata: {
        created: res.created,
        codigo_exibicao: res.record.codigoExibicao,
      },
    });

    return ok(
      sanitizarOrcamentoPorPapel(
        {
          record: res.record,
          calculated: res.calculated,
          podeVerCustos,
        },
        visRole,
      ),
      { requestId },
    );
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao atualizar orçamento técnico.");
  }
}

export async function DELETE(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const parsedParams = paramsSchema.safeParse(await ctx.params);
  if (!parsedParams.success) {
    return fail("validation_failed", "ID de orçamento inválido.", 422, { requestId });
  }
  const id = parsedParams.data.id;

  try {
    const supabase = await createClient();
    const res = await inativarOrcamentoOrg(supabase, authz.org.orgId, id);

    await audit({
      action: "mg.orcamento_inactivated",
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "mg_orcamentos",
      resourceId: id,
      requestId,
    });

    return ok(res, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao inativar orçamento técnico.");
  }
}
