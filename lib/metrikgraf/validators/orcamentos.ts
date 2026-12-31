import { z } from "zod";
import { onlyDigits, formatCpfCnpj, formatTelefoneBR } from "./comercial";

export const OrcamentoStatusEnum = z.enum([
  "rascunho",
  "enviado",
  "aprovado",
  "recusado",
  "convertido_os",
]);
export type OrcamentoStatus = z.infer<typeof OrcamentoStatusEnum>;

export const FormaPagamentoOrcamentoEnum = z.enum([
  "Dinheiro",
  "Pix",
  "CartaoDebito",
  "CartaoCredito",
  "BoletoPJ",
  "Transferencia",
  "NaRetirada",
]);
export type FormaPagamentoOrcamento = z.infer<typeof FormaPagamentoOrcamentoEnum>;

export const CondicaoPagamentoEnum = z.enum([
  "a_vista",
  "sinal_50_50",
  "faturado",
  "entrada_personalizada",
  "parcelado",
]);
export type CondicaoPagamentoTipo = z.infer<typeof CondicaoPagamentoEnum>;

export const DensidadeCorSchema = z.enum(["Traco", "Media", "Pesada", "Chapado"]);

export const ChapaAcmConfigSchema = z.object({
  tipoServico: z.enum(["chapa_plana", "bandeja_acm", "totem_3d"]).default("chapa_plana"),
  fatiamentoModo: z.enum(["automatico", "manual"]).default("automatico"),
  colunasManuais: z.number().int().min(1).max(30).default(1),
  linhasManuais: z.number().int().min(1).max(30).default(1),
  dobraUniforme: z.boolean().default(true),
  dobraSuperiorCm: z.number().finite().min(0).max(50).default(0),
  dobraInferiorCm: z.number().finite().min(0).max(50).default(0),
  dobraEsquerdaCm: z.number().finite().min(0).max(50).default(0),
  dobraDireitaCm: z.number().finite().min(0).max(50).default(0),
  retornoDobraCm: z.number().finite().min(0).max(30).default(0),
  juntaDilatacaoCm: z.number().finite().min(0).max(20).default(0),
  profundidadeTotemCm: z.number().finite().min(1).max(200).default(25),
  facesTotem: z.union([z.literal(1), z.literal(2)]).default(2),
  diametroFresaMm: z.number().finite().min(1).max(25).default(6),
  distanciaEntrePecasMm: z.number().finite().min(0).max(100).default(10),
  margemBordaChapaMm: z.number().finite().min(0).max(100).default(15),
  espessuraAcmMm: z.number().finite().min(1).max(20).optional(),
  folgaEncaixeMm: z.number().finite().min(0).max(30).optional(),
});
export type ChapaAcmConfig = z.infer<typeof ChapaAcmConfigSchema>;

export const BannerConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoBolsa: z.enum(["cima_baixo", "laterais", "lado_maior", "lado_menor", "sem_bolsa"]).default("cima_baixo"),
  sobraBolsaCm: z.number().finite().min(0).max(30).default(10),
  incluirBastao: z.boolean().default(true),
  tipoBastao: z.enum(["madeira", "aluminio"]).default("madeira"),
  custoBastaoMetro: z.number().finite().min(0).default(1.20),
  incluirCordao: z.boolean().default(true),
  custoCordaoMetro: z.number().finite().min(0).default(0.40),
  incluirPonteiras: z.boolean().default(true),
  custoPonteiraPar: z.number().finite().min(0).default(0.80),
});
export type BannerConfig = z.infer<typeof BannerConfigSchema>;

export const LonaIlhosConfigSchema = z.object({
  enabled: z.boolean().default(false),
  reforcoBainha: z.boolean().default(true),
  sobraBainhaCm: z.number().finite().min(0).max(20).default(4),
  incluirCordaoReforco: z.boolean().default(true),
  custoCordaoMetro: z.number().finite().min(0).default(0.40),
  modoIlhos: z.enum(["espacamento", "cantos", "manual"]).default("espacamento"),
  espacamentoCm: z.number().finite().min(10).max(200).default(30),
  quantidadeManual: z.number().int().min(0).default(4),
  custoIlhosUnitario: z.number().finite().min(0).default(0.08),
  incluirAbracadeiras: z.boolean().default(false),
  custoAbracadeiraUnitario: z.number().finite().min(0).default(0.15),
});
export type LonaIlhosConfig = z.infer<typeof LonaIlhosConfigSchema>;

export const FitaDuplaFaceConfigSchema = z.object({
  enabled: z.boolean().default(false),
  modo: z.enum(["perimetro", "tiras_verticais", "topo_base", "manual"]).default("perimetro"),
  espacamentoTirasCm: z.number().finite().min(10).max(200).default(30),
  metragemManual: z.number().finite().min(0).default(0),
  custoMetroLinear: z.number().finite().min(0).default(1.80),
});
export type FitaDuplaFaceConfig = z.infer<typeof FitaDuplaFaceConfigSchema>;

export const AdesivoConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoCorte: z.enum(["sem_corte", "meio_corte_digital", "recorte_eletronico"]).default("meio_corte_digital"),
  laminacao: z.enum(["sem_laminacao", "bopp_brilho", "bopp_fosco", "cristal_liquido"]).default("sem_laminacao"),
  custoLaminacaoM2: z.number().finite().min(0).default(8.50),
  depilacaoManual: z.boolean().default(false),
  custoDepilacaoM2: z.number().finite().min(0).default(6.00),
  mascaraTransferencia: z.boolean().default(false),
  custoMascaraM2: z.number().finite().min(0).default(9.00),
  instalacaoLocal: z.boolean().default(false),
  custoInstalacaoM2: z.number().finite().min(0).default(25.00),
});
export type AdesivoConfig = z.infer<typeof AdesivoConfigSchema>;

export const EditorialConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoPublicacao: z.enum(["livro", "revista", "apostila_wireo", "folder"]).default("livro"),
  paginasMiolo: z.number().int().min(2).max(2000).default(80),
  papelMioloNome: z.string().trim().max(120).default("Papel Sulfite/Offset 75g"),
  espessuraFolhaMm: z.number().finite().min(0.01).max(2).default(0.095),
  orelhasQtd: z.enum(["0", "1", "2"]).default("2"),
  larguraOrelhaCm: z.number().finite().min(0).max(25).default(7),
  tipoEncadernacao: z.enum(["lombada_quadrada", "grampo_cavalo", "wire_o", "dobra_simples"]).default("lombada_quadrada"),
  laminacaoCapa: z.enum(["sem_laminacao", "bopp_fosco", "bopp_brilho"]).default("bopp_fosco"),
  vernizUvLocalizado: z.boolean().default(false),
  refileTrilateral: z.boolean().default(true),
  numDobras: z.number().int().min(0).max(6).default(1),
  exigeVinco: z.boolean().default(false),
});
export type EditorialConfig = z.infer<typeof EditorialConfigSchema>;

export const EstruturaMetalonConfigSchema = z.object({
  enabled: z.boolean().default(false),
  perfilLarguraMm: z.number().finite().min(10).max(200).default(20),
  perfilAlturaMm: z.number().finite().min(10).max(200).default(20),
  profundidadeCm: z.number().finite().min(0).max(300).default(0),
  espacamentoVerticalMaxCm: z.number().finite().min(10).max(300).default(100),
  montantesOverride: z.number().int().min(0).max(100).nullable().optional().default(null),
  custoPorBarra: z.number().finite().min(0).default(54),
  pesoPorMetroKg: z.number().finite().min(0).default(1.03),
  recuoPerimetralCm: z.number().finite().min(0).max(100).optional().default(0),
});
export type EstruturaMetalonConfig = z.infer<typeof EstruturaMetalonConfigSchema>;

export const SobraAcabamentoConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoSobra: z.enum(["bolsa", "bainha"]).optional(),
  modo: z
    .enum([
      "cima_baixo",
      "laterais",
      "menor_2",
      "maior_2",
      "todos_4",
      "um_lado",
      "personalizado",
    ])
    .default("cima_baixo"),
  valorCm: z.number().finite().min(0).max(200).default(12),
  ladoUnico: z.enum(["cima", "baixo", "esquerda", "direita"]).optional().default("cima"),
  cimaCm: z.number().finite().min(0).max(200).default(0),
  baixoCm: z.number().finite().min(0).max(200).default(0),
  esquerdaCm: z.number().finite().min(0).max(200).default(0),
  direitaCm: z.number().finite().min(0).max(200).default(0),
});
export type SobraAcabamentoConfig = z.infer<typeof SobraAcabamentoConfigSchema>;

export const CorteChapaModoEnum = z.enum(["padrao_serra", "router_cnc", "laser"]);
export type CorteChapaModo = z.infer<typeof CorteChapaModoEnum>;

export const CorteChapaConfigSchema = z.object({
  modoCorte: CorteChapaModoEnum.default("padrao_serra"),
  /** Corte Padrão / Serra / Guilhotina: espaçamento mínimo entre peças (mm). */
  espacamentoPadraoMm: z.number().finite().min(0).max(50).default(8),
  /** Router CNC (Aspire): diâmetro da fresa (mm) + folga de segurança (mm). */
  diametroFresaMm: z.number().finite().min(0.5).max(30).default(6),
  folgaSegurancaMm: z.number().finite().min(0).max(50).default(2),
  tipoFresa: z.string().trim().max(100).default("Helicoidal 1 Corte Upcut"),
  passesZ: z.number().int().min(1).max(20).default(2),
  /** Corte a Laser: kerf + folga + parâmetros de produção para O.S. */
  kerfMm: z.number().finite().min(0).max(5).default(0.3),
  folgaLaserMm: z.number().finite().min(0).max(30).default(1.7),
  potenciaPct: z.number().finite().min(1).max(100).default(75),
  velocidadeMmS: z.number().finite().min(1).max(1000).default(18),
  passesLaser: z.number().int().min(1).max(20).default(1),
  operacaoLaser: z.enum(["corte", "gravacao", "corte_gravacao"]).default("corte"),
  /** Margem perimetral de fixação/esquadro nas bordas da chapa (mm). */
  margemBordaMm: z.number().finite().min(0).max(100).default(15),
});
export type CorteChapaConfig = z.infer<typeof CorteChapaConfigSchema>;

export const BobinaNestingConfigSchema = z.object({
  /** Margem lateral reservada aos roletes (pinch rollers) de cada lado da bobina (cm). */
  margemRoletesCm: z.number().finite().min(0).max(20).default(2),
  /** Espaçamento / corredor entre peças na bobina (mm). */
  espacamentoPecasMm: z.number().finite().min(0).max(200).default(10),
});
export type BobinaNestingConfig = z.infer<typeof BobinaNestingConfigSchema>;

export const TintaBrancaUvConfigSchema = z.object({
  enabled: z.boolean().default(false),
  modo: z.enum(["calco_total", "seletivo", "sanduiche_2x"]).default("calco_total"),
  custoM2: z.number().finite().min(0).max(500).default(18),
  fatorVelocidade: z.number().finite().min(1).max(4).default(1.5),
});
export type TintaBrancaUvConfig = z.infer<typeof TintaBrancaUvConfigSchema>;

export const CortePerimetroConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoCorte: z.enum(["reto", "contorno_simples", "contorno_complexo", "manual"]).default("reto"),
  fatorComplexidade: z.number().finite().min(1).max(10).default(1),
  perimetroManualPorPecaM: z.number().finite().min(0).max(500).nullable().optional().default(null),
  custoMetroLinear: z.number().finite().min(0).max(500).default(0),
});
export type CortePerimetroConfig = z.infer<typeof CortePerimetroConfigSchema>;

export const BlocoCapaContracapaConfigSchema = z.object({
  incluirCapa: z.boolean().default(false),
  descricaoCapa: z.string().trim().max(120).default("Capa Offset/Kraft 180g"),
  custoUnitarioCapa: z.number().finite().min(0).max(500).default(0.45),
  incluirContracapa: z.boolean().default(false),
  descricaoContracapa: z.string().trim().max(120).default("Contracapa Cartão Duplex/Paraná"),
  custoUnitarioContracapa: z.number().finite().min(0).max(500).default(0.65),
});
export type BlocoCapaContracapaConfig = z.infer<typeof BlocoCapaContracapaConfigSchema>;

export const OrcamentoPlanoDraftSchema = z.object({
  id: z.string().min(1),
  nome: z.string().trim().min(1, "Nome do plano é obrigatório").max(160),
  substratoPerfilKey: z.string().trim().max(120).nullable().optional().default(null),
  substratoEspecificacao: z.string().trim().max(80).nullable().optional().default(null),
  substratoFormatoModo: z.enum(["auto_melhor", "especifico"]).optional().default("auto_melhor"),
  substratoCodigo: z.string().trim().max(120).nullable().default(null),
  substratoNome: z.string().trim().max(180).nullable().default(null),
  maquinaCodigo: z.string().trim().max(120).nullable().default(null),
  maquinaNome: z.string().trim().max(180).nullable().default(null),
  larguraCm: z.number().finite().min(0, "Largura não pode ser negativa").max(5000).default(21),
  alturaCm: z.number().finite().min(0, "Altura não pode ser negativa").max(5000).default(29.7),
  paginasOuVias: z.number().int().min(1).max(1000).default(1),
  ehPaginado: z.boolean().default(false),
  cores: z.string().trim().max(40).default("4x4"),
  densidade: DensidadeCorSchema.default("Media"),
  densidadeModoId: z.string().trim().max(60).nullable().optional(),
  folhaMaeLarguraCmOverride: z.number().finite().positive().max(1000).nullable().optional(),
  folhaMaeAlturaCmOverride: z.number().finite().positive().max(5000).nullable().optional(),
  cutMode: z.enum(["auto", "manual"]).default("auto"),
  manualCutParts: z.number().int().min(1).max(64).default(2),
  manualCutWCm: z.number().finite().min(5).max(500).default(33),
  manualCutHCm: z.number().finite().min(5).max(500).default(48),
  rotatedManual: z.boolean().default(false),
  /** Modo de rotação na bobina: auto (melhor aproveitamento), 0° ou 90°. */
  bobinaRotacaoModo: z.enum(["auto", "0", "90"]).optional(),
  /** Sobra unificada para acabamento / bolsa / bainha em Comunicação Visual. */
  sobraAcabamentoConfig: SobraAcabamentoConfigSchema.optional(),
  /** Parâmetros de corte dinâmico para chapas rígidas (Serra, Router CNC, Corte a Laser). */
  corteChapaConfig: CorteChapaConfigSchema.optional(),
  /** Parâmetros de nesting de bobina/plotter (margem dos roletes e espaçamento entre peças). */
  bobinaNestingConfig: BobinaNestingConfigSchema.optional(),
  montagemManualOverride: z.number().int().min(1).max(500).nullable().default(null),
  /** Tiro e Retiro (TR — ex.: '9TR' = 9 frente + 9 verso = 18 pçs/fl). */
  tiroRetiro: z.boolean().optional(),
  montagemTexto: z.string().trim().max(20).nullable().optional(),
  /** Número de modelos (NM no GE4 — ex.: 5 modelos diferentes de cartão). */
  numeroModelos: z.number().int().min(1).max(500).optional(),
  /** Custo manual de impressão quando a máquina selecionada for "Impressão de Terceiros". */
  custoImpressaoTerceiros: z.number().finite().min(0).nullable().optional(),
  /** Abertura / sangria específica do plano (AB mm) e linhas/refile (LI/RE mm). */
  linhasRefileMm: z.number().finite().min(0).max(50).optional(),
  aberturaSangriaMm: z.number().finite().min(0).max(50).optional(),
  horasMaquinaOverride: z.number().finite().min(0.01).max(1000).nullable().default(null),
  custoUnitarioSubstratoOverride: z.number().finite().min(0).nullable().default(null),
  custoHoraRkwOverride: z.number().finite().min(0).nullable().default(null),
  perfilVelocidadeId: z.string().trim().max(80).nullable().optional().default(null),
  perfilVelocidadeLabel: z.string().trim().max(100).nullable().optional().default(null),
  velocidadeNominalOverride: z.number().finite().positive().nullable().optional().default(null),
  tempoAcertoMinOverride: z.number().finite().min(0).nullable().optional().default(null),
  /** Modo de cobrança em chapas rígidas: auto (usa flag do cadastro), fracao_m2 (usa pedaço/retalho) ou chapa_inteira */
  chapaModoCobranca: z.enum(["auto", "fracao_m2", "chapa_inteira"]).optional(),
  /** Especialização Blocos & Revistas/Cadernos */
  numVias: z.number().int().min(1).max(20).optional(),
  folhasPorBloco: z.number().int().min(1).max(500).optional(),
  paginasPorCaderno: z.number().int().min(4).max(64).optional(),
  papelCaderno: z.enum(["folha_grande", "a3_digital"]).optional(),
  /** Overrides adicionais da grade técnica */
  quebraPctOverride: z.number().finite().min(0).max(100).nullable().optional(),
  perdaFolhasOverride: z.number().finite().min(0).max(100000).nullable().optional(),
  numeroAcertosOverride: z.number().int().min(0).max(500).nullable().optional(),
  cliquesTotalOverride: z.number().finite().min(0).max(100_000_000).nullable().optional(),
  clickPrecoUnitarioOverride: z.number().finite().min(0).max(10000).nullable().optional(),
  chapaConfig: ChapaAcmConfigSchema.optional(),
  metalonConfig: EstruturaMetalonConfigSchema.optional(),
  bannerConfig: BannerConfigSchema.optional(),
  lonaIlhosConfig: LonaIlhosConfigSchema.optional(),
  fitaDuplaFaceConfig: FitaDuplaFaceConfigSchema.optional(),
  adesivoConfig: AdesivoConfigSchema.optional(),
  editorialConfig: EditorialConfigSchema.optional(),
  tintaBrancaUvConfig: TintaBrancaUvConfigSchema.optional(),
  cortePerimetroConfig: CortePerimetroConfigSchema.optional(),
  blocoCapaContracapaConfig: BlocoCapaContracapaConfigSchema.optional(),
});
export type OrcamentoPlanoDraft = z.infer<typeof OrcamentoPlanoDraftSchema>;

export const OrcamentoAcabamentoDraftSchema = z.object({
  id: z.string().min(1),
  acabamentoCodigo: z.string().trim().max(120).nullable().default(null),
  nome: z.string().trim().min(1, "Nome do acabamento é obrigatório").max(180),
  categoria: z.string().trim().max(80).default("personalizado"),
  unidadeCalculo: z.string().trim().max(40).default("unidade"),
  checked: z.boolean().default(true),
  custoInsumoAuto: z.number().finite().min(0).default(0),
  custoHoraRkwAuto: z.number().finite().min(0).default(0),
  tempoSetupMinAuto: z.number().finite().min(0).default(0),
  velocidadeHoraAuto: z.number().finite().min(0).default(100),
  exigeOperador: z.boolean().optional().default(true),
  tempoSetupMinOverride: z.number().finite().min(0).nullable().optional().default(null),
  velocidadeHoraOverride: z.number().finite().min(0).nullable().optional().default(null),
  custoManualOverride: z.number().finite().min(0).nullable().default(null),
  planoId: z.string().trim().max(120).nullable().optional(),
  planoIds: z.array(z.string().trim().max(120)).optional(),
  par1: z.number().finite().nullable().optional(),
  par2: z.number().finite().nullable().optional(),
  par3: z.number().finite().nullable().optional(),
  par4: z.number().finite().nullable().optional(),
  dificuldade: z.enum(["facil", "media", "dificil"]).nullable().optional(),
  cem1: z.boolean().optional(),
  cem2: z.boolean().optional(),
  cem3: z.boolean().optional(),
  incluirCorteEntrada: z.boolean().optional(),
  incluirRefileFinal: z.boolean().optional(),
  metalonSubstratoCodigo: z.string().trim().max(120).nullable().optional(),
  metalonEspacamentoModo: z.enum(["100", "120", "150", "custom"]).optional(),
  metalonEspacamentoCustomM: z.number().finite().min(0.2).max(10).nullable().optional(),
  formulaExpressao: z.string().trim().max(2500).nullable().optional(),
  fornecedorObs: z.string().trim().max(240).optional().default(""),
});
export type OrcamentoAcabamentoDraft = z.infer<typeof OrcamentoAcabamentoDraftSchema>;

export const OrcamentoInsumoAvulsoSchema = z.object({
  id: z.string().min(1),
  nome: z.string().trim().min(1, "Descrição do insumo é obrigatória").max(160),
  quantidade: z.number().finite().min(0).default(1),
  unidade: z.string().trim().max(30).default("un"),
  custoUnitario: z.number().finite().min(0).default(0),
});
export type OrcamentoInsumoAvulso = z.infer<typeof OrcamentoInsumoAvulsoSchema>;

export const OrcamentoInstalacaoDraftSchema = z.object({
  ativo: z.boolean().default(false),
  equipeDescricao: z.string().trim().max(160).default("Equipe Técnica Padrão"),
  horasCampo: z.number().finite().min(0).default(0),
  valorHoraEquipe: z.number().finite().min(0).default(145),
  deslocamentoKm: z.number().finite().min(0).default(0),
  valorKm: z.number().finite().min(0).default(2.5),
  custoInfraEstrutura: z.number().finite().min(0).default(0),
  adicionalNoturnoShopping: z.boolean().default(false),
});
export type OrcamentoInstalacaoDraft = z.infer<typeof OrcamentoInstalacaoDraftSchema>;

export const OrcamentoMatrizDraftSchema = z.object({
  ativo: z.boolean().default(false),
  descricao: z.string().trim().max(160).default("Faca Especial / Matriz CNC"),
  reaproveitar: z.boolean().default(false),
  custoConfeccao: z.number().finite().min(0).default(180),
});
export type OrcamentoMatrizDraft = z.infer<typeof OrcamentoMatrizDraftSchema>;

export const OrcamentoItemDraftSchema = z.object({
  id: z.string().min(1),
  tipoOrcamentoId: z.string().trim().max(120).nullable().default(null),
  tipoOrcamentoNome: z.string().trim().max(160).default("Item Personalizado"),
  tituloServico: z.string().trim().min(1, "Título do serviço é obrigatório").max(220),
  quantidade: z.number().finite().positive("Quantidade deve ser > 0").max(10_000_000).default(100),
  unidadeComercial: z.string().trim().min(1).max(20).default("Un"),
  prazoDiasUteis: z.number().int().min(1).max(365).default(4),
  sangriaMm: z.number().finite().min(0).max(150).default(3),
  travaFibra: z.boolean().default(false),
  margemTipoPct: z.number().finite().min(0).max(95).nullable().default(null),
  impostosTipoPct: z.number().finite().min(0).max(95).nullable().default(null),
  valorManualOverride: z.number().finite().min(0).nullable().optional(),
  incluirNaProposta: z.boolean().optional(),
  ehTerceirizado: z.boolean().optional(),
  custoTerceirizado: z.number().finite().min(0).nullable().optional(),
  formaPagamentoItem: FormaPagamentoOrcamentoEnum.optional(),
  parcelasCreditoItem: z.number().int().min(1).max(12).optional(),
  condicaoPagamentoItem: CondicaoPagamentoEnum.optional(),
  condicaoPagamentoIdItem: z.string().trim().max(80).nullable().optional(),
  condicaoPagamentoTextoItem: z.string().trim().max(180).optional(),
  entradaPctItem: z.number().finite().min(0).max(100).optional(),
  entradaValorItemOverride: z.number().finite().min(0).nullable().optional(),
  taxaFinItemPct: z.number().finite().min(0).max(50).nullable().optional(),
  planos: z.array(OrcamentoPlanoDraftSchema).min(1, "Inclua ao menos 1 plano no item"),
  acabamentos: z.array(OrcamentoAcabamentoDraftSchema).default([]),
  insumosAvulsos: z.array(OrcamentoInsumoAvulsoSchema).default([]),
  instalacao: OrcamentoInstalacaoDraftSchema.default({
    ativo: false,
    equipeDescricao: "Equipe Técnica Padrão",
    horasCampo: 0,
    valorHoraEquipe: 145,
    deslocamentoKm: 0,
    valorKm: 2.5,
    custoInfraEstrutura: 0,
    adicionalNoturnoShopping: false,
  }),
  matriz: OrcamentoMatrizDraftSchema.default({
    ativo: false,
    descricao: "Faca Especial / Matriz CNC",
    reaproveitar: false,
    custoConfeccao: 180,
  }),
  observacoesComerciais: z.string().trim().max(1000).optional().default(""),
  instrucoesTecnicasInternas: z.string().trim().max(1000).optional().default(""),
}).superRefine((it, ctx) => {
  if (!it.ehTerceirizado) {
    it.planos.forEach((pl, idx) => {
      if (pl.larguraCm <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["planos", idx, "larguraCm"],
          message: "Largura deve ser maior que zero.",
        });
      }
      if (pl.alturaCm <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["planos", idx, "alturaCm"],
          message: "Altura deve ser maior que zero.",
        });
      }
    });
  }
});
export type OrcamentoItemDraft = z.infer<typeof OrcamentoItemDraftSchema>;

export const ClienteSnapshotSchema = z.object({
  clienteId: z.string().trim().max(120).nullable().optional().default(null),
  tipoPessoa: z.enum(["PF", "PJ"]).default("PJ"),
  grupoCliente: z.enum(["empresa", "governo", "cliente_final"]).default("empresa"),
  nomeRazao: z.string().trim().min(2, "Nome do cliente é obrigatório (mín. 2 caracteres)").max(180),
  nomeFantasia: z.string().trim().max(180).nullable().optional().default(null),
  cpfCnpj: z
    .string()
    .trim()
    .max(30)
    .nullable()
    .optional()
    .default(null)
    .transform((v) => (v && onlyDigits(v).length > 0 ? formatCpfCnpj(v) : null)),
  inscricaoEstadual: z.string().trim().max(60).nullable().optional().default(null),
  inscricaoMunicipal: z.string().trim().max(60).nullable().optional().default(null),
  telefoneEmpresa: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .default(null)
    .transform((v) => (v && onlyDigits(v).length > 0 ? formatTelefoneBR(v) : null)),
  solicitanteNome: z.string().trim().max(160).nullable().optional().default(null),
  telefoneSolicitante: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .default("")
    .transform((v) => {
      if (!v) return "";
      return onlyDigits(v).length >= 8 ? formatTelefoneBR(v) : v.trim();
    }),
  email: z
    .string()
    .trim()
    .max(180)
    .nullable()
    .optional()
    .default(null)
    .transform((v) => (v && v.length > 0 ? v : null)),
  enderecoCompleto: z.string().trim().max(400).nullable().optional().default(null),
});
export type ClienteSnapshot = z.infer<typeof ClienteSnapshotSchema>;

export const OrcamentoPayloadSchema = z.object({
  contactId: z.string().uuid().nullable().optional(),
  leadId: z.string().uuid().nullable().optional(),
  conversationId: z.string().uuid().nullable().optional(),
  proposalId: z.string().uuid().nullable().optional(),
  status: OrcamentoStatusEnum.default("rascunho"),
  validadeDias: z.number().int().min(1).max(365).default(30),
  vendedorNome: z.string().trim().max(120).optional().default(""),
  cliente: ClienteSnapshotSchema,
  formaPagamento: FormaPagamentoOrcamentoEnum.default("Pix"),
  condicaoPagamento: CondicaoPagamentoEnum.optional().default("a_vista"),
  entradaPct: z.number().finite().min(0).max(100).optional().default(0),
  entradaValorOverride: z.number().finite().min(0).nullable().optional(),
  prazoFaturamentoDias: z.number().int().min(1).max(180).optional().default(30),
  parcelasCredito: z.number().int().min(1).max(12).default(1),
  condicaoPagamentoTexto: z
    .string()
    .trim()
    .max(200)
    .default("PIX — À Vista"),
  margemOverridePct: z.number().finite().min(-50).max(95).nullable().default(null),
  impostosOverridePct: z.number().finite().min(0).max(90).nullable().default(null),
  comissaoOverridePct: z.number().finite().min(0).max(50).nullable().optional(),
  taxaFinOverridePct: z.number().finite().min(0).max(50).nullable().optional(),
  /** Campos financeiros e de cabeçalho adicionais do GE4 (CM, TJ, CV/CA/CE/CI/OV, ISS/ICM/IPI/ISV, FR, TM, TP/AT). */
  agenciaNome: z.string().trim().max(160).nullable().optional(),
  orcamentoPara: z.string().trim().max(60).optional(),
  dataRespostaPrevista: z.string().trim().max(40).nullable().optional(),
  revalidadoEm: z.string().nullable().optional(),
  decisaoCliente: z
    .object({
      acao: z.enum(["aprovado", "pedir_ajuste"]),
      decididoEm: z.string(),
      nomeQuemDecidiu: z.string().trim().max(120).nullable().optional(),
      comentario: z.string().trim().max(1000).nullable().optional(),
    })
    .nullable()
    .optional(),
  tjPct: z.number().finite().min(0).max(50).nullable().optional(),
  cvPct: z.number().finite().min(0).max(50).nullable().optional(),
  caPct: z.number().finite().min(0).max(50).nullable().optional(),
  cePct: z.number().finite().min(0).max(50).nullable().optional(),
  ciPct: z.number().finite().min(0).max(50).nullable().optional(),
  ovPct: z.number().finite().min(0).max(50).nullable().optional(),
  issPct: z.number().finite().min(0).max(50).nullable().optional(),
  icmPct: z.number().finite().min(0).max(50).nullable().optional(),
  ipiPct: z.number().finite().min(0).max(50).nullable().optional(),
  isvPct: z.number().finite().min(0).max(50).nullable().optional(),
  freteValor: z.number().finite().min(0).nullable().optional(),
  descontoTipo: z.enum(["percent", "valor"]).optional().default("percent"),
  descontoValor: z.number().finite().min(0).nullable().optional(),
  acrescimoValor: z.number().finite().min(0).nullable().optional(),
  tipoMapaRkw: z.enum(["real", "ms1", "ms2"]).optional(),
  tempoProducaoDias: z.number().int().min(0).max(365).optional(),
  atrasoMedioDias: z.number().int().min(0).max(365).optional(),
  arredondarPrecoGe4: z.boolean().optional(),
  exibirValorTotalProposta: z.boolean().optional(),
  condicaoPagamentoId: z.string().trim().max(80).nullable().optional(),
  quantidadeOs: z.number().int().min(1).max(999).optional(),
  prazoEntregaTexto: z.string().trim().max(200).optional(),
  totalManualOverride: z.number().finite().min(0).nullable().default(null),
  observacoesComerciais: z.string().trim().max(2000).optional().default(""),
  instrucoesTecnicasInternas: z.string().trim().max(2000).optional().default(""),
  itens: z.array(OrcamentoItemDraftSchema).min(1, "O orçamento deve conter pelo menos 1 item"),
  custoTotalCalculado: z.number().finite().min(0).optional().default(0),
  valorTotalCalculado: z.number().finite().min(0).optional().default(0),
  lucroLiquidoCalculado: z.number().finite().min(-1000000).optional().default(0),
  overridesDetectados: z
    .array(
      z.object({
        escopo: z.string(),
        campo: z.string(),
        valorAutomatico: z.string(),
        valorManual: z.string(),
      })
    )
    .optional()
    .default([]),
  incrementRevisao: z.boolean().optional().default(false),
});
export type OrcamentoPayload = z.infer<typeof OrcamentoPayloadSchema>;

/**
 * Schema flexível para entrada da API de criação/edição de orçamento.
 * Suporta tanto o formato completo `{ cliente: { nomeRazao, ... }, itens }`
 * quanto cliente avulso digitável direto `{ cliente_nome, contact_id, cliente_telefone, cliente_documento, cliente_email, itens }`.
 */
export const OrcamentoCreateInputSchema = z.preprocess((raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const obj = raw as Record<string, unknown>;
  const existingCliente =
    obj.cliente && typeof obj.cliente === "object" && !Array.isArray(obj.cliente)
      ? (obj.cliente as Record<string, unknown>)
      : {};

  const hasClienteNomeFlat = "cliente_nome" in obj;
  const hasAnyFlatCliente =
    hasClienteNomeFlat ||
    "cliente_telefone" in obj ||
    "cliente_documento" in obj ||
    "cliente_email" in obj ||
    "contact_id" in obj;

  const hasObjContactId = obj.contactId !== undefined;
  const hasSnakeContactId = obj.contact_id !== undefined;
  const hasClienteId = existingCliente.clienteId !== undefined;

  const clienteId = hasObjContactId
    ? obj.contactId
    : hasSnakeContactId
      ? obj.contact_id
      : hasClienteId
        ? existingCliente.clienteId
        : undefined;

  const clienteMerged =
    hasAnyFlatCliente || !obj.cliente
      ? {
          ...existingCliente,
          ...(clienteId !== undefined ? { clienteId } : {}),
          ...(hasClienteNomeFlat ? { nomeRazao: obj.cliente_nome } : {}),
          ...("cliente_telefone" in obj ? { telefoneSolicitante: obj.cliente_telefone ?? "" } : {}),
          ...("cliente_documento" in obj ? { cpfCnpj: obj.cliente_documento ?? null } : {}),
          ...("cliente_email" in obj ? { email: obj.cliente_email ?? null } : {}),
        }
      : existingCliente;

  const contactIdVal = hasObjContactId
    ? obj.contactId
    : hasSnakeContactId
      ? obj.contact_id
      : hasClienteId
        ? typeof existingCliente.clienteId === "string" && existingCliente.clienteId.trim().length > 0
          ? existingCliente.clienteId
          : null
        : undefined;

  const leadIdVal =
    obj.leadId !== undefined ? obj.leadId : obj.lead_id !== undefined ? obj.lead_id : undefined;
  const conversationIdVal =
    obj.conversationId !== undefined
      ? obj.conversationId
      : obj.conversation_id !== undefined
        ? obj.conversation_id
        : undefined;
  const proposalIdVal =
    obj.proposalId !== undefined
      ? obj.proposalId
      : obj.proposal_id !== undefined
        ? obj.proposal_id
        : undefined;

  return {
    ...obj,
    contactId: contactIdVal,
    leadId: leadIdVal,
    conversationId: conversationIdVal,
    proposalId: proposalIdVal,
    validadeDias: obj.validadeDias ?? obj.validade_dias ?? 30,
    vendedorNome: obj.vendedorNome ?? obj.vendedor_nome ?? "Atendimento Comercial",
    formaPagamento: obj.formaPagamento ?? obj.forma_pagamento ?? "Pix",
    condicaoPagamento: obj.condicaoPagamento ?? obj.condicao_pagamento ?? "a_vista",
    parcelasCredito: obj.parcelasCredito ?? obj.parcelas_credito ?? 1,
    condicaoPagamentoTexto:
      obj.condicaoPagamentoTexto ?? obj.condicao_pagamento_texto ?? "PIX — À Vista",
    margemOverridePct:
      obj.margemOverridePct !== undefined ? obj.margemOverridePct : (obj.margem_override_pct ?? null),
    impostosOverridePct:
      obj.impostosOverridePct !== undefined
        ? obj.impostosOverridePct
        : (obj.impostos_override_pct ?? null),
    totalManualOverride:
      obj.totalManualOverride !== undefined
        ? obj.totalManualOverride
        : (obj.total_manual_override ?? null),
    observacoesComerciais:
      obj.observacoesComerciais ?? obj.observacoes_comerciais ?? "",
    instrucoesTecnicasInternas:
      obj.instrucoesTecnicasInternas ?? obj.instrucoes_tecnicas_internas ?? "",
    cliente: clienteMerged,
  };
}, OrcamentoPayloadSchema);
