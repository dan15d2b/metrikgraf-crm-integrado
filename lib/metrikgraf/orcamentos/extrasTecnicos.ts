import { round } from "@/lib/metrikgraf/engine";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type { OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";

export interface PerimetroRealPlanoResult {
  perimetroPorPecaM: number;
  perimetroTotalM: number;
  fatorUsado: number;
  custoCortePerimetro: number;
  resumo: string | null;
}

export const FATOR_CORTE_PERIMETRO_PRESETS = {
  reto: { fator: 1.0, label: "Reto (1,0×)" },
  contorno_simples: { fator: 1.35, label: "Contorno simples (1,35×)" },
  contorno_complexo: { fator: 2.2, label: "Contorno complexo / letras (2,2×)" },
  manual: { fator: 1.0, label: "Manual (m/peça)" },
} as const;

/**
 * Calcula o perímetro real de corte do plano (em metros), considerando
 * recorte de contorno (plotter/router/laser) ou medida manual do vetor.
 */
export function calcularPerimetroRealPlanoM(
  plano: Pick<OrcamentoPlanoDraft, "larguraCm" | "alturaCm" | "cortePerimetroConfig">,
  quantidadeProducao: number,
): PerimetroRealPlanoResult {
  const basePorPecaM = Math.max(0, (plano.larguraCm * 2 + plano.alturaCm * 2) / 100);
  const qty = Math.max(0, quantidadeProducao);
  const cfg = plano.cortePerimetroConfig;

  if (!cfg?.enabled) {
    return {
      perimetroPorPecaM: round(basePorPecaM, 4),
      perimetroTotalM: round(basePorPecaM * qty, 3),
      fatorUsado: 1,
      custoCortePerimetro: 0,
      resumo: null,
    };
  }

  let perimetroPorPecaM = basePorPecaM;
  let fatorUsado = 1;
  let modoLabel = "Reto";

  if (
    cfg.tipoCorte === "manual" &&
    cfg.perimetroManualPorPecaM !== null &&
    cfg.perimetroManualPorPecaM !== undefined &&
    cfg.perimetroManualPorPecaM > 0
  ) {
    perimetroPorPecaM = cfg.perimetroManualPorPecaM;
    fatorUsado = basePorPecaM > 0 ? round(perimetroPorPecaM / basePorPecaM, 2) : 1;
    modoLabel = "Manual";
  } else {
    const preset = FATOR_CORTE_PERIMETRO_PRESETS[cfg.tipoCorte] ?? FATOR_CORTE_PERIMETRO_PRESETS.reto;
    fatorUsado =
      cfg.fatorComplexidade && cfg.fatorComplexidade > 1 && cfg.tipoCorte !== "reto"
        ? cfg.fatorComplexidade
        : preset.fator;
    perimetroPorPecaM = basePorPecaM * fatorUsado;
    modoLabel = preset.label;
  }

  const perimetroTotalM = round(perimetroPorPecaM * qty, 3);
  const taxaM = Math.max(0, Number(cfg.custoMetroLinear ?? 0) || 0);
  const custoCortePerimetro = qty > 0 && taxaM > 0 ? round(perimetroTotalM * taxaM, 2) : 0;

  return {
    perimetroPorPecaM: round(perimetroPorPecaM, 4),
    perimetroTotalM,
    fatorUsado,
    custoCortePerimetro,
    resumo: `Perímetro ${formatNumberBR(perimetroTotalM, 2)} m (${modoLabel})${
      custoCortePerimetro > 0
        ? ` × R$ ${formatNumberBR(taxaM, 2)}/m = R$ ${formatNumberBR(custoCortePerimetro, 2)}`
        : ""
    }`,
  };
}

export interface TintaBrancaUvResult {
  custoTintaBranca: number;
  horasExtrasPassada: number;
  custoRkwExtraPassada: number;
  areaEfetivaM2: number;
  resumo: string | null;
}

export const TINTA_BRANCA_UV_PRESETS = {
  calco_total: { fatorArea: 1.0, fatorVel: 1.5, label: "Calço 100%" },
  seletivo: { fatorArea: 0.45, fatorVel: 1.3, label: "Seletivo 45%" },
  sanduiche_2x: { fatorArea: 2.0, fatorVel: 2.0, label: "Sanduíche 2× (Dupla visão)" },
} as const;

/**
 * Calcula custo extra de Tinta Branca / Calço UV (R$/m²) + tempo adicional de passada UV.
 */
export function calcularTintaBrancaUvPlano(
  plano: Pick<OrcamentoPlanoDraft, "tintaBrancaUvConfig">,
  areaM2Referencia: number,
  horasImpressaoBase: number,
  custoHoraRkw: number,
): TintaBrancaUvResult {
  const cfg = plano.tintaBrancaUvConfig;
  if (!cfg?.enabled || areaM2Referencia <= 0) {
    return {
      custoTintaBranca: 0,
      horasExtrasPassada: 0,
      custoRkwExtraPassada: 0,
      areaEfetivaM2: 0,
      resumo: null,
    };
  }

  const preset =
    TINTA_BRANCA_UV_PRESETS[cfg.modo] ?? TINTA_BRANCA_UV_PRESETS.calco_total;
  const areaEfetivaM2 = round(areaM2Referencia * preset.fatorArea, 3);
  const custoM2 = Math.max(0, Number(cfg.custoM2 ?? 18) || 0);
  const custoTintaBranca = round(areaEfetivaM2 * custoM2, 2);
  const fatorVel = Math.max(1, Math.min(4, Number(cfg.fatorVelocidade || preset.fatorVel)));
  const horasExtrasPassada = round(Math.max(0, horasImpressaoBase) * (fatorVel - 1), 4);
  const custoRkwExtraPassada = round(horasExtrasPassada * Math.max(0, custoHoraRkw), 2);

  return {
    custoTintaBranca,
    horasExtrasPassada,
    custoRkwExtraPassada,
    areaEfetivaM2,
    resumo: `Tinta Branca UV (${preset.label} • ${formatNumberBR(areaEfetivaM2, 2)} m² × R$ ${formatNumberBR(custoM2, 2)}/m²)`,
  };
}

export interface CapaContracapaBlocoResult {
  custoCapa: number;
  custoContracapa: number;
  custoTotal: number;
  resumo: string | null;
}

/**
 * Calcula custo adicional de Capa e/ou Contracapa rígida para Blocos e Talões.
 */
export function calcularCapaContracapaBloco(
  plano: Pick<OrcamentoPlanoDraft, "blocoCapaContracapaConfig">,
  quantidadeBlocos: number,
): CapaContracapaBlocoResult {
  const cfg = plano.blocoCapaContracapaConfig;
  const qty = Math.max(0, quantidadeBlocos);
  if (!cfg || qty <= 0 || (!cfg.incluirCapa && !cfg.incluirContracapa)) {
    return { custoCapa: 0, custoContracapa: 0, custoTotal: 0, resumo: null };
  }

  const custoCapa = cfg.incluirCapa
    ? round(qty * Math.max(0, Number(cfg.custoUnitarioCapa ?? 0) || 0), 2)
    : 0;
  const custoContracapa = cfg.incluirContracapa
    ? round(qty * Math.max(0, Number(cfg.custoUnitarioContracapa ?? 0) || 0), 2)
    : 0;
  const custoTotal = round(custoCapa + custoContracapa, 2);

  const partes: string[] = [];
  if (cfg.incluirCapa) partes.push(cfg.descricaoCapa || "Capa");
  if (cfg.incluirContracapa) partes.push(cfg.descricaoContracapa || "Contracapa");

  return {
    custoCapa,
    custoContracapa,
    custoTotal,
    resumo: `${partes.join(" + ")} (${qty.toLocaleString("pt-BR")} blocos)`,
  };
}
