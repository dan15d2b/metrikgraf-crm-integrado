import { z } from "zod";

export interface EmpresaGraficaConfig {
  razao_social: string;
  nome_fantasia: string;
  cnpj: string;
  inscricao_estadual: string;
  inscricao_municipal: string;
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
  telefone: string;
  whatsapp: string;
  email: string;
  site: string;
  logo_url: string;
  codigo_servico_nfse: string;
  cfop_padrao: string;
  serie_nfe: string;
  cnae: string;
  localizacao_url?: string;
  horario_funcionamento?: string;
}

export interface PropostaModeloConfig {
  id: string;
  nome: string;
  cabecalho: string;
  rodape: string;
}

export interface OrcamentoGeralConfig {
  validade_padrao_dias: number;
  prazo_padrao_texto: string;
  sangria_padrao_mm: number;
  quebra_padrao_pct: number;
  valor_minimo_orcamento: number;
  modelo_proposta_padrao_id: string;
  texto_email_padrao: string;
  modelos_proposta: PropostaModeloConfig[];
}

export interface FeriadoConfig {
  data: string; // YYYY-MM-DD
  nome: string;
}

export interface OsEstoqueFinConfig {
  baixar_estoque_auto_os: boolean;
  gerar_etapas_auto_os: boolean;
  exigir_aprovacao_arte_os: boolean;
  pasta_producao: string;
  horario_entrega_compras: string;
  instrucoes_compra_xml: string;
  conta_padrao_codigo: string;
  plano_contas_receita_padrao: string;
  plano_contas_despesa_padrao: string;
  juros_atraso_mes_pct: number;
  multa_atraso_pct: number;
  rkw_incluir_folha_funcionarios?: boolean;
  rkw_incluir_imobilizado?: boolean;
  rkw_cenario_ativo?: "real" | "ms1" | "ms2";
  rkw_ms1_pct?: number;
  rkw_ms2_pct?: number;
}

export interface ConfigGeralGe4 {
  empresa_grafica_json: EmpresaGraficaConfig;
  orcamento_config_json: OrcamentoGeralConfig;
  feriados_json: FeriadoConfig[];
  os_estoque_fin_config_json: OsEstoqueFinConfig;
}

export const EmpresaGraficaConfigSchema = z.object({
  razao_social: z.string().trim().max(200).default(""),
  nome_fantasia: z.string().trim().max(160).default(""),
  cnpj: z.string().trim().max(30).default(""),
  inscricao_estadual: z.string().trim().max(40).default(""),
  inscricao_municipal: z.string().trim().max(40).default(""),
  cep: z.string().trim().max(20).default(""),
  logradouro: z.string().trim().max(220).default(""),
  bairro: z.string().trim().max(120).default(""),
  cidade: z.string().trim().max(120).default(""),
  uf: z.string().trim().max(4).default(""),
  telefone: z.string().trim().max(40).default(""),
  whatsapp: z.string().trim().max(40).default(""),
  email: z.string().trim().max(160).default(""),
  site: z.string().trim().max(160).default(""),
  logo_url: z.string().trim().max(500).default(""),
  codigo_servico_nfse: z.string().trim().max(30).default("13.05"),
  cfop_padrao: z.string().trim().max(10).default("5101"),
  serie_nfe: z.string().trim().max(10).default("1"),
  cnae: z.string().trim().max(30).default(""),
  localizacao_url: z.string().trim().max(500).default(""),
  horario_funcionamento: z.string().trim().max(200).default(""),
});

export const PropostaModeloConfigSchema = z.object({
  id: z.string().trim().min(1).max(60),
  nome: z.string().trim().min(1).max(140),
  cabecalho: z.string().max(1500).default(""),
  rodape: z.string().max(2500).default(""),
});

export const OrcamentoGeralConfigSchema = z.object({
  validade_padrao_dias: z.number().int().min(1).max(365).default(15),
  prazo_padrao_texto: z.string().trim().max(240).default("#dias úteis, após aprovação da arte."),
  sangria_padrao_mm: z.number().finite().min(0).max(50).default(3),
  quebra_padrao_pct: z.number().finite().min(0).max(50).default(5),
  valor_minimo_orcamento: z.number().finite().min(0).max(100000).default(0),
  modelo_proposta_padrao_id: z.string().trim().max(60).default("proposta-1"),
  texto_email_padrao: z.string().max(3000).default(""),
  modelos_proposta: z.array(PropostaModeloConfigSchema).max(10).default([]),
});

export const FeriadoConfigSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data do feriado deve estar no formato AAAA-MM-DD."),
  nome: z.string().trim().min(1).max(120),
});

export const OsEstoqueFinConfigSchema = z.object({
  baixar_estoque_auto_os: z.boolean().default(true),
  gerar_etapas_auto_os: z.boolean().default(true),
  exigir_aprovacao_arte_os: z.boolean().default(false),
  pasta_producao: z.string().trim().max(120).default("Producao"),
  horario_entrega_compras: z.string().trim().max(160).default("08:00-12:00 // 13:00 a 18:00hrs"),
  instrucoes_compra_xml: z.string().max(1500).default(""),
  conta_padrao_codigo: z.string().trim().max(20).default("02"),
  plano_contas_receita_padrao: z.string().trim().max(160).default("Vendas de Serviços Gráficos"),
  plano_contas_despesa_padrao: z.string().trim().max(160).default("Compra de Matéria-Prima"),
  juros_atraso_mes_pct: z.number().finite().min(0).max(30).default(2),
  multa_atraso_pct: z.number().finite().min(0).max(30).default(2),
  rkw_incluir_folha_funcionarios: z.boolean().default(true),
  rkw_incluir_imobilizado: z.boolean().default(true),
  rkw_cenario_ativo: z.enum(["real", "ms1", "ms2"]).default("real"),
  rkw_ms1_pct: z.number().finite().min(-80).max(300).default(15),
  rkw_ms2_pct: z.number().finite().min(-80).max(300).default(-10),
});

export const ConfigGeralGe4PatchSchema = z.object({
  empresa_grafica_json: EmpresaGraficaConfigSchema.optional(),
  orcamento_config_json: OrcamentoGeralConfigSchema.optional(),
  feriados_json: z.array(FeriadoConfigSchema).max(200).optional(),
  os_estoque_fin_config_json: OsEstoqueFinConfigSchema.optional(),
});

export const DEFAULT_EMPRESA_GRAFICA_CONFIG: EmpresaGraficaConfig = {
  razao_social: "Contcorte Serviços Gráficos e Comunicação Visual Ltda",
  nome_fantasia: "ContCorte",
  cnpj: "02.047.027/0001-65",
  inscricao_estadual: "0737470400157",
  inscricao_municipal: "",
  cep: "70610-440",
  logradouro: "Q. SIG Quadra 4, 625 Sala 1 e 2",
  bairro: "Zona Industrial",
  cidade: "Brasília",
  uf: "DF",
  telefone: "(61) 3028-1212",
  whatsapp: "(61) 99256-3259",
  email: "contcorte@gmail.com",
  site: "",
  logo_url: "",
  codigo_servico_nfse: "13.05",
  cfop_padrao: "5101",
  serie_nfe: "1",
  cnae: "",
  localizacao_url: "",
  horario_funcionamento: "08:00 às 18:00 (Seg a Sex)",
};

export const DEFAULT_ORCAMENTO_GERAL_CONFIG: OrcamentoGeralConfig = {
  validade_padrao_dias: 15,
  prazo_padrao_texto: "#dias úteis, após aprovação da arte.",
  sangria_padrao_mm: 3,
  quebra_padrao_pct: 5,
  valor_minimo_orcamento: 0,
  modelo_proposta_padrao_id: "proposta-1",
  texto_email_padrao:
    "Prezado(a) @Cont,\n\nSegue anexa nossa proposta comercial referente aos itens solicitados.\nEm caso de dúvidas não deixe de nos contactar.\n\nAtenciosamente,\nContCorte",
  modelos_proposta: [
    {
      id: "proposta-1",
      nome: "Proposta 1 — Pix / Dinheiro (50% + 50%)",
      cabecalho: "Apresentamos a seguir nossa proposta comercial referente aos itens solicitados.",
      rodape:
        "- Validade da proposta: @VP dias\n- Prazo de entrega: #dias úteis, após aprovação da arte.\n- Forma de pagamento: Dinheiro ou Pix.\n- Condição de pagamento: 50% de entrada e 50% na retirada.",
    },
    {
      id: "proposta-2",
      nome: "Proposta 2 — Cartão de Crédito à Vista",
      cabecalho: "Apresentamos a seguir nossa proposta comercial referente aos itens solicitados.",
      rodape:
        "- Validade da proposta: @VP dias\n- Prazo de entrega: #dias úteis, após aprovação da arte.\n- Forma de pagamento: Cartão de crédito à vista (para parcelas consulte condições).\n- Condição de pagamento: Valor integral no ato do pedido.",
    },
    {
      id: "proposta-3",
      nome: "Proposta 3 — Faturado / Boleto PJ",
      cabecalho: "Apresentamos a seguir nossa proposta comercial referente aos itens solicitados.",
      rodape:
        "- Validade da proposta: @VP dias\n- Prazo de entrega: #dias úteis, após aprovação da arte.\n- Forma de pagamento: Boleto bancário sujeito à análise cadastral.\n- Frete e instalação conforme especificado nos itens.",
    },
  ],
};

export const DEFAULT_FERIADOS_CONFIG: FeriadoConfig[] = [
  { data: "2026-01-01", nome: "Ano Novo" },
  { data: "2026-02-17", nome: "Carnaval" },
  { data: "2026-04-03", nome: "Sexta-feira Santa" },
  { data: "2026-04-21", nome: "Tiradentes / Aniversário de Brasília" },
  { data: "2026-05-01", nome: "Dia do Trabalho" },
  { data: "2026-06-04", nome: "Corpus Christi" },
  { data: "2026-09-07", nome: "Independência do Brasil" },
  { data: "2026-10-12", nome: "Nossa Senhora Aparecida" },
  { data: "2026-11-02", nome: "Finados" },
  { data: "2026-11-15", nome: "Proclamação da República" },
  { data: "2026-11-20", nome: "Consciência Negra" },
  { data: "2026-11-30", nome: "Dia do Evangélico (DF)" },
  { data: "2026-12-25", nome: "Natal" },
  { data: "2027-01-01", nome: "Ano Novo" },
  { data: "2027-02-09", nome: "Carnaval" },
  { data: "2027-03-26", nome: "Sexta-feira Santa" },
  { data: "2027-04-21", nome: "Tiradentes / Aniversário de Brasília" },
  { data: "2027-05-01", nome: "Dia do Trabalho" },
  { data: "2027-05-27", nome: "Corpus Christi" },
  { data: "2027-09-07", nome: "Independência do Brasil" },
  { data: "2027-10-12", nome: "Nossa Senhora Aparecida" },
  { data: "2027-11-02", nome: "Finados" },
  { data: "2027-11-15", nome: "Proclamação da República" },
  { data: "2027-11-20", nome: "Consciência Negra" },
  { data: "2027-11-30", nome: "Dia do Evangélico (DF)" },
  { data: "2027-12-25", nome: "Natal" },
];

export const DEFAULT_OS_ESTOQUE_FIN_CONFIG: OsEstoqueFinConfig = {
  baixar_estoque_auto_os: true,
  gerar_etapas_auto_os: true,
  exigir_aprovacao_arte_os: false,
  pasta_producao: "Producao",
  horario_entrega_compras: "08:00-12:00 // 13:00 a 18:00hrs",
  instrucoes_compra_xml:
    "1) Enviar XML e PDF da NFe para o endereço: contcorte@gmail.com\n2) Horário de Entrega: 08:00-12:00 // 13:00 a 18:00hrs",
  conta_padrao_codigo: "02",
  plano_contas_receita_padrao: "Vendas de Serviços Gráficos",
  plano_contas_despesa_padrao: "Compra de Matéria-Prima",
  juros_atraso_mes_pct: 2,
  multa_atraso_pct: 2,
  rkw_incluir_folha_funcionarios: true,
  rkw_incluir_imobilizado: true,
  rkw_cenario_ativo: "real",
  rkw_ms1_pct: 15,
  rkw_ms2_pct: -10,
};

export const DEFAULT_CONFIG_GERAL_GE4: ConfigGeralGe4 = {
  empresa_grafica_json: DEFAULT_EMPRESA_GRAFICA_CONFIG,
  orcamento_config_json: DEFAULT_ORCAMENTO_GERAL_CONFIG,
  feriados_json: DEFAULT_FERIADOS_CONFIG,
  os_estoque_fin_config_json: DEFAULT_OS_ESTOQUE_FIN_CONFIG,
};

export function normalizeConfigGeralGe4(raw?: {
  empresa_grafica_json?: unknown;
  orcamento_config_json?: unknown;
  feriados_json?: unknown;
  os_estoque_fin_config_json?: unknown;
}): ConfigGeralGe4 {
  const empRaw =
    raw?.empresa_grafica_json && typeof raw.empresa_grafica_json === "object"
      ? (raw.empresa_grafica_json as Partial<EmpresaGraficaConfig>)
      : {};
  const orcRaw =
    raw?.orcamento_config_json && typeof raw.orcamento_config_json === "object"
      ? (raw.orcamento_config_json as Partial<OrcamentoGeralConfig>)
      : {};
  const osRaw =
    raw?.os_estoque_fin_config_json && typeof raw.os_estoque_fin_config_json === "object"
      ? (raw.os_estoque_fin_config_json as Partial<OsEstoqueFinConfig>)
      : {};
  const ferRaw = Array.isArray(raw?.feriados_json)
    ? (raw.feriados_json as FeriadoConfig[]).filter(
        (f) => f && typeof f.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f.data) && typeof f.nome === "string",
      )
    : [];

  return {
    empresa_grafica_json: {
      ...DEFAULT_EMPRESA_GRAFICA_CONFIG,
      ...empRaw,
    },
    orcamento_config_json: {
      ...DEFAULT_ORCAMENTO_GERAL_CONFIG,
      ...orcRaw,
      modelos_proposta:
        Array.isArray(orcRaw.modelos_proposta) && orcRaw.modelos_proposta.length > 0
          ? orcRaw.modelos_proposta
          : DEFAULT_ORCAMENTO_GERAL_CONFIG.modelos_proposta,
    },
    feriados_json: ferRaw.length > 0 ? ferRaw : DEFAULT_FERIADOS_CONFIG,
    os_estoque_fin_config_json: {
      ...DEFAULT_OS_ESTOQUE_FIN_CONFIG,
      ...osRaw,
    },
  };
}

export function formatEmpresaEnderecoCompleto(emp: EmpresaGraficaConfig): string {
  const partes = [
    emp.logradouro,
    emp.bairro,
    emp.cidade && emp.uf ? `${emp.cidade}/${emp.uf}` : emp.cidade || emp.uf,
    emp.cep ? `CEP ${emp.cep}` : "",
  ].filter((p) => p && p.trim().length > 0);
  return partes.join(" — ");
}

/**
 * Substitui marcadores clássicos de proposta:
 * - `@VP` -> validade em dias
 * - `@Cont` -> nome do contato / cliente
 * - `#dias` -> quantidade de dias úteis (ex.: "3 dias")
 */
export function renderPropostaTemplate(
  texto: string,
  vars: {
    validadeDias?: number;
    contatoNome?: string;
    prazoDiasUteis?: number;
  },
): string {
  const vp = String(Math.max(1, vars.validadeDias ?? 15));
  const cont = (vars.contatoNome ?? "").trim() || "Cliente";
  const dias = String(Math.max(1, vars.prazoDiasUteis ?? 3));
  return texto
    .replace(/@VP\b/gi, vp)
    .replace(/@Cont\b/gi, cont)
    .replace(/#dias\b/gi, `${dias} dias`);
}

/**
 * Calcula a data prevista de entrega somando `diasUteis` à data base (`YYYY-MM-DD` ou Date),
 * pulando sábados, domingos e todos os feriados cadastrados em `feriados`.
 */
export function calcularDataEntregaDiasUteis(
  dataBase: Date | string,
  diasUteis: number,
  feriados: FeriadoConfig[] = [],
): string {
  const holidaySet = new Set(feriados.map((f) => f.data));
  const base =
    typeof dataBase === "string"
      ? new Date(dataBase.length === 10 ? `${dataBase}T12:00:00Z` : dataBase)
      : new Date(dataBase.getTime());

  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }

  const cursor = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 12, 0, 0));
  const targetDays = Math.max(0, Math.round(diasUteis));

  let added = 0;
  let guard = 0;
  while (added < targetDays && guard < 400) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
    const dow = cursor.getUTCDay(); // 0=Dom, 6=Sab
    const iso = cursor.toISOString().slice(0, 10);
    if (dow === 0 || dow === 6) continue;
    if (holidaySet.has(iso)) continue;
    added += 1;
  }

  return cursor.toISOString().slice(0, 10);
}
