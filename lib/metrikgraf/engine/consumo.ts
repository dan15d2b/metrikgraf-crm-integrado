import { round } from "./math";
import type { ResultadoNesting } from "./nesting";
import { avaliarClickGe4 } from "./ge4Formulas";

/** Níveis de cobertura/densidade de tinta ou toner. */
export type DensidadeCor = "Traco" | "Media" | "Pesada" | "Chapado";

/** Regime de impressão frente/verso conforme equipamento e montagem. */
export type RegimeFrenteVerso = "SoFrente" | "FrenteVersoSep" | "TiroRetiro";

/** Entrada completa para cálculo de consumo em cascata, tempos e custos diretos do plano. */
export interface PlanoCalculoInput {
  nomePlano: string;
  tiragem: number;
  paginasOuVias: number;
  ehPaginado: boolean;
  cores: string;
  densidade: DensidadeCor;
  espessuraSubstratoMm: number;
  custoUnitarioSubstrato: number;
  unidadeCompraSubstrato: "folha" | "chapa" | "m2" | string;
  tempoAcertoMin: number;
  perdaAcertoFixa: number;
  perdaVariavelMaquinaPct: number;
  quebraAcabamentosCascataPct: number;
  acertoFixoAcabamentosFolhas: number;
  velocidadeNominal: number;
  unidadeVelocidade: "fls/h" | "m2/h" | "m/min" | "mm/min" | string;
  fatorEficiencia: number;
  custoHoraRkwEfetivo: number;
  tipoInsumoMaquina:
    | "clique_digital"
    | "offset_chapa_tinta"
    | "tinta_m2"
    | "dtf_textil_m2"
    | "dtf_uv_m2"
    | "hora_ferramenta"
    | "energia_setup"
    | string;
  valorInsumoBase: number;
  valorInsumoExtra: number;
  baseClique?: "ge4_a4_a3_banner" | "folha_maquina" | "equivalente_a4" | "duplo_banner" | string;
  /** Tabela de cliques digitais: [A4 PB, A3 PB, Banner PB, A4 Cor, A3 Cor, Banner Cor]. */
  clickVtb?: number[] | null;
  /** Especialização Revista/Livro: páginas por caderno (ex.: 8, 16, 32). */
  paginasPorCaderno?: number | null;
  /** Especialização Bloco: vias e folhas por bloco. */
  numVias?: number | null;
  folhasPorBloco?: number | null;
  /** Número de modelos/artes distintas na tiragem total (Opção A: tiragem dividida entre modelos). */
  numeroModelos?: number | null;
  /** Quando verdadeiro (ex.: gramatura acima do duplex automático ou modo 2 passadas manuais), dobra as passadas em máquina. */
  requer2PassadasManuais?: boolean;
}

/** Extrai (ncf, ncv) de strings de cor como '4x4', '4x0', '4x1', '1x1', '1x0', 'sem_impressao'. */
export function parseCoresFrenteVerso(cores: string): { ncf: number; ncv: number } {
  const c = (cores || "").toLowerCase().trim();
  if (!c || c === "sem_impressao" || c === "0x0") return { ncf: 0, ncv: 0 };
  const m = /^(\d+)\s*[x×]\s*(\d+)$/.exec(c);
  if (m) return { ncf: Number(m[1]) || 0, ncv: Number(m[2]) || 0 };
  if (c === "4") return { ncf: 4, ncv: 0 };
  if (c === "1") return { ncf: 1, ncv: 0 };
  return { ncf: 4, ncv: 0 };
}

/** Calcula o multiplicador de cliques conforme contrato digital (folha inteira vs equivalente A4 vs banner). */
export function calcularFatorCliqueDigital(
  papelLarguraMm: number,
  papelAlturaMm: number,
  baseClique: string = "folha_maquina"
): number {
  const maxDim = Math.max(papelLarguraMm, papelAlturaMm);
  const areaMm2 = Math.max(1, papelLarguraMm * papelAlturaMm);
  if (baseClique === "equivalente_a4") {
    if (areaMm2 <= 235 * 330) return 1;
    return Math.max(2, Math.round(areaMm2 / (210 * 297)));
  }
  if (baseClique === "duplo_banner") {
    return maxDim > 488 ? 2 : 1;
  }
  return 1;
}

/** Overrides manuais auditáveis na camada de consumo e tempo do plano. */
export interface PlanoCalculoOverrides {
  montagemManualOverride?: number | null;
  horasMaquinaOverride?: number | null;
  quebraPctOverride?: number | null;
  perdaFolhasOverride?: number | null;
  numeroAcertosOverride?: number | null;
  cliquesTotalOverride?: number | null;
  clickPrecoUnitarioOverride?: number | null;
}

/** Resultado detalhado do consumo, tempo e custo direto de um plano de produção. */
export interface ResultadoPlanoCalculo {
  nomePlano: string;
  nesting: ResultadoNesting;
  regimeImpressao: RegimeFrenteVerso;
  pecasOuPaginasPorFolhaMaquina: number;
  folhasOuChapasLiquidasMaquina: number;
  folhasOuChapasPerda: number;
  folhasOuChapasBrutasMaquina: number;
  folhasOuChapasInteirasEstoque: number;
  metrosLinearesBobina: number;
  metrosQuadradosTotais: number;
  horasTotaisMaquina: number;
  custoSubstrato: number;
  custoImpressaoInsumos: number;
  custoHoraMaquinaRkw: number;
  custoTotalPlano: number;
  creepTotalMm: number;
  alertaCreep: boolean;
  /** Campos técnicos detalhados de impressão, perda, acertos e cliques. */
  impressoesLiquidas?: number;
  quebraConsolidadaPct?: number;
  horasAcertoMaquina?: number;
  horasImpressaoMaquina?: number;
  cliquesTotal?: number;
  clickPrecoUnitario?: number;
  clickFaixaLabel?: "A4" | "A3" | "Banner" | null;
  numeroAcertos?: number;
  numeroCadernos?: number;
  chapasOffsetTotal?: number;
}

const FATOR_DENSIDADE: Record<DensidadeCor, number> = {
  Traco: 0.65,
  Media: 1.0,
  Pesada: 1.45,
  Chapado: 1.9,
};

/**
 * Calcula consumo de substrato em cascata, perdas de acerto/quebra, tempo de máquina,
 * custos de insumos diretos, custo-hora RKW e creep de lombada.
 */
export function calcularPlanoConsumo(
  input: PlanoCalculoInput,
  nesting: ResultadoNesting,
  overrides: PlanoCalculoOverrides = {}
): ResultadoPlanoCalculo {
  const pecasPorFace =
    overrides.montagemManualOverride && overrides.montagemManualOverride > 0
      ? overrides.montagemManualOverride
      : nesting.pecasPorFace;

  const semImpressao = input.cores === "sem_impressao";
  const ehFrenteVerso =
    !semImpressao &&
    (input.cores.endsWith("1") ||
      input.cores.endsWith("4") ||
      input.cores.includes("x4") ||
      input.cores.includes("x1"));

  const regime: RegimeFrenteVerso = !ehFrenteVerso
    ? "SoFrente"
    : pecasPorFace >= 2 && input.tipoInsumoMaquina === "offset_chapa_tinta" && !input.ehPaginado
      ? "TiroRetiro"
      : "FrenteVersoSep";

  const fatorDensidade = FATOR_DENSIDADE[input.densidade] ?? 1.0;
  const numModelos = Math.max(1, Math.round(input.numeroModelos ?? 1));
  const tempoAcertoEfetivoMin = numModelos > 1 ? Math.max(3, input.tempoAcertoMin) : input.tempoAcertoMin;
  const perdaAcertoEfetiva = numModelos > 1 ? Math.max(1, input.perdaAcertoFixa) : input.perdaAcertoFixa;

  if (input.unidadeCompraSubstrato === "m2" && nesting.corteMae.nomeFormato.startsWith("Bobina")) {
    const totalPecas = input.tiragem * Math.max(1, input.paginasOuVias);
    const linhasBobina = Math.ceil(totalPecas / Math.max(1, nesting.colunas));
    const alturaPecaMm = nesting.pecasSvg[0]?.alturaMm ?? 100;

    const metrosLinearesLiquidos = (linhasBobina * alturaPecaMm) / 1000;
    const metrosLinearesPerda =
      input.perdaAcertoFixa * numModelos +
      metrosLinearesLiquidos * ((input.perdaVariavelMaquinaPct + input.quebraAcabamentosCascataPct) / 100);
    const metrosLinearesBrutos = round(metrosLinearesLiquidos + metrosLinearesPerda, 3);

    const larguraBobinaM = nesting.papelLarguraMm / 1000;
    const m2Totais = round(metrosLinearesBrutos * larguraBobinaM, 3);

    const custoSubstrato = round(m2Totais * input.custoUnitarioSubstrato, 2);
    const velM2Hora = Math.max(0.5, input.velocidadeNominal * input.fatorEficiencia);
    const horasCalculadas = round((tempoAcertoEfetivoMin * numModelos) / 60 + m2Totais / velM2Hora, 4);
    const horasTotais =
      overrides.horasMaquinaOverride && overrides.horasMaquinaOverride > 0
        ? overrides.horasMaquinaOverride
        : horasCalculadas;

    let custoInsumo = semImpressao
      ? 0
      : round(m2Totais * (input.valorInsumoBase * fatorDensidade + input.valorInsumoExtra), 2);
    if (input.tipoInsumoMaquina === "hora_ferramenta") {
      custoInsumo = round(horasTotais * input.valorInsumoBase, 2);
    }

    const custoRkw = round(horasTotais * input.custoHoraRkwEfetivo, 2);

    return {
      nomePlano: input.nomePlano,
      nesting,
      regimeImpressao: regime,
      pecasOuPaginasPorFolhaMaquina: pecasPorFace,
      folhasOuChapasLiquidasMaquina: 0,
      folhasOuChapasPerda: 0,
      folhasOuChapasBrutasMaquina: 0,
      folhasOuChapasInteirasEstoque: 0,
      metrosLinearesBobina: metrosLinearesBrutos,
      metrosQuadradosTotais: m2Totais,
      horasTotaisMaquina: horasTotais,
      custoSubstrato,
      custoImpressaoInsumos: custoInsumo,
      custoHoraMaquinaRkw: custoRkw,
      custoTotalPlano: round(custoSubstrato + custoInsumo + custoRkw, 2),
      creepTotalMm: 0,
      alertaCreep: false,
    };
  }

  const paginasOuPecasPorFolhaMaq = input.ehPaginado
    ? pecasPorFace * (ehFrenteVerso ? 2 : 1)
    : pecasPorFace;

  const blocoMult =
    (input.numVias && input.numVias > 0) || (input.folhasPorBloco && input.folhasPorBloco > 0)
      ? Math.max(1, input.numVias ?? 1) * Math.max(1, input.folhasPorBloco ?? 1)
      : Math.max(1, input.paginasOuVias);
  const demandaTotalUnidades = input.tiragem * blocoMult;
  const folhasLiquidasMaq =
    numModelos > 1
      ? Math.ceil(demandaTotalUnidades / numModelos / Math.max(1, paginasOuPecasPorFolhaMaq)) *
        numModelos
      : Math.ceil(demandaTotalUnidades / Math.max(1, paginasOuPecasPorFolhaMaq));

  const formatoN = Math.max(1, nesting.corteMae.formatoN);
  const folhasLiquidasBaseMae = Math.max(
    folhasLiquidasMaq,
    Math.ceil(folhasLiquidasMaq / formatoN) * formatoN
  );

  const numeroCadernosCalc =
    input.ehPaginado && input.paginasPorCaderno && input.paginasPorCaderno > 0
      ? Math.max(1, Math.ceil(Math.max(1, input.paginasOuVias) / input.paginasPorCaderno))
      : 1;
  const numeroAcertos =
    overrides.numeroAcertosOverride !== null && overrides.numeroAcertosOverride !== undefined
      ? Math.max(1, Math.round(overrides.numeroAcertosOverride))
      : numeroCadernosCalc * numModelos;

  const pctQuebraTotal =
    overrides.quebraPctOverride !== null && overrides.quebraPctOverride !== undefined
      ? Math.max(0, overrides.quebraPctOverride) / 100
      : (input.perdaVariavelMaquinaPct + input.quebraAcabamentosCascataPct) / 100;
  const folhasPerda =
    overrides.perdaFolhasOverride !== null && overrides.perdaFolhasOverride !== undefined
      ? Math.max(0, Math.round(overrides.perdaFolhasOverride))
      : overrides.quebraPctOverride !== null && overrides.quebraPctOverride !== undefined
        ? Math.ceil(folhasLiquidasBaseMae * pctQuebraTotal)
        : Math.ceil(
            (perdaAcertoEfetiva + input.acertoFixoAcabamentosFolhas) * numeroAcertos +
              folhasLiquidasMaq * pctQuebraTotal
          );
  const folhasBrutasMaq = folhasLiquidasMaq + folhasPerda;
  const folhasInteirasEstoque = Math.ceil(folhasBrutasMaq / formatoN);
  const quebraConsolidadaPct =
    overrides.quebraPctOverride !== null && overrides.quebraPctOverride !== undefined
      ? round(overrides.quebraPctOverride, 2)
      : folhasLiquidasBaseMae > 0
        ? round((folhasPerda / folhasLiquidasBaseMae) * 100, 2)
        : 0;

  const { ncf, ncv } = parseCoresFrenteVerso(input.cores);
  const numLados = semImpressao ? 0 : ncv > 0 ? 2 : 1;
  const impressoesLiquidas = folhasLiquidasMaq * Math.max(1, numLados);

  const m2FolhaMaquina = (nesting.papelLarguraMm / 1000) * (nesting.papelAlturaMm / 1000);
  const m2TotaisFolhas = round(folhasBrutasMaq * m2FolhaMaquina, 3);
  const custoSubstratoFolha = round(folhasInteirasEstoque * input.custoUnitarioSubstrato, 2);

  const hasGe4ClickVtb =
    input.tipoInsumoMaquina === "clique_digital" &&
    Array.isArray(input.clickVtb) &&
    input.clickVtb.length >= 6;

  let horasAcerto = round((tempoAcertoEfetivoMin * numeroAcertos) / 60, 4);
  let horasImpr = 0;
  let horasCalculadas: number;
  if (input.unidadeVelocidade === "mm/min") {
    const p = nesting.pecasSvg[0];
    const perimetroPecaMm = p ? 2 * (p.larguraMm + p.alturaMm) : 1000;
    const perimetroTotalMm = demandaTotalUnidades * perimetroPecaMm;
    const velMmMin = Math.max(10, input.velocidadeNominal * input.fatorEficiencia);
    horasImpr = round(perimetroTotalMm / velMmMin / 60, 4);
    horasCalculadas = round(horasAcerto + horasImpr, 4);
  } else if (hasGe4ClickVtb) {
    const velFlsHora = Math.max(10, input.velocidadeNominal * input.fatorEficiencia);
    // Quando o papel exige 2 passadas manuais (sem duplex automático), há um segundo acerto de virada
    // e as folhas de perda entram nas passadas efetivas de máquina.
    const acertosEfetivos =
      ehFrenteVerso && input.requer2PassadasManuais ? numeroAcertos * 2 : numeroAcertos;
    const acertoRaw = (tempoAcertoEfetivoMin * acertosEfetivos) / 60;
    const passadasClick =
      ehFrenteVerso && input.requer2PassadasManuais
        ? folhasBrutasMaq * 2
        : impressoesLiquidas;
    const imprRaw = passadasClick / velFlsHora;
    horasAcerto = round(acertoRaw, 2);
    horasImpr = round(imprRaw, 2);
    horasCalculadas = round(acertoRaw + imprRaw, 2);
  } else {
    const passadasMaquina =
      ehFrenteVerso &&
      (input.tipoInsumoMaquina === "offset_chapa_tinta" || input.requer2PassadasManuais)
        ? folhasBrutasMaq * 2
        : folhasBrutasMaq;
    const velFlsHora = Math.max(10, input.velocidadeNominal * input.fatorEficiencia);
    horasImpr = round(passadasMaquina / velFlsHora, 4);
    horasCalculadas = round(horasAcerto + horasImpr, 4);
  }

  const horasMaq =
    overrides.horasMaquinaOverride && overrides.horasMaquinaOverride > 0
      ? overrides.horasMaquinaOverride
      : horasCalculadas;

  const custoRkwFolha = round(horasMaq * input.custoHoraRkwEfetivo, 2);

  let custoInsumosFolha = 0;
  let cliquesTotal = 0;
  let clickPrecoUnitario = 0;
  let clickFaixaLabel: "A4" | "A3" | "Banner" | null = null;
  let chapasOffsetTotal = 0;
  if (!semImpressao) {
    if (input.tipoInsumoMaquina === "clique_digital") {
      if (hasGe4ClickVtb) {
        const resClick = avaliarClickGe4({
          folhasBrutasMaquina: folhasBrutasMaq,
          l1cMm: nesting.papelLarguraMm,
          l2cMm: nesting.papelAlturaMm,
          ncf,
          ncv,
          vtb: input.clickVtb!,
        });
        cliquesTotal = resClick.totalCliques;
        clickPrecoUnitario = resClick.precoUnitarioMedio;
        clickFaixaLabel = resClick.faixaLabel;
        custoInsumosFolha = resClick.custoTotal;
      } else {
        const fatorClique = calcularFatorCliqueDigital(
          nesting.papelLarguraMm,
          nesting.papelAlturaMm,
          input.baseClique
        );
        const cliques = folhasBrutasMaq * (ehFrenteVerso ? 2 : 1) * fatorClique;
        cliquesTotal = cliques;
        clickPrecoUnitario = input.valorInsumoBase;
        custoInsumosFolha = round(cliques * input.valorInsumoBase, 2);
      }
      if (
        overrides.cliquesTotalOverride !== null &&
        overrides.cliquesTotalOverride !== undefined
      ) {
        cliquesTotal = Math.max(0, overrides.cliquesTotalOverride);
      }
      if (
        overrides.clickPrecoUnitarioOverride !== null &&
        overrides.clickPrecoUnitarioOverride !== undefined
      ) {
        clickPrecoUnitario = Math.max(0, overrides.clickPrecoUnitarioOverride);
      }
      if (
        overrides.cliquesTotalOverride !== null && overrides.cliquesTotalOverride !== undefined ||
        overrides.clickPrecoUnitarioOverride !== null && overrides.clickPrecoUnitarioOverride !== undefined
      ) {
        custoInsumosFolha = round(cliquesTotal * clickPrecoUnitario, 2);
      }
    } else if (input.tipoInsumoMaquina === "offset_chapa_tinta") {
      const numCores = input.cores.startsWith("4") ? 4 : input.cores.startsWith("2") ? 2 : 1;
      const chapasBase = regime === "FrenteVersoSep" ? numCores * 2 : numCores;
      chapasOffsetTotal = chapasBase * numeroAcertos;
      const custoChapas = chapasOffsetTotal * input.valorInsumoBase;

      const areaImprM2 = (nesting.manchaUtilLarguraMm / 1000) * (nesting.manchaUtilAlturaMm / 1000);
      const tintaKg =
        (1.1 * 1.0 * 0.5 * areaImprM2 * folhasBrutasMaq * (ehFrenteVerso ? 2 : 1) * (0.25 * fatorDensidade)) / 353;
      const custoTinta = tintaKg * input.valorInsumoExtra;
      custoInsumosFolha = round(custoChapas + custoTinta, 2);
    } else if (input.tipoInsumoMaquina === "tinta_m2") {
      custoInsumosFolha = round(
        m2TotaisFolhas * (input.valorInsumoBase * fatorDensidade + input.valorInsumoExtra),
        2
      );
    }
  } else if (input.tipoInsumoMaquina === "hora_ferramenta") {
    custoInsumosFolha = round(horasMaq * input.valorInsumoBase, 2);
  }

  let creepMm = 0;
  if (input.ehPaginado && input.paginasOuVias >= 16 && input.espessuraSubstratoMm > 0) {
    creepMm = round((input.paginasOuVias / 4) * input.espessuraSubstratoMm, 2);
  }

  return {
    nomePlano: input.nomePlano,
    nesting,
    regimeImpressao: regime,
    pecasOuPaginasPorFolhaMaquina: paginasOuPecasPorFolhaMaq,
    folhasOuChapasLiquidasMaquina: folhasLiquidasMaq,
    folhasOuChapasPerda: folhasPerda,
    folhasOuChapasBrutasMaquina: folhasBrutasMaq,
    folhasOuChapasInteirasEstoque: folhasInteirasEstoque,
    metrosLinearesBobina: 0,
    metrosQuadradosTotais: m2TotaisFolhas,
    horasTotaisMaquina: horasMaq,
    custoSubstrato: custoSubstratoFolha,
    custoImpressaoInsumos: custoInsumosFolha,
    custoHoraMaquinaRkw: custoRkwFolha,
    custoTotalPlano: round(custoSubstratoFolha + custoInsumosFolha + custoRkwFolha, 2),
    creepTotalMm: creepMm,
    alertaCreep: creepMm > 1.0,
    impressoesLiquidas,
    quebraConsolidadaPct,
    horasAcertoMaquina: horasAcerto,
    horasImpressaoMaquina: horasImpr,
    cliquesTotal,
    clickPrecoUnitario,
    clickFaixaLabel,
    numeroAcertos,
    numeroCadernos: numeroCadernosCalc,
    chapasOffsetTotal,
  };
}
