import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { moveLeadHandler } from "@/app/api/v1/leads/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import type { Idioma } from "@/lib/i18n/idiomas";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertOrgRecordExists, isUuid, RepoError } from "@/lib/metrikgraf/cadastros/repo";
import { calcularDataEntregaDiasUteis } from "@/lib/metrikgraf/config-geral/defaults";
import { executarBaixaEstoqueOs } from "@/lib/metrikgraf/estoque/baixaOs";
import { encontrarEtapaDoFunilPorTipo } from "@/lib/metrikgraf/integracao/travasFunil";
import type { OrcamentoRecord } from "@/lib/metrikgraf/orcamentos/defaults";
import { mapOrcamentoRow } from "@/lib/metrikgraf/orcamentos/repo";
import {
  criarOsDeOrcamento,
  type CriarOsDeOrcamentoOpcoes,
  type CriarOsDeOrcamentoResult,
} from "@/lib/metrikgraf/ordens-servico/criarDeOrcamento";
import {
  computeOsFinanceiro,
  computeValorLiquidoPagamento,
  DEFAULT_OS_CHECKLIST,
  formatCodigoOs,
  planejarPagamentosIniciaisOs,
  type OrdemServicoRecord,
  type OsDocumentoFiscalResumo,
  type OsFinanceiroResumo,
  type OsPagamentoRecord,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import { sincronizarEtapasEMateriaisOs } from "@/lib/metrikgraf/ordens-servico/syncDetalhes";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import {
  CondicaoPagamentoEnum,
  FormaPagamentoOrcamentoEnum,
} from "@/lib/metrikgraf/validators/orcamentos";
import {
  OrdemServicoCreateSchema,
  OrdemServicoPatchSchema,
  OsChecklistItemSchema,
  OsClienteSnapshotSchema,
  OsEtapaKanbanEnum,
  OsPagamentoInputSchema,
  OsPagamentoStatusEnum,
  OsSnapshotProducaoSchema,
  OsStatusArteEnum,
  validateKanbanTransition,
  type OsEtapaKanban,
  type OsPagamentoStatus,
} from "@/lib/metrikgraf/validators/ordensServico";

export { criarOsDeOrcamento, type CriarOsDeOrcamentoOpcoes, type CriarOsDeOrcamentoResult };

function parseJsonValue(val: unknown): unknown {
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return null;
    }
  }
  return val;
}

function normalizeText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function throwOsPgError(error: { code?: string; message?: string }, context: string): never {
  if (error.code === "23505") {
    throw new RepoError("conflict", "Já existe uma Ordem de Serviço com este número/referência.", 409);
  }
  if (error.code === "23503") {
    throw new RepoError("conflict", "Referência vinculada não encontrada na organização.", 409);
  }
  throw new RepoError("internal_error", `${context}: ${error.message ?? "erro desconhecido"}`, 500);
}

export function mapOsPagamentoRow(r: Record<string, unknown>): OsPagamentoRecord {
  const forma = FormaPagamentoOrcamentoEnum.safeParse(r.forma_pagamento);
  const statusRaw = String(r.status ?? "pendente");
  const status =
    statusRaw === "pago" || statusRaw === "estornado" ? statusRaw : ("pendente" as const);
  const valorBruto = Number(r.valor_bruto ?? 0);
  const taxaPct = Number(r.taxa_pct ?? 0);
  const taxaRepassada = Boolean(r.taxa_repassada);
  const valorLiquido =
    r.valor_liquido !== undefined && r.valor_liquido !== null
      ? Number(r.valor_liquido)
      : computeValorLiquidoPagamento(valorBruto, taxaPct, taxaRepassada);

  const createdRaw = r.created_at ?? r.criado_em;

  return {
    id: String(r.id),
    ordem: Number(r.ordem ?? 1),
    descricao: String(r.descricao ?? "Pagamento O.S."),
    formaPagamento: forma.success ? forma.data : "Pix",
    parcelas: Number(r.parcelas ?? 1),
    valorBruto,
    taxaPct,
    taxaRepassada,
    valorLiquido,
    status,
    dataVencimento: r.data_vencimento ? String(r.data_vencimento).slice(0, 10) : null,
    pagoEm: r.pago_em ? new Date(String(r.pago_em)).toISOString() : null,
    observacao: r.observacao ? String(r.observacao) : null,
    criadoEm: createdRaw ? new Date(String(createdRaw)).toISOString() : new Date().toISOString(),
  };
}

export function mapDocumentoFiscalResumoRow(r: Record<string, unknown>): OsDocumentoFiscalResumo {
  const tipoRaw = String(r.tipo_documento ?? "nfe");
  const tipo = tipoRaw === "nfse" || tipoRaw === "boleto" ? tipoRaw : "nfe";
  const createdRaw = r.created_at ?? r.criado_em;
  return {
    id: String(r.id),
    tipo_documento: tipo,
    os_id: r.os_id ? String(r.os_id) : r.ordem_servico_id ? String(r.ordem_servico_id) : null,
    os_codigo: r.os_codigo ? String(r.os_codigo) : null,
    numero: Number(r.numero ?? 1),
    serie: String(r.serie ?? "1"),
    valor_total: Number(r.valor_total ?? 0),
    status: String(r.status ?? "homologacao_emitida"),
    provedor: String(r.provedor ?? ""),
    ambiente: String(r.ambiente ?? "homologacao"),
    chave_acesso: r.chave_acesso ? String(r.chave_acesso) : null,
    protocolo: r.protocolo ? String(r.protocolo) : null,
    linha_digitavel: r.linha_digitavel ? String(r.linha_digitavel) : null,
    codigo_barras: r.codigo_barras ? String(r.codigo_barras) : null,
    pix_copia_cola: r.pix_copia_cola ? String(r.pix_copia_cola) : null,
    mensagem_retorno: r.mensagem_retorno ? String(r.mensagem_retorno) : null,
    criado_em: createdRaw ? new Date(String(createdRaw)).toISOString() : new Date().toISOString(),
  };
}

export function mapOrdemServicoRow(
  r: Record<string, unknown>,
  pagamentos: OsPagamentoRecord[] = [],
  documentosFiscais: OsDocumentoFiscalResumo[] = [],
): OrdemServicoRecord {
  const cliRaw = parseJsonValue(r.cliente_snapshot_json);
  const cliParsed = OsClienteSnapshotSchema.safeParse(cliRaw);

  const chkRaw = parseJsonValue(r.checklist_json);
  const checklist = Array.isArray(chkRaw)
    ? chkRaw
        .map((c) => OsChecklistItemSchema.safeParse(c))
        .filter((c) => c.success)
        .map((c) => c.data)
    : DEFAULT_OS_CHECKLIST.map((c) => ({ ...c }));

  const snapRaw = parseJsonValue(r.snapshot_producao_json);
  const snapParsed = OsSnapshotProducaoSchema.safeParse(snapRaw);

  const etapaParsed = OsEtapaKanbanEnum.safeParse(r.etapa_kanban);
  const arteParsed = OsStatusArteEnum.safeParse(r.status_arte);
  const condParsed = CondicaoPagamentoEnum.safeParse(r.condicao_pagamento);
  const formaParsed = FormaPagamentoOrcamentoEnum.safeParse(r.forma_pagamento_prevista);

  const numeroSequencial = Number(r.numero_sequencial ?? 1001);
  const createdRaw = r.created_at ?? r.criado_em;
  const updatedRaw = r.updated_at ?? r.atualizado_em;

  return {
    id: String(r.id),
    numeroSequencial,
    codigoExibicao: r.codigo_exibicao ? String(r.codigo_exibicao) : formatCodigoOs(numeroSequencial),
    orcamentoId: r.orcamento_id ? String(r.orcamento_id) : null,
    orcamentoCodigo: r.orcamento_codigo ? String(r.orcamento_codigo) : null,
    orcamentoItemId: r.orcamento_item_id ? String(r.orcamento_item_id) : null,
    leadId: r.lead_id ? String(r.lead_id) : null,
    contactId: r.contact_id ? String(r.contact_id) : null,
    cliente: cliParsed.success
      ? cliParsed.data
      : {
          clienteId: r.contact_id ? String(r.contact_id) : null,
          tipoPessoa: "PJ",
          grupoCliente: "empresa",
          nomeRazao: "Cliente não informado",
          nomeFantasia: null,
          cpfCnpj: null,
          inscricaoEstadual: null,
          inscricaoMunicipal: null,
          telefoneEmpresa: null,
          solicitanteNome: null,
          telefoneSolicitante: "",
          email: null,
          enderecoCompleto: null,
        },
    vendedorNome: String(r.vendedor_nome ?? "Atendimento Comercial"),
    tituloServico: String(r.titulo_servico ?? "Serviço Gráfico"),
    tipoOrcamentoNome: String(r.tipo_orcamento_nome ?? "Produção Gráfica"),
    quantidade: Number(r.quantidade ?? 1),
    unidadeComercial: String(r.unidade_comercial ?? "Un"),
    prazoEntrega: r.prazo_entrega
      ? new Date(String(r.prazo_entrega)).toISOString()
      : new Date().toISOString(),
    modalidadeEntrega: String(r.modalidade_entrega ?? "Retirada no Balcão"),
    localEntrega: r.local_entrega ? String(r.local_entrega) : null,
    etapaKanban: etapaParsed.success ? etapaParsed.data : "aguardando_arte",
    statusArte: arteParsed.success ? arteParsed.data : "pendente",
    bloquearProducaoSemSinal: Boolean(r.bloquear_producao_sem_sinal),
    alertaNegocioPerdido: Boolean(r.alerta_negocio_perdido),
    condicaoPagamento: condParsed.success ? condParsed.data : "sinal_50_50",
    condicaoPagamentoTexto: String(
      r.condicao_pagamento_texto ?? "PIX (50% sinal + 50% na entrega)",
    ),
    formaPagamentoPrevista: formaParsed.success ? formaParsed.data : "Pix",
    valorTotal: Number(r.valor_total ?? 0),
    valorEntradaPrevisto: Number(r.valor_entrada_previsto ?? 0),
    instrucoesTecnicas: r.instrucoes_tecnicas ? String(r.instrucoes_tecnicas) : "",
    checklist: checklist.length > 0 ? checklist : DEFAULT_OS_CHECKLIST.map((c) => ({ ...c })),
    estoqueBaixadoEm: r.estoque_baixado_em
      ? new Date(String(r.estoque_baixado_em)).toISOString()
      : null,
    snapshotProducao: snapParsed.success
      ? snapParsed.data
      : { itens: [], planos: [], roteiro: [], insumosExtras: [] },
    pagamentos,
    documentosFiscais,
    ordemColuna: Number(r.ordem_coluna ?? 0),
    ativo: r.ativo === undefined ? true : Boolean(r.ativo),
    criadoEm: createdRaw ? new Date(String(createdRaw)).toISOString() : new Date().toISOString(),
    atualizadoEm: updatedRaw ? new Date(String(updatedRaw)).toISOString() : new Date().toISOString(),
  };
}

export interface ListarOrdensServicoFiltros {
  includeInactive?: boolean;
  etapaKanban?: OsEtapaKanban | null;
  search?: string | null;
  leadId?: string | null;
  orcamentoId?: string | null;
}

export async function listarOrdensServicoOrg(
  supabase: SupabaseClient,
  orgId: string,
  filtros: ListarOrdensServicoFiltros = {},
): Promise<{
  ordens: OrdemServicoRecord[];
  orcamentosParaConverter: OrcamentoRecord[];
}> {
  let osQuery = supabase
    .from("mg_ordens_servico")
    .select("*")
    .eq("organization_id", orgId)
    .order("numero_sequencial", { ascending: false })
    .limit(500);

  if (!filtros.includeInactive) {
    osQuery = osQuery.eq("ativo", true);
  }
  if (filtros.etapaKanban) {
    osQuery = osQuery.eq("etapa_kanban", filtros.etapaKanban);
  }
  if (filtros.leadId && isUuid(filtros.leadId)) {
    osQuery = osQuery.eq("lead_id", filtros.leadId);
  }
  if (filtros.orcamentoId && isUuid(filtros.orcamentoId)) {
    osQuery = osQuery.eq("orcamento_id", filtros.orcamentoId);
  }

  const [osRes, pagRes, docRes, orcRes, configFinanceira] = await Promise.all([
    osQuery,
    supabase
      .from("mg_os_pagamentos")
      .select("*")
      .eq("organization_id", orgId)
      .order("ordem", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("mg_documentos_fiscais")
      .select("*")
      .eq("organization_id", orgId)
      .not("os_id", "is", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("mg_orcamentos")
      .select("*")
      .eq("organization_id", orgId)
      .eq("ativo", true)
      .in("status", ["aprovado", "enviado", "convertido_os"])
      .order("numero_sequencial", { ascending: false })
      .order("revisao", { ascending: false })
      .limit(200),
    obterConfigFinanceiraOrg(supabase, orgId),
  ]);

  if (osRes.error) throwOsPgError(osRes.error, "listar ordens de serviço");
  if (pagRes.error) throwOsPgError(pagRes.error, "listar pagamentos das ordens de serviço");
  if (docRes.error) throwOsPgError(docRes.error, "listar documentos fiscais das ordens de serviço");
  if (orcRes.error) throwOsPgError(orcRes.error, "listar orçamentos elegíveis para O.S.");

  const pagsByOs = new Map<string, OsPagamentoRecord[]>();
  for (const row of (pagRes.data ?? []) as Array<Record<string, unknown>>) {
    const osId = String(row.os_id ?? "");
    if (!osId) continue;
    const list = pagsByOs.get(osId) ?? [];
    list.push(mapOsPagamentoRow(row));
    pagsByOs.set(osId, list);
  }

  const docsByOs = new Map<string, OsDocumentoFiscalResumo[]>();
  for (const row of (docRes.data ?? []) as Array<Record<string, unknown>>) {
    const mapped = mapDocumentoFiscalResumoRow(row);
    if (!mapped.os_id) continue;
    const list = docsByOs.get(mapped.os_id) ?? [];
    list.push(mapped);
    docsByOs.set(mapped.os_id, list);
  }

  let ordens = ((osRes.data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const id = String(row.id);
    return mapOrdemServicoRow(row, pagsByOs.get(id) ?? [], docsByOs.get(id) ?? []);
  });

  if (filtros.search && filtros.search.trim()) {
    const q = filtros.search.trim().toLowerCase();
    ordens = ordens.filter((o) =>
      `${o.codigoExibicao} ${o.orcamentoCodigo ?? ""} ${o.cliente.nomeRazao} ${o.tituloServico}`
        .toLowerCase()
        .includes(q),
    );
  }

  const orcamentosParaConverter = ((orcRes.data ?? []) as Array<Record<string, unknown>>).map((row) =>
    mapOrcamentoRow(row, configFinanceira.margem_minima_alerta_pct),
  );

  return { ordens, orcamentosParaConverter };
}

export async function loadSingleOrdemServicoOrg(
  supabase: SupabaseClient,
  orgId: string,
  osId: string,
): Promise<OrdemServicoRecord | null> {
  if (!isUuid(osId)) {
    throw new RepoError("validation_failed", "Identificador de Ordem de Serviço inválido.", 422);
  }

  const [osRes, pagRes, docRes] = await Promise.all([
    supabase
      .from("mg_ordens_servico")
      .select("*")
      .eq("organization_id", orgId)
      .eq("id", osId)
      .maybeSingle(),
    supabase
      .from("mg_os_pagamentos")
      .select("*")
      .eq("organization_id", orgId)
      .eq("os_id", osId)
      .order("ordem", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("mg_documentos_fiscais")
      .select("*")
      .eq("organization_id", orgId)
      .eq("os_id", osId)
      .order("created_at", { ascending: false }),
  ]);

  if (osRes.error) throwOsPgError(osRes.error, "consultar Ordem de Serviço");
  if (pagRes.error) throwOsPgError(pagRes.error, "consultar pagamentos da Ordem de Serviço");
  if (docRes.error) throwOsPgError(docRes.error, "consultar documentos fiscais da Ordem de Serviço");
  if (!osRes.data) return null;

  const pags = ((pagRes.data ?? []) as Array<Record<string, unknown>>).map(mapOsPagamentoRow);
  const docs = ((docRes.data ?? []) as Array<Record<string, unknown>>).map(
    mapDocumentoFiscalResumoRow,
  );
  return mapOrdemServicoRow(osRes.data as Record<string, unknown>, pags, docs);
}

export async function criarOsManualOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  rawInput: Record<string, unknown>,
  opts?: { requestId?: string; leadId?: string | null },
): Promise<OrdemServicoRecord> {
  const parsed = OrdemServicoCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RepoError(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados inválidos para criar Ordem de Serviço.",
      422,
    );
  }
  const payload = parsed.data;
  const contactId =
    payload.cliente.clienteId && isUuid(payload.cliente.clienteId)
      ? payload.cliente.clienteId
      : null;

  if (payload.cliente.clienteId) {
    await assertOrgRecordExists(supabase, "contacts", payload.cliente.clienteId, orgId, "Contato");
  }
  if (payload.orcamentoId) {
    await assertOrgRecordExists(supabase, "mg_orcamentos", payload.orcamentoId, orgId, "Orçamento");
  }
  const leadId =
    opts?.leadId ?? (typeof rawInput.leadId === "string" && rawInput.leadId ? rawInput.leadId : null);
  if (leadId) {
    await assertOrgRecordExists(supabase, "crm_leads", leadId, orgId, "Negócio");
  }

  for (const plano of payload.snapshotProducao.planos) {
    if (plano.substratoId) {
      await assertOrgRecordExists(supabase, "mg_substratos", plano.substratoId, orgId, "Substrato");
    }
  }

  const configFin = await obterConfigFinanceiraOrg(supabase, orgId);
  const osCfg = configFin.os_estoque_fin_config_json;
  const prazoEntregaEfetivo =
    payload.prazoEntrega && payload.prazoEntrega.trim().length >= 8
      ? payload.prazoEntrega
      : calcularDataEntregaDiasUteis(new Date(), 3, configFin.feriados_json ?? []);

  const year = new Date().getUTCFullYear();
  let insertedId: string | null = null;
  let codigoExibicao = formatCodigoOs(1, year);
  let lastErr: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: maxRow, error: maxErr } = await supabase
      .from("mg_ordens_servico")
      .select("numero_sequencial")
      .eq("organization_id", orgId)
      .order("numero_sequencial", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (maxErr) throwOsPgError(maxErr, "alocar numeração da Ordem de Serviço");

    const nextSeq = Math.max(
      1,
      Number((maxRow as { numero_sequencial?: number } | null)?.numero_sequencial ?? 0) + 1,
    );
    codigoExibicao = formatCodigoOs(nextSeq, year);

    const { data: insRow, error: insErr } = await supabase
      .from("mg_ordens_servico")
      .insert({
        organization_id: orgId,
        numero_sequencial: nextSeq,
        codigo_exibicao: codigoExibicao,
        orcamento_id: payload.orcamentoId && isUuid(payload.orcamentoId) ? payload.orcamentoId : null,
        orcamento_codigo: payload.orcamentoCodigo ?? null,
        orcamento_item_id: payload.orcamentoItemId ?? null,
        lead_id: leadId,
        contact_id: contactId && isUuid(contactId) ? contactId : null,
        cliente_snapshot_json: payload.cliente,
        vendedor_nome: payload.vendedorNome,
        titulo_servico: payload.tituloServico,
        tipo_orcamento_nome: payload.tipoOrcamentoNome,
        quantidade: payload.quantidade,
        unidade_comercial: payload.unidadeComercial,
        prazo_entrega: prazoEntregaEfetivo,
        modalidade_entrega: payload.modalidadeEntrega,
        local_entrega: payload.localEntrega ?? null,
        etapa_kanban: payload.etapaKanban,
        status_arte: payload.statusArte,
        bloquear_producao_sem_sinal: payload.bloquearProducaoSemSinal,
        alerta_negocio_perdido: false,
        condicao_pagamento: payload.condicaoPagamento,
        condicao_pagamento_texto: payload.condicaoPagamentoTexto,
        forma_pagamento_prevista: payload.formaPagamentoPrevista,
        valor_total: payload.valorTotal,
        valor_entrada_previsto: payload.valorEntradaPrevisto,
        instrucoes_tecnicas: payload.instrucoesTecnicas ?? "",
        checklist_json:
          payload.checklist.length > 0 ? payload.checklist : DEFAULT_OS_CHECKLIST,
        snapshot_producao_json: payload.snapshotProducao,
        ordem_coluna: 0,
        ativo: true,
      })
      .select("id")
      .single();

    if (!insErr && insRow) {
      insertedId = String((insRow as { id: string }).id);
      break;
    }

    lastErr = (insErr ?? { message: "erro desconhecido" }) as { code?: string; message?: string };
    if (lastErr.code === "23505") {
      continue;
    }
    throwOsPgError(lastErr, "gravar Ordem de Serviço");
  }

  if (!insertedId) {
    throwOsPgError(lastErr ?? {}, "gravar Ordem de Serviço após concorrência de numeração");
  }

  // Sincroniza automaticamente Etapas de Produção (mg_os_etapas) e Materiais Empenhados (mg_os_materiais)
  await sincronizarEtapasEMateriaisOs(supabase, orgId, insertedId, payload.snapshotProducao, {
    gerarEtapasAuto: osCfg?.gerar_etapas_auto_os !== false,
    baixarEstoqueAuto: osCfg?.baixar_estoque_auto_os !== false,
  });

  const marcarSinalPagoManual = rawInput.marcarSinalPago === true;
  const pagamentosToCreate =
    payload.pagamentos.length > 0
      ? payload.pagamentos
      : payload.valorTotal > 0
        ? planejarPagamentosIniciaisOs({
            valorTotal: payload.valorTotal,
            valorEntrada: payload.valorEntradaPrevisto,
            marcarEntradaPaga: marcarSinalPagoManual,
            formaPagamento: payload.formaPagamentoPrevista,
            parcelas:
              typeof rawInput.parcelas === "number" && Number.isFinite(rawInput.parcelas)
                ? Math.trunc(rawInput.parcelas)
                : 1,
            condicaoPagamento: payload.condicaoPagamento,
            condicaoPagamentoTexto: payload.condicaoPagamentoTexto,
            prazoEntregaIso: prazoEntregaEfetivo,
            configFinanceira: configFin,
          })
        : [];

  for (let i = 0; i < pagamentosToCreate.length; i++) {
    const p = pagamentosToCreate[i]!;
    await registrarPagamentoOsOrg(supabase, orgId, userId, insertedId, p, {
      requestId: opts?.requestId,
      ordemOverride: i + 1,
    });
  }

  const created = await loadSingleOrdemServicoOrg(supabase, orgId, insertedId);
  if (!created) {
    throw new RepoError("internal_error", "Falha ao recarregar Ordem de Serviço recém-criada.", 500);
  }

  await audit({
    action: "mg.os_created",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: insertedId,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      codigo_os: created.codigoExibicao,
      orcamento_id: created.orcamentoId,
      valor_total: created.valorTotal,
    },
  });

  return created;
}

async function resolverEtapaFunilDestino(
  supabase: SupabaseClient,
  orgId: string,
  pipelineId: string,
  novoStatus: OsEtapaKanban,
  modalidadeEntrega?: string | null,
): Promise<string | null> {
  const adminSupabase = createAdminClient();
  const [integRes, stagesRes] = await Promise.all([
    adminSupabase
      .from("mg_integracoes")
      .select("mapa_etapas_os")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase
      .from("crm_stages")
      .select("id, name, slug, position, is_won, is_lost, is_archived")
      .eq("organization_id", orgId)
      .eq("pipeline_id", pipelineId)
      .eq("is_archived", false)
      .order("position", { ascending: true }),
  ]);

  if (integRes.error) {
    throw new RepoError(
      "internal_error",
      `Falha ao consultar mapa de etapas O.S. -> Funil: ${integRes.error.message}`,
      500,
    );
  }
  if (stagesRes.error) {
    throw new RepoError(
      "internal_error",
      `Falha ao consultar etapas do funil: ${stagesRes.error.message}`,
      500,
    );
  }

  const stages = ((stagesRes.data ?? []) as Array<Record<string, unknown>>).filter(
    (s) => s.is_archived !== true,
  );
  const mapaRaw = (integRes.data as { mapa_etapas_os?: unknown } | null)?.mapa_etapas_os;
  const mapa =
    mapaRaw && typeof mapaRaw === "object" && !Array.isArray(mapaRaw)
      ? (mapaRaw as Record<string, unknown>)
      : {};

  const mappedVal =
    mapa[novoStatus] ?? (novoStatus === "entregue" ? mapa.entregue_concluido : undefined);

  const mappedTarget =
    mappedVal && typeof mappedVal === "object" && !Array.isArray(mappedVal)
      ? (mappedVal as Record<string, unknown>).stage_id
      : mappedVal;

  if (typeof mappedTarget === "string" && mappedTarget.trim()) {
    const trimmed = mappedTarget.trim();
    if (isUuid(trimmed)) {
      const byId = stages.find((s) => String(s.id) === trimmed);
      if (byId) return String(byId.id);
    } else {
      const norm = normalizeText(trimmed);
      const byName = stages.find(
        (s) =>
          normalizeText(String(s.name ?? "")) === norm ||
          normalizeText(String(s.slug ?? "")) === norm,
      );
      if (byName) return String(byName.id);
    }
  }

  if (novoStatus === "entregue") {
    return encontrarEtapaDoFunilPorTipo(supabase, orgId, pipelineId, "ganho");
  }

  if (novoStatus === "pronto") {
    const modNorm = normalizeText(String(modalidadeEntrega ?? ""));
    const prefEntrega =
      (modNorm.includes("entrega") || modNorm.includes("instalacao")) &&
      !modNorm.includes("retirada");

    const openStages = stages.filter((s) => s.is_won !== true && s.is_lost !== true);
    const findByTerms = (terms: string[]) =>
      openStages.find((s) => {
        const comb = `${normalizeText(String(s.name ?? ""))} ${normalizeText(String(s.slug ?? ""))}`;
        return terms.some((t) => comb.includes(t));
      });

    const pronta = prefEntrega
      ? findByTerms(["instalacao", "entrega"]) ?? findByTerms(["pronto", "retirada", "balcao"])
      : findByTerms(["retirada", "balcao"]) ?? findByTerms(["pronto", "instalacao"]);

    if (pronta) return String(pronta.id);
    return encontrarEtapaDoFunilPorTipo(supabase, orgId, pipelineId, "producao");
  }

  if (
    novoStatus === "pre_impressao" ||
    novoStatus === "impressao_corte" ||
    novoStatus === "acabamento"
  ) {
    return encontrarEtapaDoFunilPorTipo(supabase, orgId, pipelineId, "producao");
  }

  if (novoStatus === "aprovacao_cliente") {
    const prova = stages.find((s) => {
      if (s.is_won === true || s.is_lost === true) return false;
      const comb = `${normalizeText(String(s.name ?? ""))} ${normalizeText(String(s.slug ?? ""))}`;
      return comb.includes("prova") || comb.includes("aprovacao");
    });
    return prova ? String(prova.id) : null;
  }

  return null;
}

export interface MoverColunaOsCtx {
  requestId?: string;
  idioma?: Idioma;
  usuarioNome?: string;
  forcarSemSinal?: boolean;
  ordemColuna?: number;
}

export interface MoverColunaOsResult {
  os: OrdemServicoRecord;
  baixaExecutada: boolean;
  estoqueBaixadoEm: string | null;
  avisosEstoque: string[];
  leadSincronizado: boolean;
  leadStageId: string | null;
  leadSyncWarning: string | null;
}

/**
 * Move uma Ordem de Serviço no quadro de produção:
 * 1. Valida trava opcional de sinal pago (`validateKanbanTransition`).
 * 2. Atualiza `etapa_kanban` e `updated_at` em `mg_ordens_servico`.
 * 3. Ao entrar em `impressao_corte`, executa baixa idempotente de estoque (`executarBaixaEstoqueOs`).
 * 4. Sincroniza o negócio vinculado (`crm_leads`) consultando `mg_integracoes.mapa_etapas_os` ou
 *    movendo para a etapa `is_won = true` quando `novoStatus === "entregue"`, sempre com
 *    `origem_sincronizacao: "metrikgraf_sync"`.
 */
export async function moverColunaOs(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  novoStatus: OsEtapaKanban,
  ctx: MoverColunaOsCtx = {},
): Promise<MoverColunaOsResult> {
  if (!isUuid(osId)) {
    throw new RepoError("validation_failed", "Identificador de Ordem de Serviço inválido.", 422);
  }
  const etapaParsed = OsEtapaKanbanEnum.safeParse(novoStatus);
  if (!etapaParsed.success) {
    throw new RepoError("validation_failed", "Etapa de produção inválida.", 422);
  }

  const prev = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!prev) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);
  }

  if (novoStatus !== prev.etapaKanban) {
    const fin = computeOsFinanceiro(prev);
    const guard = validateKanbanTransition({
      nextEtapa: novoStatus,
      bloquearProducaoSemSinal: prev.bloquearProducaoSemSinal,
      totalPagoBruto: fin.totalPagoBruto,
      valorTotal: fin.valorTotal,
      forcarSemSinal: ctx.forcarSemSinal,
    });
    if (!guard.allowed) {
      throw new RepoError("conflict", guard.reason, 409);
    }
  }

  const nowIso = new Date().toISOString();
  const requestId = ctx.requestId ?? randomUUID();

  const { error: updErr } = await supabase
    .from("mg_ordens_servico")
    .update({
      etapa_kanban: novoStatus,
      ...(ctx.ordemColuna !== undefined ? { ordem_coluna: ctx.ordemColuna } : {}),
      updated_at: nowIso,
    })
    .eq("organization_id", orgId)
    .eq("id", osId);

  if (updErr) throwOsPgError(updErr, "mover etapa da Ordem de Serviço");

  let baixaExecutada = false;
  let estoqueBaixadoEm = prev.estoqueBaixadoEm ?? null;
  let avisosEstoque: string[] = [];

  if (novoStatus === "impressao_corte") {
    const baixaRes = await executarBaixaEstoqueOs(supabase, orgId, userId, prev, {
      requestId,
      usuarioNome: ctx.usuarioNome,
    });
    baixaExecutada = baixaRes.baixaExecutada;
    estoqueBaixadoEm = baixaRes.estoqueBaixadoEm;
    avisosEstoque = baixaRes.avisosEstoque;
  }

  let leadSincronizado = false;
  let leadStageId: string | null = null;
  let leadSyncWarning: string | null = null;

  if (prev.leadId) {
    const { data: leadRow, error: leadErr } = await supabase
      .from("crm_leads")
      .select("id, pipeline_id, stage_id, status")
      .eq("organization_id", orgId)
      .eq("id", prev.leadId)
      .maybeSingle();

    if (leadErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao consultar negócio vinculado à O.S.: ${leadErr.message}`,
        500,
      );
    }

    const typedLead = leadRow as {
      id: string;
      pipeline_id: string;
      stage_id: string;
      status?: string;
    } | null;

    if (typedLead && typedLead.status === "open") {
      const targetStageId = await resolverEtapaFunilDestino(
        supabase,
        orgId,
        typedLead.pipeline_id,
        novoStatus,
        prev.modalidadeEntrega,
      );

      if (targetStageId && targetStageId !== typedLead.stage_id) {
        const handlerCtx: HandlerCtx = {
          organization_id: orgId,
          actor: { type: "user", id: userId },
          requestId,
          idioma: ctx.idioma ?? "pt-BR",
        };
        try {
          await moveLeadHandler(supabase, handlerCtx, typedLead.id, {
            to_stage_id: targetStageId,
            reason: `O.S. ${prev.codigoExibicao} movida para "${novoStatus}"`,
            origem_sincronizacao: "metrikgraf_sync",
          });
          leadSincronizado = true;
          leadStageId = targetStageId;
        } catch (moveErr) {
          leadSyncWarning =
            moveErr instanceof Error ? moveErr.message : "Não foi possível sincronizar o funil.";
          logger.warn("moverColunaOs: falha ao sincronizar negócio no CRM", {
            organizationId: orgId,
            osId,
            leadId: typedLead.id,
            novoStatus,
            targetStageId,
            erro: leadSyncWarning,
          });
        }
      }
    }
  }

  const updatedOs = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!updatedOs) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada após movimentação.", 404);
  }

  await audit({
    action: "mg.os_moved",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: osId,
    requestId,
    metadata: {
      codigo_os: updatedOs.codigoExibicao,
      de_etapa: prev.etapaKanban,
      para_etapa: novoStatus,
      baixa_executada: baixaExecutada,
      lead_sincronizado: leadSincronizado,
      lead_stage_id: leadStageId,
    },
  });

  return {
    os: updatedOs,
    baixaExecutada,
    estoqueBaixadoEm,
    avisosEstoque,
    leadSincronizado,
    leadStageId,
    leadSyncWarning,
  };
}

export async function atualizarOsOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  rawPatch: Record<string, unknown>,
  ctx: MoverColunaOsCtx = {},
): Promise<OrdemServicoRecord> {
  const res = await atualizarOsComResultadoOrg(supabase, orgId, userId, osId, rawPatch, ctx);
  return res.os;
}

export async function atualizarOsComResultadoOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  rawPatch: Record<string, unknown>,
  ctx: MoverColunaOsCtx = {},
): Promise<MoverColunaOsResult> {
  if (!isUuid(osId)) {
    throw new RepoError("validation_failed", "Identificador de Ordem de Serviço inválido.", 422);
  }

  const parsed = OrdemServicoPatchSchema.safeParse(rawPatch);
  if (!parsed.success) {
    throw new RepoError(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados inválidos para atualizar Ordem de Serviço.",
      422,
    );
  }
  const patch = parsed.data;

  const prev = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!prev) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);
  }

  if (patch.vincularSubstrato) {
    await assertOrgRecordExists(
      supabase,
      "mg_substratos",
      patch.vincularSubstrato.substratoId,
      orgId,
      "Substrato",
    );
  }
  if (patch.snapshotProducao) {
    for (const pl of patch.snapshotProducao.planos) {
      if (pl.substratoId) {
        await assertOrgRecordExists(supabase, "mg_substratos", pl.substratoId, orgId, "Substrato");
      }
    }
  }

  if (patch.etapaKanban && patch.etapaKanban !== prev.etapaKanban) {
    const fin = computeOsFinanceiro(prev);
    const guard = validateKanbanTransition({
      nextEtapa: patch.etapaKanban,
      bloquearProducaoSemSinal: patch.bloquearProducaoSemSinal ?? prev.bloquearProducaoSemSinal,
      totalPagoBruto: fin.totalPagoBruto,
      valorTotal: fin.valorTotal,
      forcarSemSinal: patch.forcarSemSinal,
    });
    if (!guard.allowed) {
      throw new RepoError("conflict", guard.reason, 409);
    }
  }

  let nextSnapshot = patch.snapshotProducao ?? prev.snapshotProducao;
  if (patch.vincularSubstrato) {
    const { planoId, substratoId, substratoNome, substratoVariationId } = patch.vincularSubstrato;
    nextSnapshot = {
      ...nextSnapshot,
      planos: nextSnapshot.planos.map((pl) =>
        pl.planoId === planoId
          ? {
              ...pl,
              substratoId,
              substratoNome: substratoNome ?? pl.substratoNome,
              substratoVariationId:
                substratoVariationId !== undefined ? substratoVariationId : pl.substratoVariationId,
            }
          : pl,
      ),
    };
  }

  const updateBody: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.statusArte !== undefined) updateBody.status_arte = patch.statusArte;
  if (patch.bloquearProducaoSemSinal !== undefined) {
    updateBody.bloquear_producao_sem_sinal = patch.bloquearProducaoSemSinal;
  }
  if (patch.alertaNegocioPerdido !== undefined) {
    updateBody.alerta_negocio_perdido = patch.alertaNegocioPerdido;
  }
  if (patch.vendedorNome !== undefined) updateBody.vendedor_nome = patch.vendedorNome;
  if (patch.prazoEntrega !== undefined) updateBody.prazo_entrega = patch.prazoEntrega;
  if (patch.modalidadeEntrega !== undefined) updateBody.modalidade_entrega = patch.modalidadeEntrega;
  if (patch.localEntrega !== undefined) updateBody.local_entrega = patch.localEntrega;
  if (patch.instrucoesTecnicas !== undefined) {
    updateBody.instrucoes_tecnicas = patch.instrucoesTecnicas;
  }
  if (patch.checklist !== undefined) updateBody.checklist_json = patch.checklist;
  if (patch.snapshotProducao !== undefined || patch.vincularSubstrato !== undefined) {
    updateBody.snapshot_producao_json = nextSnapshot;
  }
  if (patch.ordemColuna !== undefined) updateBody.ordem_coluna = patch.ordemColuna;
  if (patch.ativo !== undefined) updateBody.ativo = patch.ativo;

  if (Object.keys(updateBody).length > 1) {
    const { error: updErr } = await supabase
      .from("mg_ordens_servico")
      .update(updateBody)
      .eq("organization_id", orgId)
      .eq("id", osId);

    if (updErr) throwOsPgError(updErr, "atualizar Ordem de Serviço");
  }

  const requestId = ctx.requestId ?? randomUUID();

  if (patch.etapaKanban) {
    return moverColunaOs(supabase, orgId, userId, osId, patch.etapaKanban, {
      ...ctx,
      requestId,
      forcarSemSinal: patch.forcarSemSinal,
      ordemColuna: patch.ordemColuna,
    });
  }

  const updatedOs = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!updatedOs) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada após atualização.", 404);
  }

  await audit({
    action: "mg.os_updated",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: osId,
    requestId,
    metadata: {
      codigo_os: updatedOs.codigoExibicao,
      campos: Object.keys(rawPatch),
    },
  });

  return {
    os: updatedOs,
    baixaExecutada: false,
    estoqueBaixadoEm: updatedOs.estoqueBaixadoEm ?? null,
    avisosEstoque: [],
    leadSincronizado: false,
    leadStageId: null,
    leadSyncWarning: null,
  };
}

export async function inativarOsOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  requestId?: string,
): Promise<{
  id: string;
  ativo: false;
  parcelasPendentesCanceladas: number;
  valorPagoMantido: number;
}> {
  if (!isUuid(osId)) {
    throw new RepoError("validation_failed", "Identificador de Ordem de Serviço inválido.", 422);
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("mg_ordens_servico")
    .update({ ativo: false, updated_at: nowIso })
    .eq("organization_id", orgId)
    .eq("id", osId)
    .select("id, codigo_exibicao")
    .maybeSingle();

  if (error) throwOsPgError(error, "cancelar/arquivar Ordem de Serviço");
  if (!data) throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);

  // Regra aprovada: cancelar automaticamente APENAS parcelas pendentes;
  // manter valores já pagos no histórico e retornar o total pago para aviso na tela.
  const { data: pagsRows, error: pagsErr } = await supabase
    .from("mg_os_pagamentos")
    .select("id, status, valor_bruto")
    .eq("organization_id", orgId)
    .eq("os_id", osId);

  if (pagsErr) throwOsPgError(pagsErr, "consultar pagamentos ao arquivar Ordem de Serviço");

  const pags = (pagsRows ?? []) as Array<{ id: string; status: string; valor_bruto: number }>;
  const pendentesIds = pags.filter((p) => p.status === "pendente").map((p) => p.id);
  const valorPagoMantido =
    Math.round(
      pags
        .filter((p) => p.status === "pago")
        .reduce((sum, p) => sum + Number(p.valor_bruto ?? 0), 0) * 100,
    ) / 100;

  let parcelasPendentesCanceladas = 0;

  if (pendentesIds.length > 0) {
    const { error: estErr } = await supabase
      .from("mg_os_pagamentos")
      .update({ status: "estornado", updated_at: nowIso })
      .eq("organization_id", orgId)
      .eq("os_id", osId)
      .in("id", pendentesIds);
    if (estErr) throwOsPgError(estErr, "cancelar parcelas pendentes da Ordem de Serviço");
  }

  const { data: canceledFinRows, error: finCancelErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .update({ status: "cancelado", updated_at: nowIso })
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("status", "pendente")
    .select("id");

  if (finCancelErr) {
    throwOsPgError(finCancelErr, "cancelar títulos pendentes no financeiro ao arquivar O.S.");
  }

  parcelasPendentesCanceladas = Math.max(
    pendentesIds.length,
    Array.isArray(canceledFinRows) ? canceledFinRows.length : 0,
  );

  await audit({
    action: "mg.os_updated",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: osId,
    requestId: requestId ?? randomUUID(),
    metadata: {
      inactivated: true,
      codigo_os: (data as { codigo_exibicao?: string }).codigo_exibicao ?? null,
      parcelas_pendentes_canceladas: parcelasPendentesCanceladas,
      valor_pago_mantido: valorPagoMantido,
    },
  });

  return {
    id: String((data as { id: string }).id),
    ativo: false,
    parcelasPendentesCanceladas,
    valorPagoMantido,
  };
}

export interface RegistrarPagamentoOsResult {
  os: OrdemServicoRecord;
  pagamentoId: string;
  financeiroLancamentoId: string;
  financeiro: OsFinanceiroResumo;
}

export async function registrarPagamentoOsOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  rawInput: unknown,
  opts?: { requestId?: string; ordemOverride?: number },
): Promise<RegistrarPagamentoOsResult> {
  if (!isUuid(osId)) {
    throw new RepoError("validation_failed", "Identificador de Ordem de Serviço inválido.", 422);
  }

  const parsed = OsPagamentoInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RepoError(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Lançamento de pagamento inválido.",
      422,
    );
  }

  const os = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!os) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);
  }

  const p = parsed.data;
  const valorLiquido = computeValorLiquidoPagamento(p.valorBruto, p.taxaPct, p.taxaRepassada);
  const nextOrdem = opts?.ordemOverride ?? os.pagamentos.length + 1;
  const nowIso = new Date().toISOString();
  const dataVencimento = p.dataVencimento ?? nowIso.slice(0, 10);
  const pagoEm = p.status === "pago" ? (p.pagoEm ?? nowIso) : null;

  const { data: insertedPag, error: pagErr } = await supabase
    .from("mg_os_pagamentos")
    .insert({
      organization_id: orgId,
      os_id: osId,
      ordem: nextOrdem,
      descricao: p.descricao,
      forma_pagamento: p.formaPagamento,
      parcelas: p.parcelas,
      valor_bruto: p.valorBruto,
      taxa_pct: p.taxaPct,
      taxa_repassada: p.taxaRepassada,
      valor_liquido: valorLiquido,
      status: p.status,
      data_vencimento: dataVencimento,
      pago_em: pagoEm,
      observacao: p.observacao ?? null,
    })
    .select("*")
    .single();

  if (pagErr || !insertedPag) {
    throwOsPgError(pagErr ?? {}, "registrar pagamento da Ordem de Serviço");
  }
  const pagamentoId = String((insertedPag as { id: string }).id);

  const finStatus = p.status === "pago" ? "pago" : p.status === "estornado" ? "cancelado" : "pendente";
  const { data: insertedFin, error: finErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .insert({
      organization_id: orgId,
      tipo: "receber",
      origem: "os_pagamento",
      os_id: osId,
      os_pagamento_id: pagamentoId,
      contact_id: os.contactId ?? null,
      entidade_nome: os.cliente.nomeRazao,
      entidade_cnpj: os.cliente.cpfCnpj ?? null,
      descricao: `${os.codigoExibicao} — ${p.descricao}`,
      categoria: "Ordens de Serviço",
      forma_pagamento: p.formaPagamento,
      valor_bruto: p.valorBruto,
      taxa_pct: p.taxaPct,
      valor_liquido: valorLiquido,
      data_emissao: nowIso.slice(0, 10),
      data_vencimento: dataVencimento,
      pago_em: pagoEm,
      status: finStatus,
      observacoes: p.observacao ?? null,
    })
    .select("id")
    .single();

  if (finErr || !insertedFin) {
    await supabase
      .from("mg_os_pagamentos")
      .delete()
      .eq("organization_id", orgId)
      .eq("id", pagamentoId);
    throwOsPgError(finErr ?? {}, "registrar lançamento financeiro da Ordem de Serviço");
  }
  const financeiroLancamentoId = String((insertedFin as { id: string }).id);

  const { error: touchErr } = await supabase
    .from("mg_ordens_servico")
    .update({ updated_at: nowIso })
    .eq("organization_id", orgId)
    .eq("id", osId);

  if (touchErr) {
    throwOsPgError(touchErr, "atualizar data da Ordem de Serviço após pagamento");
  }

  const updatedOs = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!updatedOs) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada após pagamento.", 404);
  }
  const financeiro = computeOsFinanceiro(updatedOs);

  await audit({
    action: "mg.os_payment_recorded",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_os_pagamentos",
    resourceId: pagamentoId,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      os_id: osId,
      codigo_os: updatedOs.codigoExibicao,
      financeiro_lancamento_id: financeiroLancamentoId,
      valor_bruto: p.valorBruto,
      valor_liquido: valorLiquido,
      status: p.status,
      situacao_os: financeiro.situacao,
    },
  });

  return {
    os: updatedOs,
    pagamentoId,
    financeiroLancamentoId,
    financeiro,
  };
}

export async function atualizarStatusPagamentoOsOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  pagamentoId: string,
  statusRaw: unknown,
  requestId?: string,
): Promise<OrdemServicoRecord> {
  if (!isUuid(osId) || !isUuid(pagamentoId)) {
    throw new RepoError("validation_failed", "Identificador de O.S. ou pagamento inválido.", 422);
  }

  const parsedStatus = OsPagamentoStatusEnum.safeParse(statusRaw);
  if (!parsedStatus.success) {
    throw new RepoError("validation_failed", "Status de pagamento inválido.", 422);
  }
  const status: OsPagamentoStatus = parsedStatus.data;
  const nowIso = new Date().toISOString();
  const pagoEm = status === "pago" ? nowIso : null;

  const { data: updatedPag, error: pagErr } = await supabase
    .from("mg_os_pagamentos")
    .update({
      status,
      pago_em: pagoEm,
      updated_at: nowIso,
    })
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("id", pagamentoId)
    .select("id")
    .maybeSingle();

  if (pagErr) throwOsPgError(pagErr, "atualizar pagamento da Ordem de Serviço");
  if (!updatedPag) {
    throw new RepoError("not_found", "Lançamento financeiro da O.S. não encontrado.", 404);
  }

  const finStatus = status === "pago" ? "pago" : status === "estornado" ? "cancelado" : "pendente";
  const { error: finErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .update({
      status: finStatus,
      pago_em: pagoEm,
      updated_at: nowIso,
    })
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("os_pagamento_id", pagamentoId);

  if (finErr) throwOsPgError(finErr, "sincronizar lançamento financeiro da O.S.");

  const updatedOs = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!updatedOs) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);
  }

  await audit({
    action: "mg.os_payment_recorded",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_os_pagamentos",
    resourceId: pagamentoId,
    requestId: requestId ?? randomUUID(),
    metadata: { os_id: osId, status, baixa_update: true },
  });

  return updatedOs;
}

export async function removerPagamentoOsOrg(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osId: string,
  pagamentoId: string,
  requestId?: string,
): Promise<OrdemServicoRecord> {
  if (!isUuid(osId) || !isUuid(pagamentoId)) {
    throw new RepoError("validation_failed", "Identificador de O.S. ou pagamento inválido.", 422);
  }

  const { data: existingPag, error: checkErr } = await supabase
    .from("mg_os_pagamentos")
    .select("id")
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("id", pagamentoId)
    .maybeSingle();

  if (checkErr) throwOsPgError(checkErr, "verificar pagamento da Ordem de Serviço");
  if (!existingPag) {
    throw new RepoError("not_found", "Lançamento de pagamento não encontrado.", 404);
  }

  const { error: cancelFinErr } = await supabase
    .from("mg_financeiro_lancamentos")
    .update({ status: "cancelado", updated_at: new Date().toISOString() })
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("os_pagamento_id", pagamentoId);

  if (cancelFinErr) {
    throwOsPgError(cancelFinErr, "cancelar lançamento financeiro vinculado");
  }

  const { data: delPag, error: delErr } = await supabase
    .from("mg_os_pagamentos")
    .delete()
    .eq("organization_id", orgId)
    .eq("os_id", osId)
    .eq("id", pagamentoId)
    .select("id")
    .maybeSingle();

  if (delErr) throwOsPgError(delErr, "remover pagamento da Ordem de Serviço");
  if (!delPag) {
    throw new RepoError("not_found", "Lançamento de pagamento não encontrado.", 404);
  }

  const updatedOs = await loadSingleOrdemServicoOrg(supabase, orgId, osId);
  if (!updatedOs) {
    throw new RepoError("not_found", "Ordem de Serviço não encontrada.", 404);
  }

  await audit({
    action: "mg.os_updated",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_os_pagamentos",
    resourceId: pagamentoId,
    requestId: requestId ?? randomUUID(),
    metadata: { os_id: osId, removed_payment: true },
  });

  return updatedOs;
}
