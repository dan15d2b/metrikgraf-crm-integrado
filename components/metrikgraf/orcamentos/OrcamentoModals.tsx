"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calculator, Check, Layers, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularSimulacaoMultiQtd,
  type CalculatedOrcamentoResult,
  type CatalogoCalculo,
  type MultiQtdRow,
} from "@/lib/metrikgraf/orcamentos/calculator";
import type { ConfigFinanceiraCompleta, OrcamentoRecord } from "@/lib/metrikgraf/orcamentos/defaults";

/* ============================================================================
 * 1. MODAL MULTI-QTD (SIMULAÇÃO DE TIRAGENS)
 * ========================================================================== */
export function MultiQtdModal({
  open,
  onClose,
  orcamento,
  itemIndex,
  catalog,
  configFinanceira,
  podeVerCustos,
  onApplyQuantidade,
}: {
  open: boolean;
  onClose: () => void;
  orcamento: OrcamentoRecord;
  itemIndex: number;
  catalog: CatalogoCalculo;
  configFinanceira: ConfigFinanceiraCompleta;
  podeVerCustos: boolean;
  onApplyQuantidade: (qtd: number) => void;
}) {
  const t = useT();
  const targetItem = orcamento.itens[itemIndex];
  const baseQty = targetItem?.quantidade ?? 100;
  const defaultList = useMemo(
    () => (baseQty <= 20 ? [1, 2, 3, 5, 10, 20] : [100, 250, 500, 1000, 2500, 5000]),
    [baseQty],
  );
  const [customQuantities, setCustomQuantities] = useState<number[]>(defaultList);
  const [newQty, setNewQty] = useState<number>(baseQty <= 20 ? 15 : 1500);
  const [serverRows, setServerRows] = useState<MultiQtdRow[]>([]);
  const [loadingServer, setLoadingServer] = useState(false);

  const localRows = useMemo(
    () =>
      open && targetItem && podeVerCustos
        ? calcularSimulacaoMultiQtd(
            orcamento,
            itemIndex,
            customQuantities,
            catalog,
            configFinanceira,
          )
        : [],
    [open, targetItem, podeVerCustos, orcamento, itemIndex, customQuantities, catalog, configFinanceira],
  );

  useEffect(() => {
    if (!open || !targetItem || podeVerCustos) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setLoadingServer(true);
      return apiClient
        .post<{ data: { simulacaoMultiQtd?: MultiQtdRow[] } }>("/api/v1/mg/orcamentos/calcular", {
          ...orcamento,
          simularMultiQtd: true,
          multiQtdItemIndex: itemIndex,
          multiQtdQuantities: customQuantities,
        })
        .then((res) => {
          if (!cancelled) {
            const list = res?.data?.simulacaoMultiQtd;
            setServerRows(Array.isArray(list) ? list : []);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            toast.error(extractMgApiError(err, t("Erro ao simular tiragens.")));
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingServer(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [open, targetItem, podeVerCustos, orcamento, itemIndex, customQuantities, t]);

  const rows = podeVerCustos ? localRows : serverRows;

  if (!open || !targetItem) return null;

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className="crm-modal-panel w-full max-w-3xl overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <div>
              <h3 className="text-sm font-bold">{t("Simulação Multi-Quantidade")}</h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {targetItem.tituloServico} — {t("comparativo de ganho de escala por tiragem")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar")}
            className="rounded-lg p-1.5 transition hover:opacity-80"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-40">
              <label
                className="mb-1 block text-[11px] font-semibold"
                style={{ color: "var(--crm-text-subtle)" }}
              >
                {t("Adicionar tiragem")} ({targetItem.unidadeComercial})
              </label>
              <NumericInput
                integer
                min={1}
                value={newQty}
                onValueChange={setNewQty}
                className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (newQty > 0 && !customQuantities.includes(newQty)) {
                  setCustomQuantities((prev) => [...prev, newQty]);
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Incluir Cenário")}
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
            <table className="w-full text-left text-xs">
              <thead>
                <tr
                  className="border-b text-[10.5px] font-bold uppercase"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border)",
                    color: "var(--crm-text-subtle)",
                  }}
                >
                  <th className="px-3.5 py-2.5">{t("Quantidade")}</th>
                  <th className="px-3.5 py-2.5 text-right">{t("Fls / Chapas")}</th>
                  {podeVerCustos && (
                    <th className="px-3.5 py-2.5 text-right">{t("Custo Prod.")}</th>
                  )}
                  <th className="px-3.5 py-2.5 text-right">{t("Valor Unit.")}</th>
                  <th className="px-3.5 py-2.5 text-right">{t("Total Venda")}</th>
                  {podeVerCustos && (
                    <th className="px-3.5 py-2.5 text-right">{t("Margem")}</th>
                  )}
                  <th className="px-3.5 py-2.5 text-right">{t("Ação")}</th>
                </tr>
              </thead>
              <tbody>
                {loadingServer && rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={podeVerCustos ? 7 : 5}
                      className="px-4 py-8 text-center text-xs"
                      style={{ color: "var(--crm-text-subtle)" }}
                    >
                      {t("Calculando cenários de tiragem...")}
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr
                      key={r.quantidade}
                      className="border-b last:border-b-0"
                      style={{
                        borderColor: "var(--crm-border)",
                        backgroundColor: r.isCurrent ? "var(--crm-accent-soft)" : "transparent",
                      }}
                    >
                      <td className="px-3.5 py-2.5 font-mono font-bold tabular-nums">
                        {r.quantidade.toLocaleString("pt-BR")} {targetItem.unidadeComercial}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                        {r.folhasOuChapasEstoque}
                      </td>
                      {podeVerCustos && (
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                          {formatBRL(r.custoTotal)}
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums">
                        {formatBRL(r.valorUnitario)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-extrabold tabular-nums" style={{ color: "var(--crm-accent)" }}>
                        {formatBRL(r.valorVendaTotal)}
                      </td>
                      {podeVerCustos && (
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {formatNumberBR(r.margemRealPct ?? 0, 1, 2)}%
                        </td>
                      )}
                      <td className="px-3.5 py-2.5 text-right">
                        {r.isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: "var(--crm-accent)" }}>
                            <Check className="h-3 w-3" /> {t("Atual")}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onApplyQuantidade(r.quantidade);
                              onClose();
                            }}
                            className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85"
                            style={{
                              borderColor: "var(--crm-accent)",
                              color: "var(--crm-accent)",
                            }}
                          >
                            {t("Aplicar")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. MODAL MEMÓRIA DE CÁLCULO & AUDITORIA RKW (F5 — APENAS MANAGER+)
 * ========================================================================== */
export function MemoriaCalculoModal({
  open,
  onClose,
  orcamento,
  calculado,
  podeVerCustos,
}: {
  open: boolean;
  onClose: () => void;
  orcamento: OrcamentoRecord;
  calculado: CalculatedOrcamentoResult;
  podeVerCustos: boolean;
}) {
  const t = useT();
  if (!open || !podeVerCustos) return null;

  const divisor = Math.max(
    0.05,
    1 -
      (calculado.impostosAplicadosPct +
        calculado.comissaoAplicadaPct +
        calculado.margemConfiguradaPct +
        calculado.taxaPagamentoPct) /
        100,
  );
  const subtotalItens = calculado.subtotalItensComTaxas ?? calculado.valorCalculadoComTaxas;
  const descontoAplicado = calculado.descontoValorAplicado ?? 0;
  const acrescimoAplicado = calculado.acrescimoValorAplicado ?? 0;
  const freteAplicado = calculado.freteAplicado ?? 0;

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className="crm-modal-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <div>
              <h3 className="text-sm font-bold">
                {t("Memória de Cálculo Auditável (RKW & Mark-up Divisor)")}
              </h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Orçamento")} {orcamento.codigoExibicao} • {orcamento.cliente.nomeRazao}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar")}
            className="rounded-lg p-1.5"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          <div
            className="rounded-xl border p-4"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <div className="font-bold uppercase tracking-wide text-[10.5px]" style={{ color: "var(--crm-accent)" }}>
              {t("Equação de Fechamento (Mark-up Divisor)")}
            </div>
            <div className="mt-1.5 font-mono text-xs">
              {t("Preço Base")} = {t("Custo")} ({formatBRL(calculado.custoTotal)}) ÷ [1 − ({t("Impostos")}{" "}
              {formatNumberBR(calculado.impostosAplicadosPct, 1, 2)}% + {t("Comissão")}{" "}
              {formatNumberBR(calculado.comissaoAplicadaPct, 1, 2)}% + {t("Margem")}{" "}
              {formatNumberBR(calculado.margemConfiguradaPct, 1, 2)}% + {t("Taxa")}{" "}
              {formatNumberBR(calculado.taxaPagamentoPct, 1, 2)}%)] ={" "}
              <strong>{formatBRL(calculado.custoTotal)} ÷ {formatNumberBR(divisor, 4, 4)}</strong> ={" "}
              <strong>{formatBRL(subtotalItens)}</strong>
            </div>
            {(descontoAplicado > 0 || acrescimoAplicado > 0 || freteAplicado > 0) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px]">
                <span>Subtotal Itens: <strong>{formatBRL(subtotalItens)}</strong></span>
                {descontoAplicado > 0 && (
                  <span className="text-error-fg">
                    Desconto{calculado.descontoTipo === "percent" ? ` (${formatNumberBR(calculado.descontoValorInput ?? 0, 1)}%)` : ""}:{" "}
                    <strong>−{formatBRL(descontoAplicado)}</strong>
                  </span>
                )}
                {acrescimoAplicado > 0 && (
                  <span>Acréscimo: <strong>+{formatBRL(acrescimoAplicado)}</strong></span>
                )}
                {freteAplicado > 0 && (
                  <span>Frete (embutido na nota): <strong>+{formatBRL(freteAplicado)}</strong></span>
                )}
                <span>Total Final: <strong>{formatBRL(calculado.valorFinalComTaxas)}</strong></span>
              </div>
            )}
            <div className="mt-1.5 font-mono text-[11.5px]" style={{ color: "var(--crm-text-muted)" }}>
              Lucro Líquido Real (após impostos, comissão, taxa e repasse do frete):{" "}
              <strong>{formatBRL(calculado.lucroLiquidoReal)}</strong> ({formatNumberBR(calculado.margemRealSobreVendaPct, 2, 2)}%)
            </div>
            {calculado.hasTotalManualOverride && (
              <div className="mt-2 font-semibold" style={{ color: "var(--crm-amber-fg)" }}>
                {t("Override Manual de Fechamento ativo")}:{" "}
                {formatBRL(calculado.valorFinalComTaxas)} →{" "}
                {t("Margem Líquida Real")}:{" "}
                {formatNumberBR(calculado.margemRealSobreVendaPct, 2, 2)}%.
              </div>
            )}
          </div>

          {calculado.itens.map((it, idx) => (
            <div
              key={it.itemId}
              className="overflow-hidden rounded-xl border"
              style={{ borderColor: "var(--crm-border)" }}
            >
              <div
                className="flex items-center justify-between border-b px-4 py-2.5"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <span className="font-bold">
                  {t("Item")} {String(idx + 1).padStart(2, "0")}: {it.tituloServico} ({it.quantidade}{" "}
                  {it.unidadeComercial})
                </span>
                <span className="font-mono font-bold">
                  {t("Custo")} {formatBRL(it.custoTotalItem)} → {t("Venda")} {formatBRL(it.valorVendaItemComTaxas)}
                </span>
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[10px] uppercase" style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}>
                    <th className="px-3.5 py-2">{t("Componente")}</th>
                    <th className="px-3.5 py-2">{t("Parâmetros & Cálculo")}</th>
                    <th className="px-3.5 py-2 text-right">{t("Custo")}</th>
                    <th className="px-3.5 py-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {it.rkwRows.map((row) => (
                    <tr key={row.componente} className="border-b last:border-b-0" style={{ borderColor: "var(--crm-border)" }}>
                      <td className="px-3.5 py-2 font-bold">
                        {row.componente}
                        {row.override && (
                          <span
                            className="ml-1.5 rounded-md px-1.5 py-0.5 text-[9.5px]"
                            style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                          >
                            {t("Manual")}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2" style={{ color: "var(--crm-text-muted)" }}>
                        {row.detalhe}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold tabular-nums">
                        {formatBRL(row.custo)}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono tabular-nums" style={{ color: "var(--crm-text-subtle)" }}>
                        {row.pct}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {calculado.overridesDetectados.length > 0 && (
            <div
              className="rounded-xl border p-4"
              style={{
                backgroundColor: "var(--crm-amber-soft)",
                borderColor: "var(--crm-amber)",
                color: "var(--crm-amber-fg)",
              }}
            >
              <div className="mb-2 flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4" />
                {t("Intervenções Manuais Rastreadas")} ({calculado.overridesDetectados.length})
              </div>
              <div className="space-y-1 text-[11px]">
                {calculado.overridesDetectados.map((ov, i) => (
                  <div key={`${ov.escopo}-${ov.campo}-${i}`}>
                    <strong>{ov.escopo}</strong> • {ov.campo}: Auto{" "}
                    <span className="font-mono">{ov.valorAutomatico}</span> → {t("Manual")}{" "}
                    <strong className="font-mono">{ov.valorManual}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
