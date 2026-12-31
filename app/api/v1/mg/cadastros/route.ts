import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  importarPresetsOrg,
  inativarAcabamentoOrg,
  inativarFormulaOrg,
  inativarMaquinaOrg,
  inativarSubstratoOrg,
  listarCadastrosCompletoOrg,
  salvarAcabamentoOrg,
  salvarFormulaOrg,
  salvarMaquinaOrg,
  salvarSubstratoOrg,
} from "@/lib/metrikgraf/cadastros/repo";
import { importarLoteZeniteOrg, ZeniteImportBatchSchema } from "@/lib/metrikgraf/importador/repo";
import {
  podeVerCustosMargem,
  resolvePapelVisibilidade,
  sanitizarOrcamentoPorPapel,
} from "@/lib/metrikgraf/orcamentos/visibilidade";
import {
  FinishSchema,
  FormulaSchema,
  MachineSchema,
  SubstrateSchema,
} from "@/lib/metrikgraf/validators/cadastros";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const IdFieldSchema = z.object({
  id: z.string().optional(),
});

const CadastrosPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_maquina"),
    id: z.string().optional(),
    payload: MachineSchema.and(IdFieldSchema),
  }),
  z.object({
    action: z.literal("delete_maquina"),
    id: z.string().uuid("ID de máquina inválido."),
  }),
  z.object({
    action: z.literal("save_substrato"),
    id: z.string().optional(),
    payload: SubstrateSchema.and(IdFieldSchema),
  }),
  z.object({
    action: z.literal("delete_substrato"),
    id: z.string().uuid("ID de substrato inválido."),
  }),
  z.object({
    action: z.literal("save_acabamento"),
    id: z.string().optional(),
    payload: FinishSchema.and(IdFieldSchema),
  }),
  z.object({
    action: z.literal("delete_acabamento"),
    id: z.string().uuid("ID de acabamento inválido."),
  }),
  z.object({
    action: z.literal("save_formula"),
    id: z.string().optional(),
    payload: FormulaSchema.and(IdFieldSchema),
  }),
  z.object({
    action: z.literal("delete_formula"),
    id: z.string().uuid("ID de fórmula inválido."),
  }),
  z.object({
    action: z.literal("importar_presets"),
    entidade: z.enum(["maquina", "substrato", "acabamento"]),
    codigos: z.array(z.string().min(1)).max(250).optional(),
  }),
  z.object({
    action: z.literal("importar_zenite"),
    payload: ZeniteImportBatchSchema,
  }),
]);

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_cadastros" });
  if (!authz.ok) return authz.response;

  const visRole = resolvePapelVisibilidade({
    role: authz.org.role,
    isPlatformAdmin: authz.user.is_platform_admin,
    support: authz.user.support,
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  const includeInactive = req.nextUrl.searchParams.get("includeInactive") === "true";

  try {
    const supabase = await createClient();
    const [data, fornRes] = await Promise.all([
      listarCadastrosCompletoOrg(supabase, authz.org.orgId, includeInactive),
      supabase
        .from("mg_fornecedores")
        .select("id, nome_fantasia, razao_social")
        .eq("organization_id", authz.org.orgId)
        .eq("ativo", true)
        .order("nome_fantasia", { ascending: true })
        .limit(300),
    ]);
    const fornecedores = (fornRes.error ? [] : (fornRes.data ?? [])).map((f) => ({
      id: String(f.id),
      nome: String(f.nome_fantasia || f.razao_social || "Fornecedor"),
    }));
    const fullData = { ...data, fornecedores };
    const payload = podeVerCustos
      ? fullData
      : {
          ...sanitizarOrcamentoPorPapel(
            {
              ...fullData,
              centrosCustoRkw: [],
            },
            visRole,
          ),
          fornecedores,
          centrosCustoRkw: [],
        };
    return ok(payload, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao carregar cadastros técnicos.");
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_cadastros" });
  if (!authz.ok) return authz.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = CadastrosPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail("validation_failed", parsed.error.issues[0]?.message ?? "Payload inválido.", 422, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const userId = authz.user.id;
  const body = parsed.data;

  try {
    switch (body.action) {
      case "save_maquina": {
        const { record, created } = await salvarMaquinaOrg(supabase, orgId, {
          ...body.payload,
          id: body.id ?? body.payload.id,
        });
        void audit({
          action: created ? "mg.cadastro_created" : "mg.cadastro_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_maquinas",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "maquina", categoria: record.categoria },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_maquina": {
        const record = await inativarMaquinaOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.cadastro_inactivated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_maquinas",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "maquina" },
        });
        return ok({ id: record.id, ativo: false }, { requestId });
      }

      case "save_substrato": {
        const { record, created } = await salvarSubstratoOrg(supabase, orgId, {
          ...body.payload,
          id: body.id ?? body.payload.id,
        });
        void audit({
          action: created ? "mg.cadastro_created" : "mg.cadastro_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_substratos",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "substrato", categoria: record.categoria },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_substrato": {
        const record = await inativarSubstratoOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.cadastro_inactivated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_substratos",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "substrato" },
        });
        return ok({ id: record.id, ativo: false }, { requestId });
      }

      case "save_acabamento": {
        const { record, created } = await salvarAcabamentoOrg(supabase, orgId, {
          ...body.payload,
          id: body.id ?? body.payload.id,
        });
        void audit({
          action: created ? "mg.cadastro_created" : "mg.cadastro_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_acabamentos",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "acabamento", categoria: record.categoria },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_acabamento": {
        const record = await inativarAcabamentoOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.cadastro_inactivated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_acabamentos",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "acabamento" },
        });
        return ok({ id: record.id, ativo: false }, { requestId });
      }

      case "save_formula": {
        const { record, created } = await salvarFormulaOrg(supabase, orgId, {
          ...body.payload,
          id: body.id ?? body.payload.id,
        });
        void audit({
          action: created ? "mg.cadastro_created" : "mg.cadastro_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_formulas",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "formula", codigo: record.codigo, versao: record.versao },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_formula": {
        const record = await inativarFormulaOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.cadastro_inactivated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_formulas",
          resourceId: record.id,
          requestId,
          metadata: { entidade: "formula" },
        });
        return ok({ id: record.id, ativo: false }, { requestId });
      }

      case "importar_presets": {
        const result = await importarPresetsOrg(supabase, orgId, body.entidade, body.codigos);
        void audit({
          action: "mg.presets_imported",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_catalogo_presets",
          resourceId: null,
          requestId,
          metadata: result,
        });
        return ok(result, { requestId, status: 201 });
      }

      case "importar_zenite": {
        const summary = await importarLoteZeniteOrg(supabase, orgId, body.payload);
        void audit({
          action: "mg.presets_imported",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_maquinas",
          resourceId: null,
          requestId,
          metadata: { origem: "zenite_csv", ...summary },
        });
        return ok(summary, { requestId, status: 201 });
      }
    }
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao salvar cadastro técnico.");
  }
}
