import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { audit } from "@/lib/audit";
import {
  assertOrgRecordExists,
  isUuid,
  RepoError,
} from "@/lib/metrikgraf/cadastros/repo";
import {
  addMonthsClampIso,
  calcularMiniDre,
  calcularResumoFinanceiro,
  calcularSaldosPorConta,
  round2,
  type FinanceiroContaSaldoInput,
  type FinanceiroResumoCalculado,
  type MiniDreLinhaCategoria,
  type MiniDreResumo,
} from "@/lib/metrikgraf/financeiro/calculos";
import type {
  DocumentoFiscalCobrancaRecord,
  FinanceiroLancamentoRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

export {
  addMonthsClampIso,
  calcularMiniDre,
  calcularResumoFinanceiro,
  calcularSaldosPorConta,
  type FinanceiroContaSaldoInput,
  type FinanceiroResumoCalculado,
  type MiniDreLinhaCategoria,
  type MiniDreResumo,
};

function throwPgError(error: { code?: string; message?: string }, context: string): never {
  if (error.code === "23505") {
    throw new RepoError("conflict", "Lançamento duplicado detectado.", 409);
  }
  if (error.code === "23503") {
    throw new RepoError("conflict", "Referência vinculada não encontrada na organização.", 409);
  }
  throw new RepoError("internal_error", `${context}: ${error.message ?? "erro desconhecido"}`, 500);
}

export function mapFinanceiroLancamentoRow(
  r: Record<string, unknown>,
): FinanceiroLancamentoRecord {
  const tipo = String(r.tipo ?? "pagar") === "receber" ? "receber" : "pagar";
  const origRaw = String(r.origem ?? "manual");
  const origem =
    origRaw === "os_pagamento" ||
    origRaw === "compra" ||
    origRaw === "rkw_despesa" ||
    origRaw === "boleto_pdf"
      ? origRaw
      : ("manual" as const);
  const stRaw = String(r.status ?? "pendente");
  const status =
    stRaw === "pago" || stRaw === "cancelado" ? stRaw : ("pendente" as const);
  const createdRaw = r.created_at ?? r.criado_em;

  return {
    id: String(r.id),
    tipo,
    origem,
    os_id: r.os_id ? String(r.os_id) : null,
    os_codigo: r.os_codigo ? String(r.os_codigo) : null,
    os_pagamento_id: r.os_pagamento_id ? String(r.os_pagamento_id) : null,
    compra_id: r.compra_id ? String(r.compra_id) : null,
    rkw_despesa_id: r.rkw_despesa_id ? String(r.rkw_despesa_id) : null,
    competencia_mes: r.competencia_mes ? String(r.competencia_mes) : null,
    fornecedor_id: r.fornecedor_id ? String(r.fornecedor_id) : null,
    cliente_id: r.contact_id
      ? String(r.contact_id)
      : r.company_id
        ? String(r.company_id)
        : null,
    entidade_nome: r.entidade_nome ? String(r.entidade_nome) : null,
    entidade_cnpj: r.entidade_cnpj ? String(r.entidade_cnpj) : null,
    descricao: String(r.descricao ?? "Lançamento Financeiro"),
    categoria: String(r.categoria ?? "Operacional"),
    forma_pagamento: String(r.forma_pagamento ?? "Boleto"),
    valor_bruto: Number(r.valor_bruto ?? 0),
    taxa_pct: Number(r.taxa_pct ?? 0),
    valor_liquido: Number(r.valor_liquido ?? r.valor_bruto ?? 0),
    data_emissao: r.data_emissao
      ? String(r.data_emissao).slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    data_vencimento: r.data_vencimento
      ? String(r.data_vencimento).slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    pago_em: r.pago_em ? new Date(String(r.pago_em)).toISOString() : null,
    status,
    linha_digitavel: r.linha_digitavel ? String(r.linha_digitavel) : null,
    codigo_barras: r.codigo_barras ? String(r.codigo_barras) : null,
    banco_nome: r.banco_nome ? String(r.banco_nome) : null,
    pdf_nome_arquivo: r.pdf_nome_arquivo ? String(r.pdf_nome_arquivo) : null,
    pdf_base64: r.pdf_base64 ? String(r.pdf_base64) : null,
    observacoes: r.observacoes ? String(r.observacoes) : null,
    conta_id: r.conta_id ? String(r.conta_id) : null,
    plano_conta_id: r.plano_conta_id ? String(r.plano_conta_id) : null,
    conciliado: Boolean(r.conciliado),
    conciliado_em: r.conciliado_em ? new Date(String(r.conciliado_em)).toISOString() : null,
    criado_em: createdRaw ? new Date(String(createdRaw)).toISOString() : new Date().toISOString(),
  };
}

export function mapDocumentoFiscalRow(
  r: Record<string, unknown>,
): DocumentoFiscalCobrancaRecord {
  const tipoRaw = String(r.tipo_documento ?? "nfe");
  const tipo = tipoRaw === "nfse" || tipoRaw === "boleto" ? tipoRaw : ("nfe" as const);
  const env = String(r.ambiente ?? "homologacao") === "producao" ? "producao" : "homologacao";
  const stRaw = String(r.status ?? "homologacao_emitida");
  const status =
    stRaw === "autorizada" ||
    stRaw === "processando" ||
    stRaw === "rejeitada" ||
    stRaw === "cancelada"
      ? stRaw
      : ("homologacao_emitida" as const);
  const createdRaw = r.created_at ?? r.criado_em;

  return {
    id: String(r.id),
    tipo_documento: tipo,
    os_id: r.os_id ? String(r.os_id) : null,
    os_codigo: r.os_codigo ? String(r.os_codigo) : null,
    financeiro_lancamento_id: r.financeiro_lancamento_id
      ? String(r.financeiro_lancamento_id)
      : null,
    cliente_id: r.contact_id
      ? String(r.contact_id)
      : r.company_id
        ? String(r.company_id)
        : r.cliente_id
          ? String(r.cliente_id)
          : null,
    cliente_nome: String(r.cliente_nome ?? ""),
    cliente_documento: r.cliente_documento ? String(r.cliente_documento) : null,
    cliente_endereco: r.cliente_endereco ? String(r.cliente_endereco) : null,
    cliente_ie: r.cliente_ie ? String(r.cliente_ie) : null,
    cliente_im: r.cliente_im ? String(r.cliente_im) : null,
    provedor: String(r.provedor ?? "sefaz_a1_direto"),
    ambiente: env,
    numero: Number(r.numero ?? 1),
    serie: String(r.serie ?? "1"),
    chave_acesso: r.chave_acesso ? String(r.chave_acesso) : null,
    protocolo: r.protocolo ? String(r.protocolo) : null,
    linha_digitavel: r.linha_digitavel ? String(r.linha_digitavel) : null,
    codigo_barras: r.codigo_barras ? String(r.codigo_barras) : null,
    pix_copia_cola: r.pix_copia_cola ? String(r.pix_copia_cola) : null,
    valor_total: Number(r.valor_total ?? 0),
    data_vencimento: r.data_vencimento ? String(r.data_vencimento).slice(0, 10) : null,
    ncm: r.ncm ? String(r.ncm) : null,
    cfop: r.cfop ? String(r.cfop) : null,
    codigo_servico: r.codigo_servico ? String(r.codigo_servico) : null,
    descricao_itens: String(r.descricao_itens ?? ""),
    status,
    xml_conteudo: r.xml_conteudo ? String(r.xml_conteudo) : null,
    mensagem_retorno: String(r.mensagem_retorno ?? ""),
    emitido_por: String(r.emitido_por ?? "Sistema"),
    criado_em: createdRaw ? new Date(String(createdRaw)).toISOString() : new Date().toISOString(),
  };
}

const FINANCEIRO_LIST_COLUMNS =
  "id, organization_id, tipo, origem, os_id, os_pagamento_id, compra_id, rkw_despesa_id, competencia_mes, fornecedor_id, contact_id, company_id, entidade_nome, entidade_cnpj, descricao, categoria, forma_pagamento, valor_bruto, taxa_pct, valor_liquido, data_emissao, data_vencimento, pago_em, status, linha_digitavel, codigo_barras, banco_nome, pdf_nome_arquivo, observacoes, conta_id, plano_conta_id, conciliado, conciliado_em, created_at, updated_at";

export async function listarFinanceiroOrg(
  supabase: SupabaseClient,
  orgId: string,
): Promise<{
  lancamentos: FinanceiroLancamentoRecord[];
  documentos: DocumentoFiscalCobrancaRecord[];
  alertaVencimentoDias: number;
  saldoInicialContas: number;
  saldosPorConta: Record<string, number>;
  resumo: FinanceiroResumoCalculado;
}> {
  const [lancRes, docRes, cfgRes, osRes, contasRes] = await Promise.all([
    supabase
      .from("mg_financeiro_lancamentos")
      .select(FINANCEIRO_LIST_COLUMNS)
      .eq("organization_id", orgId)
      // status DESC garante 'pendente' primeiro (nunca cortado por histórico antigo),
      // seguido dos 'pago' mais recentes e por fim 'cancelado'.
      .order("status", { ascending: false })
      .order("data_vencimento", { ascending: false })
      .limit(2000),
    supabase
      .from("mg_documentos_fiscais")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("mg_config_financeira")
      .select("alerta_vencimento_dias")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase
      .from("mg_ordens_servico")
      .select("id, codigo_exibicao")
      .eq("organization_id", orgId)
      .eq("ativo", true)
      .limit(2000),
    supabase
      .from("mg_financeiro_contas")
      .select("id, saldo_inicial")
      .eq("organization_id", orgId)
      .eq("ativo", true)
      .limit(200),
  ]);

  if (lancRes.error) throwPgError(lancRes.error, "listar lançamentos financeiros");
  if (docRes.error) throwPgError(docRes.error, "listar documentos fiscais");
  if (cfgRes.error) throwPgError(cfgRes.error, "consultar configuração financeira");
  if (osRes.error) throwPgError(osRes.error, "mapear códigos de O.S. no financeiro");
  if (contasRes.error) throwPgError(contasRes.error, "consultar contas bancárias do financeiro");

  const osCodeMap = new Map<string, string>();
  for (const osRow of (osRes.data ?? []) as Array<Record<string, unknown>>) {
    if (osRow.id && osRow.codigo_exibicao) {
      osCodeMap.set(String(osRow.id), String(osRow.codigo_exibicao));
    }
  }

  const alertaVencimentoDias = Number(
    (cfgRes.data as { alerta_vencimento_dias?: number } | null)?.alerta_vencimento_dias ?? 3,
  );

  const lancamentos = ((lancRes.data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const mapped = mapFinanceiroLancamentoRow(r);
    if (!mapped.os_codigo && mapped.os_id) {
      mapped.os_codigo = osCodeMap.get(mapped.os_id) ?? null;
    }
    return mapped;
  });

  const documentos = ((docRes.data ?? []) as Array<Record<string, unknown>>).map(
    mapDocumentoFiscalRow,
  );

  const contasAtivas: FinanceiroContaSaldoInput[] = (
    (contasRes.data ?? []) as Array<Record<string, unknown>>
  ).map((c) => ({
    id: String(c.id),
    saldo_inicial: Number(c.saldo_inicial ?? 0),
  }));

  const { saldosPorConta, saldoInicialTotal } = calcularSaldosPorConta(contasAtivas, lancamentos);
  const resumo = calcularResumoFinanceiro(lancamentos, alertaVencimentoDias, saldoInicialTotal);

  return {
    lancamentos,
    documentos,
    alertaVencimentoDias,
    saldoInicialContas: saldoInicialTotal,
    saldosPorConta,
    resumo,
  };
}

const CreateLancamentoSchema = z.object({
  tipo: z.enum(["receber", "pagar"]).default("pagar"),
  origem: z
    .enum(["os_pagamento", "compra", "rkw_despesa", "boleto_pdf", "manual"])
    .default("manual"),
  os_id: z.string().nullable().optional().default(null),
  compra_id: z.string().nullable().optional().default(null),
  fornecedor_id: z.string().nullable().optional().default(null),
  contact_id: z.string().nullable().optional().default(null),
  company_id: z.string().nullable().optional().default(null),
  entidade_nome: z.string().trim().max(200).nullable().optional().default(null),
  entidade_cnpj: z.string().trim().max(30).nullable().optional().default(null),
  descricao: z.string().trim().min(2, "Descrição do título é obrigatória.").max(300),
  categoria: z.string().trim().max(120).default("Operacional"),
  forma_pagamento: z.string().trim().max(60).default("Boleto"),
  valor_bruto: z.number().finite().positive("Valor bruto deve ser maior que zero."),
  taxa_pct: z.number().finite().min(0).max(50).default(0),
  data_emissao: z.string().trim().optional(),
  data_vencimento: z.string().trim().optional(),
  status: z.enum(["pendente", "pago"]).default("pendente"),
  linha_digitavel: z.string().trim().max(80).nullable().optional().default(null),
  codigo_barras: z.string().trim().max(80).nullable().optional().default(null),
  banco_nome: z.string().trim().max(120).nullable().optional().default(null),
  pdf_nome_arquivo: z.string().trim().max(240).nullable().optional().default(null),
  pdf_base64: z.string().nullable().optional().default(null),
  observacoes: z.string().trim().max(600).nullable().optional().default(null),
  conta_id: z.string().uuid().nullable().optional().default(null),
  plano_conta_id: z.string().uuid().nullable().optional().default(null),
  parcelas: z.number().int().min(1).max(24).optional().default(1),
});

export type CreatedFinanceiroLancamentoResult = FinanceiroLancamentoRecord & {
  parcelas_criadas?: FinanceiroLancamentoRecord[];
};

export async function criarLancamentoFinanceiroOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  rawInput: unknown,
  opts?: { requestId?: string },
): Promise<CreatedFinanceiroLancamentoResult> {
  const parsed = CreateLancamentoSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RepoError(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados do lançamento financeiro inválidos.",
      422,
    );
  }
  const d = parsed.data;

  await Promise.all([
    assertOrgRecordExists(supabase, "mg_ordens_servico", d.os_id, orgId, "Ordem de Serviço"),
    assertOrgRecordExists(supabase, "mg_compras_pedidos", d.compra_id, orgId, "Pedido de Compra"),
    assertOrgRecordExists(supabase, "mg_fornecedores", d.fornecedor_id, orgId, "Fornecedor"),
    assertOrgRecordExists(supabase, "contacts", d.contact_id, orgId, "Contato"),
    assertOrgRecordExists(supabase, "companies", d.company_id, orgId, "Empresa"),
    assertOrgRecordExists(supabase, "mg_financeiro_contas", d.conta_id, orgId, "Conta Bancária"),
    assertOrgRecordExists(
      supabase,
      "mg_financeiro_plano_contas",
      d.plano_conta_id,
      orgId,
      "Plano de Contas",
    ),
  ]);

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);
  const dataEmissao = d.data_emissao ? d.data_emissao.slice(0, 10) : todayIso;
  const dataVencBase = d.data_vencimento ? d.data_vencimento.slice(0, 10) : todayIso;
  const totalBruto = round2(d.valor_bruto);
  const numParcelas = Math.max(1, Math.min(24, d.parcelas ?? 1));

  if (numParcelas === 1) {
    const valorLiquido = round2(totalBruto * (1 - d.taxa_pct / 100));
    const { data: inserted, error } = await supabase
      .from("mg_financeiro_lancamentos")
      .insert({
        organization_id: orgId,
        tipo: d.tipo,
        origem: d.origem,
        os_id: d.os_id ?? null,
        compra_id: d.compra_id ?? null,
        fornecedor_id: d.fornecedor_id ?? null,
        contact_id: d.contact_id ?? null,
        company_id: d.company_id ?? null,
        entidade_nome: d.entidade_nome ?? null,
        entidade_cnpj: d.entidade_cnpj ?? null,
        descricao: d.descricao,
        categoria: d.categoria,
        forma_pagamento: d.forma_pagamento,
        valor_bruto: totalBruto,
        taxa_pct: d.taxa_pct,
        valor_liquido: valorLiquido,
        data_emissao: dataEmissao,
        data_vencimento: dataVencBase,
        pago_em: d.status === "pago" ? nowIso : null,
        status: d.status,
        linha_digitavel: d.linha_digitavel ?? null,
        codigo_barras: d.codigo_barras ?? null,
        banco_nome: d.banco_nome ?? null,
        pdf_nome_arquivo: d.pdf_nome_arquivo ?? null,
        pdf_base64: d.pdf_base64 ?? null,
        observacoes: d.observacoes ?? null,
        conta_id: d.conta_id ?? null,
        plano_conta_id: d.plano_conta_id ?? null,
      })
      .select("*")
      .single();

    if (error || !inserted) throwPgError(error ?? {}, "gravar lançamento financeiro");
    const record = mapFinanceiroLancamentoRow(inserted as Record<string, unknown>);

    await audit({
      action: "mg.financeiro_lancamento_created",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_lancamentos",
      resourceId: record.id,
      requestId: opts?.requestId ?? randomUUID(),
      metadata: {
        tipo: record.tipo,
        origem: record.origem,
        valor_bruto: record.valor_bruto,
        taxa_pct: record.taxa_pct,
        status: record.status,
      },
    });

    return record;
  }

  // Parcelamento mensal (2x..24x): ajusta diferença de centavos na última parcela
  const baseParcela = round2(totalBruto / numParcelas);
  const rowsToInsert = Array.from({ length: numParcelas }, (_, idx) => {
    const isLast = idx === numParcelas - 1;
    const parcelaBruto = isLast
      ? round2(totalBruto - baseParcela * (numParcelas - 1))
      : baseParcela;
    const parcelaLiquido = round2(parcelaBruto * (1 - d.taxa_pct / 100));
    const parcelaStatus = idx === 0 && d.status === "pago" ? "pago" : "pendente";
    return {
      organization_id: orgId,
      tipo: d.tipo,
      origem: d.origem,
      os_id: d.os_id ?? null,
      compra_id: d.compra_id ?? null,
      fornecedor_id: d.fornecedor_id ?? null,
      contact_id: d.contact_id ?? null,
      company_id: d.company_id ?? null,
      entidade_nome: d.entidade_nome ?? null,
      entidade_cnpj: d.entidade_cnpj ?? null,
      descricao: `${d.descricao} (${idx + 1}/${numParcelas})`,
      categoria: d.categoria,
      forma_pagamento: d.forma_pagamento,
      valor_bruto: parcelaBruto,
      taxa_pct: d.taxa_pct,
      valor_liquido: parcelaLiquido,
      data_emissao: dataEmissao,
      data_vencimento: addMonthsClampIso(dataVencBase, idx),
      pago_em: parcelaStatus === "pago" ? nowIso : null,
      status: parcelaStatus,
      linha_digitavel: idx === 0 ? (d.linha_digitavel ?? null) : null,
      codigo_barras: idx === 0 ? (d.codigo_barras ?? null) : null,
      banco_nome: d.banco_nome ?? null,
      pdf_nome_arquivo: idx === 0 ? (d.pdf_nome_arquivo ?? null) : null,
      pdf_base64: idx === 0 ? (d.pdf_base64 ?? null) : null,
      observacoes: d.observacoes ?? null,
      conta_id: d.conta_id ?? null,
      plano_conta_id: d.plano_conta_id ?? null,
    };
  });

  const { data: insertedRows, error } = await supabase
    .from("mg_financeiro_lancamentos")
    .insert(rowsToInsert)
    .select("*");

  if (error || !Array.isArray(insertedRows) || insertedRows.length === 0) {
    throwPgError(error ?? {}, "gravar lançamentos parcelados no financeiro");
  }

  const createdList = (insertedRows as Array<Record<string, unknown>>).map(
    mapFinanceiroLancamentoRow,
  );
  const firstRecord = createdList[0]!;

  await audit({
    action: "mg.financeiro_lancamento_created",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: firstRecord.id,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      tipo: firstRecord.tipo,
      origem: firstRecord.origem,
      valor_bruto: totalBruto,
      parcelas: numParcelas,
      taxa_pct: d.taxa_pct,
    },
  });

  return {
    ...firstRecord,
    parcelas_criadas: createdList,
  };
}

const UpdateLancamentoSchema = z.object({
  tipo: z.enum(["receber", "pagar"]).optional(),
  entidade_nome: z.string().trim().max(200).nullable().optional(),
  entidade_cnpj: z.string().trim().max(30).nullable().optional(),
  descricao: z.string().trim().min(2, "Descrição do título é obrigatória.").max(300).optional(),
  categoria: z.string().trim().max(120).optional(),
  forma_pagamento: z.string().trim().max(60).optional(),
  valor_bruto: z.number().finite().positive("Valor bruto deve ser maior que zero.").optional(),
  taxa_pct: z.number().finite().min(0).max(50).optional(),
  data_vencimento: z.string().trim().optional(),
  observacoes: z.string().trim().max(600).nullable().optional(),
  conta_id: z.string().uuid().nullable().optional(),
  plano_conta_id: z.string().uuid().nullable().optional(),
});

export async function atualizarLancamentoFinanceiroOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  lancamentoId: string,
  rawInput: unknown,
  opts?: { requestId?: string },
): Promise<FinanceiroLancamentoRecord> {
  if (!isUuid(lancamentoId)) {
    throw new RepoError("validation_failed", "ID de lançamento financeiro inválido.", 422);
  }
  const parsed = UpdateLancamentoSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RepoError(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados inválidos para atualizar lançamento.",
      422,
    );
  }
  const d = parsed.data;

  const { data: existing, error: selErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .select(
      "id, valor_bruto, taxa_pct, valor_liquido, os_id, os_pagamento_id, forma_pagamento, data_vencimento, observacoes",
    )
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .maybeSingle();

  if (selErr) throwPgError(selErr, "consultar lançamento financeiro para edição");
  if (!existing) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);

  await Promise.all([
    d.conta_id
      ? assertOrgRecordExists(supabase, "mg_financeiro_contas", d.conta_id, orgId, "Conta Bancária")
      : Promise.resolve(),
    d.plano_conta_id
      ? assertOrgRecordExists(
          supabase,
          "mg_financeiro_plano_contas",
          d.plano_conta_id,
          orgId,
          "Plano de Contas",
        )
      : Promise.resolve(),
  ]);

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    updated_at: nowIso,
  };
  if (d.tipo !== undefined) patch.tipo = d.tipo;
  if (d.entidade_nome !== undefined) patch.entidade_nome = d.entidade_nome;
  if (d.entidade_cnpj !== undefined) patch.entidade_cnpj = d.entidade_cnpj;
  if (d.descricao !== undefined) patch.descricao = d.descricao;
  if (d.categoria !== undefined) patch.categoria = d.categoria;
  if (d.forma_pagamento !== undefined) patch.forma_pagamento = d.forma_pagamento;
  if (d.data_vencimento !== undefined && d.data_vencimento.length >= 10) {
    patch.data_vencimento = d.data_vencimento.slice(0, 10);
  }
  if (d.observacoes !== undefined) patch.observacoes = d.observacoes;
  if (d.conta_id !== undefined) patch.conta_id = d.conta_id;
  if (d.plano_conta_id !== undefined) patch.plano_conta_id = d.plano_conta_id;

  const existingRow = existing as Record<string, unknown>;
  if (d.valor_bruto !== undefined || d.taxa_pct !== undefined) {
    const nextBruto = round2(d.valor_bruto ?? Number(existingRow.valor_bruto ?? 0));
    const nextTaxa = d.taxa_pct ?? Number(existingRow.taxa_pct ?? 0);
    patch.valor_bruto = nextBruto;
    patch.taxa_pct = nextTaxa;
    patch.valor_liquido = round2(nextBruto * (1 - nextTaxa / 100));
  }

  const { data: updated, error } = await supabase
    .from("mg_financeiro_lancamentos")
    .update(patch)
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "atualizar lançamento financeiro");
  if (!updated) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);

  const record = mapFinanceiroLancamentoRow(updated as Record<string, unknown>);

  // Sincronização bidirecional: se vinculado a um pagamento de O.S., atualiza mg_os_pagamentos
  const osPagamentoId = existingRow.os_pagamento_id ? String(existingRow.os_pagamento_id) : null;
  if (osPagamentoId) {
    const osPagPatch: Record<string, unknown> = {
      updated_at: nowIso,
      valor_bruto: record.valor_bruto,
      taxa_pct: record.taxa_pct,
      valor_liquido: record.valor_liquido,
      forma_pagamento: record.forma_pagamento,
      data_vencimento: record.data_vencimento,
    };
    if (d.observacoes !== undefined) {
      osPagPatch.observacao = d.observacoes;
    }
    const { error: osPagErr } = await supabase
      .from("mg_os_pagamentos")
      .update(osPagPatch)
      .eq("organization_id", orgId)
      .eq("id", osPagamentoId);
    if (osPagErr) throwPgError(osPagErr, "sincronizar edição no pagamento da O.S.");
  }

  await audit({
    action: "mg.financeiro_lancamento_updated",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: record.id,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      valor_bruto: record.valor_bruto,
      taxa_pct: record.taxa_pct,
      valor_liquido: record.valor_liquido,
      tipo: record.tipo,
      os_pagamento_id: osPagamentoId,
    },
  });
  return record;
}

export async function excluirLancamentoFinanceiroOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  lancamentoId: string,
  opts?: { requestId?: string },
): Promise<{ deleted: true; id: string; osPagamentoRemovido?: boolean }> {
  if (!isUuid(lancamentoId)) {
    throw new RepoError("validation_failed", "ID de lançamento financeiro inválido.", 422);
  }

  const { data: existing, error: selErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .select("id, descricao, valor_bruto, os_id, os_pagamento_id")
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .maybeSingle();

  if (selErr) throwPgError(selErr, "consultar lançamento para exclusão");
  if (!existing) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);

  const existingRow = existing as Record<string, unknown>;
  const osPagamentoId = existingRow.os_pagamento_id ? String(existingRow.os_pagamento_id) : null;
  const osId = existingRow.os_id ? String(existingRow.os_id) : null;

  const { error: delErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", lancamentoId);

  if (delErr) throwPgError(delErr, "excluir lançamento financeiro");

  // Sincronização bidirecional: remove também o pagamento vinculado na O.S. para não deixar O.S. "Quitada" indevidamente
  if (osPagamentoId) {
    const { error: delOsPagErr } = await supabase
      .from("mg_os_pagamentos")
      .delete()
      .eq("organization_id", orgId)
      .eq("id", osPagamentoId);
    if (delOsPagErr) throwPgError(delOsPagErr, "remover pagamento vinculado na O.S.");

    if (osId) {
      await supabase
        .from("mg_ordens_servico")
        .update({ updated_at: new Date().toISOString() })
        .eq("organization_id", orgId)
        .eq("id", osId);
    }
  }

  await audit({
    action: "mg.financeiro_lancamento_deleted",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: lancamentoId,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      descricao: String(existingRow.descricao ?? ""),
      valor_bruto: Number(existingRow.valor_bruto ?? 0),
      os_pagamento_id: osPagamentoId,
    },
  });

  return { deleted: true, id: lancamentoId, osPagamentoRemovido: Boolean(osPagamentoId) };
}

export async function darBaixaLancamentoOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  lancamentoId: string,
  opts?: { requestId?: string },
): Promise<FinanceiroLancamentoRecord> {
  if (!isUuid(lancamentoId)) {
    throw new RepoError("validation_failed", "ID de lançamento financeiro inválido.", 422);
  }

  const { data: existing, error: selErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .select("id, status")
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .maybeSingle();

  if (selErr) throwPgError(selErr, "consultar lançamento financeiro para baixa");
  if (!existing) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);
  if ((existing as { status?: string }).status === "cancelado") {
    throw new RepoError(
      "validation_failed",
      "Lançamento cancelado não pode receber baixa.",
      422,
    );
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error } = await supabase
    .from("mg_financeiro_lancamentos")
    .update({
      status: "pago",
      pago_em: nowIso,
      updated_at: nowIso,
    })
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "dar baixa no lançamento financeiro");
  if (!updated) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);

  const record = mapFinanceiroLancamentoRow(updated as Record<string, unknown>);

  if (record.os_pagamento_id) {
    const { error: osPagErr } = await supabase
      .from("mg_os_pagamentos")
      .update({ status: "pago", pago_em: nowIso, updated_at: nowIso })
      .eq("organization_id", orgId)
      .eq("id", record.os_pagamento_id);
    if (osPagErr) throwPgError(osPagErr, "sincronizar baixa em pagamento da O.S.");
  }

  await audit({
    action: "mg.financeiro_lancamento_paid",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: record.id,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      tipo: record.tipo,
      valor_liquido: record.valor_liquido,
      os_pagamento_id: record.os_pagamento_id ?? null,
    },
  });

  return record;
}

export async function estornarLancamentoOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  lancamentoId: string,
  opts?: { requestId?: string },
): Promise<FinanceiroLancamentoRecord> {
  if (!isUuid(lancamentoId)) {
    throw new RepoError("validation_failed", "ID de lançamento financeiro inválido.", 422);
  }

  const { data: existing, error: selErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .select("id, status")
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .maybeSingle();

  if (selErr) throwPgError(selErr, "consultar lançamento financeiro para estorno");
  if (!existing) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);
  if ((existing as { status?: string }).status === "cancelado") {
    throw new RepoError(
      "validation_failed",
      "Lançamento cancelado não pode ser estornado.",
      422,
    );
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error } = await supabase
    .from("mg_financeiro_lancamentos")
    .update({
      status: "pendente",
      pago_em: null,
      updated_at: nowIso,
    })
    .eq("organization_id", orgId)
    .eq("id", lancamentoId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "estornar baixa do lançamento financeiro");
  if (!updated) throw new RepoError("not_found", "Lançamento financeiro não encontrado.", 404);

  const record = mapFinanceiroLancamentoRow(updated as Record<string, unknown>);

  if (record.os_pagamento_id) {
    const { error: osPagErr } = await supabase
      .from("mg_os_pagamentos")
      .update({ status: "pendente", pago_em: null, updated_at: nowIso })
      .eq("organization_id", orgId)
      .eq("id", record.os_pagamento_id);
    if (osPagErr) throwPgError(osPagErr, "estornar pagamento na O.S.");
  }

  await audit({
    action: "mg.financeiro_lancamento_reversed",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: record.id,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      tipo: record.tipo,
      valor_bruto: record.valor_bruto,
    },
  });

  return record;
}

export async function importarDespesasRkwMesOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  competenciaMesRaw?: string,
  opts?: { requestId?: string },
): Promise<{ insertedCount: number; competenciaMes: string }> {
  const competenciaMes =
    competenciaMesRaw && /^\d{4}-\d{2}$/.test(competenciaMesRaw)
      ? competenciaMesRaw
      : new Date().toISOString().slice(0, 7);

  const [rkwRes, existingRes] = await Promise.all([
    supabase
      .from("mg_rkw_despesas_mensais")
      .select("id, categoria, descricao, valor_mensal")
      .eq("organization_id", orgId)
      .eq("ativo", true),
    supabase
      .from("mg_financeiro_lancamentos")
      .select("rkw_despesa_id")
      .eq("organization_id", orgId)
      .eq("origem", "rkw_despesa")
      .eq("competencia_mes", competenciaMes),
  ]);

  if (rkwRes.error) throwPgError(rkwRes.error, "consultar despesas mensais RKW");
  if (existingRes.error) throwPgError(existingRes.error, "verificar despesas RKW já importadas");

  const existingIds = new Set(
    ((existingRes.data ?? []) as Array<Record<string, unknown>>)
      .map((r) => (r.rkw_despesa_id ? String(r.rkw_despesa_id) : ""))
      .filter(Boolean),
  );

  const toInsert = ((rkwRes.data ?? []) as Array<Record<string, unknown>>).filter(
    (r) => Number(r.valor_mensal ?? 0) > 0 && !existingIds.has(String(r.id)),
  );

  if (toInsert.length > 0) {
    const rows = toInsert.map((r) => {
      const val = round2(Number(r.valor_mensal ?? 0));
      return {
        organization_id: orgId,
        tipo: "pagar",
        origem: "rkw_despesa",
        rkw_despesa_id: String(r.id),
        competencia_mes: competenciaMes,
        entidade_nome: `Centro RKW • ${String(r.categoria ?? "Fixo")}`,
        descricao: `${String(r.descricao ?? "Despesa Fixa")} (${competenciaMes})`,
        categoria: String(r.categoria ?? "Despesas Fixas"),
        forma_pagamento: "Boleto",
        valor_bruto: val,
        taxa_pct: 0,
        valor_liquido: val,
        data_emissao: `${competenciaMes}-01`,
        data_vencimento: `${competenciaMes}-10`,
        status: "pendente",
      };
    });

    const { error: insErr } = await supabase.from("mg_financeiro_lancamentos").insert(rows);
    if (insErr) throwPgError(insErr, "importar despesas mensais RKW para o financeiro");

    await audit({
      action: "mg.financeiro_rkw_imported",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_lancamentos",
      resourceId: null,
      requestId: opts?.requestId ?? randomUUID(),
      metadata: {
        competencia_mes: competenciaMes,
        inserted_count: toInsert.length,
      },
    });
  }

  return { insertedCount: toInsert.length, competenciaMes };
}
