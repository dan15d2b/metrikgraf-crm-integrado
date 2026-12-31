import type { SupabaseClient } from "@supabase/supabase-js";
import { encontrarContatoPorTelefone } from "@/lib/channels/contato-por-telefone";
import { normalizePhoneBR } from "@/lib/channels/phone-variants";
import { encontrarContatoPorCpfHash, encontrarContatoPorEmail } from "@/lib/contacts/conflito-unico";
import { camposCpfParaGravar, hashCpf } from "@/lib/contacts/cpf";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  assertOrgRecordExists,
  isUuid,
  listarCatalogoCalculoOrg,
  RepoError,
} from "@/lib/metrikgraf/cadastros/repo";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import type { SemaforoMargem } from "@/lib/metrikgraf/engine";
import {
  calcularOrcamentoCompleto,
  type CalculatedOrcamentoResult,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import { avaliarSemaforoMargem } from "@/lib/metrikgraf/orcamentos/fechamento";
import {
  createBlankPlanoOrcamento,
  DEFAULT_TENANT_EMPRESA,
  formatCodigoOrcamento,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
  type TenantEmpresaInfo,
} from "@/lib/metrikgraf/orcamentos/defaults";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import { formatCpfCnpj, formatTelefoneBR, onlyDigits } from "@/lib/metrikgraf/validators/comercial";
import {
  ClienteSnapshotSchema,
  OrcamentoCreateInputSchema,
  OrcamentoItemDraftSchema,
  OrcamentoPayloadSchema,
  type OrcamentoPayload,
  type OrcamentoStatus,
} from "@/lib/metrikgraf/validators/orcamentos";

function parseJsonObj(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

function throwOrcPgError(error: { code?: string; message?: string }, context: string): never {
  if (error.code === "23505") {
    throw new RepoError("conflict", "Já existe um orçamento com este número/revisão.", 409);
  }
  if (error.code === "23503") {
    throw new RepoError("conflict", "Referência vinculada não encontrada na organização.", 409);
  }
  throw new RepoError("internal_error", `${context}: ${error.message ?? "erro desconhecido"}`, 500);
}

function deriveSemaforo(margemRealPct: number, _minAlertPct = 10): SemaforoMargem {
  return avaliarSemaforoMargem(margemRealPct);
}

function normalizeEmailOrNull(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(trimmed) ? trimmed : null;
}

export function mapOrcamentoRow(
  r: Record<string, unknown>,
  minAlertPct = 20,
): OrcamentoRecord {
  const snap = parseJsonObj(r.payload_json);
  const cliSnapRaw = parseJsonObj(r.cliente_snapshot_json);
  const cliBase =
    Object.keys(cliSnapRaw).length > 0
      ? cliSnapRaw
      : parseJsonObj(snap.cliente);

  const cliMerged = {
    ...cliBase,
    ...(r.contact_id ? { clienteId: String(r.contact_id) } : {}),
    ...(r.cliente_nome && !cliBase.nomeRazao ? { nomeRazao: String(r.cliente_nome) } : {}),
    ...(r.cliente_telefone !== undefined && r.cliente_telefone !== null && !cliBase.telefoneSolicitante
      ? { telefoneSolicitante: String(r.cliente_telefone) }
      : {}),
    ...(r.cliente_documento && !cliBase.cpfCnpj ? { cpfCnpj: String(r.cliente_documento) } : {}),
    ...(r.cliente_email && !cliBase.email ? { email: String(r.cliente_email) } : {}),
  };

  const cliParsed = ClienteSnapshotSchema.safeParse(cliMerged);
  const rawItens = Array.isArray(snap.itens) ? snap.itens : [];
  const parsedItens = rawItens
    .map((it) => OrcamentoItemDraftSchema.safeParse(it))
    .filter((res) => res.success)
    .map((res) => res.data);

  // Blindagem contra tela branca (Bug B3): se todos os itens falharem no safeParse (registro legado/incompleto),
  // reconstrói um item mínimo seguro preservando título/quantidade/plano em vez de devolver `itens: []`.
  const itens =
    parsedItens.length > 0
      ? parsedItens
      : [
          (() => {
            const firstRaw = parseJsonObj(rawItens[0]);
            const rawPlanos = Array.isArray(firstRaw.planos) ? firstRaw.planos : [];
            const firstPl = parseJsonObj(rawPlanos[0]);
            return {
              id: typeof firstRaw.id === "string" && firstRaw.id ? firstRaw.id : `itm-recovered-${String(r.id ?? "1")}`,
              tipoOrcamentoId: typeof firstRaw.tipoOrcamentoId === "string" ? firstRaw.tipoOrcamentoId : null,
              tipoOrcamentoNome:
                typeof firstRaw.tipoOrcamentoNome === "string" && firstRaw.tipoOrcamentoNome.trim()
                  ? firstRaw.tipoOrcamentoNome.trim()
                  : "Serviço Personalizado",
              tituloServico:
                typeof firstRaw.tituloServico === "string" && firstRaw.tituloServico.trim()
                  ? firstRaw.tituloServico.trim()
                  : String(r.codigo_exibicao ?? "Item recuperado"),
              quantidade: Math.max(1, Number(firstRaw.quantidade ?? 1) || 1),
              unidadeComercial:
                typeof firstRaw.unidadeComercial === "string" && firstRaw.unidadeComercial.trim()
                  ? firstRaw.unidadeComercial.trim()
                  : "Un",
              prazoDiasUteis: Math.max(1, Math.trunc(Number(firstRaw.prazoDiasUteis ?? 4) || 4)),
              sangriaMm: Math.max(0, Number(firstRaw.sangriaMm ?? 3) || 0),
              travaFibra: Boolean(firstRaw.travaFibra),
              margemTipoPct: null,
              impostosTipoPct: null,
              ehTerceirizado: Boolean(firstRaw.ehTerceirizado),
              custoTerceirizado:
                firstRaw.custoTerceirizado !== undefined && firstRaw.custoTerceirizado !== null
                  ? Math.max(0, Number(firstRaw.custoTerceirizado) || 0)
                  : undefined,
              planos: [
                createBlankPlanoOrcamento({
                  nome: typeof firstPl.nome === "string" && firstPl.nome.trim() ? firstPl.nome.trim() : "Plano #1",
                  larguraCm: Math.max(0, Number(firstPl.larguraCm ?? 0) || 0),
                  alturaCm: Math.max(0, Number(firstPl.alturaCm ?? 0) || 0),
                  substratoCodigo: typeof firstPl.substratoCodigo === "string" ? firstPl.substratoCodigo : null,
                  substratoNome: typeof firstPl.substratoNome === "string" ? firstPl.substratoNome : null,
                  maquinaCodigo: typeof firstPl.maquinaCodigo === "string" ? firstPl.maquinaCodigo : null,
                  maquinaNome: typeof firstPl.maquinaNome === "string" ? firstPl.maquinaNome : null,
                  cores: typeof firstPl.cores === "string" ? firstPl.cores : "",
                }),
              ],
              acabamentos: [],
              insumosAvulsos: [],
              instalacao: {
                ativo: false,
                equipeDescricao: "Equipe Técnica Padrão",
                horasCampo: 0,
                valorHoraEquipe: 145,
                deslocamentoKm: 0,
                valorKm: 2.5,
                custoInfraEstrutura: 0,
                adicionalNoturnoShopping: false,
              },
              matriz: {
                ativo: false,
                descricao: "Faca Especial / Matriz CNC",
                reaproveitar: false,
                custoConfeccao: 180,
              },
              observacoesComerciais:
                typeof firstRaw.observacoesComerciais === "string" ? firstRaw.observacoesComerciais : "",
              instrucoesTecnicasInternas:
                typeof firstRaw.instrucoesTecnicasInternas === "string"
                  ? firstRaw.instrucoesTecnicasInternas
                  : "",
            };
          })(),
        ];

  const optNumOrNull = (val: unknown): number | null => {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  };
  const optNonNegInt = (val: unknown): number | undefined => {
    if (val === null || val === undefined || val === "") return undefined;
    const n = Math.trunc(Number(val));
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const persistedExtraFields = {
    agenciaNome: typeof snap.agenciaNome === "string" ? snap.agenciaNome : null,
    orcamentoPara:
      typeof snap.orcamentoPara === "string" && snap.orcamentoPara.trim()
        ? snap.orcamentoPara.trim()
        : "Cliente",
    dataRespostaPrevista:
      typeof snap.dataRespostaPrevista === "string" ? snap.dataRespostaPrevista : null,
    revalidadoEm:
      typeof snap.revalidadoEm === "string" ? snap.revalidadoEm : null,
    decisaoCliente:
      snap.decisaoCliente &&
      typeof snap.decisaoCliente === "object" &&
      !Array.isArray(snap.decisaoCliente) &&
      ((snap.decisaoCliente as Record<string, unknown>).acao === "aprovado" ||
        (snap.decisaoCliente as Record<string, unknown>).acao === "pedir_ajuste") &&
      typeof (snap.decisaoCliente as Record<string, unknown>).decididoEm === "string"
        ? {
            acao: (snap.decisaoCliente as Record<string, unknown>).acao as
              | "aprovado"
              | "pedir_ajuste",
            decididoEm: String((snap.decisaoCliente as Record<string, unknown>).decididoEm),
            nomeQuemDecidiu:
              typeof (snap.decisaoCliente as Record<string, unknown>).nomeQuemDecidiu === "string"
                ? String((snap.decisaoCliente as Record<string, unknown>).nomeQuemDecidiu)
                : null,
            comentario:
              typeof (snap.decisaoCliente as Record<string, unknown>).comentario === "string"
                ? String((snap.decisaoCliente as Record<string, unknown>).comentario)
                : null,
          }
        : null,
    tjPct: optNumOrNull(snap.tjPct),
    cvPct: optNumOrNull(snap.cvPct),
    caPct: optNumOrNull(snap.caPct),
    cePct: optNumOrNull(snap.cePct),
    ciPct: optNumOrNull(snap.ciPct),
    ovPct: optNumOrNull(snap.ovPct),
    issPct: optNumOrNull(snap.issPct),
    icmPct: optNumOrNull(snap.icmPct),
    ipiPct: optNumOrNull(snap.ipiPct),
    isvPct: optNumOrNull(snap.isvPct),
    freteValor:
      snap.freteValor !== undefined && snap.freteValor !== null
        ? Math.max(0, Number(snap.freteValor) || 0)
        : 0,
    descontoTipo: (snap.descontoTipo === "valor" ? "valor" : "percent") as "percent" | "valor",
    descontoValor:
      snap.descontoValor !== undefined && snap.descontoValor !== null
        ? Math.max(0, Number(snap.descontoValor) || 0)
        : 0,
    acrescimoValor:
      snap.acrescimoValor !== undefined && snap.acrescimoValor !== null
        ? Math.max(0, Number(snap.acrescimoValor) || 0)
        : 0,
    tipoMapaRkw: (snap.tipoMapaRkw === "ms1" || snap.tipoMapaRkw === "ms2"
      ? snap.tipoMapaRkw
      : "real") as "real" | "ms1" | "ms2",
    tempoProducaoDias: optNonNegInt(snap.tempoProducaoDias),
    atrasoMedioDias: optNonNegInt(snap.atrasoMedioDias),
    arredondarPrecoGe4:
      typeof snap.arredondarPrecoGe4 === "boolean" ? snap.arredondarPrecoGe4 : true,
    exibirValorTotalProposta:
      typeof snap.exibirValorTotalProposta === "boolean" ? snap.exibirValorTotalProposta : true,
  };

  const numeroSequencial = Number(r.numero_sequencial ?? 1001);
  const revisao = Number(r.revisao ?? 1);
  const codigoExibicao = r.codigo_exibicao
    ? String(r.codigo_exibicao)
    : formatCodigoOrcamento(numeroSequencial, revisao);

  const validPayload = OrcamentoPayloadSchema.safeParse({
    contactId: r.contact_id ? String(r.contact_id) : (snap.contactId ?? null),
    leadId: r.lead_id ? String(r.lead_id) : (snap.leadId ?? null),
    conversationId: r.conversation_id ? String(r.conversation_id) : (snap.conversationId ?? null),
    proposalId: r.proposal_id ? String(r.proposal_id) : (snap.proposalId ?? null),
    status: r.status ?? snap.status ?? "rascunho",
    validadeDias: Number(r.validade_dias ?? snap.validadeDias ?? 30),
    vendedorNome: String(r.vendedor_nome ?? snap.vendedorNome ?? "Atendimento Comercial"),
    cliente: cliParsed.success
      ? cliParsed.data
      : {
          clienteId: r.contact_id ? String(r.contact_id) : null,
          tipoPessoa: "PJ",
          grupoCliente: "empresa",
          nomeRazao: String(r.cliente_nome ?? "Cliente"),
          telefoneSolicitante: String(r.cliente_telefone ?? ""),
          cpfCnpj: r.cliente_documento ? String(r.cliente_documento) : null,
          email: r.cliente_email ? String(r.cliente_email) : null,
        },
    formaPagamento: r.forma_pagamento ?? snap.formaPagamento ?? "Pix",
    condicaoPagamento:
      snap.condicaoPagamento ??
      (String(r.forma_pagamento ?? "") === "BoletoPJ" ? "faturado" : "a_vista"),
    entradaPct: snap.entradaPct !== undefined ? Number(snap.entradaPct) : 0,
    entradaValorOverride:
      snap.entradaValorOverride !== undefined && snap.entradaValorOverride !== null
        ? Number(snap.entradaValorOverride)
        : null,
    prazoFaturamentoDias:
      snap.prazoFaturamentoDias !== undefined ? Number(snap.prazoFaturamentoDias) : 30,
    parcelasCredito: Number(r.parcelas_credito ?? snap.parcelasCredito ?? 1),
    condicaoPagamentoTexto: String(
      r.condicao_pagamento_texto ?? snap.condicaoPagamentoTexto ?? "PIX — À Vista",
    ),
    margemOverridePct:
      snap.margemOverridePct !== undefined ? (snap.margemOverridePct as number | null) : null,
    impostosOverridePct:
      snap.impostosOverridePct !== undefined ? (snap.impostosOverridePct as number | null) : null,
    comissaoOverridePct:
      snap.comissaoOverridePct !== undefined
        ? (snap.comissaoOverridePct as number | null)
        : r.comissao_pct !== undefined && r.comissao_pct !== null
          ? Number(r.comissao_pct)
          : null,
    taxaFinOverridePct:
      snap.taxaFinOverridePct !== undefined
        ? (snap.taxaFinOverridePct as number | null)
        : r.taxa_pagamento_pct !== undefined && r.taxa_pagamento_pct !== null
          ? Number(r.taxa_pagamento_pct)
          : null,
    ...persistedExtraFields,
    condicaoPagamentoId:
      typeof snap.condicaoPagamentoId === "string" ? snap.condicaoPagamentoId : null,
    quantidadeOs: Number(r.quantidade_os ?? snap.quantidadeOs ?? 1),
    prazoEntregaTexto: String(r.prazo_entrega_texto ?? snap.prazoEntregaTexto ?? "Entrega a combinar"),
    totalManualOverride:
      r.total_manual_override !== null && r.total_manual_override !== undefined
        ? Number(r.total_manual_override)
        : null,
    observacoesComerciais: String(
      r.observacoes_comerciais ?? snap.observacoesComerciais ?? "",
    ),
    instrucoesTecnicasInternas: String(
      r.instrucoes_tecnicas_internas ?? snap.instrucoesTecnicasInternas ?? "",
    ),
    itens: itens.length > 0 ? itens : [],
    overridesDetectados: Array.isArray(snap.overridesDetectados) ? snap.overridesDetectados : [],
  });

  const baseData: OrcamentoPayload = validPayload.success
    ? validPayload.data
    : {
        contactId: r.contact_id ? String(r.contact_id) : null,
        leadId: r.lead_id ? String(r.lead_id) : null,
        conversationId: r.conversation_id ? String(r.conversation_id) : null,
        proposalId: r.proposal_id ? String(r.proposal_id) : null,
        status: (String(r.status ?? "rascunho") as OrcamentoStatus) || "rascunho",
        validadeDias: Number(r.validade_dias ?? 30),
        vendedorNome: String(r.vendedor_nome ?? "Atendimento Comercial"),
        cliente: cliParsed.success
          ? cliParsed.data
          : {
              clienteId: r.contact_id ? String(r.contact_id) : null,
              tipoPessoa: "PJ",
              grupoCliente: "empresa",
              nomeRazao: String(r.cliente_nome ?? "Cliente"),
              nomeFantasia: null,
              cpfCnpj: r.cliente_documento ? String(r.cliente_documento) : null,
              inscricaoEstadual: null,
              inscricaoMunicipal: null,
              telefoneEmpresa: null,
              solicitanteNome: null,
              telefoneSolicitante: String(r.cliente_telefone ?? ""),
              email: r.cliente_email ? String(r.cliente_email) : null,
              enderecoCompleto: null,
            },
        formaPagamento: "Pix",
        condicaoPagamento: "a_vista",
        entradaPct: 0,
        prazoFaturamentoDias: 30,
        parcelasCredito: 1,
        condicaoPagamentoTexto: String(r.condicao_pagamento_texto ?? "PIX — À Vista"),
        margemOverridePct: null,
        impostosOverridePct: null,
        ...persistedExtraFields,
        totalManualOverride:
          r.total_manual_override !== null && r.total_manual_override !== undefined
            ? Number(r.total_manual_override)
            : null,
        observacoesComerciais: String(r.observacoes_comerciais ?? ""),
        instrucoesTecnicasInternas: String(r.instrucoes_tecnicas_internas ?? ""),
        itens,
        custoTotalCalculado: Number(r.custo_total ?? 0),
        valorTotalCalculado: Number(r.valor_total ?? 0),
        lucroLiquidoCalculado: Number(r.lucro_liquido ?? 0),
        overridesDetectados: [],
        incrementRevisao: false,
      };

  const snapSemaforo = snap.semaforoMargem;
  const semaforoMargem: SemaforoMargem =
    snapSemaforo === "indigo_saudavel" ||
    snapSemaforo === "ambar_atencao" ||
    snapSemaforo === "coral_abaixo_minimo"
      ? snapSemaforo
      : deriveSemaforo(Number(r.margem_lucro_pct ?? 0), minAlertPct);

  return {
    ...baseData,
    id: String(r.id),
    contactId: r.contact_id ? String(r.contact_id) : baseData.contactId ?? null,
    leadId: r.lead_id ? String(r.lead_id) : baseData.leadId ?? null,
    conversationId: r.conversation_id
      ? String(r.conversation_id)
      : baseData.conversationId ?? null,
    proposalId: r.proposal_id ? String(r.proposal_id) : baseData.proposalId ?? null,
    numeroSequencial,
    revisao,
    codigoExibicao,
    semaforoMargem,
    enviadoWhatsappEm: r.enviado_whatsapp_em ? String(r.enviado_whatsapp_em) : null,
    custoTotalCalculado: Number(r.custo_total ?? baseData.custoTotalCalculado ?? 0),
    valorTotalCalculado: Number(r.valor_total ?? baseData.valorTotalCalculado ?? 0),
    lucroLiquidoCalculado: Number(r.lucro_liquido ?? baseData.lucroLiquidoCalculado ?? 0),
    ativo: Boolean(r.ativo ?? true),
    criadoEm: r.created_at ? String(r.created_at) : new Date().toISOString(),
    atualizadoEm: r.updated_at ? String(r.updated_at) : new Date().toISOString(),
    isNew: false,
  };
}

function formatPhoneSmart(raw: string): string {
  const digits = onlyDigits(raw);
  if (digits.length === 13 && digits.startsWith("55")) {
    return formatTelefoneBR(digits.slice(2));
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    return formatTelefoneBR(digits.slice(2));
  }
  return formatTelefoneBR(raw);
}

export function mapContactRowToClienteRecord(c: Record<string, unknown>): ClienteRecord {
  const docRaw = c.cpf_cnpj ? String(c.cpf_cnpj) : null;
  const docDigits = onlyDigits(docRaw);
  const nameClean = c.name ? String(c.name).trim() : "";
  const displayClean = c.display_name ? String(c.display_name).trim() : "";
  const addressBookClean = c.address_book_name ? String(c.address_book_name).trim() : "";
  const phoneNumRaw = c.phone_number ? String(c.phone_number).trim() : "";
  // Na tabela `contacts`, `phone_whatsapp` costuma guardar a flag textual "sim"/"nao"
  // e não o número em si — só tratamos como telefone se contiver ao menos 8 dígitos.
  const phoneWhatsCandidate = c.phone_whatsapp ? String(c.phone_whatsapp).trim() : "";
  const phoneWhatsRaw = onlyDigits(phoneWhatsCandidate).length >= 8 ? phoneWhatsCandidate : "";

  const nome = nameClean || displayClean || addressBookClean || phoneNumRaw || "Contato CRM";
  const nomeFantasia =
    displayClean && nameClean && displayClean.toLowerCase() !== nameClean.toLowerCase()
      ? displayClean
      : addressBookClean &&
          addressBookClean.toLowerCase() !== nome.toLowerCase()
        ? addressBookClean
        : null;

  const primaryPhoneRaw = phoneNumRaw || phoneWhatsRaw;
  const secondaryPhoneRaw =
    phoneWhatsRaw && phoneNumRaw && onlyDigits(phoneNumRaw) !== onlyDigits(phoneWhatsRaw)
      ? phoneWhatsRaw
      : null;
  const addressParts = [
    c.street ? String(c.street) : null,
    c.number ? String(c.number) : null,
    c.complement ? String(c.complement) : null,
    c.district ? String(c.district) : null,
    c.city && c.state ? `${c.city}/${c.state}` : (c.city ? String(c.city) : null),
    c.zip_code ? `CEP ${c.zip_code}` : null,
  ].filter(Boolean);

  return {
    id: String(c.id),
    tipo_pessoa: docDigits.length === 14 ? "PJ" : "PF",
    grupo_cliente: "empresa",
    nome_razao: nome,
    nome_fantasia: nomeFantasia,
    cpf_cnpj: docRaw ? formatCpfCnpj(docRaw) : null,
    inscricao_estadual: c.inscricao_estadual ? String(c.inscricao_estadual) : null,
    inscricao_municipal: c.inscricao_municipal ? String(c.inscricao_municipal) : null,
    telefone_empresa: secondaryPhoneRaw ? formatPhoneSmart(secondaryPhoneRaw) : null,
    solicitante_nome: displayClean || nameClean || addressBookClean || nome,
    telefone_solicitante: primaryPhoneRaw ? formatPhoneSmart(primaryPhoneRaw) : "",
    endereco_completo: addressParts.length > 0 ? addressParts.join(" — ") : null,
    ativo: true,
    ...(c.email ? { email: String(c.email) } : {}),
  } as ClienteRecord;
}

export function mapCatalogProductRowToTemplate(
  row: Record<string, unknown>,
  catalog: { machines: MachineRecord[]; substrates: SubstrateRecord[]; finishes: FinishRecord[] },
): ProdutoTemplateRecord {
  const cfg = parseJsonObj(row.config_tecnica_grafica);
  const rawPlanos = Array.isArray(cfg.planos_padrao_json) ? cfg.planos_padrao_json : [];

  const larguraCm =
    typeof cfg.largura_padrao_cm === "number" && cfg.largura_padrao_cm > 0
      ? cfg.largura_padrao_cm
      : null;
  const alturaCm =
    typeof cfg.altura_padrao_cm === "number" && cfg.altura_padrao_cm > 0
      ? cfg.altura_padrao_cm
      : null;
  const subCodeCfg =
    typeof cfg.substrato_padrao_codigo === "string" && cfg.substrato_padrao_codigo.trim()
      ? cfg.substrato_padrao_codigo.trim()
      : null;
  const maqCodeCfg =
    typeof cfg.maquina_padrao_codigo === "string" && cfg.maquina_padrao_codigo.trim()
      ? cfg.maquina_padrao_codigo.trim()
      : null;

  const planos: ProdutoTemplateRecord["planos_padrao_json"] =
    rawPlanos.length > 0
      ? rawPlanos.map((rp, idx) => {
          const p = parseJsonObj(rp);
          const aplRaw = String(p.aplicacao ?? "grafico");
          const aplicacao =
            aplRaw === "comunicacao_visual" ||
            aplRaw === "editorial" ||
            aplRaw === "fachada" ||
            aplRaw === "personalizado"
              ? aplRaw
              : "grafico";
          return {
            nome: String(p.nome ?? `Plano #${idx + 1}`),
            aplicacao,
            largura_mm: Number(p.largura_mm ?? (larguraCm ? larguraCm * 10 : 210)),
            altura_mm: Number(p.altura_mm ?? (alturaCm ? alturaCm * 10 : 297)),
            paginas: typeof p.paginas === "number" && p.paginas >= 1 ? Math.round(p.paginas) : undefined,
            cores: String(p.cores ?? "4x4"),
            familia_maquina: String(p.familia_maquina ?? "digital_folha"),
            familia_substrato: String(p.familia_substrato ?? "papeis"),
            maquina_codigo:
              p.maquina_codigo !== undefined
                ? (p.maquina_codigo ? String(p.maquina_codigo) : null)
                : maqCodeCfg,
            maquina_nome: p.maquina_nome ? String(p.maquina_nome) : null,
            densidade_modo_id: p.densidade_modo_id ? String(p.densidade_modo_id) : null,
            substrato_perfil_key: p.substrato_perfil_key ? String(p.substrato_perfil_key) : null,
            substrato_especificacao: p.substrato_especificacao ? String(p.substrato_especificacao) : null,
            substrato_codigo:
              p.substrato_codigo !== undefined
                ? (p.substrato_codigo ? String(p.substrato_codigo) : null)
                : subCodeCfg,
            substrato_nome: p.substrato_nome ? String(p.substrato_nome) : null,
            observacoes: String(p.observacoes ?? ""),
          };
        })
      : larguraCm || alturaCm || subCodeCfg || maqCodeCfg
        ? [
            {
              nome: "Formato Padrão",
              aplicacao: "grafico",
              largura_mm: (larguraCm ?? 21) * 10,
              altura_mm: (alturaCm ?? 29.7) * 10,
              cores: "4x4",
              familia_maquina: "digital_folha",
              familia_substrato: "papeis",
              maquina_codigo: maqCodeCfg,
              maquina_nome:
                catalog.machines.find(
                  (m) => m.id === maqCodeCfg || m.preset_origem_codigo === maqCodeCfg,
                )?.nome ?? null,
              substrato_codigo: subCodeCfg,
              substrato_nome:
                catalog.substrates.find(
                  (s) => s.id === subCodeCfg || s.preset_origem_codigo === subCodeCfg,
                )?.nome ?? null,
              observacoes: "",
            },
          ]
        : [];

  const rawAcabComuns = Array.isArray(cfg.acabamentos_comuns_json)
    ? cfg.acabamentos_comuns_json
    : [];
  const hasExplicitAcabCodigos = Array.isArray(cfg.acabamentos_padrao_codigos);
  const rawAcabCodigos = hasExplicitAcabCodigos
    ? (cfg.acabamentos_padrao_codigos as unknown[]).map(String)
    : [];

  const finishesByCode = new Map(
    catalog.finishes.map((f) => [f.preset_origem_codigo || f.id, f]),
  );

  const acabamentos: ProdutoTemplateRecord["acabamentos_comuns_json"] =
    hasExplicitAcabCodigos
      ? rawAcabCodigos.map((cod) => {
          const ref = finishesByCode.get(cod);
          return {
            tipo: "cadastrado" as const,
            acabamento_codigo: cod,
            nome: ref?.nome ?? cod,
            unidade_calculo: ref?.unidade_calculo ?? "unidade",
            custo_manual: 0,
            fornecedor_obs: "",
          };
        })
      : rawAcabComuns.map((ac) => {
          if (typeof ac === "string") {
            return {
              tipo: "cadastrado" as const,
              acabamento_codigo: null,
              nome: ac,
              unidade_calculo: "unidade",
              custo_manual: 0,
              fornecedor_obs: "",
            };
          }
          const o = parseJsonObj(ac);
          return {
            tipo: (o.tipo === "terceirizado" ? "terceirizado" : "cadastrado") as
              | "cadastrado"
              | "terceirizado",
            acabamento_codigo: o.acabamento_codigo ? String(o.acabamento_codigo) : null,
            nome: String(o.nome ?? "Acabamento"),
            unidade_calculo: String(o.unidade_calculo ?? "unidade"),
            custo_manual: Number(o.custo_manual ?? 0),
            fornecedor_obs: String(o.fornecedor_obs ?? ""),
          };
        });

  const rawGe4Checklist = Array.isArray(cfg.ge4_ac_checklist)
    ? (cfg.ge4_ac_checklist as Array<Record<string, unknown>>)
        .filter((x) => x && typeof x.sigla === "string")
        .map((x) => ({
          sigla: String(x.sigla),
          codigo: String(x.codigo ?? x.sigla),
          auto: Boolean(x.auto),
        }))
    : undefined;

  const sangriaPadraoResolved =
    typeof cfg.sangria_padrao_mm === "number"
      ? cfg.sangria_padrao_mm
      : cfg.ge4_sangr === "N"
        ? 0
        : 3;

  return {
    id: String(row.id),
    nome: String(row.nome),
    codigo: row.codigo ? String(row.codigo) : undefined,
    categoria: row.categoria ? String(row.categoria) : undefined,
    sangria_padrao_mm: sangriaPadraoResolved,
    exige_paginas: Boolean(cfg.exige_paginas),
    exige_vias: Boolean(cfg.exige_vias),
    trava_fibra: Boolean(cfg.trava_fibra),
    motor_calculo: cfg.motor_calculo ? String(cfg.motor_calculo) : undefined,
    processo_impressao: cfg.processo_impressao ? String(cfg.processo_impressao) : undefined,
    num_vias_padrao: typeof cfg.num_vias_padrao === "number" ? cfg.num_vias_padrao : undefined,
    folhas_por_bloco_padrao:
      typeof cfg.folhas_por_bloco_padrao === "number" ? cfg.folhas_por_bloco_padrao : undefined,
    paginas_por_caderno:
      typeof cfg.paginas_por_caderno === "number" ? cfg.paginas_por_caderno : undefined,
    margem_padrao_pct:
      typeof cfg.margem_padrao_pct === "number" ? cfg.margem_padrao_pct : null,
    impostos_padrao_pct:
      typeof cfg.impostos_padrao_pct === "number" ? cfg.impostos_padrao_pct : null,
    planos_padrao_json: planos,
    acabamentos_comuns_json: acabamentos,
    materiais_mais_usados_keys: Array.isArray(cfg.materiais_mais_usados_keys)
      ? (cfg.materiais_mais_usados_keys as unknown[]).map(String).filter(Boolean)
      : undefined,
    sobra_acabamento_padrao:
      cfg.sobra_acabamento_padrao && typeof cfg.sobra_acabamento_padrao === "object"
        ? (cfg.sobra_acabamento_padrao as ProdutoTemplateRecord["sobra_acabamento_padrao"])
        : undefined,
    bobina_nesting_padrao:
      cfg.bobina_nesting_padrao && typeof cfg.bobina_nesting_padrao === "object"
        ? (cfg.bobina_nesting_padrao as ProdutoTemplateRecord["bobina_nesting_padrao"])
        : undefined,
    corte_chapa_padrao:
      cfg.corte_chapa_padrao && typeof cfg.corte_chapa_padrao === "object"
        ? (cfg.corte_chapa_padrao as ProdutoTemplateRecord["corte_chapa_padrao"])
        : undefined,
    chapa_modo_cobranca_padrao:
      cfg.chapa_modo_cobranca_padrao === "auto" ||
      cfg.chapa_modo_cobranca_padrao === "fracao_m2" ||
      cfg.chapa_modo_cobranca_padrao === "chapa_inteira"
        ? cfg.chapa_modo_cobranca_padrao
        : undefined,
    metalon_config_padrao:
      cfg.metalon_config_padrao && typeof cfg.metalon_config_padrao === "object"
        ? (cfg.metalon_config_padrao as ProdutoTemplateRecord["metalon_config_padrao"])
        : undefined,
    bloco_capa_contracapa_padrao:
      cfg.bloco_capa_contracapa_padrao && typeof cfg.bloco_capa_contracapa_padrao === "object"
        ? (cfg.bloco_capa_contracapa_padrao as ProdutoTemplateRecord["bloco_capa_contracapa_padrao"])
        : undefined,
    banner_config:
      cfg.banner_config && typeof cfg.banner_config === "object"
        ? (cfg.banner_config as ProdutoTemplateRecord["banner_config"])
        : undefined,
    lona_ilhos_config:
      cfg.lona_ilhos_config && typeof cfg.lona_ilhos_config === "object"
        ? (cfg.lona_ilhos_config as ProdutoTemplateRecord["lona_ilhos_config"])
        : undefined,
    adesivo_config:
      cfg.adesivo_config && typeof cfg.adesivo_config === "object"
        ? (cfg.adesivo_config as ProdutoTemplateRecord["adesivo_config"])
        : undefined,
    fita_dupla_face_config:
      cfg.fita_dupla_face_config && typeof cfg.fita_dupla_face_config === "object"
        ? (cfg.fita_dupla_face_config as ProdutoTemplateRecord["fita_dupla_face_config"])
        : undefined,
    editorial_config:
      cfg.editorial_config && typeof cfg.editorial_config === "object"
        ? (cfg.editorial_config as ProdutoTemplateRecord["editorial_config"])
        : undefined,
    chapa_config:
      cfg.chapa_config && typeof cfg.chapa_config === "object"
        ? (cfg.chapa_config as ProdutoTemplateRecord["chapa_config"])
        : undefined,
    ge4_codigo: cfg.ge4_codigo ? String(cfg.ge4_codigo) : null,
    ge4_sigla: cfg.ge4_sigla ? String(cfg.ge4_sigla) : null,
    ge4_sangr: cfg.ge4_sangr ? String(cfg.ge4_sangr) : null,
    ge4_ac_checklist: rawGe4Checklist,
    ge4_cmlst: Array.isArray(cfg.ge4_cmlst) ? (cfg.ge4_cmlst as unknown[]).map(String) : undefined,
    ncm_padrao: cfg.ncm_padrao ? String(cfg.ncm_padrao) : undefined,
    cfop_padrao: cfg.cfop_padrao ? String(cfg.cfop_padrao) : undefined,
    csosn_cst_padrao: cfg.csosn_cst_padrao ? String(cfg.csosn_cst_padrao) : undefined,
    codigo_servico_municipal: cfg.codigo_servico_municipal
      ? String(cfg.codigo_servico_municipal)
      : undefined,
    unidade_padrao: cfg.unidade_padrao ? String(cfg.unidade_padrao) : undefined,
    valor_minimo_item: typeof cfg.valor_minimo_item === "number" ? cfg.valor_minimo_item : undefined,
    tipo_nota_fiscal:
      cfg.tipo_nota_fiscal === "nfe" ||
      cfg.tipo_nota_fiscal === "nfse" ||
      cfg.tipo_nota_fiscal === "ambos"
        ? cfg.tipo_nota_fiscal
        : undefined,
    iss_pct: typeof cfg.iss_pct === "number" ? cfg.iss_pct : undefined,
    icms_pct: typeof cfg.icms_pct === "number" ? cfg.icms_pct : undefined,
    ipi_pct: typeof cfg.ipi_pct === "number" ? cfg.ipi_pct : undefined,
    aba_padrao_cm: typeof cfg.aba_padrao_cm === "number" ? cfg.aba_padrao_cm : undefined,
    refile_padrao_mm: typeof cfg.refile_padrao_mm === "number" ? cfg.refile_padrao_mm : undefined,
    solda_padrao_cm: typeof cfg.solda_padrao_cm === "number" ? cfg.solda_padrao_cm : undefined,
    observacao_padrao_os: cfg.observacao_padrao_os ? String(cfg.observacao_padrao_os) : undefined,
    tabela_precos_qtd: Array.isArray(cfg.tabela_precos_qtd)
      ? (cfg.tabela_precos_qtd as Array<Record<string, unknown>>)
          .filter((r) => Number(r?.quantidade) >= 1 && Number(r?.preco_total) >= 0)
          .map((r) => ({
            quantidade: Number(r.quantidade),
            preco_total: Number(r.preco_total),
          }))
      : undefined,
    ativo: Boolean(row.ativo ?? true),
  };
}

export async function ensureContactFromSnapshot(
  supabase: SupabaseClient,
  organizationId: string,
  userId: string,
  orcRow: Record<string, unknown>,
): Promise<{ contactId: string; created: boolean }> {
  const existingId = typeof orcRow.contact_id === "string" && orcRow.contact_id ? orcRow.contact_id : null;
  if (existingId) {
    const { data: contact, error } = await supabase
      .from("contacts")
      .select("id, is_personal, is_merged_into")
      .eq("organization_id", organizationId)
      .eq("id", existingId)
      .maybeSingle();

    if (error) throwOrcPgError(error, "verificar contato do orçamento");
    if (contact) {
      if ((contact as { is_personal?: boolean }).is_personal === true) {
        throw new RepoError("validation_failed", "Contato vinculado está marcado como pessoal.", 422);
      }
      if (!(contact as { is_merged_into?: string | null }).is_merged_into) {
        return { contactId: existingId, created: false };
      }
    }
  }

  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);
  const nome = String(
    orcRow.cliente_nome ?? cliSnap.nomeRazao ?? "Cliente sem nome",
  ).trim() || "Cliente sem nome";
  const rawPhone = String(
    orcRow.cliente_telefone ?? cliSnap.telefoneSolicitante ?? cliSnap.telefoneEmpresa ?? "",
  ).trim();
  const phoneNormalized = normalizePhoneBR(rawPhone);
  const emailNormalized = normalizeEmailOrNull(orcRow.cliente_email ?? cliSnap.email);
  const docRaw = String(orcRow.cliente_documento ?? cliSnap.cpfCnpj ?? "").trim();
  const docFormatted = docRaw && onlyDigits(docRaw).length > 0 ? formatCpfCnpj(docRaw) : null;

  if (phoneNormalized) {
    const foundByPhone = await encontrarContatoPorTelefone(supabase, organizationId, phoneNormalized);
    if (foundByPhone) {
      await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), foundByPhone.id, orcRow);
      return { contactId: foundByPhone.id, created: false };
    }
  }

  if (emailNormalized) {
    const foundByEmail = await encontrarContatoPorEmail(supabase, organizationId, emailNormalized);
    if (foundByEmail) {
      await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), foundByEmail.id, orcRow);
      return { contactId: foundByEmail.id, created: false };
    }
  }

  const digitsDoc = onlyDigits(docFormatted);
  const cpfHash = digitsDoc.length === 11 ? hashCpf(digitsDoc) : null;
  if (cpfHash) {
    const foundByCpf = await encontrarContatoPorCpfHash(supabase, organizationId, cpfHash);
    if (foundByCpf) {
      await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), foundByCpf.id, orcRow);
      return { contactId: foundByCpf.id, created: false };
    }
  }

  const cpfFields =
    digitsDoc.length === 11 ? await camposCpfParaGravar(supabase, digitsDoc) : {};

  const { data: inserted, error: insErr } = await supabase
    .from("contacts")
    .insert({
      organization_id: organizationId,
      name: nome,
      display_name: nome,
      phone_number: phoneNormalized,
      email: emailNormalized,
      cpf_cnpj: docFormatted,
      inscricao_estadual: cliSnap.inscricaoEstadual ? String(cliSnap.inscricaoEstadual) : null,
      inscricao_municipal: cliSnap.inscricaoMunicipal ? String(cliSnap.inscricaoMunicipal) : null,
      contact_type: "cliente",
      source: "manual",
      created_by_user_id: userId,
      ...cpfFields,
    })
    .select("id")
    .single();

  if (insErr) {
    if (insErr.code === "23505") {
      if (phoneNormalized) {
        const retryPhone = await encontrarContatoPorTelefone(supabase, organizationId, phoneNormalized);
        if (retryPhone) {
          await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), retryPhone.id, orcRow);
          return { contactId: retryPhone.id, created: false };
        }
      }
      if (emailNormalized) {
        const retryEmail = await encontrarContatoPorEmail(supabase, organizationId, emailNormalized);
        if (retryEmail) {
          await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), retryEmail.id, orcRow);
          return { contactId: retryEmail.id, created: false };
        }
      }
      if (cpfHash) {
        const retryCpf = await encontrarContatoPorCpfHash(supabase, organizationId, cpfHash);
        if (retryCpf) {
          await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), retryCpf.id, orcRow);
          return { contactId: retryCpf.id, created: false };
        }
      }
      throw new RepoError(
        "conflict",
        "Já existe um contato cadastrado com este telefone, e-mail ou CPF.",
        409,
      );
    }
    throwOrcPgError(insErr, "salvar contato a partir do orçamento");
  }

  const contactId = String((inserted as { id: string }).id);
  await syncOrcamentoContactLink(supabase, organizationId, String(orcRow.id), contactId, orcRow);
  return { contactId, created: true };
}

async function syncOrcamentoContactLink(
  supabase: SupabaseClient,
  organizationId: string,
  orcamentoId: string,
  contactId: string,
  orcRow: Record<string, unknown>,
) {
  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);
  const payloadJson = parseJsonObj(orcRow.payload_json);
  const { error } = await supabase
    .from("mg_orcamentos")
    .update({
      contact_id: contactId,
      cliente_snapshot_json: {
        ...cliSnap,
        clienteId: contactId,
      },
      payload_json: {
        ...payloadJson,
        contactId,
        cliente: {
          ...parseJsonObj(payloadJson.cliente),
          ...cliSnap,
          clienteId: contactId,
        },
      },
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("id", orcamentoId);

  if (error) throwOrcPgError(error, "vincular contato ao orçamento");
}

export async function salvarSnapshotComoContato(
  supabase: SupabaseClient,
  organizationId: string,
  userId: string,
  orcamentoId: string,
): Promise<{ contactId: string; created: boolean }> {
  const { data: orcRow, error } = await supabase
    .from("mg_orcamentos")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("id", orcamentoId)
    .maybeSingle();

  if (error) throwOrcPgError(error, "consultar orçamento para salvar contato");
  if (!orcRow) {
    throw new RepoError("not_found", "Orçamento não encontrado.", 404);
  }

  return ensureContactFromSnapshot(supabase, organizationId, userId, orcRow as Record<string, unknown>);
}

export async function loadOrcamentosContextoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  opts?: {
    selectedContactId?: string | null;
    selectedConversationId?: string | null;
    selectedLeadId?: string | null;
  },
): Promise<{
  tenantEmpresa: TenantEmpresaInfo;
  configFinanceira: ConfigFinanceiraCompleta;
  clientes: ClienteRecord[];
  selectedCliente: ClienteRecord | null;
  tiposOrcamento: ProdutoTemplateRecord[];
  machines: MachineRecord[];
  substrates: SubstrateRecord[];
  finishes: FinishRecord[];
}> {
  const adminSupabase = createAdminClient();
  const CONTACT_COLS =
    "id, name, display_name, address_book_name, email, phone_number, phone_whatsapp, cpf_cnpj, inscricao_estadual, inscricao_municipal, zip_code, street, number, complement, district, city, state";

  const [orgRes, integRes, configFinanceira, catalog, contactsRes, productsRes] = await Promise.all([
    supabase
      .from("organizations")
      .select("id, legal_name, display_name, cnpj")
      .eq("id", organizationId)
      .maybeSingle(),
    adminSupabase
      .from("mg_integracoes")
      .select(
        "inscricao_estadual, inscricao_municipal, endereco_completo, cep, cidade, uf, email_comercial",
      )
      .eq("organization_id", organizationId)
      .maybeSingle(),
    obterConfigFinanceiraOrg(supabase, organizationId),
    listarCatalogoCalculoOrg(supabase, organizationId),
    supabase
      .from("contacts")
      .select(CONTACT_COLS)
      .eq("organization_id", organizationId)
      .is("is_merged_into", null)
      .eq("is_blocked", false)
      .eq("is_personal", false)
      .order("last_activity_at", { ascending: false, nullsFirst: false })
      .limit(2000),
    supabase
      .from("catalog_products")
      .select("id, codigo, nome, categoria, config_tecnica_grafica, ativo")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("nome", { ascending: true })
      .limit(300),
  ]);

  if (orgRes.error) throwOrcPgError(orgRes.error, "consultar dados da organização");
  if (integRes.error) throwOrcPgError(integRes.error, "consultar parâmetros fiscais da organização");

  const orgRow = (orgRes.data as Record<string, unknown> | null) ?? null;
  const integRow = (integRes.data as Record<string, unknown> | null) ?? null;
  const enderecoInteg =
    (integRow?.endereco_completo ? String(integRow.endereco_completo).trim() : "") ||
    [
      integRow?.cidade && integRow?.uf
        ? `${integRow.cidade}/${integRow.uf}`
        : (integRow?.cidade ?? null),
      integRow?.cep ? `CEP ${integRow.cep}` : null,
    ]
      .filter(Boolean)
      .join(" • ");

  const empCfg = configFinanceira.empresa_grafica_json;
  const enderecoEmpCfg = empCfg ? formatEmpresaEnderecoCompleto(empCfg) : "";
  const telefoneEmpCfg = [empCfg?.telefone, empCfg?.whatsapp]
    .map((v) => (v ? String(v).trim() : ""))
    .filter(Boolean)
    .join(" / ");
  const emailEmpCfg =
    (empCfg?.email ? String(empCfg.email).trim() : "") ||
    (integRow?.email_comercial ? String(integRow.email_comercial).trim() : "");

  const tenantEmpresa: TenantEmpresaInfo = {
    ...DEFAULT_TENANT_EMPRESA,
    id: organizationId,
    nomeFantasia:
      (empCfg?.nome_fantasia ? String(empCfg.nome_fantasia).trim() : "") ||
      (empCfg?.razao_social ? String(empCfg.razao_social).trim() : "") ||
      (orgRow?.display_name ? String(orgRow.display_name).trim() : "") ||
      DEFAULT_TENANT_EMPRESA.nomeFantasia,
    razaoSocial:
      (empCfg?.razao_social ? String(empCfg.razao_social).trim() : "") ||
      (orgRow?.legal_name ? String(orgRow.legal_name).trim() : "") ||
      DEFAULT_TENANT_EMPRESA.razaoSocial,
    cnpj:
      (empCfg?.cnpj ? String(empCfg.cnpj).trim() : "") ||
      (orgRow?.cnpj ? String(orgRow.cnpj).trim() : "") ||
      DEFAULT_TENANT_EMPRESA.cnpj,
    inscricaoEstadual:
      (empCfg?.inscricao_estadual ? String(empCfg.inscricao_estadual).trim() : "") ||
      (integRow?.inscricao_estadual ? String(integRow.inscricao_estadual).trim() : "") ||
      "ISENTO",
    telefoneWhatsapp: telefoneEmpCfg || DEFAULT_TENANT_EMPRESA.telefoneWhatsapp,
    email: emailEmpCfg || null,
    enderecoCompleto: enderecoEmpCfg || enderecoInteg || DEFAULT_TENANT_EMPRESA.enderecoCompleto,
    logoUrl:
      (empCfg?.logo_url ? String(empCfg.logo_url).trim() : "") || DEFAULT_TENANT_EMPRESA.logoUrl,
  };

  if (contactsRes.error) throwOrcPgError(contactsRes.error, "listar contatos do CRM");
  if (productsRes.error) throwOrcPgError(productsRes.error, "listar produtos técnicos");

  const clientes = (contactsRes.data ?? []).map((c) =>
    mapContactRowToClienteRecord(c as Record<string, unknown>),
  );

  // Resolver explicitamente o cliente quando aberto a partir do Inbox ou Kanban
  let resolvedContactId =
    opts?.selectedContactId && isUuid(opts.selectedContactId) ? opts.selectedContactId : null;

  if (!resolvedContactId && opts?.selectedConversationId && isUuid(opts.selectedConversationId)) {
    const { data: convRow } = await adminSupabase
      .from("conversations")
      .select("contact_id")
      .eq("organization_id", organizationId)
      .eq("id", opts.selectedConversationId)
      .maybeSingle();
    if (convRow && typeof (convRow as Record<string, unknown>).contact_id === "string") {
      resolvedContactId = String((convRow as Record<string, unknown>).contact_id);
    }
  }
  if (!resolvedContactId && opts?.selectedLeadId && isUuid(opts.selectedLeadId)) {
    const { data: leadRow } = await adminSupabase
      .from("crm_leads")
      .select("contact_id")
      .eq("organization_id", organizationId)
      .eq("id", opts.selectedLeadId)
      .maybeSingle();
    if (leadRow && typeof (leadRow as Record<string, unknown>).contact_id === "string") {
      resolvedContactId = String((leadRow as Record<string, unknown>).contact_id);
    }
  }

  let selectedCliente: ClienteRecord | null = resolvedContactId
    ? (clientes.find((c) => c.id === resolvedContactId) ?? null)
    : null;

  if (!selectedCliente && resolvedContactId) {
    const { data: directContact } = await adminSupabase
      .from("contacts")
      .select(CONTACT_COLS)
      .eq("organization_id", organizationId)
      .eq("id", resolvedContactId)
      .maybeSingle();
    if (directContact) {
      selectedCliente = mapContactRowToClienteRecord(directContact as Record<string, unknown>);
      clientes.unshift(selectedCliente);
    }
  }

  const tiposOrcamento = (productsRes.data ?? [])
    .map((p) => mapCatalogProductRowToTemplate(p as Record<string, unknown>, catalog))
    .sort((a, b) => {
      const aHasPlan = a.planos_padrao_json.length > 0 ? 0 : 1;
      const bHasPlan = b.planos_padrao_json.length > 0 ? 0 : 1;
      if (aHasPlan !== bHasPlan) return aHasPlan - bHasPlan;
      return a.nome.localeCompare(b.nome);
    });

  return {
    tenantEmpresa,
    configFinanceira,
    clientes,
    selectedCliente,
    tiposOrcamento,
    machines: catalog.machines,
    substrates: catalog.substrates,
    finishes: catalog.finishes,
  };
}

export async function listarOrcamentosOrg(
  supabase: SupabaseClient,
  organizationId: string,
  opts?: {
    includeInactive?: boolean;
    status?: string | null;
    leadId?: string | null;
    contactId?: string | null;
    minAlertPct?: number;
  },
): Promise<OrcamentoRecord[]> {
  let q = supabase
    .from("mg_orcamentos")
    .select("*")
    .eq("organization_id", organizationId)
    .order("updated_at", { ascending: false })
    .limit(500);

  if (!opts?.includeInactive) {
    q = q.eq("ativo", true);
  }
  if (opts?.status && opts.status !== "todos") {
    q = q.eq("status", opts.status);
  }
  if (opts?.leadId && isUuid(opts.leadId)) {
    q = q.eq("lead_id", opts.leadId);
  }
  if (opts?.contactId && isUuid(opts.contactId)) {
    q = q.eq("contact_id", opts.contactId);
  }

  const { data, error } = await q;
  if (error) throwOrcPgError(error, "listar orçamentos técnicos");

  return (data ?? []).map((r) =>
    mapOrcamentoRow(r as Record<string, unknown>, opts?.minAlertPct ?? 20),
  );
}

export async function buscarOrcamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<OrcamentoRecord> {
  if (!isUuid(id)) {
    throw new RepoError("validation_failed", "Identificador de orçamento inválido.", 422);
  }

  const [{ data, error }, configFinanceira] = await Promise.all([
    supabase
      .from("mg_orcamentos")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("id", id)
      .maybeSingle(),
    obterConfigFinanceiraOrg(supabase, organizationId),
  ]);

  if (error) throwOrcPgError(error, "buscar orçamento técnico");
  if (!data) {
    throw new RepoError("not_found", "Orçamento não encontrado.", 404);
  }
  return mapOrcamentoRow(
    data as Record<string, unknown>,
    configFinanceira.margem_minima_alerta_pct,
  );
}

async function syncOrcamentoChildren(params: {
  supabase: SupabaseClient;
  organizationId: string;
  orcamentoId: string;
  payload: OrcamentoPayload;
  calc: CalculatedOrcamentoResult;
  catalog: CatalogoCalculo;
}): Promise<void> {
  const { supabase, organizationId, orcamentoId, payload, calc, catalog } = params;

  const { error: delItemsErr } = await supabase
    .from("mg_orcamento_itens")
    .delete()
    .eq("organization_id", organizationId)
    .eq("orcamento_id", orcamentoId);
  if (delItemsErr) throwOrcPgError(delItemsErr, "limpar itens anteriores do orçamento");

  const { error: delOvErr } = await supabase
    .from("mg_orcamento_overrides")
    .delete()
    .eq("organization_id", organizationId)
    .eq("orcamento_id", orcamentoId);
  if (delOvErr) throwOrcPgError(delOvErr, "limpar overrides do orçamento");

  const subIdByKey = new Map<string, string>();
  for (const s of catalog.substrates) {
    subIdByKey.set(s.id, s.id);
    if (s.preset_origem_codigo) subIdByKey.set(s.preset_origem_codigo, s.id);
  }
  const maqIdByKey = new Map<string, string>();
  for (const m of catalog.machines) {
    maqIdByKey.set(m.id, m.id);
    if (m.preset_origem_codigo) maqIdByKey.set(m.preset_origem_codigo, m.id);
  }

  for (let i = 0; i < payload.itens.length; i++) {
    const item = payload.itens[i]!;
    const itemCalc = calc.itens[i];
    const catalogProductId = isUuid(item.tipoOrcamentoId) ? item.tipoOrcamentoId : null;

    const { data: insItem, error: itemErr } = await supabase
      .from("mg_orcamento_itens")
      .insert({
        organization_id: organizationId,
        orcamento_id: orcamentoId,
        ordem: i + 1,
        catalog_product_id: catalogProductId,
        titulo_servico: item.tituloServico,
        quantidade: item.quantidade,
        unidade_comercial: item.unidadeComercial,
        prazo_dias_uteis: item.prazoDiasUteis,
        sangria_mm: item.sangriaMm,
        trava_fibra: item.travaFibra,
        custo_total: itemCalc?.custoTotalItem ?? 0,
        valor_total: itemCalc?.valorVendaItemComTaxas ?? 0,
        dados_json: item,
      })
      .select("id")
      .single();

    if (itemErr || !insItem) throwOrcPgError(itemErr ?? {}, "gravar item do orçamento");
    const itemDbId = String((insItem as { id: string }).id);

    if (item.planos.length > 0) {
      const planRows = item.planos.map((p, pIdx) => ({
        organization_id: organizationId,
        orcamento_item_id: itemDbId,
        ordem: pIdx + 1,
        nome: p.nome,
        substrato_id: p.substratoCodigo ? (subIdByKey.get(p.substratoCodigo) ?? null) : null,
        maquina_id: p.maquinaCodigo ? (maqIdByKey.get(p.maquinaCodigo) ?? null) : null,
        largura_cm: p.larguraCm,
        altura_cm: p.alturaCm,
        paginas_ou_vias: p.paginasOuVias,
        cores: p.cores,
        densidade: p.densidade,
        nesting_modo: p.cutMode,
        dados_json: p,
      }));
      const { error: planErr } = await supabase.from("mg_orcamento_planos").insert(planRows);
      if (planErr) throwOrcPgError(planErr, "gravar planos técnicos do orçamento");
    }
  }

  if (calc.overridesDetectados.length > 0) {
    const ovRows = calc.overridesDetectados.map((ov) => ({
      organization_id: organizationId,
      orcamento_id: orcamentoId,
      escopo: ov.escopo,
      campo: ov.campo,
      valor_automatico: ov.valorAutomatico,
      valor_manual: ov.valorManual,
    }));
    const { error: ovErr } = await supabase.from("mg_orcamento_overrides").insert(ovRows);
    if (ovErr) throwOrcPgError(ovErr, "gravar overrides do orçamento");
  }
}

const DEFAULT_INSTALACAO_VALOR_HORA = 145;
const DEFAULT_INSTALACAO_VALOR_KM = 2.5;
const DEFAULT_INSTALACAO_CUSTO_INFRA = 0;
const DEFAULT_MATRIZ_CUSTO_CONFECCAO = 180;
const DEFAULT_METALON_CUSTO_BARRA = 54;

export async function hydrateHiddenPricingForRestrictedRole(
  supabase: SupabaseClient,
  organizationId: string,
  payload: OrcamentoPayload,
  existingQuoteId?: string | null,
): Promise<{
  payload: OrcamentoPayload;
  prevRow: Record<string, unknown> | null;
}> {
  let prevRow: Record<string, unknown> | null = null;
  // Papel restrito (`!podeVerCustos`) nunca pode injetar overrides financeiros,
  // custos RKW, margem %, total manual ou custos internos de materiais/instalação/matriz pela API;
  // descartamos tudo antes de hidratar do banco.
  let next: OrcamentoPayload = {
    ...payload,
    margemOverridePct: null,
    impostosOverridePct: null,
    totalManualOverride: null,
    overridesDetectados: [],
    itens: payload.itens.map((it) => ({
      ...it,
      margemTipoPct: null,
      impostosTipoPct: null,
      valorManualOverride: null,
      custoTerceirizado: null,
      planos: it.planos.map((pl) => ({
        ...pl,
        custoHoraRkwOverride: null,
        horasMaquinaOverride: null,
        custoUnitarioSubstratoOverride: null,
        ...(pl.metalonConfig
          ? {
              metalonConfig: {
                ...pl.metalonConfig,
                custoPorBarra: DEFAULT_METALON_CUSTO_BARRA,
              },
            }
          : {}),
      })),
      acabamentos: it.acabamentos.map((ac) => ({
        ...ac,
        custoManualOverride: null,
      })),
      insumosAvulsos: it.insumosAvulsos.map((ins) => ({
        ...ins,
        custoUnitario: 0,
      })),
      instalacao: {
        ...it.instalacao,
        valorHoraEquipe: DEFAULT_INSTALACAO_VALOR_HORA,
        valorKm: DEFAULT_INSTALACAO_VALOR_KM,
        custoInfraEstrutura: DEFAULT_INSTALACAO_CUSTO_INFRA,
      },
      matriz: {
        ...it.matriz,
        custoConfeccao: DEFAULT_MATRIZ_CUSTO_CONFECCAO,
      },
    })),
  };

  if (existingQuoteId && isUuid(existingQuoteId)) {
    const { data: prevData, error: prevErr } = await supabase
      .from("mg_orcamentos")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("id", existingQuoteId)
      .maybeSingle();

    if (prevErr) throwOrcPgError(prevErr, "localizar orçamento para preservar parâmetros ocultos");
    if (prevData) {
      prevRow = prevData as Record<string, unknown>;
      const prevPayload = parseJsonObj(prevRow.payload_json);
      const prevItens = Array.isArray(prevPayload.itens) ? prevPayload.itens : [];
      const prevById = new Map<string, Record<string, unknown>>();
      for (const it of prevItens) {
        if (it && typeof it === "object") {
          const obj = it as Record<string, unknown>;
          if (typeof obj.id === "string") prevById.set(obj.id, obj);
        }
      }

      next = {
        ...next,
        margemOverridePct:
          next.margemOverridePct ??
          (typeof prevPayload.margemOverridePct === "number" ? prevPayload.margemOverridePct : null),
        impostosOverridePct:
          next.impostosOverridePct ??
          (typeof prevPayload.impostosOverridePct === "number" ? prevPayload.impostosOverridePct : null),
        totalManualOverride:
          next.totalManualOverride ??
          (prevRow.total_manual_override !== null && prevRow.total_manual_override !== undefined
            ? Number(prevRow.total_manual_override)
            : null),
        itens: next.itens.map((it) => {
          const prevIt = prevById.get(it.id);
          if (!prevIt) return it;
          const prevPlanos = Array.isArray(prevIt.planos) ? prevIt.planos : [];
          const prevPlanById = new Map<string, Record<string, unknown>>();
          for (const pl of prevPlanos) {
            if (pl && typeof pl === "object") {
              const pObj = pl as Record<string, unknown>;
              if (typeof pObj.id === "string") prevPlanById.set(pObj.id, pObj);
            }
          }
          const prevAcabs = Array.isArray(prevIt.acabamentos) ? prevIt.acabamentos : [];
          const prevAcabById = new Map<string, Record<string, unknown>>();
          for (const ac of prevAcabs) {
            if (ac && typeof ac === "object") {
              const aObj = ac as Record<string, unknown>;
              if (typeof aObj.id === "string") prevAcabById.set(aObj.id, aObj);
            }
          }
          const prevInsumos = Array.isArray(prevIt.insumosAvulsos) ? prevIt.insumosAvulsos : [];
          const prevInsumoById = new Map<string, Record<string, unknown>>();
          for (const ins of prevInsumos) {
            if (ins && typeof ins === "object") {
              const iObj = ins as Record<string, unknown>;
              if (typeof iObj.id === "string") prevInsumoById.set(iObj.id, iObj);
            }
          }
          const prevInstalacao =
            prevIt.instalacao && typeof prevIt.instalacao === "object"
              ? (prevIt.instalacao as Record<string, unknown>)
              : null;
          const prevMatriz =
            prevIt.matriz && typeof prevIt.matriz === "object"
              ? (prevIt.matriz as Record<string, unknown>)
              : null;

          return {
            ...it,
            margemTipoPct:
              it.margemTipoPct ??
              (typeof prevIt.margemTipoPct === "number" ? prevIt.margemTipoPct : null),
            impostosTipoPct:
              it.impostosTipoPct ??
              (typeof prevIt.impostosTipoPct === "number" ? prevIt.impostosTipoPct : null),
            valorManualOverride:
              it.valorManualOverride ??
              (typeof prevIt.valorManualOverride === "number" ? prevIt.valorManualOverride : null),
            custoTerceirizado:
              it.custoTerceirizado ??
              (typeof prevIt.custoTerceirizado === "number" ? prevIt.custoTerceirizado : null),
            planos: it.planos.map((pl) => {
              const pPrev = prevPlanById.get(pl.id);
              if (!pPrev) return pl;
              const pPrevMetalon =
                pPrev.metalonConfig && typeof pPrev.metalonConfig === "object"
                  ? (pPrev.metalonConfig as Record<string, unknown>)
                  : null;
              return {
                ...pl,
                custoHoraRkwOverride:
                  pl.custoHoraRkwOverride ??
                  (typeof pPrev.custoHoraRkwOverride === "number"
                    ? pPrev.custoHoraRkwOverride
                    : null),
                horasMaquinaOverride:
                  pl.horasMaquinaOverride ??
                  (typeof pPrev.horasMaquinaOverride === "number"
                    ? pPrev.horasMaquinaOverride
                    : null),
                custoUnitarioSubstratoOverride:
                  pl.custoUnitarioSubstratoOverride ??
                  (typeof pPrev.custoUnitarioSubstratoOverride === "number"
                    ? pPrev.custoUnitarioSubstratoOverride
                    : null),
                ...(pl.metalonConfig
                  ? {
                      metalonConfig: {
                        ...pl.metalonConfig,
                        custoPorBarra:
                          pPrevMetalon && typeof pPrevMetalon.custoPorBarra === "number"
                            ? pPrevMetalon.custoPorBarra
                            : pl.metalonConfig.custoPorBarra,
                      },
                    }
                  : {}),
              };
            }),
            acabamentos: it.acabamentos.map((ac) => {
              const aPrev = prevAcabById.get(ac.id);
              if (!aPrev) return ac;
              return {
                ...ac,
                custoManualOverride:
                  ac.custoManualOverride ??
                  (typeof aPrev.custoManualOverride === "number"
                    ? aPrev.custoManualOverride
                    : null),
              };
            }),
            insumosAvulsos: it.insumosAvulsos.map((ins) => {
              const iPrev = prevInsumoById.get(ins.id);
              return {
                ...ins,
                custoUnitario:
                  iPrev && typeof iPrev.custoUnitario === "number"
                    ? iPrev.custoUnitario
                    : ins.custoUnitario,
              };
            }),
            instalacao: {
              ...it.instalacao,
              valorHoraEquipe:
                prevInstalacao && typeof prevInstalacao.valorHoraEquipe === "number"
                  ? prevInstalacao.valorHoraEquipe
                  : it.instalacao.valorHoraEquipe,
              valorKm:
                prevInstalacao && typeof prevInstalacao.valorKm === "number"
                  ? prevInstalacao.valorKm
                  : it.instalacao.valorKm,
              custoInfraEstrutura:
                prevInstalacao && typeof prevInstalacao.custoInfraEstrutura === "number"
                  ? prevInstalacao.custoInfraEstrutura
                  : it.instalacao.custoInfraEstrutura,
            },
            matriz: {
              ...it.matriz,
              custoConfeccao:
                prevMatriz && typeof prevMatriz.custoConfeccao === "number"
                  ? prevMatriz.custoConfeccao
                  : it.matriz.custoConfeccao,
            },
          };
        }),
      };
    }
  }

  const productIdsToCheck = [
    ...new Set(
      next.itens
        .filter((it) => it.margemTipoPct == null && isUuid(it.tipoOrcamentoId))
        .map((it) => String(it.tipoOrcamentoId)),
    ),
  ];

  if (productIdsToCheck.length > 0) {
    const { data: prodRows } = await supabase
      .from("catalog_products")
      .select("id, config_tecnica_grafica")
      .eq("organization_id", organizationId)
      .in("id", productIdsToCheck);

    const cfgByProdId = new Map<string, Record<string, unknown>>();
    for (const row of (prodRows ?? []) as Array<Record<string, unknown>>) {
      if (row.id && row.config_tecnica_grafica && typeof row.config_tecnica_grafica === "object") {
        cfgByProdId.set(String(row.id), row.config_tecnica_grafica as Record<string, unknown>);
      }
    }

    if (cfgByProdId.size > 0) {
      next = {
        ...next,
        itens: next.itens.map((it) => {
          if (!it.tipoOrcamentoId || it.margemTipoPct !== null && it.margemTipoPct !== undefined) {
            return it;
          }
          const cfg = cfgByProdId.get(it.tipoOrcamentoId);
          if (!cfg) return it;
          return {
            ...it,
            margemTipoPct:
              typeof cfg.margem_padrao_pct === "number" ? cfg.margem_padrao_pct : it.margemTipoPct,
            impostosTipoPct:
              it.impostosTipoPct ??
              (typeof cfg.impostos_padrao_pct === "number"
                ? cfg.impostos_padrao_pct
                : it.impostosTipoPct),
          };
        }),
      };
    }
  }

  return { payload: next, prevRow };
}

export async function salvarOrcamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  userId: string,
  rawInput: Record<string, unknown>,
  targetId?: string,
  options?: { preserveHiddenOverrides?: boolean },
): Promise<{
  record: OrcamentoRecord;
  calculated: CalculatedOrcamentoResult;
  created: boolean;
}> {
  const parsed = OrcamentoCreateInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const fieldPath = firstIssue?.path?.length ? firstIssue.path.join(".") : "";
    const msg = firstIssue?.message ?? "Dados inválidos para o orçamento.";
    throw new RepoError(
      "validation_failed",
      fieldPath && !msg.includes(fieldPath) ? `${msg} (campo: ${fieldPath})` : msg,
      422,
    );
  }
  let d = parsed.data;

  const explicitContactId =
    d.contactId !== undefined
      ? d.contactId
      : d.cliente.clienteId && isUuid(d.cliente.clienteId)
        ? d.cliente.clienteId
        : undefined;

  await Promise.all([
    assertOrgRecordExists(supabase, "contacts", explicitContactId, organizationId, "Contato"),
    assertOrgRecordExists(supabase, "crm_leads", d.leadId ?? null, organizationId, "Negócio"),
    assertOrgRecordExists(
      supabase,
      "conversations",
      d.conversationId ?? null,
      organizationId,
      "Conversa",
    ),
    assertOrgRecordExists(
      supabase,
      "crm_proposals",
      d.proposalId ?? null,
      organizationId,
      "Proposta",
    ),
    ...d.itens
      .filter((it) => isUuid(it.tipoOrcamentoId))
      .map((it) =>
        assertOrgRecordExists(
          supabase,
          "catalog_products",
          it.tipoOrcamentoId,
          organizationId,
          "Produto do catálogo",
        ),
      ),
  ]);

  if (explicitContactId) {
    const { data: contactMeta } = await supabase
      .from("contacts")
      .select("is_personal")
      .eq("organization_id", organizationId)
      .eq("id", explicitContactId)
      .maybeSingle();
    if ((contactMeta as { is_personal?: boolean } | null)?.is_personal === true) {
      throw new RepoError("validation_failed", "Contato marcado como pessoal não pode receber orçamento.", 422);
    }
  }

  let preloadedPrevRow: Record<string, unknown> | null = null;
  if (options?.preserveHiddenOverrides) {
    const hydrated = await hydrateHiddenPricingForRestrictedRole(
      supabase,
      organizationId,
      d,
      targetId,
    );
    d = { ...hydrated.payload, incrementRevisao: d.incrementRevisao };
    preloadedPrevRow = hydrated.prevRow;
  }

  let existingPrevRow: Record<string, unknown> | null = null;
  if (targetId && isUuid(targetId)) {
    let prevData: unknown = preloadedPrevRow;
    if (!prevData) {
      const { data: fetchedPrev, error: prevErr } = await supabase
        .from("mg_orcamentos")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("id", targetId)
        .maybeSingle();

      if (prevErr) throwOrcPgError(prevErr, "localizar orçamento para atualização");
      prevData = fetchedPrev;
    }
    if (!prevData) throw new RepoError("not_found", "Orçamento não encontrado.", 404);
    existingPrevRow = prevData as Record<string, unknown>;
  }

  const resolvedContactId = existingPrevRow
    ? explicitContactId !== undefined
      ? explicitContactId
      : existingPrevRow.contact_id
        ? String(existingPrevRow.contact_id)
        : null
    : (explicitContactId ?? null);
  const resolvedLeadId = existingPrevRow
    ? d.leadId !== undefined
      ? d.leadId
      : existingPrevRow.lead_id
        ? String(existingPrevRow.lead_id)
        : null
    : (d.leadId ?? null);
  const resolvedConversationId = existingPrevRow
    ? d.conversationId !== undefined
      ? d.conversationId
      : existingPrevRow.conversation_id
        ? String(existingPrevRow.conversation_id)
        : null
    : (d.conversationId ?? null);
  const resolvedProposalId = existingPrevRow
    ? d.proposalId !== undefined
      ? d.proposalId
      : existingPrevRow.proposal_id
        ? String(existingPrevRow.proposal_id)
        : null
    : (d.proposalId ?? null);

  const [catalog, configFinanceira] = await Promise.all([
    listarCatalogoCalculoOrg(supabase, organizationId),
    obterConfigFinanceiraOrg(supabase, organizationId),
  ]);

  const calc = calcularOrcamentoCompleto(d, catalog, configFinanceira);
  const clienteSnapshot = {
    ...d.cliente,
    clienteId: resolvedContactId,
  };
  const includedItensPrazo = d.itens.filter((it) => it.incluirNaProposta !== false);
  const prazoItensSource = includedItensPrazo.length > 0 ? includedItensPrazo : d.itens;
  const uniquePrazos = Array.from(
    new Set(
      prazoItensSource
        .map((it) => Math.trunc(Number(it.prazoDiasUteis)))
        .filter((n) => Number.isFinite(n) && n >= 1),
    ),
  ).sort((a, b) => a - b);
  const resolvedPrazoEntregaTexto =
    uniquePrazos.length === 1
      ? `${uniquePrazos[0]} ${uniquePrazos[0] === 1 ? "dia útil" : "dias úteis"}, após aprovação da arte.`
      : uniquePrazos.length > 1
        ? `Conforme cada item (${uniquePrazos[0]} a ${uniquePrazos[uniquePrazos.length - 1]} dias úteis, após aprovação da arte).`
        : d.prazoEntregaTexto ?? "Entrega a combinar";

  const payloadToPersist: OrcamentoPayload & { semaforoMargem: SemaforoMargem } = {
    ...d,
    prazoEntregaTexto: resolvedPrazoEntregaTexto,
    contactId: resolvedContactId,
    leadId: resolvedLeadId,
    conversationId: resolvedConversationId,
    proposalId: resolvedProposalId,
    cliente: clienteSnapshot,
    custoTotalCalculado: calc.custoTotal,
    valorTotalCalculado: calc.valorFinalComTaxas,
    lucroLiquidoCalculado: calc.lucroLiquidoReal,
    overridesDetectados: calc.overridesDetectados,
    semaforoMargem: calc.semaforoMargem,
  };

  const nowIso = new Date().toISOString();
  const effectivePhone =
    d.cliente.telefoneSolicitante || d.cliente.telefoneEmpresa || null;

  if (existingPrevRow && targetId && isUuid(targetId)) {
    const prevRow = existingPrevRow;
    const numeroSequencial = Number(prevRow.numero_sequencial ?? 1001);

    if (d.incrementRevisao) {
      const { data: maxRevRow } = await supabase
        .from("mg_orcamentos")
        .select("revisao")
        .eq("organization_id", organizationId)
        .eq("numero_sequencial", numeroSequencial)
        .order("revisao", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextRev = Number((maxRevRow as { revisao?: number } | null)?.revisao ?? prevRow.revisao ?? 1) + 1;
      const codigoExibicao = formatCodigoOrcamento(numeroSequencial, nextRev);

      const { data: insRev, error: revErr } = await supabase
        .from("mg_orcamentos")
        .insert({
          organization_id: organizationId,
          numero_sequencial: numeroSequencial,
          revisao: nextRev,
          codigo_exibicao: codigoExibicao,
          contact_id: resolvedContactId,
          lead_id: resolvedLeadId,
          conversation_id: resolvedConversationId,
          proposal_id: resolvedProposalId,
          cliente_nome: d.cliente.nomeRazao,
          cliente_telefone: effectivePhone,
          cliente_documento: d.cliente.cpfCnpj ?? null,
          cliente_email: d.cliente.email ?? null,
          cliente_snapshot_json: clienteSnapshot,
          created_by_user_id: userId,
          vendedor_nome: d.vendedorNome,
          status: d.status,
          validade_dias: d.validadeDias,
          forma_pagamento: d.formaPagamento,
          parcelas_credito: d.parcelasCredito,
          condicao_pagamento_texto: d.condicaoPagamentoTexto,
          impostos_pct: calc.impostosAplicadosPct,
          comissao_pct: calc.comissaoAplicadaPct,
          margem_lucro_pct: calc.margemRealSobreVendaPct,
          taxa_pagamento_pct: calc.taxaPagamentoPct,
          quantidade_os: d.quantidadeOs ?? 1,
          prazo_entrega_texto: resolvedPrazoEntregaTexto,
          total_manual_override: d.totalManualOverride ?? null,
          custo_total: calc.custoTotal,
          valor_total: calc.valorFinalComTaxas,
          lucro_liquido: calc.lucroLiquidoReal,
          observacoes_comerciais: d.observacoesComerciais ?? "",
          instrucoes_tecnicas_internas: d.instrucoesTecnicasInternas ?? "",
          payload_json: payloadToPersist,
          ativo: true,
        })
        .select("*")
        .single();

      if (revErr || !insRev) throwOrcPgError(revErr ?? {}, "criar nova revisão do orçamento");
      const revId = String((insRev as { id: string }).id);
      await syncOrcamentoChildren({
        supabase,
        organizationId,
        orcamentoId: revId,
        payload: d,
        calc,
        catalog,
      });

      return {
        record: mapOrcamentoRow(insRev as Record<string, unknown>, configFinanceira.margem_minima_alerta_pct),
        calculated: calc,
        created: true,
      };
    }

    const { data: updRow, error: updErr } = await supabase
      .from("mg_orcamentos")
      .update({
        contact_id: resolvedContactId,
        lead_id: resolvedLeadId,
        conversation_id: resolvedConversationId,
        proposal_id: resolvedProposalId,
        cliente_nome: d.cliente.nomeRazao,
        cliente_telefone: effectivePhone,
        cliente_documento: d.cliente.cpfCnpj ?? null,
        cliente_email: d.cliente.email ?? null,
        cliente_snapshot_json: clienteSnapshot,
        vendedor_nome: d.vendedorNome,
        status: d.status,
        validade_dias: d.validadeDias,
        forma_pagamento: d.formaPagamento,
        parcelas_credito: d.parcelasCredito,
        condicao_pagamento_texto: d.condicaoPagamentoTexto,
        impostos_pct: calc.impostosAplicadosPct,
        comissao_pct: calc.comissaoAplicadaPct,
        margem_lucro_pct: calc.margemRealSobreVendaPct,
        taxa_pagamento_pct: calc.taxaPagamentoPct,
        quantidade_os: d.quantidadeOs ?? 1,
        prazo_entrega_texto: resolvedPrazoEntregaTexto,
        total_manual_override: d.totalManualOverride ?? null,
        custo_total: calc.custoTotal,
        valor_total: calc.valorFinalComTaxas,
        lucro_liquido: calc.lucroLiquidoReal,
        observacoes_comerciais: d.observacoesComerciais ?? "",
        instrucoes_tecnicas_internas: d.instrucoesTecnicasInternas ?? "",
        payload_json: payloadToPersist,
        updated_at: nowIso,
      })
      .eq("organization_id", organizationId)
      .eq("id", targetId)
      .select("*")
      .single();

    if (updErr || !updRow) throwOrcPgError(updErr ?? {}, "atualizar orçamento");
    await syncOrcamentoChildren({
      supabase,
      organizationId,
      orcamentoId: targetId,
      payload: d,
      calc,
      catalog,
    });

    return {
      record: mapOrcamentoRow(updRow as Record<string, unknown>, configFinanceira.margem_minima_alerta_pct),
      calculated: calc,
      created: false,
    };
  }

  const { data: maxSeqRow } = await supabase
    .from("mg_orcamentos")
    .select("numero_sequencial")
    .eq("organization_id", organizationId)
    .lt("numero_sequencial", 9000)
    .order("numero_sequencial", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSeq = Math.max(
    1126,
    Number((maxSeqRow as { numero_sequencial?: number } | null)?.numero_sequencial ?? 1125) + 1,
  );
  const codigoExibicao = formatCodigoOrcamento(nextSeq, 1);

  const { data: insRow, error: insErr } = await supabase
    .from("mg_orcamentos")
    .insert({
      organization_id: organizationId,
      numero_sequencial: nextSeq,
      revisao: 1,
      codigo_exibicao: codigoExibicao,
      contact_id: resolvedContactId,
      lead_id: d.leadId ?? null,
      conversation_id: d.conversationId ?? null,
      proposal_id: d.proposalId ?? null,
      cliente_nome: d.cliente.nomeRazao,
      cliente_telefone: effectivePhone,
      cliente_documento: d.cliente.cpfCnpj ?? null,
      cliente_email: d.cliente.email ?? null,
      cliente_snapshot_json: clienteSnapshot,
      created_by_user_id: userId,
      vendedor_nome: d.vendedorNome,
      status: d.status,
      validade_dias: d.validadeDias,
      forma_pagamento: d.formaPagamento,
      parcelas_credito: d.parcelasCredito,
      condicao_pagamento_texto: d.condicaoPagamentoTexto,
      impostos_pct: calc.impostosAplicadosPct,
      comissao_pct: calc.comissaoAplicadaPct,
      margem_lucro_pct: calc.margemRealSobreVendaPct,
      taxa_pagamento_pct: calc.taxaPagamentoPct,
      quantidade_os: d.quantidadeOs ?? 1,
      prazo_entrega_texto: resolvedPrazoEntregaTexto,
      total_manual_override: d.totalManualOverride ?? null,
      custo_total: calc.custoTotal,
      valor_total: calc.valorFinalComTaxas,
      lucro_liquido: calc.lucroLiquidoReal,
      observacoes_comerciais: d.observacoesComerciais ?? "",
      instrucoes_tecnicas_internas: d.instrucoesTecnicasInternas ?? "",
      payload_json: payloadToPersist,
      ativo: true,
    })
    .select("*")
    .single();

  if (insErr || !insRow) throwOrcPgError(insErr ?? {}, "gravar novo orçamento técnico");
  const newId = String((insRow as { id: string }).id);
  await syncOrcamentoChildren({
    supabase,
    organizationId,
    orcamentoId: newId,
    payload: d,
    calc,
    catalog,
  });

  return {
    record: mapOrcamentoRow(insRow as Record<string, unknown>, configFinanceira.margem_minima_alerta_pct),
    calculated: calc,
    created: true,
  };
}

export async function atualizarStatusOrcamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
  patch: {
    status?: OrcamentoStatus;
    ativo?: boolean;
    enviadoWhatsappEm?: string | null;
    revalidar?: boolean;
    validadeDias?: number;
  },
): Promise<OrcamentoRecord> {
  if (!isUuid(id)) {
    throw new RepoError("validation_failed", "Identificador de orçamento inválido.", 422);
  }

  const nowIso = new Date().toISOString();
  const updateBody: Record<string, unknown> = {
    updated_at: nowIso,
  };
  if (patch.status !== undefined) updateBody.status = patch.status;
  if (patch.ativo !== undefined) updateBody.ativo = patch.ativo;
  if (patch.enviadoWhatsappEm !== undefined) {
    updateBody.enviado_whatsapp_em = patch.enviadoWhatsappEm;
  }
  if (patch.validadeDias !== undefined) {
    updateBody.validade_dias = Math.max(1, Math.min(365, Math.trunc(patch.validadeDias)));
  }

  if (patch.revalidar) {
    const { data: existingRow, error: loadErr } = await supabase
      .from("mg_orcamentos")
      .select("payload_json, validade_dias")
      .eq("organization_id", organizationId)
      .eq("id", id)
      .maybeSingle();
    if (loadErr) throwOrcPgError(loadErr, "carregar orçamento para revalidação");
    if (!existingRow) throw new RepoError("not_found", "Orçamento não encontrado.", 404);

    const existingPayload = parseJsonObj((existingRow as Record<string, unknown>).payload_json);
    const nextValidade =
      patch.validadeDias ??
      Math.max(1, Number((existingRow as Record<string, unknown>).validade_dias ?? 15) || 15);
    updateBody.validade_dias = nextValidade;
    updateBody.payload_json = {
      ...existingPayload,
      validadeDias: nextValidade,
      revalidadoEm: nowIso,
    };
  }

  const [{ data, error }, configFinanceira] = await Promise.all([
    supabase
      .from("mg_orcamentos")
      .update(updateBody)
      .eq("organization_id", organizationId)
      .eq("id", id)
      .select("*")
      .maybeSingle(),
    obterConfigFinanceiraOrg(supabase, organizationId),
  ]);

  if (error) throwOrcPgError(error, "atualizar status do orçamento");
  if (!data) throw new RepoError("not_found", "Orçamento não encontrado.", 404);
  return mapOrcamentoRow(
    data as Record<string, unknown>,
    configFinanceira.margem_minima_alerta_pct,
  );
}

export async function inativarOrcamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<{ id: string; inactivated: true }> {
  if (!isUuid(id)) {
    throw new RepoError("validation_failed", "Identificador de orçamento inválido.", 422);
  }
  const { data, error } = await supabase
    .from("mg_orcamentos")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("organization_id", organizationId)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) throwOrcPgError(error, "inativar orçamento");
  if (!data) throw new RepoError("not_found", "Orçamento não encontrado.", 404);
  return { id: String((data as { id: string }).id), inactivated: true };
}
