import {
  calcularEstruturaMetalon,
  calcularNestingBobina,
  calcularNestingChapaAcm,
  calcularNestingMultiPlanoChapa,
  type RateioPlanoSubstrato,
  type ResultadoEstruturaMetalon,
  type ResultadoNestingBobina,
  type ResultadoNestingChapaAcm,
} from "@/lib/metrikgraf/engine";
import type {
  ChapaAcmUiConfig,
  PainelVisualInput,
} from "@/lib/metrikgraf/orcamentos/calculator";

export interface EstruturaMetalonUiConfig {
  enabled: boolean;
  perfilLarguraMm: number;
  perfilAlturaMm: number;
  profundidadeCm: number;
  espacamentoVerticalMaxCm: number;
  montantesOverride: number | null;
  custoPorBarra: number;
  pesoPorMetroKg: number;
  /** Recuo por lado (cm) para quadro vestir dentro de bandeja ACM. */
  recuoPerimetralCm?: number;
}

export interface PainelVisualTelemetry {
  grossWCm: number;
  grossHCm: number;
  cutLabel: string;
  cutParts: number;
  cutWCm: number;
  cutHCm: number;
  feedWCm: number;
  feedHCm: number;
  cols: number;
  rows: number;
  effectiveUp: number;
  rotated: boolean;
  pieceDrawWCm: number;
  pieceDrawHCm: number;
  utilPct: number;
  retalhoPct: number;
  aparaPct: number;
  netMachineSheets: number;
  grossMachineSheets: number;
  fullStockSheets: number;
  bobinaRes?: ResultadoNestingBobina;
  chapaRes?: ResultadoNestingChapaAcm;
  rateioMultiPlano?: RateioPlanoSubstrato[];
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

const DEFAULT_CHAPA_CFG: ChapaAcmUiConfig = {
  tipoServico: "bandeja_acm",
  fatiamentoModo: "automatico",
  colunasManuais: 3,
  linhasManuais: 1,
  dobraUniforme: true,
  dobraSuperiorCm: 3.5,
  dobraInferiorCm: 3.5,
  dobraEsquerdaCm: 3.5,
  dobraDireitaCm: 3.5,
  retornoDobraCm: 0,
  juntaDilatacaoCm: 1.0,
  profundidadeTotemCm: 25,
  facesTotem: 2,
  diametroFresaMm: 6,
  distanciaEntrePecasMm: 12,
  margemBordaChapaMm: 15,
};

/**
 * Calcula estrutura metálica (Metalon + montantes verticais + barras 6m) de forma pura
 * para uso tanto em componentes cliente quanto em módulos de servidor (ex.: O.S.).
 */
export function computarEstruturaMetalon(
  larguraCm: number,
  alturaCm: number,
  quantidade: number,
  config: EstruturaMetalonUiConfig,
  defaultRecuoCm = 0,
): ResultadoEstruturaMetalon {
  return calcularEstruturaMetalon({
    larguraCm,
    alturaCm,
    profundidadeCm: config.profundidadeCm,
    recuoPerimetralCm: config.recuoPerimetralCm ?? defaultRecuoCm,
    perfilLarguraMm: config.perfilLarguraMm,
    perfilAlturaMm: config.perfilAlturaMm,
    espacamentoVerticalMaxCm: config.espacamentoVerticalMaxCm,
    espacamentoHorizontalMaxCm: 120,
    montantesVerticaisOverride: config.montantesOverride,
    comprimentoBarraEstoqueCm: 600,
    kerfSerraMm: 2,
    quantidadeEstruturas: quantidade,
    custoPorBarra: config.custoPorBarra,
    pesoPorMetroKg: config.pesoPorMetroKg,
  });
}

/**
 * Calcula telemetria de corte, imposição e nesting 2D para exibição visual e snapshot de O.S.
 */
export function calcularTelemetriaPainelVisual(
  input: PainelVisualInput,
  cutMode: "auto" | "manual",
  manualCutParts: number,
  manualCutWCm: number,
  manualCutHCm: number,
  rotatedManual: boolean,
  chapaConfig?: ChapaAcmUiConfig,
): PainelVisualTelemetry {
  const bleedCm = Math.max(0, input.bleedMm) / 10;
  const grossWCm = round2(Math.max(0.5, input.comercialWidthCm) + bleedCm * 2);
  const grossHCm = round2(Math.max(0.5, input.comercialHeightCm) + bleedCm * 2);
  const pages = Math.max(1, input.paginasOuVias);
  const qty = Math.max(1, input.tiragem);

  if (input.substratoTipo === "bobina") {
    const sobraExtraW = Math.max(0, Number(input.sobraLarguraExtraCm ?? 0) || 0);
    const sobraExtraH = Math.max(0, Number(input.sobraAlturaExtraCm ?? 0) || 0);
    const pecaBobinaW = round2(Math.max(0.5, input.comercialWidthCm) + sobraExtraW);
    const pecaBobinaH = round2(Math.max(0.5, input.comercialHeightCm) + sobraExtraH);
    const grossBobinaW = round2(pecaBobinaW + bleedCm * 2);
    const grossBobinaH = round2(pecaBobinaH + bleedCm * 2);
    const bobRes = calcularNestingBobina({
      larguraPecaCm: pecaBobinaW,
      alturaPecaCm: pecaBobinaH,
      sangriaMm: input.bleedMm,
      quantidade: qty * pages,
      bocaBobinaCm: input.stockWidthCm,
      margemLateralMm: input.margemLateralBobinaMm ?? 10,
      espacamentoPecasMm: input.espacamentoPecasBobinaMm ?? 0,
      sobreposicaoEmendaMm: Math.round((input.larguraSoldaCm ?? 1) * 10),
      perdaInicialMetros: input.acertoBobinaMetros ?? 0.4,
      rotacaoModo: input.bobinaRotacaoModo ?? (rotatedManual ? "90" : "auto"),
      ajustarNaBocaUtil: !input.confirmarEmendaBobina,
    });
    const aparaPct = round1(Math.max(2, (2 / Math.max(10, input.stockWidthCm)) * 100));
    const retalhoPct = round1(Math.max(0, 100 - bobRes.aproveitamentoBocaPct - aparaPct));
    const sobraTag = input.sobraResumo ? ` • ${input.sobraResumo}` : "";
    return {
      grossWCm: grossBobinaW,
      grossHCm: grossBobinaH,
      cutLabel: bobRes.precisaEmenda
        ? `Bobina ${input.stockWidthCm}cm (${bobRes.numeroFaixas} faixas${sobraTag})`
        : `Bobina ${input.stockWidthCm}cm${sobraTag}`,
      cutParts: bobRes.numeroFaixas,
      cutWCm: input.stockWidthCm,
      cutHCm: Math.round(bobRes.metrosLinearesBrutos * 100),
      feedWCm: input.stockWidthCm,
      feedHCm: Math.max(80, Math.round(bobRes.metrosLinearesBrutos * 100)),
      cols: bobRes.colunasPorBoca,
      rows: bobRes.numeroFaixas,
      effectiveUp: bobRes.colunasPorBoca,
      rotated: bobRes.rotacionada90,
      pieceDrawWCm: bobRes.rotacionada90 ? grossBobinaH : grossBobinaW,
      pieceDrawHCm: bobRes.rotacionada90 ? grossBobinaW : grossBobinaH,
      utilPct: bobRes.aproveitamentoBocaPct,
      retalhoPct,
      aparaPct,
      netMachineSheets: bobRes.metrosLinearesLiquidos,
      grossMachineSheets: bobRes.metrosLinearesBrutos,
      fullStockSheets: bobRes.metrosQuadradosTotais,
      bobinaRes: bobRes,
    };
  }

  if (input.substratoTipo === "chapa") {
    const cfg: ChapaAcmUiConfig = chapaConfig ?? DEFAULT_CHAPA_CFG;

    if (input.multiPlanoChapa && input.multiPlanoChapa.length > 0) {
      const multiRes = calcularNestingMultiPlanoChapa({
        chapaLarguraCm: input.stockWidthCm,
        chapaAlturaCm: input.stockHeightCm,
        diametroFresaMm: cfg.diametroFresaMm,
        distanciaEntrePecasMm: cfg.distanciaEntrePecasMm,
        margemBordaChapaMm: cfg.margemBordaChapaMm,
        custoChapaUnitario: input.custoUnitarioSubstrato ?? 92,
        planos: input.multiPlanoChapa,
      });
      const primeira = multiRes.bandejas[0];
      return {
        grossWCm: primeira?.larguraPlanificadaCm ?? input.comercialWidthCm,
        grossHCm: primeira?.alturaPlanificadaCm ?? input.comercialHeightCm,
        cutLabel: `Multi-Plano (${input.multiPlanoChapa.length} / ${multiRes.bandejas.length})`,
        cutParts: multiRes.bandejas.length,
        cutWCm: input.stockWidthCm,
        cutHCm: input.stockHeightCm,
        feedWCm: Math.max(input.stockWidthCm, input.stockHeightCm),
        feedHCm: Math.min(input.stockWidthCm, input.stockHeightCm),
        cols: multiRes.colunasFatiamento,
        rows: multiRes.linhasFatiamento,
        effectiveUp: multiRes.bandejas.length,
        rotated: primeira?.rotacionada90 ?? false,
        pieceDrawWCm: primeira?.larguraPlanificadaCm ?? input.comercialWidthCm,
        pieceDrawHCm: primeira?.alturaPlanificadaCm ?? input.comercialHeightCm,
        utilPct: multiRes.aproveitamentoMedioPct,
        retalhoPct: multiRes.retalhoUtilPct,
        aparaPct: multiRes.aparaPct,
        netMachineSheets: multiRes.chapasInteirasNecessarias,
        grossMachineSheets: multiRes.chapasInteirasNecessarias,
        fullStockSheets: multiRes.chapasInteirasNecessarias,
        chapaRes: multiRes,
        rateioMultiPlano: multiRes.rateioPorPlano,
      };
    }

    const chapaRes = calcularNestingChapaAcm({
      tipoServico: cfg.tipoServico,
      fatiamentoModo: cfg.fatiamentoModo,
      colunasManuais: cfg.colunasManuais,
      linhasManuais: cfg.linhasManuais,
      larguraTotalCm: input.comercialWidthCm,
      alturaTotalCm: input.comercialHeightCm,
      profundidadeTotemCm: cfg.profundidadeTotemCm,
      facesTotem: cfg.facesTotem,
      dobraUniforme: cfg.dobraUniforme,
      dobraSuperiorCm: cfg.dobraSuperiorCm,
      dobraInferiorCm: cfg.dobraInferiorCm,
      dobraEsquerdaCm: cfg.dobraEsquerdaCm,
      dobraDireitaCm: cfg.dobraDireitaCm,
      retornoDobraCm: cfg.retornoDobraCm,
      juntaDilatacaoMm: cfg.juntaDilatacaoCm * 10,
      chapaLarguraCm: input.stockWidthCm,
      chapaAlturaCm: input.stockHeightCm,
      diametroFresaMm: cfg.diametroFresaMm,
      distanciaEntrePecasMm: cfg.distanciaEntrePecasMm,
      margemBordaChapaMm: cfg.margemBordaChapaMm,
      quantidade: qty,
      custoChapaUnitario: input.custoUnitarioSubstrato,
    });
    const primeira = chapaRes.bandejas[0];
    return {
      grossWCm: primeira?.larguraPlanificadaCm ?? input.comercialWidthCm,
      grossHCm: primeira?.alturaPlanificadaCm ?? input.comercialHeightCm,
      cutLabel:
        cfg.tipoServico === "totem_3d"
          ? `Totem 3D (${chapaRes.bandejas.length})`
          : chapaRes.fatiado
            ? `${chapaRes.colunasFatiamento}×${chapaRes.linhasFatiamento} (${chapaRes.bandejas.length})`
            : cfg.tipoServico === "bandeja_acm"
              ? "ACM"
              : "Chapa Plana",
      cutParts: chapaRes.bandejas.length,
      cutWCm: input.stockWidthCm,
      cutHCm: input.stockHeightCm,
      feedWCm: Math.max(input.stockWidthCm, input.stockHeightCm),
      feedHCm: Math.min(input.stockWidthCm, input.stockHeightCm),
      cols: chapaRes.colunasFatiamento,
      rows: chapaRes.linhasFatiamento,
      effectiveUp: chapaRes.bandejas.length,
      rotated: primeira?.rotacionada90 ?? false,
      pieceDrawWCm: primeira?.larguraPlanificadaCm ?? input.comercialWidthCm,
      pieceDrawHCm: primeira?.alturaPlanificadaCm ?? input.comercialHeightCm,
      utilPct: chapaRes.aproveitamentoMedioPct,
      retalhoPct: chapaRes.retalhoUtilPct,
      aparaPct: chapaRes.aparaPct,
      netMachineSheets: chapaRes.chapasInteirasNecessarias,
      grossMachineSheets: chapaRes.chapasInteirasNecessarias,
      fullStockSheets: chapaRes.chapasInteirasNecessarias,
      chapaRes,
    };
  }

  const dynamicCuts =
    cutMode === "manual"
      ? [
          {
            parts: Math.max(1, Math.min(32, Math.trunc(manualCutParts) || 1)),
            w: Math.max(5, manualCutWCm || 33),
            h: Math.max(5, manualCutHCm || 48),
          },
        ]
      : [
          { parts: 1, w: input.stockWidthCm, h: input.stockHeightCm },
          { parts: 2, w: round1(input.stockHeightCm / 2), h: input.stockWidthCm },
          { parts: 3, w: round1(input.stockHeightCm / 3), h: input.stockWidthCm },
          { parts: 4, w: round1(input.stockWidthCm / 2), h: round1(input.stockHeightCm / 2) },
          { parts: 6, w: round1(input.stockWidthCm / 3), h: round1(input.stockHeightCm / 2) },
          { parts: 8, w: round1(input.stockHeightCm / 4), h: round1(input.stockWidthCm / 2) },
          { parts: 9, w: round1(input.stockWidthCm / 3), h: round1(input.stockHeightCm / 3) },
        ];

  const macMaxLong = Math.max(input.machineMaxWCm, input.machineMaxHCm);
  const macMaxShort = Math.min(input.machineMaxWCm, input.machineMaxHCm);
  const macMinLong = Math.max(input.machineMinWCm ?? 0, input.machineMinHCm ?? 0);
  const macMinShort = Math.min(input.machineMinWCm ?? 0, input.machineMinHCm ?? 0);
  const gripperCm = Math.max(0, input.gripperMm) / 10;
  const subUnitCost = input.custoUnitarioSubstrato ?? 1.0;
  const passCost = input.custoPorPassada ?? 0.35;

  let best: PainelVisualTelemetry | null = null;
  let bestCost = Number.POSITIVE_INFINITY;

  for (const cut of dynamicCuts) {
    const feedW = Math.max(cut.w, cut.h);
    const feedH = Math.min(cut.w, cut.h);

    if (
      cutMode !== "manual" &&
      (feedW > macMaxLong + 0.1 ||
        feedH > macMaxShort + 0.1 ||
        feedW < macMinLong - 0.1 ||
        feedH < macMinShort - 0.1)
    ) {
      continue;
    }

    const usableW = round2(feedW - gripperCm);
    const usableH = round2(feedH);

    const cols0 = Math.floor((usableW + 0.001) / grossWCm);
    const rows0 = Math.floor((usableH + 0.001) / grossHCm);
    const count0 = cols0 * rows0;

    const cols90 = Math.floor((usableW + 0.001) / grossHCm);
    const rows90 = Math.floor((usableH + 0.001) / grossWCm);
    const count90 = cols90 * rows90;

    const naturalRotated = count90 > count0;
    const candidateRotated = rotatedManual ? !naturalRotated : naturalRotated;
    const chosenRotated =
      candidateRotated && count90 > 0
        ? true
        : !candidateRotated && count0 > 0
          ? false
          : naturalRotated;
    const cols = Math.max(1, chosenRotated ? cols90 : cols0);
    const rows = Math.max(1, chosenRotated ? rows90 : rows0);
    const fits = (chosenRotated ? count90 : count0) >= 1;
    if (!fits && cutMode !== "manual") continue;

    const autoCount = fits ? cols * rows : 1;
    const effectiveUp =
      input.manualNestingOverride && input.manualNestingOverride > 0
        ? input.manualNestingOverride
        : autoCount;

    const pieceDrawWCm = chosenRotated ? grossHCm : grossWCm;
    const pieceDrawHCm = chosenRotated ? grossWCm : grossHCm;

    const sheetArea = Math.max(1, feedW * feedH);
    const usedArea = Math.min(sheetArea * 0.96, cols * rows * pieceDrawWCm * pieceDrawHCm);
    const utilPct = round1((usedArea / sheetArea) * 100);
    const gripperPct = round1(((gripperCm * feedH) / sheetArea) * 100);
    const remPct = Math.max(0, round1(100 - utilPct - gripperPct));
    const retalhoPct = round1(remPct * 0.62);
    const aparaPct = round1(gripperPct + remPct * 0.38);

    const pagesPerSheet = effectiveUp * (input.isDuplex ? 2 : 1);
    const netMachineSheets = Math.ceil((qty * pages) / Math.max(1, pagesPerSheet));
    const perdaFixa = input.perdaFixaFolhas ?? 12;
    const perdaVar = Math.ceil(netMachineSheets * ((input.perdaVariavelPct ?? 2.5) / 100));
    const grossMachineSheets = netMachineSheets + perdaFixa + perdaVar;
    const fullStockSheets = Math.ceil(grossMachineSheets / Math.max(1, cut.parts));

    const estimatedCost =
      fullStockSheets * subUnitCost + grossMachineSheets * passCost - utilPct * 0.001;
    if (estimatedCost < bestCost) {
      bestCost = estimatedCost;
      best = {
        grossWCm,
        grossHCm,
        cutLabel: `Fmt ${cut.parts}`,
        cutParts: cut.parts,
        cutWCm: round1(Math.min(cut.w, cut.h)),
        cutHCm: round1(Math.max(cut.w, cut.h)),
        feedWCm: feedW,
        feedHCm: feedH,
        cols,
        rows,
        effectiveUp,
        rotated: chosenRotated,
        pieceDrawWCm,
        pieceDrawHCm,
        utilPct,
        retalhoPct,
        aparaPct,
        netMachineSheets,
        grossMachineSheets,
        fullStockSheets,
      };
    }
  }

  if (best) return best;

  return {
    grossWCm,
    grossHCm,
    cutLabel: "Fmt 1",
    cutParts: 1,
    cutWCm: input.stockWidthCm,
    cutHCm: input.stockHeightCm,
    feedWCm: Math.max(input.stockWidthCm, input.stockHeightCm),
    feedHCm: Math.min(input.stockWidthCm, input.stockHeightCm),
    cols: 1,
    rows: 1,
    effectiveUp: 1,
    rotated: false,
    pieceDrawWCm: grossWCm,
    pieceDrawHCm: grossHCm,
    utilPct: 50,
    retalhoPct: 30,
    aparaPct: 20,
    netMachineSheets: qty,
    grossMachineSheets: qty + 12,
    fullStockSheets: qty + 12,
  };
}
