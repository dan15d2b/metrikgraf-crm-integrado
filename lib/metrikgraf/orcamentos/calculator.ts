import {
  avaliarFormulaGe4,
  calcularEstruturaMetalon,
  calcularFatorCliqueDigital,
  calcularGuilhotinaAutomaticaGe4,
  calcularNestingBobina,
  calcularNestingChapaAcm,
  calcularOpcoesNesting,
  calcularPlanoConsumo,
  calcularPrecoFinal,
  GE4_FORMULAS_CATALOGO,
  parseCoresFrenteVerso,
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
import {
  formatGe4HoursLabel,
  getGe4FinishSpec,
} from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { MachineDensityMode } from "@/lib/metrikgraf/validators/cadastros";
import { toImpositionFormatTipo } from "@/lib/metrikgraf/catalog/categories";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
  formatDimensionsLabel,
  type SubstrateVariationCandidate,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import type { ConfigFinanceiraCompleta } from "@/lib/metrikgraf/orcamentos/defaults";
import {
  calcularEspessuraFolhaMm,
  calcularLombadaEditorial,
} from "@/lib/metrikgraf/engine/papelEspessura";
import {
  calcularCompensacaoAcmCmPorLado,
  calcularSobrasAcabamentoCm,
  isImpressaoTerceiros,
  isSemImpressao,
  MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
  sanitizeTextoSemTerceirizacao,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import {
  avaliarSemaforoMargem,
  calcularFechamentoFinanceiro,
  type DescontoTipoOrcamento,
} from "@/lib/metrikgraf/orcamentos/fechamento";
import {
  calcularCapaContracapaBloco,
  calcularPerimetroRealPlanoM,
  calcularTintaBrancaUvPlano,
} from "@/lib/metrikgraf/orcamentos/extrasTecnicos";
import {
  resolveCorteChapaSpacingMm,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import {
  getFatorUnidadeComercial,
  resolveQuantidadeProducao,
} from "@/lib/metrikgraf/orcamentos/numberFormat";

export {
  avaliarSemaforoMargem,
  calcularFechamentoFinanceiro,
  getFatorUnidadeComercial,
  resolveQuantidadeProducao,
};
import {
  isFinishingOrCutMachine,
  isMachineColorCompatible,
  isMachineCompatibleWithPlano,
  resolveMachineBannerConfig,
  resolveMachineDuplexConfig,
  resolveMachineWeightBounds,
} from "@/lib/metrikgraf/orcamentos/machineRules";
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
  sobraLarguraExtraCm?: number;
  sobraAlturaExtraCm?: number;
  sobraResumo?: string;
  bobinaRotacaoModo?: "auto" | "0" | "90";
  margemLateralBobinaMm?: number;
  espacamentoPecasBobinaMm?: number;
  acertoBobinaMetros?: number;
  larguraSoldaCm?: number;
  confirmarEmendaBobina?: boolean;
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
  incompativelMotivo?: string;
  /** Colunas extras estilo GE4: FF | MO | FI | Máquina | Material | Dif.custo */
  ff?: number;
  mo?: string;
  fi?: number;
  corteWCm?: number;
  corteHCm?: number;
  formatoCorteN?: number;
  montagem?: number;
  materialLabel?: string;
  difCusto?: number;
  melhorDaMaquina?: boolean;
}

export interface F5CalculoLinha {
  ordem: number;
  planoNumero: number | null;
  descricao: string;
  quantidade: number;
  unidade: string;
  precoUnitario: number;
  custoTotal: number;
  tipo: "Prod" | "3os" | "MP";
}

export interface F5CalculoResumo {
  materiaPrima: number;
  servicos3os: number;
  producao: number;
  custoTotal: number;
  comissoes: number;
  contribuicaoMarginalValor: number;
  contribuicaoMarginalPct: number;
  cfAtingidoPct: number;
  cfAtingidoValor: number;
}

export interface ChapaNestingPreviewData {
  chapaLarguraCm: number;
  chapaAlturaCm: number;
  margemBordaCm: number;
  espacamentoCorteCm: number;
  chapasNecessarias: number;
  pecasNaChapa1: number;
  aproveitamentoPct: number;
  retalhoLivreWCm: number;
  retalhoLivreHCm: number;
  bandejasChapa1: Array<{
    id: string;
    titulo: string;
    xCm: number;
    yCm: number;
    wCm: number;
    hCm: number;
    rotacionada90: boolean;
  }>;
}

export interface BobinaDiagnostico {
  bocaBobinaCm: number;
  bocaUtilCm: number;
  bocaMaquinaCm: number;
  limiteMotivo: "ok" | "roletes_boca_util" | "excede_midia" | "excede_maquina";
  precisaEmenda: boolean;
  emendaConfirmada: boolean;
  ajustadoNaBocaUtil: boolean;
  ajusteBocaUtilConfirmado: boolean;
  numeroFaixas: number;
  sobreposicaoEmendaCm: number;
  acertoMaquinaCm: number;
  metrosLiquidos: number;
  larguraImpressaUtilCm: number;
  alturaImpressaUtilCm: number;
}

export interface ChapaDiagnostico {
  fatiada: boolean;
  colsFatiamento: number;
  rowsFatiamento: number;
  chapaUtilWCm: number;
  chapaUtilHCm: number;
  cabeNaChapaFisica: boolean;
  fatiamentoConfirmado: boolean;
  ajustadoNaAreaUtil: boolean;
  sobreposicaoManualCm: number;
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
  folhasPerda?: number;
  folhasBrutasMaquina: number;
  folhasInteirasEstoque: number;
  folhaMaeWCm?: number;
  folhaMaeHCm?: number;
  corteMaqWCm?: number;
  corteMaqHCm?: number;
  formatoCorteN?: number;
  colunas?: number;
  linhas?: number;
  aparaPct?: number;
  pesoEstimadoKg?: number;
  lombadaMm?: number;
  espessuraFolhaMm?: number;
  bulkUsado?: number;
  alertasTecnicos?: string[];
  densidadeModoId?: string | null;
  densidadeModoLabel?: string | null;
  densidadeCustoUnitario?: number;
  densidadeUnidade?: string;
  /** Campos técnicos GE4 exibidos na Ficha do Plano e F5-Cálculos */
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
  tiroRetiro?: boolean;
  montagemTexto?: string;
  pecasPorFolhaMae?: number;
  precoKgSubstrato?: number;
  metrosLinearesBobina: number;
  metrosQuadradosTotais: number;
  bobinaRotated90?: boolean;
  bobinaDiagnostico?: BobinaDiagnostico | null;
  chapaDiagnostico?: ChapaDiagnostico | null;
  chapaNestingPreview?: ChapaNestingPreviewData | null;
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
  custoTintaBrancaUv?: number;
  custoCortePerimetro?: number;
  custoCapaContracapaBloco?: number;
  perimetroRealPlanoM?: number;
  tintaBrancaUvDetalhe?: string | null;
  cortePerimetroDetalhe?: string | null;
  capaContracapaDetalhe?: string | null;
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
  /** Detalhamento para F5-Cálculos (GE4) */
  horasAplicadas?: number;
  custoHoraRkwAplicado?: number;
  quantidadeMaterial?: number;
  precoMaterialUnitario?: number;
  materialNome?: string | null;
  materialUnidade?: string | null;
  custoDireto?: number;
  tipoF5?: "Prod" | "3os" | "MP";
  avisoOperador?: string | null;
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
  f5Linhas?: F5CalculoLinha[];
  f5Resumo?: F5CalculoResumo;
  areaTotalM2: number;
  perimetroTotalM: number;
  folhasBrutasTotal: number;
  valorVendaItemComTaxas: number;
  valorUnitarioFinal: number;
  hasManualOverride?: boolean;
  incluirNaProposta?: boolean;
  ehTerceirizado?: boolean;
  lombadaMm?: number;
  wireoBitolaSugerida?: string | null;
  acabamentosComPendencia?: string[];
  formaPagamentoItem?: FormaPagamentoOrcamento;
  condicaoPagamentoItem?: string;
  condicaoPagamentoTextoItem?: string;
  entradaPctItem?: number;
  valorEntradaItem?: number;
  valorSaldoItem?: number;
  valorParcelaItem?: number;
  taxaPagamentoAplicadaItemPct?: number;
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
  comissaoAplicadaPct: number;
  margemConfiguradaPct: number;
  taxaPagamentoPct: number;
  subtotalItensComTaxas?: number;
  descontoTipo?: DescontoTipoOrcamento;
  descontoValorInput?: number;
  descontoValorAplicado?: number;
  acrescimoValorAplicado?: number;
  freteAplicado?: number;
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

const NO_PRINT_CHAPA_MACHINE: MachineRecord = {
  ...FALLBACK_MACHINE,
  id: "no-print-chapa",
  preset_origem_codigo: "SEM-IMPRESSAO-CHAPA",
  nome: "Sem impressão direta (Chapa / Acabamento)",
  categoria: "impressao_mesa_rigida",
  tipo_alimentacao: "mesa_rigida",
  tipos_midia_json: ["chapa"],
  perfis_velocidade_json: [],
  operador_tempo_integral: false,
  formato_max_w_mm: 3000,
  formato_max_h_mm: 5000,
  formato_min_w_mm: 50,
  formato_min_h_mm: 50,
  pinca_mm: 0,
  contrapinca_mm: 0,
  margem_lateral_mm: 0,
  tempo_acerto_min: 0,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 0,
  velocidade_nominal: 1,
  unidade_velocidade: "m2/h",
  fator_eficiencia: 1,
  custo_hora_rkw_manual: 0,
  valor_equipamento: 0,
  valor_residual: 0,
  depreciacao_hora: 0,
  custo_hora_rkw_efetivo: 0,
  cores_suportadas_json: ["0x0", "sem_impressao"],
  modos_impressao_json: [],
  custo_insumo_json: { tipo: "nenhum" },
};

const IMPRESSAO_TERCEIROS_MACHINE: MachineRecord = {
  ...FALLBACK_MACHINE,
  id: "impressao-terceiros",
  preset_origem_codigo: MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
  nome: "Impressão de Terceiros",
  categoria: "digital_laser",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha", "chapa", "bobina"],
  perfis_velocidade_json: [],
  operador_tempo_integral: false,
  formato_max_w_mm: 5000,
  formato_max_h_mm: 5000,
  formato_min_w_mm: 50,
  formato_min_h_mm: 50,
  pinca_mm: 10,
  contrapinca_mm: 5,
  margem_lateral_mm: 5,
  tempo_acerto_min: 0,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 2,
  velocidade_nominal: 1000,
  unidade_velocidade: "fls/h",
  fator_eficiencia: 1,
  custo_hora_rkw_manual: 0,
  valor_equipamento: 0,
  valor_residual: 0,
  depreciacao_hora: 0,
  custo_hora_rkw_efetivo: 0,
  cores_suportadas_json: ["4x4", "4x0", "4x1", "1x1", "1x0", "sem_impressao"],
  modos_impressao_json: [],
  custo_insumo_json: { tipo: "nenhum" },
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

interface PlanoTechnicalRules {
  quebraExtraMaterialPct: number;
  acrescimoTempoPct: number;
  multiplicadorTinta: number;
  tempoMinimoMin: number;
  fracaoTempoMin: number;
  valorMinimoProducao: number;
  precoFixoAcerto: number;
  lombadaMm: number;
  requer2PassadasManuais: boolean;
  alertasTecnicos: string[];
  incompativelMotivo?: string;
}

export function evaluatePlanoTechnicalRules(
  substrate: SubstrateRecord,
  machine: MachineRecord,
  plano: OrcamentoPlanoDraft,
): PlanoTechnicalRules {
  const regras = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;

  const quebraExtraMaterialPct = Math.max(0, Number(regras.pacqueb ?? 0) || 0);
  const acrescimoTempoPct =
    Math.max(0, Number(regras.atmpac ?? 0) || 0) +
    Math.max(0, Number(params.pacrtp ?? 0) || 0);
  const tintRaw = Number(regras.tintmult ?? 1);
  const multiplicadorTinta = Number.isFinite(tintRaw) && tintRaw > 0 ? tintRaw : 1;
  const tempoMinimoMin = Math.max(0, Number(params.tmin ?? 0) || 0);
  const fracaoTempoMin = Math.max(0, Number(params.fracao ?? 0) || 0);
  const valorMinimoProducao = Math.max(0, Number(params.prmin ?? 0) || 0);
  const precoFixoAcerto = Math.max(0, Number(params.prac ?? 0) || 0);

  // Cálculo de lombada (livros/apostilas/revistas com > 1 página)
  let lombadaMm = 0;
  if (substrate.formato_tipo === "folha" && plano.paginasOuVias > 1) {
    const isDuplex =
      plano.cores.endsWith("4") ||
      plano.cores.endsWith("1") ||
      plano.cores.includes("x4") ||
      plano.cores.includes("x1");
    const folhasUnidade = isDuplex ? Math.ceil(plano.paginasOuVias / 2) : plano.paginasOuVias;
    const espFolhaMm =
      Number(regras.clomb_mm_folha ?? 0) > 0
        ? Number(regras.clomb_mm_folha)
        : substrate.espessura_mm > 0
          ? substrate.espessura_mm
          : substrate.gramatura_g > 0
            ? (substrate.gramatura_g / (Number(regras.constante_lombada ?? 42600) || 42600)) * 35
            : 0;
    if (espFolhaMm > 0) {
      lombadaMm = round(folhasUnidade * espFolhaMm, 2);
    }
  }

  const alertasTecnicos: string[] = [];
  let incompativelMotivo: string | undefined;
  let requer2PassadasManuais = false;

  const { ncf, ncv } = parseCoresFrenteVerso(plano.cores);
  const semImpr = ncf === 0 && ncv === 0;
  if (!semImpr && isFinishingOrCutMachine(machine)) {
    const msg = `Equipamento "${machine.nome}" é de acabamento/corte — selecione uma impressora`;
    alertasTecnicos.push(msg);
    incompativelMotivo = incompativelMotivo ?? msg;
  }

  const corCheck = isMachineColorCompatible(machine, plano.cores);
  if (!corCheck.ok && corCheck.motivo) {
    alertasTecnicos.push(corCheck.motivo);
    incompativelMotivo = incompativelMotivo ?? corCheck.motivo;
  }

  const checMaq = params.checmed !== false;
  const checGramSub = regras.checgr !== false;
  const { grmin, grmax, altmax } = resolveMachineWeightBounds(machine);

  if (checMaq && checGramSub && substrate.gramatura_g > 0) {
    if (grmin > 0 && substrate.gramatura_g < grmin) {
      const msg = `Gramatura ${substrate.gramatura_g}g abaixo do mínimo da máquina (${grmin}g)`;
      alertasTecnicos.push(msg);
      incompativelMotivo = incompativelMotivo ?? msg;
    }
    if (grmax > 0 && substrate.gramatura_g > grmax) {
      const msg = `Gramatura ${substrate.gramatura_g}g acima do máximo da máquina (${grmax}g)`;
      alertasTecnicos.push(msg);
      incompativelMotivo = incompativelMotivo ?? msg;
    }
  }

  // Regras de Frente e Verso (Duplex Automático vs 2 Passadas Manuais vs Só Frente)
  if (!semImpr && ncv > 0) {
    const duplex = resolveMachineDuplexConfig(machine);
    if (duplex.modo === "somente_frente") {
      const msg = `Máquina "${machine.nome}" faz apenas Só Frente (${plano.cores} incompatível)`;
      alertasTecnicos.push(msg);
      incompativelMotivo = incompativelMotivo ?? msg;
    } else if (duplex.modo === "manual_2_passadas") {
      requer2PassadasManuais = true;
      alertasTecnicos.push(`Frente e verso em 2 passadas manuais nesta máquina`);
    } else if (
      duplex.modo === "auto_ate_gramatura" &&
      duplex.gramaturaMaxDuplexG > 0 &&
      substrate.gramatura_g > duplex.gramaturaMaxDuplexG
    ) {
      requer2PassadasManuais = true;
      alertasTecnicos.push(
        `Papel ${substrate.gramatura_g}g acima do duplex automático (${duplex.gramaturaMaxDuplexG}g) — calculado em 2 passadas manuais`,
      );
    }
  }

  // Regras de Formato Máximo e Banner em folha plana
  if (
    checMaq &&
    substrate.formato_tipo === "folha" &&
    plano.larguraCm > 0 &&
    plano.alturaCm > 0 &&
    !semImpr
  ) {
    const pW = plano.larguraCm * 10;
    const pH = plano.alturaCm * 10;
    const pMin = Math.min(pW, pH);
    const pMax = Math.max(pW, pH);
    const stdW = Math.max(100, machine.formato_max_w_mm || 330);
    const stdH = Math.max(100, machine.formato_max_h_mm || 488);
    const stdSmall = Math.min(stdW, stdH);
    const stdLarge = Math.max(stdW, stdH);

    if (pMin > stdSmall + 0.5 || pMax > stdLarge + 0.5) {
      const banner = resolveMachineBannerConfig(machine);
      const bSmall = Math.min(banner.bannerMaxWMm, banner.bannerMaxHMm);
      const bLarge = Math.max(banner.bannerMaxWMm, banner.bannerMaxHMm);
      const cabeNoBanner = banner.aceitaBanner && pMin <= bSmall + 0.5 && pMax <= bLarge + 0.5;
      if (!cabeNoBanner) {
        const msg = `Peça (${plano.larguraCm}×${plano.alturaCm}cm) excede o formato máximo da máquina`;
        alertasTecnicos.push(msg);
        incompativelMotivo = incompativelMotivo ?? msg;
      } else if (
        banner.bannerGramaturaMaxG > 0 &&
        substrate.gramatura_g > 0 &&
        substrate.gramatura_g > banner.bannerGramaturaMaxG
      ) {
        const msg = `Formato Banner aceita no máximo ${banner.bannerGramaturaMaxG}g (substrato atual: ${substrate.gramatura_g}g)`;
        alertasTecnicos.push(msg);
        incompativelMotivo = incompativelMotivo ?? msg;
      }
    }
  }

  if (checMaq && altmax > 0 && substrate.espessura_mm > altmax) {
    const msg = `Espessura ${substrate.espessura_mm}mm excede o máximo da máquina (${altmax}mm)`;
    alertasTecnicos.push(msg);
    incompativelMotivo = incompativelMotivo ?? msg;
  }

  if (substrate.formato_tipo === "bobina") {
    const bocaCm = Math.min(
      Math.max(10, substrate.largura_mm / 10),
      Math.max(10, machine.formato_max_w_mm / 10),
    );
    const menorLadoPeca = Math.min(plano.larguraCm, plano.alturaCm);
    if (menorLadoPeca > bocaCm) {
      if (regras.permite_soldar_digital === false) {
        const msg = `Peça (${menorLadoPeca}cm) excede boca (${bocaCm}cm) e substrato não permite solda`;
        alertasTecnicos.push(msg);
        incompativelMotivo = incompativelMotivo ?? msg;
      } else {
        alertasTecnicos.push(
          `Peça (${menorLadoPeca}cm) excede boca (${bocaCm}cm) — requer solda/emenda de faixas`,
        );
      }
    }
  }

  if (typeof regras.dtvalpr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(regras.dtvalpr)) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (regras.dtvalpr < todayIso) {
      const brDate = regras.dtvalpr.split("-").reverse().join("/");
      alertasTecnicos.push(`Preço do substrato vencido em ${brDate}`);
    }
  }

  return {
    quebraExtraMaterialPct,
    acrescimoTempoPct,
    multiplicadorTinta,
    tempoMinimoMin,
    fracaoTempoMin,
    valorMinimoProducao,
    precoFixoAcerto,
    lombadaMm,
    requer2PassadasManuais,
    alertasTecnicos,
    incompativelMotivo,
  };
}

function applyMachineBillingRules(
  baseHoras: number,
  baseCustoRkw: number,
  custoHoraRkw: number,
  rules: PlanoTechnicalRules,
): { horas: number; custoMaquinaRkw: number } {
  const hasAnyRule =
    rules.acrescimoTempoPct > 0 ||
    rules.tempoMinimoMin > 0 ||
    rules.fracaoTempoMin > 0 ||
    rules.precoFixoAcerto > 0 ||
    rules.valorMinimoProducao > 0;
  if (!hasAnyRule) {
    return { horas: baseHoras, custoMaquinaRkw: baseCustoRkw };
  }

  let minutos = baseHoras * 60 * (1 + rules.acrescimoTempoPct / 100);
  if (rules.tempoMinimoMin > 0 && minutos < rules.tempoMinimoMin) {
    minutos = rules.tempoMinimoMin;
  }
  if (rules.fracaoTempoMin > 0 && minutos > 0) {
    minutos = Math.ceil(minutos / rules.fracaoTempoMin) * rules.fracaoTempoMin;
  }
  const horas = round(minutos / 60, 4);
  let custoMaquinaRkw = round(horas * custoHoraRkw + rules.precoFixoAcerto, 2);
  if (rules.valorMinimoProducao > 0 && custoMaquinaRkw < rules.valorMinimoProducao) {
    custoMaquinaRkw = round(rules.valorMinimoProducao, 2);
  }
  return { horas, custoMaquinaRkw };
}

function isMachineCompatibleWithSubstrate(
  m: MachineRecord,
  s: SubstrateRecord,
  plano?: OrcamentoPlanoDraft,
): boolean {
  return isMachineCompatibleWithPlano({
    machine: m,
    substrate: s,
    cores: plano?.cores,
    larguraCm: plano?.larguraCm,
    alturaCm: plano?.alturaCm,
  }).ok;
}

/** Extrai a lista de densidades (DENS) cadastradas para uma máquina (IMPRES -> DENS). */
export function getMachineDensityModes(machine: MachineRecord): MachineDensityMode[] {
  const raw = Array.isArray(machine.modos_impressao_json) ? machine.modos_impressao_json : [];
  const structured: MachineDensityMode[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "id" in item &&
      "label" in item &&
      "custo_unitario" in item
    ) {
      const m = item as MachineDensityMode;
      structured.push({
        id: String(m.id),
        label: String(m.label),
        custo_unitario: Number(m.custo_unitario) || 0,
        unidade: String(m.unidade || "clq"),
        velocidade_nominal: m.velocidade_nominal ? Number(m.velocidade_nominal) : undefined,
        vtb: Array.isArray(m.vtb) ? m.vtb.map((x) => Number(x) || 0) : undefined,
        ge4_maq_num: m.ge4_maq_num ? String(m.ge4_maq_num) : undefined,
        ge4_sigla: m.ge4_sigla ? String(m.ge4_sigla) : undefined,
        ge4_click_num: m.ge4_click_num ? String(m.ge4_click_num) : undefined,
        rendimento_m2_l: m.rendimento_m2_l ? Number(m.rendimento_m2_l) : undefined,
      });
    }
  }
  if (structured.length > 0) return structured;

  // Fallback sintético a partir de custo_insumo_json quando a máquina ainda usa formato legado
  const ins = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;
  if (machine.categoria === "grande_formato" || ins.tipo === "tinta_m2") {
    const base = Number(ins.custo_tinta_m2 ?? ins.custo_m2_medio ?? ins.custo_tinta_m2_brl ?? 3.5);
    return [
      { id: "producao", label: "Produção / Padrão", custo_unitario: round(base, 2), unidade: "m2", velocidade_nominal: machine.velocidade_nominal },
      { id: "qualidade", label: "Alta Qualidade", custo_unitario: round(base * 1.3, 2), unidade: "m2", velocidade_nominal: Math.max(1, round(machine.velocidade_nominal * 0.65, 1)) },
    ];
  }
  if (ins.somente_pb === true) {
    const pb = Number(ins.pb ?? ins.click_a3_pb ?? 0.08);
    return [
      { id: "pb_leve", label: "P&B Texto / Leve", custo_unitario: round(pb, 2), unidade: "clq", velocidade_nominal: machine.velocidade_nominal },
      { id: "pb_pesado", label: "P&B Chapado", custo_unitario: round(pb * 1.8, 2), unidade: "clq", velocidade_nominal: Math.max(100, round(machine.velocidade_nominal * 0.85, 0)) },
    ];
  }
  if (machine.categoria === "digital_folha" || ins.tipo === "clique_digital") {
    return [
      { id: "leve", label: "Leve / Texto", custo_unitario: Number(ins.cor_traco ?? 0.4), unidade: "clq", velocidade_nominal: machine.velocidade_nominal },
      { id: "media", label: "Média / Padrão", custo_unitario: Number(ins.cor_media ?? 0.6), unidade: "clq", velocidade_nominal: machine.velocidade_nominal },
      { id: "hq", label: "HQ / Pesada", custo_unitario: Number(ins.cor_pesada ?? ins.cor_chapado ?? 1.4), unidade: "clq", velocidade_nominal: machine.velocidade_nominal },
    ];
  }
  return [];
}

function resolveActiveDensityMode(
  machine: MachineRecord,
  densidade: DensidadeCor,
  densidadeModoId?: string | null
): MachineDensityMode | null {
  const modes = getMachineDensityModes(machine);
  if (modes.length === 0) return null;
  if (densidadeModoId) {
    const exact = modes.find((m) => m.id === densidadeModoId);
    if (exact) return exact;
  }
  // Mapeia densidade legada (Traco/Media/Pesada/Chapado) para o modo correspondente
  if (densidade === "Traco") return modes[0] ?? null;
  if (densidade === "Pesada" || densidade === "Chapado") return modes[modes.length - 1] ?? null;
  return modes[Math.min(1, modes.length - 1)] ?? modes[0] ?? null;
}

/**
 * Resolve a tabela de 6 cliques por tamanho da copiadora:
 * [A4 P&B, A3 P&B, Banner P&B, A4 Cor, A3 Cor, Banner Cor].
 * Prioridade: `modoAtivo.vtb` -> `custo_insumo_json` (`click_a4_*`, `click_a3_*`, `click_banner_*`).
 */
export function resolveMachineClickVtb(
  machine: MachineRecord,
  modoAtivo: MachineDensityMode | null
): number[] | null {
  if (modoAtivo?.vtb && modoAtivo.vtb.length >= 6) {
    return modoAtivo.vtb.slice(0, 6).map((x) => Math.max(0, Number(x) || 0));
  }
  const ins = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;
  const hasAnySizePrice =
    ins.click_a4_pb !== undefined ||
    ins.click_a3_pb !== undefined ||
    ins.click_banner_pb !== undefined ||
    ins.click_a4_color !== undefined ||
    ins.click_a3_color !== undefined ||
    ins.click_banner_color !== undefined;
  if (!hasAnySizePrice) return null;

  const num = (v: unknown): number | null => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const a4Pb = num(ins.click_a4_pb) ?? (num(ins.click_a3_pb) !== null ? round(num(ins.click_a3_pb)! / 2, 4) : num(ins.pb) ?? 0);
  const a3Pb = num(ins.click_a3_pb) ?? round(a4Pb * 2, 4);
  const bannerPb = num(ins.click_banner_pb) ?? round(a3Pb * 2, 4);

  if (ins.somente_pb === true) {
    return [a4Pb, a3Pb, bannerPb, a4Pb, a3Pb, bannerPb];
  }

  const a4Cor =
    num(ins.click_a4_color) ??
    (num(ins.click_a3_color) !== null ? round(num(ins.click_a3_color)! / 2, 4) : num(ins.cor_media) ?? a4Pb);
  const a3Cor = num(ins.click_a3_color) ?? round(a4Cor * 2, 4);
  const bannerCor = num(ins.click_banner_color) ?? round(a3Cor * 2, 4);

  // Se o operador trocou para uma densidade específica sem vtb próprio, aplica a razão sobre o modo base (A4 Cor)
  if (modoAtivo && modoAtivo.custo_unitario > 0 && a4Cor > 0) {
    const refBase = num(ins.click_a4_color) ?? num(ins.cor_media) ?? a4Cor;
    if (refBase > 0 && Math.abs(modoAtivo.custo_unitario - refBase) > 0.005) {
      const ratio = modoAtivo.custo_unitario / refBase;
      return [
        round(a4Pb * ratio, 4),
        round(a3Pb * ratio, 4),
        round(bannerPb * ratio, 4),
        round(a4Cor * ratio, 4),
        round(a3Cor * ratio, 4),
        round(bannerCor * ratio, 4),
      ];
    }
  }

  return [a4Pb, a3Pb, bannerPb, a4Cor, a3Cor, bannerCor];
}

function resolveConsumableValues(
  machine: MachineRecord,
  cores: string,
  densidade: DensidadeCor,
  densidadeModoId?: string | null
): {
  tipoInsumo: string;
  base: number;
  extra: number;
  modoAtivo: MachineDensityMode | null;
} {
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
  const modoAtivo = resolveActiveDensityMode(machine, densidade, densidadeModoId);

  // Se o operador escolheu explicitamente uma Densidade (DENS) cadastrada na máquina, aplica o valor exato dela
  if (densidadeModoId && modoAtivo) {
    if (modoAtivo.unidade === "m2" || tipo === "tinta_m2") {
      return { tipoInsumo: "tinta_m2", base: modoAtivo.custo_unitario, extra: 0, modoAtivo };
    }
    if (tipo === "clique_digital" || modoAtivo.unidade === "clq") {
      return {
        tipoInsumo: "clique_digital",
        base: isPb && !modoAtivo.id.startsWith("pb") ? Number(ins.pb ?? modoAtivo.custo_unitario) : modoAtivo.custo_unitario,
        extra: 0,
        modoAtivo,
      };
    }
  }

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
      return { tipoInsumo: "clique_digital", base: valPb, extra: 0, modoAtivo };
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
        modoAtivo?.custo_unitario ??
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
      modoAtivo,
    };
  }

  if (tipo === "offset_chapa_tinta") {
    return {
      tipoInsumo: "offset_chapa_tinta",
      base: Number(ins.custo_chapa_un ?? 22),
      extra: Number(ins.custo_tinta_kg ?? 68),
      modoAtivo,
    };
  }

  if (tipo === "tinta_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(
        ins.custo_m2_medio ?? ins.custo_tinta_m2 ?? ins.custo_tinta_m2_brl ?? ins.custo_m2_tinta ?? 4.8
      ),
      extra: 0,
      modoAtivo,
    };
  }

  if (tipo === "dtf_textil_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(ins.tinta_m2 ?? 5.7),
      extra: Number(ins.po_poliamida_m2 ?? 2.88),
      modoAtivo,
    };
  }

  if (tipo === "dtf_uv_m2") {
    return {
      tipoInsumo: "tinta_m2",
      base: Number(ins.tinta_uv_m2 ?? 9.9),
      extra: Number(ins.filme_b_m2 ?? 6.5),
      modoAtivo,
    };
  }

  if (tipo === "hora_ferramenta") {
    return {
      tipoInsumo: "hora_ferramenta",
      base: Number(ins.custo_hora ?? 2.0),
      extra: 0,
      modoAtivo,
    };
  }

  return { tipoInsumo: tipo, base: 0, extra: 0, modoAtivo };
}

function toMachineGeom(m: MachineRecord, s?: SubstrateRecord): MaquinaGeometriaInput {
  let maxW = Math.max(100, m.formato_max_w_mm || 330);
  let maxH = Math.max(100, m.formato_max_h_mm || 488);
  if (s && s.formato_tipo === "folha") {
    const banner = resolveMachineBannerConfig(m);
    const dentroGramaturaBanner =
      banner.bannerGramaturaMaxG === 0 ||
      s.gramatura_g === 0 ||
      s.gramatura_g <= banner.bannerGramaturaMaxG;
    if (banner.aceitaBanner && dentroGramaturaBanner) {
      maxW = Math.max(maxW, banner.bannerMaxWMm);
      maxH = Math.max(maxH, banner.bannerMaxHMm);
    }
  }
  return {
    nome: m.nome,
    tipoAlimentacao: m.tipo_alimentacao,
    formatoMaxWMm: maxW,
    formatoMaxHMm: maxH,
    formatoMinWMm: Math.max(0, m.formato_min_w_mm || 0),
    formatoMinHMm: Math.max(0, m.formato_min_h_mm || 0),
    pincaMm: Math.max(0, m.pinca_mm || 0),
    contrapincaMm: Math.max(0, m.contrapinca_mm || 0),
    margemLateralMm: Math.max(0, m.margem_lateral_mm || 0),
    kerfMm: Math.max(0, m.kerf_mm || 0),
  };
}

function toSubstrateGeom(s: SubstrateRecord, plano?: OrcamentoPlanoDraft): SubstratoGeometriaInput {
  const larguraMm =
    plano?.folhaMaeLarguraCmOverride && plano.folhaMaeLarguraCmOverride > 0
      ? plano.folhaMaeLarguraCmOverride * 10
      : Math.max(100, s.largura_mm || 660);
  const alturaMm =
    s.formato_tipo === "bobina"
      ? 50000
      : plano?.folhaMaeAlturaCmOverride && plano.folhaMaeAlturaCmOverride > 0
        ? plano.folhaMaeAlturaCmOverride * 10
        : Math.max(100, s.altura_mm || 960);

  return {
    nome: s.nome,
    formatoTipo: toImpositionFormatTipo(s.formato_tipo),
    larguraMm,
    alturaMm,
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
  const activeDensity = resolveActiveDensityMode(machine, plano.densidade, plano.densidadeModoId);

  const baseVel =
    (plano.densidadeModoId && activeDensity?.velocidade_nominal) ||
    activeProfile?.velocidade_nominal ||
    machine.velocidade_nominal;
  const velocidadeNominal =
    allowOverrides && plano.velocidadeNominalOverride && plano.velocidadeNominalOverride > 0
      ? plano.velocidadeNominalOverride
      : baseVel;
  const tempoAcertoMin =
    allowOverrides && plano.tempoAcertoMinOverride !== null && plano.tempoAcertoMinOverride !== undefined
      ? Math.max(0, plano.tempoAcertoMinOverride)
      : machine.tempo_acerto_min;
  const rawEff = activeProfile?.fator_eficiencia ?? machine.fator_eficiencia;
  const fatorEficiencia =
    typeof rawEff === "number" && Number.isFinite(rawEff) && rawEff > 0 ? rawEff : 1;
  const perfilLabel =
    plano.perfilVelocidadeLabel ??
    (plano.densidadeModoId ? activeDensity?.label : null) ??
    activeProfile?.label ??
    activeDensity?.label ??
    null;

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
  finishesCatalog?: FinishRecord[];
  forcedCutOption?: ResultadoNesting | null;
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
  custoTintaBrancaUv?: number;
  custoCortePerimetro?: number;
  custoCapaContracapaBloco?: number;
  perimetroRealPlanoM?: number;
  tintaBrancaUvDetalhe?: string | null;
  cortePerimetroDetalhe?: string | null;
  capaContracapaDetalhe?: string | null;
  barrasMetalon: number;
  pesoMetalonKg: number;
  custoTotalPlano: number;
  pecasPorFolha: number;
  folhasLiquidas: number;
  folhasPerda: number;
  folhasBrutas: number;
  folhasEstoque: number;
  folhaMaeWCm: number;
  folhaMaeHCm: number;
  corteMaqWCm: number;
  corteMaqHCm: number;
  formatoCorteN: number;
  colunas: number;
  linhas: number;
  aparaPct: number;
  pesoEstimadoKg: number;
  densidadeModoId: string | null;
  densidadeModoLabel: string | null;
  densidadeCustoUnitario: number;
  densidadeUnidade: string;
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
  tiroRetiro?: boolean;
  montagemTexto?: string;
  pecasPorFolhaMae?: number;
  precoKgSubstrato?: number;
  metrosLinearesBobina: number;
  metrosQuadradosTotais: number;
  bobinaRotated90?: boolean;
  bobinaDiagnostico?: BobinaDiagnostico | null;
  chapaDiagnostico?: ChapaDiagnostico | null;
  chapaNestingPreview?: ChapaNestingPreviewData | null;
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
  const qty = Math.max(1, resolveQuantidadeProducao(item.quantidade, item.unidadeComercial));
  const wMm = Math.max(10, plano.larguraCm * 10);
  const hMm = Math.max(10, plano.alturaCm * 10);
  const subGeom = toSubstrateGeom(substrate, params.allowManualHoursAndCut ? plano : undefined);
  const maqGeom = toMachineGeom(machine, substrate);
  const consumables = resolveConsumableValues(
    machine,
    plano.cores,
    plano.densidade,
    plano.densidadeModoId
  );
  const folhaMaeWCm = round(subGeom.larguraMm / 10, 2);
  const folhaMaeHCm = round(subGeom.alturaMm / 10, 2);
  const densMeta = {
    densidadeModoId: consumables.modoAtivo?.id ?? plano.densidadeModoId ?? null,
    densidadeModoLabel: consumables.modoAtivo?.label ?? plano.densidade,
    densidadeCustoUnitario: consumables.base,
    densidadeUnidade: consumables.modoAtivo?.unidade ?? (consumables.tipoInsumo === "tinta_m2" ? "m2" : "clq"),
  };

  let custoMetalon = 0;
  let barrasMetalon = 0;
  let pesoMetalonKg = 0;
  if (plano.metalonConfig?.enabled) {
    const isBandejaOuTotemAcm =
      plano.chapaConfig?.tipoServico === "bandeja_acm" ||
      plano.chapaConfig?.tipoServico === "totem_3d" ||
      substrate.nome.toLowerCase().includes("acm");
    const recuoAutoAcmCm = isBandejaOuTotemAcm
      ? calcularCompensacaoAcmCmPorLado({
          espessuraAcmMm: plano.chapaConfig?.espessuraAcmMm ?? (substrate.espessura_mm || 3),
          folgaEncaixeMm: plano.chapaConfig?.folgaEncaixeMm ?? 2,
        })
      : 0;
    const recuoEfetivoCm =
      plano.metalonConfig.recuoPerimetralCm && plano.metalonConfig.recuoPerimetralCm > 0
        ? plano.metalonConfig.recuoPerimetralCm
        : recuoAutoAcmCm;
    const met = calcularEstruturaMetalon({
      larguraCm: plano.larguraCm,
      alturaCm: plano.alturaCm,
      profundidadeCm: plano.metalonConfig.profundidadeCm ?? 0,
      recuoPerimetralCm: recuoEfetivoCm,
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

    const corteSpacing = plano.corteChapaConfig
      ? resolveCorteChapaSpacingMm(plano.corteChapaConfig)
      : null;

    const chapaWOrigCm = Math.max(30, substrate.largura_mm / 10);
    const chapaHOrigCm = Math.max(30, substrate.altura_mm / 10);
    const bordaEfetivaMm = corteSpacing ? corteSpacing.bordaMm : cfg.margemBordaChapaMm;
    const bordaEfetivaCm = round(Math.max(0, bordaEfetivaMm) / 10, 2);
    const chapaUtilWCm = Math.max(10, round(chapaWOrigCm - 2 * bordaEfetivaCm, 2));
    const chapaUtilHCm = Math.max(10, round(chapaHOrigCm - 2 * bordaEfetivaCm, 2));
    const cabeNaChapaFisica =
      (plano.larguraCm <= chapaWOrigCm + 0.01 && plano.alturaCm <= chapaHOrigCm + 0.01) ||
      (plano.larguraCm <= chapaHOrigCm + 0.01 && plano.alturaCm <= chapaWOrigCm + 0.01);
    const cabeNaChapaUtil =
      (plano.larguraCm <= chapaUtilWCm + 0.01 && plano.alturaCm <= chapaUtilHCm + 0.01) ||
      (plano.larguraCm <= chapaUtilHCm + 0.01 && plano.alturaCm <= chapaUtilWCm + 0.01);

    // Se excede apenas pela margem de borda e o operador confirmou ajuste à área útil, evita fatiamento
    const ajustadoNaAreaUtil =
      !cabeNaChapaUtil &&
      cabeNaChapaFisica &&
      Boolean(plano.corteChapaConfig?.ajustarNaAreaUtil);
    const chapaLargPecaEfetiva = ajustadoNaAreaUtil
      ? Math.min(plano.larguraCm, Math.max(chapaUtilWCm, chapaUtilHCm))
      : plano.larguraCm;
    const chapaAltPecaEfetiva = ajustadoNaAreaUtil
      ? Math.min(plano.alturaCm, Math.min(chapaUtilWCm, chapaUtilHCm))
      : plano.alturaCm;

    // Chapas não possuem sobreposição automática (são lado a lado); só aplica se o usuário preencher manualmente
    const sobreposicaoManualChapaCm = Math.max(
      0,
      Number(plano.corteChapaConfig?.sobreposicaoManualCm ?? 0) || 0,
    );

    const chapaRes = calcularNestingChapaAcm({
      tipoServico: cfg.tipoServico,
      fatiamentoModo: cfg.fatiamentoModo,
      colunasManuais: cfg.colunasManuais,
      linhasManuais: cfg.linhasManuais,
      larguraTotalCm: chapaLargPecaEfetiva,
      alturaTotalCm: chapaAltPecaEfetiva,
      profundidadeTotemCm: cfg.profundidadeTotemCm,
      facesTotem: cfg.facesTotem,
      dobraUniforme: cfg.dobraUniforme,
      dobraSuperiorCm: cfg.dobraSuperiorCm,
      dobraInferiorCm: cfg.dobraInferiorCm,
      dobraEsquerdaCm: cfg.dobraEsquerdaCm,
      dobraDireitaCm: cfg.dobraDireitaCm,
      retornoDobraCm: cfg.retornoDobraCm,
      juntaDilatacaoMm: cfg.juntaDilatacaoCm * 10,
      chapaLarguraCm: chapaWOrigCm,
      chapaAlturaCm: chapaHOrigCm,
      diametroFresaMm: corteSpacing ? corteSpacing.fresaOuKerfMm : cfg.diametroFresaMm,
      distanciaEntrePecasMm: corteSpacing ? corteSpacing.folgaMm : cfg.distanciaEntrePecasMm,
      margemBordaChapaMm: bordaEfetivaMm,
      quantidade: qty,
      custoChapaUnitario: params.custoUnitarioSub,
    });

    const chapaDiagnostico: ChapaDiagnostico = {
      fatiada: chapaRes.fatiado,
      colsFatiamento: chapaRes.colunasFatiamento,
      rowsFatiamento: chapaRes.linhasFatiamento,
      chapaUtilWCm,
      chapaUtilHCm,
      cabeNaChapaFisica,
      fatiamentoConfirmado: Boolean(plano.corteChapaConfig?.confirmarFatiamento),
      ajustadoNaAreaUtil,
      sobreposicaoManualCm: sobreposicaoManualChapaCm,
    };

    const bandejasChapa1Raw = chapaRes.bandejas.filter((b) => b.chapaIndice === 1);
    const uniqueYRows = new Set(bandejasChapa1Raw.map((b) => Math.round(b.yCm * 10)));
    const rowsChapa1 = Math.max(1, uniqueYRows.size);
    const maxColsRow = Math.max(
      1,
      ...Array.from(uniqueYRows).map(
        (yk) => bandejasChapa1Raw.filter((b) => Math.round(b.yCm * 10) === yk).length,
      ),
    );
    const pecasNaChapa1 = Math.max(1, chapaRes.chapas[0]?.pecasCount ?? bandejasChapa1Raw.length ?? 1);
    const chapaNestingPreview: ChapaNestingPreviewData = {
      chapaLarguraCm: chapaRes.chapaLarguraCm,
      chapaAlturaCm: chapaRes.chapaAlturaCm,
      margemBordaCm: chapaRes.margemBordaCm,
      espacamentoCorteCm: chapaRes.espacamentoCorteCm,
      chapasNecessarias: chapaRes.chapasInteirasNecessarias,
      pecasNaChapa1,
      aproveitamentoPct: chapaRes.chapas[0]?.aproveitamentoPct ?? chapaRes.aproveitamentoMedioPct,
      retalhoLivreWCm: chapaRes.chapas[0]?.retalhoLivreWCm ?? 0,
      retalhoLivreHCm: chapaRes.chapas[0]?.retalhoLivreHCm ?? 0,
      bandejasChapa1: bandejasChapa1Raw.slice(0, 60).map((b) => ({
        id: b.id,
        titulo: b.titulo,
        xCm: b.xCm,
        yCm: b.yCm,
        wCm: b.rotacionada90 ? b.alturaPlanificadaCm : b.larguraPlanificadaCm,
        hCm: b.rotacionada90 ? b.larguraPlanificadaCm : b.alturaPlanificadaCm,
        rotacionada90: b.rotacionada90,
      })),
    };

    const areaM2 = round(
      ((plano.larguraCm * plano.alturaCm) / 10000) * qty,
      3
    );
    const areaChapaM2 = Math.max(0.01, (substrate.largura_mm / 1000) * (substrate.altura_mm / 1000));
    const precoM2 =
      substrate.unidade_consumo === "m2"
        ? params.custoUnitarioSub
        : round(params.custoUnitarioSub / areaChapaM2, 4);
    const precoChapaInteira =
      substrate.unidade_consumo === "m2"
        ? round(params.custoUnitarioSub * areaChapaM2, 2)
        : params.custoUnitarioSub;
    const regrasSub = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;
    const usaFracaoM2 =
      plano.chapaModoCobranca === "fracao_m2" ||
      (plano.chapaModoCobranca !== "chapa_inteira" && Boolean(regrasSub.calcula_fracao_digital));
    const areaBandejasM2 = chapaRes.bandejas.reduce(
      (s, b) => s + (b.larguraPlanificadaCm * b.alturaPlanificadaCm) / 10000,
      0
    );
    const techChapaRules = evaluatePlanoTechnicalRules(substrate, machine, plano);
    const quebraChapaPct =
      plano.quebraPctOverride !== null && plano.quebraPctOverride !== undefined
        ? Math.max(0, plano.quebraPctOverride)
        : techChapaRules.quebraExtraMaterialPct > 0
          ? techChapaRules.quebraExtraMaterialPct
          : Math.max(0, Number(substrate.perda_tecnica_pct ?? 0));
    const areaCobrancaM2 = round(
      Math.max(areaM2, areaBandejasM2) * (1 + quebraChapaPct / 100),
      3
    );

    const numModelosChapa = Math.max(1, Math.round(plano.numeroModelos ?? 1));
    const ehImpressaoTerceirosChapa = isImpressaoTerceiros(machine.preset_origem_codigo);
    const custoTercChapa = round(Math.max(0, Number(plano.custoImpressaoTerceiros ?? 0)), 2);
    const semImpressao =
      isSemImpressao(plano.cores) ||
      machine.id === "no-print-chapa";
    const ehMaquinaCorteOuCnc =
      !ehImpressaoTerceirosChapa &&
      machine.id !== "no-print-chapa" &&
      (machine.categoria === "router_cnc" ||
        machine.categoria === "laser" ||
        machine.tipo_alimentacao === "corte_cnc" ||
        machine.unidade_velocidade === "mm/min");
    const velEff = Math.max(1, speedCfg.velocidadeNominal * speedCfg.fatorEficiencia);
    const tempoAcertoChapaMin =
      numModelosChapa > 1 ? Math.max(3, speedCfg.tempoAcertoMin) : speedCfg.tempoAcertoMin;
    let horasCalc =
      ehImpressaoTerceirosChapa || (semImpressao && !ehMaquinaCorteOuCnc)
        ? 0
        : (tempoAcertoChapaMin * numModelosChapa) / 60;
    if (!ehImpressaoTerceirosChapa && (!semImpressao || ehMaquinaCorteOuCnc)) {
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
    }

    const horasAplic = ehImpressaoTerceirosChapa
      ? 0
      : params.allowManualHoursAndCut && plano.horasMaquinaOverride && plano.horasMaquinaOverride > 0
        ? plano.horasMaquinaOverride
        : round(horasCalc, 4);

    const custoSubstrato = usaFracaoM2
      ? round(areaCobrancaM2 * precoM2, 2)
      : round(chapaRes.chapasInteirasNecessarias * precoChapaInteira, 2);
    const custoImpressaoInsumos = ehImpressaoTerceirosChapa
      ? custoTercChapa
      : semImpressao
        ? 0
        : consumables.tipoInsumo === "tinta_m2"
          ? round(areaM2 * consumables.base, 2)
          : 0;
    const custoMaquinaRkw =
      ehImpressaoTerceirosChapa || semImpressao ? 0 : round(horasAplic * params.custoHoraRkw, 2);
    const custoHoraHomem =
      ehImpressaoTerceirosChapa || semImpressao ? 0 : computeHoraHomemMaquina(horasAplic);
    const fracoesChapa = round(areaCobrancaM2 / areaChapaM2, 2);

    const insumoDetalhe = ehImpressaoTerceirosChapa
      ? custoTercChapa > 0
        ? `Impressão de Terceiros (R$ ${custoTercChapa.toFixed(2).replace(".", ",")})`
        : "Impressão de Terceiros (custo R$ 0,00 — informe valor manual ou acabamento)"
      : semImpressao
        ? usaFracaoM2
          ? `Chapa em Fração / Retalho (${areaCobrancaM2.toFixed(2).replace(".", ",")} m² • R$ ${precoM2.toFixed(2).replace(".", ",")}/m²)`
          : `Chapa Inteira (${chapaRes.chapasInteirasNecessarias} chp) — Sem Impressão Direta`
        : `${areaM2.toFixed(2).replace(".", ",")} m² × R$ ${consumables.base.toFixed(2).replace(".", ",")}/m² • ${machine.nome}`;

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
      pecasPorFolha: pecasNaChapa1,
      folhasLiquidas: usaFracaoM2 ? fracoesChapa : chapaRes.chapasInteirasNecessarias,
      folhasPerda: 0,
      folhasBrutas: usaFracaoM2 ? fracoesChapa : chapaRes.chapasInteirasNecessarias,
      folhasEstoque: usaFracaoM2 ? fracoesChapa : chapaRes.chapasInteirasNecessarias,
      folhaMaeWCm,
      folhaMaeHCm,
      corteMaqWCm: folhaMaeWCm,
      corteMaqHCm: folhaMaeHCm,
      formatoCorteN: 1,
      colunas: maxColsRow,
      linhas: rowsChapa1,
      aparaPct: usaFracaoM2 ? round(quebraChapaPct, 2) : round(Math.max(0, 100 - (chapaRes.aproveitamentoMedioPct ?? 85)), 2),
      pesoEstimadoKg: round((usaFracaoM2 ? fracoesChapa : chapaRes.chapasInteirasNecessarias) * (substrate.peso_kg || 0), 2),
      ...densMeta,
      metrosLinearesBobina: 0,
      metrosQuadradosTotais: usaFracaoM2 ? areaCobrancaM2 : areaM2,
      chapaDiagnostico,
      chapaNestingPreview,
      tempoMinCalculado: round(horasCalc * 60, 1),
      tempoMinAplicado: round(horasAplic * 60, 1),
      velocidadeNominalAplicada: speedCfg.velocidadeNominal,
      tempoAcertoMinAplicado: semImpressao ? 0 : speedCfg.tempoAcertoMin,
      perfilVelocidadeLabel: speedCfg.perfilLabel,
      formatoCorteLabel: usaFracaoM2
        ? `Fração ${areaCobrancaM2.toFixed(2).replace(".", ",")} m² (${fracoesChapa.toFixed(2).replace(".", ",")} chp)`
        : `${chapaRes.chapasInteirasNecessarias} chapa(s) (${chapaRes.bandejas.length} pçs)`,
      insumoDetalhe,
    };
  }

  const techRules = evaluatePlanoTechnicalRules(substrate, machine, plano);

  if (substrate.formato_tipo === "bobina") {
    const sobraBob = calcularSobrasAcabamentoCm(
      plano.larguraCm,
      plano.alturaCm,
      plano.sobraAcabamentoConfig,
    );
    const bocaMidiaCm = Math.max(30, substrate.largura_mm / 10);
    const bocaMaquinaCm = Math.max(30, machine.formato_max_w_mm / 10);
    const bocaEfetivaCm = Math.min(bocaMidiaCm, bocaMaquinaCm);
    const margemLatMm = plano.bobinaNestingConfig
      ? Math.round(Math.max(0, plano.bobinaNestingConfig.margemRoletesCm) * 10)
      : (machine.margem_lateral_mm || 10);
    // Acerto / perda inicial de bobina: override do plano > cadastro da máquina > padrão 40 cm (0,40 m)
    const acertoMaquinaM =
      plano.bobinaNestingConfig?.acertoMaquinaCm !== undefined
        ? Math.max(0, plano.bobinaNestingConfig.acertoMaquinaCm) / 100
        : machine.perda_acerto_fixa > 0
          ? machine.perda_acerto_fixa
          : 0.4;
    const acertoMaquinaCm = round(acertoMaquinaM * 100, 1);
    // Sobreposição padrão RIP em bobinas: 1 cm (10 mm), editável pelo operador
    const sobreposicaoEmendaCm =
      plano.bobinaNestingConfig?.sobreposicaoEmendaCm !== undefined
        ? Math.max(0, plano.bobinaNestingConfig.sobreposicaoEmendaCm)
        : 1;
    // Emenda somente com confirmação: se a peça cabe na boca física (ex.: 100 cm) e só passa dos roletes (ex.: 98 cm úteis),
    // mantém inteira na boca útil sem emendar (salvo se o usuário explicitamente confirmar emenda).
    const permitirAjusteBocaUtil = !plano.bobinaNestingConfig?.confirmarEmenda;

    const bobRes = calcularNestingBobina({
      larguraPecaCm: sobraBob.larguraComSobraCm,
      alturaPecaCm: sobraBob.alturaComSobraCm,
      sangriaMm: item.sangriaMm,
      quantidade: qty * Math.max(1, plano.paginasOuVias),
      bocaBobinaCm: bocaEfetivaCm,
      margemLateralMm: margemLatMm,
      espacamentoPecasMm: plano.bobinaNestingConfig
        ? Math.max(0, plano.bobinaNestingConfig.espacamentoPecasMm)
        : 0,
      sobreposicaoEmendaMm: Math.round(sobreposicaoEmendaCm * 10),
      perdaInicialMetros: acertoMaquinaM,
      rotacaoModo: plano.bobinaRotacaoModo ?? (plano.rotatedManual ? "90" : "auto"),
      ajustarNaBocaUtil: permitirAjusteBocaUtil,
    });

    const limiteMotivo: BobinaDiagnostico["limiteMotivo"] = bobRes.precisaEmenda
      ? bocaMaquinaCm < bocaMidiaCm
        ? "excede_maquina"
        : "excede_midia"
      : bobRes.ajustadoNaBocaUtil
        ? "roletes_boca_util"
        : "ok";

    const larguraImpressaUtilCm = bobRes.ajustadoNaBocaUtil
      ? bobRes.rotacionada90
        ? plano.larguraCm
        : Math.min(plano.larguraCm, bobRes.bocaUtilCm)
      : plano.larguraCm;
    const alturaImpressaUtilCm = bobRes.ajustadoNaBocaUtil
      ? bobRes.rotacionada90
        ? Math.min(plano.alturaCm, bobRes.bocaUtilCm)
        : plano.alturaCm
      : plano.alturaCm;

    const bobinaDiagnostico: BobinaDiagnostico = {
      bocaBobinaCm: bobRes.bocaBobinaCm,
      bocaUtilCm: bobRes.bocaUtilCm,
      bocaMaquinaCm,
      limiteMotivo,
      precisaEmenda: bobRes.precisaEmenda,
      emendaConfirmada: Boolean(plano.bobinaNestingConfig?.confirmarEmenda),
      ajustadoNaBocaUtil: Boolean(bobRes.ajustadoNaBocaUtil),
      ajusteBocaUtilConfirmado: Boolean(plano.bobinaNestingConfig?.ajustarNaBocaUtil),
      numeroFaixas: bobRes.numeroFaixas,
      sobreposicaoEmendaCm,
      acertoMaquinaCm,
      metrosLiquidos: bobRes.metrosLinearesLiquidos,
      larguraImpressaUtilCm: round(larguraImpressaUtilCm, 1),
      alturaImpressaUtilCm: round(alturaImpressaUtilCm, 1),
    };

    const m2Base = bobRes.metrosQuadradosTotais;
    const m2Totais =
      techRules.quebraExtraMaterialPct > 0
        ? round(m2Base * (1 + techRules.quebraExtraMaterialPct / 100), 3)
        : m2Base;
    const numModelosBob = Math.max(1, Math.round(plano.numeroModelos ?? 1));
    const ehImpressaoTerceirosBob = isImpressaoTerceiros(machine.preset_origem_codigo);
    const custoTercBob = round(Math.max(0, Number(plano.custoImpressaoTerceiros ?? 0)), 2);
    const tempoAcertoBobMin =
      numModelosBob > 1 ? Math.max(3, speedCfg.tempoAcertoMin) : speedCfg.tempoAcertoMin;
    const custoSubstrato = round(m2Totais * params.custoUnitarioSub, 2);
    const velM2Hora = Math.max(1, speedCfg.velocidadeNominal * speedCfg.fatorEficiencia);
    const horasCalc = ehImpressaoTerceirosBob
      ? 0
      : round((tempoAcertoBobMin * numModelosBob) / 60 + m2Totais / velM2Hora, 4);
    const horasBrutas = ehImpressaoTerceirosBob
      ? 0
      : params.allowManualHoursAndCut && plano.horasMaquinaOverride && plano.horasMaquinaOverride > 0
        ? plano.horasMaquinaOverride
        : horasCalc;
    const billedBob = ehImpressaoTerceirosBob
      ? { horas: 0, custoMaquinaRkw: 0 }
      : applyMachineBillingRules(
          horasBrutas,
          round(horasBrutas * params.custoHoraRkw, 2),
          params.custoHoraRkw,
          techRules,
        );
    const horasAplic = billedBob.horas;

    const semImpressao = isSemImpressao(plano.cores);
    const custoImpressaoInsumos = ehImpressaoTerceirosBob
      ? custoTercBob
      : semImpressao
        ? 0
        : round(m2Totais * (consumables.base + consumables.extra) * techRules.multiplicadorTinta, 2);
    const custoMaquinaRkw = billedBob.custoMaquinaRkw;
    const custoHoraHomem = ehImpressaoTerceirosBob ? 0 : computeHoraHomemMaquina(horasAplic);

    const insumoDetalhe = ehImpressaoTerceirosBob
      ? custoTercBob > 0
        ? `Impressão de Terceiros (R$ ${custoTercBob.toFixed(2).replace(".", ",")})`
        : "Impressão de Terceiros (custo R$ 0,00 — informe valor manual ou acabamento)"
      : semImpressao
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
      folhasPerda: 0,
      folhasBrutas: 0,
      folhasEstoque: 0,
      folhaMaeWCm: bobRes.bocaBobinaCm,
      folhaMaeHCm: round(bobRes.metrosLinearesBrutos * 100, 1),
      corteMaqWCm: bobRes.bocaBobinaCm,
      corteMaqHCm: round(bobRes.metrosLinearesBrutos * 100, 1),
      formatoCorteN: 1,
      colunas: Math.max(1, bobRes.colunasPorBoca),
      linhas: Math.max(1, Math.ceil((qty * Math.max(1, plano.paginasOuVias)) / Math.max(1, bobRes.colunasPorBoca))),
      aparaPct: round(Math.max(0, 100 - (bobRes.aproveitamentoBocaPct ?? 85)), 2),
      pesoEstimadoKg: round(m2Totais * ((substrate.gramatura_g || 440) / 1000), 2),
      ...densMeta,
      metrosLinearesBobina: bobRes.metrosLinearesBrutos,
      metrosQuadradosTotais: m2Totais,
      bobinaRotated90: bobRes.rotacionada90,
      bobinaDiagnostico,
      tempoMinCalculado: round(horasCalc * 60, 1),
      tempoMinAplicado: round(horasAplic * 60, 1),
      velocidadeNominalAplicada: speedCfg.velocidadeNominal,
      tempoAcertoMinAplicado: speedCfg.tempoAcertoMin,
      perfilVelocidadeLabel: speedCfg.perfilLabel,
      formatoCorteLabel: `Bobina ${bobRes.bocaBobinaCm} cm (${bobRes.metrosLinearesBrutos.toFixed(2)} m)`,
      insumoDetalhe,
    };
  }

  const sangriaEfetivaMm = Math.max(0, plano.aberturaSangriaMm ?? item.sangriaMm ?? 0);
  const calhaMm = sangriaEfetivaMm > 0 ? 2 : 0;

  const opcoes = calcularOpcoesNesting(subGeom, maqGeom, {
    larguraFinalMm: wMm,
    alturaFinalMm: hMm,
    sangriaMm: sangriaEfetivaMm,
    calhaEntrePecasMm: calhaMm,
    travaFibra: item.travaFibra,
    permitirMisto: false,
  });

  let bestNesting: ResultadoNesting | undefined = params.forcedCutOption ?? opcoes[0];

  if (!params.forcedCutOption && params.allowManualHoursAndCut && plano.cutMode === "manual") {
    // Trava física rígida (GE4): o corte de entrada (FC) nunca pode exceder a Folha Mãe (FM) nem a máquina
    const maxPhysMm = Math.min(
      Math.max(subGeom.larguraMm, subGeom.alturaMm),
      Math.max(maqGeom.formatoMaxWMm, maqGeom.formatoMaxHMm)
    );
    const minPhysMm = Math.min(subGeom.larguraMm, subGeom.alturaMm);
    const manualW = Math.max(50, Math.min(maxPhysMm, plano.manualCutWCm * 10));
    const manualH = Math.max(50, Math.min(maxPhysMm, plano.manualCutHCm * 10));
    // Garante que o menor lado também não passe o menor lado da folha mãe quando ambos passam
    const manualWClamped = manualW > minPhysMm && manualH > minPhysMm ? minPhysMm : manualW;
    const manualParts = Math.max(1, Math.min(64, Math.round(plano.manualCutParts || 1)));
    const wBruta = wMm + 2 * sangriaEfetivaMm;
    const hBruta = hMm + 2 * sangriaEfetivaMm;
    const manchaW = Math.max(10, manualWClamped - 2 * maqGeom.margemLateralMm);
    const manchaH = Math.max(10, manualH - (maqGeom.pincaMm + maqGeom.contrapincaMm));
    const cols0 = Math.floor((manchaW + calhaMm) / (wBruta + calhaMm));
    const rows0 = Math.floor((manchaH + calhaMm) / (hBruta + calhaMm));
    const cols90 = item.travaFibra ? 0 : Math.floor((manchaW + calhaMm) / (hBruta + calhaMm));
    const rows90 = item.travaFibra ? 0 : Math.floor((manchaH + calhaMm) / (wBruta + calhaMm));
    const use90 = cols90 * rows90 > cols0 * rows0;
    const cols = Math.max(1, Math.min(100, use90 ? cols90 : cols0));
    const rows = Math.max(1, Math.min(100, use90 ? rows90 : rows0));
    bestNesting = {
      corteMae: {
        nomeFormato: `Manual ${manualParts}× (${round(manualWClamped / 10, 1)}×${round(manualH / 10, 1)} cm)`,
        formatoN: manualParts,
        ehIrregular: false,
        larguraMaquinaMm: manualWClamped,
        alturaMaquinaMm: manualH,
        aproveitamentoFolhaMaePct: 80,
        geraRetalhoUtil: false,
        retalhoLarguraMm: null,
        retalhoAlturaMm: null,
      },
      papelLarguraMm: manualWClamped,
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
          larguraMm: wMm + 2 * sangriaEfetivaMm,
          alturaMm: hMm + 2 * sangriaEfetivaMm,
          rotacionada90: false,
        },
      ],
    };
  }

  const baseClique = String(
    (machine.parametros_especificos_json as Record<string, unknown> | undefined)?.base_clique ??
      (machine.categoria === "digital_folha" ? "ge4_a4_a3_banner" : "folha_maquina")
  );
  const clickVtb = resolveMachineClickVtb(machine, consumables.modoAtivo);

  // Calcula acréscimo real de folhas (flsac) e quebra % (pacrpap) dos acabamentos ativos conforme ORC-Maq.ZDF
  let acertoFixoAcabamentosFolhas = 0;
  let quebraAcabamentosCascataPct = 0;
  for (const a of item.acabamentos) {
    if (!a.checked) continue;
    const cod = (a.acabamentoCodigo ?? "").toUpperCase();
    const nom = a.nome.toLowerCase();
    if (cod.includes("GUILHOT") || a.categoria === "corte_guilhotina" || nom.startsWith("guilhotina")) {
      continue;
    }
    const refAc = params.finishesCatalog?.find(
      (f) => f.preset_origem_codigo === a.acabamentoCodigo || f.id === a.acabamentoCodigo
    );
    const pJson = (refAc?.parametros_json ?? {}) as Record<string, unknown>;
    const ge4Spec = getGe4FinishSpec(a.acabamentoCodigo ?? refAc?.preset_origem_codigo);
    const hasGe4Meta =
      pJson.ge4_flsac !== undefined || pJson.ge4_pacrpap !== undefined || ge4Spec !== null;
    if (hasGe4Meta) {
      acertoFixoAcabamentosFolhas += Math.max(0, Number(pJson.ge4_flsac ?? ge4Spec?.flsac ?? 0) || 0);
      quebraAcabamentosCascataPct += Math.max(0, Number(pJson.ge4_pacrpap ?? ge4Spec?.pacrpap ?? 0) || 0);
    } else {
      acertoFixoAcabamentosFolhas += 2;
      quebraAcabamentosCascataPct += refAc?.quebra_variavel_pct ?? 0;
    }
  }

  // No modo automático com múltiplas opções de corte da folha mãe (ex.: F6 33×32 A4 vs F4 33×48 A3 vs F3 32×66 Banner),
  // escolhe o corte que gera o MENOR CUSTO TOTAL REAL (substrato + cliques reais VTB[] + hora-máquina),
  // exatamente como o GE4 faz.
  if (
    !params.forcedCutOption &&
    !(params.allowManualHoursAndCut && plano.cutMode === "manual") &&
    opcoes.length > 1
  ) {
    let menorCusto = Number.POSITIVE_INFINITY;
    let melhorOpt = opcoes[0]!;
    for (const cand of opcoes) {
      const sim = calcularPlanoConsumo(
        {
          nomePlano: plano.nome,
          tiragem: qty,
          paginasOuVias: Math.max(1, plano.paginasOuVias),
          ehPaginado: plano.ehPaginado,
          numVias: plano.numVias,
          folhasPorBloco: plano.folhasPorBloco,
          paginasPorCaderno: plano.paginasPorCaderno,
          cores: plano.cores,
          densidade: plano.densidade,
          espessuraSubstratoMm: substrate.espessura_mm || 0.12,
          custoUnitarioSubstrato: params.custoUnitarioSub,
          unidadeCompraSubstrato: substrate.unidade_consumo || "folha",
          tempoAcertoMin: speedCfg.tempoAcertoMin,
          perdaAcertoFixa: machine.perda_acerto_fixa,
          perdaVariavelMaquinaPct: machine.perda_variavel_pct + techRules.quebraExtraMaterialPct,
          quebraAcabamentosCascataPct,
          acertoFixoAcabamentosFolhas,
          velocidadeNominal: speedCfg.velocidadeNominal,
          unidadeVelocidade: machine.unidade_velocidade,
          fatorEficiencia: speedCfg.fatorEficiencia,
          custoHoraRkwEfetivo: params.custoHoraRkw,
          tipoInsumoMaquina: consumables.tipoInsumo,
          valorInsumoBase: consumables.base,
          valorInsumoExtra: consumables.extra,
          baseClique,
          clickVtb,
          numeroModelos: Math.max(1, Math.round(plano.numeroModelos ?? 1)),
          requer2PassadasManuais: techRules.requer2PassadasManuais,
        },
        cand,
        {
          montagemManualOverride: null,
          horasMaquinaOverride: null,
          quebraPctOverride: plano.quebraPctOverride ?? null,
          perdaFolhasOverride: plano.perdaFolhasOverride ?? null,
          numeroAcertosOverride: plano.numeroAcertosOverride ?? null,
          cliquesTotalOverride: plano.cliquesTotalOverride ?? null,
          clickPrecoUnitarioOverride: plano.clickPrecoUnitarioOverride ?? null,
        }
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
      perdaVariavelMaquinaPct: machine.perda_variavel_pct + techRules.quebraExtraMaterialPct,
      quebraAcabamentosCascataPct,
      acertoFixoAcabamentosFolhas,
      velocidadeNominal: speedCfg.velocidadeNominal,
      unidadeVelocidade: machine.unidade_velocidade,
      fatorEficiencia: speedCfg.fatorEficiencia,
      custoHoraRkwEfetivo: params.custoHoraRkw,
      tipoInsumoMaquina: consumables.tipoInsumo,
      valorInsumoBase: consumables.base,
      valorInsumoExtra: consumables.extra,
      baseClique,
      clickVtb,
      paginasPorCaderno: plano.paginasPorCaderno ?? null,
      numVias: plano.numVias ?? null,
      folhasPorBloco: plano.folhasPorBloco ?? null,
      numeroModelos: Math.max(1, Math.round(plano.numeroModelos ?? 1)),
      requer2PassadasManuais: techRules.requer2PassadasManuais,
    },
    bestNesting,
    {
      montagemManualOverride: params.allowManualHoursAndCut ? plano.montagemManualOverride : null,
      horasMaquinaOverride: params.allowManualHoursAndCut ? plano.horasMaquinaOverride : null,
      quebraPctOverride: params.allowManualHoursAndCut ? (plano.quebraPctOverride ?? null) : null,
      perdaFolhasOverride: params.allowManualHoursAndCut ? (plano.perdaFolhasOverride ?? null) : null,
      numeroAcertosOverride: params.allowManualHoursAndCut ? (plano.numeroAcertosOverride ?? null) : null,
      cliquesTotalOverride: params.allowManualHoursAndCut ? (plano.cliquesTotalOverride ?? null) : null,
      clickPrecoUnitarioOverride: params.allowManualHoursAndCut ? (plano.clickPrecoUnitarioOverride ?? null) : null,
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
            quebraAcabamentosCascataPct,
            acertoFixoAcabamentosFolhas,
            velocidadeNominal: speedCfg.velocidadeNominal,
            unidadeVelocidade: machine.unidade_velocidade,
            fatorEficiencia: speedCfg.fatorEficiencia,
            custoHoraRkwEfetivo: params.custoHoraRkw,
            tipoInsumoMaquina: consumables.tipoInsumo,
            valorInsumoBase: consumables.base,
            valorInsumoExtra: consumables.extra,
            baseClique,
            clickVtb,
            numeroModelos: Math.max(1, Math.round(plano.numeroModelos ?? 1)),
            requer2PassadasManuais: techRules.requer2PassadasManuais,
          },
          bestNesting,
          { montagemManualOverride: plano.montagemManualOverride, horasMaquinaOverride: null }
        ).horasTotaisMaquina
      : resConsumo.horasTotaisMaquina;

  const ehImpressaoTerceirosFolha = isImpressaoTerceiros(machine.preset_origem_codigo);
  const custoTercFolha = round(Math.max(0, Number(plano.custoImpressaoTerceiros ?? 0)), 2);

  const wMaqMm = bestNesting?.corteMae.larguraMaquinaMm ?? machine.formato_max_w_mm;
  const hMaqMm = bestNesting?.corteMae.alturaMaquinaMm ?? machine.formato_max_h_mm;
  const { ncf, ncv } = parseCoresFrenteVerso(plano.cores);
  const numLados = isSemImpressao(plano.cores) ? 0 : ncv > 0 ? 2 : 1;
  const fatorClique = calcularFatorCliqueDigital(wMaqMm, hMaqMm, baseClique);
  const insumoDetalhe = ehImpressaoTerceirosFolha
    ? custoTercFolha > 0
      ? `Impressão de Terceiros (R$ ${custoTercFolha.toFixed(2).replace(".", ",")})`
      : "Impressão de Terceiros (custo R$ 0,00 — informe valor manual ou acabamento)"
    : isSemImpressao(plano.cores)
      ? `Sem Impressão (Somente Corte) • ${machine.nome}`
      : consumables.tipoInsumo === "clique_digital"
        ? (() => {
            if (clickVtb && resConsumo.cliquesTotal !== undefined) {
              return `${resConsumo.cliquesTotal.toLocaleString("pt-BR")} un (${resConsumo.clickFaixaLabel ?? "A4"}) × R$ ${(resConsumo.clickPrecoUnitario ?? 0).toFixed(2).replace(".", ",")} • ${consumables.modoAtivo?.label ?? machine.nome}`;
            }
            const totalCliques = Math.round(
              resConsumo.folhasOuChapasBrutasMaquina * Math.max(1, numLados) * fatorClique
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

  const billedFolha = ehImpressaoTerceirosFolha
    ? { horas: 0, custoMaquinaRkw: 0 }
    : applyMachineBillingRules(
        resConsumo.horasTotaisMaquina,
        resConsumo.custoHoraMaquinaRkw,
        params.custoHoraRkw,
        techRules,
      );
  const custoHoraHomemFolha = ehImpressaoTerceirosFolha
    ? 0
    : computeHoraHomemMaquina(billedFolha.horas);
  const custoImpressaoFolhaFinal = ehImpressaoTerceirosFolha
    ? custoTercFolha
    : resConsumo.custoImpressaoInsumos;
  const corteMaqWCm = round((bestNesting?.corteMae.larguraMaquinaMm ?? machine.formato_max_w_mm) / 10, 2);
  const corteMaqHCm = round((bestNesting?.corteMae.alturaMaquinaMm ?? machine.formato_max_h_mm) / 10, 2);
  const formatoCorteN = Math.max(1, bestNesting?.corteMae.formatoN ?? 1);
  const areaFolhaMaeM2 = (folhaMaeWCm / 100) * (folhaMaeHCm / 100);
  const pesoEstimadoKg = round(
    resConsumo.folhasOuChapasInteirasEstoque * areaFolhaMaeM2 * ((substrate.gramatura_g || 115) / 1000),
    2
  );
  const pecasPorFolhaMae = resConsumo.pecasOuPaginasPorFolhaMaquina * formatoCorteN;
  const areaUtilFolhaMae =
    ((plano.larguraCm * plano.alturaCm * pecasPorFolhaMae) /
      Math.max(1, folhaMaeWCm * folhaMaeHCm)) *
    100;
  const aparaPct = round(Math.max(0, 100 - Math.min(100, areaUtilFolhaMae)), 1);

  const subRegras = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;
  const precoKgRaw = Number(subRegras.preco_por_kg ?? 0);
  const pesoUmaFolhaKg = areaFolhaMaeM2 * ((substrate.gramatura_g || 0) / 1000);
  const precoKgSubstrato =
    precoKgRaw > 0
      ? round(precoKgRaw, 2)
      : pesoUmaFolhaKg > 0
        ? round(params.custoUnitarioSub / pesoUmaFolhaKg, 2)
        : 0;

  const isTiroRetiroAuto =
    plano.tiroRetiro ??
    (ncf > 0 && ncv > 0 && !plano.ehPaginado && resConsumo.pecasOuPaginasPorFolhaMaquina >= 2 && resConsumo.pecasOuPaginasPorFolhaMaquina % 2 === 0);
  const montagemTexto =
    plano.montagemTexto ||
    (isTiroRetiroAuto
      ? `${Math.max(1, Math.round(resConsumo.pecasOuPaginasPorFolhaMaquina / 2))}TR`
      : String(resConsumo.pecasOuPaginasPorFolhaMaquina));

  return {
    custoSubstrato: resConsumo.custoSubstrato,
    custoImpressaoInsumos: custoImpressaoFolhaFinal,
    custoMaquinaRkw: billedFolha.custoMaquinaRkw,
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
      resConsumo.custoSubstrato +
        custoImpressaoFolhaFinal +
        billedFolha.custoMaquinaRkw +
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
    folhasPerda: resConsumo.folhasOuChapasPerda,
    folhasBrutas: resConsumo.folhasOuChapasBrutasMaquina,
    folhasEstoque: resConsumo.folhasOuChapasInteirasEstoque,
    folhaMaeWCm,
    folhaMaeHCm,
    corteMaqWCm,
    corteMaqHCm,
    formatoCorteN,
    colunas: bestNesting?.colunas ?? 1,
    linhas: bestNesting?.linhas ?? 1,
    aparaPct,
    pesoEstimadoKg,
    ...densMeta,
    impressoesLiquidas: resConsumo.impressoesLiquidas,
    quebraConsolidadaPct: resConsumo.quebraConsolidadaPct,
    horasAcertoMaquina: resConsumo.horasAcertoMaquina,
    horasImpressaoMaquina: resConsumo.horasImpressaoMaquina,
    cliquesTotal: resConsumo.cliquesTotal,
    clickPrecoUnitario: resConsumo.clickPrecoUnitario,
    clickFaixaLabel: resConsumo.clickFaixaLabel,
    numeroAcertos: resConsumo.numeroAcertos,
    numeroCadernos: resConsumo.numeroCadernos,
    chapasOffsetTotal: resConsumo.chapasOffsetTotal,
    tiroRetiro: isTiroRetiroAuto,
    montagemTexto,
    pecasPorFolhaMae,
    precoKgSubstrato,
    metrosLinearesBobina: resConsumo.metrosLinearesBobina,
    metrosQuadradosTotais: resConsumo.metrosQuadradosTotais,
    tempoMinCalculado: round(tempoCalc * 60, 1),
    tempoMinAplicado: round(billedFolha.horas * 60, 1),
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
  const sobraInfo =
    substrate.formato_tipo === "bobina" || substrate.formato_tipo === "chapa"
      ? calcularSobrasAcabamentoCm(
          Math.max(0, plano.larguraCm),
          Math.max(0, plano.alturaCm),
          plano.sobraAcabamentoConfig,
        )
      : null;
  const sobraLarguraExtraCm = sobraInfo?.enabled
    ? round(sobraInfo.esquerdaCm + sobraInfo.direitaCm, 2)
    : 0;
  const sobraAlturaExtraCm = sobraInfo?.enabled
    ? round(sobraInfo.cimaCm + sobraInfo.baixoCm, 2)
    : 0;
  const larguraSoldaCm =
    plano.bobinaNestingConfig?.sobreposicaoEmendaCm !== undefined
      ? Math.max(0, plano.bobinaNestingConfig.sobreposicaoEmendaCm)
      : 1;
  const acertoBobinaMetros =
    plano.bobinaNestingConfig?.acertoMaquinaCm !== undefined
      ? Math.max(0, plano.bobinaNestingConfig.acertoMaquinaCm) / 100
      : machine.perda_acerto_fixa > 0
        ? machine.perda_acerto_fixa
        : 0.4;

  return {
    itemLabel: item.tituloServico,
    planoNome: plano.nome,
    substratoNome: substrate.nome,
    substratoTipo: toImpositionFormatTipo(substrate.formato_tipo),
    stockWidthCm:
      plano.folhaMaeLarguraCmOverride && plano.folhaMaeLarguraCmOverride > 0
        ? plano.folhaMaeLarguraCmOverride
        : Math.max(10, round(substrate.largura_mm / 10, 2)),
    stockHeightCm:
      substrate.formato_tipo === "bobina"
        ? 5000
        : plano.folhaMaeAlturaCmOverride && plano.folhaMaeAlturaCmOverride > 0
          ? plano.folhaMaeAlturaCmOverride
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
    tiragem: Math.max(1, resolveQuantidadeProducao(item.quantidade, item.unidadeComercial)),
    paginasOuVias: Math.max(1, plano.paginasOuVias),
    isDuplex,
    perdaFixaFolhas: machine.perda_acerto_fixa,
    perdaVariavelPct: machine.perda_variavel_pct,
    manualNestingOverride: plano.montagemManualOverride,
    sobraLarguraExtraCm,
    sobraAlturaExtraCm,
    sobraResumo: sobraInfo?.enabled ? sobraInfo.resumo : undefined,
    bobinaRotacaoModo: plano.bobinaRotacaoModo ?? (plano.rotatedManual ? "90" : "auto"),
    margemLateralBobinaMm: plano.bobinaNestingConfig
      ? Math.round(Math.max(0, plano.bobinaNestingConfig.margemRoletesCm) * 10)
      : (machine.margem_lateral_mm || 10),
    espacamentoPecasBobinaMm: plano.bobinaNestingConfig
      ? Math.max(0, plano.bobinaNestingConfig.espacamentoPecasMm)
      : 0,
    acertoBobinaMetros,
    larguraSoldaCm,
    confirmarEmendaBobina: Boolean(plano.bobinaNestingConfig?.confirmarEmenda),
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
    planosCalc: CalculatedPlanoResult[];
    itemPlanos: OrcamentoPlanoDraft[];
  },
  finishesCatalog: FinishRecord[],
  machinesCatalog: MachineRecord[],
  substratesCatalog: SubstrateRecord[] = [],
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
  horasAplicadas: number;
  custoHoraRkwAplicado: number;
  quantidadeMaterial: number;
  precoMaterialUnitario: number;
  materialNome: string | null;
  materialUnidade: string | null;
  custoDireto: number;
  tipoF5: "Prod" | "3os" | "MP";
  avisoOperador: string | null;
} {
  const ref =
    (ac.acabamentoCodigo
      ? finishesCatalog.find(
          (f) => f.preset_origem_codigo === ac.acabamentoCodigo || f.id === ac.acabamentoCodigo
        )
      : undefined) ??
    finishesCatalog.find((f) => f.nome.toLowerCase() === ac.nome.toLowerCase());

  const pJson = (ref?.parametros_json ?? {}) as Record<string, unknown>;
  const ge4Real = getGe4FinishSpec(ac.acabamentoCodigo ?? ref?.preset_origem_codigo);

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
  const exigeOperador = ac.exigeOperador ?? ref?.exige_operador ?? false;
  const rkwMaqHora =
    linkedMaq?.custo_hora_rkw_efetivo ??
    (ref?.custo_hora_rkw && ref.custo_hora_rkw > 0 ? ref.custo_hora_rkw : ac.custoHoraRkwAuto);

  // Seleciona planos-alvo (planoIds > planoId > todos os planos do item)
  const explicitPlanoIds =
    Array.isArray(ac.planoIds) && ac.planoIds.length > 0
      ? ac.planoIds.filter(Boolean)
      : ac.planoId
        ? [ac.planoId]
        : [];
  const allPairs = params.planosCalc.map((pc, idx) => ({ calc: pc, draft: params.itemPlanos[idx] }));
  const targetPairs =
    explicitPlanoIds.length > 0
      ? allPairs.filter((pair) => explicitPlanoIds.includes(pair.calc.planoId))
      : allPairs;
  const activePairs = targetPairs.length > 0 ? targetPairs : allPairs;

  const codUpper = (ac.acabamentoCodigo ?? ref?.preset_origem_codigo ?? "").toUpperCase();
  const isGuilhotina =
    codUpper === "GE-372-GUILHOT" ||
    codUpper === "GUILHOT" ||
    ac.nome.toLowerCase().startsWith("guilhotina");

  const isMetalonFinish =
    codUpper === "GE-335-METALON" ||
    codUpper.includes("METALON") ||
    ac.nome.toLowerCase().includes("metalon");

  // 1B) MOTOR NATIVO — METALON COMO ACABAMENTO (perímetro + travessas/barras de meio + desconto ACM 3mm + perfil do cadastro de substratos)
  if (isMetalonFinish) {
    const espModo = ac.metalonEspacamentoModo ?? "100";
    const espCm =
      espModo === "120"
        ? 120
        : espModo === "150"
          ? 150
          : espModo === "custom"
            ? Math.max(20, Math.round((Number(ac.metalonEspacamentoCustomM ?? 1) || 1) * 100))
            : 100;

    // Resolve perfil de Metalon a partir dos substratos cadastrados (perfis_metalon / fachadas_metalon / barra)
    const metalonSubstrates = substratesCatalog.filter(
      (s) =>
        s.ativo !== false &&
        (s.formato_tipo === "barra" ||
          s.categoria === "perfis_metalon" ||
          s.categoria === "fachadas_metalon" ||
          s.nome.toLowerCase().includes("metalon")),
    );
    const chosenSub =
      (ac.metalonSubstratoCodigo
        ? metalonSubstrates.find(
            (s) =>
              s.id === ac.metalonSubstratoCodigo ||
              s.preset_origem_codigo === ac.metalonSubstratoCodigo,
          ) ??
          substratesCatalog.find(
            (s) =>
              s.id === ac.metalonSubstratoCodigo ||
              s.preset_origem_codigo === ac.metalonSubstratoCodigo,
          )
        : undefined) ?? metalonSubstrates[0];

    const parseMetalonDimMm = (nome: string | undefined): { w: number; h: number } => {
      if (!nome) return { w: 20, h: 20 };
      const m = /(\d{2})\s*[xX×]\s*(\d{2})/.exec(nome);
      if (m) {
        return { w: Math.max(10, Number(m[1])), h: Math.max(10, Number(m[2])) };
      }
      return { w: 20, h: 20 };
    };

    const dimMm = chosenSub
      ? (() => {
          const reg = (chosenSub.regras_calculo_json ?? {}) as Record<string, unknown>;
          const rw = Number(reg.secao_largura_mm ?? 0);
          const rh = Number(reg.secao_altura_mm ?? 0);
          if (rw > 0 && rh > 0) return { w: Math.max(10, rw), h: Math.max(10, rh) };
          return parseMetalonDimMm(chosenSub.nome);
        })()
      : ac.cem3
        ? { w: 50, h: 30 }
        : ac.cem2
          ? { w: 20, h: 20 }
          : { w: 16, h: 16 };
    const custoPorBarra =
      chosenSub && chosenSub.custo_unitario > 0
        ? chosenSub.custo_unitario
        : ac.cem3
          ? 95
          : ac.cem2
            ? 40
            : insumoUnit > 0
              ? insumoUnit
              : 40;
    const barraCompCm =
      chosenSub && chosenSub.altura_mm && chosenSub.altura_mm >= 1000
        ? Math.round(chosenSub.altura_mm / 10)
        : 600;
    const perfilNome =
      chosenSub?.nome ??
      `Metalon ${dimMm.w}×${dimMm.h}mm (Barra ${(barraCompCm / 100).toFixed(0)}m)`;

    let totalBarras = 0;
    let totalMetros = 0;
    let totalPesoKg = 0;
    let descontoAcmAplicadoCm = 0;

    for (const pair of activePairs) {
      const pW = Math.max(10, pair.draft?.larguraCm ?? 0);
      const pH = Math.max(10, pair.draft?.alturaCm ?? 0);
      if (!pair.draft || pair.draft.larguraCm <= 0 || pair.draft.alturaCm <= 0) continue;

      const isAcmPlano =
        pair.draft.chapaConfig?.tipoServico === "bandeja_acm" ||
        pair.draft.chapaConfig?.tipoServico === "totem_3d" ||
        (pair.calc.substrate?.nome ?? "").toLowerCase().includes("acm");
      const recuoAcmCm = isAcmPlano
        ? calcularCompensacaoAcmCmPorLado({
            espessuraAcmMm:
              pair.draft.chapaConfig?.espessuraAcmMm ??
              (pair.calc.substrate?.espessura_mm || 3),
            folgaEncaixeMm: pair.draft.chapaConfig?.folgaEncaixeMm ?? 2,
          })
        : 0;
      if (recuoAcmCm > descontoAcmAplicadoCm) descontoAcmAplicadoCm = recuoAcmCm;

      const metRes = calcularEstruturaMetalon({
        larguraCm: pW,
        alturaCm: pH,
        profundidadeCm: pair.draft.metalonConfig?.profundidadeCm ?? 0,
        recuoPerimetralCm: recuoAcmCm,
        perfilLarguraMm: dimMm.w,
        perfilAlturaMm: dimMm.h,
        espacamentoVerticalMaxCm: espCm,
        espacamentoHorizontalMaxCm: espCm,
        comprimentoBarraEstoqueCm: barraCompCm,
        kerfSerraMm: 2,
        quantidadeEstruturas: params.qty,
        custoPorBarra,
      });

      totalBarras += metRes.totalBarrasEstoque;
      totalMetros = round(totalMetros + metRes.metrosLinearesTotais, 2);
      totalPesoKg = round(totalPesoKg + metRes.pesoTotalKg, 2);
    }

    // Override opcional via par1 (metros manuais)
    if (ac.par1 && ac.par1 > 0) {
      totalMetros = round(ac.par1 * params.qty, 2);
      totalBarras = Math.max(1, Math.ceil((totalMetros * 100) / barraCompCm));
    }

    const custoMaterial = round(totalBarras * custoPorBarra, 2);
    const tempoSoldaMin =
      ac.tempoSetupMinOverride !== null && ac.tempoSetupMinOverride !== undefined
        ? Math.max(0, ac.tempoSetupMinOverride)
        : setupMin > 0
          ? setupMin
          : 0;
    const horasSolda = round(tempoSoldaMin / 60, 2);
    const custoMaquina = horasSolda > 0 && rkwMaqHora > 0 ? round(horasSolda * rkwMaqHora, 2) : 0;
    const custoTotal = round(custoMaterial + custoMaquina, 2);

    const espLabel = `${(espCm / 100).toFixed(2).replace(".", ",")} m`;
    const avisoMetalon =
      totalBarras === 0
        ? "Configuração necessária: informe largura e altura do item para calcular o Metalon."
        : null;

    const detalheParts = [
      perfilNome,
      `Reforço a cada ${espLabel}`,
      totalMetros > 0 ? `${totalMetros.toFixed(2).replace(".", ",")} m (${totalBarras} ${totalBarras === 1 ? "barra" : "barras"} ${(barraCompCm / 100).toFixed(0)}m)` : null,
      descontoAcmAplicadoCm > 0
        ? `Compensação ACM: -${descontoAcmAplicadoCm.toFixed(2).replace(".", ",")} cm/lado`
        : null,
      totalPesoKg > 0 ? `${totalPesoKg.toFixed(1).replace(".", ",")} kg` : null,
    ].filter(Boolean);

    return {
      valor: custoTotal,
      detalhe: detalheParts.join(" • "),
      tempoSetupMinAplicado: tempoSoldaMin,
      velocidadeHoraAplicada: velHora,
      tempoMin: tempoSoldaMin,
      exigeOperador: false,
      custoMaterial,
      custoMaoDeObra: 0,
      custoMaquina,
      horasAplicadas: horasSolda,
      custoHoraRkwAplicado: rkwMaqHora,
      quantidadeMaterial: totalBarras,
      precoMaterialUnitario: custoPorBarra,
      materialNome: perfilNome,
      materialUnidade: `barra ${(barraCompCm / 100).toFixed(0)}m`,
      custoDireto: 0,
      tipoF5: custoMaquina > 0 ? "Prod" : "MP",
      avisoOperador: avisoMetalon,
    };
  }

  // 1) MOTOR NATIVO GE4 — GUILHOTINA AUTOMÁTICA (Corte de Entrada + Refile Final)
  if (isGuilhotina) {
    const rkwGuil = rkwMaqHora > 0 ? rkwMaqHora : 26.53;
    const incluirCorteEntrada = ac.incluirCorteEntrada ?? true;
    const incluirRefileFinal = ac.incluirRefileFinal ?? true;
    let totalHoras = 0;
    let totalMin = 0;
    let totalGolpes = 0;
    let totalCusto = 0;
    for (const { calc } of activePairs) {
      const gram = calc.substrate?.gramatura_g || 170;
      const espMm =
        calc.substrate?.espessura_mm && calc.substrate.espessura_mm > 0
          ? calc.substrate.espessura_mm
          : (gram / 1000) * 0.85;
      const g = calcularGuilhotinaAutomaticaGe4({
        incluirCorteEntrada,
        incluirRefileFinal,
        folhasMae: Math.max(1, calc.folhasInteirasEstoque || 1),
        folhasMaquina: Math.max(1, calc.folhasBrutasMaquina || 1),
        formatoCorteN: Math.max(1, calc.formatoCorteN ?? 4),
        colunas: Math.max(1, calc.colunas ?? 3),
        linhas: Math.max(1, calc.linhas ?? 3),
        custoHoraGuilhotinaRkw: rkwGuil,
        tempoAcertoMin: ac.tempoSetupMinOverride ?? 9.0,
        espessuraMm: espMm,
        altMaxMm: Number(pJson.ge4_altmax ?? ge4Real?.altmax ?? 120) || 120,
      });
      totalHoras += g.horas;
      totalMin += g.tempoMin;
      totalGolpes += g.golpes;
      totalCusto += g.custo;
    }
    const custoFinal = round(totalCusto, 2);
    return {
      valor: custoFinal,
      detalhe: `${totalGolpes} golpes • ${totalHoras.toFixed(2).replace(".", ",")}h (${Math.round(totalMin)} min) × R$ ${rkwGuil.toFixed(2).replace(".", ",")}/h`,
      tempoSetupMinAplicado: ac.tempoSetupMinOverride ?? 9.0,
      velocidadeHoraAplicada: 180,
      tempoMin: round(totalMin, 1),
      exigeOperador: false,
      custoMaterial: 0,
      custoMaoDeObra: 0,
      custoMaquina: custoFinal,
      horasAplicadas: round(totalHoras, 2),
      custoHoraRkwAplicado: rkwGuil,
      quantidadeMaterial: 0,
      precoMaterialUnitario: 0,
      materialNome: null,
      materialUnidade: null,
      custoDireto: 0,
      tipoF5: "Prod",
      avisoOperador: null,
    };
  }

  // 2) MOTOR DE FÓRMULAS PROGRAMÁVEIS GE4 — Prioridade: override tela > script real ORC-Maq.ZDF (DB/catálogo) > preset legado
  const ge4Preset = GE4_FORMULAS_CATALOGO.find(
    (p) =>
      codUpper === `GE-${p.codigoGe}-${p.sigla}` ||
      codUpper === p.sigla ||
      codUpper === p.codigoGe
  );
  const realScript =
    (typeof pJson.ge4_script === "string" && pJson.ge4_script.trim() ? pJson.ge4_script.trim() : null) ??
    (ge4Real?.script && ge4Real.script.trim() ? ge4Real.script.trim() : null);
  const formulaStr = ac.formulaExpressao || realScript || ge4Preset?.formula || null;

  if (formulaStr) {
    const firstPair = activePairs[0];
    const l1Mm = (firstPair?.draft?.larguraCm ?? 10) * 10;
    const l2Mm = (firstPair?.draft?.alturaCm ?? 15) * 10;
    const l1cMm = (firstPair?.calc.corteMaqWCm ?? firstPair?.draft?.larguraCm ?? 33) * 10;
    const l2cMm = (firstPair?.calc.corteMaqHCm ?? firstPair?.draft?.alturaCm ?? 48) * 10;
    const paginasTotal = activePairs.reduce(
      (s, p) => s + Math.max(1, p.draft?.paginasOuVias ?? 1),
      0
    );
    const montTotal = Math.max(1, firstPair?.calc.pecasPorFolha ?? 1);
    const pedTotal = activePairs.reduce((s, p) => s + (p.calc.folhasBrutasMaquina || 0), 0);
    const qtfTotal = activePairs.reduce((s, p) => s + (p.calc.folhasInteirasEstoque || 0), 0);
    const fiVal = Math.max(1, firstPair?.calc.formatoCorteN ?? 1);
    const pqVal = firstPair?.calc.quebraConsolidadaPct ?? 5;
    const { ncf, ncv } = parseCoresFrenteVerso(firstPair?.draft?.cores ?? "4x0");

    // Área das folhas de corte líquidas (NM2FC no GE4): somada individualmente por plano-alvo
    // Para cada plano: (qty * paginasDoPlano / montDoPlano) * (L1C/1000) * (L2C/1000)
    // Obs.: em planos paginados frente/verso (ex.: Capa 2 págs 4x4, mont=2), (200 * 2 / 2) = 200 folhas líquidas.
    const qtpTotal = params.qty * Math.max(1, paginasTotal);
    const nm2fcTotal = activePairs.reduce((acc, pair) => {
      if (pair.calc.substratoTipo === "bobina") {
        return acc + (pair.calc.metrosQuadradosTotais || 0);
      }
      const pL1cMm = (pair.calc.corteMaqWCm ?? pair.draft?.larguraCm ?? 33) * 10;
      const pL2cMm = (pair.calc.corteMaqHCm ?? pair.draft?.alturaCm ?? 48) * 10;
      const pMont = Math.max(1, pair.calc.pecasPorFolha ?? 1);
      const pPags = Math.max(1, pair.draft?.paginasOuVias ?? 1);
      const pFolhasLiq = (params.qty * pPags) / pMont;
      return acc + pFolhasLiq * (pL1cMm / 1000) * (pL2cMm / 1000);
    }, 0);

    // Tabela VTB[1..N] real do ORC-Maq.ZDF
    const vtbArr = Array.isArray(pJson.ge4_tbvals)
      ? (pJson.ge4_tbvals as number[]).map((n) => Number(n) || 0)
      : (ge4Real?.tbvals ?? []);

    // Defaults dos parâmetros (PAR1..4) do ORC-Maq.ZDF
    const parSpd = Array.isArray(pJson.ge4_parspd)
      ? (pJson.ge4_parspd as string[])
      : (ge4Real?.parspd ?? []);
    const parseDefaultPar = (idx: number, fallback: number): number => {
      const raw = parSpd[idx];
      if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
        const n = Number(String(raw).replace(",", "."));
        if (Number.isFinite(n)) return n;
      }
      return fallback;
    };

    const difPar1 =
      ac.dificuldade === "facil" ? 1 : ac.dificuldade === "dificil" ? 3 : ac.dificuldade === "media" ? 2 : null;
    const par1 = ac.par1 ?? difPar1 ?? parseDefaultPar(0, ge4Preset?.par1Default ?? 0);
    const par2 = ac.par2 ?? parseDefaultPar(1, ge4Preset?.par2Default ?? 0);
    const par3 = ac.par3 ?? parseDefaultPar(2, ge4Preset?.par3Default ?? 0);
    const par4 = ac.par4 ?? parseDefaultPar(3, 0);

    // Materiais auxiliares vinculados (MAT1 / MAT2 do ORC-Maq.ZDF)
    const matsCod = Array.isArray(pJson.ge4_matscod)
      ? (pJson.ge4_matscod as string[])
      : (ge4Real?.matscod ?? []);
    const matsInfo = (pJson.ge4_mats_info ?? ge4Real?.matsInfo ?? {}) as Record<
      string,
      { nome?: string; un?: string; preco?: number }
    >;
    const mat1Meta = matsCod[0] ? matsInfo[matsCod[0]] : undefined;
    const mat2Meta = matsCod[1] ? matsInfo[matsCod[1]] : undefined;
    const precoMat1 =
      insumoUnit > 0
        ? insumoUnit
        : (mat1Meta?.preco && mat1Meta.preco > 0
            ? mat1Meta.preco
            : (ge4Preset?.precoMaterialPadrao ?? 0));
    const precoMat2 = mat2Meta?.preco && mat2Meta.preco > 0 ? mat2Meta.preco : 0;

    const rkwEff =
      rkwMaqHora > 0
        ? rkwMaqHora
        : (ge4Real?.custoHora ?? (ge4Preset?.centroCustoCodigo === "403" ? 26.53 : 67.48));
    const unCusto = String(pJson.ge4_uncusto ?? ge4Real?.uncusto ?? "h");
    const isTerc = Boolean(pJson.ge4_terc ?? ge4Real?.terc ?? false);

    const calcAuto = Array.isArray(pJson.ge4_calcauto)
      ? (pJson.ge4_calcauto as unknown[]).map(Boolean)
      : (ge4Real?.calcauto ?? []);
    const hasExplicitCem =
      ac.cem1 !== undefined ||
      ac.cem2 !== undefined ||
      ac.cem3 !== undefined ||
      ac.dificuldade !== undefined && ac.dificuldade !== null;
    const cem1Val = hasExplicitCem
      ? ((ac.cem1 ? 1 : 0) || (ac.dificuldade === "facil" ? 1 : 0))
      : (calcAuto[0] ? 1 : 0);
    const cem2Val = hasExplicitCem
      ? ((ac.cem2 ? 1 : 0) || (ac.dificuldade === "media" ? 1 : 0))
      : (calcAuto[1] ? 1 : 0);
    const cem3Val = hasExplicitCem
      ? ((ac.cem3 ? 1 : 0) || (ac.dificuldade === "dificil" ? 1 : 0))
      : (calcAuto[2] ? 1 : 0);

    const evalRes = avaliarFormulaGe4(
      formulaStr,
      {
        QT: params.qty,
        QTP: qtpTotal,
        QTF: qtfTotal,
        FI: fiVal,
        NPP: ncv > 0 ? 2 : 1,
        L1: l1Mm,
        L2: l2Mm,
        L1C: l1cMm,
        L2C: l2cMm,
        NM2FC: nm2fcTotal,
        MONT: montTotal,
        PED: Math.max(1, pedTotal),
        PQ: pqVal,
        LOMB: firstPair?.calc.lombadaMm ?? 0,
        NCF: ncf,
        NCV: ncv,
        TORC: firstPair?.calc.substratoTipo === "bobina" ? "L" : "P",
        VTB: vtbArr,
        ACERTO: (setupMin > 0 ? setupMin : (vtbArr[0] ?? ge4Preset?.acertoMinPadrao ?? 5)) / 60,
        PROD: velHora > 0 ? velHora : (vtbArr[1] ?? ge4Preset?.produtividadePadrao ?? 100),
        PAR1: par1,
        PAR2: par2,
        PAR3: par3,
        PAR4: par4,
        CEM1: cem1Val,
        CEM2: cem2Val,
        CEM3: cem3Val,
        custoHoraRkw: isTerc && rkwMaqHora === 0 ? 0 : rkwEff,
        precoMaterialPadrao: precoMat1,
        precoMaterial2Padrao: precoMat2,
        unidadeCusto: unCusto,
      },
      { sigla: ge4Real?.sigla ?? ge4Preset?.sigla ?? codUpper, nome: ac.nome }
    );

    // Arredondamento GE4 de horas (2 casas) para bater F5-Cálculos (ex.: 0,60h * 67,48 = 40,49)
    const horasArred = round(evalRes.horas, 2);
    const custoHoraArred = evalRes.horas > 0 ? round(horasArred * (isTerc && rkwMaqHora === 0 ? 0 : rkwEff), 2) : 0;
    const qtdMat1 = round(evalRes.quantidadeMaterial, 2);
    const prMat1Script = evalRes.variaveis?.PRMAT1;
    const precoMat1Efetivo =
      typeof prMat1Script === "number" && Number.isFinite(prMat1Script) && prMat1Script > 0
        ? prMat1Script
        : precoMat1;
    const custoMatTotal = round(
      (qtdMat1 > 0 ? qtdMat1 * precoMat1Efetivo : 0) + (evalRes.custoMaterial2 ?? 0),
      2
    );
    const custoTotalFinal = round(custoHoraArred + custoMatTotal + evalRes.custoDireto, 2);
    const tempoMin = round(horasArred * 60, 1);

    const parsDescCheck = Array.isArray(pJson.ge4_parsdesc) ? (pJson.ge4_parsdesc as string[]) : [];
    const parsPdCheck = Array.isArray(pJson.ge4_parspd) ? (pJson.ge4_parspd as string[]) : [];
    const temParSemPadrao = parsDescCheck.some(
      (desc, idx) => Boolean(desc && desc.trim()) && (!parsPdCheck[idx] || !String(parsPdCheck[idx]).trim()),
    );
    const parValores = [ac.par1, ac.par2, ac.par3, ac.par4];
    const faltaParObrigatorio =
      temParSemPadrao &&
      parsDescCheck.some(
        (desc, idx) =>
          Boolean(desc && desc.trim()) &&
          (!parsPdCheck[idx] || !String(parsPdCheck[idx]).trim()) &&
          (parValores[idx] === null || parValores[idx] === undefined),
      );
    const calcDescCheck = Array.isArray(pJson.ge4_calcdesc) ? (pJson.ge4_calcdesc as string[]) : [];
    const faltaDificuldadeOuOpcao =
      calcDescCheck.length > 0 && !ac.cem1 && !ac.cem2 && !ac.cem3 && !ac.dificuldade;

    const avisoFinalGe4 =
      evalRes.avisoOperador ??
      (custoTotalFinal <= 0 && (faltaParObrigatorio || faltaDificuldadeOuOpcao)
        ? `Configuração obrigatória: preencha ${faltaParObrigatorio ? "os parâmetros (tempo/medida)" : "a opção/dificuldade"} para calcular "${ac.nome}".`
        : custoTotalFinal <= 0
          ? `Atenção: "${ac.nome}" está zerado — configure tempo, parâmetros ou dificuldade para entrar no orçamento.`
          : null);

    const partes = [
      horasArred > 0 ? `${horasArred.toFixed(2).replace(".", ",")}h (${Math.round(tempoMin)} min)` : null,
      custoHoraArred > 0 ? `RKW R$ ${custoHoraArred.toFixed(2).replace(".", ",")}` : null,
      custoMatTotal > 0 ? `Mat. R$ ${custoMatTotal.toFixed(2).replace(".", ",")}` : null,
      evalRes.custoDireto > 0 ? `Direto R$ ${evalRes.custoDireto.toFixed(2).replace(".", ",")}` : null,
      avisoFinalGe4 ? `⚠ ${avisoFinalGe4}` : null,
    ].filter(Boolean);

    return {
      valor: custoTotalFinal,
      detalhe: partes.join(" • ") || `Fórmula ${evalRes.sigla}`,
      tempoSetupMinAplicado: setupMin,
      velocidadeHoraAplicada: velHora,
      tempoMin,
      exigeOperador: false,
      custoMaterial: custoMatTotal,
      custoMaoDeObra: 0,
      custoMaquina: custoHoraArred,
      horasAplicadas: horasArred,
      custoHoraRkwAplicado: isTerc && rkwMaqHora === 0 ? 0 : rkwEff,
      quantidadeMaterial: qtdMat1,
      precoMaterialUnitario: round(precoMat1Efetivo, 4),
      materialNome: mat1Meta?.nome ?? (qtdMat1 > 0 ? `Insumo (${ac.nome})` : null),
      materialUnidade: mat1Meta?.un ?? (qtdMat1 > 0 ? "un" : null),
      custoDireto: evalRes.custoDireto,
      tipoF5: isTerc || (custoHoraArred === 0 && evalRes.custoDireto > 0) ? "3os" : "Prod",
      avisoOperador: avisoFinalGe4,
    };
  }

  // 3) FALLBACK PADRÃO (tempo + RKW + material) — respeitando os planos-alvo selecionados
  const isFilteredByPlan = explicitPlanoIds.length > 0 && activePairs.length < allPairs.length;
  const targetFolhasBrutas = activePairs.reduce((s, p) => s + (p.calc.folhasBrutasMaquina || 0), 0);
  const targetAreaM2 = isFilteredByPlan
    ? activePairs.reduce((s, p) => {
        if (p.calc.substratoTipo === "bobina") return s + (p.calc.metrosQuadradosTotais || 0);
        const w = (p.draft?.larguraCm ?? 10) / 100;
        const h = (p.draft?.alturaCm ?? 15) / 100;
        return s + w * h * params.qty * Math.max(1, p.draft?.paginasOuVias ?? 1);
      }, 0)
    : params.areaTotalM2;
  const targetPerimetroM = isFilteredByPlan
    ? activePairs.reduce((s, p) => {
        const w = (p.draft?.larguraCm ?? 10) / 100;
        const h = (p.draft?.alturaCm ?? 15) / 100;
        return s + 2 * (w + h) * params.qty * Math.max(1, p.draft?.paginasOuVias ?? 1);
      }, 0)
    : params.perimetroTotalM;

  let mult = params.qty;
  if (unidade === "m2") mult = targetAreaM2;
  else if (unidade === "metro_linear") mult = targetPerimetroM;
  else if (unidade === "folha") mult = Math.max(1, targetFolhasBrutas);
  else if (unidade === "cento") mult = params.qty / 100;
  else if (unidade === "milheiro") mult = params.qty / 1000;
  else if (unidade === "fixo") mult = 1;
  else if (unidade === "hora") mult = Math.max(1, ac.par1 ?? ac.velocidadeHoraOverride ?? (velHora > 0 ? velHora : 1));

  const horasProd = unidade === "hora" ? mult : velHora > 0 ? (unidade === "cento" || unidade === "milheiro" ? params.qty / velHora : mult / velHora) : 0;
  const horas = round(setupMin / 60 + horasProd, 2);
  const tempoMin = round(horas * 60, 1);
  const custoMaterial = round((unidade === "hora" ? 0 : mult) * insumoUnit, 2);
  const custoMaquina = round(horas * rkwMaqHora, 2);
  const custoMaoDeObra = exigeOperador ? round(horas * Math.max(0, params.custoHoraHomemPadrao), 2) : 0;
  const valorCalculado = round(custoMaterial + custoMaquina + custoMaoDeObra, 2);
  const valorMinimoParam = Math.max(
    0,
    Number(pJson.valor_minimo ?? 0) || 0,
  );
  const aplicouMinimo = valorMinimoParam > 0 && valorCalculado < valorMinimoParam;
  const valor = aplicouMinimo ? round(valorMinimoParam, 2) : valorCalculado;

  const partesDetalhe = [
    unidade === "hora"
      ? `${horas.toFixed(2)}h`
      : `${mult.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${unidade}`,
    velHora > 0 && unidade !== "hora" ? `${velHora}/h` : null,
    `Tempo: ${tempoMin.toFixed(0)} min`,
    exigeOperador && custoMaoDeObra > 0 ? `Hora-Homem: R$ ${custoMaoDeObra.toFixed(2)}` : null,
    custoMaquina > 0 ? `Máq.: R$ ${custoMaquina.toFixed(2)}` : null,
    custoMaterial > 0 ? `Mat.: R$ ${custoMaterial.toFixed(2)}` : null,
    aplicouMinimo ? `Mínimo aplicado: R$ ${valorMinimoParam.toFixed(2)}` : null,
  ].filter(Boolean);

  const avisoFallback =
    valor <= 0
      ? `Configuração necessária: informe tempo (minutos), parâmetros ou custo manual para calcular "${ac.nome}".`
      : null;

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
    horasAplicadas: horas,
    custoHoraRkwAplicado: rkwMaqHora,
    quantidadeMaterial: unidade === "hora" ? 0 : round(mult, 2),
    precoMaterialUnitario: insumoUnit,
    materialNome: custoMaterial > 0 ? `Insumo (${ac.nome})` : null,
    materialUnidade: unidade,
    custoDireto: 0,
    tipoF5: custoMaquina === 0 && custoMaterial > 0 ? "MP" : "Prod",
    avisoOperador: avisoFallback,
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
  finishes?: FinishRecord[];
  selectedMachineCode: string | null;
}): PlanoComparadorMaquinaRow[] {
  const candidates = params.machines.filter((m) =>
    isMachineCompatibleWithPlano({
      machine: m,
      substrate: params.substrate,
      cores: params.plano.cores,
      larguraCm: params.plano.larguraCm,
      alturaCm: params.plano.alturaCm,
    }).ok,
  );
  const list =
    candidates.length > 0
      ? candidates
      : [params.substrate.formato_tipo === "chapa" ? NO_PRINT_CHAPA_MACHINE : FALLBACK_MACHINE];

  const allRows: PlanoComparadorMaquinaRow[] = [];
  const subGeom = toSubstrateGeom(params.substrate, params.plano);
  const wMm = Math.max(10, params.plano.larguraCm * 10);
  const hMm = Math.max(10, params.plano.alturaCm * 10);
  const sangriaEfetivaMm = Math.max(0, params.plano.aberturaSangriaMm ?? params.item.sangriaMm ?? 0);
  const calhaMm = sangriaEfetivaMm > 0 ? 2 : 0;
  const subRegras = (params.substrate.regras_calculo_json ?? {}) as Record<string, unknown>;
  const matShort = `${String(subRegras.ge4_cod ?? params.substrate.nome.slice(0, 14))}${params.substrate.gramatura_g ? ` ${params.substrate.gramatura_g}g` : ""}`;

  for (const m of list.slice(0, 12)) {
    const code = m.preset_origem_codigo || m.id;
    const isSel = params.selectedMachineCode === code || params.selectedMachineCode === m.id;
    const tech = evaluatePlanoTechnicalRules(params.substrate, m, params.plano);
    const maqGeom = toMachineGeom(m, params.substrate);
    const cutOptions =
      params.substrate.formato_tipo === "folha"
        ? calcularOpcoesNesting(subGeom, maqGeom, {
            larguraFinalMm: wMm,
            alturaFinalMm: hMm,
            sangriaMm: sangriaEfetivaMm,
            calhaEntrePecasMm: calhaMm,
            travaFibra: params.item.travaFibra,
            permitirMisto: false,
          }).slice(0, 12)
        : [];

    const evalTargets: Array<ResultadoNesting | null> = cutOptions.length > 0 ? cutOptions : [null];
    const maqRows: PlanoComparadorMaquinaRow[] = [];

    for (const opt of evalTargets) {
      const res = evaluateSingleMachineOnPlano({
        plano: params.plano,
        item: params.item,
        substrate: params.substrate,
        machine: m,
        custoUnitarioSub:
          params.plano.custoUnitarioSubstratoOverride ?? params.substrate.custo_unitario,
        custoHoraRkw:
          isSel && params.plano.custoHoraRkwOverride !== null
            ? params.plano.custoHoraRkwOverride
            : m.custo_hora_rkw_efetivo,
        allowManualHoursAndCut: isSel && opt === null,
        finishesCatalog: params.finishes,
        forcedCutOption: opt,
      });
      maqRows.push({
        maquinaCodigo: code,
        machineName: m.nome,
        categoria: m.categoria,
        formatLabel: res.formatoCorteLabel,
        nestingText:
          params.substrate.formato_tipo === "bobina"
            ? `${res.pecasPorFolha} col • ${res.metrosQuadradosTotais.toFixed(2)} m²`
            : `${res.colunas}×${res.linhas}=${res.pecasPorFolha}`,
        tempoMin: res.tempoMinAplicado,
        planCost: res.custoTotalPlano,
        custoHoraRkw: m.custo_hora_rkw_efetivo,
        selected:
          isSel &&
          (opt === null ||
            (params.plano.cutMode === "auto"
              ? false
              : Math.abs(res.corteMaqWCm - params.plano.manualCutWCm) < 0.5 &&
                Math.abs(res.corteMaqHCm - params.plano.manualCutHCm) < 0.5)),
        incompativelMotivo: tech.incompativelMotivo,
        ff: res.pecasPorFolhaMae ?? res.pecasPorFolha * res.formatoCorteN,
        mo: res.montagemTexto ?? String(res.pecasPorFolha),
        fi: res.formatoCorteN,
        corteWCm: res.corteMaqWCm,
        corteHCm: res.corteMaqHCm,
        formatoCorteN: res.formatoCorteN,
        montagem: res.pecasPorFolha,
        materialLabel: matShort,
        melhorDaMaquina: false,
      });
    }

    // Marca a melhor opção desta máquina
    maqRows.sort((a, b) => a.planCost - b.planCost);
    if (maqRows[0]) {
      maqRows[0].melhorDaMaquina = true;
      if (isSel && !maqRows.some((r) => r.selected)) {
        maqRows[0].selected = true;
      }
    }
    allRows.push(...maqRows);
  }

  allRows.sort((a, b) => {
    const aInc = a.incompativelMotivo ? 1 : 0;
    const bInc = b.incompativelMotivo ? 1 : 0;
    if (aInc !== bInc) return aInc - bInc;
    return a.planCost - b.planCost;
  });

  const compatRows = allRows.filter((r) => !r.incompativelMotivo);
  const minCost = compatRows[0]?.planCost ?? 0;
  const fastest = [...compatRows].sort((a, b) => a.tempoMin - b.tempoMin)[0];

  return allRows.map((r, idx) => ({
    ...r,
    difCusto: round(r.planCost - minCost, 2),
    badge: r.incompativelMotivo
      ? undefined
      : idx === 0
        ? ("Menor Custo" as const)
        : fastest && r.maquinaCodigo === fastest.maquinaCodigo && r.melhorDaMaquina
          ? ("Mais Rápida" as const)
          : undefined,
  }));
}

export function calcularItemOrcamento(
  item: OrcamentoItemDraft,
  catalog: CatalogoCalculo,
  pricingConfig: ConfigFinanceiraHierarquia,
  formaPagamento: FormaPagamentoTipo,
  parcelasCredito: number,
  custoHoraHomemPadrao = 0,
): CalculatedItemResult {
  const formaItemEfetiva: FormaPagamentoTipo = item.formaPagamentoItem
    ? mapFormaPagamentoToEngine(item.formaPagamentoItem)
    : formaPagamento;
  const parcelasItemEfetivas =
    item.formaPagamentoItem === "CartaoCredito"
      ? Math.max(1, Math.min(12, item.parcelasCreditoItem ?? parcelasCredito))
      : item.formaPagamentoItem
        ? 1
        : parcelasCredito;
  const itemPricingConfig: ConfigFinanceiraHierarquia = {
    ...pricingConfig,
    margemTipoOrcamentoPct: item.margemTipoPct ?? pricingConfig.margemTipoOrcamentoPct,
    impostosTipoOrcamentoPct: item.impostosTipoPct ?? pricingConfig.impostosTipoOrcamentoPct,
    taxaFinTelaOverridePct:
      item.taxaFinItemPct !== null && item.taxaFinItemPct !== undefined
        ? item.taxaFinItemPct
        : pricingConfig.taxaFinTelaOverridePct,
  };

  // MODO TERCEIRIZAÇÃO: apenas medida (L × A) + valor de custo (sem substrato/máquina e sem exibir "terceirização" ao cliente)
  if (item.ehTerceirizado) {
    const custoTerc = round(Math.max(0, Number(item.custoTerceirizado ?? 0)), 2);
    const precoTerc = calcularPrecoFinal({
      quantidadeItem: Math.max(1, item.quantidade || 1),
      custoMaterial: 0,
      custoMaquinaRkw: 0,
      custoAcabamentos: custoTerc,
      custoInstalacao: 0,
      config: itemPricingConfig,
      formaPagamento: formaItemEfetiva,
      parcelasCredito: parcelasItemEfetivas,
    });
    const p0 = item.planos[0];
    const wCm = Math.max(0, Number(p0?.larguraCm ?? 0));
    const hCm = Math.max(0, Number(p0?.alturaCm ?? 0));
    const qtdProducaoTerc = Math.max(
      1,
      resolveQuantidadeProducao(item.quantidade || 1, item.unidadeComercial),
    );
    const areaTercM2 = round(((wCm * hCm) / 10000) * qtdProducaoTerc, 3);
    const perimTercM = round(((2 * (wCm + hCm)) / 100) * qtdProducaoTerc, 3);
    const tituloLimpo = sanitizeTextoSemTerceirizacao(item.tituloServico, "Serviço Gráfico");
    const f5Imp = round(
      precoTerc.valorVendaFinalComTaxas * (precoTerc.impostosAplicadosPct / 100),
      2,
    );
    const f5Com = round(
      precoTerc.valorVendaFinalComTaxas * (precoTerc.comissaoAplicadaPct / 100),
      2,
    );
    const f5CmVal = round(precoTerc.valorVendaFinalComTaxas - custoTerc - f5Imp - f5Com, 2);
    const f5CmPct =
      precoTerc.valorVendaFinalComTaxas > 0
        ? round((f5CmVal / precoTerc.valorVendaFinalComTaxas) * 100, 1)
        : 0;

    return {
      itemId: item.id,
      tituloServico: tituloLimpo,
      quantidade: Math.max(1, item.quantidade || 1),
      unidadeComercial: item.unidadeComercial,
      prazoDiasUteis: item.prazoDiasUteis,
      ehTerceirizado: true,
      planos: [],
      acabamentos: [],
      acabamentosComPendencia: [],
      custoSubstratoTotal: 0,
      custoImpressaoTotal: 0,
      custoMaquinaRkwTotal: 0,
      custoMetalonTotal: 0,
      custoAcabamentosTotal: custoTerc,
      custoInsumosAvulsosTotal: 0,
      custoInstalacaoTotal: 0,
      custoMatrizesTotal: 0,
      custoTotalItem: custoTerc,
      rkwRows: [
        {
          componente: "Serviço Externo / Produção",
          detalhe: wCm > 0 && hCm > 0 ? `${tituloLimpo} (${wCm}×${hCm} cm)` : tituloLimpo,
          custo: custoTerc,
          pct: "100,0%",
        },
      ],
      f5Linhas:
        custoTerc > 0
          ? [
              {
                ordem: 1,
                planoNumero: 1,
                descricao: tituloLimpo,
                quantidade: Math.max(1, item.quantidade || 1),
                unidade: item.unidadeComercial || "un",
                precoUnitario: round(custoTerc / Math.max(1, item.quantidade || 1), 4),
                custoTotal: custoTerc,
                tipo: "3os",
              },
            ]
          : [],
      f5Resumo: {
        materiaPrima: 0,
        servicos3os: custoTerc,
        producao: 0,
        custoTotal: custoTerc,
        comissoes: f5Com,
        contribuicaoMarginalValor: f5CmVal,
        contribuicaoMarginalPct: f5CmPct,
        cfAtingidoPct: 0,
        cfAtingidoValor: 0,
      },
      areaTotalM2: areaTercM2,
      perimetroTotalM: perimTercM,
      folhasBrutasTotal: 0,
      lombadaMm: 0,
      wireoBitolaSugerida: null,
      valorVendaItemComTaxas: precoTerc.valorVendaFinalComTaxas,
      valorUnitarioFinal: precoTerc.valorUnitarioFinal,
      taxaPagamentoAplicadaItemPct: precoTerc.taxaPagamentoAplicadaPct,
    };
  }

  const overridesSeen: boolean[] = [];
  const subGroups = buildSubstrateProfileGroups(catalog.substrates);

  const planosCalc: CalculatedPlanoResult[] = item.planos.map((plano) => {
    const isUnconfiguredZeroed =
      item.quantidade <= 0 ||
      plano.larguraCm <= 0 ||
      plano.alturaCm <= 0 ||
      (!plano.substratoCodigo && !plano.substratoPerfilKey);

    if (isUnconfiguredZeroed) {
      const zeroSub =
        plano.substratoCodigo
          ? catalog.substrates.find(
              (s) => s.preset_origem_codigo === plano.substratoCodigo || s.id === plano.substratoCodigo,
            ) ?? null
          : plano.substratoPerfilKey
            ? subGroups.find((g) => g.profileKey === plano.substratoPerfilKey)?.candidates[0]?.substrate ?? null
            : null;
      const zeroMaq = plano.maquinaCodigo
        ? catalog.machines.find(
            (m) => m.preset_origem_codigo === plano.maquinaCodigo || m.id === plano.maquinaCodigo
          ) ?? null
        : null;
      return {
        planoId: plano.id,
        planoNome: plano.nome,
        substrate: zeroSub,
        machine: zeroMaq,
        substratoTipo: toImpositionFormatTipo(zeroSub?.formato_tipo),
        custoHoraRkwAuto: 0,
        custoHoraRkwAplicado: 0,
        custoUnitarioSubstratoAuto: 0,
        custoUnitarioSubstratoAplicado: 0,
        pecasPorFolha: 0,
        folhasLiquidasMaquina: 0,
        folhasPerda: 0,
        folhasBrutasMaquina: 0,
        folhasInteirasEstoque: 0,
        folhaMaeWCm: 0,
        folhaMaeHCm: 0,
        corteMaqWCm: 0,
        corteMaqHCm: 0,
        formatoCorteN: 1,
        colunas: 1,
        linhas: 1,
        aparaPct: 0,
        pesoEstimadoKg: 0,
        lombadaMm: 0,
        alertasTecnicos: [],
        densidadeModoId: null,
        densidadeModoLabel: null,
        densidadeCustoUnitario: 0,
        densidadeUnidade: "clq",
        impressoesLiquidas: 0,
        quebraConsolidadaPct: 0,
        horasAcertoMaquina: 0,
        horasImpressaoMaquina: 0,
        cliquesTotal: 0,
        clickPrecoUnitario: 0,
        clickFaixaLabel: null,
        tiroRetiro: false,
        montagemTexto: "",
        pecasPorFolhaMae: 0,
        precoKgSubstrato: 0,
        metrosLinearesBobina: 0,
        metrosQuadradosTotais: 0,
        tempoMinCalculado: 0,
        tempoMinAplicado: 0,
        velocidadeNominalAplicada: 0,
        tempoAcertoMinAplicado: 0,
        perfilVelocidadeLabel: null,
        formatoCorteLabel: "—",
        insumoDetalhe: "Aguardando preenchimento",
        machineVelocidadeLabel: "—",
        custoSubstrato: 0,
        custoImpressaoInsumos: 0,
        custoMaquinaRkw: 0,
        custoHoraHomem: 0,
        custoMetalon: 0,
        barrasMetalon: 0,
        pesoMetalonKg: 0,
        custoTotalPlano: 0,
        substratoAutoEscolhidoLabel: "—",
        substratoOpcoesTestadas: [],
        comparadorMaquinas: [],
        painelInput: {
          itemLabel: item.tituloServico || plano.nome,
          planoNome: plano.nome,
          substratoNome: "",
          substratoTipo: "folha",
          stockWidthCm: 0,
          stockHeightCm: 0,
          cutWidthCm: 0,
          cutHeightCm: 0,
          formatoLabel: "—",
          comercialWidthCm: Math.max(0, plano.larguraCm),
          comercialHeightCm: Math.max(0, plano.alturaCm),
          sangriaMm: item.sangriaMm ?? 0,
          bleedMm: item.sangriaMm ?? 0,
          gripperMm: 0,
          machineMaxWCm: 0,
          machineMaxHCm: 0,
          travaFibra: item.travaFibra,
          tiragem: Math.max(0, resolveQuantidadeProducao(item.quantidade, item.unidadeComercial)),
          paginasOuVias: Math.max(1, plano.paginasOuVias),
          folhasLiquidas: 0,
          folhasBrutas: 0,
          folhasPerda: 0,
          folhasEstoque: 0,
          colunas: 1,
          linhas: 1,
          pecasPorFolha: 0,
          pincaMm: 0,
          contrapincaMm: 0,
          margemLateralMm: 0,
          maquinaNome: "",
          cores: plano.cores,
          isDuplex: false,
          custoTotalPlano: 0,
          custoSubstrato: 0,
          custoImpressao: 0,
          tempoMin: 0,
        },
      };
    }

    const codeMatch = findProfileForSubstrateCode(subGroups, plano.substratoCodigo);
    const targetGroup =
      (plano.substratoPerfilKey
        ? subGroups.find((g) => g.profileKey === plano.substratoPerfilKey)
        : undefined) ?? codeMatch.group;
    const targetSpec =
      plano.substratoEspecificacao ?? codeMatch.candidate?.especificacao ?? null;

    let candidates: SubstrateVariationCandidate[] = [];
    if (plano.substratoFormatoModo !== "especifico" && targetGroup) {
      const isBobinaGroup = targetGroup.candidates.some(
        (c) => c.substrate.formato_tipo === "bobina",
      );
      if (isBobinaGroup) {
        // Para bobinas em modo automático, testa TODAS as larguras reais cadastradas para encontrar o melhor aproveitamento/custo
        candidates = targetGroup.candidates;
      } else {
        const bySpec = targetSpec
          ? targetGroup.candidates.filter((c) => c.especificacao === targetSpec)
          : targetGroup.candidates;
        candidates = bySpec.length > 0 ? bySpec : targetGroup.candidates;
      }
    } else if (codeMatch.candidate) {
      candidates = [codeMatch.candidate];
    }

    const ehPlanoImpressaoTerceiros = isImpressaoTerceiros(plano.maquinaCodigo);
    const explicitMachineRaw = ehPlanoImpressaoTerceiros
      ? IMPRESSAO_TERCEIROS_MACHINE
      : plano.maquinaCodigo
        ? catalog.machines.find(
            (m) => m.preset_origem_codigo === plano.maquinaCodigo || m.id === plano.maquinaCodigo
          )
        : undefined;
    const explicitMachine =
      explicitMachineRaw &&
      explicitMachineRaw.categoria !== "router_cnc" &&
      explicitMachineRaw.categoria !== "laser" &&
      explicitMachineRaw.tipo_alimentacao !== "corte_cnc"
        ? explicitMachineRaw
        : undefined;

    let substrate = findSubstrate(catalog.substrates, plano.substratoCodigo);
    let selectedMachine =
      explicitMachine ??
      (substrate.formato_tipo === "chapa" ? NO_PRINT_CHAPA_MACHINE : FALLBACK_MACHINE);
    let winningLabel = formatDimensionsLabel({
      formatoTipo: substrate.formato_tipo,
      larguraMm: substrate.largura_mm,
      alturaMm: substrate.altura_mm,
    });
    const opcoesTestadas: CalculatedPlanoResult["substratoOpcoesTestadas"] = [];

    if (candidates.length > 0) {
      let bestCost = Number.POSITIVE_INFINITY;
      let bestEmendaRank = 99;
      let bestCand = candidates[0]!;
      let bestMachine =
        explicitMachine ??
        (bestCand.substrate.formato_tipo === "chapa" ? NO_PRINT_CHAPA_MACHINE : FALLBACK_MACHINE);

      for (const cand of candidates) {
        const subCand = cand.substrate;
        const unitCost =
          plano.custoUnitarioSubstratoOverride !== null
            ? plano.custoUnitarioSubstratoOverride
            : subCand.custo_unitario;

        let machineForCand = explicitMachine;
        if (!machineForCand) {
          const compat = catalog.machines.filter(
            (m) =>
              isMachineCompatibleWithSubstrate(m, subCand, plano) &&
              !evaluatePlanoTechnicalRules(subCand, m, plano).incompativelMotivo,
          );
          const fallbackForSub =
            subCand.formato_tipo === "chapa" ? NO_PRINT_CHAPA_MACHINE : FALLBACK_MACHINE;
          const pool = compat.length > 0 ? compat : [fallbackForSub];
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

        // Prioridade absoluta no Auto para bobina/chapa INTEIRA (sem emenda / sem corte de área útil):
        // Rank 0 = 100% inteiro dentro da boca útil; Rank 1 = inteiro ajustado na boca útil; Rank 2 = exige emenda/fatiamento.
        const candEmendaRank = evalCand.bobinaDiagnostico
          ? evalCand.bobinaDiagnostico.precisaEmenda
            ? 2
            : evalCand.bobinaDiagnostico.ajustadoNaBocaUtil
              ? 1
              : 0
          : evalCand.chapaDiagnostico?.fatiada
            ? 2
            : 0;

        const isBetterCandidate =
          candEmendaRank < bestEmendaRank ||
          (candEmendaRank === bestEmendaRank && evalCand.custoTotalPlano < bestCost);

        if (isBetterCandidate) {
          bestEmendaRank = candEmendaRank;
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
      const compatMachines = catalog.machines.filter(
        (m) =>
          isMachineCompatibleWithSubstrate(m, substrate, plano) &&
          !evaluatePlanoTechnicalRules(substrate, m, plano).incompativelMotivo,
      );
      if (!explicitMachine) {
        const fallbackForSub =
          substrate.formato_tipo === "chapa" ? NO_PRINT_CHAPA_MACHINE : FALLBACK_MACHINE;
        const pool = compatMachines.length > 0 ? compatMachines : [fallbackForSub];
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
      finishesCatalog: catalog.finishes,
    });

    const qtdProdPlano =
      item.quantidade <= 0
        ? 0
        : Math.max(1, resolveQuantidadeProducao(item.quantidade, item.unidadeComercial));
    const areaRefUvM2 =
      evaluated.metrosQuadradosTotais > 0
        ? evaluated.metrosQuadradosTotais
        : round(((plano.larguraCm * plano.alturaCm) / 10000) * qtdProdPlano, 3);
    const horasImprBaseUv =
      evaluated.horasImpressaoMaquina !== undefined
        ? evaluated.horasImpressaoMaquina
        : Math.max(0, evaluated.tempoMinCalculado / 60 - evaluated.tempoAcertoMinAplicado / 60);
    const uvExtra = calcularTintaBrancaUvPlano(
      plano,
      qtdProdPlano > 0 ? areaRefUvM2 : 0,
      plano.horasMaquinaOverride === null ? horasImprBaseUv : 0,
      custoHoraRkwAplicado,
    );
    const perimExtra = calcularPerimetroRealPlanoM(plano, qtdProdPlano);
    const blocoCapaExtra = calcularCapaContracapaBloco(plano, qtdProdPlano);

    const custoImpressaoFinal = round(evaluated.custoImpressaoInsumos + uvExtra.custoTintaBranca, 2);
    const custoMaquinaRkwFinal = round(
      evaluated.custoMaquinaRkw + uvExtra.custoRkwExtraPassada,
      2,
    );
    const tempoMinAplicadoFinal = round(
      evaluated.tempoMinAplicado + uvExtra.horasExtrasPassada * 60,
      1,
    );
    const insumoDetalheFinal = uvExtra.resumo
      ? `${evaluated.insumoDetalhe ? `${evaluated.insumoDetalhe} + ` : ""}${uvExtra.resumo}`
      : evaluated.insumoDetalhe;
    const custoTotalPlanoFinal = round(
      evaluated.custoTotalPlano +
        uvExtra.custoTintaBranca +
        uvExtra.custoRkwExtraPassada +
        perimExtra.custoCortePerimetro +
        blocoCapaExtra.custoTotal,
      2,
    );

    const comparadorMaquinas = calcularComparadorMaquinasPlano({
      item,
      plano,
      substrate,
      machines: catalog.machines,
      finishes: catalog.finishes,
      selectedMachineCode: selCode,
    });

    const consumables = resolveConsumableValues(
      selectedMachine,
      plano.cores,
      plano.densidade,
      plano.densidadeModoId
    );
    const painelInput = buildPainelVisualInputFromPlano({
      item,
      plano,
      substrate,
      machine: selectedMachine,
      custoUnitarioSub: custoUnitSubAplicado,
      consumoInsumoBase: consumables.base,
    });

    const selectedTechRules = evaluatePlanoTechnicalRules(substrate, selectedMachine, plano);
    const bulkRegra = Number(
      (substrate.regras_calculo_json as Record<string, unknown> | undefined)?.bulk_cm3_g ?? 0,
    );
    const espCalc = calcularEspessuraFolhaMm({
      gramaturaG: substrate.gramatura_g,
      bulk: bulkRegra > 0 ? bulkRegra : null,
      espessuraMmManual: substrate.espessura_mm > 0 ? substrate.espessura_mm : null,
      nome: substrate.nome,
      categoria: substrate.categoria,
    });
    const lombadaPlanoAuto =
      selectedTechRules.lombadaMm && selectedTechRules.lombadaMm > 0
        ? selectedTechRules.lombadaMm
        : plano.paginasOuVias > 2 && espCalc.espessuraMm > 0
          ? round(Math.ceil(plano.paginasOuVias / 2) * espCalc.espessuraMm, 2)
          : 0;

    return {
      planoId: plano.id,
      planoNome: plano.nome,
      substrate,
      machine: selectedMachine,
      substratoTipo: toImpositionFormatTipo(substrate.formato_tipo),
      custoHoraRkwAuto,
      custoHoraRkwAplicado,
      custoUnitarioSubstratoAuto: custoUnitSubAuto,
      custoUnitarioSubstratoAplicado: custoUnitSubAplicado,
      pecasPorFolha: evaluated.pecasPorFolha,
      folhasLiquidasMaquina: evaluated.folhasLiquidas,
      folhasPerda: evaluated.folhasPerda,
      folhasBrutasMaquina: evaluated.folhasBrutas,
      folhasInteirasEstoque: evaluated.folhasEstoque,
      folhaMaeWCm: evaluated.folhaMaeWCm,
      folhaMaeHCm: evaluated.folhaMaeHCm,
      corteMaqWCm: evaluated.corteMaqWCm,
      corteMaqHCm: evaluated.corteMaqHCm,
      formatoCorteN: evaluated.formatoCorteN,
      colunas: evaluated.colunas,
      linhas: evaluated.linhas,
      aparaPct: evaluated.aparaPct,
      pesoEstimadoKg: evaluated.pesoEstimadoKg,
      lombadaMm: lombadaPlanoAuto,
      espessuraFolhaMm: espCalc.espessuraMm,
      bulkUsado: espCalc.bulkUsado,
      alertasTecnicos: selectedTechRules.alertasTecnicos,
      densidadeModoId: evaluated.densidadeModoId,
      densidadeModoLabel: evaluated.densidadeModoLabel,
      densidadeCustoUnitario: evaluated.densidadeCustoUnitario,
      densidadeUnidade: evaluated.densidadeUnidade,
      impressoesLiquidas: evaluated.impressoesLiquidas,
      quebraConsolidadaPct: evaluated.quebraConsolidadaPct,
      horasAcertoMaquina: evaluated.horasAcertoMaquina,
      horasImpressaoMaquina: evaluated.horasImpressaoMaquina,
      cliquesTotal: evaluated.cliquesTotal,
      clickPrecoUnitario: evaluated.clickPrecoUnitario,
      clickFaixaLabel: evaluated.clickFaixaLabel,
      numeroAcertos: evaluated.numeroAcertos,
      numeroCadernos: evaluated.numeroCadernos,
      chapasOffsetTotal: evaluated.chapasOffsetTotal,
      tiroRetiro: evaluated.tiroRetiro,
      montagemTexto: evaluated.montagemTexto,
      pecasPorFolhaMae: evaluated.pecasPorFolhaMae,
      precoKgSubstrato: evaluated.precoKgSubstrato,
      metrosLinearesBobina: evaluated.metrosLinearesBobina,
      metrosQuadradosTotais: evaluated.metrosQuadradosTotais,
      bobinaRotated90: evaluated.bobinaRotated90,
      bobinaDiagnostico: evaluated.bobinaDiagnostico ?? null,
      chapaDiagnostico: evaluated.chapaDiagnostico ?? null,
      chapaNestingPreview: evaluated.chapaNestingPreview ?? null,
      tempoMinCalculado: evaluated.tempoMinCalculado,
      tempoMinAplicado: tempoMinAplicadoFinal,
      velocidadeNominalAplicada: evaluated.velocidadeNominalAplicada,
      tempoAcertoMinAplicado: evaluated.tempoAcertoMinAplicado,
      perfilVelocidadeLabel: evaluated.perfilVelocidadeLabel,
      formatoCorteLabel: evaluated.formatoCorteLabel,
      insumoDetalhe: insumoDetalheFinal,
      machineVelocidadeLabel: `${evaluated.velocidadeNominalAplicada} ${selectedMachine.unidade_velocidade} • acerto ${evaluated.tempoAcertoMinAplicado} min${evaluated.perfilVelocidadeLabel ? ` (${evaluated.perfilVelocidadeLabel})` : ""}`,
      custoSubstrato: evaluated.custoSubstrato,
      custoImpressaoInsumos: custoImpressaoFinal,
      custoMaquinaRkw: custoMaquinaRkwFinal,
      custoHoraHomem: evaluated.custoHoraHomem,
      custoMetalon: evaluated.custoMetalon,
      custoAcessoriosBanner: evaluated.custoAcessoriosBanner ?? 0,
      custoAcessoriosLona: evaluated.custoAcessoriosLona ?? 0,
      custoAcessoriosFitaDuplaFace: evaluated.custoAcessoriosFitaDuplaFace ?? 0,
      custoAcessoriosAdesivo: evaluated.custoAcessoriosAdesivo ?? 0,
      custoAcessoriosEditorial: evaluated.custoAcessoriosEditorial ?? 0,
      custoTintaBrancaUv: uvExtra.custoTintaBranca,
      custoCortePerimetro: perimExtra.custoCortePerimetro,
      custoCapaContracapaBloco: blocoCapaExtra.custoTotal,
      perimetroRealPlanoM: perimExtra.perimetroTotalM,
      tintaBrancaUvDetalhe: uvExtra.resumo,
      cortePerimetroDetalhe: perimExtra.resumo,
      capaContracapaDetalhe: blocoCapaExtra.resumo,
      barrasMetalon: evaluated.barrasMetalon,
      pesoMetalonKg: evaluated.pesoMetalonKg,
      custoTotalPlano: custoTotalPlanoFinal,
      substratoAutoEscolhidoLabel: winningLabel,
      substratoOpcoesTestadas: opcoesTestadas,
      comparadorMaquinas,
      painelInput,
    };
  });

  const itemZeradoSemQtd = item.quantidade <= 0;
  const qtdProducaoItem = itemZeradoSemQtd
    ? 0
    : Math.max(1, resolveQuantidadeProducao(item.quantidade, item.unidadeComercial));
  const areaTotalM2 = round(
    item.planos.reduce(
      (acc, p) =>
        acc +
        (((p.larguraCm + item.sangriaMm / 5) * (p.alturaCm + item.sangriaMm / 5)) / 10000) *
          qtdProducaoItem *
          Math.max(1, p.paginasOuVias),
      0
    ),
    3
  );
  const perimetroTotalM = round(
    item.planos.reduce(
      (acc, p) => acc + calcularPerimetroRealPlanoM(p, qtdProducaoItem).perimetroTotalM,
      0
    ),
    3
  );
  const folhasBrutasTotal = planosCalc.reduce((acc, p) => acc + p.folhasBrutasMaquina, 0);

  const acabamentosCalc: CalculatedAcabamentoResult[] = item.acabamentos.map((ac) => {
    if (itemZeradoSemQtd) {
      return {
        id: ac.id,
        nome: ac.nome,
        categoria: ac.categoria,
        unidadeCalculo: ac.unidadeCalculo,
        checked: ac.checked,
        custoAutomatico: 0,
        custoAplicado: 0,
        hasManualOverride: ac.custoManualOverride !== null && ac.custoManualOverride !== undefined,
        detalhe: "Aguardando quantidade",
        tempoSetupMinAplicado: 0,
        velocidadeHoraAplicada: 0,
        tempoMin: 0,
        exigeOperador: ac.exigeOperador ?? true,
      };
    }
    const auto = calcularAcabamentoAutomatico(
      ac,
      {
        qty: qtdProducaoItem,
        areaTotalM2,
        perimetroTotalM,
        folhasBrutasTotal,
        custoHoraHomemPadrao,
        planosCalc,
        itemPlanos: item.planos,
      },
      catalog.finishes,
      catalog.machines,
      catalog.substrates,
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
      horasAplicadas: auto.horasAplicadas,
      custoHoraRkwAplicado: auto.custoHoraRkwAplicado,
      quantidadeMaterial: auto.quantidadeMaterial,
      precoMaterialUnitario: auto.precoMaterialUnitario,
      materialNome: auto.materialNome,
      materialUnidade: auto.materialUnidade,
      custoDireto: auto.custoDireto,
      tipoF5: auto.tipoF5,
      avisoOperador: auto.avisoOperador,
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
  const temAcabamentoMetalonAtivo = acabamentosCalc.some(
    (a) =>
      a.checked &&
      (a.nome.toLowerCase().includes("metalon") ||
        (item.acabamentos.find((x) => x.id === a.id)?.acabamentoCodigo ?? "")
          .toUpperCase()
          .includes("METALON")),
  );
  const custoMetalonTotal = temAcabamentoMetalonAtivo
    ? 0
    : round(
        planosCalc.reduce((s, p) => s + p.custoMetalon, 0),
        2,
      );
  const custoAcabamentosTotal = itemZeradoSemQtd
    ? 0
    : round(
        acabamentosCalc.filter((a) => a.checked).reduce((s, a) => s + a.custoAplicado, 0),
        2
      );
  const custoAcessoriosPlanosTotal = itemZeradoSemQtd
    ? 0
    : round(
        planosCalc.reduce(
          (s, p) =>
            s +
            (p.custoAcessoriosBanner ?? 0) +
            (p.custoAcessoriosLona ?? 0) +
            (p.custoAcessoriosFitaDuplaFace ?? 0) +
            (p.custoAcessoriosAdesivo ?? 0) +
            (p.custoAcessoriosEditorial ?? 0) +
            (p.custoCortePerimetro ?? 0) +
            (p.custoCapaContracapaBloco ?? 0),
          0,
        ),
        2,
      );
  const custoInsumosAvulsosTotal = itemZeradoSemQtd
    ? 0
    : round(
        item.insumosAvulsos.reduce((s, i) => s + i.quantidade * i.custoUnitario, 0) +
          custoAcessoriosPlanosTotal,
        2
      );

  let custoInstalacaoTotal = 0;
  if (!itemZeradoSemQtd && item.instalacao.ativo) {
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
    !itemZeradoSemQtd && item.matriz.ativo && !item.matriz.reaproveitar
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
    config: itemPricingConfig,
    formaPagamento: formaItemEfetiva,
    parcelasCredito: parcelasItemEfetivas,
  });

  const lombadaEditorial = calcularLombadaEditorial(
    item.planos.map((pl, pIdx) => ({
      nome: pl.nome,
      paginasOuVias: pl.paginasOuVias,
      ehPaginado: pl.ehPaginado,
      espessuraFolhaMm: planosCalc[pIdx]?.espessuraFolhaMm ?? 0,
    })),
  );
  const acabamentosComPendencia = acabamentosCalc
    .filter((a) => a.checked && !a.hasManualOverride && Boolean(a.avisoOperador))
    .map((a) => a.nome);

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

  // Monta linhas exatas no formato F5-Cálculos do GE4 (Prod, 3os, MP)
  const f5Linhas: F5CalculoLinha[] = [];
  let f5Ord = 1;
  planosCalc.forEach((p, idx) => {
    const plNum = idx + 1;
    // 1. Impressão (Hora-Máquina RKW) -> Prod
    if (p.custoMaquinaRkw > 0 || p.tempoMinAplicado > 0) {
      const h = round(p.tempoMinAplicado / 60, 2);
      const nomeMaq = p.densidadeModoLabel
        ? `${p.machine?.nome ?? "Impressão"} (${p.densidadeModoLabel})`
        : (p.machine?.nome ?? "Impressão");
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: null,
        descricao: `Impressão: ${nomeMaq}`,
        quantidade: h,
        unidade: formatGe4HoursLabel(h),
        precoUnitario: p.custoHoraRkwAplicado,
        custoTotal: round(p.custoMaquinaRkw + (p.custoHoraHomem ?? 0), 2),
        tipo: "Prod",
      });
    }
    // 2. Cliques / Insumos de Impressão -> 3os (cliques) ou MP (tinta)
    if (p.custoImpressaoInsumos > 0) {
      const isClick = (p.cliquesTotal ?? 0) > 0;
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: plNum,
        descricao: isClick
          ? `Click ${p.machine?.nome ?? "Digital"}${p.clickFaixaLabel ? ` (${p.clickFaixaLabel})` : ""}`
          : `Tinta / Insumo (${p.machine?.nome ?? "Impressão"})`,
        quantidade: isClick ? (p.cliquesTotal ?? 0) : round(p.metrosQuadradosTotais, 2),
        unidade: isClick ? "un" : "mt2",
        precoUnitario: isClick
          ? (p.clickPrecoUnitario ?? round(p.custoImpressaoInsumos / Math.max(1, p.cliquesTotal ?? 1), 4))
          : round(p.custoImpressaoInsumos / Math.max(0.01, p.metrosQuadradosTotais), 4),
        custoTotal: p.custoImpressaoInsumos,
        tipo: isClick ? "3os" : "MP",
      });
    }
  });

  // Helper: resolve o número do plano (1-based) quando o acabamento aponta para exatamente 1 plano
  const resolveAcabPlanoNum = (acabId: string): number | null => {
    const raw = item.acabamentos.find((x) => x.id === acabId);
    if (!raw) return null;
    const ids =
      Array.isArray(raw.planoIds) && raw.planoIds.length > 0
        ? raw.planoIds.filter(Boolean)
        : raw.planoId
          ? [raw.planoId]
          : [];
    if (ids.length !== 1) return null;
    const pIdx = planosCalc.findIndex((p) => p.planoId === ids[0]);
    return pIdx >= 0 ? pIdx + 1 : null;
  };

  // 3. Acabamentos — parte Produção (Prod) ou Serviços Terceiros (3os)
  for (const a of acabamentosCalc) {
    if (!a.checked) continue;
    const acabPlNum = resolveAcabPlanoNum(a.id);
    if (a.hasManualOverride) {
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: acabPlNum,
        descricao: a.nome,
        quantidade: 1,
        unidade: "un",
        precoUnitario: a.custoAplicado,
        custoTotal: a.custoAplicado,
        tipo: a.tipoF5 ?? "Prod",
      });
      continue;
    }
    if ((a.custoMaquina ?? 0) > 0 || (a.horasAplicadas ?? 0) > 0) {
      const h = round(a.horasAplicadas ?? (a.tempoMin ?? 0) / 60, 2);
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: acabPlNum,
        descricao: a.nome,
        quantidade: h,
        unidade: formatGe4HoursLabel(h),
        precoUnitario: a.custoHoraRkwAplicado ?? 0,
        custoTotal: round((a.custoMaquina ?? 0) + (a.custoMaoDeObra ?? 0), 2),
        tipo: "Prod",
      });
    }
    if ((a.custoDireto ?? 0) > 0) {
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: acabPlNum,
        descricao: a.nome,
        quantidade: 1,
        unidade: "un",
        precoUnitario: a.custoDireto ?? 0,
        custoTotal: a.custoDireto ?? 0,
        tipo: "3os",
      });
    }
  }

  // 4. Substratos (MP)
  planosCalc.forEach((p, idx) => {
    if (p.custoSubstrato > 0) {
      const isBob = p.substratoTipo === "bobina";
      const qtdSub = isBob ? round(p.metrosQuadradosTotais, 2) : p.folhasInteirasEstoque;
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: idx + 1,
        descricao: p.substrate?.nome ?? p.planoNome,
        quantidade: qtdSub,
        unidade: isBob ? "mt2" : p.substratoTipo === "chapa" ? "chp" : "fl",
        precoUnitario: p.custoUnitarioSubstratoAplicado,
        custoTotal: p.custoSubstrato,
        tipo: "MP",
      });
    }
  });

  // 5. Materiais auxiliares dos acabamentos (MP — ex.: Bopp Fosco 13,11 mt2 × 0,60 = 7,87)
  for (const a of acabamentosCalc) {
    if (!a.checked || a.hasManualOverride) continue;
    if ((a.custoMaterial ?? 0) > 0 && (a.quantidadeMaterial ?? 0) > 0) {
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: resolveAcabPlanoNum(a.id),
        descricao: a.materialNome ?? `Insumo (${a.nome})`,
        quantidade: round(a.quantidadeMaterial ?? 0, 2),
        unidade: a.materialUnidade ?? "mt2",
        precoUnitario: a.precoMaterialUnitario ?? 0,
        custoTotal: a.custoMaterial ?? 0,
        tipo: "MP",
      });
    }
  }

  // 6. Outros materiais avulsos (F8-O.Mat)
  for (const ins of item.insumosAvulsos) {
    const val = round(ins.quantidade * ins.custoUnitario, 2);
    if (val > 0) {
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: null,
        descricao: ins.nome,
        quantidade: ins.quantidade,
        unidade: ins.unidade || "un",
        precoUnitario: ins.custoUnitario,
        custoTotal: val,
        tipo: "MP",
      });
    }
  }

  // 6b. Acessórios de plano explicitamente ativados (Banner / Lona / Fita / Adesivo / Editorial)
  if (custoAcessoriosPlanosTotal > 0) {
    f5Linhas.push({
      ordem: f5Ord++,
      planoNumero: null,
      descricao: "Acessórios do Plano (Banner / Lona / Adesivo)",
      quantidade: Math.max(1, qtdProducaoItem),
      unidade: "un",
      precoUnitario: round(custoAcessoriosPlanosTotal / Math.max(1, qtdProducaoItem), 4),
      custoTotal: custoAcessoriosPlanosTotal,
      tipo: "MP",
    });
  }

  // 7. Estrutura metálica / Metalon (MP)
  planosCalc.forEach((p, idx) => {
    if (p.custoMetalon > 0) {
      const barras = Math.max(1, p.barrasMetalon || 1);
      f5Linhas.push({
        ordem: f5Ord++,
        planoNumero: idx + 1,
        descricao: `Estrutura Metalon (${p.planoNome})`,
        quantidade: barras,
        unidade: "br",
        precoUnitario: round(p.custoMetalon / barras, 2),
        custoTotal: p.custoMetalon,
        tipo: "MP",
      });
    }
  });

  // 8. Matrizes / Facas (3os)
  if (custoMatrizesTotal > 0) {
    f5Linhas.push({
      ordem: f5Ord++,
      planoNumero: null,
      descricao: item.matriz.descricao || "Faca Especial / Matriz CNC",
      quantidade: 1,
      unidade: "un",
      precoUnitario: custoMatrizesTotal,
      custoTotal: custoMatrizesTotal,
      tipo: "3os",
    });
  }

  // 9. Instalação em Campo (3os)
  if (custoInstalacaoTotal > 0) {
    f5Linhas.push({
      ordem: f5Ord++,
      planoNumero: null,
      descricao: item.instalacao.equipeDescricao || "Instalação em Campo",
      quantidade: Math.max(1, item.instalacao.horasCampo || 1),
      unidade: "h",
      precoUnitario: round(custoInstalacaoTotal / Math.max(1, item.instalacao.horasCampo || 1), 2),
      custoTotal: custoInstalacaoTotal,
      tipo: "3os",
    });
  }

  const f5MateriaPrima = round(
    f5Linhas.filter((l) => l.tipo === "MP").reduce((s, l) => s + l.custoTotal, 0),
    2
  );
  const f5Servicos3os = round(
    f5Linhas.filter((l) => l.tipo === "3os").reduce((s, l) => s + l.custoTotal, 0),
    2
  );
  const f5Producao = round(
    f5Linhas.filter((l) => l.tipo === "Prod").reduce((s, l) => s + l.custoTotal, 0),
    2
  );
  const f5ImpostosVal = round(
    precoItem.valorVendaFinalComTaxas * (precoItem.impostosAplicadosPct / 100),
    2
  );
  const f5ComissoesVal = round(
    precoItem.valorVendaFinalComTaxas * (precoItem.comissaoAplicadaPct / 100),
    2
  );
  const f5ContribMargVal = round(
    precoItem.valorVendaFinalComTaxas - f5MateriaPrima - f5Servicos3os - f5ImpostosVal - f5ComissoesVal,
    2
  );
  const f5ContribMargPct =
    precoItem.valorVendaFinalComTaxas > 0
      ? round((f5ContribMargVal / precoItem.valorVendaFinalComTaxas) * 100, 1)
      : 0;
  const f5Resumo: F5CalculoResumo = {
    materiaPrima: f5MateriaPrima,
    servicos3os: f5Servicos3os,
    producao: f5Producao,
    custoTotal: custoTotalItem,
    comissoes: f5ComissoesVal,
    contribuicaoMarginalValor: f5ContribMargVal,
    contribuicaoMarginalPct: f5ContribMargPct,
    cfAtingidoPct: 0,
    cfAtingidoValor: 0,
  };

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
    f5Linhas,
    f5Resumo,
    areaTotalM2,
    perimetroTotalM,
    folhasBrutasTotal,
    lombadaMm: lombadaEditorial.lombadaMm,
    wireoBitolaSugerida: lombadaEditorial.wireoBitolaSugerida,
    acabamentosComPendencia,
    valorVendaItemComTaxas: precoItem.valorVendaFinalComTaxas,
    valorUnitarioFinal: precoItem.valorUnitarioFinal,
    taxaPagamentoAplicadaItemPct: precoItem.taxaPagamentoAplicadaPct,
  };
}

function resolveHierarquiaFinanceira(
  orcamento: {
    margemOverridePct: number | null;
    impostosOverridePct: number | null;
    comissaoOverridePct?: number | null;
    taxaFinOverridePct?: number | null;
    tjPct?: number | null;
    cvPct?: number | null;
    caPct?: number | null;
    cePct?: number | null;
    ciPct?: number | null;
    ovPct?: number | null;
    issPct?: number | null;
    icmPct?: number | null;
    ipiPct?: number | null;
    isvPct?: number | null;
  },
  configFin: ConfigFinanceiraCompleta,
): ConfigFinanceiraHierarquia {
  // Soma impostos detalhados (ISS + ICM + IPI + ISV) se informados; senão usa impostosOverridePct
  const hasImpostoDetalhado =
    (orcamento.issPct ?? 0) > 0 ||
    (orcamento.icmPct ?? 0) > 0 ||
    (orcamento.ipiPct ?? 0) > 0 ||
    (orcamento.isvPct ?? 0) > 0;
  const impostosTelaEfetivo = hasImpostoDetalhado
    ? round(
        (orcamento.issPct ?? 0) +
          (orcamento.icmPct ?? 0) +
          (orcamento.ipiPct ?? 0) +
          (orcamento.isvPct ?? 0),
        2
      )
    : orcamento.impostosOverridePct;

  // Soma comissões detalhadas (CV + CA + CE + CI + OV) se informadas; senão usa comissaoOverridePct
  const hasComissaoDetalhada =
    (orcamento.cvPct ?? 0) > 0 ||
    (orcamento.caPct ?? 0) > 0 ||
    (orcamento.cePct ?? 0) > 0 ||
    (orcamento.ciPct ?? 0) > 0 ||
    (orcamento.ovPct ?? 0) > 0;
  const comissaoTelaEfetiva = hasComissaoDetalhada
    ? round(
        (orcamento.cvPct ?? 0) +
          (orcamento.caPct ?? 0) +
          (orcamento.cePct ?? 0) +
          (orcamento.ciPct ?? 0) +
          (orcamento.ovPct ?? 0),
        2
      )
    : (orcamento.comissaoOverridePct ?? null);

  return {
    margemGlobalPct: configFin.margem_lucro_padrao_pct,
    margemMinimaAlertaPct: configFin.margem_minima_alerta_pct,
    impostosGlobalPct: configFin.impostos_padrao_pct,
    comissaoGlobalPct: configFin.comissao_padrao_pct ?? 0,
    taxaPixPct: configFin.taxa_pix_pct,
    taxaDinheiroPct: configFin.taxa_dinheiro_pct,
    taxaDebitoPct: configFin.taxa_debito_pct,
    taxasCreditoParcelasPct: configFin.taxas_credito_parcelas_json,
    margemTelaOverridePct: orcamento.margemOverridePct,
    impostosTelaOverridePct: impostosTelaEfetivo,
    comissaoTelaOverridePct: comissaoTelaEfetiva,
    taxaFinTelaOverridePct: orcamento.taxaFinOverridePct ?? orcamento.tjPct ?? null,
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
    entradaValorOverride?: number | null;
    comissaoOverridePct?: number | null;
    taxaFinOverridePct?: number | null;
    tjPct?: number | null;
    cvPct?: number | null;
    caPct?: number | null;
    cePct?: number | null;
    ciPct?: number | null;
    ovPct?: number | null;
    issPct?: number | null;
    icmPct?: number | null;
    ipiPct?: number | null;
    isvPct?: number | null;
    freteValor?: number | null;
    descontoTipo?: DescontoTipoOrcamento | null;
    descontoValor?: number | null;
    acrescimoValor?: number | null;
    arredondarPrecoGe4?: boolean;
  },
  catalog: CatalogoCalculo,
  configFin: ConfigFinanceiraCompleta
): CalculatedOrcamentoResult {
  const hierarquiaBase = resolveHierarquiaFinanceira(orcamento, configFin);

  const formaEng = mapFormaPagamentoToEngine(orcamento.formaPagamento);

  const horaHomemPadrao = configFin.custo_hora_homem_padrao ?? 0;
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

  // Quais itens entram na proposta/total do orçamento (padrão: todos marcados; fallback seguro para todos se nenhum estiver marcado)
  const anyItemIncludedFlag = orcamento.itens.some((it) => it.incluirNaProposta !== false);
  const itemIncludedFlags = orcamento.itens.map((it) =>
    !anyItemIncludedFlag || it.incluirNaProposta !== false,
  );
  const includedCalcIndices = itensCalc
    .map((_, idx) => idx)
    .filter((idx) => itemIncludedFlags[idx]);

  const custoMaterialTotal = round(
    includedCalcIndices.reduce((s, idx) => {
      const it = itensCalc[idx]!;
      return (
        s +
        it.custoSubstratoTotal +
        it.custoImpressaoTotal +
        it.custoMetalonTotal +
        it.custoInsumosAvulsosTotal
      );
    }, 0),
    2,
  );
  const custoMaquinaRkwTotal = round(
    includedCalcIndices.reduce((s, idx) => s + itensCalc[idx]!.custoMaquinaRkwTotal, 0),
    2,
  );
  const custoAcabamentosTotal = round(
    includedCalcIndices.reduce(
      (s, idx) => s + itensCalc[idx]!.custoAcabamentosTotal + itensCalc[idx]!.custoMatrizesTotal,
      0,
    ),
    2,
  );
  const custoInstalacaoTotal = round(
    includedCalcIndices.reduce((s, idx) => s + itensCalc[idx]!.custoInstalacaoTotal, 0),
    2,
  );
  const custoMatrizesInsumosTotal = round(
    includedCalcIndices.reduce(
      (s, idx) => s + itensCalc[idx]!.custoMatrizesTotal + itensCalc[idx]!.custoInsumosAvulsosTotal,
      0,
    ),
    2,
  );
  const custoTotal = round(
    custoMaterialTotal + custoMaquinaRkwTotal + custoAcabamentosTotal + custoInstalacaoTotal,
    2,
  );

  const firstIncludedItem =
    orcamento.itens[includedCalcIndices[0] ?? 0] ?? orcamento.itens[0];
  const margemEfetivaHierarchy: ConfigFinanceiraHierarquia = {
    ...hierarquiaBase,
    margemTipoOrcamentoPct: firstIncludedItem?.margemTipoPct ?? null,
    impostosTipoOrcamentoPct: firstIncludedItem?.impostosTipoPct ?? null,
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

  // Preço independente por item (com arredondamento GE4 e override manual individual)
  const itemAutoPrices = itensCalc.map((it) =>
    orcamento.arredondarPrecoGe4 ? Math.round(it.valorVendaItemComTaxas) : round(it.valorVendaItemComTaxas, 2),
  );
  const itemManualFlags = orcamento.itens.map(
    (it) => it.valorManualOverride !== null && it.valorManualOverride !== undefined,
  );
  const itemTargetPrices = itensCalc.map((_, idx) =>
    itemManualFlags[idx]
      ? round(orcamento.itens[idx]!.valorManualOverride!, 2)
      : itemAutoPrices[idx]!,
  );
  const anyIncludedItemManual = includedCalcIndices.some((idx) => itemManualFlags[idx]);

  const freteExtra = Math.max(0, Number(orcamento.freteValor ?? 0) || 0);
  const hasLegacyQuoteOverride =
    orcamento.totalManualOverride !== null &&
    orcamento.totalManualOverride !== undefined &&
    !anyIncludedItemManual;
  const hasTotalManualOverride = hasLegacyQuoteOverride || anyIncludedItemManual;

  const isSingleIncludedWithoutItemOverride =
    includedCalcIndices.length === 1 && !anyIncludedItemManual;

  const sumIncludedAuto = round(
    includedCalcIndices.reduce((s, idx) => s + itemAutoPrices[idx]!, 0),
    2,
  );
  const sumIncludedTarget = round(
    includedCalcIndices.reduce((s, idx) => s + itemTargetPrices[idx]!, 0),
    2,
  );

  const singleItemBasePrice = orcamento.arredondarPrecoGe4
    ? Math.round(consolidado.valorVendaFinalComTaxas)
    : round(consolidado.valorVendaFinalComTaxas, 2);

  const subtotalItensAuto = isSingleIncludedWithoutItemOverride
    ? singleItemBasePrice
    : sumIncludedAuto;
  const subtotalItensTarget = isSingleIncludedWithoutItemOverride
    ? singleItemBasePrice
    : sumIncludedTarget;

  const fechamentoAuto = calcularFechamentoFinanceiro({
    subtotalItens: subtotalItensAuto,
    descontoTipo: orcamento.descontoTipo,
    descontoValor: orcamento.descontoValor,
    acrescimoValor: orcamento.acrescimoValor,
    freteValor: freteExtra,
  });
  const fechamentoFinal = calcularFechamentoFinanceiro({
    subtotalItens: subtotalItensTarget,
    descontoTipo: orcamento.descontoTipo,
    descontoValor: orcamento.descontoValor,
    acrescimoValor: orcamento.acrescimoValor,
    freteValor: freteExtra,
  });

  const valorCalculadoComTaxas = fechamentoAuto.totalFinal;
  const valorFinalComTaxas = hasLegacyQuoteOverride
    ? round(orcamento.totalManualOverride!, 2)
    : fechamentoFinal.totalFinal;

  // Frete embutido na nota: impostos/comissões/taxas incidem sobre o total da nota (valorFinalComTaxas),
  // e o repasse do frete (freteAplicado) entra como custo de entrega na apuração do lucro real.
  const deducoes =
    valorFinalComTaxas *
    ((consolidado.impostosAplicadosPct +
      consolidado.comissaoAplicadaPct +
      consolidado.taxaPagamentoAplicadaPct) /
      100);
  const lucroLiquidoReal = round(
    valorFinalComTaxas - custoTotal - fechamentoFinal.freteAplicado - deducoes,
    2,
  );
  const margemRealSobreVendaPct =
    valorFinalComTaxas > 0 ? round((lucroLiquidoReal / valorFinalComTaxas) * 100, 2) : 0;

  const semaforoMargem: SemaforoMargem = avaliarSemaforoMargem(margemRealSobreVendaPct);

  const numParcelas =
    orcamento.formaPagamento === "CartaoCredito"
      ? Math.max(1, Math.min(12, orcamento.parcelasCredito))
      : 1;
  const valorParcela = round(valorFinalComTaxas / numParcelas, 2);

  const cond = orcamento.condicaoPagamento ?? "a_vista";
  const hasFixedEntrada =
    cond === "entrada_personalizada" &&
    orcamento.entradaValorOverride !== null &&
    orcamento.entradaValorOverride !== undefined &&
    Number.isFinite(orcamento.entradaValorOverride) &&
    orcamento.entradaValorOverride >= 0;
  const pctEntrada =
    cond === "sinal_50_50"
      ? 50
      : cond === "entrada_personalizada"
        ? Math.max(0, Math.min(100, orcamento.entradaPct ?? 0))
        : 0;
  const valorEntrada = hasFixedEntrada
    ? round(Math.min(valorFinalComTaxas, Math.max(0, orcamento.entradaValorOverride!)), 2)
    : pctEntrada > 0
      ? round(valorFinalComTaxas * (pctEntrada / 100), 2)
      : 0;
  const exigeEntrada = valorEntrada > 0;
  const valorSaldo = round(Math.max(0, valorFinalComTaxas - valorEntrada), 2);

  const sumIncludedRaw = includedCalcIndices.reduce(
    (s, idx) => s + itensCalc[idx]!.valorVendaItemComTaxas,
    0,
  );
  const legacyScaleFactor =
    hasLegacyQuoteOverride && sumIncludedRaw > 0 ? valorFinalComTaxas / sumIncludedRaw : 1;

  const itensAjustados: CalculatedItemResult[] = itensCalc.map((it, idx) => {
    const rawItem = orcamento.itens[idx];
    const isIncluded = itemIncludedFlags[idx] ?? true;
    const isManual = itemManualFlags[idx] ?? false;
    const val = hasLegacyQuoteOverride && isIncluded
      ? sumIncludedRaw > 0
        ? round(it.valorVendaItemComTaxas * legacyScaleFactor, 2)
        : round(valorFinalComTaxas / Math.max(1, includedCalcIndices.length), 2)
      : isSingleIncludedWithoutItemOverride && isIncluded
        ? singleItemBasePrice
        : itemTargetPrices[idx]!;
    const f5Imp = round(val * (consolidado.impostosAplicadosPct / 100), 2);
    const f5Com = round(val * (consolidado.comissaoAplicadaPct / 100), 2);
    const f5CmVal = it.f5Resumo
      ? round(val - it.f5Resumo.materiaPrima - it.f5Resumo.servicos3os - f5Imp - f5Com, 2)
      : 0;
    const f5CmPct = val > 0 ? round((f5CmVal / val) * 100, 1) : 0;

    // Condição de pagamento individual do item (com fallback para a do orçamento)
    const formaItem = rawItem?.formaPagamentoItem ?? orcamento.formaPagamento;
    const condItem = rawItem?.condicaoPagamentoItem ?? cond;
    const hasFixedEntItem =
      condItem === "entrada_personalizada" &&
      rawItem?.entradaValorItemOverride !== null &&
      rawItem?.entradaValorItemOverride !== undefined &&
      Number.isFinite(rawItem.entradaValorItemOverride) &&
      rawItem.entradaValorItemOverride >= 0;
    const pctEntItem =
      condItem === "sinal_50_50"
        ? 50
        : condItem === "entrada_personalizada"
          ? Math.max(0, Math.min(100, rawItem?.entradaPctItem ?? orcamento.entradaPct ?? 0))
          : 0;
    const parcItem =
      formaItem === "CartaoCredito"
        ? Math.max(1, Math.min(12, rawItem?.parcelasCreditoItem ?? orcamento.parcelasCredito))
        : 1;
    const valorEntradaItem = hasFixedEntItem
      ? round(Math.min(val, Math.max(0, rawItem!.entradaValorItemOverride!)), 2)
      : pctEntItem > 0
        ? round(val * (pctEntItem / 100), 2)
        : 0;
    const valorSaldoItem = round(Math.max(0, val - valorEntradaItem), 2);
    const valorParcelaItem = round(val / parcItem, 2);

    return {
      ...it,
      valorVendaItemComTaxas: val,
      valorUnitarioFinal: round(val / Math.max(1, it.quantidade), 4),
      hasManualOverride: isManual,
      incluirNaProposta: isIncluded,
      formaPagamentoItem: formaItem,
      condicaoPagamentoItem: condItem,
      condicaoPagamentoTextoItem: rawItem?.condicaoPagamentoTextoItem,
      entradaPctItem: pctEntItem,
      valorEntradaItem,
      valorSaldoItem,
      valorParcelaItem,
      f5Resumo: it.f5Resumo
        ? {
            ...it.f5Resumo,
            comissoes: f5Com,
            contribuicaoMarginalValor: f5CmVal,
            contribuicaoMarginalPct: f5CmPct,
          }
        : undefined,
    };
  });

  const overridesDetectados: OverrideAuditEntry[] = [];
  orcamento.itens.forEach((item, iIdx) => {
    const calcItem = itensAjustados[iIdx];
    if (itemManualFlags[iIdx]) {
      overridesDetectados.push({
        escopo: `Item ${iIdx + 1}`,
        campo: "valorManualOverride",
        valorAutomatico: (itemAutoPrices[iIdx] ?? 0).toFixed(2),
        valorManual: (itemTargetPrices[iIdx] ?? 0).toFixed(2),
      });
    }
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
  if (hasLegacyQuoteOverride) {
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
    comissaoAplicadaPct: consolidado.comissaoAplicadaPct,
    margemConfiguradaPct: consolidado.margemAplicadaPct,
    taxaPagamentoPct: consolidado.taxaPagamentoAplicadaPct,
    subtotalItensComTaxas: fechamentoFinal.subtotalItens,
    descontoTipo: fechamentoFinal.descontoTipo,
    descontoValorInput: fechamentoFinal.descontoValorInput,
    descontoValorAplicado: fechamentoFinal.descontoValorAplicado,
    acrescimoValorAplicado: fechamentoFinal.acrescimoValorAplicado,
    freteAplicado: fechamentoFinal.freteAplicado,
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

  const hierarquia = resolveHierarquiaFinanceira(orcamento, configFin);
  const formaEng = mapFormaPagamentoToEngine(orcamento.formaPagamento);
  const arredondar = orcamento.arredondarPrecoGe4 ?? true;
  const impostosEfetivoPct =
    hierarquia.impostosTelaOverridePct ??
    targetItem.impostosTipoPct ??
    hierarquia.impostosGlobalPct;
  const comissaoEfetivaPct =
    hierarquia.comissaoTelaOverridePct ?? hierarquia.comissaoGlobalPct ?? 0;

  return uniqueQty.map((qtd) => {
    const simulatedItem: OrcamentoItemDraft = {
      ...targetItem,
      quantidade: qtd,
      valorManualOverride: null,
    };
    const calcItem = calcularItemOrcamento(
      simulatedItem,
      catalog,
      hierarquia,
      formaEng,
      orcamento.parcelasCredito,
      configFin.custo_hora_homem_padrao ?? 0,
    );
    const itemBase = arredondar
      ? Math.round(calcItem.valorVendaItemComTaxas)
      : round(calcItem.valorVendaItemComTaxas, 2);
    const fech = calcularFechamentoFinanceiro({
      subtotalItens: itemBase,
      descontoTipo: orcamento.descontoTipo,
      descontoValor: orcamento.descontoValor,
      acrescimoValor: orcamento.acrescimoValor,
      freteValor: orcamento.freteValor,
    });
    const taxaFinEfetivaPct =
      calcItem.taxaPagamentoAplicadaItemPct ??
      hierarquia.taxaFinTelaOverridePct ??
      0;
    const deducoes =
      fech.totalFinal *
      ((impostosEfetivoPct + comissaoEfetivaPct + taxaFinEfetivaPct) / 100);
    const lucroReal = round(
      fech.totalFinal - calcItem.custoTotalItem - fech.freteAplicado - deducoes,
      2,
    );
    const margemRealPct =
      fech.totalFinal > 0 ? round((lucroReal / fech.totalFinal) * 100, 2) : 0;

    return {
      quantidade: qtd,
      folhasOuChapasEstoque: calcItem.planos.reduce(
        (s, p) => s + (p.folhasInteirasEstoque || Math.ceil(p.metrosQuadradosTotais)),
        0
      ),
      custoTotal: calcItem.custoTotalItem,
      valorVendaTotal: fech.totalFinal,
      valorUnitario: round(fech.totalFinal / Math.max(1, qtd), 4),
      margemRealPct,
      isCurrent: qtd === targetItem.quantidade,
    };
  });
}
