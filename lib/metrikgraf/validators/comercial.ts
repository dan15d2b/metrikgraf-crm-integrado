import { z } from "zod";
import {
  AdesivoConfigSchema,
  BannerConfigSchema,
  BlocoCapaContracapaConfigSchema,
  BobinaNestingConfigSchema,
  ChapaAcmConfigSchema,
  CorteChapaConfigSchema,
  EditorialConfigSchema,
  EstruturaMetalonConfigSchema,
  FitaDuplaFaceConfigSchema,
  LonaIlhosConfigSchema,
  SobraAcabamentoConfigSchema,
} from "@/lib/metrikgraf/validators/orcamentos";

export const TipoPessoaEnum = z.enum(["PF", "PJ"]);
export const GrupoClienteEnum = z.enum(["empresa", "governo", "cliente_final"]);

export type GrupoClienteId = z.infer<typeof GrupoClienteEnum>;

export const GRUPO_CLIENTE_OPTIONS: Array<{
  id: GrupoClienteId;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    id: "empresa",
    label: "Empresas",
    shortLabel: "Empresa",
    desc: "Comércios, indústrias, agências e escritórios privados",
  },
  {
    id: "governo",
    label: "Órgãos Governamentais",
    shortLabel: "Órgão Gov.",
    desc: "Licitações, prefeituras, ministérios, autarquias e estatais",
  },
  {
    id: "cliente_final",
    label: "Clientes Finais",
    shortLabel: "Cliente Final",
    desc: "Pessoas físicas / atendimento direto ao consumidor",
  },
];

export function onlyDigits(value: string | null | undefined): string {
  return String(value ?? "").replace(/\D/g, "");
}

export function formatCpfCnpj(value: string | null | undefined): string {
  const digits = onlyDigits(value);
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
  }
  return value?.trim() ?? "";
}

export function formatTelefoneBR(value: string | null | undefined): string {
  const digits = onlyDigits(value);
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  return value?.trim() ?? "";
}

export function isValidCpfDigits(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  if (rem !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(digits[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10) rem = 0;
  return rem === Number(digits[10]);
}

export function isValidCnpjDigits(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (len: number, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * weights[i]!;
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const d1 = calc(12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  if (d1 !== Number(digits[12])) return false;
  const d2 = calc(13, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d2 === Number(digits[13]);
}

const optionalTrimmedString = z
  .string()
  .trim()
  .max(255)
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));

export const ClienteSchema = z
  .object({
    tipo_pessoa: TipoPessoaEnum.default("PJ"),
    grupo_cliente: GrupoClienteEnum.default("empresa"),
    nome_razao: z.string().trim().min(2, "Nome / Razão Social é obrigatório").max(180),
    nome_fantasia: optionalTrimmedString,
    cpf_cnpj: optionalTrimmedString.transform((v) => (v ? formatCpfCnpj(v) : null)),
    inscricao_estadual: optionalTrimmedString,
    inscricao_municipal: optionalTrimmedString,
    telefone_empresa: optionalTrimmedString.transform((v) => (v ? formatTelefoneBR(v) : null)),
    solicitante_nome: optionalTrimmedString,
    telefone_solicitante: z
      .string()
      .trim()
      .min(8, "Telefone/WhatsApp do solicitante é obrigatório (mín. 8 dígitos)")
      .max(40)
      .transform((v) => formatTelefoneBR(v))
      .refine((v) => onlyDigits(v).length >= 8, "Informe um telefone/WhatsApp válido para o solicitante"),
    endereco_completo: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    ativo: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const docDigits = onlyDigits(data.cpf_cnpj);
    if (!docDigits) return;
    if (data.tipo_pessoa === "PF") {
      if (docDigits.length !== 11 || !isValidCpfDigits(docDigits)) {
        ctx.addIssue({
          code: "custom",
          path: ["cpf_cnpj"],
          message: "CPF inválido. Informe 11 dígitos válidos ou deixe em branco.",
        });
      }
    } else if (docDigits.length !== 14 || !isValidCnpjDigits(docDigits)) {
      ctx.addIssue({
        code: "custom",
        path: ["cpf_cnpj"],
        message: "CNPJ inválido. Informe 14 dígitos válidos ou deixe em branco.",
      });
    }
  });

export const PlanoTemplateItemSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  aplicacao: z.enum(["grafico", "comunicacao_visual", "editorial", "fachada", "personalizado"]).default("grafico"),
  largura_mm: z.number().finite().min(0).max(50000).default(210),
  altura_mm: z.number().finite().min(0).max(50000).default(297),
  paginas: z.number().int().min(1).max(2000).optional(),
  cores: z.string().trim().max(40).default("4x4"),
  familia_maquina: z.string().trim().max(80).default("digital_folha"),
  familia_substrato: z.string().trim().max(80).default("papeis"),
  maquina_codigo: z.string().trim().max(100).nullable().optional().default(null),
  maquina_nome: z.string().trim().max(160).nullable().optional().default(null),
  densidade_modo_id: z.string().trim().max(80).nullable().optional(),
  substrato_perfil_key: z.string().trim().max(120).nullable().optional(),
  substrato_especificacao: z.string().trim().max(120).nullable().optional(),
  substrato_codigo: z.string().trim().max(100).nullable().optional().default(null),
  substrato_nome: z.string().trim().max(160).nullable().optional().default(null),
  observacoes: z.string().trim().max(300).optional().default(""),
});

export const TabelaPrecoQtdItemSchema = z.object({
  quantidade: z.number().finite().min(1),
  preco_total: z.number().finite().min(0),
});
export type TabelaPrecoQtdItem = z.infer<typeof TabelaPrecoQtdItemSchema>;

export const AcabamentoReceitaItemSchema = z.object({
  tipo: z.enum(["cadastrado", "terceirizado"]).default("cadastrado"),
  acabamento_codigo: z.string().trim().max(120).nullable().optional().default(null),
  nome: z.string().trim().min(2, "Nome do acabamento é obrigatório").max(160),
  unidade_calculo: z.string().trim().max(40).default("unidade"),
  custo_manual: z.number().finite().min(0).default(0),
  fornecedor_obs: z.string().trim().max(180).optional().default(""),
});

export type AcabamentoReceitaItem = z.infer<typeof AcabamentoReceitaItemSchema>;

const AcabamentoReceitaCompatSchema = z
  .union([z.string().trim().min(1).max(160), AcabamentoReceitaItemSchema])
  .transform((val): AcabamentoReceitaItem => {
    if (typeof val === "string") {
      return {
        tipo: "cadastrado",
        acabamento_codigo: null,
        nome: val,
        unidade_calculo: "unidade",
        custo_manual: 0,
        fornecedor_obs: "",
      };
    }
    return val;
  });

export const ProdutoTemplateSchema = z
  .object({
    nome: z.string().trim().min(2, "Nome do produto / template é obrigatório").max(160),
    codigo: z.string().trim().max(80).optional(),
    categoria: z.string().trim().max(80).optional(),
    sangria_padrao_mm: z.number().finite().min(0).max(100).default(3),
    exige_paginas: z.boolean().default(false),
    exige_vias: z.boolean().default(false),
    trava_fibra: z.boolean().default(false),
    motor_calculo: z.string().trim().max(40).optional(),
    processo_impressao: z.string().trim().max(40).optional(),
    num_vias_padrao: z.number().int().min(1).max(20).optional(),
    folhas_por_bloco_padrao: z.number().int().min(1).max(500).optional(),
    paginas_por_caderno: z.number().int().min(4).max(64).optional(),
    margem_padrao_pct: z.number().finite().min(0).max(95).nullable().optional(),
    impostos_padrao_pct: z.number().finite().min(0).max(95).nullable().optional(),
    planos_padrao_json: z.array(PlanoTemplateItemSchema).default([]),
    acabamentos_comuns_json: z.array(AcabamentoReceitaCompatSchema).default([]),
    materiais_mais_usados_keys: z.array(z.string().trim().max(160)).max(60).optional(),
    sobra_acabamento_padrao: SobraAcabamentoConfigSchema.nullable().optional(),
    bobina_nesting_padrao: BobinaNestingConfigSchema.nullable().optional(),
    corte_chapa_padrao: CorteChapaConfigSchema.nullable().optional(),
    chapa_modo_cobranca_padrao: z.enum(["auto", "fracao_m2", "chapa_inteira"]).optional(),
    metalon_config_padrao: EstruturaMetalonConfigSchema.nullable().optional(),
    bloco_capa_contracapa_padrao: BlocoCapaContracapaConfigSchema.nullable().optional(),
    banner_config: BannerConfigSchema.nullable().optional(),
    lona_ilhos_config: LonaIlhosConfigSchema.nullable().optional(),
    adesivo_config: AdesivoConfigSchema.nullable().optional(),
    fita_dupla_face_config: FitaDuplaFaceConfigSchema.nullable().optional(),
    editorial_config: EditorialConfigSchema.nullable().optional(),
    chapa_config: ChapaAcmConfigSchema.nullable().optional(),
    ncm_padrao: z.string().trim().max(16).optional(),
    cfop_padrao: z.string().trim().max(8).optional(),
    csosn_cst_padrao: z.string().trim().max(8).optional(),
    codigo_servico_municipal: z.string().trim().max(24).optional(),
    unidade_padrao: z.string().trim().max(20).optional(),
    valor_minimo_item: z.number().finite().min(0).max(100000).optional(),
    tipo_nota_fiscal: z.enum(["nfe", "nfse", "ambos"]).optional(),
    iss_pct: z.number().finite().min(0).max(50).optional(),
    icms_pct: z.number().finite().min(0).max(50).optional(),
    ipi_pct: z.number().finite().min(0).max(50).optional(),
    aba_padrao_cm: z.number().finite().min(0).max(100).optional(),
    refile_padrao_mm: z.number().finite().min(0).max(100).optional(),
    solda_padrao_cm: z.number().finite().min(0).max(100).optional(),
    observacao_padrao_os: z.string().max(1000).optional(),
    tabela_precos_qtd: z.array(TabelaPrecoQtdItemSchema).max(30).optional(),
    ativo: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const margem = data.margem_padrao_pct ?? 0;
    const imposto = data.impostos_padrao_pct ?? 0;
    if (margem + imposto >= 95) {
      ctx.addIssue({
        code: "custom",
        path: ["margem_padrao_pct"],
        message: "A soma de Margem (%) + Impostos (%) deve ser menor que 95% para preservar o divisor.",
      });
    }
  });

export type ClientePayload = z.infer<typeof ClienteSchema>;
export type PlanoTemplateItem = z.infer<typeof PlanoTemplateItemSchema>;
export type ProdutoTemplatePayload = z.infer<typeof ProdutoTemplateSchema>;
