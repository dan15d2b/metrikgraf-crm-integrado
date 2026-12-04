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
    <div className="space-y-4">
      {/* Barra de filtro por período */}
      <form
        onSubmit={handleApplyFilter}
        className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border p-3.5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="rel-de" className="text-[11px] font-semibold text-muted-foreground">
              {t("Período inicial")}
            </label>
            <input
              id="rel-de"
              type="date"
              value={deInput}
              onChange={(e) => setDeInput(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="rel-ate" className="text-[11px] font-semibold text-muted-foreground">
              {t("Período final")}
            </label>
            <input
              id="rel-ate"
              type="date"
              value={ateInput}
              onChange={(e) => setAteInput(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Filter className="h-3.5 w-3.5" />
            {t("Filtrar")}
          </button>
          <button
            type="button"
            onClick={handleCurrentMonth}
            className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
          >
            {t("Mês atual")}
          </button>
          {(appliedDe || appliedAte) && (
            <button
              type="button"
              onClick={handleResetPeriod}
              className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
            >
              {t("Todo o período")}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("Atualizar")}
        </button>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-600"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={triggerReload}
            className="rounded-md border border-red-500/40 px-2.5 py-1 font-semibold hover:bg-red-500/10"
          >
            {t("Tentar novamente")}
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl border bg-card p-4">
              <div className="ds-esqueleto h-3.5 w-28 rounded" />
              <div className="ds-esqueleto mt-4 h-7 w-24 rounded" />
              <div className="ds-esqueleto mt-3 h-3 w-36 rounded" />
            </div>
          ))}
        </div>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SpotlightCard className="rounded-2xl border p-4">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("Taxa de Conversão")}
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                <CountUp value={data.resumoComercial.taxaConversaoPct} decimals={1} suffix="%" />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {data.resumoComercial.aprovadosCount} {t("de")}{" "}
                {data.resumoComercial.totalOrcamentos} {t("orçamentos")}
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-2xl border p-4">
              <div className="text-[11px] font-semibold text-muted-foreground">
                {t("Receita Aprovada")}
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                <CountUp value={data.resumoComercial.faturamentoAprovado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {t("Convertidos em O.S.:")} {data.resumoComercial.convertidosCount}
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-2xl border p-4">
              <div className="text-[11px] font-semibold text-muted-foreground">
                {t("Lucro Líquido Estimado")}
              </div>
              <div
                className="mt-1 font-mono text-2xl font-extrabold tabular-nums"
                style={{ color: "var(--crm-accent)" }}
              >
                <CountUp value={data.resumoComercial.lucroLiquidoAprovado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {t("Margem média:")} {formatNumberBR(data.resumoComercial.margemMediaPct, 1, 1)}%
              </div>
            </SpotlightCard>

            <SpotlightCard className="rounded-2xl border p-4">
              <div className="text-[11px] font-semibold text-muted-foreground">
                {t("Saldo Realizado no Período")}
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums">
                <CountUp value={data.fluxoCaixa.saldoRealizado} prefix="R$ " decimals={2} />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                {data.documentosFiscais.totalCount} {t("documentos emitidos")}
              </div>
            </SpotlightCard>
          </div>

          {/* Navegação e exportação */}
          <div className="flex flex-wrap items-center justify-between gap-2">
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

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border-strong)",
                }}
              >
                <Download className="h-3.5 w-3.5" />
                {t("Exportar CSV")}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: "var(--crm-accent)",
                  color: "var(--crm-accent-fg)",
                }}
              >
                <Printer className="h-3.5 w-3.5" />
                {t("Imprimir Relatório")}
              </button>
            </div>
          </div>

          {/* Conteúdo das abas */}
          <div
            className="space-y-6 overflow-x-auto rounded-2xl border p-4"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            {tab === "margem" && (
              <div className="space-y-6">
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <TrendingUp className="h-4 w-4" />
                    {t("Rentabilidade por Produto / Serviço")}
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Produto / Serviço")}</th>
                        <th className="py-2 pr-3 text-right">{t("Qtd. Total")}</th>
                        <th className="py-2 pr-3 text-right">{t("Custo")}</th>
                        <th className="py-2 pr-3 text-right">{t("Venda")}</th>
                        <th className="py-2 pr-3 text-right">{t("Lucro")}</th>
                        <th className="py-2 text-right">{t("Margem %")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.margemPorProduto.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-muted-foreground">
                            {t("Nenhum orçamento aprovado no período selecionado.")}
                          </td>
                        </tr>
                      ) : (
                        data.margemPorProduto.map((p) => (
                          <tr key={p.produto} className="border-t border-border">
                            <td className="py-2 pr-3 font-semibold">{p.produto}</td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatNumberBR(p.quantidadeTotal, 0, 2)}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatBRL(p.custoTotal)}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-bold">
                              {formatBRL(p.faturamento)}
                            </td>
                            <td
                              className="py-2 pr-3 text-right font-mono font-bold"
                              style={{ color: "var(--crm-accent)" }}
                            >
                              {formatBRL(p.lucroLiquido)}
                            </td>
                            <td className="py-2 text-right font-mono">
                              {formatNumberBR(p.margemPct, 1, 1)}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("Desempenho & Margem por Vendedor")}
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Vendedor")}</th>
                        <th className="py-2 pr-3 text-right">{t("Orçamentos")}</th>
                        <th className="py-2 pr-3 text-right">{t("Aprovados")}</th>
                        <th className="py-2 pr-3 text-right">{t("Faturamento")}</th>
                        <th className="py-2 pr-3 text-right">{t("Lucro")}</th>
                        <th className="py-2 text-right">{t("Margem %")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.margemPorVendedor.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-muted-foreground">
                            {t("Sem dados comerciais registrados ainda.")}
                          </td>
                        </tr>
                      ) : (
                        data.margemPorVendedor.map((v) => (
                          <tr key={v.vendedor} className="border-t border-border">
                            <td className="py-2 pr-3 font-semibold">{v.vendedor}</td>
                            <td className="py-2 pr-3 text-right font-mono">{v.totalOrcamentos}</td>
                            <td className="py-2 pr-3 text-right font-mono">{v.aprovadosCount}</td>
                            <td className="py-2 pr-3 text-right font-mono font-bold">
                              {formatBRL(v.faturamento)}
                            </td>
                            <td
                              className="py-2 pr-3 text-right font-mono font-bold"
                              style={{ color: "var(--crm-accent)" }}
                            >
                              {formatBRL(v.lucroLiquido)}
                            </td>
                            <td className="py-2 text-right font-mono">
                              {formatNumberBR(v.margemPct, 1, 1)}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t("Orçamentos no Período")}
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Orçamento")}</th>
                        <th className="py-2 pr-3">{t("Cliente")}</th>
                        <th className="py-2 pr-3">{t("Vendedor")}</th>
                        <th className="py-2 pr-3">{t("Status")}</th>
                        <th className="py-2 pr-3 text-right">{t("Custo")}</th>
                        <th className="py-2 pr-3 text-right">{t("Venda")}</th>
                        <th className="py-2 text-right">{t("Lucro")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.orcamentosLista.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-muted-foreground">
                            {t("Sem dados comerciais registrados ainda.")}
                          </td>
                        </tr>
                      ) : (
                        data.orcamentosLista.map((o) => (
                          <tr key={o.id} className="border-t border-border">
                            <td className="py-2 pr-3 font-mono font-bold">{o.codigoExibicao}</td>
                            <td className="py-2 pr-3 font-semibold">{o.clienteNome}</td>
                            <td className="py-2 pr-3">{o.vendedorNome}</td>
                            <td className="py-2 pr-3 font-mono text-[10.5px] uppercase">
                              {o.status}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatBRL(o.custoTotal)}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-bold">
                              {formatBRL(o.valorTotal)}
                            </td>
                            <td
                              className="py-2 text-right font-mono font-extrabold"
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
            )}

            {tab === "producao" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">{t("Total de O.S.")}</div>
                    <div className="mt-1 font-mono text-xl font-bold">
                      {data.producaoResumo.totalOs}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">{t("O.S. Ativas")}</div>
                    <div className="mt-1 font-mono text-xl font-bold">
                      {data.producaoResumo.ativasCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">{t("Em Atraso")}</div>
                    <div className="mt-1 font-mono text-xl font-bold text-red-500">
                      {data.producaoResumo.atrasadasCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">{t("Entregues")}</div>
                    <div className="mt-1 font-mono text-xl font-bold">
                      {data.producaoResumo.entreguesCount}
                    </div>
                  </div>
                </div>

                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                      <th className="py-2 pr-3">{t("O.S.")}</th>
                      <th className="py-2 pr-3">{t("Serviço / Cliente")}</th>
                      <th className="py-2 pr-3">{t("Etapa")}</th>
                      <th className="py-2 pr-3">{t("Prazo")}</th>
                      <th className="py-2 text-right">{t("Valor Total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.producaoResumo.ordensLista.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-muted-foreground">
                          {t("Nenhuma O.S. registrada ainda.")}
                        </td>
                      </tr>
                    ) : (
                      data.producaoResumo.ordensLista.map((os) => (
                        <tr key={os.id} className="border-t border-border">
                          <td className="py-2 pr-3 font-mono font-bold">{os.codigoExibicao}</td>
                          <td className="py-2 pr-3">
                            <div className="font-semibold">{os.tituloServico}</div>
                            <div className="text-[10.5px] text-muted-foreground">
                              {os.clienteNome}
                            </div>
                          </td>
                          <td className="py-2 pr-3 font-mono text-[10.5px] uppercase">
                            {os.etapaKanban}
                          </td>
                          <td className="py-2 pr-3">
                            <span className={os.atrasada ? "font-semibold text-red-500" : ""}>
                              {formatDateSafe(os.prazoEntrega, locale)}
                            </span>
                          </td>
                          <td className="py-2 text-right font-mono font-bold">
                            {formatBRL(os.valorTotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "estoque" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Package className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                  {t("Consumo de Substratos, Insumos e Retalhos em O.S.")}
                </div>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                      <th className="py-2 pr-3">{t("Tipo")}</th>
                      <th className="py-2 pr-3">{t("Material")}</th>
                      <th className="py-2 pr-3 text-right">{t("Quantidade Consumida")}</th>
                      <th className="py-2 pr-3 text-right">{t("Movimentações")}</th>
                      <th className="py-2 text-right">{t("Custo Total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.consumoEstoque.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-muted-foreground">
                          {t("Nenhuma baixa de estoque registrada no período.")}
                        </td>
                      </tr>
                    ) : (
                      data.consumoEstoque.map((c, idx) => (
                        <tr key={`${c.entidadeTipo}-${c.itemNome}-${idx}`} className="border-t border-border">
                          <td className="py-2 pr-3 font-mono text-[10.5px] uppercase">
                            {c.entidadeTipo}
                          </td>
                          <td className="py-2 pr-3 font-semibold">{c.itemNome}</td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {formatNumberBR(c.quantidadeConsumida, 0, 2)}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {c.movimentacoesCount}
                          </td>
                          <td className="py-2 text-right font-mono font-bold">
                            {formatBRL(c.custoTotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "rkw" && (
              <div className="space-y-6">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-bold">
                      <Sliders className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                      {t("Centros de Custo RKW")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t("Despesas mensais RKW:")}{" "}
                      <strong className="font-mono text-foreground">
                        {formatBRL(data.rkwMaquinas.totalDespesasMensais)}
                      </strong>
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Código")}</th>
                        <th className="py-2 pr-3">{t("Centro de Custo")}</th>
                        <th className="py-2 pr-3 text-right">{t("Horas/Mês")}</th>
                        <th className="py-2 pr-3 text-right">{t("Custo Direto")}</th>
                        <th className="py-2 pr-3 text-right">{t("Rateio Indireto")}</th>
                        <th className="py-2 text-right">{t("Custo-Hora RKW")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rkwMaquinas.centrosCusto.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-muted-foreground">
                            {t("Nenhum centro de custo RKW ativo cadastrado.")}
                          </td>
                        </tr>
                      ) : (
                        data.rkwMaquinas.centrosCusto.map((cc) => (
                          <tr key={cc.id} className="border-t border-border">
                            <td className="py-2 pr-3 font-mono">{cc.codigo}</td>
                            <td className="py-2 pr-3 font-semibold">{cc.nome}</td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatNumberBR(cc.horasProdutivasMes, 1, 1)}h
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatBRL(cc.custoDiretoMensal)}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatBRL(cc.custoIndiretoRateado)}
                            </td>
                            <td className="py-2 text-right font-mono font-bold">
                              {formatBRL(cc.custoHoraRkwCalculado)}/h
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs font-bold">
                    <BarChart3 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                    {t("Parque Gráfico & Ocupação Atual")} ({data.rkwMaquinas.maquinas.length})
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Máquina")}</th>
                        <th className="py-2 pr-3">{t("Categoria")}</th>
                        <th className="py-2 pr-3 text-right">{t("Horas Alocadas")}</th>
                        <th className="py-2 pr-3 text-right">{t("Ocupação %")}</th>
                        <th className="py-2 text-right">{t("Custo-Hora Efetivo")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rkwMaquinas.maquinas.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-muted-foreground">
                            {t("Nenhuma máquina ativa cadastrada.")}
                          </td>
                        </tr>
                      ) : (
                        data.rkwMaquinas.maquinas.map((m) => (
                          <tr key={m.id} className="border-t border-border">
                            <td className="py-2 pr-3 font-semibold">{m.nome}</td>
                            <td className="py-2 pr-3">{m.categoria}</td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatNumberBR(m.horasAlocadasAtivas, 1, 1)}h
                            </td>
                            <td className="py-2 pr-3 text-right font-mono">
                              {formatNumberBR(m.ocupacaoPct, 1, 1)}%
                            </td>
                            <td className="py-2 text-right font-mono font-bold">
                              {formatBRL(m.custoHoraRkwEfetivo)}/h
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "financeiro" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">
                      {t("Entradas Realizadas")}
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-emerald-600">
                      {formatBRL(data.fluxoCaixa.receberRealizado)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">
                      {t("Saídas Realizadas")}
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-red-500">
                      {formatBRL(data.fluxoCaixa.pagarRealizado)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <div className="text-[11px] text-muted-foreground">
                      {t("Saldo Projetado")}
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold">
                      {formatBRL(data.fluxoCaixa.saldoProjetado)}
                    </div>
                  </div>
                </div>

                {data.fluxoCaixa.seriesMensal.length > 0 && (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.fluxoCaixa.seriesMensal}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis dataKey="competencia" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar
                          dataKey="receberRealizado"
                          name={t("Receber Realizado")}
                          fill="#10b981"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="pagarRealizado"
                          name={t("Pagar Realizado")}
                          fill="#ef4444"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    {t("Documentos Fiscais & Boletos Emitidos")} ({data.documentosFiscais.totalCount})
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10.5px] uppercase text-muted-foreground">
                        <th className="py-2 pr-3">{t("Tipo")}</th>
                        <th className="py-2 pr-3">{t("Número / Série")}</th>
                        <th className="py-2 pr-3">{t("Cliente")}</th>
                        <th className="py-2 pr-3">{t("O.S.")}</th>
                        <th className="py-2 pr-3">{t("Data")}</th>
                        <th className="py-2 pr-3">{t("Status")}</th>
                        <th className="py-2 text-right">{t("Valor")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.documentosFiscais.recentes.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-muted-foreground">
                            {t("Nenhum documento fiscal emitido no período.")}
                          </td>
                        </tr>
                      ) : (
                        data.documentosFiscais.recentes.map((doc) => (
                          <tr key={doc.id} className="border-t border-border">
                            <td className="py-2 pr-3 font-mono text-[10.5px] uppercase">
                              {doc.tipoDocumento}
                            </td>
                            <td className="py-2 pr-3 font-mono font-semibold">
                              {doc.numero}/{doc.serie}
                            </td>
                            <td className="py-2 pr-3">{doc.clienteNome}</td>
                            <td className="py-2 pr-3 font-mono">{doc.osCodigo ?? "—"}</td>
                            <td className="py-2 pr-3">
                              {formatDateSafe(doc.criadoEm, locale)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[10.5px] uppercase">
                              {doc.status}
                            </td>
                            <td className="py-2 text-right font-mono font-bold">
                              {formatBRL(doc.valorTotal)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
