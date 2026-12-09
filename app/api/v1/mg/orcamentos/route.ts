import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  listarOrcamentosOrg,
  loadOrcamentosContextoOrg,
  salvarOrcamentoOrg,
} from "@/lib/metrikgraf/orcamentos/repo";
import {
  podeVerCustosMargem,
  resolvePapelVisibilidade,
  sanitizarOrcamentoPorPapel,
} from "@/lib/metrikgraf/orcamentos/visibilidade";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const visRole = resolvePapelVisibilidade({
    role: authz.org.role,
    isPlatformAdmin: authz.user.is_platform_admin,
    support: Boolean(authz.user.support),
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  const sp = req.nextUrl.searchParams;
  const includeInactive = sp.get("includeInactive") === "true";
  const status = sp.get("status");
  const leadId = sp.get("lead_id");
  const contactId = sp.get("contact_id");
  const selectedContactId = sp.get("selectedContactId") ?? contactId;
  const selectedConversationId = sp.get("selectedConversationId") ?? sp.get("conversation_id");
  const selectedLeadId = sp.get("selectedLeadId") ?? leadId;

  try {
    const supabase = await createClient();
    const contexto = await loadOrcamentosContextoOrg(supabase, authz.org.orgId, {
      selectedContactId,
      selectedConversationId,
      selectedLeadId,
    });
    const orcamentos = await listarOrcamentosOrg(supabase, authz.org.orgId, {
      includeInactive,
      status,
      leadId,
      contactId,
      minAlertPct: contexto.configFinanceira.margem_minima_alerta_pct,
    });

    const payload = sanitizarOrcamentoPorPapel(
      {
        orcamentos,
        ...contexto,
        podeVerCustos,
      },
      visRole,
    );

    return ok(payload, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao carregar orçamentos técnicos.");
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail("validation_failed", "Corpo JSON inválido.", 422, { requestId });
  }

  const visRole = resolvePapelVisibilidade({
    role: authz.org.role,
    isPlatformAdmin: authz.user.is_platform_admin,
    support: Boolean(authz.user.support),
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  try {
    const supabase = await createClient();
    const res = await salvarOrcamentoOrg(
      supabase,
      authz.org.orgId,
      authz.user.id,
      body as Record<string, unknown>,
      undefined,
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

    const sanitized = sanitizarOrcamentoPorPapel(
      {
        record: res.record,
        calculated: res.calculated,
        podeVerCustos,
      },
      visRole,
    );

    return ok(sanitized, { requestId, status: 201 });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao gravar orçamento técnico.");
  }
}
