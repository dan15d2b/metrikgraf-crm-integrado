import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import {
  calcularMetricasFinanceiras,
  type LeadFinanceiro,
} from "@/lib/financeiro/metricas";
import { traduzir } from "@/lib/i18n/dicionario";
import { buscaEmLotes } from "@/lib/supabase/em-lotes";
import { createClient } from "@/lib/supabase/server";
import { FinanceiroClient } from "./_client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Financeiro",
  description:
    "Contas a pagar e receber, fluxo de caixa, documentos fiscais, leitor de boleto PDF e vendas.",
};

interface StageRow {
  id: string;
  pipeline_id: string;
  name: string;
  slug: string;
  position: number;
  color: string | null;
  is_won: boolean;
  is_lost: boolean;
}

interface ContactRow {
  id: string;
  name: string | null;
  display_name: string | null;
  phone_number: string | null;
  email: string | null;
}

export default async function FinanceiroPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "manager")) {
    redirect("/403");
  }

  const t = (texto: string) => traduzir(texto, user.idioma);
  const supabase = await createClient();

  const [stagesRes, leadsRes, orgRes] = await Promise.all([
    supabase
      .from("crm_stages")
      .select("id, pipeline_id, name, slug, position, color, is_won, is_lost")
      .eq("organization_id", activeOrg.orgId)
      .eq("is_archived", false)
      .order("position"),
    supabase
      .from("crm_leads")
      .select(
        "id, title, value_cents, currency, stage_id, pipeline_id, contact_id, status, expected_close_date, created_at, updated_at, stage_changed_at, custom_fields",
      )
      .eq("organization_id", activeOrg.orgId)
      .order("created_at", { ascending: false }),
    supabase
      .from("organizations")
      .select("display_name, legal_name, cnpj")
      .eq("id", activeOrg.orgId)
      .maybeSingle(),
  ]);

  if (stagesRes.error) {
    throw new Error(`Erro ao carregar etapas do funil: ${stagesRes.error.message}`);
  }
  if (leadsRes.error) {
    throw new Error(`Erro ao carregar negócios para métricas: ${leadsRes.error.message}`);
  }
  if (orgRes.error) {
    throw new Error(`Erro ao carregar organização: ${orgRes.error.message}`);
  }

  const stages = (stagesRes.data ?? []) as StageRow[];
  const stagesMap = new Map(stages.map((s) => [s.id, s]));
  const rawLeads = leadsRes.data ?? [];

  const contactIds = [
    ...new Set(
      rawLeads
        .map((l) => l.contact_id)
        .filter((c): c is string => typeof c === "string" && Boolean(c)),
    ),
  ];

  let contactsMap = new Map<string, ContactRow>();
  if (contactIds.length > 0) {
    const { data: contactsData, error: contactsErr } = await buscaEmLotes(contactIds, (lote) =>
      supabase
        .from("contacts")
        .select("id, name, display_name, phone_number, email")
        .eq("organization_id", activeOrg.orgId)
        .in("id", lote),
    );
    if (contactsErr) {
      throw new Error(`Erro ao carregar contatos do financeiro: ${contactsErr.message}`);
    }
    const contatos = (contactsData ?? []) as ContactRow[];
    contactsMap = new Map(contatos.map((c) => [c.id, c]));
  }

  const leadsFinanceiros: LeadFinanceiro[] = rawLeads.map((l) => {
    const stage = stagesMap.get(l.stage_id);
    const contact = l.contact_id ? contactsMap.get(l.contact_id) : null;

    const isWon = stage?.is_won ?? l.status === "won";
    const isLost = stage?.is_lost ?? l.status === "lost";
    const stageName = stage?.name ?? "";
    const isProducao = /produção|retirada|instalação/i.test(stageName);
    const isProposta = /proposta|orçamento|briefing|atendimento/i.test(stageName);

    return {
      id: l.id,
      title: l.title,
      value_cents: l.value_cents,
      currency: l.currency ?? "BRL",
      stage_id: l.stage_id,
      stage_name: stageName,
      stage_slug: stage?.slug,
      is_won: isWon,
      is_lost: isLost,
      is_producao: isProducao,
      is_proposta: isProposta,
      status: l.status,
      expected_close_date: l.expected_close_date,
      created_at: l.created_at,
      updated_at: l.updated_at,
      stage_changed_at: l.stage_changed_at,
      contact_id: l.contact_id,
      contact_name: contact?.display_name || contact?.name || null,
      contact_phone: contact?.phone_number || null,
      custom_fields: l.custom_fields as Record<string, unknown> | null,
    };
  });

  const metricas = calcularMetricasFinanceiras(leadsFinanceiros, new Date());
  const orgRow = (orgRes.data as Record<string, unknown> | null) ?? null;

  return (
    <div className="flex min-h-0 flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Financeiro")}</h1>
        <p className="text-sm text-muted-foreground">
          {t(
            "Contas a pagar e receber, fluxo de caixa, boletos PDF, documentos fiscais e vendas.",
          )}
        </p>
      </header>

      <FinanceiroClient
        metricasIniciais={metricas}
        leads={leadsFinanceiros}
        orgName={activeOrg.name}
        empresaCabecalho={{
          nomeFantasia: String(orgRow?.display_name ?? activeOrg.name),
          razaoSocial: String(orgRow?.legal_name ?? orgRow?.display_name ?? activeOrg.name),
          cnpj: orgRow?.cnpj ? String(orgRow.cnpj) : null,
        }}
      />
    </div>
  );
}
