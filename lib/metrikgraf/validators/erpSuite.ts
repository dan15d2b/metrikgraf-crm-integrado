import { z } from "zod";

export const UserRoleEnum = z.enum(["admin", "orcamentista", "producao", "financeiro"]);
export type UserRole = z.infer<typeof UserRoleEnum>;

export const FiscalProvedorEnum = z.enum(["sefaz_a1_direto", "focus_nfe", "plugnotas"]);
export type FiscalProvedor = z.infer<typeof FiscalProvedorEnum>;

export const BoletoProvedorEnum = z.enum([
  "boleto_homologacao_local",
  "asaas",
  "cora",
  "banco_inter",
  "efi",
]);
export type BoletoProvedor = z.infer<typeof BoletoProvedorEnum>;

export const FornecedorSchema = z.object({
  id: z.string().optional(),
  tipo_pessoa: z.enum(["PF", "PJ"]).default("PJ"),
  nome_razao: z.string().trim().min(2),
  nome_fantasia: z.string().trim().nullable().optional().default(null),
  cpf_cnpj: z.string().trim().nullable().optional().default(null),
  inscricao_estadual: z.string().trim().nullable().optional().default(null),
  categoria_principal: z.string().trim().default("papel"),
  contato_nome: z.string().trim().nullable().optional().default(null),
  telefone_whatsapp: z.string().trim().default(""),
  email: z.string().trim().nullable().optional().default(null),
  endereco_completo: z.string().trim().nullable().optional().default(null),
  prazo_pagamento_padrao: z.string().trim().default("30 dias"),
  observacoes: z.string().trim().nullable().optional().default(null),
  ativo: z.boolean().default(true),
});
export type FornecedorRecord = z.infer<typeof FornecedorSchema> & { id: string };

export const InsumoEstoqueSchema = z.object({
  id: z.string().optional(),
  codigo: z.string().trim().min(1),
  nome: z.string().trim().min(2),
  categoria: z.string().trim().default("insumo_geral"),
  unidade: z.string().trim().default("un"),
  estoque_atual: z.number().finite().default(0),
  estoque_minimo: z.number().finite().min(0).default(0),
  custo_unitario: z.number().finite().min(0).default(0),
  fornecedor_padrao_id: z.string().nullable().optional().default(null),
  origem_importacao: z.string().nullable().optional().default(null),
  ativo: z.boolean().default(true),
});
export type InsumoEstoqueRecord = z.infer<typeof InsumoEstoqueSchema> & { id: string };

export const RetalhoEstoqueSchema = z.object({
  id: z.string().optional(),
  substrato_id: z.string().nullable().optional().default(null),
  os_origem_id: z.string().nullable().optional().default(null),
  codigo_etiqueta: z.string().trim().min(1),
  nome_material: z.string().trim().min(2),
  formato_tipo: z.enum(["folha", "chapa", "bobina", "barra"]).default("chapa"),
  largura_cm: z.number().finite().nonnegative().default(0),
  altura_cm: z.number().finite().nonnegative().default(0),
  comprimento_cm: z.number().finite().nonnegative().default(0),
  area_m2: z.number().finite().nonnegative().default(0),
  quantidade: z.number().int().min(1).default(1),
  localizacao_fisica: z.string().trim().nullable().optional().default(null),
  status: z.enum(["disponivel", "reservado", "consumido", "descartado"]).default("disponivel"),
  observacao: z.string().trim().nullable().optional().default(null),
  criado_em: z.string().optional(),
});
export type RetalhoEstoqueRecord = z.infer<typeof RetalhoEstoqueSchema> & { id: string };

export interface EstoqueMovimentacaoRecord {
  id: string;
  entidade_tipo: "substrato" | "insumo" | "retalho";
  entidade_id: string;
  variation_id?: string | null;
  item_nome: string;
  tipo: "entrada_compra" | "baixa_os" | "ajuste_manual" | "geracao_retalho" | "uso_retalho";
  quantidade: number;
  custo_unitario: number;
  os_id?: string | null;
  compra_id?: string | null;
  observacao?: string | null;
  usuario_nome: string;
  criado_em: string;
}

export interface CompraItemRecord {
  id: string;
  entidade_tipo: "substrato" | "insumo";
  entidade_id: string | null;
  variation_id?: string | null;
  descricao: string;
  unidade: string;
  quantidade: number;
  custo_unitario: number;
  subtotal: number;
}

export interface CompraPedidoRecord {
  id: string;
  numero_pedido: string;
  fornecedor_id: string | null;
  fornecedor_nome: string;
  numero_nf?: string | null;
  data_emissao: string;
  data_entrada?: string | null;
  valor_total: number;
  status: "rascunho" | "recebido" | "cancelado";
  atualizou_custo_substrato: boolean;
  gerou_conta_pagar: boolean;
  observacoes?: string | null;
  itens: CompraItemRecord[];
  criado_em: string;
}

export interface FinanceiroLancamentoRecord {
  id: string;
  tipo: "receber" | "pagar";
  origem: "os_pagamento" | "compra" | "rkw_despesa" | "boleto_pdf" | "manual";
  os_id?: string | null;
  os_codigo?: string | null;
  os_pagamento_id?: string | null;
  compra_id?: string | null;
  rkw_despesa_id?: string | null;
  competencia_mes?: string | null;
  fornecedor_id?: string | null;
  cliente_id?: string | null;
  entidade_nome?: string | null;
  entidade_cnpj?: string | null;
  descricao: string;
  categoria: string;
  forma_pagamento: string;
  valor_bruto: number;
  taxa_pct: number;
  valor_liquido: number;
  data_emissao: string;
  data_vencimento: string;
  pago_em?: string | null;
  status: "pendente" | "pago" | "cancelado";
  linha_digitavel?: string | null;
  codigo_barras?: string | null;
  banco_nome?: string | null;
  pdf_nome_arquivo?: string | null;
  pdf_base64?: string | null;
  observacoes?: string | null;
  conta_id?: string | null;
  plano_conta_id?: string | null;
  conciliado?: boolean;
  conciliado_em?: string | null;
  criado_em: string;
}

export interface TenantEmpresaConfig {
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  cnae: string;
  regimeTributario: "simples_nacional" | "lucro_presumido" | "mei" | "lucro_real";
  telefoneWhatsapp: string;
  emailComercial: string;
  enderecoCompleto: string;
  cidade: string;
  uf: string;
  cep: string;
  logoUrl: string | null;
  alertaVencimentoDias: number;
  exigirLogin: boolean;
}

export interface TenantIntegracoesConfig {
  fiscalProvedor: FiscalProvedor;
  fiscalAmbiente: "homologacao" | "producao";
  fiscalApiToken: string;
  sefazUf: string;
  sefazSerieNfe: number;
  sefazProximoNumeroNfe: number;
  nfseSerie: string;
  nfseProximoNumero: number;
  nfseCodigoServicoPadrao: string;
  nfseAliquotaIssPct: number;
  certificadoA1Nome: string | null;
  certificadoA1Validade: string | null;
  certificadoA1Base64: string | null;
  certificadoA1SenhaMasked: string;
  boletoProvedor: BoletoProvedor;
  boletoAmbiente: "homologacao" | "producao";
  boletoApiToken: string;
  boletoClientId: string;
  boletoClientSecretMasked: string;
  boletoMtlsCertB64: string | null;
  boletoMtlsKeyB64: string | null;
  boletoChavePix: string;
  boletoMultaPct: number;
  boletoJurosMesPct: number;
}

export interface UsuarioErpRecord {
  id: string;
  nome: string;
  email: string;
  perfil: UserRole;
  comissao_pct: number;
  base_comissao: "venda_liquida" | "venda_bruta" | "lucro_liquido";
  tema_ui: string;
  ativo: boolean;
  senha?: string;
}

export type TipoDocumentoFiscal = "nfe" | "nfse" | "boleto";

export interface DocumentoFiscalCobrancaRecord {
  id: string;
  tipo_documento: TipoDocumentoFiscal;
  os_id?: string | null;
  os_codigo?: string | null;
  financeiro_lancamento_id?: string | null;
  cliente_id?: string | null;
  cliente_nome: string;
  cliente_documento?: string | null;
  cliente_endereco?: string | null;
  cliente_ie?: string | null;
  cliente_im?: string | null;
  provedor: string;
  ambiente: "homologacao" | "producao";
  numero: number;
  serie: string;
  chave_acesso?: string | null;
  protocolo?: string | null;
  linha_digitavel?: string | null;
  codigo_barras?: string | null;
  pix_copia_cola?: string | null;
  valor_total: number;
  data_vencimento?: string | null;
  ncm?: string | null;
  cfop?: string | null;
  codigo_servico?: string | null;
  descricao_itens: string;
  status: "homologacao_emitida" | "autorizada" | "processando" | "rejeitada" | "cancelada";
  xml_conteudo?: string | null;
  mensagem_retorno: string;
  emitido_por: string;
  criado_em: string;
}
