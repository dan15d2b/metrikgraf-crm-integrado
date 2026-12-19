"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  ClipboardList,
  Cpu,
  Wallet,
} from "lucide-react";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { SpotlightCard } from "@/components/metrikgraf/ui/MotionPrimitives";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type { DashboardGraficaResumo } from "@/lib/metrikgraf/relatorios/repo";

export function PainelGraficaCards({ orgId }: { orgId?: string | null }) {
  const t = useT();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["mg-painel-dashboard", orgId ?? "default"],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DashboardGraficaResumo }>("/api/v1/mg/dashboard");
      return res.data;
    },
    refetchInterval: 30_000,
    enabled: orgId === undefined ? true : Boolean(orgId),
  });

  if (isError) {
    return (
      <div
        role="status"
        className="rounded-xl border border-border bg-surface px-4 py-3 text-[13px] text-red-500"
      >
        {extractMgApiError(error, t("Não foi possível carregar os indicadores da gráfica."))}
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-32 rounded-xl border border-border bg-surface p-4 sm:p-5"
          >
            <div className="ds-esqueleto h-4 w-32 rounded-md" />
            <div className="ds-esqueleto mt-4 h-7 w-24 rounded-md" />
            <div className="ds-esqueleto mt-3 h-3.5 w-40 rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  const topMaquinas = data.maquinasOcupacao.slice(0, 3);
  const hasFinanceiro = data.financeiro !== null;
  const gridCols = hasFinanceiro
    ? "grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    : "grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <section aria-label={t("Resumo operacional da gráfica")} className={`crm-stagger-grid grid ${gridCols}`}>
      {/* Card 1: O.S. Ativas */}
      <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
            <ClipboardList className="h-4 w-4 text-primary" />
            <span>{t("O.S. Ativas")}</span>
          </div>
          <Link
            href="/app/producao"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
          >
            {t("Produção")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums">
            {data.ordensServico.ativas}
          </span>
          {data.ordensServico.atrasadas > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-500">
              <AlertTriangle className="h-3 w-3" />
              {data.ordensServico.atrasadas} {t("em atraso")}
            </span>
          ) : (
            <span className="text-xs font-medium text-text-muted">{t("Prazos em dia")}</span>
          )}
        </div>
        <div className="mt-2 text-xs text-text-muted">
          {t("Em produção:")}{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {formatBRL(data.ordensServico.valorEmProducao)}
          </span>
        </div>
      </SpotlightCard>

      {/* Card 2: Máquinas Mais Ocupadas */}
      <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
            <Cpu className="h-4 w-4 text-primary" />
            <span>{t("Máquinas Mais Ocupadas")}</span>
          </div>
          <Link
            href="/app/producao"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
          >
            {t("Ver fila")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {topMaquinas.length === 0 ? (
          <p className="mt-3 text-[13px] text-text-muted">{t("Nenhuma máquina ativa cadastrada.")}</p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {topMaquinas.map((maq) => (
              <li key={maq.id} className="text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{maq.nome}</span>
                  <span className="shrink-0 text-xs tabular-nums text-text-muted">
                    {formatNumberBR(maq.horasAlocadas, 1, 1)}h ({formatNumberBR(maq.ocupacaoPct, 0, 1)}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full w-full origin-left rounded-full bg-primary transition-transform duration-200 ease-out"
                    style={{
                      transform: `scaleX(${Math.min(1, Math.max(0.04, maq.ocupacaoPct / 100))})`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </SpotlightCard>

      {/* Card 3: Orçamentos Aguardando */}
      <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
            <Calculator className="h-4 w-4 text-primary" />
            <span>{t("Orçamentos Aguardando")}</span>
          </div>
          <Link
            href="/app/orcamentos"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
          >
            {t("Orçamentos")}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums">
            {data.orcamentos.emAbertoCount}
          </span>
          <span className="text-[13px] font-semibold text-foreground tabular-nums">
            {formatBRL(data.orcamentos.valorEmAberto)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <span>
            {data.orcamentos.enviadoCount} {t("enviados")} • {data.orcamentos.rascunhoCount}{" "}
            {t("rascunhos")}
          </span>
          {data.alertasEstoque.length > 0 && (
            <Link
              href="/app/estoque"
              className="inline-flex items-center gap-1 font-semibold text-amber-600 hover:underline"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {data.alertasEstoque.length} {t("estoque baixo")}
            </Link>
          )}
        </div>
      </SpotlightCard>

      {/* Card 4: Financeiro & Boletos (exclusivo manager+ — Regra 4a) */}
      {data.financeiro !== null && (
        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div data-testid="painel-grafica-financeiro-card">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
                <Wallet className="h-4 w-4 text-primary" />
                <span>{t("Boletos a Vencer")}</span>
              </div>
              <Link
                href="/app/financeiro"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
              >
                {t("Financeiro")}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                {formatBRL(data.financeiro.saldoMes)}
              </span>
              <span className="text-xs font-medium text-text-muted">
                {t("Margem média:")}{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {formatNumberBR(data.financeiro.margemMediaPct, 1, 1)}%
                </span>
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              {data.financeiro.boletosVencidosCount > 0 ? (
                <span className="font-semibold text-red-500">
                  {data.financeiro.boletosVencidosCount} {t("vencidos")} (
                  {formatBRL(data.financeiro.boletosVencidosValor)})
                </span>
              ) : (
                <span className="text-text-muted">{t("Nenhum boleto vencido")}</span>
              )}
              <span className="text-text-muted">
                7d: {data.financeiro.boletosVencendo7dCount} (
                {formatBRL(data.financeiro.boletosVencendo7dValor)})
              </span>
            </div>
          </div>
        </SpotlightCard>
      )}
    </section>
  );
}
