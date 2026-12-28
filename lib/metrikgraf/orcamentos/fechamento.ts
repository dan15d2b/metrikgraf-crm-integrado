import { round, type SemaforoMargem } from "@/lib/metrikgraf/engine";

/**
 * Faixas de alerta de margem real sobre venda (padrão da gráfica):
 * - Vermelho (crítico): < 10%
 * - Amarelo (atenção): >= 10% e < 25%
 * - Verde (saudável): >= 25%
 */
export const MARGEM_VERMELHA_LIMITE_PCT = 10;
export const MARGEM_AMARELA_LIMITE_PCT = 25;

export type DescontoTipoOrcamento = "percent" | "valor";

export interface FechamentoFinanceiroInput {
  subtotalItens: number;
  descontoTipo?: DescontoTipoOrcamento | null;
  descontoValor?: number | null;
  acrescimoValor?: number | null;
  freteValor?: number | null;
}

export interface FechamentoFinanceiroResultado {
  subtotalItens: number;
  descontoTipo: DescontoTipoOrcamento;
  descontoValorInput: number;
  descontoValorAplicado: number;
  acrescimoValorAplicado: number;
  subtotalAposDesconto: number;
  freteAplicado: number;
  totalFinal: number;
}

export function avaliarSemaforoMargem(margemRealPct: number): SemaforoMargem {
  if (!Number.isFinite(margemRealPct) || margemRealPct < MARGEM_VERMELHA_LIMITE_PCT) {
    return "coral_abaixo_minimo";
  }
  if (margemRealPct < MARGEM_AMARELA_LIMITE_PCT) {
    return "ambar_atencao";
  }
  return "indigo_saudavel";
}

export function getSemaforoMargemInfo(margemRealPct: number): {
  semaforo: SemaforoMargem;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
} {
  const semaforo = avaliarSemaforoMargem(margemRealPct);
  if (semaforo === "coral_abaixo_minimo") {
    return {
      semaforo,
      label: `Margem crítica (< ${MARGEM_VERMELHA_LIMITE_PCT}%)`,
      shortLabel: "Crítica",
      badgeClass: "border-red-500/40 bg-error-bg text-error-fg",
      dotClass: "bg-red-500",
    };
  }
  if (semaforo === "ambar_atencao") {
    return {
      semaforo,
      label: `Margem atenção (${MARGEM_VERMELHA_LIMITE_PCT}% a ${MARGEM_AMARELA_LIMITE_PCT}%)`,
      shortLabel: "Atenção",
      badgeClass: "border-amber-500/40 bg-warning-bg text-warning-fg",
      dotClass: "bg-amber-500",
    };
  }
  return {
    semaforo,
    label: `Margem saudável (≥ ${MARGEM_AMARELA_LIMITE_PCT}%)`,
    shortLabel: "Saudável",
    badgeClass: "border-emerald-500/40 bg-success-bg text-success-fg",
    dotClass: "bg-emerald-500",
  };
}

/**
 * Fonte única da verdade para o fechamento financeiro do orçamento:
 * Subtotal dos Itens − Desconto (% ou R$) + Acréscimo (R$) + Frete Embutido (R$) = Total Geral.
 *
 * Regra definida para Frete Embutido:
 * - Soma no Total Geral (entra na nota fiscal e sofre incidência de imposto/comissão/taxa).
 * - Nunca é misturado no preço unitário do Item 01 (evita duplicação no PDF e sumiço em multi-itens).
 */
export function calcularFechamentoFinanceiro(
  input: FechamentoFinanceiroInput,
): FechamentoFinanceiroResultado {
  const subtotalItens = round(Math.max(0, Number(input.subtotalItens) || 0), 2);
  const descontoTipo: DescontoTipoOrcamento =
    input.descontoTipo === "valor" ? "valor" : "percent";
  const rawDesc = Math.max(0, Number(input.descontoValor ?? 0) || 0);
  const descontoValorInput =
    descontoTipo === "percent" ? round(Math.min(100, rawDesc), 2) : round(rawDesc, 2);

  const descontoValorAplicado =
    descontoTipo === "percent"
      ? round(subtotalItens * (descontoValorInput / 100), 2)
      : round(Math.min(subtotalItens, descontoValorInput), 2);

  const acrescimoValorAplicado = round(
    Math.max(0, Number(input.acrescimoValor ?? 0) || 0),
    2,
  );
  const subtotalAposDesconto = round(
    Math.max(0, subtotalItens - descontoValorAplicado + acrescimoValorAplicado),
    2,
  );
  const freteAplicado = round(Math.max(0, Number(input.freteValor ?? 0) || 0), 2);
  const totalFinal = round(subtotalAposDesconto + freteAplicado, 2);

  return {
    subtotalItens,
    descontoTipo,
    descontoValorInput,
    descontoValorAplicado,
    acrescimoValorAplicado,
    subtotalAposDesconto,
    freteAplicado,
    totalFinal,
  };
}
