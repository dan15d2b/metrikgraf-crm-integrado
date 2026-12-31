import { z } from "zod";
import {
  BobinaNestingConfigSchema,
  ClienteSnapshotSchema,
  CondicaoPagamentoEnum,
  CorteChapaConfigSchema,
  FormaPagamentoOrcamentoEnum,
  SobraAcabamentoConfigSchema,
} from "@/lib/metrikgraf/validators/orcamentos";

export const OsEtapaKanbanEnum = z.enum([
  "aguardando_arte",
  "aprovacao_cliente",
  "pre_impressao",
  "impressao_corte",
  "acabamento",
  "pronto",
  "entregue",
]);
export type OsEtapaKanban = z.infer<typeof OsEtapaKanbanEnum>;

export const OsStatusArteEnum = z.enum(["pendente", "em_prova", "aprovada"]);
export type OsStatusArte = z.infer<typeof OsStatusArteEnum>;

export const OsPagamentoStatusEnum = z.enum(["pago", "pendente", "estornado"]);
export type OsPagamentoStatus = z.infer<typeof OsPagamentoStatusEnum>;

export const OsChecklistItemSchema = z.object({
  id: z.string().min(1),
  texto: z.string().min(1),
  concluido: z.boolean().default(false),
});
export type OsChecklistItem = z.infer<typeof OsChecklistItemSchema>;

export const OsMetalonBarraCorteSchema = z.object({
  barraIndice: z.number().int().min(1),
  comprimentoBarraCm: z.number().finite().positive(),
  comprimentoUsadoCm: z.number().finite().nonnegative(),
  sobraRetalhoCm: z.number().finite().nonnegative(),
  aproveitamentoPct: z.number().finite().nonnegative(),
  cortes: z.array(
    z.object({
      tipo: z.string().optional(),
      comprimentoCm: z.number().finite().positive(),
      label: z.string(),
    })
  ),
});

export const OsEstruturaMetalonSnapshotSchema = z.object({
  perfilLabel: z.string(),
  larguraCm: z.number().finite().positive(),
  alturaCm: z.number().finite().positive(),
  larguraPlacaCm: z.number().finite().positive(),
  alturaPlacaCm: z.number().finite().positive(),
  profundidadeCm: z.number().finite().nonnegative(),
  recuoPerimetralCm: z.number().finite().nonnegative(),
  totalMontantesVerticaisPorQuadro: z.number().int().min(0),
  comprimentoMontanteCm: z.number().finite().nonnegative(),
  posicoesVerticaisCm: z.array(z.number().finite()),
  posicoesHorizontaisCm: z.array(z.number().finite()),
  vaoVerticalCm: z.number().finite().nonnegative(),
  metrosLinearesTotais: z.number().finite().nonnegative(),
  pesoTotalKg: z.number().finite().nonnegative(),
  totalBarrasEstoque: z.number().int().min(0),
  aproveitamentoBarrasPct: z.number().finite().nonnegative(),
  custoMaterialMetalon: z.number().finite().nonnegative(),
  barrasPlanoCorte: z.array(OsMetalonBarraCorteSchema).default([]),
});
export type OsEstruturaMetalonSnapshot = z.infer<typeof OsEstruturaMetalonSnapshotSchema>;

export const OsItemSnapshotSchema = z.object({
  itemId: z.string().min(1),
  numeroItem: z.number().int().min(1).default(1),
  tituloServico: z.string().min(1),
  tipoOrcamentoNome: z.string().default("Produção Gráfica"),
  quantidade: z.number().finite().positive().default(1),
  unidadeComercial: z.string().default("Un"),
  valorUnitario: z.number().finite().nonnegative().default(0),
  valorTotal: z.number().finite().nonnegative().default(0),
  prazoDiasUteis: z.number().int().min(1).optional().nullable().default(null),
  especificacaoResumo: z.string().default(""),
  acabamentosResumo: z.string().default(""),
  observacoes: z.string().optional().nullable().default(null),
});
export type OsItemSnapshot = z.infer<typeof OsItemSnapshotSchema>;

export const OsPlanoSnapshotSchema = z.object({
  planoId: z.string().min(1),
  itemId: z.string().optional().nullable(),
  numeroItem: z.number().int().min(1).optional().nullable(),
  itemTitulo: z.string().optional().nullable(),
  itemQuantidade: z.number().finite().positive().optional().nullable(),
  itemUnidade: z.string().optional().nullable(),
  nome: z.string().min(1),
  cores: z.string().default("4x4"),
  densidade: z.string().default("Media"),
  substratoId: z.string().nullable().optional().default(null),
  substratoVariationId: z.string().nullable().optional().default(null),
  substratoNome: z.string().default("Substrato não especificado"),
  substratoTipo: z.enum(["folha", "chapa", "bobina"]).default("folha"),
  substratoLarguraCm: z.number().finite().nonnegative().default(66),
  substratoAlturaCm: z.number().finite().nonnegative().default(96),
  comercialWCm: z.number().finite().positive().default(21),
  comercialHCm: z.number().finite().positive().default(29.7),
  prodWCm: z.number().finite().positive().default(21.6),
  prodHCm: z.number().finite().positive().default(30.3),
  sangriaMm: z.number().finite().nonnegative().default(3),
  paginasOuVias: z.number().int().min(1).default(1),
  ehPaginado: z.boolean().default(false),
  formatoCorteLabel: z.string().default("Formato Automático"),
  folhasInteirasEstoque: z.number().int().nonnegative().default(0),
  folhasBrutasMaquina: z.number().int().nonnegative().default(0),
  cutParts: z.number().int().min(1).default(1),
  cutWCm: z.number().finite().nonnegative().default(33),
  cutHCm: z.number().finite().nonnegative().default(48),
  feedWCm: z.number().finite().nonnegative().default(33),
  feedHCm: z.number().finite().nonnegative().default(48),
  cols: z.number().int().min(1).default(1),
  rows: z.number().int().min(1).default(1),
  effectiveUp: z.number().int().min(1).default(1),
  rotated: z.boolean().default(false),
  gripperMm: z.number().finite().nonnegative().default(12),
  maquinaNome: z.string().default("Máquina de Produção"),
  maquinaCodigo: z.string().optional().nullable(),
  machineVelocidadeLabel: z.string().optional().default(""),
  tempoMin: z.number().finite().nonnegative().default(0),
  metrosLinearesBobina: z.number().finite().nonnegative().default(0),
  metrosQuadradosTotais: z.number().finite().nonnegative().default(0),
  aparaPct: z.number().finite().nonnegative().nullable().optional(),
  corteChapaConfig: CorteChapaConfigSchema.nullable().optional(),
  bobinaNestingConfig: BobinaNestingConfigSchema.nullable().optional(),
  sobraAcabamentoConfig: SobraAcabamentoConfigSchema.nullable().optional(),
  acertoBobinaCm: z.number().finite().nonnegative().nullable().optional(),
  emendaFaixas: z.number().int().min(1).nullable().optional(),
  sobreposicaoEmendaCm: z.number().finite().nonnegative().nullable().optional(),
  areaUtilAjustadaLabel: z.string().nullable().optional(),
  instrucaoAlmoxarifado: z.string().default(""),
  estruturaMetalon: OsEstruturaMetalonSnapshotSchema.nullable().optional().default(null),
});
export type OsPlanoSnapshot = z.infer<typeof OsPlanoSnapshotSchema>;

export const OsRoteiroEtapaSchema = z.object({
  id: z.string().min(1),
  itemId: z.string().optional().nullable(),
  numeroItem: z.number().int().min(1).optional().nullable(),
  itemTitulo: z.string().optional().nullable(),
  etapa: z.string().min(1),
  planoNome: z.string().min(1),
  equipamentoProcesso: z.string().min(1),
  tiragemText: z.string().default(""),
  tempoMin: z.number().finite().nonnegative().default(0),
  parametros: z.string().default(""),
});
export type OsRoteiroEtapa = z.infer<typeof OsRoteiroEtapaSchema>;

export const OsInsumoExtraSnapshotSchema = z.object({
  itemId: z.string().optional().nullable(),
  numeroItem: z.number().int().min(1).optional().nullable(),
  itemTitulo: z.string().optional().nullable(),
  nome: z.string().min(1),
  quantidade: z.number().finite().nonnegative(),
  unidade: z.string().default("un"),
});
export type OsInsumoExtraSnapshot = z.infer<typeof OsInsumoExtraSnapshotSchema>;

export const OsSnapshotProducaoSchema = z.object({
  itens: z.array(OsItemSnapshotSchema).default([]),
  planos: z.array(OsPlanoSnapshotSchema).default([]),
  roteiro: z.array(OsRoteiroEtapaSchema).default([]),
  insumosExtras: z.array(OsInsumoExtraSnapshotSchema).default([]),
});
export type OsSnapshotProducao = z.infer<typeof OsSnapshotProducaoSchema>;

export const OsPagamentoInputSchema = z.object({
  id: z.string().optional(),
  descricao: z.string().trim().min(2, "Informe a descrição do lançamento."),
  formaPagamento: FormaPagamentoOrcamentoEnum.default("Pix"),
  parcelas: z.number().int().min(1).max(24).default(1),
  valorBruto: z.number().finite().positive("O valor deve ser maior que zero."),
  taxaPct: z.number().finite().min(0).max(50).default(0),
  taxaRepassada: z.boolean().default(false),
  status: OsPagamentoStatusEnum.default("pago"),
  dataVencimento: z.string().optional().nullable(),
  pagoEm: z.string().optional().nullable(),
  observacao: z.string().optional().nullable(),
});
export type OsPagamentoInput = z.infer<typeof OsPagamentoInputSchema>;

export const OsClienteSnapshotSchema = ClienteSnapshotSchema.extend({
  telefoneEmpresa: z.string().optional().nullable(),
});
export type OsClienteSnapshot = z.infer<typeof OsClienteSnapshotSchema>;

export const OrdemServicoCreateSchema = z.object({
  orcamentoId: z.string().optional().nullable(),
  orcamentoCodigo: z.string().optional().nullable(),
  orcamentoItemId: z.string().optional().nullable(),
  marcarOrcamentoConvertido: z.boolean().default(true),
  cliente: OsClienteSnapshotSchema,
  vendedorNome: z.string().trim().min(1).default("Atendimento Comercial"),
  tituloServico: z.string().trim().min(2, "Informe o título do serviço."),
  tipoOrcamentoNome: z.string().trim().default("Produção Gráfica"),
  quantidade: z.number().finite().positive().default(1),
  unidadeComercial: z.string().trim().default("Un"),
  prazoEntrega: z.string().min(4),
  modalidadeEntrega: z.string().trim().min(2).default("Retirada no Balcão"),
  localEntrega: z.string().optional().nullable(),
  etapaKanban: OsEtapaKanbanEnum.default("aguardando_arte"),
  statusArte: OsStatusArteEnum.default("pendente"),
  bloquearProducaoSemSinal: z.boolean().default(false),
  condicaoPagamento: CondicaoPagamentoEnum.default("sinal_50_50"),
  condicaoPagamentoTexto: z.string().default("PIX (50% sinal + 50% entrega)"),
  formaPagamentoPrevista: FormaPagamentoOrcamentoEnum.default("Pix"),
  valorTotal: z.number().finite().nonnegative(),
  valorEntradaPrevisto: z.number().finite().nonnegative().default(0),
  instrucoesTecnicas: z.string().optional().nullable(),
  checklist: z.array(OsChecklistItemSchema).default([]),
  snapshotProducao: OsSnapshotProducaoSchema.default({
    itens: [],
    planos: [],
    roteiro: [],
    insumosExtras: [],
  }),
  pagamentos: z.array(OsPagamentoInputSchema).default([]),
});
export type OrdemServicoCreatePayload = z.infer<typeof OrdemServicoCreateSchema>;

export const OrdemServicoPatchSchema = z.object({
  etapaKanban: OsEtapaKanbanEnum.optional(),
  statusArte: OsStatusArteEnum.optional(),
  bloquearProducaoSemSinal: z.boolean().optional(),
  alertaNegocioPerdido: z.boolean().optional(),
  vendedorNome: z.string().trim().min(1).max(160).optional(),
  prazoEntrega: z.string().optional(),
  modalidadeEntrega: z.string().optional(),
  localEntrega: z.string().nullable().optional(),
  instrucoesTecnicas: z.string().nullable().optional(),
  checklist: z.array(OsChecklistItemSchema).optional(),
  snapshotProducao: OsSnapshotProducaoSchema.optional(),
  vincularSubstrato: z
    .object({
      planoId: z.string().min(1),
      substratoId: z.string().uuid("ID de substrato inválido."),
      substratoNome: z.string().trim().min(1).optional(),
      substratoVariationId: z.string().nullable().optional(),
    })
    .optional(),
  ordemColuna: z.number().int().min(0).optional(),
  forcarSemSinal: z.boolean().optional(),
  ativo: z.boolean().optional(),
});
export type OrdemServicoPatchPayload = z.infer<typeof OrdemServicoPatchSchema>;

export const ETAPAS_PRODUCAO_EXIGEM_SINAL: ReadonlySet<OsEtapaKanban> = new Set([
  "pre_impressao",
  "impressao_corte",
  "acabamento",
  "pronto",
  "entregue",
]);

export function validateKanbanTransition(params: {
  nextEtapa: OsEtapaKanban;
  bloquearProducaoSemSinal: boolean;
  totalPagoBruto: number;
  valorTotal: number;
  forcarSemSinal?: boolean;
}): { allowed: true } | { allowed: false; reason: string } {
  if (
    params.bloquearProducaoSemSinal &&
    !params.forcarSemSinal &&
    ETAPAS_PRODUCAO_EXIGEM_SINAL.has(params.nextEtapa) &&
    params.valorTotal > 0 &&
    params.totalPagoBruto <= 0
  ) {
    return {
      allowed: false,
      reason:
        "Trava ativa nesta O.S.: registre o pagamento do sinal antes de liberar para Pré-Impressão / Produção.",
    };
  }
  return { allowed: true };
}
