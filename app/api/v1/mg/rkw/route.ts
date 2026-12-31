import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  importarModeloRkwOrg,
  inativarCentroRkwOrg,
  inativarDespesaRkwOrg,
  listarEstadoRkwOrg,
  reprocessarRkwOrg,
  salvarCentroRkwOrg,
  salvarConfigFinanceiraOrg,
  salvarDespesaRkwOrg,
  salvarIntegracaoRkwOrg,
  vincularMaquinaRkwOrg,
} from "@/lib/metrikgraf/rkw/repo";
import {
  CentroCustoRkwSchema,
  DespesaMensalRkwSchema,
  MaquinaRkwVinculoSchema,
  ReprocessarRkwSchema,
} from "@/lib/metrikgraf/validators/rkw";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CondicaoPagamentoPatchSchema = z.object({
  id: z.string().trim().min(1).max(60),
  nome: z.string().trim().min(1).max(120),
  forma_pagamento: z.string().trim().min(1).max(40),
  parcelas: z.number().int().min(1).max(24).default(1),
  taxa_fin_pct: z.number().finite().min(0).max(50),
  padrao: z.boolean().optional(),
});

const ConfigFinanceiraPatchSchema = z.object({
  margem_lucro_padrao_pct: z.number().finite().min(0).max(95).optional(),
  margem_minima_alerta_pct: z.number().finite().min(0).max(95).optional(),
  impostos_padrao_pct: z.number().finite().min(0).max(60).optional(),
  comissao_padrao_pct: z.number().finite().min(0).max(50).optional(),
  taxa_pix_pct: z.number().finite().min(0).max(30).optional(),
  taxa_dinheiro_pct: z.number().finite().min(0).max(30).optional(),
  taxa_debito_pct: z.number().finite().min(0).max(30).optional(),
  taxas_credito_parcelas_json: z.record(z.string(), z.number().finite().min(0).max(40)).optional(),
  condicoes_pagamento_json: z.array(CondicaoPagamentoPatchSchema).max(30).optional(),
  custo_hora_homem_padrao: z.number().finite().min(0).max(5000).optional(),
  alerta_vencimento_dias: z.number().int().min(0).max(60).optional(),
});

const RkwIntegracaoPatchSchema = z.object({
  incluir_folha_funcionarios: z.boolean().optional(),
  incluir_imobilizado: z.boolean().optional(),
  cenario_ativo: z.enum(["real", "ms1", "ms2"]).optional(),
  ms1_pct: z.number().finite().min(-80).max(300).optional(),
  ms2_pct: z.number().finite().min(-80).max(300).optional(),
});

const RkwPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_centro"),
    id: z.string().optional(),
    payload: CentroCustoRkwSchema,
  }),
  z.object({
    action: z.literal("delete_centro"),
    id: z.string().uuid("ID de centro RKW inválido."),
  }),
  z.object({
    action: z.literal("save_despesa"),
    id: z.string().optional(),
    payload: DespesaMensalRkwSchema,
  }),
  z.object({
    action: z.literal("delete_despesa"),
    id: z.string().uuid("ID de despesa RKW inválido."),
  }),
  z.object({
    action: z.literal("vincular_maquina"),
    maquinaId: z.string().uuid("ID de máquina inválido."),
    payload: MaquinaRkwVinculoSchema,
  }),
  z.object({
    action: z.literal("reprocessar"),
    payload: ReprocessarRkwSchema.optional(),
  }),
  z.object({
    action: z.literal("importar_modelo"),
  }),
  z.object({
    action: z.literal("save_config_financeira"),
    payload: ConfigFinanceiraPatchSchema,
  }),
  z.object({
    action: z.literal("save_rkw_integracao"),
    payload: RkwIntegracaoPatchSchema,
  }),
]);

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw" });
  if (!authz.ok) return authz.response;

  const includeInactive = req.nextUrl.searchParams.get("includeInactive") === "true";

  try {
    const supabase = await createClient();
    const state = await listarEstadoRkwOrg(supabase, authz.org.orgId, includeInactive);
    return ok(state, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao carregar Mapa RKW.");
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw" });
  if (!authz.ok) return authz.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = RkwPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail("validation_failed", parsed.error.issues[0]?.message ?? "Payload RKW inválido.", 422, {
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
      case "save_centro": {
        const { record, created } = await salvarCentroRkwOrg(supabase, orgId, {
          ...body.payload,
          id: body.id,
        });
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_rkw_centros_custo",
          resourceId: record.id,
          requestId,
          metadata: { tipo: "centro", codigo: record.codigo, operacao: created ? "create" : "update" },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_centro": {
        const record = await inativarCentroRkwOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_rkw_centros_custo",
          resourceId: record.id,
          requestId,
          metadata: { tipo: "centro", operacao: "inactivate" },
        });
        return ok({ id: record.id, ativo: false }, { requestId });
      }

      case "save_despesa": {
        const { record, created } = await salvarDespesaRkwOrg(supabase, orgId, {
          ...body.payload,
          id: body.id,
        });
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_rkw_despesas_mensais",
          resourceId: record.id,
          requestId,
          metadata: { tipo: "despesa", operacao: created ? "create" : "update" },
        });
        return ok(record, { requestId, status: created ? 201 : 200 });
      }

      case "delete_despesa": {
        await inativarDespesaRkwOrg(supabase, orgId, body.id);
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_rkw_despesas_mensais",
          resourceId: body.id,
          requestId,
          metadata: { tipo: "despesa", operacao: "hard_delete" },
        });
        return ok({ id: body.id, deleted: true, ativo: false }, { requestId });
      }

      case "vincular_maquina": {
        const record = await vincularMaquinaRkwOrg(supabase, orgId, body.maquinaId, body.payload);
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_maquinas",
          resourceId: record.id,
          requestId,
          metadata: { tipo: "vinculo_maquina", custo_hora_rkw_efetivo: record.custo_hora_rkw_efetivo },
        });
        return ok(record, { requestId });
      }

      case "reprocessar": {
        const result = await reprocessarRkwOrg(supabase, orgId, {
          userId,
          observacao: body.payload?.observacao,
        });
        void audit({
          action: "mg.rkw_reprocessed",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_rkw_historico_versoes",
          resourceId: result.versao.id,
          requestId,
          metadata: {
            versao_numero: result.versao.versao_numero,
            total_despesas_mensais: result.versao.total_despesas_mensais,
            custo_hora_medio_parque: result.versao.custo_hora_medio_parque,
          },
        });
        return ok(result, { requestId });
      }

      case "importar_modelo": {
        const seedRes = await importarModeloRkwOrg(supabase, orgId);
        const state = await listarEstadoRkwOrg(supabase, orgId, false);
        if (seedRes.seeded) {
          void audit({
            action: "mg.rkw_updated",
            actorUserId: userId,
            organizationId: orgId,
            resourceType: "mg_rkw_centros_custo",
            resourceId: null,
            requestId,
            metadata: { tipo: "importar_modelo", ...seedRes },
          });
        }
        return ok({ ...seedRes, state }, { requestId });
      }

      case "save_config_financeira": {
        const p = body.payload;
        const creditMap: Record<number, number> | undefined = p.taxas_credito_parcelas_json
          ? Object.entries(p.taxas_credito_parcelas_json).reduce<Record<number, number>>(
              (acc, [rawKey, val]) => {
                const installment = Number(rawKey);
                if (Number.isInteger(installment) && installment >= 1 && installment <= 12) {
                  acc[installment] = val;
                }
                return acc;
              },
              {},
            )
          : undefined;
        const saved = await salvarConfigFinanceiraOrg(supabase, orgId, {
          margem_lucro_padrao_pct: p.margem_lucro_padrao_pct,
          margem_minima_alerta_pct: p.margem_minima_alerta_pct,
          impostos_padrao_pct: p.impostos_padrao_pct,
          comissao_padrao_pct: p.comissao_padrao_pct,
          taxa_pix_pct: p.taxa_pix_pct,
          taxa_dinheiro_pct: p.taxa_dinheiro_pct,
          taxa_debito_pct: p.taxa_debito_pct,
          taxas_credito_parcelas_json: creditMap,
          condicoes_pagamento_json: p.condicoes_pagamento_json,
          custo_hora_homem_padrao: p.custo_hora_homem_padrao,
          alerta_vencimento_dias: p.alerta_vencimento_dias,
        });
        void audit({
          action: "mg.config_financeira_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_config_financeira",
          resourceId: orgId,
          requestId,
          metadata: {
            margem_lucro_padrao_pct: saved.margem_lucro_padrao_pct,
            impostos_padrao_pct: saved.impostos_padrao_pct,
          },
        });
        return ok(saved, { requestId });
      }

      case "save_rkw_integracao": {
        const saved = await salvarIntegracaoRkwOrg(supabase, orgId, body.payload);
        void audit({
          action: "mg.rkw_updated",
          actorUserId: userId,
          organizationId: orgId,
          resourceType: "mg_config_financeira",
          resourceId: orgId,
          requestId,
          metadata: {
            tipo: "rkw_integracao",
            ...saved,
          },
        });
        const state = await listarEstadoRkwOrg(supabase, orgId, false);
        return ok({ rkwIntegracao: saved, state }, { requestId });
      }
    }
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao processar ação RKW.");
  }
}
