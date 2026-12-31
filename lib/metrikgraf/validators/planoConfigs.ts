import { z } from "zod";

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
  custoBastaoMetro: z.number().finite().min(0).default(1.2),
  incluirCordao: z.boolean().default(true),
  custoCordaoMetro: z.number().finite().min(0).default(0.4),
  incluirPonteiras: z.boolean().default(true),
  custoPonteiraPar: z.number().finite().min(0).default(0.8),
});
export type BannerConfig = z.infer<typeof BannerConfigSchema>;

export const LonaIlhosConfigSchema = z.object({
  enabled: z.boolean().default(false),
  reforcoBainha: z.boolean().default(true),
  sobraBainhaCm: z.number().finite().min(0).max(20).default(4),
  incluirCordaoReforco: z.boolean().default(true),
  custoCordaoMetro: z.number().finite().min(0).default(0.4),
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
  custoMetroLinear: z.number().finite().min(0).default(1.8),
});
export type FitaDuplaFaceConfig = z.infer<typeof FitaDuplaFaceConfigSchema>;

export const AdesivoConfigSchema = z.object({
  enabled: z.boolean().default(false),
  tipoCorte: z.enum(["sem_corte", "meio_corte_digital", "recorte_eletronico"]).default("meio_corte_digital"),
  laminacao: z.enum(["sem_laminacao", "bopp_brilho", "bopp_fosco", "cristal_liquido"]).default("sem_laminacao"),
  custoLaminacaoM2: z.number().finite().min(0).default(8.5),
  depilacaoManual: z.boolean().default(false),
  custoDepilacaoM2: z.number().finite().min(0).default(6),
  mascaraTransferencia: z.boolean().default(false),
  custoMascaraM2: z.number().finite().min(0).default(9),
  instalacaoLocal: z.boolean().default(false),
  custoInstalacaoM2: z.number().finite().min(0).default(25),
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
  /** Sobreposição manual em chapa (padrão 0 — chapas são lado a lado). */
  sobreposicaoManualCm: z.number().finite().min(0).max(20).optional(),
  /** Confirmação explícita quando a peça excede a chapa e precisa ser fatiada. */
  confirmarFatiamento: z.boolean().optional(),
  /** Ajustar peça à área útil da chapa quando excede apenas pela margem de borda. */
  ajustarNaAreaUtil: z.boolean().optional(),
});
export type CorteChapaConfig = z.infer<typeof CorteChapaConfigSchema>;

export const BobinaNestingConfigSchema = z.object({
  /** Margem lateral reservada aos roletes (pinch rollers) de cada lado da bobina (cm). */
  margemRoletesCm: z.number().finite().min(0).max(20).default(1),
  /** Espaçamento / corredor entre peças na bobina (mm). */
  espacamentoPecasMm: z.number().finite().min(0).max(200).default(0),
  /** Perda inicial / acerto de máquina no início do rolo (cm). Padrão 40 cm (0,40 m). */
  acertoMaquinaCm: z.number().finite().min(0).max(500).optional(),
  /** Sobreposição de emenda (padrão RIP = 1 cm). */
  sobreposicaoEmendaCm: z.number().finite().min(0).max(20).optional(),
  /** Confirma impressão inteira ajustada à boca útil (ex.: 98 cm) sem emendar. */
  ajustarNaBocaUtil: z.boolean().optional(),
  /** Confirmação explícita do operador quando a impressão exige emenda em faixas. */
  confirmarEmenda: z.boolean().optional(),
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
