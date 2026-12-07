import {
  calcularEstruturaMetalon,
  calcularFatorCliqueDigital,
  calcularNestingBobina,
  calcularNestingChapaAcm,
  calcularOpcoesNesting,
  calcularPlanoConsumo,
  calcularPrecoFinal,
  round,
  type ConfigFinanceiraHierarquia,
  type DensidadeCor,
  type FormaPagamentoTipo,
  type MaquinaGeometriaInput,
  type PlanoChapaMultiInput,
  type ResultadoNesting,
  type ResultadoPlanoCalculo,
  type SemaforoMargem,
  type SubstratoGeometriaInput,
  type TipoServicoChapa,
} from "@/lib/metrikgraf/engine";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
  formatDimensionsLabel,
  type SubstrateVariationCandidate,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import type { ConfigFinanceiraCompleta } from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  FormaPagamentoOrcamento,
  OrcamentoAcabamentoDraft,
  OrcamentoItemDraft,
  OrcamentoPayload,
  OrcamentoPlanoDraft,
} from "@/lib/metrikgraf/validators/orcamentos";

export interface ChapaAcmUiConfig {
  tipoServico: TipoServicoChapa;
  fatiamentoModo: "automatico" | "manual";
  colunasManuais: number;
  linhasManuais: number;
  dobraUniforme: boolean;
  dobraSuperiorCm: number;
  dobraInferiorCm: number;
  dobraEsquerdaCm: number;
  dobraDireitaCm: number;
  retornoDobraCm: number;
  juntaDilatacaoCm: number;
  profundidadeTotemCm: number;
  facesTotem: 1 | 2;
  diametroFresaMm: number;
  distanciaEntrePecasMm: number;
  margemBordaChapaMm: number;
}

export interface PainelVisualInput {
  itemLabel: string;
  planoNome: string;
  substratoNome: string;
  substratoTipo: "folha" | "chapa" | "bobina";
  stockWidthCm: number;
  stockHeightCm: number;
  comercialWidthCm: number;
  comercialHeightCm: number;
  bleedMm: number;
  gripperMm: number;
  machineMaxWCm: number;
  machineMaxHCm: number;
  machineMinWCm?: number;
  machineMinHCm?: number;
  custoUnitarioSubstrato?: number;
  custoPorPassada?: number;
  tiragem: number;
  paginasOuVias: number;
  isDuplex: boolean;
  perdaFixaFolhas?: number;
  perdaVariavelPct?: number;
  manualNestingOverride?: number | null;
  multiPlanoChapa?: PlanoChapaMultiInput[];
}

export interface CatalogoCalculo {
  machines: MachineRecord[];
  substrates: SubstrateRecord[];
  finishes: FinishRecord[];
}

export interface PlanoComparadorMaquinaRow {
  maquinaCodigo: string;
  machineName: string;
  categoria: string;
  formatLabel: string;
  nestingText: string;
  tempoMin: number;
  planCost: number;
  custoHoraRkw: number;
  selected: boolean;
  badge?: "Menor Custo" | "Mais Rápida";
}

export interface CalculatedPlanoResult {
  planoId: string;
  planoNome: string;
  substrate: SubstrateRecord | null;
  machine: MachineRecord | null;
  substratoTipo: "folha" | "chapa" | "bobina";
  custoHoraRkwAuto: number;
  custoHoraRkwAplicado: number;
  custoUnitarioSubstratoAuto: number;
  custoUnitarioSubstratoAplicado: number;
  pecasPorFolha: number;
  folhasLiquidasMaquina: number;
  folhasBrutasMaquina: number;
  folhasInteirasEstoque: number;
  metrosLinearesBobina: number;
  metrosQuadradosTotais: number;
  tempoMinCalculado: number;
  tempoMinAplicado: number;
  formatoCorteLabel: string;
  insumoDetalhe: string;
  machineVelocidadeLabel: string;
  velocidadeNominalAplicada?: number;
  tempoAcertoMinAplicado?: number;
  perfilVelocidadeLabel?: string | null;
  custoSubstrato: number;
  custoImpressaoInsumos: number;
  custoMaquinaRkw: number;
  custoHoraHomem?: number;
  custoMetalon: number;
  custoAcessoriosBanner?: number;
  custoAcessoriosLona?: number;
  custoAcessoriosFitaDuplaFace?: number;
  custoAcessoriosAdesivo?: number;
  custoAcessoriosEditorial?: number;
  barrasMetalon: number;
  pesoMetalonKg: number;
  custoTotalPlano: number;
  substratoAutoEscolhidoLabel: string;
  substratoOpcoesTestadas: Array<{
    key: string;
    formatoLabel: string;
    custoSubstrato: number;
    custoTotalPlano: number;
    escolhido: boolean;
  }>;
  comparadorMaquinas: PlanoComparadorMaquinaRow[];
  painelInput: PainelVisualInput;
}

export interface CalculatedAcabamentoResult {
  id: string;
  nome: string;
  categoria: string;
  unidadeCalculo: string;
  checked: boolean;
  custoAutomatico: number;
  custoAplicado: number;
  hasManualOverride: boolean;
  detalhe: string;
  tempoSetupMinAplicado?: number;
  velocidadeHoraAplicada?: number;
  tempoMin?: number;
  exigeOperador?: boolean;
  custoMaterial?: number;
  custoMaoDeObra?: number;
  custoMaquina?: number;
}

export interface RkwComposicaoRow {
  componente: string;
  detalhe: string;
  custo: number;
  pct: string;
  override?: boolean;
}

export interface CalculatedItemResult {
  itemId: string;
  tituloServico: string;
  quantidade: number;
  unidadeComercial: string;
  prazoDiasUteis: number;
  planos: CalculatedPlanoResult[];
  acabamentos: CalculatedAcabamentoResult[];
  custoSubstratoTotal: number;
  custoImpressaoTotal: number;
  custoMaquinaRkwTotal: number;
  custoMetalonTotal: number;
  custoAcabamentosTotal: number;
  custoInsumosAvulsosTotal: number;
  custoInstalacaoTotal: number;
  custoMatrizesTotal: number;
  custoTotalItem: number;
  rkwRows: RkwComposicaoRow[];
  areaTotalM2: number;
  perimetroTotalM: number;
  folhasBrutasTotal: number;
  valorVendaItemComTaxas: number;
  valorUnitarioFinal: number;
}

export interface OverrideAuditEntry {
  escopo: string;
  campo: string;
  valorAutomatico: string;
  valorManual: string;
}

export interface CalculatedOrcamentoResult {
  itens: CalculatedItemResult[];
  custoMaterialTotal: number;
  custoMaquinaRkwTotal: number;
  custoAcabamentosTotal: number;
  custoInstalacaoTotal: number;
  custoMatrizesInsumosTotal: number;
  custoTotal: number;
  impostosAplicadosPct: number;
  margemConfiguradaPct: number;
  taxaPagamentoPct: number;
  valorVendaAvista: number;
  valorCalculadoComTaxas: number;
  valorFinalComTaxas: number;
  valorParcela: number;
  exigeEntrada: boolean;
  valorEntrada: number;
  valorSaldo: number;
  lucroLiquidoReal: number;
  margemRealSobreVendaPct: number;
  semaforoMargem: SemaforoMargem;
  hasTotalManualOverride: boolean;
  overridesDetectados: OverrideAuditEntry[];
}

export interface MultiQtdRow {
  quantidade: number;
  folhasOuChapasEstoque: number;
  custoTotal: number;
  valorVendaTotal: number;
  valorUnitario: number;
  margemRealPct: number;
  isCurrent: boolean;
}

const FALLBACK_SUBSTRATE: SubstrateRecord = {
  id: "fallback-sub",
  preset_origem_codigo: "SUB-PAP-COUCHE170-6696",
  nome: "Papel Couché 170g (66×96 cm)",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 170,
  espessura_mm: 0.16,
  peso_kg: 0,
  sentido_fibra: "longa",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 1.05,
  perda_tecnica_pct: 2,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: true,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: {},
  ativo: true,
};

const FALLBACK_MACHINE: MachineRecord = {
  id: "fallback-maq",
  preset_origem_codigo: "MAQ-DIG-VERSANT180",
  rkw_centro_custo_id: null,
  nome: "Impressora Digital Produção (33×48,8 cm)",
  fabricante: "",
  modelo: "",
  categoria: "digital_folha",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha"],
  perfis_velocidade_json: [
    { id: "padrao", label: "Papel Leve / A4", velocidade_nominal: 2400, unidade_velocidade: "fls/h", padrao: true },
  ],
  operador_tempo_integral: true,
  formato_max_w_mm: 330,
  formato_max_h_mm: 488,
  formato_min_w_mm: 140,
  formato_min_h_mm: 182,
  pinca_mm: 5,
  contrapinca_mm: 4,
  margem_lateral_mm: 4,
  kerf_mm: 0,
  cores_suportadas_json: ["4x4", "4x0", "1x1", "1x0"],
  modos_impressao_json: ["simplex", "duplex"],
  tempo_acerto_min: 6,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 1.5,
  velocidade_nominal: 2400,
  unidade_velocidade: "fls/h",
  fator_eficiencia: 0.85,
  consumo_kwh: 3,
  valor_equipamento: 180000,
  valor_residual: 20000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 16.67,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 86,
  custo_insumo_json: {
    tipo: "clique_digital",
    pb: 0.06,
    cor_traco: 0.18,
    cor_media: 0.28,
    cor_pesada: 0.42,
    cor_chapado: 0.55,
  },
  parametros_especificos_json: {},
  ativo: true,
};

function findSubstrate(substrates: SubstrateRecord[], codigo: string | null): SubstrateRecord {
  if (codigo) {
    const exact = substrates.find(
      (s) => s.preset_origem_codigo === codigo || s.id === codigo
    );
    if (exact) return exact;
  }
  return substrates.find((s) => s.ativo) ?? FALLBACK_SUBSTRATE;
}

function isMachineCompatibleWithSubstrate(m: MachineRecord, s: SubstrateRecord): boolean {
  if (!m.ativo) return false;
  if (s.formato_tipo === "bobina") {
    return m.tipo_alimentacao === "bobina_rolo";
  }
  if (s.formato_tipo === "chapa") {
    return (
      m.tipo_alimentacao === "mesa_rigida" ||
      m.tipo_alimentacao === "corte_cnc" ||
      m.categoria === "laser" ||
      m.categoria === "router_cnc"
    );
  }
  return m.tipo_alimentacao === "folha_plana";
}

function resolveConsumableValues(
  machine: MachineRecord,
  cores: string,
  densidade: DensidadeCor
): { tipoInsumo: string; base: number; extra: number } {
  const ins = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const rawTipo = ins.tipo ? String(ins.tipo) : "";
  const hasClickKeys =
    ins.click_a4_pb !== undefined ||
    ins.click_a4_color !== undefined ||
    ins.click_a3_pb !== undefined ||
    ins.click_a3_color !== undefined ||
    ins.pb !== undefined ||
    ins.cor_media !== undefined;
  const hasInkKeys =
    ins.custo_tinta_m2 !== undefined ||
    ins.custo_tinta_m2_brl !== undefined ||
    ins.custo_m2_tinta !== undefined ||
    ins.custo_m2_medio !== undefined;

  const tipo =
    rawTipo ||
    (machine.categoria === "digital_folha" || hasClickKeys
      ? "clique_digital"
      : machine.categoria === "grande_formato" || hasInkKeys
        ? "tinta_m2"
        : "energia_setup");

  const isPb = cores.startsWith("1");

  if (tipo === "clique_digital") {
    const perfis = Array.isArray(params.perfis_operacao)
      ? (params.perfis_operacao as Array<Record<string, unknown>>)
      : [];
    const perfilNome =
      densidade === "Traco" ? "leve" : densidade === "Media" ? "méd" : "hq";
    const perfilMatch = perfis.find((p) =>
      String(p.perfil ?? "").toLowerCase().includes(perfilNome)
    );
    const clickPerfil = (perfilMatch?.custo_click_brl ?? {}) as Record<string, unknown>;

    if (isPb) {
      const valPb = Number(
        ins.pb ?? clickPerfil.a3_pb ?? ins.click_a3_pb ?? clickPerfil.a4_pb ?? ins.click_a4_pb ?? 0.06
      );
      return { tipoInsumo: "clique_digital", base: valPb, extra: 0 };
    }
    const keyMap: Record<DensidadeCor, string> = {
      Traco: "cor_traco",
      Media: "cor_media",
      Pesada: "cor_pesada",
      Chapado: "cor_chapado",
    };
    const key = keyMap[densidade] ?? "cor_media";
    const valColor = Number(
      ins[key] ??
        clickPerfil.a3_color ??
        ins.click_a3_color ??
        ins.cor_media ??
        (ins.click_a4_color !== undefined ? Number(ins.click_a4_color) * 2 : undefined) ??
        0.28
    );
    return {
      tipoInsumo: "clique_digital",
      base: valColor,
      extra: 0,
    };
  }

  if (tipo === "offset_chapa_tinta") {
    return {
      tipoInsumo: "offset_chapa_tinta",
      base: Number(ins.custo_chapa_un ?? 22),
      extra: Number(ins.custo_tinta_kg ?? 68),
    };
  }

  if (tipo === "tinta_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(
        ins.custo_m2_medio ?? ins.custo_tinta_m2 ?? ins.custo_tinta_m2_brl ?? ins.custo_m2_tinta ?? 4.8
      ),
      extra: 0,
    };
  }

  if (tipo === "dtf_textil_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(ins.tinta_m2 ?? 5.7),
      extra: Number(ins.po_poliamida_m2 ?? 2.88),
    };
  }

  if (tipo === "dtf_uv_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(ins.tinta_uv_m2 ?? 9.9),
      extra: Number(ins.filme_b_m2 ?? 6.5),
    };
  }

  if (tipo === "hora_ferramenta") {
    return {
      tipoInsumo: "hora_ferramenta",
      base: Number(ins.custo_hora ?? 2.0),
      extra: 0,
    };
  }

  return { tipoInsumo: tipo, base: 0, extra: 0 };
}

function toMachineGeom(m: MachineRecord): MaquinaGeometriaInput {
  return {
    nome: m.nome,
    tipoAlimentacao: m.tipo_alimentacao,
    formatoMaxWMm: Math.max(100, m.formato_max_w_mm || 330),
    formatoMaxHMm: Math.max(100, m.formato_max_h_mm || 488),
    formatoMinWMm: Math.max(0, m.formato_min_w_mm || 0),
    formatoMinHMm: Math.max(0, m.formato_min_h_mm || 0),
    pincaMm: Math.max(0, m.pinca_mm || 0),
    contrapincaMm: Math.max(0, m.contrapinca_mm || 0),
    margemLateralMm: Math.max(0, m.margem_lateral_mm || 0),
    kerfMm: Math.max(0, m.kerf_mm || 0),
  };
}

function toSubstrateGeom(s: SubstrateRecord): SubstratoGeometriaInput {
  return {
    nome: s.nome,
    formatoTipo: s.formato_tipo,
    larguraMm: Math.max(100, s.largura_mm || 660),
    alturaMm: s.formato_tipo === "bobina" ? 50000 : Math.max(100, s.altura_mm || 960),
    sentidoFibra: s.sentido_fibra,
    aceitaRetalhoUtil: s.aceita_retalho_util,
    retalhoMinWMm: s.retalho_min_w_mm,
    retalhoMinHMm: s.retalho_min_h_mm,
  };
}

function resolveMachineSpeedAndSetup(
  machine: MachineRecord,
  plano: OrcamentoPlanoDraft,
  allowOverrides: boolean,
): {
  velocidadeNominal: number;
  tempoAcertoMin: number;
  fatorEficiencia: number;
  perfilLabel: string | null;
} {
  const perfis = machine.perfis_velocidade_json ?? [];
  const activeProfile =
    (plano.perfilVelocidadeId ? perfis.find((p) => p.id === plano.perfilVelocidadeId) : undefined) ??
    perfis.find((p) => p.padrao) ??
    perfis[0];

  const baseVel = activeProfile?.velocidade_nominal ?? machine.velocidade_nominal;
  const velocidadeNominal =
    allowOverrides && plano.velocidadeNominalOverride && plano.velocidadeNominalOverride > 0
      ? plano.velocidadeNominalOverride
      : baseVel;
  const tempoAcertoMin =
    allowOverrides && plano.tempoAcertoMinOverride !== null && plano.tempoAcertoMinOverride !== undefined
      ? Math.max(0, plano.tempoAcertoMinOverride)
      : machine.tempo_acerto_min;
  const fatorEficiencia = activeProfile?.fator_eficiencia ?? machine.fator_eficiencia;
  const perfilLabel = plano.perfilVelocidadeLabel ?? activeProfile?.label ?? null;

  return { velocidadeNominal, tempoAcertoMin, fatorEficiencia, perfilLabel };
}

function evaluateSingleMachineOnPlano(params: {
  plano: OrcamentoPlanoDraft;
  item: OrcamentoItemDraft;
  substrate: SubstrateRecord;
  machine: MachineRecord;
  custoUnitarioSub: number;
  custoHoraRkw: number;
  custoHoraHomemPadrao?: number;
  allowManualHoursAndCut: boolean;
}): {
  custoSubstrato: number;
  custoImpressaoInsumos: number;
  custoMaquinaRkw: number;
  custoHoraHomem: number;
  custoMetalon: number;
  custoAcessoriosBanner?: number;
  custoAcessoriosLona?: number;
  custoAcessoriosFitaDuplaFace?: number;
  custoAcessoriosAdesivo?: number;
  custoAcessoriosEditorial?: number;
  barrasMetalon: number;
  pesoMetalonKg: number;
  custoTotalPlano: number;
  pecasPorFolha: number;
  folhasLiquidas: number;
  folhasBrutas: number;
  folhasEstoque: number;
  metrosLinearesBobina: number;
  metrosQuadradosTotais: number;
  tempoMinCalculado: number;
  tempoMinAplicado: number;
  velocidadeNominalAplicada: number;
  tempoAcertoMinAplicado: number;
  perfilVelocidadeLabel: string | null;
  formatoCorteLabel: string;
  insumoDetalhe: string;
} {
  const { plano, item, substrate, machine } = params;
  const speedCfg = resolveMachineSpeedAndSetup(machine, plano, params.allowManualHoursAndCut);
  const horaHomemRate = Math.max(0, params.custoHoraHomemPadrao ?? 0);
  const computeHoraHomemMaquina = (horasAplicadas: number) => {
    const horasOp =
      machine.operador_tempo_integral === false
        ? Math.min(horasAplicadas, speedCfg.tempoAcertoMin / 60)
        : horasAplicadas;
    return round(horasOp * horaHomemRate, 2);
  };
  const qty = Math.max(1, item.quantidade);
  const wMm = Math.max(10, plano.larguraCm * 10);
  const hMm = Math.max(10, plano.alturaCm * 10);
  const subGeom = toSubstrateGeom(substrate);
  const maqGeom = toMachineGeom(machine);
  const consumables = resolveConsumableValues(machine, plano.cores, plano.densidade);

  let custoMetalon = 0;
  let barrasMetalon = 0;
  let pesoMetalonKg = 0;
  if (plano.metalonConfig?.enabled) {
    const met = calcularEstruturaMetalon({
      larguraCm: plano.larguraCm,
      alturaCm: plano.alturaCm,
      profundidadeCm: plano.metalonConfig.profundidadeCm ?? 0,
      recuoPerimetralCm: plano.metalonConfig.recuoPerimetralCm ?? 0,
      perfilLarguraMm: plano.metalonConfig.perfilLarguraMm,
      perfilAlturaMm: plano.metalonConfig.perfilAlturaMm,
      espacamentoVerticalMaxCm: plano.metalonConfig.espacamentoVerticalMaxCm,
      espacamentoHorizontalMaxCm: 120,
      montantesVerticaisOverride: plano.metalonConfig.montantesOverride ?? null,
      comprimentoBarraEstoqueCm: 600,
      kerfSerraMm: 2,
      quantidadeEstruturas: qty,
      custoPorBarra: plano.metalonConfig.custoPorBarra,
      pesoPorMetroKg: plano.metalonConfig.pesoPorMetroKg,
    });
    custoMetalon = met.custoMaterialMetalon;
    barrasMetalon = met.totalBarrasEstoque;
    pesoMetalonKg = met.pesoTotalKg;
  }

  let custoAcessoriosBanner = 0;
  if (plano.bannerConfig?.enabled) {
    const bCfg = plano.bannerConfig;
    let ladoBastaoCm = plano.larguraCm;
    if (bCfg.tipoBolsa === "laterais") ladoBastaoCm = plano.alturaCm;
    else if (bCfg.tipoBolsa === "lado_maior") ladoBastaoCm = Math.max(plano.larguraCm, plano.alturaCm);
    else if (bCfg.tipoBolsa === "lado_menor") ladoBastaoCm = Math.min(plano.larguraCm, plano.alturaCm);

    const metrosBastaoPorPeca = ((ladoBastaoCm + 4) * 2) / 100;
    const totalMetrosBastao = metrosBastaoPorPeca * qty;
    const custoBastao = bCfg.incluirBastao ? totalMetrosBastao * (bCfg.custoBastaoMetro || 1.2) : 0;
    const custoPonteiras = bCfg.incluirPonteiras ? (2 * (bCfg.custoPonteiraPar || 0.8) * qty) : 0;
    const metrosCordaoPorPeca = (ladoBastaoCm + 50) / 100;
    const custoCordao = bCfg.incluirCordao ? (metrosCordaoPorPeca * (bCfg.custoCordaoMetro || 0.4) * qty) : 0;
    custoAcessoriosBanner = round(custoBastao + custoPonteiras + custoCordao, 2);
  }

  let custoAcessoriosLona = 0;
  if (plano.lonaIlhosConfig?.enabled) {
    const lCfg = plano.lonaIlhosConfig;
    const perimetroCm = 2 * (plano.larguraCm + plano.alturaCm);
    let qtdIlhosPorPeca = 4;
    if (lCfg.modoIlhos === "espacamento") {
      const esp = Math.max(10, lCfg.espacamentoCm || 30);
      qtdIlhosPorPeca = Math.max(4, Math.ceil(perimetroCm / esp));
    } else if (lCfg.modoIlhos === "cantos") {
      qtdIlhosPorPeca = 4;
    } else if (lCfg.modoIlhos === "manual") {
      qtdIlhosPorPeca = Math.max(0, lCfg.quantidadeManual || 4);
    }
    const custoIlhos = qtdIlhosPorPeca * (lCfg.custoIlhosUnitario || 0.08) * qty;

    // Cordão de reforço embutido na bainha em todo o perímetro
    const metrosCordaoLona = (perimetroCm / 100) * qty;
    const custoCordaoLona = lCfg.incluirCordaoReforco ? metrosCordaoLona * (lCfg.custoCordaoMetro || 0.40) : 0;

    // Abraçadeiras plásticas por ilhós
    const custoAbracadeiras = lCfg.incluirAbracadeiras ? qtdIlhosPorPeca * (lCfg.custoAbracadeiraUnitario || 0.15) * qty : 0;

    custoAcessoriosLona = round(custoIlhos + custoCordaoLona + custoAbracadeiras, 2);
  }

  let custoAcessoriosFitaDuplaFace = 0;
  if (plano.fitaDuplaFaceConfig?.enabled) {
    const fCfg = plano.fitaDuplaFaceConfig;
    let metrosFitaPorPeca = 0;
    if (fCfg.modo === "perimetro") {
      metrosFitaPorPeca = (2 * (plano.larguraCm + plano.alturaCm)) / 100;
    } else if (fCfg.modo === "tiras_verticais") {
      const esp = Math.max(10, fCfg.espacamentoTirasCm || 30);
      const tiras = Math.ceil(plano.larguraCm / esp) + 1;
      metrosFitaPorPeca = (tiras * plano.alturaCm) / 100;
    } else if (fCfg.modo === "topo_base") {
      metrosFitaPorPeca = (2 * plano.larguraCm) / 100;
    } else if (fCfg.modo === "manual") {
      metrosFitaPorPeca = fCfg.metragemManual || 0;
    }
    custoAcessoriosFitaDuplaFace = round(metrosFitaPorPeca * (fCfg.custoMetroLinear || 1.80) * qty, 2);
  }

  let custoAcessoriosAdesivo = 0;
  if (plano.adesivoConfig?.enabled) {
    const aCfg = plano.adesivoConfig;
    const areaM2PorPeca = (plano.larguraCm * plano.alturaCm) / 10000;
    const totalAreaM2 = areaM2PorPeca * qty;

    const custoLaminacao = aCfg.laminacao !== "sem_laminacao" ? totalAreaM2 * (aCfg.custoLaminacaoM2 || 8.50) : 0;
    const custoDepilacao = aCfg.depilacaoManual ? totalAreaM2 * (aCfg.custoDepilacaoM2 || 6.00) : 0;
    const custoMascara = aCfg.mascaraTransferencia ? totalAreaM2 * (aCfg.custoMascaraM2 || 9.00) : 0;
    const custoInstalacao = aCfg.instalacaoLocal ? totalAreaM2 * (aCfg.custoInstalacaoM2 || 25.00) : 0;

    custoAcessoriosAdesivo = round(custoLaminacao + custoDepilacao + custoMascara + custoInstalacao, 2);
  }

  let custoAcessoriosEditorial = 0;
  if (plano.editorialConfig?.enabled) {
    const eCfg = plano.editorialConfig;
    // Lombada quadrada em mm
    const espessuraLombadaMm = (eCfg.paginasMiolo / 2) * (eCfg.espessuraFolhaMm || 0.095);
    // Custo encadernação hotmelt/grampo por exemplar
    let custoEncadernacaoPorExemplar = 0;
    if (eCfg.tipoEncadernacao === "lombada_quadrada") custoEncadernacaoPorExemplar = 3.50;
    else if (eCfg.tipoEncadernacao === "grampo_cavalo") custoEncadernacaoPorExemplar = 0.80;
    else if (eCfg.tipoEncadernacao === "wire_o") custoEncadernacaoPorExemplar = 4.20;
    else if (eCfg.tipoEncadernacao === "dobra_simples") custoEncadernacaoPorExemplar = 0.30;

    // Laminação capa
    const orelhas = Number(eCfg.orelhasQtd || 0);
    const larguraCapaCm = (2 * plano.larguraCm) + (espessuraLombadaMm / 10) + (orelhas * (eCfg.larguraOrelhaCm || 7));
    const areaCapaM2 = (larguraCapaCm * plano.alturaCm) / 10000;
    const custoLaminacaoCapa = eCfg.laminacaoCapa !== "sem_laminacao" ? areaCapaM2 * 8.50 * qty : 0;
    const custoVernizUv = eCfg.vernizUvLocalizado ? areaCapaM2 * 6.00 * qty : 0;

    custoAcessoriosEditorial = round((custoEncadernacaoPorExemplar * qty) + custoLaminacaoCapa + custoVernizUv, 2);
  }

  if (substrate.formato_tipo === "chapa") {
    const cfg: ChapaAcmUiConfig = plano.chapaConfig ?? {
      tipoServico: "chapa_plana",
      fatiamentoModo: "automatico",
      colunasManuais: 1,
      linhasManuais: 1,
      dobraUniforme: true,
      dobraSuperiorCm: 0,
      dobraInferiorCm: 0,
      dobraEsquerdaCm: 0,
      dobraDireitaCm: 0,
      retornoDobraCm: 0,
      juntaDilatacaoCm: 0,
      profundidadeTotemCm: 25,
      facesTotem: 2,
      diametroFresaMm: 6,
      distanciaEntrePecasMm: 10,
      margemBordaChapaMm: 15,
    };

    const chapaRes = calcularNestingChapaAcm({
      tipoServico: cfg.tipoServico,
      fatiamentoModo: cfg.fatiamentoModo,
      colunasManuais: cfg.colunasManuais,
      linhasManuais: cfg.linhasManuais,
      larguraTotalCm: plano.larguraCm,
      alturaTotalCm: plano.alturaCm,
      profundidadeTotemCm: cfg.profundidadeTotemCm,
      facesTotem: cfg.facesTotem,
      dobraUniforme: cfg.dobraUniforme,
      dobraSuperiorCm: cfg.dobraSuperiorCm,
      dobraInferiorCm: cfg.dobraInferiorCm,
      dobraEsquerdaCm: cfg.dobraEsquerdaCm,
      dobraDireitaCm: cfg.dobraDireitaCm,
      retornoDobraCm: cfg.retornoDobraCm,
      juntaDilatacaoMm: cfg.juntaDilatacaoCm * 10,
      chapaLarguraCm: Math.max(30, substrate.largura_mm / 10),
      chapaAlturaCm: Math.max(30, substrate.altura_mm / 10),
      diametroFresaMm: cfg.diametroFresaMm,
      distanciaEntrePecasMm: cfg.distanciaEntrePecasMm,
      margemBordaChapaMm: cfg.margemBordaChapaMm,
      quantidade: qty,
      custoChapaUnitario: params.custoUnitarioSub,
    });

    const areaM2 = round(
      ((plano.larguraCm * plano.alturaCm) / 10000) * qty,
      3
    );
    const velEff = Math.max(1, speedCfg.velocidadeNominal * speedCfg.fatorEficiencia);
    let horasCalc = speedCfg.tempoAcertoMin / 60;
    if (machine.unidade_velocidade === "mm/min") {
      const perimTotalMm = chapaRes.bandejas.reduce(
        (acc, b) => acc + 2 * (b.larguraPlanificadaCm + b.alturaPlanificadaCm) * 10,
        0
      );
      horasCalc += perimTotalMm / velEff / 60;
    } else if (machine.unidade_velocidade === "m2/h") {
      horasCalc += Math.max(areaM2, 0.2) / velEff;
    } else {
      horasCalc += chapaRes.chapasInteirasNecessarias / velEff;
    }

    const horasAplic =
      params.allowManualHoursAndCut && plano.horasMaquinaOverride && plano.horasMaquinaOverride > 0
        ? plano.horasMaquinaOverride
        : round(horasCalc, 4);

    const custoSubstrato = round(chapaRes.chapasInteirasNecessarias * params.custoUnitarioSub, 2);
    const semImpressao = plano.cores === "sem_impressao";
    const custoImpressaoInsumos =
      consumables.tipoInsumo === "hora_ferramenta"
        ? round(horasAplic * consumables.base, 2)
        : !semImpressao && consumables.tipoInsumo === "tinta_m2"
          ? round(areaM2 * consumables.base, 2)
          : 0;
    const custoMaquinaRkw = round(horasAplic * params.custoHoraRkw, 2);
    const custoHoraHomem = computeHoraHomemMaquina(horasAplic);

    const insumoDetalhe =
      consumables.tipoInsumo === "hora_ferramenta"
        ? `${horasAplic.toFixed(2).replace(".", ",")} h × R$ ${consumables.base.toFixed(2).replace(".", ",")}/h (fresa/laser) • ${machine.nome}`
        : !semImpressao && consumables.tipoInsumo === "tinta_m2"
          ? `${areaM2.toFixed(2).replace(".", ",")} m² × R$ ${consumables.base.toFixed(2).replace(".", ",")}/m² • ${machine.nome}`
          : `Sem Impressão (Corte CNC) • ${machine.nome}`;

    return {
      custoSubstrato,
      custoImpressaoInsumos,
      custoMaquinaRkw,
      custoHoraHomem,
      custoMetalon,
      custoAcessoriosBanner,
      custoAcessoriosLona,
      custoAcessoriosFitaDuplaFace,
      custoAcessoriosAdesivo,
      custoAcessoriosEditorial,
      barrasMetalon,
      pesoMetalonKg,
      custoTotalPlano: round(
        custoSubstrato +
          custoImpressaoInsumos +
          custoMaquinaRkw +
          custoHoraHomem +
          custoMetalon +
          custoAcessoriosBanner +
          custoAcessoriosLona +
          custoAcessoriosFitaDuplaFace +
          custoAcessoriosAdesivo +
          custoAcessoriosEditorial,
        2,
      ),
      pecasPorFolha: chapaRes.bandejas.length,
      folhasLiquidas: chapaRes.chapasInteirasNecessarias,
      folhasBrutas: chapaRes.chapasInteirasNecessarias,
      folhasEstoque: chapaRes.chapasInteirasNecessarias,
      metrosLinearesBobina: 0,
      metrosQuadradosTotais: areaM2,
      tempoMinCalculado: round(horasCalc * 60, 1),
      tempoMinAplicado: round(horasAplic * 60, 1),
      velocidadeNominalAplicada: speedCfg.velocidadeNominal,
      tempoAcertoMinAplicado: speedCfg.tempoAcertoMin,
      perfilVelocidadeLabel: speedCfg.perfilLabel,
      formatoCorteLabel: `${chapaRes.chapasInteirasNecessarias} chapa(s) (${chapaRes.bandejas.length} pçs)`,
      insumoDetalhe,
    };
  }

  if (substrate.formato_tipo === "bobina") {
    const bobRes = calcularNestingBobina({
      larguraPecaCm: plano.larguraCm,
      alturaPecaCm: plano.alturaCm,
      sangriaMm: item.sangriaMm,
      quantidade: qty * Math.max(1, plano.paginasOuVias),
      bocaBobinaCm: Math.min(
        Math.max(30, substrate.largura_mm / 10),
        Math.max(30, machine.formato_max_w_mm / 10)
      ),
      margemLateralMm: machine.margem_lateral_mm || 10,
      sobreposicaoEmendaMm: 20,
      perdaInicialMetros: 0.5,
    });

    const m2Totais = bobRes.metrosQuadradosTotais;
    const custoSubstrato = round(m2Totais * params.custoUnitarioSub, 2);
    const velM2Hora = Math.max(1, speedCfg.velocidadeNominal * speedCfg.fatorEficiencia);
    const horasCalc = round(speedCfg.tempoAcertoMin / 60 + m2Totais / velM2Hora, 4);
    const horasAplic =
      params.allowManualHoursAndCut && plano.horasMaquinaOverride && plano.horasMaquinaOverride > 0
        ? plano.horasMaquinaOverride
        : horasCalc;

    const semImpressao = plano.cores === "sem_impressao";
    const custoImpressaoInsumos = semImpressao
      ? 0
      : round(m2Totais * (consumables.base + consumables.extra), 2);
    const custoMaquinaRkw = round(horasAplic * params.custoHoraRkw, 2);
    const custoHoraHomem = computeHoraHomemMaquina(horasAplic);

    const insumoDetalhe = semImpressao
      ? `Sem Impressão (Recorte) • ${machine.nome}`
      : `${m2Totais.toFixed(2).replace(".", ",")} m² × R$ ${(consumables.base + consumables.extra).toFixed(2).replace(".", ",")}/m² • ${machine.nome}`;

    return {
      custoSubstrato,
      custoImpressaoInsumos,
      custoMaquinaRkw,
      custoHoraHomem,
      custoMetalon,
      custoAcessoriosBanner,
      custoAcessoriosLona,
      custoAcessoriosFitaDuplaFace,
      custoAcessoriosAdesivo,
      custoAcessoriosEditorial,
      barrasMetalon,
      pesoMetalonKg,
      custoTotalPlano: round(
        custoSubstrato +
          custoImpressaoInsumos +
          custoMaquinaRkw +
          custoHoraHomem +
          custoMetalon +
          custoAcessoriosBanner +
          custoAcessoriosLona +
          custoAcessoriosFitaDuplaFace +
          custoAcessoriosAdesivo +
          custoAcessoriosEditorial,
        2,
      ),
      pecasPorFolha: bobRes.colunasPorBoca,
      folhasLiquidas: 0,
      folhasBrutas: 0,
      folhasEstoque: 0,
      metrosLinearesBobina: bobRes.metrosLinearesBrutos,
      metrosQuadradosTotais: m2Totais,
      tempoMinCalculado: round(horasCalc * 60, 1),
      tempoMinAplicado: round(horasAplic * 60, 1),
      velocidadeNominalAplicada: speedCfg.velocidadeNominal,
      tempoAcertoMinAplicado: speedCfg.tempoAcertoMin,
      perfilVelocidadeLabel: speedCfg.perfilLabel,
      formatoCorteLabel: `Bobina ${bobRes.bocaBobinaCm} cm (${bobRes.metrosLinearesBrutos.toFixed(2)} m)`,
      insumoDetalhe,
    };
  }

  const opcoes = calcularOpcoesNesting(subGeom, maqGeom, {
    larguraFinalMm: wMm,
    alturaFinalMm: hMm,
    sangriaMm: item.sangriaMm,
    calhaEntrePecasMm: 2,
    travaFibra: item.travaFibra,
  });

  let bestNesting: ResultadoNesting | undefined = opcoes[0];

  if (params.allowManualHoursAndCut && plano.cutMode === "manual") {
    const manualW = Math.max(50, plano.manualCutWCm * 10);
    const manualH = Math.max(50, plano.manualCutHCm * 10);
    const manualParts = Math.max(1, plano.manualCutParts);
    const wBruta = wMm + 2 * item.sangriaMm;
    const hBruta = hMm + 2 * item.sangriaMm;
    const manchaW = Math.max(10, manualW - 2 * maqGeom.margemLateralMm);
    const manchaH = Math.max(10, manualH - (maqGeom.pincaMm + maqGeom.contrapincaMm));
    const cols0 = Math.floor((manchaW + 2) / (wBruta + 2));
    const rows0 = Math.floor((manchaH + 2) / (hBruta + 2));
    const cols90 = item.travaFibra ? 0 : Math.floor((manchaW + 2) / (hBruta + 2));
    const rows90 = item.travaFibra ? 0 : Math.floor((manchaH + 2) / (wBruta + 2));
    const use90 = cols90 * rows90 > cols0 * rows0;
    const cols = Math.max(1, use90 ? cols90 : cols0);
    const rows = Math.max(1, use90 ? rows90 : rows0);
    bestNesting = {
      corteMae: {
        nomeFormato: `Manual ${manualParts}× (${plano.manualCutWCm}×${plano.manualCutHCm} cm)`,
        formatoN: manualParts,
        ehIrregular: false,
        larguraMaquinaMm: manualW,
        alturaMaquinaMm: manualH,
        aproveitamentoFolhaMaePct: 80,
        geraRetalhoUtil: false,
        retalhoLarguraMm: null,
        retalhoAlturaMm: null,
      },
      papelLarguraMm: manualW,
      papelAlturaMm: manualH,
      manchaUtilLarguraMm: manchaW,
      manchaUtilAlturaMm: manchaH,
      pincaMm: maqGeom.pincaMm,
      contrapincaMm: maqGeom.contrapincaMm,
      margemLateralMm: maqGeom.margemLateralMm,
      orientacao: use90 ? "Paisagem90" : "Retrato0",
      pecasPorFace: cols * rows,
      colunas: cols,
      linhas: rows,
      aproveitamentoManchaPct: 75,
      pecasSvg: [
        {
          indice: 1,
          xMm: maqGeom.margemLateralMm,
          yMm: maqGeom.pincaMm,
          larguraMm: use90 ? hBruta : wBruta,
          alturaMm: use90 ? wBruta : hBruta,
          rotacionada90: use90,
        },
      ],
    };
  } else if (!bestNesting) {
    bestNesting = {
      corteMae: {
        nomeFormato: `Formato 1 (${Math.round(subGeom.larguraMm / 10)}×${Math.round(subGeom.alturaMm / 10)} cm)`,
        formatoN: 1,
        ehIrregular: false,
        larguraMaquinaMm: Math.min(subGeom.larguraMm, maqGeom.formatoMaxWMm),
        alturaMaquinaMm: Math.min(subGeom.alturaMm, maqGeom.formatoMaxHMm),
        aproveitamentoFolhaMaePct: 100,
        geraRetalhoUtil: false,
        retalhoLarguraMm: null,
        retalhoAlturaMm: null,
      },
      papelLarguraMm: Math.min(subGeom.larguraMm, maqGeom.formatoMaxWMm),
      papelAlturaMm: Math.min(subGeom.alturaMm, maqGeom.formatoMaxHMm),
      manchaUtilLarguraMm: Math.max(100, Math.min(subGeom.larguraMm, maqGeom.formatoMaxWMm) - 20),
      manchaUtilAlturaMm: Math.max(100, Math.min(subGeom.alturaMm, maqGeom.formatoMaxHMm) - 20),
      pincaMm: maqGeom.pincaMm,
      contrapincaMm: maqGeom.contrapincaMm,
      margemLateralMm: maqGeom.margemLateralMm,
      orientacao: "Retrato0",
      pecasPorFace: 1,
      colunas: 1,
      linhas: 1,
      aproveitamentoManchaPct: 50,
      pecasSvg: [
        {
          indice: 1,
          xMm: maqGeom.margemLateralMm,
          yMm: maqGeom.pincaMm,
          larguraMm: wMm + 2 * item.sangriaMm,
          alturaMm: hMm + 2 * item.sangriaMm,
          rotacionada90: false,
        },
      ],
    };
  }

  const baseClique = String(
    (machine.parametros_especificos_json as Record<string, unknown> | undefined)?.base_clique ??
      "folha_maquina"
  );
  const ativoAcabs = item.acabamentos.filter((a) => a.checked);

  // No modo automático com múltiplas opções de corte da folha mãe (ex.: Formato 4 vs Formato 16),
  // escolhe o corte que gera o MENOR CUSTO TOTAL REAL (substrato + cliques/insumo + hora-máquina),
  // exatamente como o GE4 faz (evitando escolher formatos minúsculos que multiplicam cliques).
  if (!(params.allowManualHoursAndCut && plano.cutMode === "manual") && opcoes.length > 1) {
    let menorCusto = Number.POSITIVE_INFINITY;
    let melhorOpt = opcoes[0]!;
    for (const cand of opcoes) {
      const sim = calcularPlanoConsumo(
        {
          nomePlano: plano.nome,
          tiragem: qty,
          paginasOuVias: Math.max(1, plano.paginasOuVias),
          ehPaginado: plano.ehPaginado,
          cores: plano.cores,
          densidade: plano.densidade,
          espessuraSubstratoMm: substrate.espessura_mm || 0.12,
          custoUnitarioSubstrato: params.custoUnitarioSub,
          unidadeCompraSubstrato: substrate.unidade_consumo || "folha",
          tempoAcertoMin: speedCfg.tempoAcertoMin,
          perdaAcertoFixa: machine.perda_acerto_fixa,
          perdaVariavelMaquinaPct: machine.perda_variavel_pct,
          quebraAcabamentosCascataPct: ativoAcabs.length > 0 ? 1.5 : 0,
          acertoFixoAcabamentosFolhas: ativoAcabs.length * 3,
          velocidadeNominal: speedCfg.velocidadeNominal,
          unidadeVelocidade: machine.unidade_velocidade,
          fatorEficiencia: speedCfg.fatorEficiencia,
          custoHoraRkwEfetivo: params.custoHoraRkw,
          tipoInsumoMaquina: consumables.tipoInsumo,
          valorInsumoBase: consumables.base,
          valorInsumoExtra: consumables.extra,
          baseClique,
        },
        cand,
        { montagemManualOverride: null, horasMaquinaOverride: null }
      );
      if (
        sim.custoTotalPlano < menorCusto - 0.01 ||
        (Math.abs(sim.custoTotalPlano - menorCusto) <= 0.01 &&
          cand.pecasPorFace > melhorOpt.pecasPorFace)
      ) {
        menorCusto = sim.custoTotalPlano;
        melhorOpt = cand;
      }
    }
    bestNesting = melhorOpt;
  }

  const resConsumo: ResultadoPlanoCalculo = calcularPlanoConsumo(
    {
      nomePlano: plano.nome,
      tiragem: qty,
      paginasOuVias: Math.max(1, plano.paginasOuVias),
      ehPaginado: plano.ehPaginado,
      cores: plano.cores,
      densidade: plano.densidade,
      espessuraSubstratoMm: substrate.espessura_mm || 0.12,
      custoUnitarioSubstrato: params.custoUnitarioSub,
      unidadeCompraSubstrato: substrate.unidade_consumo || "folha",
      tempoAcertoMin: speedCfg.tempoAcertoMin,
      perdaAcertoFixa: machine.perda_acerto_fixa,
      perdaVariavelMaquinaPct: machine.perda_variavel_pct,
      quebraAcabamentosCascataPct: ativoAcabs.length > 0 ? 1.5 : 0,
      acertoFixoAcabamentosFolhas: ativoAcabs.length * 3,
      velocidadeNominal: speedCfg.velocidadeNominal,
      unidadeVelocidade: machine.unidade_velocidade,
      fatorEficiencia: speedCfg.fatorEficiencia,
      custoHoraRkwEfetivo: params.custoHoraRkw,
      tipoInsumoMaquina: consumables.tipoInsumo,
      valorInsumoBase: consumables.base,
      valorInsumoExtra: consumables.extra,
      baseClique,
    },
    bestNesting,
    {
      montagemManualOverride: params.allowManualHoursAndCut ? plano.montagemManualOverride : null,
      horasMaquinaOverride: params.allowManualHoursAndCut ? plano.horasMaquinaOverride : null,
    }
  );

  const tempoCalc =
    params.allowManualHoursAndCut && plano.horasMaquinaOverride && plano.horasMaquinaOverride > 0
      ? calcularPlanoConsumo(
          {
            nomePlano: plano.nome,
            tiragem: qty,
            paginasOuVias: Math.max(1, plano.paginasOuVias),
            ehPaginado: plano.ehPaginado,
            cores: plano.cores,
            densidade: plano.densidade,
            espessuraSubstratoMm: substrate.espessura_mm || 0.12,
            custoUnitarioSubstrato: params.custoUnitarioSub,
            unidadeCompraSubstrato: substrate.unidade_consumo || "folha",
            tempoAcertoMin: speedCfg.tempoAcertoMin,
            perdaAcertoFixa: machine.perda_acerto_fixa,
            perdaVariavelMaquinaPct: machine.perda_variavel_pct,
            quebraAcabamentosCascataPct: ativoAcabs.length > 0 ? 1.5 : 0,
            acertoFixoAcabamentosFolhas: ativoAcabs.length * 3,
            velocidadeNominal: speedCfg.velocidadeNominal,
            unidadeVelocidade: machine.unidade_velocidade,
            fatorEficiencia: speedCfg.fatorEficiencia,
            custoHoraRkwEfetivo: params.custoHoraRkw,
            tipoInsumoMaquina: consumables.tipoInsumo,
            valorInsumoBase: consumables.base,
            valorInsumoExtra: consumables.extra,
            baseClique,
          },
          bestNesting,
          { montagemManualOverride: plano.montagemManualOverride, horasMaquinaOverride: null }
        ).horasTotaisMaquina
      : resConsumo.horasTotaisMaquina;

  const wMaqMm = bestNesting?.corteMae.larguraMaquinaMm ?? machine.formato_max_w_mm;
  const hMaqMm = bestNesting?.corteMae.alturaMaquinaMm ?? machine.formato_max_h_mm;
  const numLados =
    plano.cores.endsWith("4") ||
    plano.cores.endsWith("1") ||
    plano.cores.includes("x4") ||
    plano.cores.includes("x1")
      ? 2
      : 1;
  const fatorClique = calcularFatorCliqueDigital(wMaqMm, hMaqMm, baseClique);
  const insumoDetalhe =
    plano.cores === "sem_impressao"
      ? `Sem Impressão (Somente Corte) • ${machine.nome}`
      : consumables.tipoInsumo === "clique_digital"
        ? (() => {
            const totalCliques = Math.round(
              resConsumo.folhasOuChapasBrutasMaquina * numLados * fatorClique
            );
            const baseLabel =
              baseClique === "equivalente_a4"
                ? `Eq. A4 ×${fatorClique}`
                : baseClique === "duplo_banner" && fatorClique === 2
                  ? "Banner ×2"
                  : "Por Face/Folha";
            return `${totalCliques.toLocaleString("pt-BR")} clq (${baseLabel}) × R$ ${consumables.base.toFixed(2).replace(".", ",")} • ${machine.nome}`;
          })()
        : `${resConsumo.folhasOuChapasBrutasMaquina} fls máq. (${consumables.tipoInsumo === "offset_chapa_tinta" ? "Chapa + Tinta Offset" : "Insumo"}) • ${machine.nome}`;

  const custoHoraHomemFolha = computeHoraHomemMaquina(resConsumo.horasTotaisMaquina);

  return {
    custoSubstrato: resConsumo.custoSubstrato,
    custoImpressaoInsumos: resConsumo.custoImpressaoInsumos,
    custoMaquinaRkw: resConsumo.custoHoraMaquinaRkw,
    custoHoraHomem: custoHoraHomemFolha,
    custoMetalon,
    custoAcessoriosBanner,
    custoAcessoriosLona,
    custoAcessoriosFitaDuplaFace,
    custoAcessoriosAdesivo,
    custoAcessoriosEditorial,
    barrasMetalon,
    pesoMetalonKg,
    custoTotalPlano: round(
      resConsumo.custoTotalPlano +
        custoHoraHomemFolha +
        custoMetalon +
        custoAcessoriosBanner +
        custoAcessoriosLona +
        custoAcessoriosFitaDuplaFace +
        custoAcessoriosAdesivo +
        custoAcessoriosEditorial,
      2,
    ),
    pecasPorFolha: resConsumo.pecasOuPaginasPorFolhaMaquina,
    folhasLiquidas: resConsumo.folhasOuChapasLiquidasMaquina,
    folhasBrutas: resConsumo.folhasOuChapasBrutasMaquina,
    folhasEstoque: resConsumo.folhasOuChapasInteirasEstoque,
    metrosLinearesBobina: resConsumo.metrosLinearesBobina,
    metrosQuadradosTotais: resConsumo.metrosQuadradosTotais,
    tempoMinCalculado: round(tempoCalc * 60, 1),
    tempoMinAplicado: round(resConsumo.horasTotaisMaquina * 60, 1),
    velocidadeNominalAplicada: speedCfg.velocidadeNominal,
    tempoAcertoMinAplicado: speedCfg.tempoAcertoMin,
    perfilVelocidadeLabel: speedCfg.perfilLabel,
    formatoCorteLabel: bestNesting.corteMae.nomeFormato,
    insumoDetalhe,
  };
}

export function buildPainelVisualInputFromPlano(params: {
  item: OrcamentoItemDraft;
  plano: OrcamentoPlanoDraft;
  substrate: SubstrateRecord;
  machine: MachineRecord;
  custoUnitarioSub: number;
  consumoInsumoBase: number;
}): PainelVisualInput {
  const { item, plano, substrate, machine } = params;
  const isDuplex =
    plano.cores.endsWith("4") ||
    plano.cores.endsWith("1") ||
    plano.cores.includes("x4") ||
    plano.cores.includes("x1");

  return {
    itemLabel: item.tituloServico,
    planoNome: plano.nome,
    substratoNome: substrate.nome,
    substratoTipo: substrate.formato_tipo,
    stockWidthCm: Math.max(10, round(substrate.largura_mm / 10, 2)),
    stockHeightCm:
      substrate.formato_tipo === "bobina"
        ? 5000
        : Math.max(10, round(substrate.altura_mm / 10, 2)),
    comercialWidthCm: Math.max(1, plano.larguraCm),
    comercialHeightCm: Math.max(1, plano.alturaCm),
    bleedMm: item.sangriaMm,
    gripperMm: machine.pinca_mm,
    machineMaxWCm: Math.max(10, round(machine.formato_max_w_mm / 10, 2)),
    machineMaxHCm: Math.max(10, round(machine.formato_max_h_mm / 10, 2)),
    machineMinWCm: round(machine.formato_min_w_mm / 10, 2),
    machineMinHCm: round(machine.formato_min_h_mm / 10, 2),
    custoUnitarioSubstrato: params.custoUnitarioSub,
    custoPorPassada: params.consumoInsumoBase,
    tiragem: Math.max(1, item.quantidade),
    paginasOuVias: Math.max(1, plano.paginasOuVias),
    isDuplex,
    perdaFixaFolhas: machine.perda_acerto_fixa,
    perdaVariavelPct: machine.perda_variavel_pct,
    manualNestingOverride: plano.montagemManualOverride,
  };
}

function calcularAcabamentoAutomatico(
  ac: OrcamentoAcabamentoDraft,
  params: {
    qty: number;
    areaTotalM2: number;
    perimetroTotalM: number;
    folhasBrutasTotal: number;
    custoHoraHomemPadrao: number;
  },
  finishesCatalog: FinishRecord[],
  machinesCatalog: MachineRecord[]
): {
  valor: number;
  detalhe: string;
  tempoSetupMinAplicado: number;
  velocidadeHoraAplicada: number;
  tempoMin: number;
  exigeOperador: boolean;
  custoMaterial: number;
  custoMaoDeObra: number;
  custoMaquina: number;
} {
  const ref =
    (ac.acabamentoCodigo
      ? finishesCatalog.find(
          (f) => f.preset_origem_codigo === ac.acabamentoCodigo || f.id === ac.acabamentoCodigo
        )
      : undefined) ??
    finishesCatalog.find((f) => f.nome.toLowerCase() === ac.nome.toLowerCase());

  const unidade = ref?.unidade_calculo ?? ac.unidadeCalculo;
  const insumoUnit = ref?.custo_insumo_unitario ?? ac.custoInsumoAuto;
  const setupMinBase = ref?.tempo_setup_min ?? ac.tempoSetupMinAuto;
  const velHoraBase = ref?.velocidade_hora ?? ac.velocidadeHoraAuto;
  const setupMin =
    ac.tempoSetupMinOverride !== null && ac.tempoSetupMinOverride !== undefined
      ? Math.max(0, ac.tempoSetupMinOverride)
      : setupMinBase;
  const velHora =
    ac.velocidadeHoraOverride !== null && ac.velocidadeHoraOverride !== undefined
      ? Math.max(0, ac.velocidadeHoraOverride)
      : velHoraBase;
  const linkedMaq = ref?.maquina_id
    ? machinesCatalog.find((m) => m.id === ref.maquina_id)
    : undefined;
  const exigeOperador = ac.exigeOperador ?? ref?.exige_operador ?? true;
  const rkwMaqHora = linkedMaq?.custo_hora_rkw_efetivo ?? (!exigeOperador ? (ref?.custo_hora_rkw ?? ac.custoHoraRkwAuto) : 0);

  let mult = params.qty;
  if (unidade === "m2") mult = params.areaTotalM2;
  else if (unidade === "metro_linear") mult = params.perimetroTotalM;
  else if (unidade === "folha") mult = Math.max(1, params.folhasBrutasTotal);
  else if (unidade === "fixo") mult = 1;
  else if (unidade === "hora") mult = Math.max(1, ac.velocidadeHoraOverride ?? (velHora > 0 ? velHora : 1));

  const horasProd = unidade === "hora" ? mult : velHora > 0 ? mult / velHora : 0;
  const horas = setupMin / 60 + horasProd;
  const tempoMin = round(horas * 60, 1);
  const custoMaterial = round((unidade === "hora" ? 0 : mult) * insumoUnit, 2);
  const custoMaquina = round(horas * rkwMaqHora, 2);
  const custoMaoDeObra = exigeOperador ? round(horas * Math.max(0, params.custoHoraHomemPadrao), 2) : 0;
  const valor = round(custoMaterial + custoMaquina + custoMaoDeObra, 2);

  const partesDetalhe = [
    unidade === "hora"
      ? `${horas.toFixed(2)}h`
      : `${mult.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${unidade}`,
    velHora > 0 && unidade !== "hora" ? `${velHora}/h` : null,
    `Tempo: ${tempoMin.toFixed(0)} min`,
    exigeOperador && custoMaoDeObra > 0 ? `Hora-Homem: R$ ${custoMaoDeObra.toFixed(2)}` : null,
    custoMaquina > 0 ? `Máq.: R$ ${custoMaquina.toFixed(2)}` : null,
    custoMaterial > 0 ? `Mat.: R$ ${custoMaterial.toFixed(2)}` : null,
  ].filter(Boolean);

  return {
    valor,
    detalhe: partesDetalhe.join(" • "),
    tempoSetupMinAplicado: setupMin,
    velocidadeHoraAplicada: velHora,
    tempoMin,
    exigeOperador,
    custoMaterial,
    custoMaoDeObra,
    custoMaquina,
  };
}

export function mapFormaPagamentoToEngine(forma: FormaPagamentoOrcamento): FormaPagamentoTipo {
  if (forma === "CartaoCredito") return "CartaoCredito";
  if (forma === "CartaoDebito") return "CartaoDebito";
  if (forma === "Dinheiro") return "Dinheiro";
  return "Pix";
}

export function calcularComparadorMaquinasPlano(params: {
  item: OrcamentoItemDraft;
  plano: OrcamentoPlanoDraft;
  substrate: SubstrateRecord;
  machines: MachineRecord[];
  selectedMachineCode: string | null;
}): PlanoComparadorMaquinaRow[] {
  const exigeImpressao = params.plano.cores !== "sem_impressao";
  const exigeCor = exigeImpressao && !params.plano.cores.startsWith("1");

  const candidates = params.machines.filter((m) => {
    if (!isMachineCompatibleWithSubstrate(m, params.substrate)) return false;
    // Não misturar equipamentos de acabamento/guilhotina na comparação de impressoras
    if (
      exigeImpressao &&
      (m.categoria === "acabamento_equip" ||
        m.categoria === "guilhotina_dobradeira" ||
        (m.categoria === "router_cnc" && params.substrate.formato_tipo === "folha"))
    ) {
      return false;
    }
    // Não recomendar máquina somente P&B (ex.: Ricoh MP 6000) para serviço colorido (4x0 / 4x4)
    if (exigeCor) {
      const ins = (m.custo_insumo_json ?? {}) as Record<string, unknown>;
      const pm = (m.parametros_especificos_json ?? {}) as Record<string, unknown>;
      if (ins.somente_pb === true || pm.modo_cor === "pb") {
        return false;
      }
    }
    return true;
  });
  const list = candidates.length > 0 ? candidates : [FALLBACK_MACHINE];

  const rows = list.slice(0, 12).map((m) => {
    const code = m.preset_origem_codigo || m.id;
    const isSel = params.selectedMachineCode === code || params.selectedMachineCode === m.id;
    const res = evaluateSingleMachineOnPlano({
      plano: params.plano,
      item: params.item,
      substrate: params.substrate,
      machine: m,
      custoUnitarioSub:
        params.plano.custoUnitarioSubstratoOverride ?? params.substrate.custo_unitario,
      custoHoraRkw: isSel && params.plano.custoHoraRkwOverride !== null
        ? params.plano.custoHoraRkwOverride
        : m.custo_hora_rkw_efetivo,
      allowManualHoursAndCut: isSel,
    });
    return {
      maquinaCodigo: code,
      machineName: m.nome,
      categoria: m.categoria,
      formatLabel: res.formatoCorteLabel,
      nestingText:
        params.substrate.formato_tipo === "bobina"
          ? `${res.pecasPorFolha} col • ${res.metrosQuadradosTotais.toFixed(2)} m²`
          : `${res.pecasPorFolha} pçs/fl`,
      tempoMin: res.tempoMinAplicado,
      planCost: res.custoTotalPlano,
      custoHoraRkw: m.custo_hora_rkw_efetivo,
      selected: isSel,
    };
  });

  rows.sort((a, b) => a.planCost - b.planCost);
  if (rows.length > 0) {
    const minCostId = rows[0]!.maquinaCodigo;
    const fastest = [...rows].sort((a, b) => a.tempoMin - b.tempoMin)[0];
    return rows.map((r) => ({
      ...r,
      badge:
        r.maquinaCodigo === minCostId
          ? ("Menor Custo" as const)
          : fastest && r.maquinaCodigo === fastest.maquinaCodigo
            ? ("Mais Rápida" as const)
            : undefined,
    }));
  }
  return rows;
}

export function calcularItemOrcamento(
  item: OrcamentoItemDraft,
  catalog: CatalogoCalculo,
  pricingConfig: ConfigFinanceiraHierarquia,
  formaPagamento: FormaPagamentoTipo,
  parcelasCredito: number,
  custoHoraHomemPadrao = 35,
): CalculatedItemResult {
  const overridesSeen: boolean[] = [];
  const subGroups = buildSubstrateProfileGroups(catalog.substrates);

  const planosCalc: CalculatedPlanoResult[] = item.planos.map((plano) => {
    const codeMatch = findProfileForSubstrateCode(subGroups, plano.substratoCodigo);
    const targetGroup =
      (plano.substratoPerfilKey
        ? subGroups.find((g) => g.profileKey === plano.substratoPerfilKey)
        : undefined) ?? codeMatch.group;
    const targetSpec =
      plano.substratoEspecificacao ?? codeMatch.candidate?.especificacao ?? null;

    let candidates: SubstrateVariationCandidate[] = [];
    if (plano.substratoFormatoModo !== "especifico" && targetGroup) {
      const bySpec = targetSpec
        ? targetGroup.candidates.filter((c) => c.especificacao === targetSpec)
        : targetGroup.candidates;
      candidates = bySpec.length > 0 ? bySpec : targetGroup.candidates;
    } else if (codeMatch.candidate) {
      candidates = [codeMatch.candidate];
    }

    const explicitMachine = plano.maquinaCodigo
      ? catalog.machines.find(
          (m) => m.preset_origem_codigo === plano.maquinaCodigo || m.id === plano.maquinaCodigo
        )
      : undefined;

    let substrate = findSubstrate(catalog.substrates, plano.substratoCodigo);
    let selectedMachine = explicitMachine ?? FALLBACK_MACHINE;
    let winningLabel = formatDimensionsLabel({
      formatoTipo: substrate.formato_tipo,
      larguraMm: substrate.largura_mm,
      alturaMm: substrate.altura_mm,
    });
    const opcoesTestadas: CalculatedPlanoResult["substratoOpcoesTestadas"] = [];

    if (candidates.length > 0) {
      let bestCost = Number.POSITIVE_INFINITY;
      let bestCand = candidates[0]!;
      let bestMachine = explicitMachine ?? FALLBACK_MACHINE;

      for (const cand of candidates) {
        const subCand = cand.substrate;
        const unitCost =
          plano.custoUnitarioSubstratoOverride !== null
            ? plano.custoUnitarioSubstratoOverride
            : subCand.custo_unitario;

        let machineForCand = explicitMachine;
        if (!machineForCand) {
          const compat = catalog.machines.filter((m) =>
            isMachineCompatibleWithSubstrate(m, subCand)
          );
          const pool = compat.length > 0 ? compat : [FALLBACK_MACHINE];
          let minMaqCost = Number.POSITIVE_INFINITY;
          let minMaq = pool[0]!;
          for (const m of pool.slice(0, 12)) {
            const evalRes = evaluateSingleMachineOnPlano({
              plano,
              item,
              substrate: subCand,
              machine: m,
              custoUnitarioSub: unitCost,
              custoHoraRkw: m.custo_hora_rkw_efetivo,
              allowManualHoursAndCut: false,
            });
            if (evalRes.custoTotalPlano < minMaqCost) {
              minMaqCost = evalRes.custoTotalPlano;
              minMaq = m;
            }
          }
          machineForCand = minMaq;
        }

        const evalCand = evaluateSingleMachineOnPlano({
          plano,
          item,
          substrate: subCand,
          machine: machineForCand,
          custoUnitarioSub: unitCost,
          custoHoraRkw: plano.custoHoraRkwOverride ?? machineForCand.custo_hora_rkw_efetivo,
          custoHoraHomemPadrao,
          allowManualHoursAndCut: true,
        });

        opcoesTestadas.push({
          key: cand.key,
          formatoLabel: cand.formatoLabel,
          custoSubstrato: evalCand.custoSubstrato,
          custoTotalPlano: evalCand.custoTotalPlano,
          escolhido: false,
        });

        if (evalCand.custoTotalPlano < bestCost) {
          bestCost = evalCand.custoTotalPlano;
          bestCand = cand;
          bestMachine = machineForCand;
        }
      }

      substrate = bestCand.substrate;
      selectedMachine = bestMachine;
      winningLabel = bestCand.formatoLabel;
      const winIdx = opcoesTestadas.findIndex((o) => o.key === bestCand.key);
      if (winIdx >= 0) {
        opcoesTestadas[winIdx]!.escolhido = true;
      }
    } else {
      const compatMachines = catalog.machines.filter((m) =>
        isMachineCompatibleWithSubstrate(m, substrate)
      );
      if (!explicitMachine) {
        const pool = compatMachines.length > 0 ? compatMachines : [FALLBACK_MACHINE];
        let bestM = pool[0]!;
        let bestCost = Number.POSITIVE_INFINITY;
        for (const m of pool.slice(0, 12)) {
          const res = evaluateSingleMachineOnPlano({
            plano,
            item,
            substrate,
            machine: m,
            custoUnitarioSub:
              plano.custoUnitarioSubstratoOverride ?? substrate.custo_unitario,
            custoHoraRkw: m.custo_hora_rkw_efetivo,
            allowManualHoursAndCut: false,
          });
          if (res.custoTotalPlano < bestCost) {
            bestCost = res.custoTotalPlano;
            bestM = m;
          }
        }
        selectedMachine = bestM;
      }
    }

    const custoUnitSubAuto = substrate.custo_unitario;
    const custoUnitSubAplicado =
      plano.custoUnitarioSubstratoOverride !== null
        ? plano.custoUnitarioSubstratoOverride
        : custoUnitSubAuto;

    const selCode = selectedMachine.preset_origem_codigo || selectedMachine.id;
    const custoHoraRkwAuto = selectedMachine.custo_hora_rkw_efetivo;
    const custoHoraRkwAplicado =
      plano.custoHoraRkwOverride !== null ? plano.custoHoraRkwOverride : custoHoraRkwAuto;

    if (
      plano.custoUnitarioSubstratoOverride !== null ||
      plano.custoHoraRkwOverride !== null ||
      plano.horasMaquinaOverride !== null ||
      plano.montagemManualOverride !== null ||
      plano.cutMode === "manual"
    ) {
      overridesSeen.push(true);
    }

    const evaluated = evaluateSingleMachineOnPlano({
      plano,
      item,
      substrate,
      machine: selectedMachine,
      custoUnitarioSub: custoUnitSubAplicado,
      custoHoraRkw: custoHoraRkwAplicado,
      custoHoraHomemPadrao,
      allowManualHoursAndCut: true,
    });

    const comparadorMaquinas = calcularComparadorMaquinasPlano({
      item,
      plano,
      substrate,
      machines: catalog.machines,
      selectedMachineCode: selCode,
    });

    const consumables = resolveConsumableValues(selectedMachine, plano.cores, plano.densidade);
    const painelInput = buildPainelVisualInputFromPlano({
      item,
      plano,
      substrate,
      machine: selectedMachine,
      custoUnitarioSub: custoUnitSubAplicado,
      consumoInsumoBase: consumables.base,
    });

    return {
      planoId: plano.id,
      planoNome: plano.nome,
      substrate,
      machine: selectedMachine,
      substratoTipo: substrate.formato_tipo,
      custoHoraRkwAuto,
      custoHoraRkwAplicado,
      custoUnitarioSubstratoAuto: custoUnitSubAuto,
      custoUnitarioSubstratoAplicado: custoUnitSubAplicado,
      pecasPorFolha: evaluated.pecasPorFolha,
      folhasLiquidasMaquina: evaluated.folhasLiquidas,
      folhasBrutasMaquina: evaluated.folhasBrutas,
      folhasInteirasEstoque: evaluated.folhasEstoque,
      metrosLinearesBobina: evaluated.metrosLinearesBobina,
      metrosQuadradosTotais: evaluated.metrosQuadradosTotais,
      tempoMinCalculado: evaluated.tempoMinCalculado,
      tempoMinAplicado: evaluated.tempoMinAplicado,
      velocidadeNominalAplicada: evaluated.velocidadeNominalAplicada,
      tempoAcertoMinAplicado: evaluated.tempoAcertoMinAplicado,
      perfilVelocidadeLabel: evaluated.perfilVelocidadeLabel,
      formatoCorteLabel: evaluated.formatoCorteLabel,
      insumoDetalhe: evaluated.insumoDetalhe,
      machineVelocidadeLabel: `${evaluated.velocidadeNominalAplicada} ${selectedMachine.unidade_velocidade} • acerto ${evaluated.tempoAcertoMinAplicado} min${evaluated.perfilVelocidadeLabel ? ` (${evaluated.perfilVelocidadeLabel})` : ""}`,
      custoSubstrato: evaluated.custoSubstrato,
      custoImpressaoInsumos: evaluated.custoImpressaoInsumos,
      custoMaquinaRkw: evaluated.custoMaquinaRkw,
      custoHoraHomem: evaluated.custoHoraHomem,
      custoMetalon: evaluated.custoMetalon,
      barrasMetalon: evaluated.barrasMetalon,
      pesoMetalonKg: evaluated.pesoMetalonKg,
      custoTotalPlano: evaluated.custoTotalPlano,
      substratoAutoEscolhidoLabel: winningLabel,
      substratoOpcoesTestadas: opcoesTestadas,
      comparadorMaquinas,
      painelInput,
    };
  });

  const areaTotalM2 = round(
    item.planos.reduce(
      (acc, p) =>
        acc +
        (((p.larguraCm + item.sangriaMm / 5) * (p.alturaCm + item.sangriaMm / 5)) / 10000) *
          Math.max(1, item.quantidade) *
          Math.max(1, p.paginasOuVias),
      0
    ),
    3
  );
  const perimetroTotalM = round(
    item.planos.reduce(
      (acc, p) =>
        acc + ((p.larguraCm * 2 + p.alturaCm * 2) / 100) * Math.max(1, item.quantidade),
      0
    ),
    3
  );
  const folhasBrutasTotal = planosCalc.reduce((acc, p) => acc + p.folhasBrutasMaquina, 0);

  const acabamentosCalc: CalculatedAcabamentoResult[] = item.acabamentos.map((ac) => {
    const auto = calcularAcabamentoAutomatico(
      ac,
      {
        qty: Math.max(1, item.quantidade),
        areaTotalM2,
        perimetroTotalM,
        folhasBrutasTotal,
        custoHoraHomemPadrao,
      },
      catalog.finishes,
      catalog.machines
    );
    const hasManualOverride = ac.custoManualOverride !== null && ac.custoManualOverride !== undefined;
    const custoAplicado = hasManualOverride ? round(ac.custoManualOverride!, 2) : auto.valor;
    return {
      id: ac.id,
      nome: ac.nome,
      categoria: ac.categoria,
      unidadeCalculo: ac.unidadeCalculo,
      checked: ac.checked,
      custoAutomatico: auto.valor,
      custoAplicado,
      hasManualOverride,
      detalhe: hasManualOverride ? `Preço manual (${auto.detalhe})` : auto.detalhe,
      tempoSetupMinAplicado: auto.tempoSetupMinAplicado,
      velocidadeHoraAplicada: auto.velocidadeHoraAplicada,
      tempoMin: auto.tempoMin,
      exigeOperador: auto.exigeOperador,
      custoMaterial: auto.custoMaterial,
      custoMaoDeObra: auto.custoMaoDeObra,
      custoMaquina: auto.custoMaquina,
    };
  });

  const custoSubstratoTotal = round(
    planosCalc.reduce((s, p) => s + p.custoSubstrato, 0),
    2
  );
  const custoImpressaoTotal = round(
    planosCalc.reduce((s, p) => s + p.custoImpressaoInsumos, 0),
    2
  );
  const custoMaquinaRkwTotal = round(
    planosCalc.reduce((s, p) => s + p.custoMaquinaRkw + (p.custoHoraHomem ?? 0), 0),
    2
  );
  const custoMetalonTotal = round(
    planosCalc.reduce((s, p) => s + p.custoMetalon, 0),
    2
  );
  const custoAcabamentosTotal = round(
    acabamentosCalc.filter((a) => a.checked).reduce((s, a) => s + a.custoAplicado, 0),
    2
  );
  const custoInsumosAvulsosTotal = round(
    item.insumosAvulsos.reduce((s, i) => s + i.quantidade * i.custoUnitario, 0),
    2
  );

  let custoInstalacaoTotal = 0;
  if (item.instalacao.ativo) {
    const baseInst =
      item.instalacao.horasCampo * item.instalacao.valorHoraEquipe +
      item.instalacao.deslocamentoKm * item.instalacao.valorKm +
      item.instalacao.custoInfraEstrutura;
    custoInstalacaoTotal = round(
      item.instalacao.adicionalNoturnoShopping ? baseInst * 1.35 : baseInst,
      2
    );
  }

  const custoMatrizesTotal =
    item.matriz.ativo && !item.matriz.reaproveitar
      ? round(item.matriz.custoConfeccao, 2)
      : 0;

  const custoMaterialAgrupado = round(
    custoSubstratoTotal + custoImpressaoTotal + custoMetalonTotal + custoInsumosAvulsosTotal,
    2
  );
  const custoAcabamentosAgrupado = round(custoAcabamentosTotal + custoMatrizesTotal, 2);
  const custoTotalItem = round(
    custoMaterialAgrupado + custoMaquinaRkwTotal + custoAcabamentosAgrupado + custoInstalacaoTotal,
    2
  );

  const precoItem = calcularPrecoFinal({
    quantidadeItem: Math.max(1, item.quantidade),
    custoMaterial: custoMaterialAgrupado,
    custoMaquinaRkw: custoMaquinaRkwTotal,
    custoAcabamentos: custoAcabamentosAgrupado,
    custoInstalacao: custoInstalacaoTotal,
    config: {
      ...pricingConfig,
      margemTipoOrcamentoPct: item.margemTipoPct ?? pricingConfig.margemTipoOrcamentoPct,
      impostosTipoOrcamentoPct: item.impostosTipoPct ?? pricingConfig.impostosTipoOrcamentoPct,
    },
    formaPagamento,
    parcelasCredito,
  });

  const denomPct = Math.max(0.01, custoTotalItem);
  const pct = (val: number) => `${((val / denomPct) * 100).toFixed(1).replace(".", ",")}%`;

  const rkwRows: RkwComposicaoRow[] = [
    {
      componente: "Substrato / Mídia",
      detalhe: planosCalc
        .map(
          (p) =>
            `${p.planoNome}: ${
              p.substratoTipo === "bobina"
                ? `${p.metrosQuadradosTotais.toFixed(2)} m²`
                : `${p.folhasInteirasEstoque} fls/chp (${p.formatoCorteLabel})`
            }`
        )
        .join(" | "),
      custo: custoSubstratoTotal,
      pct: pct(custoSubstratoTotal),
      override: item.planos.some((p) => p.custoUnitarioSubstratoOverride !== null),
    },
    {
      componente: "Impressão / Cliques / Tinta",
      detalhe: planosCalc.map((p) => p.insumoDetalhe || p.machine?.nome || "Auto").join(" | "),
      custo: custoImpressaoTotal,
      pct: pct(custoImpressaoTotal),
    },
    {
      componente: "Hora-Máquina RKW + Hora-Homem",
      detalhe: planosCalc
        .map(
          (p) =>
            `${p.tempoMinAplicado.toFixed(0)} min (${p.machineVelocidadeLabel}) × R$ ${p.custoHoraRkwAplicado.toFixed(2)}/h${(p.custoHoraHomem ?? 0) > 0 ? ` + Hora-Homem R$ ${(p.custoHoraHomem ?? 0).toFixed(2)}` : ""}`
        )
        .join(" | "),
      custo: custoMaquinaRkwTotal,
      pct: pct(custoMaquinaRkwTotal),
      override: item.planos.some(
        (p) =>
          p.custoHoraRkwOverride !== null ||
          p.horasMaquinaOverride !== null ||
          p.velocidadeNominalOverride !== null ||
          p.tempoAcertoMinOverride !== null,
      ),
    },
  ];

  if (custoMetalonTotal > 0) {
    rkwRows.push({
      componente: "Estrutura Metalon",
      detalhe: planosCalc
        .filter((p) => p.custoMetalon > 0)
        .map((p) => `${p.barrasMetalon} barra(s) 6m (${p.pesoMetalonKg} kg)`)
        .join(" | "),
      custo: custoMetalonTotal,
      pct: pct(custoMetalonTotal),
    });
  }

  rkwRows.push({
    componente: "Acabamentos & Processos",
    detalhe:
      acabamentosCalc
        .filter((a) => a.checked)
        .map((a) => a.nome.split("(")[0]!.trim())
        .join(" + ") || "Nenhum selecionado",
    custo: custoAcabamentosTotal,
    pct: pct(custoAcabamentosTotal),
    override: acabamentosCalc.some((a) => a.checked && a.hasManualOverride),
  });

  if (custoInsumosAvulsosTotal > 0) {
    rkwRows.push({
      componente: "Insumos Avulsos (F8)",
      detalhe: item.insumosAvulsos.map((i) => `${i.quantidade}× ${i.nome}`).join(", "),
      custo: custoInsumosAvulsosTotal,
      pct: pct(custoInsumosAvulsosTotal),
    });
  }

  if (custoMatrizesTotal > 0) {
    rkwRows.push({
      componente: "Matrizes / Facas",
      detalhe: item.matriz.descricao,
      custo: custoMatrizesTotal,
      pct: pct(custoMatrizesTotal),
    });
  }

  if (custoInstalacaoTotal > 0) {
    rkwRows.push({
      componente: "Instalação em Campo",
      detalhe: `${item.instalacao.horasCampo}h + ${item.instalacao.deslocamentoKm}km${
        item.instalacao.adicionalNoturnoShopping ? " (+35% noturno)" : ""
      }`,
      custo: custoInstalacaoTotal,
      pct: pct(custoInstalacaoTotal),
    });
  }

  return {
    itemId: item.id,
    tituloServico: item.tituloServico,
    quantidade: item.quantidade,
    unidadeComercial: item.unidadeComercial,
    prazoDiasUteis: item.prazoDiasUteis,
    planos: planosCalc,
    acabamentos: acabamentosCalc,
    custoSubstratoTotal,
    custoImpressaoTotal,
    custoMaquinaRkwTotal,
    custoMetalonTotal,
    custoAcabamentosTotal,
    custoInsumosAvulsosTotal,
    custoInstalacaoTotal,
    custoMatrizesTotal,
    custoTotalItem,
    rkwRows,
    areaTotalM2,
    perimetroTotalM,
    folhasBrutasTotal,
    valorVendaItemComTaxas: precoItem.valorVendaFinalComTaxas,
    valorUnitarioFinal: precoItem.valorUnitarioFinal,
  };
}

export function calcularOrcamentoCompleto(
  orcamento: Pick<
    OrcamentoPayload,
    | "itens"
    | "formaPagamento"
    | "parcelasCredito"
    | "margemOverridePct"
    | "impostosOverridePct"
    | "totalManualOverride"
  > & {
    condicaoPagamento?: OrcamentoPayload["condicaoPagamento"];
    entradaPct?: number;
  },
  catalog: CatalogoCalculo,
  configFin: ConfigFinanceiraCompleta
): CalculatedOrcamentoResult {
  const hierarquiaBase: ConfigFinanceiraHierarquia = {
    margemGlobalPct: configFin.margem_lucro_padrao_pct,
    margemMinimaAlertaPct: configFin.margem_minima_alerta_pct,
    impostosGlobalPct: configFin.impostos_padrao_pct,
    taxaPixPct: configFin.taxa_pix_pct,
    taxaDinheiroPct: configFin.taxa_dinheiro_pct,
    taxaDebitoPct: configFin.taxa_debito_pct,
    taxasCreditoParcelasPct: configFin.taxas_credito_parcelas_json,
    margemTelaOverridePct: orcamento.margemOverridePct,
    impostosTelaOverridePct: orcamento.impostosOverridePct,
  };

  const formaEng = mapFormaPagamentoToEngine(orcamento.formaPagamento);

  const horaHomemPadrao = configFin.custo_hora_homem_padrao ?? 35;
  const itensCalc = orcamento.itens.map((item) =>
    calcularItemOrcamento(
      item,
      catalog,
      hierarquiaBase,
      formaEng,
      orcamento.parcelasCredito,
      horaHomemPadrao,
    )
  );

  const custoMaterialTotal = round(
    itensCalc.reduce(
      (s, it) =>
        s +
        it.custoSubstratoTotal +
        it.custoImpressaoTotal +
        it.custoMetalonTotal +
        it.custoInsumosAvulsosTotal,
      0
    ),
    2
  );
  const custoMaquinaRkwTotal = round(
    itensCalc.reduce((s, it) => s + it.custoMaquinaRkwTotal, 0),
    2
  );
  const custoAcabamentosTotal = round(
    itensCalc.reduce((s, it) => s + it.custoAcabamentosTotal + it.custoMatrizesTotal, 0),
    2
  );
  const custoInstalacaoTotal = round(
    itensCalc.reduce((s, it) => s + it.custoInstalacaoTotal, 0),
    2
  );
  const custoMatrizesInsumosTotal = round(
    itensCalc.reduce((s, it) => s + it.custoMatrizesTotal + it.custoInsumosAvulsosTotal, 0),
    2
  );
  const custoTotal = round(
    custoMaterialTotal + custoMaquinaRkwTotal + custoAcabamentosTotal + custoInstalacaoTotal,
    2
  );

  const margemEfetivaHierarchy: ConfigFinanceiraHierarquia = {
    ...hierarquiaBase,
    margemTipoOrcamentoPct: orcamento.itens[0]?.margemTipoPct ?? null,
    impostosTipoOrcamentoPct: orcamento.itens[0]?.impostosTipoPct ?? null,
  };

  const consolidado = calcularPrecoFinal({
    quantidadeItem: 1,
    custoMaterial: custoMaterialTotal,
    custoMaquinaRkw: custoMaquinaRkwTotal,
    custoAcabamentos: custoAcabamentosTotal,
    custoInstalacao: custoInstalacaoTotal,
    config: margemEfetivaHierarchy,
    formaPagamento: formaEng,
    parcelasCredito: orcamento.parcelasCredito,
  });

  const hasTotalManualOverride =
    orcamento.totalManualOverride !== null && orcamento.totalManualOverride !== undefined;
  const valorCalculadoComTaxas = consolidado.valorVendaFinalComTaxas;
  const valorFinalComTaxas = hasTotalManualOverride
    ? round(orcamento.totalManualOverride!, 2)
    : valorCalculadoComTaxas;

  const deducoes =
    valorFinalComTaxas *
    ((consolidado.impostosAplicadosPct + consolidado.taxaPagamentoAplicadaPct) / 100);
  const lucroLiquidoReal = round(valorFinalComTaxas - custoTotal - deducoes, 2);
  const margemRealSobreVendaPct =
    valorFinalComTaxas > 0 ? round((lucroLiquidoReal / valorFinalComTaxas) * 100, 2) : 0;

  const semaforoMargem: SemaforoMargem =
    margemRealSobreVendaPct < configFin.margem_minima_alerta_pct
      ? "coral_abaixo_minimo"
      : margemRealSobreVendaPct < configFin.margem_minima_alerta_pct + 8
        ? "ambar_atencao"
        : "indigo_saudavel";

  const numParcelas =
    orcamento.formaPagamento === "CartaoCredito"
      ? Math.max(1, Math.min(12, orcamento.parcelasCredito))
      : 1;
  const valorParcela = round(valorFinalComTaxas / numParcelas, 2);

  const cond = orcamento.condicaoPagamento ?? "a_vista";
  const pctEntrada =
    cond === "sinal_50_50"
      ? 50
      : cond === "entrada_personalizada"
        ? Math.max(0, Math.min(100, orcamento.entradaPct ?? 0))
        : 0;
  const exigeEntrada = pctEntrada > 0;
  const valorEntrada = exigeEntrada ? round(valorFinalComTaxas * (pctEntrada / 100), 2) : 0;
  const valorSaldo = round(Math.max(0, valorFinalComTaxas - valorEntrada), 2);

  const sumRawItems = itensCalc.reduce((s, it) => s + it.valorVendaItemComTaxas, 0);
  const scaleFactor =
    hasTotalManualOverride && sumRawItems > 0 ? valorFinalComTaxas / sumRawItems : 1;

  const itensAjustados: CalculatedItemResult[] = itensCalc.map((it) => {
    const val = round(it.valorVendaItemComTaxas * scaleFactor, 2);
    return {
      ...it,
      valorVendaItemComTaxas: val,
      valorUnitarioFinal: round(val / Math.max(1, it.quantidade), 4),
    };
  });

  const overridesDetectados: OverrideAuditEntry[] = [];
  orcamento.itens.forEach((item, iIdx) => {
    const calcItem = itensAjustados[iIdx];
    item.planos.forEach((p, pIdx) => {
      const calcPlano = calcItem?.planos[pIdx];
      if (!calcPlano) return;
      if (p.custoUnitarioSubstratoOverride !== null) {
        overridesDetectados.push({
          escopo: `Item ${iIdx + 1} / ${p.nome}`,
          campo: "custo_unitario_substrato",
          valorAutomatico: calcPlano.custoUnitarioSubstratoAuto.toFixed(2),
          valorManual: p.custoUnitarioSubstratoOverride.toFixed(2),
        });
      }
      if (p.custoHoraRkwOverride !== null) {
        overridesDetectados.push({
          escopo: `Item ${iIdx + 1} / ${p.nome}`,
          campo: "custo_hora_rkw",
          valorAutomatico: calcPlano.custoHoraRkwAuto.toFixed(2),
          valorManual: p.custoHoraRkwOverride.toFixed(2),
        });
      }
      if (p.horasMaquinaOverride !== null) {
        overridesDetectados.push({
          escopo: `Item ${iIdx + 1} / ${p.nome}`,
          campo: "horas_maquina",
          valorAutomatico: (calcPlano.tempoMinCalculado / 60).toFixed(2),
          valorManual: p.horasMaquinaOverride.toFixed(2),
        });
      }
      if (p.montagemManualOverride !== null) {
        overridesDetectados.push({
          escopo: `Item ${iIdx + 1} / ${p.nome}`,
          campo: "montagem_manual",
          valorAutomatico: "Auto",
          valorManual: String(p.montagemManualOverride),
        });
      }
    });

    item.acabamentos.forEach((ac, aIdx) => {
      const calcAc = calcItem?.acabamentos[aIdx];
      if (ac.checked && ac.custoManualOverride !== null && calcAc) {
        overridesDetectados.push({
          escopo: `Item ${iIdx + 1} / F7 Acabamento`,
          campo: ac.nome,
          valorAutomatico: calcAc.custoAutomatico.toFixed(2),
          valorManual: ac.custoManualOverride.toFixed(2),
        });
      }
    });
  });

  if (orcamento.margemOverridePct !== null) {
    overridesDetectados.push({
      escopo: "Fechamento",
      campo: "margem_lucro_pct",
      valorAutomatico: String(configFin.margem_lucro_padrao_pct),
      valorManual: String(orcamento.margemOverridePct),
    });
  }
  if (hasTotalManualOverride) {
    overridesDetectados.push({
      escopo: "Fechamento",
      campo: "total_manual_override",
      valorAutomatico: valorCalculadoComTaxas.toFixed(2),
      valorManual: valorFinalComTaxas.toFixed(2),
    });
  }

  return {
    itens: itensAjustados,
    custoMaterialTotal,
    custoMaquinaRkwTotal,
    custoAcabamentosTotal,
    custoInstalacaoTotal,
    custoMatrizesInsumosTotal,
    custoTotal,
    impostosAplicadosPct: consolidado.impostosAplicadosPct,
    margemConfiguradaPct: consolidado.margemAplicadaPct,
    taxaPagamentoPct: consolidado.taxaPagamentoAplicadaPct,
    valorVendaAvista: consolidado.valorVendaAvista,
    valorCalculadoComTaxas,
    valorFinalComTaxas,
    valorParcela,
    exigeEntrada,
    valorEntrada,
    valorSaldo,
    lucroLiquidoReal,
    margemRealSobreVendaPct,
    semaforoMargem,
    hasTotalManualOverride,
    overridesDetectados,
  };
}

export function calcularSimulacaoMultiQtd(
  orcamento: OrcamentoPayload,
  itemIndex: number,
  quantidades: number[],
  catalog: CatalogoCalculo,
  configFin: ConfigFinanceiraCompleta
): MultiQtdRow[] {
  const targetItem = orcamento.itens[itemIndex];
  if (!targetItem) return [];

  const uniqueQty = Array.from(
    new Set([targetItem.quantidade, ...quantidades.filter((q) => q > 0)])
  ).sort((a, b) => a - b);

  const hierarquia: ConfigFinanceiraHierarquia = {
    margemGlobalPct: configFin.margem_lucro_padrao_pct,
    margemMinimaAlertaPct: configFin.margem_minima_alerta_pct,
    impostosGlobalPct: configFin.impostos_padrao_pct,
    taxaPixPct: configFin.taxa_pix_pct,
    taxaDinheiroPct: configFin.taxa_dinheiro_pct,
    taxaDebitoPct: configFin.taxa_debito_pct,
    taxasCreditoParcelasPct: configFin.taxas_credito_parcelas_json,
    margemTelaOverridePct: orcamento.margemOverridePct,
    impostosTelaOverridePct: orcamento.impostosOverridePct,
  };
  const formaEng = mapFormaPagamentoToEngine(orcamento.formaPagamento);

  return uniqueQty.map((qtd) => {
    const simulatedItem: OrcamentoItemDraft = { ...targetItem, quantidade: qtd };
    const calcItem = calcularItemOrcamento(
      simulatedItem,
      catalog,
      hierarquia,
      formaEng,
      orcamento.parcelasCredito,
      configFin.custo_hora_homem_padrao ?? 35,
    );
    const deducoes =
      calcItem.valorVendaItemComTaxas * ((hierarquia.impostosGlobalPct + 0) / 100);
    const margemRealPct =
      calcItem.valorVendaItemComTaxas > 0
        ? round(
            ((calcItem.valorVendaItemComTaxas - calcItem.custoTotalItem - deducoes) /
              calcItem.valorVendaItemComTaxas) *
              100,
            2
          )
        : 0;

    return {
      quantidade: qtd,
      folhasOuChapasEstoque: calcItem.planos.reduce(
        (s, p) => s + (p.folhasInteirasEstoque || Math.ceil(p.metrosQuadradosTotais)),
        0
      ),
      custoTotal: calcItem.custoTotalItem,
      valorVendaTotal: calcItem.valorVendaItemComTaxas,
      valorUnitario: calcItem.valorUnitarioFinal,
      margemRealPct,
      isCurrent: qtd === targetItem.quantidade,
    };
  });
}
