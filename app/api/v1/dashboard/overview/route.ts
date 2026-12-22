import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  montarDashboardOverview,
  type DashboardPeriodo,
  type FinanceiroRowLite,
  type LeadRowLite,
  type OrcamentoRowLite,
  type OsRowLite,
} from "@/lib/dashboard/overview";
import { existeConexaoDeLeitura } from "@/lib/plataformas-de-anuncio/credenciais-de-leitura";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const PeriodoSchema = z
  .enum(["mes_atual", "mes_anterior", "ultimos_30d", "trimestre", "ano"])
  .default("mes_atual");

function extrairNomeClienteSnapshot(raw: unknown): string {
  if (!raw) return "Cliente";
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return "Cliente";
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }
  const nome = obj?.nomeRazao ?? obj?.nome ?? obj?.razaoSocial;
  return typeof nome === "string" && nome.trim() ? nome.trim() : "Cliente";
}

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", {
    requestId,
    resource: "dashboard_overview",
  });
  if (!authz.ok) return authz.response;

  const rawPeriodo = req.nextUrl.searchParams.get("periodo") ?? undefined;
  const parsedPeriodo = PeriodoSchema.safeParse(rawPeriodo);
  if (!parsedPeriodo.success) {
    return fail("validation_failed", "Período inválido.", 422, { requestId });
  }
  const periodo: DashboardPeriodo = parsedPeriodo.data;

  const orgId = authz.org.orgId;
  const supabase = await createClient();
  const admin = createAdminClient();

  // Busca últimos ~14 meses para cobrir comparativo anual + série mensal de 6 meses
  const inicioHistorico = new Date();
  inicioHistorico.setMonth(inicioHistorico.getMonth() - 14);
  const corteIso = inicioHistorico.toISOString();

  try {
    const [orcRes, osRes, finRes, leadsRes, metaConn, orgRow] = await Promise.all([
      supabase
        .from("mg_orcamentos")
        .select("id, status, valor_total, custo_total, lucro_liquido, created_at")
        .eq("organization_id", orgId)
        .eq("ativo", true)
        .gte("created_at", corteIso)
        .order("created_at", { ascending: false })
        .limit(4000),
      supabase
        .from("mg_ordens_servico")
        .select(
          "id, codigo_exibicao, titulo_servico, cliente_snapshot_json, etapa_kanban, prazo_entrega, valor_total, created_at, updated_at",
        )
        .eq("organization_id", orgId)
        .eq("ativo", true)
        .order("created_at", { ascending: false })
        .limit(3000),
      supabase
        .from("mg_financeiro_lancamentos")
        .select(
          "id, tipo, status, valor_bruto, valor_liquido, data_emissao, data_vencimento, pago_em",
        )
        .eq("organization_id", orgId)
        .order("data_vencimento", { ascending: false })
        .limit(4000),
      supabase
        .from("crm_leads")
        .select("id, source, created_at")
        .eq("organization_id", orgId)
        .gte("created_at", corteIso)
        .order("created_at", { ascending: false })
        .limit(4000),
      existeConexaoDeLeitura(admin, orgId, "meta_ads").catch(() => ({
        conectada: false as const,
      })),
      admin
        .from("organizations")
        .select("settings")
        .eq("id", orgId)
        .maybeSingle(),
    ]);

    const orcamentos: OrcamentoRowLite[] = (orcRes.data ?? []) as unknown as OrcamentoRowLite[];
    const ordens: OsRowLite[] = ((osRes.data ?? []) as Array<Record<string, unknown>>).map(
      (o) => ({
        id: String(o.id ?? ""),
        codigo_exibicao: o.codigo_exibicao ? String(o.codigo_exibicao) : null,
        titulo_servico: o.titulo_servico ? String(o.titulo_servico) : null,
        cliente_nome: extrairNomeClienteSnapshot(o.cliente_snapshot_json),
        etapa_kanban: o.etapa_kanban ? String(o.etapa_kanban) : null,
        prazo_entrega: o.prazo_entrega ? String(o.prazo_entrega) : null,
        valor_total: (o.valor_total as number | string | null) ?? 0,
        created_at: o.created_at ? String(o.created_at) : null,
        updated_at: o.updated_at ? String(o.updated_at) : null,
      }),
    );
    const lancamentos: FinanceiroRowLite[] = (finRes.data ?? []) as unknown as FinanceiroRowLite[];
    const leads: LeadRowLite[] = (leadsRes.data ?? []) as unknown as LeadRowLite[];

    const settings = ((orgRow.data as { settings?: Record<string, unknown> } | null)?.settings ??
      {}) as Record<string, unknown>;
    const googleAdsCfg = (settings.google_ads ?? null) as Record<string, unknown> | null;
    const googleConectado = Boolean(
      googleAdsCfg &&
        typeof googleAdsCfg.customer_id === "string" &&
        googleAdsCfg.customer_id.trim().length > 0,
    );

    const payload = montarDashboardOverview({
      periodo,
      orcamentos,
      ordens,
      lancamentos,
      leads,
      metaConectado: Boolean(metaConn.conectada),
      googleConectado,
    });

    return ok(payload, { requestId });
  } catch (err) {
    return fail(
      "internal_error",
      err instanceof Error ? err.message : "Erro ao carregar dados da Dashboard.",
      500,
      { requestId },
    );
  }
}
