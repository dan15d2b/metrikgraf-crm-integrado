import { round } from "./math";

export interface BobinaNestingInput {
  larguraPecaCm: number;
  alturaPecaCm: number;
  sangriaMm: number;
  quantidade: number;
  bocaBobinaCm: number;
  margemLateralMm?: number;
  /** Espaçamento / corredor entre peças na bobina (mm). Padrão 0 (mantém compatibilidade). */
  espacamentoPecasMm?: number;
  sobreposicaoEmendaMm?: number;
  perdaInicialMetros?: number;
  /** "auto" escolhe a orientação de menor consumo; "0" fixa 0°; "90" força giro de 90°. */
  rotacaoModo?: "auto" | "0" | "90";
  /**
   * Quando true e a peça cabe na boca física da bobina (ex.: 100 cm) passando apenas dos roletes (ex.: 98 cm úteis),
   * encaixa 1 peça inteira ajustada na boca útil em vez de fatiar com emenda.
   */
  ajustarNaBocaUtil?: boolean;
}

export interface FaixaBobinaItem {
  indice: number;
  larguraNaBocaCm: number;
  comprimentoMetro: number;
  rotacionada90: boolean;
  ehEmenda: boolean;
}

export interface ResultadoNestingBobina {
  bocaBobinaCm: number;
  bocaUtilCm: number;
  pecaBrutaWCm: number;
  pecaBrutaHCm: number;
  rotacionada90: boolean;
  precisaEmenda: boolean;
  numeroFaixas: number;
  colunasPorBoca: number;
  metrosLinearesLiquidos: number;
  metrosLinearesPerda: number;
  metrosLinearesBrutos: number;
  metrosQuadradosTotais: number;
  aproveitamentoBocaPct: number;
  retalhoLateralCm: number;
  /** True quando a peça excede a boca útil apenas pelos roletes (cabe na boca física da mídia). */
  cabeNaBocaFisica?: boolean;
  /** True quando foi mantida inteira ajustada à boca útil (ex.: 98 cm) sem emenda. */
  ajustadoNaBocaUtil?: boolean;
  /** Largura efetiva impressa na boca (ex.: 98 cm quando ajustado à boca útil). */
  larguraImpressaUtilCm?: number;
  /** Sobreposição de emenda usada (cm). */
  sobreposicaoEmendaCm?: number;
  faixas: FaixaBobinaItem[];
}

/**
 * Calcula nesting em Bobina / Rolo (lona, vinil, adesivo, DTF, tecido),
 * testando rotação 90°, múltiplas colunas na boca e fatiamento automático em faixas com emenda.
 */
export function calcularNestingBobina(input: BobinaNestingInput): ResultadoNestingBobina {
  const sangriaCm = Math.max(0, input.sangriaMm) / 10;
  const margemCm = Math.max(0, input.margemLateralMm ?? 10) / 10;
  const gapCm = Math.max(0, input.espacamentoPecasMm ?? 0) / 10;
  const emendaCm = Math.max(0, input.sobreposicaoEmendaMm ?? 20) / 10;
  const perdaM = Math.max(0, input.perdaInicialMetros ?? 0.5);
  const qty = Math.max(1, Math.trunc(input.quantidade) || 1);

  const pecaBrutaWCm = round(Math.max(1, input.larguraPecaCm) + sangriaCm * 2, 2);
  const pecaBrutaHCm = round(Math.max(1, input.alturaPecaCm) + sangriaCm * 2, 2);
  const bocaUtilCm = round(Math.max(10, input.bocaBobinaCm - margemCm * 2), 2);

  const rotacaoModo = input.rotacaoModo ?? "auto";
  const cabeNormal = pecaBrutaWCm <= bocaUtilCm;
  const cabeGirado = pecaBrutaHCm <= bocaUtilCm;
  const permiteNormalSemEmenda = cabeNormal && rotacaoModo !== "90";
  const permiteGiradoSemEmenda = cabeGirado && rotacaoModo !== "0";

  const cabeFisicaNormal = pecaBrutaWCm <= input.bocaBobinaCm + 0.01 && rotacaoModo !== "90";
  const cabeFisicaGirado = pecaBrutaHCm <= input.bocaBobinaCm + 0.01 && rotacaoModo !== "0";
  const cabeNaBocaFisica = cabeFisicaNormal || cabeFisicaGirado;

  if (permiteNormalSemEmenda || permiteGiradoSemEmenda) {
    const cols0 = permiteNormalSemEmenda
      ? Math.max(1, Math.floor((bocaUtilCm + gapCm) / (pecaBrutaWCm + gapCm)))
      : 0;
    const rows0 = cols0 > 0 ? Math.ceil(qty / cols0) : 0;
    const linM0 =
      cols0 > 0 ? (rows0 * pecaBrutaHCm + Math.max(0, rows0 - 1) * gapCm) / 100 : Number.POSITIVE_INFINITY;

    const cols90 = permiteGiradoSemEmenda
      ? Math.max(1, Math.floor((bocaUtilCm + gapCm) / (pecaBrutaHCm + gapCm)))
      : 0;
    const rows90 = cols90 > 0 ? Math.ceil(qty / cols90) : 0;
    const linM90 =
      cols90 > 0 ? (rows90 * pecaBrutaWCm + Math.max(0, rows90 - 1) * gapCm) / 100 : Number.POSITIVE_INFINITY;

    const usar90 = rotacaoModo === "90" ? true : rotacaoModo === "0" ? false : linM90 < linM0;
    const cols = usar90 ? cols90 : cols0;
    const wNaBoca = usar90 ? pecaBrutaHCm : pecaBrutaWCm;
    const compPecaCm = usar90 ? pecaBrutaWCm : pecaBrutaHCm;
    const linhas = Math.ceil(qty / cols);
    const metrosLinearesLiquidos = round((linhas * compPecaCm + Math.max(0, linhas - 1) * gapCm) / 100, 3);
    const metrosLinearesBrutos = round(metrosLinearesLiquidos + perdaM, 3);
    const metrosQuadradosTotais = round(metrosLinearesBrutos * (input.bocaBobinaCm / 100), 3);
    const larguraOcupada = cols * wNaBoca + Math.max(0, cols - 1) * gapCm;
    const aproveitamentoBocaPct = round(Math.min(100, (larguraOcupada / input.bocaBobinaCm) * 100), 1);

    const faixas: FaixaBobinaItem[] = Array.from({ length: cols }, (_, i) => ({
      indice: i + 1,
      larguraNaBocaCm: wNaBoca,
      comprimentoMetro: round(compPecaCm / 100, 3),
      rotacionada90: usar90,
      ehEmenda: false,
    }));

    return {
      bocaBobinaCm: input.bocaBobinaCm,
      bocaUtilCm,
      pecaBrutaWCm,
      pecaBrutaHCm,
      rotacionada90: usar90,
      precisaEmenda: false,
      numeroFaixas: 1,
      colunasPorBoca: cols,
      metrosLinearesLiquidos,
      metrosLinearesPerda: perdaM,
      metrosLinearesBrutos,
      metrosQuadradosTotais,
      aproveitamentoBocaPct,
      retalhoLateralCm: round(Math.max(0, bocaUtilCm - larguraOcupada), 1),
      cabeNaBocaFisica: true,
      ajustadoNaBocaUtil: false,
      larguraImpressaUtilCm: wNaBoca,
      sobreposicaoEmendaCm: round(emendaCm, 2),
      faixas,
    };
  }

  // Peça cabe na boca física (ex.: 100 cm) e só ultrapassou pela margem dos roletes (ex.: 98 cm úteis):
  // quando ajustarNaBocaUtil = true, imprime inteira na boca útil sem emenda.
  if (input.ajustarNaBocaUtil && cabeNaBocaFisica) {
    const usar90 =
      cabeFisicaNormal && cabeFisicaGirado
        ? pecaBrutaWCm < pecaBrutaHCm
        : !cabeFisicaNormal;
    const compPecaCm = usar90 ? pecaBrutaWCm : pecaBrutaHCm;
    const metrosLinearesLiquidos = round((qty * compPecaCm + Math.max(0, qty - 1) * gapCm) / 100, 3);
    const metrosLinearesBrutos = round(metrosLinearesLiquidos + perdaM, 3);
    const metrosQuadradosTotais = round(metrosLinearesBrutos * (input.bocaBobinaCm / 100), 3);
    const aproveitamentoBocaPct = round(Math.min(100, (bocaUtilCm / input.bocaBobinaCm) * 100), 1);

    return {
      bocaBobinaCm: input.bocaBobinaCm,
      bocaUtilCm,
      pecaBrutaWCm,
      pecaBrutaHCm,
      rotacionada90: usar90,
      precisaEmenda: false,
      numeroFaixas: 1,
      colunasPorBoca: 1,
      metrosLinearesLiquidos,
      metrosLinearesPerda: perdaM,
      metrosLinearesBrutos,
      metrosQuadradosTotais,
      aproveitamentoBocaPct,
      retalhoLateralCm: 0,
      cabeNaBocaFisica: true,
      ajustadoNaBocaUtil: true,
      larguraImpressaUtilCm: bocaUtilCm,
      sobreposicaoEmendaCm: round(emendaCm, 2),
      faixas: [
        {
          indice: 1,
          larguraNaBocaCm: bocaUtilCm,
          comprimentoMetro: round(compPecaCm / 100, 3),
          rotacionada90: usar90,
          ehEmenda: false,
        },
      ],
    };
  }

  const maxFaixaUtil = Math.max(10, bocaUtilCm - emendaCm);
  const faixasSeVertical = Math.ceil(pecaBrutaWCm / maxFaixaUtil);
  const linPorVertical = (faixasSeVertical * pecaBrutaHCm) / 100;

  const faixasSeHorizontal = Math.ceil(pecaBrutaHCm / maxFaixaUtil);
  const linPorHorizontal = (faixasSeHorizontal * pecaBrutaWCm) / 100;

  const rotacionarParaEmenda =
    rotacaoModo === "90" ? true : rotacaoModo === "0" ? false : linPorHorizontal < linPorVertical;
  const numFaixasPorPeca = rotacionarParaEmenda ? faixasSeHorizontal : faixasSeVertical;
  const dimFatiada = rotacionarParaEmenda ? pecaBrutaHCm : pecaBrutaWCm;
  const compFaixaCm = rotacionarParaEmenda ? pecaBrutaWCm : pecaBrutaHCm;
  const larguraCadaFaixa = round(dimFatiada / numFaixasPorPeca + (numFaixasPorPeca > 1 ? emendaCm : 0), 2);

  const metrosLinearesLiquidos = round(((numFaixasPorPeca * compFaixaCm) / 100) * qty, 3);
  const metrosLinearesBrutos = round(metrosLinearesLiquidos + perdaM, 3);
  const metrosQuadradosTotais = round(metrosLinearesBrutos * (input.bocaBobinaCm / 100), 3);
  const aproveitamentoBocaPct = round(Math.min(100, (larguraCadaFaixa / input.bocaBobinaCm) * 100), 1);

  const faixas: FaixaBobinaItem[] = Array.from({ length: numFaixasPorPeca }, (_, i) => ({
    indice: i + 1,
    larguraNaBocaCm: larguraCadaFaixa,
    comprimentoMetro: round(compFaixaCm / 100, 3),
    rotacionada90: rotacionarParaEmenda,
    ehEmenda: true,
  }));

  return {
    bocaBobinaCm: input.bocaBobinaCm,
    bocaUtilCm,
    pecaBrutaWCm,
    pecaBrutaHCm,
    rotacionada90: rotacionarParaEmenda,
    precisaEmenda: true,
    numeroFaixas: numFaixasPorPeca,
    colunasPorBoca: 1,
    metrosLinearesLiquidos,
    metrosLinearesPerda: perdaM,
    metrosLinearesBrutos,
    metrosQuadradosTotais,
    aproveitamentoBocaPct,
    retalhoLateralCm: round(Math.max(0, bocaUtilCm - larguraCadaFaixa), 1),
    cabeNaBocaFisica,
    ajustadoNaBocaUtil: false,
    larguraImpressaUtilCm: larguraCadaFaixa,
    sobreposicaoEmendaCm: round(emendaCm, 2),
    faixas,
  };
}

export interface PlanoBobinaItemInput {
  planoId: string;
  planoNome: string;
  larguraCm: number;
  alturaCm: number;
  sangriaMm: number;
  quantidade: number;
}

export interface MultiPlanoBobinaInput {
  bocaBobinaCm: number;
  margemLateralMm?: number;
  distanciaEntrePecasMm?: number;
  perdaInicialMetros?: number;
  custoMetroQuadrado?: number;
  planos: PlanoBobinaItemInput[];
}

export interface PecaBobinaPosicionada {
  id: string;
  planoId: string;
  planoNome: string;
  titulo: string;
  xCm: number;
  yCm: number;
  larguraCm: number;
  alturaCm: number;
  rotacionada90: boolean;
}

export interface RateioPlanoSubstrato {
  planoId: string;
  planoNome: string;
  areaM2: number;
  proporcaoPct: number;
  custoRateado: number;
}

export interface ResultadoMultiPlanoBobina {
  bocaBobinaCm: number;
  bocaUtilCm: number;
  metrosLinearesLiquidos: number;
  metrosLinearesBrutos: number;
  metrosQuadradosTotais: number;
  aproveitamentoPct: number;
  pecasPosicionadas: PecaBobinaPosicionada[];
  rateioPorPlano: RateioPlanoSubstrato[];
}

/**
 * Agrupa vários planos que usam a mesma bobina/adesivo lado a lado na boca útil,
 * reduzindo perda de ponta e comprimento linear total.
 */
export function calcularNestingMultiPlanoBobina(
  input: MultiPlanoBobinaInput
): ResultadoMultiPlanoBobina {
  const margemCm = Math.max(0, input.margemLateralMm ?? 10) / 10;
  const gapCm = Math.max(0, input.distanciaEntrePecasMm ?? 10) / 10;
  const perdaM = Math.max(0, input.perdaInicialMetros ?? 0.5);
  const bocaUtilCm = round(Math.max(10, input.bocaBobinaCm - margemCm * 2), 2);
  const custoM2 = input.custoMetroQuadrado ?? 0;

  interface PecaExpandida {
    planoId: string;
    planoNome: string;
    titulo: string;
    w: number;
    h: number;
    rot: boolean;
  }

  const pecas: PecaExpandida[] = [];
  const areaPorPlano = new Map<string, { nome: string; areaCm2: number }>();

  for (const pl of input.planos) {
    const sCm = Math.max(0, pl.sangriaMm) / 10;
    const bw = round(Math.max(1, pl.larguraCm) + sCm * 2, 2);
    const bh = round(Math.max(1, pl.alturaCm) + sCm * 2, 2);
    const qty = Math.max(1, Math.trunc(pl.quantidade) || 1);

    const cabeN = bw <= bocaUtilCm;
    const cabeG = bh <= bocaUtilCm;
    const rot = cabeG && (!cabeN || bw < bh);
    const w = rot ? bh : bw;
    const h = rot ? bw : bh;

    const prev = areaPorPlano.get(pl.planoId) ?? { nome: pl.planoNome, areaCm2: 0 };
    prev.areaCm2 += bw * bh * qty;
    areaPorPlano.set(pl.planoId, prev);

    for (let i = 0; i < qty; i++) {
      pecas.push({
        planoId: pl.planoId,
        planoNome: pl.planoNome,
        titulo: `${pl.planoNome} #${i + 1}`,
        w: Math.min(bocaUtilCm, w),
        h,
        rot,
      });
    }
  }

  pecas.sort((a, b) => b.h - a.h || b.w - a.w);

  const rows: Array<{ y: number; altura: number; xLivre: number }> = [];
  const posicionadas: PecaBobinaPosicionada[] = [];

  for (let i = 0; i < pecas.length; i++) {
    const p = pecas[i]!;
    let placed = false;

    for (const row of rows) {
      const xStart = row.xLivre === margemCm ? margemCm : row.xLivre + gapCm;
      if (xStart + p.w <= margemCm + bocaUtilCm + 0.01 && p.h <= row.altura + 0.01) {
        posicionadas.push({
          id: `bp_${i + 1}`,
          planoId: p.planoId,
          planoNome: p.planoNome,
          titulo: p.titulo,
          xCm: round(xStart, 2),
          yCm: round(row.y, 2),
          larguraCm: p.w,
          alturaCm: p.h,
          rotacionada90: p.rot,
        });
        row.xLivre = xStart + p.w;
        placed = true;
        break;
      }
    }

    if (!placed) {
      const nextY =
        rows.length === 0 ? 0 : rows[rows.length - 1]!.y + rows[rows.length - 1]!.altura + gapCm;
      rows.push({ y: nextY, altura: p.h, xLivre: margemCm + p.w });
      posicionadas.push({
        id: `bp_${i + 1}`,
        planoId: p.planoId,
        planoNome: p.planoNome,
        titulo: p.titulo,
        xCm: round(margemCm, 2),
        yCm: round(nextY, 2),
        larguraCm: p.w,
        alturaCm: p.h,
        rotacionada90: p.rot,
      });
    }
  }

  const maxYCm =
    rows.length === 0 ? 0 : rows[rows.length - 1]!.y + rows[rows.length - 1]!.altura;
  const metrosLinearesLiquidos = round(maxYCm / 100, 3);
  const metrosLinearesBrutos = round(metrosLinearesLiquidos + perdaM, 3);
  const metrosQuadradosTotais = round(metrosLinearesBrutos * (input.bocaBobinaCm / 100), 3);
  const areaPecasCm2 = Array.from(areaPorPlano.values()).reduce((s, v) => s + v.areaCm2, 0);
  const areaTotalCm2 = Math.max(1, metrosQuadradosTotais * 10000);
  const aproveitamentoPct = round(Math.min(100, (areaPecasCm2 / areaTotalCm2) * 100), 1);

  const custoTotal = round(metrosQuadradosTotais * custoM2, 2);
  const rateioPorPlano: RateioPlanoSubstrato[] = input.planos.map((pl) => {
    const info = areaPorPlano.get(pl.planoId)!;
    const prop = areaPecasCm2 > 0 ? info.areaCm2 / areaPecasCm2 : 0;
    return {
      planoId: pl.planoId,
      planoNome: pl.planoNome,
      areaM2: round(info.areaCm2 / 10000, 3),
      proporcaoPct: round(prop * 100, 1),
      custoRateado: round(custoTotal * prop, 2),
    };
  });

  return {
    bocaBobinaCm: input.bocaBobinaCm,
    bocaUtilCm,
    metrosLinearesLiquidos,
    metrosLinearesBrutos,
    metrosQuadradosTotais,
    aproveitamentoPct,
    pecasPosicionadas: posicionadas,
    rateioPorPlano,
  };
}

export type TipoServicoChapa = "chapa_plana" | "bandeja_acm" | "totem_3d";

export interface AspireCncConfig {
  /** Diâmetro da fresa CNC em milímetros (ex.: 4 mm, 6 mm). */
  diametroFresaMm?: number;
  /** Espaçamento de segurança entre peças para alívio quando não há mesa de vácuo (mm). */
  distanciaEntrePecasMm?: number;
  /** Margem reservada nas 4 bordas da chapa para grampos/fixação (mm). */
  margemBordaChapaMm?: number;
}

export interface ChapaAcmNestingInput extends AspireCncConfig {
  tipoServico: TipoServicoChapa;
  fatiamentoModo?: "automatico" | "manual";
  colunasManuais?: number;
  linhasManuais?: number;
  larguraTotalCm: number;
  alturaTotalCm: number;
  profundidadeTotemCm: number;
  facesTotem: 1 | 2;
  dobraUniforme?: boolean;
  dobraSuperiorCm?: number;
  dobraInferiorCm?: number;
  dobraEsquerdaCm?: number;
  dobraDireitaCm?: number;
  retornoDobraCm?: number;
  abaDobraMm?: number;
  juntaDilatacaoMm: number;
  chapaLarguraCm: number;
  chapaAlturaCm: number;
  kerfMm?: number;
  quantidade: number;
  custoChapaUnitario?: number;
}

export interface BandejaPlanificada {
  id: string;
  planoId: string;
  planoNome: string;
  titulo: string;
  larguraFaceCm: number;
  alturaFaceCm: number;
  dobraSupCm: number;
  dobraInfCm: number;
  dobraEsqCm: number;
  dobraDirCm: number;
  retornoCm: number;
  larguraPlanificadaCm: number;
  alturaPlanificadaCm: number;
  chapaIndice: number;
  xCm: number;
  yCm: number;
  rotacionada90: boolean;
}

export interface ChapaAlocadaDetalhe {
  indice: number;
  pecasCount: number;
  areaUtilizadaM2: number;
  aproveitamentoPct: number;
  retalhoLivreWCm: number;
  retalhoLivreHCm: number;
}

export interface ResultadoNestingChapaAcm {
  tipoServico: TipoServicoChapa;
  chapaLarguraCm: number;
  chapaAlturaCm: number;
  margemBordaCm: number;
  espacamentoCorteCm: number;
  fatiado: boolean;
  colunasFatiamento: number;
  linhasFatiamento: number;
  chapasInteirasNecessarias: number;
  aproveitamentoMedioPct: number;
  retalhoUtilPct: number;
  aparaPct: number;
  areaTotalBandejasM2: number;
  chapas: ChapaAlocadaDetalhe[];
  bandejas: BandejaPlanificada[];
}

export interface PlanoChapaMultiInput {
  planoId: string;
  planoNome: string;
  tipoServico: TipoServicoChapa;
  larguraCm: number;
  alturaCm: number;
  profundidadeTotemCm?: number;
  facesTotem?: 1 | 2;
  quantidade: number;
  fatiamentoModo?: "automatico" | "manual";
  colunasManuais?: number;
  linhasManuais?: number;
  dobraUniforme?: boolean;
  dobraSuperiorCm?: number;
  dobraInferiorCm?: number;
  dobraEsquerdaCm?: number;
  dobraDireitaCm?: number;
  retornoDobraCm?: number;
  juntaDilatacaoMm?: number;
}

export interface MultiPlanoChapaInput extends AspireCncConfig {
  chapaLarguraCm: number;
  chapaAlturaCm: number;
  kerfMm?: number;
  custoChapaUnitario?: number;
  planos: PlanoChapaMultiInput[];
}

export interface ResultadoMultiPlanoChapa extends ResultadoNestingChapaAcm {
  rateioPorPlano: RateioPlanoSubstrato[];
}

interface ModuloExpandido {
  planoId: string;
  planoNome: string;
  titulo: string;
  faceW: number;
  faceH: number;
  dobraSupCm: number;
  dobraInfCm: number;
  dobraEsqCm: number;
  dobraDirCm: number;
  retornoCm: number;
  planW: number;
  planH: number;
}

function resolverDobrasCm(plano: {
  tipoServico: TipoServicoChapa;
  dobraUniforme?: boolean;
  dobraSuperiorCm?: number;
  dobraInferiorCm?: number;
  dobraEsquerdaCm?: number;
  dobraDireitaCm?: number;
  retornoDobraCm?: number;
  abaDobraMm?: number;
}) {
  if (plano.tipoServico === "chapa_plana") {
    return { sup: 0, inf: 0, esq: 0, dir: 0, retorno: 0 };
  }
  const basePadrao = plano.abaDobraMm !== undefined ? plano.abaDobraMm / 10 : 3.5;
  const retorno = Math.max(0, plano.retornoDobraCm ?? 0);
  const uniforme = plano.dobraUniforme ?? true;

  const rawSup = Math.max(0, plano.dobraSuperiorCm ?? basePadrao);
  const rawInf = uniforme ? rawSup : Math.max(0, plano.dobraInferiorCm ?? basePadrao);
  const rawEsq = uniforme ? rawSup : Math.max(0, plano.dobraEsquerdaCm ?? basePadrao);
  const rawDir = uniforme ? rawSup : Math.max(0, plano.dobraDireitaCm ?? basePadrao);

  return {
    sup: round(rawSup > 0 ? rawSup + retorno : 0, 2),
    inf: round(rawInf > 0 ? rawInf + retorno : 0, 2),
    esq: round(rawEsq > 0 ? rawEsq + retorno : 0, 2),
    dir: round(rawDir > 0 ? rawDir + retorno : 0, 2),
    retorno: round(retorno, 2),
  };
}

function expandirModulosDeUmPlano(
  plano: PlanoChapaMultiInput & { abaDobraMm?: number },
  chapaUtilW: number,
  chapaUtilH: number
): {
  modulos: ModuloExpandido[];
  fatiado: boolean;
  colsFatia: number;
  rowsFatia: number;
} {
  const dobras = resolverDobrasCm(plano);
  const juntaCm = Math.max(0, plano.juntaDilatacaoMm ?? 10) / 10;
  const qty = Math.max(1, Math.trunc(plano.quantidade) || 1);
  const baseModulos: ModuloExpandido[] = [];

  let fatiado = false;
  let colsFatia = 1;
  let rowsFatia = 1;

  if (plano.tipoServico === "totem_3d") {
    const w = Math.max(10, plano.larguraCm);
    const h = Math.max(20, plano.alturaCm);
    const prof = Math.max(10, plano.profundidadeTotemCm ?? 25);
    const faces = plano.facesTotem ?? 2;
    const abaLateral = faces === 1 ? prof : dobras.esq;
    const maxChapaLong = Math.max(chapaUtilW, chapaUtilH);
    const maxChapaShort = Math.min(chapaUtilW, chapaUtilH);

    const altMaxMod = Math.max(20, maxChapaLong - (dobras.sup + dobras.inf));
    const modulosAltura = Math.max(1, Math.ceil(h / altMaxMod));
    rowsFatia = modulosAltura;
    fatiado = modulosAltura > 1 || w + abaLateral * 2 > maxChapaShort;

    const faceAltMod = round(h / modulosAltura, 2);
    for (let m = 0; m < modulosAltura; m++) {
      const suf = modulosAltura > 1 ? ` (Mód.${m + 1}/${modulosAltura})` : "";
      baseModulos.push({
        planoId: plano.planoId,
        planoNome: plano.planoNome,
        titulo: `Face Frontal${suf}`,
        faceW: w,
        faceH: faceAltMod,
        dobraSupCm: dobras.sup,
        dobraInfCm: dobras.inf,
        dobraEsqCm: faces === 1 ? prof : dobras.esq,
        dobraDirCm: faces === 1 ? prof : dobras.dir,
        retornoCm: dobras.retorno,
        planW: round(w + (faces === 1 ? prof * 2 : dobras.esq + dobras.dir), 2),
        planH: round(faceAltMod + dobras.sup + dobras.inf, 2),
      });

      if (faces === 2) {
        baseModulos.push({
          planoId: plano.planoId,
          planoNome: plano.planoNome,
          titulo: `Face Verso${suf}`,
          faceW: w,
          faceH: faceAltMod,
          dobraSupCm: dobras.sup,
          dobraInfCm: dobras.inf,
          dobraEsqCm: dobras.esq,
          dobraDirCm: dobras.dir,
          retornoCm: dobras.retorno,
          planW: round(w + dobras.esq + dobras.dir, 2),
          planH: round(faceAltMod + dobras.sup + dobras.inf, 2),
        });
        baseModulos.push({
          planoId: plano.planoId,
          planoNome: plano.planoNome,
          titulo: `Lateral Esq.${suf}`,
          faceW: prof,
          faceH: faceAltMod,
          dobraSupCm: dobras.sup,
          dobraInfCm: dobras.inf,
          dobraEsqCm: dobras.esq,
          dobraDirCm: dobras.dir,
          retornoCm: dobras.retorno,
          planW: round(prof + dobras.esq + dobras.dir, 2),
          planH: round(faceAltMod + dobras.sup + dobras.inf, 2),
        });
        baseModulos.push({
          planoId: plano.planoId,
          planoNome: plano.planoNome,
          titulo: `Lateral Dir.${suf}`,
          faceW: prof,
          faceH: faceAltMod,
          dobraSupCm: dobras.sup,
          dobraInfCm: dobras.inf,
          dobraEsqCm: dobras.esq,
          dobraDirCm: dobras.dir,
          retornoCm: dobras.retorno,
          planW: round(prof + dobras.esq + dobras.dir, 2),
          planH: round(faceAltMod + dobras.sup + dobras.inf, 2),
        });
      }
    }
    baseModulos.push({
      planoId: plano.planoId,
      planoNome: plano.planoNome,
      titulo: "Topo / Fechamento",
      faceW: w,
      faceH: prof,
      dobraSupCm: dobras.sup,
      dobraInfCm: dobras.inf,
      dobraEsqCm: dobras.esq,
      dobraDirCm: dobras.dir,
      retornoCm: dobras.retorno,
      planW: round(w + dobras.esq + dobras.dir, 2),
      planH: round(prof + dobras.sup + dobras.inf, 2),
    });
  } else {
    const w = Math.max(5, plano.larguraCm);
    const h = Math.max(5, plano.alturaCm);
    const dobraW = dobras.esq + dobras.dir;
    const dobraH = dobras.sup + dobras.inf;
    const chapaUtilLong = Math.max(chapaUtilW, chapaUtilH);
    const chapaUtilShort = Math.min(chapaUtilW, chapaUtilH);

    if (plano.fatiamentoModo === "manual") {
      colsFatia = Math.max(1, Math.trunc(plano.colunasManuais ?? 1));
      rowsFatia = Math.max(1, Math.trunc(plano.linhasManuais ?? 1));
    } else {
      const cabeEm1Normal = w + dobraW <= chapaUtilW + 0.01 && h + dobraH <= chapaUtilH + 0.01;
      const cabeEm1Girado = w + dobraW <= chapaUtilH + 0.01 && h + dobraH <= chapaUtilW + 0.01;

      if (cabeEm1Normal || cabeEm1Girado) {
        colsFatia = 1;
        rowsFatia = 1;
      } else if (plano.tipoServico === "bandeja_acm") {
        const maxFaceW = Math.max(10, chapaUtilShort - dobraW);
        colsFatia = Math.max(1, Math.ceil(w / maxFaceW));
        if (h + dobraH <= chapaUtilLong + 0.01) {
          rowsFatia = 1;
        } else {
          const maxFaceH = Math.max(10, chapaUtilLong - dobraH);
          rowsFatia = Math.max(1, Math.ceil(h / maxFaceH));
        }
      } else if (h <= chapaUtilLong + 0.01) {
        rowsFatia = 1;
        colsFatia = Math.max(1, Math.ceil(w / Math.max(10, chapaUtilShort)));
      } else {
        const colsA = Math.max(1, Math.ceil(w / Math.max(10, chapaUtilW)));
        const rowsA = Math.max(1, Math.ceil(h / Math.max(10, chapaUtilH)));
        const colsB = Math.max(1, Math.ceil(w / Math.max(10, chapaUtilH)));
        const rowsB = Math.max(1, Math.ceil(h / Math.max(10, chapaUtilW)));
        const usarB = colsB * rowsB < colsA * rowsA;
        colsFatia = usarB ? colsB : colsA;
        rowsFatia = usarB ? rowsB : rowsA;
      }
    }

    fatiado = colsFatia * rowsFatia > 1;
    const faceW = round((w - Math.max(0, colsFatia - 1) * juntaCm) / colsFatia, 2);
    const faceH = round((h - Math.max(0, rowsFatia - 1) * juntaCm) / rowsFatia, 2);

    let bIdx = 1;
    for (let r = 0; r < rowsFatia; r++) {
      for (let c = 0; c < colsFatia; c++) {
        baseModulos.push({
          planoId: plano.planoId,
          planoNome: plano.planoNome,
          titulo:
            plano.tipoServico === "bandeja_acm"
              ? `Bandeja #${bIdx}`
              : fatiado
                ? `Fatia #${bIdx}`
                : `${plano.planoNome} #${bIdx}`,
          faceW,
          faceH,
          dobraSupCm: dobras.sup,
          dobraInfCm: dobras.inf,
          dobraEsqCm: dobras.esq,
          dobraDirCm: dobras.dir,
          retornoCm: dobras.retorno,
          planW: round(faceW + dobras.esq + dobras.dir, 2),
          planH: round(faceH + dobras.sup + dobras.inf, 2),
        });
        bIdx++;
      }
    }
  }

  const modulos: ModuloExpandido[] = [];
  for (let u = 0; u < qty; u++) {
    for (const m of baseModulos) {
      modulos.push(qty > 1 && plano.tipoServico !== "chapa_plana" ? { ...m, titulo: `${m.titulo} (Un.${u + 1})` } : m);
    }
  }

  return { modulos, fatiado, colsFatia, rowsFatia };
}

/**
 * Empacota múltiplos planos no mesmo substrato rígido (ex.: PVC 2mm, Acrílico, ACM),
 * aplicando parâmetros de Nesting CNC estilo Vectric Aspire (fresa, alívio entre peças e margem de borda).
 */
export function calcularNestingMultiPlanoChapa(
  input: MultiPlanoChapaInput
): ResultadoMultiPlanoChapa {
  const chapaW = Math.max(20, input.chapaLarguraCm);
  const chapaH = Math.max(20, input.chapaAlturaCm);
  const margemBordaCm = round(Math.max(0, (input.margemBordaChapaMm ?? 15) / 10), 2);
  const fresaMm = Math.max(0, input.diametroFresaMm ?? input.kerfMm ?? 6);
  const distPecasMm = Math.max(0, input.distanciaEntrePecasMm ?? 10);
  const espacamentoCorteCm = round((fresaMm + distPecasMm) / 10, 2);

  const utilChapaW = Math.max(10, round(chapaW - 2 * margemBordaCm, 2));
  const utilChapaH = Math.max(10, round(chapaH - 2 * margemBordaCm, 2));

  const todosModulos: ModuloExpandido[] = [];
  let algumFatiado = false;
  let colsMax = 1;
  let rowsMax = 1;

  for (const pl of input.planos) {
    const exp = expandirModulosDeUmPlano(pl, utilChapaW, utilChapaH);
    if (exp.fatiado) algumFatiado = true;
    colsMax = Math.max(colsMax, exp.colsFatia);
    rowsMax = Math.max(rowsMax, exp.rowsFatia);

    exp.modulos.forEach((m, idx) => {
      const titulo =
        pl.tipoServico === "chapa_plana" && input.planos.length > 1
          ? `${pl.planoNome} #${idx + 1}`
          : pl.tipoServico === "chapa_plana"
            ? `Peça #${idx + 1}`
            : m.titulo;
      todosModulos.push({ ...m, titulo });
    });
  }

  const ordenados = [...todosModulos].sort(
    (a, b) => Math.max(b.planW, b.planH) - Math.max(a.planW, a.planH) || b.planW * b.planH - a.planW * a.planH
  );

  interface Shelf {
    y: number;
    altura: number;
    xLivre: number;
  }
  interface ChapaBox {
    indice: number;
    shelfs: Shelf[];
    pecasCount: number;
    areaCm2: number;
  }

  const chapasBox: ChapaBox[] = [{ indice: 1, shelfs: [], pecasCount: 0, areaCm2: 0 }];
  const bandejas: BandejaPlanificada[] = [];

  for (let i = 0; i < ordenados.length; i++) {
    const p = ordenados[i]!;
    let colocada = false;

    const tryOrientations: Array<{ w: number; h: number; rot: boolean }> = [];
    if (p.planW <= utilChapaW + 0.01 && p.planH <= utilChapaH + 0.01) {
      tryOrientations.push({ w: p.planW, h: p.planH, rot: false });
    }
    if (p.planH <= utilChapaW + 0.01 && p.planW <= utilChapaH + 0.01 && p.planW !== p.planH) {
      tryOrientations.push({ w: p.planH, h: p.planW, rot: true });
    }
    if (tryOrientations.length === 0) {
      tryOrientations.push({ w: Math.min(utilChapaW, p.planW), h: Math.min(utilChapaH, p.planH), rot: false });
    }
    tryOrientations.sort((a, b) => a.h - b.h);

    for (const chapa of chapasBox) {
      for (const ori of tryOrientations) {
        for (const sh of chapa.shelfs) {
          const xStart = sh.xLivre === margemBordaCm ? margemBordaCm : sh.xLivre + espacamentoCorteCm;
          if (xStart + ori.w <= margemBordaCm + utilChapaW + 0.01 && ori.h <= sh.altura + 0.01) {
            bandejas.push({
              id: `b_${i + 1}`,
              planoId: p.planoId,
              planoNome: p.planoNome,
              titulo: p.titulo,
              larguraFaceCm: p.faceW,
              alturaFaceCm: p.faceH,
              dobraSupCm: p.dobraSupCm,
              dobraInfCm: p.dobraInfCm,
              dobraEsqCm: p.dobraEsqCm,
              dobraDirCm: p.dobraDirCm,
              retornoCm: p.retornoCm,
              larguraPlanificadaCm: p.planW,
              alturaPlanificadaCm: p.planH,
              chapaIndice: chapa.indice,
              xCm: round(xStart, 2),
              yCm: round(sh.y, 2),
              rotacionada90: ori.rot,
            });
            sh.xLivre = xStart + ori.w;
            chapa.pecasCount++;
            chapa.areaCm2 += p.planW * p.planH;
            colocada = true;
            break;
          }
        }
        if (colocada) break;

        const ultimoY =
          chapa.shelfs.length === 0
            ? margemBordaCm
            : chapa.shelfs[chapa.shelfs.length - 1]!.y +
              chapa.shelfs[chapa.shelfs.length - 1]!.altura +
              espacamentoCorteCm;

        if (ultimoY + ori.h <= margemBordaCm + utilChapaH + 0.01 && ori.w <= utilChapaW + 0.01) {
          chapa.shelfs.push({ y: ultimoY, altura: ori.h, xLivre: margemBordaCm + ori.w });
          bandejas.push({
            id: `b_${i + 1}`,
            planoId: p.planoId,
            planoNome: p.planoNome,
            titulo: p.titulo,
            larguraFaceCm: p.faceW,
            alturaFaceCm: p.faceH,
            dobraSupCm: p.dobraSupCm,
            dobraInfCm: p.dobraInfCm,
            dobraEsqCm: p.dobraEsqCm,
            dobraDirCm: p.dobraDirCm,
            retornoCm: p.retornoCm,
            larguraPlanificadaCm: p.planW,
            alturaPlanificadaCm: p.planH,
            chapaIndice: chapa.indice,
            xCm: round(margemBordaCm, 2),
            yCm: round(ultimoY, 2),
            rotacionada90: ori.rot,
          });
          chapa.pecasCount++;
          chapa.areaCm2 += p.planW * p.planH;
          colocada = true;
          break;
        }
      }
      if (colocada) break;
    }

    if (!colocada) {
      const novaIdx = chapasBox.length + 1;
      const ori = tryOrientations[0]!;
      chapasBox.push({
        indice: novaIdx,
        shelfs: [{ y: margemBordaCm, altura: ori.h, xLivre: margemBordaCm + ori.w }],
        pecasCount: 1,
        areaCm2: p.planW * p.planH,
      });
      bandejas.push({
        id: `b_${i + 1}`,
        planoId: p.planoId,
        planoNome: p.planoNome,
        titulo: p.titulo,
        larguraFaceCm: p.faceW,
        alturaFaceCm: p.faceH,
        dobraSupCm: p.dobraSupCm,
        dobraInfCm: p.dobraInfCm,
        dobraEsqCm: p.dobraEsqCm,
        dobraDirCm: p.dobraDirCm,
        retornoCm: p.retornoCm,
        larguraPlanificadaCm: p.planW,
        alturaPlanificadaCm: p.planH,
        chapaIndice: novaIdx,
        xCm: round(margemBordaCm, 2),
        yCm: round(margemBordaCm, 2),
        rotacionada90: ori.rot,
      });
    }
  }

  const areaChapaCm2 = chapaW * chapaH;
  const chapas: ChapaAlocadaDetalhe[] = chapasBox.map((c) => {
    const ultimoY =
      c.shelfs.length === 0
        ? margemBordaCm
        : c.shelfs[c.shelfs.length - 1]!.y + c.shelfs[c.shelfs.length - 1]!.altura;
    const sobraInferiorH = Math.max(0, round(chapaH - margemBordaCm - ultimoY, 1));
    return {
      indice: c.indice,
      pecasCount: c.pecasCount,
      areaUtilizadaM2: round(c.areaCm2 / 10000, 3),
      aproveitamentoPct: round(Math.min(100, (c.areaCm2 / areaChapaCm2) * 100), 1),
      retalhoLivreWCm: round(utilChapaW, 1),
      retalhoLivreHCm: sobraInferiorH,
    };
  });

  const areaTotalBandejasCm2 = todosModulos.reduce((s, m) => s + m.planW * m.planH, 0);
  const areaChapasTotaisCm2 = chapasBox.length * areaChapaCm2;
  const aproveitamentoMedioPct = round(
    Math.min(100, (areaTotalBandejasCm2 / Math.max(1, areaChapasTotaisCm2)) * 100),
    1
  );
  const sobraPct = Math.max(0, round(100 - aproveitamentoMedioPct, 1));
  const retalhoUtilPct = round(sobraPct * 0.68, 1);
  const aparaPct = round(sobraPct * 0.32, 1);

  const custoTotal = round(chapasBox.length * (input.custoChapaUnitario ?? 0), 2);
  const rateioPorPlano: RateioPlanoSubstrato[] = input.planos.map((pl) => {
    const areaPlanoCm2 = todosModulos
      .filter((m) => m.planoId === pl.planoId)
      .reduce((s, m) => s + m.planW * m.planH, 0);
    const prop = areaTotalBandejasCm2 > 0 ? areaPlanoCm2 / areaTotalBandejasCm2 : 0;
    return {
      planoId: pl.planoId,
      planoNome: pl.planoNome,
      areaM2: round(areaPlanoCm2 / 10000, 3),
      proporcaoPct: round(prop * 100, 1),
      custoRateado: round(custoTotal * prop, 2),
    };
  });

  return {
    tipoServico: input.planos[0]?.tipoServico ?? "chapa_plana",
    chapaLarguraCm: chapaW,
    chapaAlturaCm: chapaH,
    margemBordaCm,
    espacamentoCorteCm,
    fatiado: algumFatiado,
    colunasFatiamento: colsMax,
    linhasFatiamento: rowsMax,
    chapasInteirasNecessarias: chapasBox.length,
    aproveitamentoMedioPct,
    retalhoUtilPct,
    aparaPct,
    areaTotalBandejasM2: round(areaTotalBandejasCm2 / 10000, 3),
    chapas,
    bandejas,
    rateioPorPlano,
  };
}

/**
 * Calcula nesting 2D em Chapas Rígidas (PVC, PS, Acrílico, MDF, ACM),
 * com fatiamento automático ou manual, abas de dobra configuráveis (em cm) e parâmetros estilo Aspire.
 */
export function calcularNestingChapaAcm(input: ChapaAcmNestingInput): ResultadoNestingChapaAcm {
  const res = calcularNestingMultiPlanoChapa({
    chapaLarguraCm: input.chapaLarguraCm,
    chapaAlturaCm: input.chapaAlturaCm,
    diametroFresaMm: input.diametroFresaMm,
    distanciaEntrePecasMm: input.distanciaEntrePecasMm,
    margemBordaChapaMm: input.margemBordaChapaMm,
    kerfMm: input.kerfMm,
    custoChapaUnitario: input.custoChapaUnitario,
    planos: [
      {
        planoId: "p1",
        planoNome: input.tipoServico === "bandeja_acm" ? "Bandeja ACM" : "Plano #1",
        tipoServico: input.tipoServico,
        larguraCm: input.larguraTotalCm,
        alturaCm: input.alturaTotalCm,
        profundidadeTotemCm: input.profundidadeTotemCm,
        facesTotem: input.facesTotem,
        quantidade: input.quantidade,
        fatiamentoModo: input.fatiamentoModo,
        colunasManuais: input.colunasManuais,
        linhasManuais: input.linhasManuais,
        dobraUniforme: input.dobraUniforme,
        dobraSuperiorCm:
          input.dobraSuperiorCm ?? (input.abaDobraMm !== undefined ? input.abaDobraMm / 10 : undefined),
        dobraInferiorCm: input.dobraInferiorCm,
        dobraEsquerdaCm: input.dobraEsquerdaCm,
        dobraDireitaCm: input.dobraDireitaCm,
        retornoDobraCm: input.retornoDobraCm,
        juntaDilatacaoMm: input.juntaDilatacaoMm,
      },
    ],
  });
  return res;
}
