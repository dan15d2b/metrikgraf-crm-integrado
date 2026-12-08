import { clamp, round } from "./math";

/** Modalidades de pagamento aceitas pela tabela de taxas da empresa. */
export type FormaPagamentoTipo = "Dinheiro" | "Pix" | "CartaoDebito" | "CartaoCredito";

/** Semáforo visual sem cor verde (regra oficial do Design System). */
export type SemaforoMargem = "indigo_saudavel" | "ambar_atencao" | "coral_abaixo_minimo";

/** Hierarquia de configuração financeira em 3 níveis: Tela > Tipo Orçamento > Global. */
export interface ConfigFinanceiraHierarquia {
  margemGlobalPct: number;
  margemMinimaAlertaPct: number;
  impostosGlobalPct: number;
  comissaoGlobalPct?: number;
  taxaPixPct: number;
  taxaDinheiroPct: number;
  taxaDebitoPct: number;
  taxasCreditoParcelasPct: Record<number, number>;
  margemTipoOrcamentoPct?: number | null;
  impostosTipoOrcamentoPct?: number | null;
  margemTelaOverridePct?: number | null;
  impostosTelaOverridePct?: number | null;
  comissaoTelaOverridePct?: number | null;
  taxaFinTelaOverridePct?: number | null;
}

/** Resultado detalhado da formação de preço por Mark-up Divisor. */
export interface ResultadoPrecificacao {
  custoMaterialTotal: number;
  custoMaquinaRkwTotal: number;
  custoAcabamentosTotal: number;
  custoInstalacaoTotal: number;
  custoProducaoTotal: number;
  impostosAplicadosPct: number;
  comissaoAplicadaPct: number;
  margemAplicadaPct: number;
  taxaPagamentoAplicadaPct: number;
  valorVendaAvista: number;
  valorVendaFinalComTaxas: number;
  valorUnitarioFinal: number;
  numeroParcelas: number;
  valorParcela: number;
  lucroLiquidoReal: number;
  margemRealSobreVendaPct: number;
  semaforoMargem: SemaforoMargem;
}

/** Calcula preço de venda total a partir do preço unitário editado pelo operador. */
export function calcularVendaPorUnitario(precoUnitario: number, quantidade: number): number {
  const qtd = Math.max(1, quantidade);
  return round(Math.max(0, precoUnitario) * qtd, 2);
}

/** Calcula preço de venda total a partir da Margem Real (M.REAL %) editada pelo operador. */
export function calcularVendaPorMargemReal(params: {
  custoProducaoTotal: number;
  margemRealDesejadaPct: number;
  impostosPct: number;
  comissaoPct?: number;
  taxaFinPct?: number;
}): number {
  const com = params.comissaoPct ?? 0;
  const fin = params.taxaFinPct ?? 0;
  const divisor = Math.max(
    0.05,
    1 - (params.impostosPct + com + fin + params.margemRealDesejadaPct) / 100
  );
  return round(Math.max(0, params.custoProducaoTotal) / divisor, 2);
}

/**
 * Calcula preço de venda final usando Mark-up Divisor (margem líquida real sobre a venda),
 * respeitando a hierarquia em 3 níveis e classificando o semáforo sem cor verde.
 */
export function calcularPrecoFinal(params: {
  quantidadeItem: number;
  custoMaterial: number;
  custoMaquinaRkw: number;
  custoAcabamentos: number;
  custoInstalacao: number;
  config: ConfigFinanceiraHierarquia;
  formaPagamento: FormaPagamentoTipo;
  parcelasCredito?: number;
}): ResultadoPrecificacao {
  const qtd = Math.max(1, params.quantidadeItem);
  const { config, formaPagamento } = params;

  const margemPct =
    config.margemTelaOverridePct ?? config.margemTipoOrcamentoPct ?? config.margemGlobalPct;
  const impostosPct =
    config.impostosTelaOverridePct ?? config.impostosTipoOrcamentoPct ?? config.impostosGlobalPct;
  const comissaoPct = config.comissaoTelaOverridePct ?? config.comissaoGlobalPct ?? 0;

  const numParcelas = formaPagamento === "CartaoCredito" ? clamp(params.parcelasCredito ?? 1, 1, 12) : 1;

  let taxaPagamentoPct = 0;
  if (config.taxaFinTelaOverridePct !== null && config.taxaFinTelaOverridePct !== undefined) {
    taxaPagamentoPct = Math.max(0, config.taxaFinTelaOverridePct);
  } else {
    switch (formaPagamento) {
      case "Dinheiro":
        taxaPagamentoPct = config.taxaDinheiroPct;
        break;
      case "Pix":
        taxaPagamentoPct = config.taxaPixPct;
        break;
      case "CartaoDebito":
        taxaPagamentoPct = config.taxaDebitoPct;
        break;
      case "CartaoCredito":
        taxaPagamentoPct = config.taxasCreditoParcelasPct[numParcelas] ?? 0;
        break;
    }
  }

  const custoProducao = round(
    params.custoMaterial + params.custoMaquinaRkw + params.custoAcabamentos + params.custoInstalacao,
    2
  );

  const divisorBase = Math.max(0.05, 1 - (impostosPct + comissaoPct + margemPct) / 100);
  const valorAvista = round(custoProducao / divisorBase, 2);

  const divisorComTaxa = Math.max(0.05, 1 - (impostosPct + comissaoPct + margemPct + taxaPagamentoPct) / 100);
  const valorFinal = round(custoProducao / divisorComTaxa, 2);

  const valorUnitario = round(valorFinal / qtd, 4);
  const valorParcela = round(valorFinal / numParcelas, 2);

  const deducoes = valorFinal * ((impostosPct + comissaoPct + taxaPagamentoPct) / 100);
  const lucroLiquido = round(valorFinal - custoProducao - deducoes, 2);
  const margemRealPct = valorFinal > 0 ? round((lucroLiquido / valorFinal) * 100, 2) : 0;

  const semaforo: SemaforoMargem =
    margemRealPct < config.margemMinimaAlertaPct
      ? "coral_abaixo_minimo"
      : margemRealPct < config.margemMinimaAlertaPct + 8
        ? "ambar_atencao"
        : "indigo_saudavel";

  return {
    custoMaterialTotal: round(params.custoMaterial, 2),
    custoMaquinaRkwTotal: round(params.custoMaquinaRkw, 2),
    custoAcabamentosTotal: round(params.custoAcabamentos, 2),
    custoInstalacaoTotal: round(params.custoInstalacao, 2),
    custoProducaoTotal: custoProducao,
    impostosAplicadosPct: impostosPct,
    comissaoAplicadaPct: comissaoPct,
    margemAplicadaPct: margemPct,
    taxaPagamentoAplicadaPct: taxaPagamentoPct,
    valorVendaAvista: valorAvista,
    valorVendaFinalComTaxas: valorFinal,
    valorUnitarioFinal: valorUnitario,
    numeroParcelas: numParcelas,
    valorParcela,
    lucroLiquidoReal: lucroLiquido,
    margemRealSobreVendaPct: margemRealPct,
    semaforoMargem: semaforo,
  };
}
