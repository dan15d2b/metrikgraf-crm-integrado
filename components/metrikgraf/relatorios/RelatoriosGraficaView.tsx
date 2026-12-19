"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Download,
  FileText,
  Filter,
  Package,
  Printer,
  RefreshCw,
  Sliders,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import {
  CountUp,
  PillNav,
  SpotlightCard,
} from "@/components/metrikgraf/ui/MotionPrimitives";
import {
  TREMOR_AXIS_TICK,
  TREMOR_CHART_COLORS,
  TREMOR_GRID_PROPS,
  TREMOR_TOOLTIP_STYLE,
} from "@/components/metrikgraf/ui/TremorPrimitives";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type { RelatoriosGraficaPayload } from "@/lib/metrikgraf/relatorios/repo";

type RelTab = "margem" | "producao" | "estoque" | "rkw" | "financeiro";

function csvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[;"\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function formatDateSafe(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale);
}

export function RelatoriosGraficaView() {
  const t = useT();
  const locale = useTagDeIdioma();

  const [tab, setTab] = useState<RelTab>("margem");
  const [deInput, setDeInput] = useState("");
  const [ateInput, setAteInput] = useState("");
  const [appliedDe, setAppliedDe] = useState("");
  const [appliedAte, setAppliedAte] = useState("");

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<RelatoriosGraficaPayload | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const fetchRelatorios = async () => {
      try {
        const params = new URLSearchParams();
        if (appliedDe) params.set("de", appliedDe);
        if (appliedAte) params.set("ate", appliedAte);
        const qs = params.toString();
        const url = qs ? `/api/v1/mg/relatorios?${qs}` : "/api/v1/mg/relatorios";
        const res = await apiClient.get<{ data: RelatoriosGraficaPayload }>(url);
        if (!cancelled) {
          setData(res.data);
          setErrorMsg(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            extractMgApiError(err, t("Erro ao carregar relatórios executivos da gráfica.")),
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void fetchRelatorios();
    return () => {
      cancelled = true;
    };
  }, [appliedDe, appliedAte, reloadTick, t]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorMsg(null);
    setReloadTick((n) => n + 1);
  }, []);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setAppliedDe(deInput);
    setAppliedAte(ateInput);
    setReloadTick((n) => n + 1);
  };

  const handleResetPeriod = () => {
    setDeInput("");
    setAteInput("");
    setLoading(true);
    setErrorMsg(null);
    setAppliedDe("");
    setAppliedAte("");
    setReloadTick((n) => n + 1);
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    const first = `${now.toISOString().slice(0, 7)}-01`;
    const today = now.toISOString().slice(0, 10);
    setDeInput(first);
    setAteInput(today);
    setLoading(true);
    setErrorMsg(null);
    setAppliedDe(first);
    setAppliedAte(today);
    setReloadTick((n) => n + 1);
  };

  const handleExportCsv = () => {
    if (!data) return;
    let lines: string[] = [];

    if (tab === "margem") {
      lines = [
        [
          t("Orçamento"),
          t("Cliente"),
          t("Vendedor"),
          t("Status"),
          t("Custo"),
          t("Venda"),
          t("Lucro"),
          t("Margem %"),
        ]
          .map(csvCell)
          .join(";"),
        ...data.orcamentosLista.map((o) =>
          [
            o.codigoExibicao,
            o.clienteNome,
            o.vendedorNome,
            o.status,
            o.custoTotal.toFixed(2).replace(".", ","),
            o.valorTotal.toFixed(2).replace(".", ","),
            o.lucroLiquido.toFixed(2).replace(".", ","),
            o.margemPct.toFixed(1).replace(".", ","),
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
    } else if (tab === "producao") {
      lines = [
        [t("O.S."), t("Serviço"), t("Cliente"), t("Etapa"), t("Prazo"), t("Valor Total")]
          .map(csvCell)
          .join(";"),
        ...data.producaoResumo.ordensLista.map((os) =>
          [
            os.codigoExibicao,
            os.tituloServico,
            os.clienteNome,
            os.etapaKanban,
            formatDateSafe(os.prazoEntrega, locale),
            os.valorTotal.toFixed(2).replace(".", ","),
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
    } else if (tab === "estoque") {
      lines = [
        [t("Tipo"), t("Material"), t("Quantidade Consumida"), t("Movimentações"), t("Custo Total")]
          .map(csvCell)
          .join(";"),
        ...data.consumoEstoque.map((c) =>
          [
            c.entidadeTipo,
            c.itemNome,
            c.quantidadeConsumida.toFixed(2).replace(".", ","),
            c.movimentacoesCount,
            c.custoTotal.toFixed(2).replace(".", ","),
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
    } else if (tab === "rkw") {
      lines = [
        [t("Máquina"), t("Categoria"), t("Horas Alocadas"), t("Ocupação %"), t("Custo-Hora Efetivo")]
          .map(csvCell)
          .join(";"),
        ...data.rkwMaquinas.maquinas.map((m) =>
          [
            m.nome,
            m.categoria,
            m.horasAlocadasAtivas.toFixed(1).replace(".", ","),
            m.ocupacaoPct.toFixed(1).replace(".", ","),
            m.custoHoraRkwEfetivo.toFixed(2).replace(".", ","),
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
    } else {
      lines = [
        [
          t("Competência"),
          t("Receber Realizado"),
          t("Pagar Realizado"),
          t("Receber Previsto"),
          t("Pagar Previsto"),
        ]
          .map(csvCell)
          .join(";"),
        ...data.fluxoCaixa.seriesMensal.map((s) =>
          [
            s.competencia,
            s.receberRealizado.toFixed(2).replace(".", ","),
            s.pagarRealizado.toFixed(2).replace(".", ","),
            s.receberPrevisto.toFixed(2).replace(".", ","),
            s.pagarPrevisto.toFixed(2).replace(".", ","),
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
    }

    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio_metrikgraf_${tab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("CSV exportado."));
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5">
      {/* Cabeçalho da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
            {t("Relatórios da Gráfica")}
          </h1>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Rentabilidade comercial, produção em andamento, consumo de estoque, custos RKW e fluxo financeiro")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={triggerReload}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] disabled:opacity-50 sm:text-sm"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          {data && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border-strong)",
                }}
              >
                <Download className="h-4 w-4" />
                {t("Exportar CSV")}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 sm:text-sm"
                style={{
                  backgroundColor: "var(--crm-accent)",
                  color: "var(--crm-accent-fg)",
                }}
              >
                <Printer className="h-4 w-4" />
                {t("Imprimir Relatório")}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Barra de filtro por período */}
      <form
        onSubmit={handleApplyFilter}
        className="flex flex-wrap items-end justify-between gap-2.5 rounded-xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="flex flex-col gap-1">
            <label htmlFor="rel-de" className="text-xs font-semibold text-muted-foreground">
              {t("Período inicial")}
            </label>
            <input
              id="rel-de"
              type="date"
              value={deInput}
              onChange={(e) => setDeInput(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background px-3 text-[13px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="rel-ate" className="text-xs font-semibold text-muted-foreground">
              {t("Período final")}
            </label>
            <input
              id="rel-ate"
              type="date"
              value={ateInput}
              onChange={(e) => setAteInput(e.target.value)}
              className="h-9 rounded-xl border border-border bg-background px-3 text-[13px]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold shadow-xs transition hover:brightness-95 sm:text-sm"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Filter className="h-4 w-4" />
            {t("Filtrar")}
          </button>
          <button
            type="button"
            onClick={handleCurrentMonth}
            className="inline-flex h-9 items-center rounded-xl border border-border px-3.5 text-xs font-semibold hover:bg-muted sm:text-sm"
          >
            {t("Mês atual")}
          </button>
          {(appliedDe || appliedAte) && (
            <button
              type="button"
              onClick={handleResetPeriod}
              className="inline-flex h-9 items-center rounded-xl border border-border px-3.5 text-xs font-semibold hover:bg-muted sm:text-sm"
            >
              {t("Todo o período")}
            </button>
          )}
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-[13px] text-red-600"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={triggerReload}
            className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/10"
          >
            {t("Tentar novamente")}
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl border bg-card p-4 sm:p-5">
              <div className="ds-esqueleto h-4 w-32 rounded-md" />
              <div className="ds-esqueleto mt-4 h-7 w-24 rounded-md" />
              <div className="ds-esqueleto mt-3 h-3.5 w-36 rounded-md" />
            </div>
          ))}
        </div>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("Taxa de Conversão")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                <CountUp value={data.resumoComercial.taxaConversaoPct} decimals={1} suffix="%" />
              </div>
              <div className="mt-1.5 text-xs text-muted-foreground">
                {data.resumoComercial.aprovadosCount} {t("de")}{" "}
                {data.resumoComercial.totalOrcamentos} {t("orçamentos")}
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("Receita Aprovada")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                <CountUp value={data.resumoComercial.faturamentoAprovado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1.5 text-xs text-muted-foreground">
                {t("Convertidos em O.S.:")} {data.resumoComercial.convertidosCount}
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("Lucro Líquido Estimado")}
              </div>
              <div
                className="mt-2 text-2xl font-bold tracking-tight tabular-nums"
                style={{ color: "var(--crm-accent)" }}
              >
                <CountUp value={data.resumoComercial.lucroLiquidoAprovado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1.5 text-xs text-muted-foreground">
                {t("Margem média:")} {formatNumberBR(data.resumoComercial.margemMediaPct, 1, 1)}%
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("Saldo Realizado no Período")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                <CountUp value={data.fluxoCaixa.saldoRealizado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1.5 text-xs text-muted-foreground">
                {data.documentosFiscais.totalCount} {t("documentos emitidos")}
              </div>
            </SpotlightCard>
          </div>

          {/* Navegação por abas */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <PillNav
              value={tab}
              onChange={(v) => setTab(v as RelTab)}
              items={[
                { id: "margem", label: t("Margem & Comercial") },
                { id: "producao", label: t("Produção & O.S.") },
                { id: "estoque", label: t("Consumo de Estoque") },
                { id: "rkw", label: t("Custos RKW & Máquinas") },
                { id: "financeiro", label: t("Financeiro & Fiscal") },
              ]}
            />
          </div>

          {/* Conteúdo das abas */}
          <div
            className="space-y-6 rounded-xl border p-4 shadow-xs sm:p-5"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            {tab === "margem" && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-base font-bold tracking-tight">
                    <TrendingUp className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                    {t("Rentabilidade por Produto / Serviço")}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Produto / Serviço")}</th>
                          <th className="px-4 py-3 text-right">{t("Qtd. Total")}</th>
                          <th className="px-4 py-3 text-right">{t("Custo")}</th>
                          <th className="px-4 py-3 text-right">{t("Venda")}</th>
                          <th className="px-4 py-3 text-right">{t("Lucro")}</th>
                          <th className="px-4 py-3 text-right">{t("Margem %")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.margemPorProduto.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Nenhum orçamento aprovado no período selecionado.")}
                            </td>
                          </tr>
                        ) : (
                          data.margemPorProduto.map((p) => (
                            <tr key={p.produto} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="px-4 py-3 font-semibold">{p.produto}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatNumberBR(p.quantidadeTotal, 0, 2)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatBRL(p.custoTotal)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(p.faturamento)}
                              </td>
                              <td
                                className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold"
                                style={{ color: "var(--crm-accent)" }}
                              >
                                {formatBRL(p.lucroLiquido)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold">
                                {formatNumberBR(p.margemPct, 1, 1)}%
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-base font-bold tracking-tight">
                    {t("Desempenho & Margem por Vendedor")}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Vendedor")}</th>
                          <th className="px-4 py-3 text-right">{t("Orçamentos")}</th>
                          <th className="px-4 py-3 text-right">{t("Aprovados")}</th>
                          <th className="px-4 py-3 text-right">{t("Faturamento")}</th>
                          <th className="px-4 py-3 text-right">{t("Lucro")}</th>
                          <th className="px-4 py-3 text-right">{t("Margem %")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.margemPorVendedor.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Sem dados comerciais registrados ainda.")}
                            </td>
                          </tr>
                        ) : (
                          data.margemPorVendedor.map((v) => (
                            <tr key={v.vendedor} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="px-4 py-3 font-semibold">{v.vendedor}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">{v.totalOrcamentos}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">{v.aprovadosCount}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(v.faturamento)}
                              </td>
                              <td
                                className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold"
                                style={{ color: "var(--crm-accent)" }}
                              >
                                {formatBRL(v.lucroLiquido)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold">
                                {formatNumberBR(v.margemPct, 1, 1)}%
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-base font-bold tracking-tight">
                    {t("Orçamentos no Período")}
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Orçamento")}</th>
                          <th className="px-4 py-3">{t("Cliente")}</th>
                          <th className="px-4 py-3">{t("Vendedor")}</th>
                          <th className="px-4 py-3">{t("Status")}</th>
                          <th className="px-4 py-3 text-right">{t("Custo")}</th>
                          <th className="px-4 py-3 text-right">{t("Venda")}</th>
                          <th className="px-4 py-3 text-right">{t("Lucro")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.orcamentosLista.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Sem dados comerciais registrados ainda.")}
                            </td>
                          </tr>
                        ) : (
                          data.orcamentosLista.map((o) => (
                            <tr key={o.id} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="whitespace-nowrap px-4 py-3 font-mono font-bold">{o.codigoExibicao}</td>
                              <td className="px-4 py-3 font-semibold">{o.clienteNome}</td>
                              <td className="px-4 py-3">{o.vendedorNome}</td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className="inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                                  style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                                >
                                  {o.status}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatBRL(o.custoTotal)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(o.valorTotal)}
                              </td>
                              <td
                                className="whitespace-nowrap px-4 py-3 text-right font-mono font-extrabold"
                                style={{ color: "var(--crm-accent)" }}
                              >
                                {formatBRL(o.lucroLiquido)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "producao" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">{t("Total de O.S.")}</div>
                    <div className="mt-1.5 font-mono text-2xl font-bold">
                      {data.producaoResumo.totalOs}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">{t("O.S. Ativas")}</div>
                    <div className="mt-1.5 font-mono text-2xl font-bold">
                      {data.producaoResumo.ativasCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">{t("Em Atraso")}</div>
                    <div className="mt-1.5 font-mono text-2xl font-bold text-red-500">
                      {data.producaoResumo.atrasadasCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">{t("Entregues")}</div>
                    <div className="mt-1.5 font-mono text-2xl font-bold">
                      {data.producaoResumo.entreguesCount}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[11px] font-semibold uppercase tracking-wider"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor: "var(--crm-border)",
                          color: "var(--crm-text-subtle)",
                        }}
                      >
                        <th className="px-4 py-3">{t("O.S.")}</th>
                        <th className="px-4 py-3">{t("Serviço / Cliente")}</th>
                        <th className="px-4 py-3">{t("Etapa")}</th>
                        <th className="px-4 py-3">{t("Prazo")}</th>
                        <th className="px-4 py-3 text-right">{t("Valor Total")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.producaoResumo.ordensLista.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                            {t("Nenhuma O.S. registrada ainda.")}
                          </td>
                        </tr>
                      ) : (
                        data.producaoResumo.ordensLista.map((os) => (
                          <tr key={os.id} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                            <td className="whitespace-nowrap px-4 py-3 font-mono font-bold">{os.codigoExibicao}</td>
                            <td className="px-4 py-3">
                              <div className="font-semibold">{os.tituloServico}</div>
                              <div className="mt-0.5 text-xs text-muted-foreground">
                                {os.clienteNome}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className="inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                                style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                              >
                                {os.etapaKanban}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className={os.atrasada ? "font-semibold text-red-500" : ""}>
                                {formatDateSafe(os.prazoEntrega, locale)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                              {formatBRL(os.valorTotal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "estoque" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-base font-bold tracking-tight">
                  <Package className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                  {t("Consumo de Substratos e Insumos em O.S.")}
                </div>
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr
                        className="border-b text-[11px] font-semibold uppercase tracking-wider"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor: "var(--crm-border)",
                          color: "var(--crm-text-subtle)",
                        }}
                      >
                        <th className="px-4 py-3">{t("Tipo")}</th>
                        <th className="px-4 py-3">{t("Material")}</th>
                        <th className="px-4 py-3 text-right">{t("Quantidade Consumida")}</th>
                        <th className="px-4 py-3 text-right">{t("Movimentações")}</th>
                        <th className="px-4 py-3 text-right">{t("Custo Total")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.consumoEstoque.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                            {t("Nenhuma baixa de estoque registrada no período.")}
                          </td>
                        </tr>
                      ) : (
                        data.consumoEstoque.map((c, idx) => (
                          <tr key={`${c.entidadeTipo}-${c.itemNome}-${idx}`} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className="inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                                style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                              >
                                {c.entidadeTipo}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-semibold">{c.itemNome}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                              {formatNumberBR(c.quantidadeConsumida, 0, 2)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                              {c.movimentacoesCount}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                              {formatBRL(c.custoTotal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "rkw" && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-base font-bold tracking-tight">
                      <Sliders className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                      {t("Centros de Custo RKW")}
                    </span>
                    <span className="text-[13px] text-muted-foreground">
                      {t("Despesas mensais RKW:")}{" "}
                      <strong className="font-mono text-foreground">
                        {formatBRL(data.rkwMaquinas.totalDespesasMensais)}
                      </strong>
                    </span>
                  </div>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Código")}</th>
                          <th className="px-4 py-3">{t("Centro de Custo")}</th>
                          <th className="px-4 py-3 text-right">{t("Horas/Mês")}</th>
                          <th className="px-4 py-3 text-right">{t("Custo Direto")}</th>
                          <th className="px-4 py-3 text-right">{t("Rateio Indireto")}</th>
                          <th className="px-4 py-3 text-right">{t("Custo-Hora RKW")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rkwMaquinas.centrosCusto.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Nenhum centro de custo RKW ativo cadastrado.")}
                            </td>
                          </tr>
                        ) : (
                          data.rkwMaquinas.centrosCusto.map((cc) => (
                            <tr key={cc.id} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold">{cc.codigo}</td>
                              <td className="px-4 py-3 font-semibold">{cc.nome}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatNumberBR(cc.horasProdutivasMes, 1, 1)}h
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatBRL(cc.custoDiretoMensal)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatBRL(cc.custoIndiretoRateado)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(cc.custoHoraRkwCalculado)}/h
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-base font-bold tracking-tight">
                    <BarChart3 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                    {t("Parque Gráfico & Ocupação Atual")} ({data.rkwMaquinas.maquinas.length})
                  </div>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Máquina")}</th>
                          <th className="px-4 py-3">{t("Categoria")}</th>
                          <th className="px-4 py-3 text-right">{t("Horas Alocadas")}</th>
                          <th className="px-4 py-3 text-right">{t("Ocupação %")}</th>
                          <th className="px-4 py-3 text-right">{t("Custo-Hora Efetivo")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.rkwMaquinas.maquinas.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Nenhuma máquina ativa cadastrada.")}
                            </td>
                          </tr>
                        ) : (
                          data.rkwMaquinas.maquinas.map((m) => (
                            <tr key={m.id} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="px-4 py-3 font-semibold">{m.nome}</td>
                              <td className="px-4 py-3">{m.categoria}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatNumberBR(m.horasAlocadasAtivas, 1, 1)}h
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                                {formatNumberBR(m.ocupacaoPct, 1, 1)}%
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(m.custoHoraRkwEfetivo)}/h
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "financeiro" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">
                      {t("Entradas Realizadas")}
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-bold text-emerald-600">
                      {formatBRL(data.fluxoCaixa.receberRealizado)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">
                      {t("Saídas Realizadas")}
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-bold text-red-500">
                      {formatBRL(data.fluxoCaixa.pagarRealizado)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <div className="text-xs font-semibold text-muted-foreground">
                      {t("Saldo Projetado")}
                    </div>
                    <div className="mt-1.5 font-mono text-xl font-bold">
                      {formatBRL(data.fluxoCaixa.saldoProjetado)}
                    </div>
                  </div>
                </div>

                {data.fluxoCaixa.seriesMensal.length > 0 && (
                  <div className="h-64 w-full rounded-xl border border-border bg-card p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.fluxoCaixa.seriesMensal}
                        margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid {...TREMOR_GRID_PROPS} />
                        <XAxis dataKey="competencia" tickLine={false} axisLine={false} tick={TREMOR_AXIS_TICK} />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          tick={TREMOR_AXIS_TICK}
                          tickFormatter={(v) => `R$ ${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : v}`}
                        />
                        <Tooltip
                          formatter={(val) => [formatBRL(Number(val ?? 0)), ""]}
                          contentStyle={TREMOR_TOOLTIP_STYLE}
                        />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: "12px" }} />
                        <Bar
                          dataKey="receberRealizado"
                          name={t("Receber Realizado")}
                          fill={TREMOR_CHART_COLORS.navy}
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="pagarRealizado"
                          name={t("Pagar Realizado")}
                          fill={TREMOR_CHART_COLORS.slate}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-base font-bold tracking-tight">
                    <FileText className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                    {t("Documentos Fiscais & Boletos Emitidos")} ({data.documentosFiscais.totalCount})
                  </h3>
                  <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr
                          className="border-b text-[11px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--crm-surface-muted)",
                            borderColor: "var(--crm-border)",
                            color: "var(--crm-text-subtle)",
                          }}
                        >
                          <th className="px-4 py-3">{t("Tipo")}</th>
                          <th className="px-4 py-3">{t("Número / Série")}</th>
                          <th className="px-4 py-3">{t("Cliente")}</th>
                          <th className="px-4 py-3">{t("O.S.")}</th>
                          <th className="px-4 py-3">{t("Data")}</th>
                          <th className="px-4 py-3">{t("Status")}</th>
                          <th className="px-4 py-3 text-right">{t("Valor")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.documentosFiscais.recentes.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                              {t("Nenhum documento fiscal emitido no período.")}
                            </td>
                          </tr>
                        ) : (
                          data.documentosFiscais.recentes.map((doc) => (
                            <tr key={doc.id} className="border-t border-border hover:bg-[var(--crm-surface-muted)]/40">
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold uppercase">
                                {doc.tipoDocumento}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold">
                                {doc.numero}/{doc.serie}
                              </td>
                              <td className="px-4 py-3">{doc.clienteNome}</td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono">{doc.osCodigo ?? "—"}</td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {formatDateSafe(doc.criadoEm, locale)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className="inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                                  style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                                >
                                  {doc.status}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                                {formatBRL(doc.valorTotal)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
