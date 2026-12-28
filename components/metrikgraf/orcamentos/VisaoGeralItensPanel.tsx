"use client";

import React from "react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type { CalculatedOrcamentoResult } from "@/lib/metrikgraf/orcamentos/calculator";
import type { OrcamentoRecord } from "@/lib/metrikgraf/orcamentos/defaults";
import { getSemaforoMargemInfo } from "@/lib/metrikgraf/orcamentos/fechamento";

interface VisaoGeralItensPanelProps {
  draft: OrcamentoRecord;
  calc: CalculatedOrcamentoResult;
  podeVerCustos: boolean;
  onSelectItem: (idx: number) => void;
  onToggleInclude: (idx: number) => void;
  onDuplicateItem: (idx: number) => void;
  onRemoveItem: (idx: number) => void;
  onAddItem: () => void;
}

export function VisaoGeralItensPanel({
  draft,
  calc,
  podeVerCustos,
  onSelectItem,
  onToggleInclude,
  onDuplicateItem,
  onRemoveItem,
  onAddItem,
}: VisaoGeralItensPanelProps) {
  const includedCount = draft.itens.filter((it) => it.incluirNaProposta !== false).length;
  const semGeral = getSemaforoMargemInfo(calc.margemRealSobreVendaPct);

  const subtotalItens = calc.subtotalItensComTaxas ?? calc.valorVendaAvista ?? 0;
  const descontoAplicado = calc.descontoValorAplicado ?? 0;
  const acrescimoAplicado = calc.acrescimoValorAplicado ?? 0;
  const freteAplicado = calc.freteAplicado ?? 0;

  return (
    <section
      data-testid="visao-geral-itens-panel"
      className="space-y-3 rounded-xl border border-border-strong bg-surface p-3.5 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            Visão Geral dos Itens do Orçamento
          </h3>
          <p className="text-xs text-muted-foreground">
            {includedCount} de {draft.itens.length}{" "}
            {draft.itens.length === 1 ? "item incluído" : "itens incluídos"} na proposta comercial.
            Clique em qualquer linha para abrir a edição técnica.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddItem}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold shadow-2xs transition hover:brightness-95"
          style={{
            backgroundColor: "var(--crm-accent)",
            color: "var(--crm-accent-fg)",
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Novo item
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-elevated text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <th className="w-10 px-2.5 py-2 text-center">Prop.</th>
              <th className="w-12 px-2 py-2 text-center">#</th>
              <th className="px-2.5 py-2">Descrição / Especificação</th>
              <th className="px-2.5 py-2 text-right">Qtd.</th>
              {podeVerCustos && <th className="px-2.5 py-2 text-right">Custo</th>}
              <th className="px-2.5 py-2 text-right">Unitário</th>
              <th className="px-2.5 py-2 text-right">Total Item</th>
              <th className="px-2.5 py-2 text-right">
                {podeVerCustos ? "Margem Real" : "Semáforo"}
              </th>
              <th className="w-28 px-2.5 py-2 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {draft.itens.map((it, idx) => {
              const itCalc = calc.itens[idx];
              const isIncluded = it.incluirNaProposta !== false;
              const vendaItem = itCalc?.valorVendaItemComTaxas ?? 0;
              const unitItem =
                itCalc?.valorUnitarioFinal ??
                (it.quantidade > 0 ? vendaItem / it.quantidade : 0);
              const custoItem = itCalc?.custoTotalItem ?? 0;
              const taxaPagItem = itCalc?.taxaPagamentoAplicadaItemPct ?? calc.taxaPagamentoPct;
              const deducoesItem =
                vendaItem *
                ((calc.impostosAplicadosPct + calc.comissaoAplicadaPct + taxaPagItem) / 100);
              const lucroItem = vendaItem - custoItem - deducoesItem;
              const margemItemPct = vendaItem > 0 ? (lucroItem / vendaItem) * 100 : 0;
              const semItem = getSemaforoMargemInfo(margemItemPct);
              const firstPl = it.planos[0];
              const medidaLabel =
                firstPl && firstPl.larguraCm > 0 && firstPl.alturaCm > 0
                  ? `${formatNumberBR(firstPl.larguraCm, firstPl.larguraCm % 1 === 0 ? 0 : 1)}×${formatNumberBR(firstPl.alturaCm, firstPl.alturaCm % 1 === 0 ? 0 : 1)} cm`
                  : null;
              const subLabel = firstPl?.substratoNome || null;

              return (
                <tr
                  key={it.id}
                  onClick={() => onSelectItem(idx)}
                  className={`cursor-pointer transition-colors hover:bg-surface-elevated ${
                    !isIncluded ? "opacity-55" : "bg-surface"
                  }`}
                >
                  <td
                    className="px-2.5 py-2 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isIncluded}
                      disabled={draft.itens.length <= 1}
                      onChange={() => onToggleInclude(idx)}
                      aria-label={`Incluir item ${idx + 1} na proposta (visão geral)`}
                      className="h-3.5 w-3.5 cursor-pointer accent-[var(--crm-accent)] disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="px-2 py-2 text-center font-mono font-bold text-muted-foreground">
                    {String(idx + 1).padStart(2, "0")}
                  </td>
                  <td className="px-2.5 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-semibold text-foreground ${
                          !isIncluded ? "line-through" : ""
                        }`}
                      >
                        {it.tituloServico.trim() || "Item sem descrição"}
                      </span>
                      {it.ehTerceirizado && (
                        <span className="rounded-md bg-warning-bg px-1.5 py-0.5 text-[10px] font-bold text-warning-fg">
                          Terceirizado
                        </span>
                      )}
                      {it.valorManualOverride !== null && it.valorManualOverride !== undefined && (
                        <span className="rounded-md bg-info-bg px-1.5 py-0.5 text-[10px] font-bold text-info-fg">
                          Preço manual
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {[medidaLabel, subLabel, `${it.prazoDiasUteis}d úteis`]
                        .filter(Boolean)
                        .join(" • ")}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-foreground">
                    {Number(it.quantidade || 0).toLocaleString("pt-BR")} {it.unidadeComercial}
                  </td>
                  {podeVerCustos && (
                    <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-muted-foreground">
                      {formatBRL(custoItem)}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono tabular-nums text-foreground">
                    {formatBRL(unitItem)}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-right font-mono text-[13px] font-bold tabular-nums text-foreground">
                    {formatBRL(vendaItem)}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${semItem.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${semItem.dotClass}`} />
                      {podeVerCustos
                        ? `${formatNumberBR(margemItemPct, 1)}%`
                        : semItem.shortLabel}
                    </span>
                  </td>
                  <td
                    className="whitespace-nowrap px-2.5 py-2 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectItem(idx)}
                        title="Editar este item"
                        aria-label={`Editar item ${idx + 1}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateItem(idx)}
                        title="Duplicar este item"
                        aria-label={`Duplicar item ${idx + 1}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {draft.itens.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRemoveItem(idx)}
                          title="Remover item"
                          aria-label={`Remover item ${idx + 1}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-error-bg text-error-fg transition hover:opacity-85"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Resumo Financeiro Consolidado */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-elevated p-3 md:grid-cols-2">
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Subtotal dos itens incluídos ({includedCount})</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {formatBRL(subtotalItens)}
            </span>
          </div>
          {descontoAplicado > 0 && (
            <div className="flex items-center justify-between text-success-fg">
              <span>
                Desconto{" "}
                {draft.descontoTipo === "percent" && (draft.descontoValor ?? 0) > 0
                  ? `(${formatNumberBR(draft.descontoValor ?? 0, 1)}%)`
                  : "(R$)"}
              </span>
              <span className="font-mono font-semibold tabular-nums">
                − {formatBRL(descontoAplicado)}
              </span>
            </div>
          )}
          {acrescimoAplicado > 0 && (
            <div className="flex items-center justify-between text-foreground">
              <span>Acréscimo</span>
              <span className="font-mono font-semibold tabular-nums">
                + {formatBRL(acrescimoAplicado)}
              </span>
            </div>
          )}
          {freteAplicado > 0 && (
            <div className="flex items-center justify-between text-foreground">
              <span>Frete (embutido na nota)</span>
              <span className="font-mono font-semibold tabular-nums">
                + {formatBRL(freteAplicado)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-1.5 text-sm font-extrabold text-foreground">
            <span>Total Geral da Proposta</span>
            <span className="font-mono tabular-nums" style={{ color: "var(--crm-accent)" }}>
              {formatBRL(calc.valorFinalComTaxas)}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-muted-foreground">Saúde Consolidada da Margem</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${semGeral.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${semGeral.dotClass}`} />
              {semGeral.label}
            </span>
          </div>
          {podeVerCustos ? (
            <div className="grid grid-cols-3 gap-2 border-t border-border pt-2">
              <div>
                <div className="text-[10.5px] text-muted-foreground">Custo Produção</div>
                <div className="font-mono text-xs font-bold tabular-nums text-foreground">
                  {formatBRL(calc.custoTotal)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-muted-foreground">Lucro Líquido</div>
                <div className="font-mono text-xs font-bold tabular-nums text-foreground">
                  {formatBRL(calc.lucroLiquidoReal)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-muted-foreground">Margem Real</div>
                <div className="font-mono text-xs font-extrabold tabular-nums text-foreground">
                  {formatNumberBR(calc.margemRealSobreVendaPct, 2)}%
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Semáforo calculado automaticamente pelo servidor sobre todos os itens incluídos.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
