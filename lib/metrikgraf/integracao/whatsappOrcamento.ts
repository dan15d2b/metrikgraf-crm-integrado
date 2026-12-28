import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { ApiError } from "@/lib/api/types";
import { audit } from "@/lib/audit";
import {
  DEFAULT_CHANNEL_PROVIDER,
  getAdapter,
  type ChannelProvider,
} from "@/lib/channels";
import { canalDesativado } from "@/lib/channels/desativado";
import type { Idioma } from "@/lib/i18n/idiomas";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { logger } from "@/lib/logger";
import { isUuid, RepoError } from "@/lib/metrikgraf/cadastros/repo";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import { encontrarEtapaDoFunilPorTipo } from "@/lib/metrikgraf/integracao/travasFunil";
import {
  DEFAULT_TENANT_EMPRESA,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  renderOrcamentoPdfBuffer,
  type OrcamentoPdfDocumentInput,
  type OrcamentoPdfItemInfo,
} from "@/lib/metrikgraf/orcamentos/orcamentoPdfBuffer";
import {
  formatCoresLabel,
  sanitizeTextoSemTerceirizacao,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import { calcularFechamentoFinanceiro } from "@/lib/metrikgraf/orcamentos/fechamento";
import { montarUrlPublicaOrcamento } from "@/lib/metrikgraf/orcamentos/publicToken";
import { gerarOuAtualizarPropostaDoOrcamento } from "@/lib/metrikgraf/orcamentos/propostaBridge";
import { mapOrcamentoRow } from "@/lib/metrikgraf/orcamentos/repo";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import { OrgNaoOperanteError } from "@/lib/organizacao/operante";
import { marcaDaOrganizacaoParaPdf } from "@/lib/propostas/marca-da-organizacao-para-pdf";
import { alocarNumero } from "@/lib/propostas/numeracao";
import { moveLeadHandler } from "@/app/api/v1/leads/_handler";
import { sendMessageHandler } from "@/app/api/v1/messages/_handler";

export interface EnviarOrcamentoWhatsAppResult {
  orcamentoId: string;
  codigoExibicao: string;
  proposalId: string;
  contactId: string;
  leadId: string;
  conversationId: string | null;
  messageId: string | null;
  enviadoEm: string;
  simulado: boolean;
  avancouEtapa: boolean;
  movedStageId: string | null;
  stageMoveWarning: string | null;
  etapaNome: string | null;
  linkPublico?: string | null;
  record: OrcamentoRecord;
}

function parseJsonObj(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

export function buildCustomerSafeWhatsAppMessage(
  orcRow: Record<string, unknown>,
  itensRows: Array<Record<string, unknown>>,
  linkPublico?: string | null,
): string {
  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);
  const solicitante = String(
    cliSnap.solicitanteNome ?? orcRow.cliente_nome ?? "",
  ).trim();
  const codigo = String(orcRow.codigo_exibicao ?? "").trim() || String(orcRow.id ?? "");
  const valorTotal = Math.max(0, Number(orcRow.valor_total ?? 0));
  const payloadJson = parseJsonObj(orcRow.payload_json);
  const fallbackItens = Array.isArray(payloadJson.itens)
    ? (payloadJson.itens as Array<Record<string, unknown>>)
    : [];
  const allItems = itensRows.length > 0 ? itensRows : fallbackItens;
  const includedItems = allItems.filter((it) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    return dados.incluirNaProposta !== false;
  });
  const items = includedItems.length > 0 ? includedItems : allItems;

  const exibirValorTotal = payloadJson.exibirValorTotalProposta !== false;

  const linhasItens = items.map((it, idx) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    const titulo = sanitizeTextoSemTerceirizacao(
      String(it.titulo_servico ?? dados.tituloServico ?? "Serviço Gráfico"),
      "Serviço Gráfico",
    );
    const qty = Math.max(1, Number(it.quantidade ?? dados.quantidade ?? 1));
    const unidade = String(it.unidade_comercial ?? dados.unidadeComercial ?? "Un").trim();
    const valorItem = Math.max(
      0,
      Number(it.valor_total ?? dados.valorTotal ?? (idx === 0 && items.length === 1 ? valorTotal : 0)),
    );
    const valorUnit = qty > 0 ? valorItem / qty : valorItem;
    const prazo = Math.max(
      1,
      Math.trunc(Number(it.prazo_dias_uteis ?? dados.prazoDiasUteis ?? 4)),
    );
    const pagtoItem =
      typeof dados.condicaoPagamentoTextoItem === "string" && dados.condicaoPagamentoTextoItem.trim()
        ? ` • ${dados.condicaoPagamentoTextoItem.trim()}`
        : "";
    return `• ${qty.toLocaleString("pt-BR")} ${unidade} — ${titulo}: ${formatBRL(valorItem)} (${formatBRL(valorUnit)}/${unidade.toLowerCase()}, ${prazo} ${prazo === 1 ? "dia útil" : "dias úteis"}${pagtoItem})`;
  });

  const somaItensResumo = items.reduce((sum, it, idx) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    const val = Math.max(
      0,
      Number(it.valor_total ?? dados.valorTotal ?? (idx === 0 && items.length === 1 ? valorTotal : 0)),
    );
    return sum + val;
  }, 0);
  const fechResumo = calcularFechamentoFinanceiro({
    subtotalItens: somaItensResumo,
    descontoTipo: payloadJson.descontoTipo === "valor" ? "valor" : "percent",
    descontoValor: Number(payloadJson.descontoValor ?? 0) || 0,
    acrescimoValor: Number(payloadJson.acrescimoValor ?? 0) || 0,
    freteValor: Number(payloadJson.freteValor ?? 0) || 0,
  });

  const condicao = String(orcRow.condicao_pagamento_texto ?? "A combinar").trim();
  const validadeDias = Math.max(1, Math.trunc(Number(orcRow.validade_dias ?? 15)));
  const obs = String(orcRow.observacoes_comerciais ?? "").trim();

  const linhasFechamento: string[] = [];
  if (exibirValorTotal) {
    if (
      fechResumo.descontoValorAplicado > 0 ||
      fechResumo.acrescimoValorAplicado > 0 ||
      fechResumo.freteAplicado > 0
    ) {
      linhasFechamento.push(`Subtotal itens: ${formatBRL(fechResumo.subtotalItens)}`);
    }
    if (fechResumo.descontoValorAplicado > 0) {
      const dLbl =
        fechResumo.descontoTipo === "percent"
          ? `Desconto (${formatNumberBR(fechResumo.descontoValorInput, 1)}%)`
          : "Desconto";
      linhasFechamento.push(`${dLbl}: -${formatBRL(fechResumo.descontoValorAplicado)}`);
    }
    if (fechResumo.acrescimoValorAplicado > 0) {
      linhasFechamento.push(`Acréscimo: +${formatBRL(fechResumo.acrescimoValorAplicado)}`);
    }
    if (fechResumo.freteAplicado > 0) {
      linhasFechamento.push(`Frete: +${formatBRL(fechResumo.freteAplicado)}`);
    }
    linhasFechamento.push(`Total: ${formatBRL(valorTotal)}`);
  }

  const parts = [
    `Olá${solicitante ? ` ${solicitante}` : ""}! Segue o orçamento #${codigo}:`,
    "",
    ...linhasItens,
    "",
    ...linhasFechamento,
    `Condição de pagamento: ${condicao}`,
    `Validade da proposta: ${validadeDias} dias.`,
  ];

  if (obs) {
    parts.push(`Observações: ${obs}`);
  }

  if (linkPublico && /^https?:\/\//i.test(linkPublico)) {
    parts.push("");
    parts.push("Para conferir os detalhes e aprovar online, acesse:");
    parts.push(linkPublico);
  }

  return parts.join("\n");
}

export function resolveResumoComercialPdf(
  itens: Array<{ prazoDiasUteis: number; condicaoPagamentoTexto?: string | null }>,
  orcRow: Record<string, unknown>,
  payloadJson: Record<string, unknown>,
): { condicaoPagamentoTexto: string; prazoEntregaTexto: string | null } {
  const uniquePrazos = Array.from(
    new Set(itens.map((it) => Math.max(1, Math.trunc(it.prazoDiasUteis || 1)))),
  ).sort((a, b) => a - b);
  const prazoEntregaTexto =
    uniquePrazos.length === 1
      ? `${uniquePrazos[0]} ${uniquePrazos[0] === 1 ? "dia útil" : "dias úteis"}, após aprovação da arte.`
      : uniquePrazos.length > 1
        ? `Conforme cada item (${uniquePrazos[0]} a ${uniquePrazos[uniquePrazos.length - 1]} dias úteis, após aprovação da arte).`
        : payloadJson.prazoEntregaTexto
          ? String(payloadJson.prazoEntregaTexto).trim()
          : null;

  const uniquePagtosItem = Array.from(
    new Set(
      itens
        .map((it) => (it.condicaoPagamentoTexto ?? "").trim())
        .filter((s) => s.length > 0),
    ),
  );
  const condicaoPagamentoTexto =
    uniquePagtosItem.length === 1
      ? uniquePagtosItem[0]!
      : uniquePagtosItem.length > 1
        ? "Conforme especificado em cada item."
        : String(orcRow.condicao_pagamento_texto ?? "À vista / PIX").trim();

  return { condicaoPagamentoTexto, prazoEntregaTexto };
}

export async function buildOrcamentoPdfInput(
  admin: SupabaseClient,
  organizationId: string,
  orcRow: Record<string, unknown>,
  itensRows: Array<Record<string, unknown>>,
  configFinanceira: ConfigFinanceiraCompleta,
): Promise<OrcamentoPdfDocumentInput> {
  const codigoExibicao = String(orcRow.codigo_exibicao ?? orcRow.id ?? "0001");
  const payloadJson = parseJsonObj(orcRow.payload_json);
  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);
  const valorTotal = Math.max(0, Number(orcRow.valor_total ?? 0));
  const validadeDias = Math.max(1, Math.trunc(Number(orcRow.validade_dias ?? 30)));
  const createdRaw = orcRow.created_at ? new Date(String(orcRow.created_at)) : new Date();
  const dataEmissao = Number.isNaN(createdRaw.getTime())
    ? new Date().toLocaleDateString("pt-BR")
    : createdRaw.toLocaleDateString("pt-BR");

  const [{ data: orgData }, { data: integData }, marca] = await Promise.all([
    admin
      .from("organizations")
      .select("legal_name, display_name, cnpj")
      .eq("id", organizationId)
      .maybeSingle(),
    admin
      .from("mg_integracoes")
      .select("inscricao_estadual, endereco_completo, cep, cidade, uf, email_comercial")
      .eq("organization_id", organizationId)
      .maybeSingle(),
    marcaDaOrganizacaoParaPdf(admin, organizationId).catch(() => ({
      appName: null,
      accentHex: null,
      logoUrl: null,
    })),
  ]);

  const org = (orgData as Record<string, unknown> | null) ?? {};
  const integ = (integData as Record<string, unknown> | null) ?? {};
  const empCfg = configFinanceira.empresa_grafica_json;
  const enderecoInteg =
    (integ.endereco_completo ? String(integ.endereco_completo).trim() : "") ||
    [
      integ.cidade && integ.uf ? `${integ.cidade}/${integ.uf}` : (integ.cidade ?? null),
      integ.cep ? `CEP ${integ.cep}` : null,
    ]
      .filter(Boolean)
      .join(" • ");

  const empresa = {
    nomeFantasia:
      empCfg?.nome_fantasia ||
      empCfg?.razao_social ||
      (org.display_name ? String(org.display_name) : "") ||
      marca.appName ||
      DEFAULT_TENANT_EMPRESA.nomeFantasia,
    razaoSocial:
      empCfg?.razao_social ||
      (org.legal_name ? String(org.legal_name) : "") ||
      DEFAULT_TENANT_EMPRESA.razaoSocial,
    cnpj: empCfg?.cnpj || (org.cnpj ? String(org.cnpj) : null) || DEFAULT_TENANT_EMPRESA.cnpj,
    inscricaoEstadual:
      empCfg?.inscricao_estadual ||
      (integ.inscricao_estadual ? String(integ.inscricao_estadual) : null),
    telefone:
      [empCfg?.telefone, empCfg?.whatsapp].filter(Boolean).join(" / ") || null,
    email:
      empCfg?.email || (integ.email_comercial ? String(integ.email_comercial) : null),
    endereco:
      (empCfg ? formatEmpresaEnderecoCompleto(empCfg) : "") ||
      enderecoInteg ||
      DEFAULT_TENANT_EMPRESA.enderecoCompleto,
    logoUrl: marca.logoUrl ?? null,
    accentHex: marca.accentHex ?? null,
  };

  const fallbackItens = Array.isArray(payloadJson.itens)
    ? (payloadJson.itens as Array<Record<string, unknown>>)
    : [];
  const allRawItems = itensRows.length > 0 ? itensRows : fallbackItens;
  const includedRawItems = allRawItems.filter((it) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    return dados.incluirNaProposta !== false;
  });
  const rawItems = includedRawItems.length > 0 ? includedRawItems : allRawItems;

  const itens: OrcamentoPdfItemInfo[] = rawItems.map((it, idx) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    const ehTerceirizado = Boolean(dados.ehTerceirizado);
    const tituloServico = sanitizeTextoSemTerceirizacao(
      String(it.titulo_servico ?? dados.tituloServico ?? "Serviço Gráfico"),
      "Serviço Gráfico",
    );
    const quantidade = Math.max(1, Number(it.quantidade ?? dados.quantidade ?? 1));
    const unidadeComercial = String(
      it.unidade_comercial ?? dados.unidadeComercial ?? "Un",
    ).trim();
    const prazoDiasUteis = Math.max(
      1,
      Math.trunc(Number(it.prazo_dias_uteis ?? dados.prazoDiasUteis ?? 4)),
    );
    const valorItem = Math.max(
      0,
      Number(
        it.valor_total ??
          dados.valorTotal ??
          (idx === 0 && rawItems.length === 1 ? valorTotal : 0),
      ),
    );
    const valorUnitario = quantidade > 0 ? valorItem / quantidade : valorItem;

    const planos = Array.isArray(dados.planos)
      ? (dados.planos as Array<Record<string, unknown>>)
      : [];
    const especificacao = ehTerceirizado
      ? planos
          .map((pl) => {
            const w = Number(pl.larguraCm ?? 0);
            const h = Number(pl.alturaCm ?? 0);
            return w > 0 && h > 0 ? `Medida: ${formatNumberBR(w, 0, 1)}×${formatNumberBR(h, 0, 1)} cm` : "";
          })
          .filter(Boolean)
          .join(" | ")
      : planos
          .map((pl) => {
            const w = Number(pl.larguraCm ?? 0);
            const h = Number(pl.alturaCm ?? 0);
            const dim = w > 0 && h > 0 ? `${formatNumberBR(w, 0, 1)}×${formatNumberBR(h, 0, 1)} cm` : "";
            const cor = pl.cores ? formatCoresLabel(String(pl.cores)) : "";
            const sub = pl.substratoNome ? String(pl.substratoNome) : "";
            const pags = Number(pl.paginasOuVias ?? 1) > 1 ? `${pl.paginasOuVias} págs` : "";
            return [dim, cor, pags, sub].filter(Boolean).join(" • ");
          })
          .filter(Boolean)
          .join(" | ");

    const acabamentos = ehTerceirizado
      ? []
      : Array.isArray(dados.acabamentos)
        ? (dados.acabamentos as Array<Record<string, unknown>>)
        : [];
    const acabamentosTexto = acabamentos
      .filter((a) => a.checked !== false && a.nome)
      .map((a) => String(a.nome).trim())
      .filter(Boolean)
      .join(", ");

    const condicaoPagamentoTextoItem =
      typeof dados.condicaoPagamentoTextoItem === "string" && dados.condicaoPagamentoTextoItem.trim()
        ? dados.condicaoPagamentoTextoItem.trim()
        : null;

    return {
      ordem: idx + 1,
      tituloServico,
      quantidade,
      unidadeComercial,
      especificacao,
      acabamentosTexto,
      prazoDiasUteis,
      condicaoPagamentoTexto: condicaoPagamentoTextoItem,
      valorUnitario,
      valorTotal: valorItem,
    };
  });

  const { condicaoPagamentoTexto, prazoEntregaTexto } = resolveResumoComercialPdf(
    itens,
    orcRow,
    payloadJson,
  );

  const somaItensPdf = itens.reduce((sum, it) => sum + it.valorTotal, 0);
  const fechPdf = calcularFechamentoFinanceiro({
    subtotalItens: somaItensPdf,
    descontoTipo: payloadJson.descontoTipo === "valor" ? "valor" : "percent",
    descontoValor: Number(payloadJson.descontoValor ?? 0) || 0,
    acrescimoValor: Number(payloadJson.acrescimoValor ?? 0) || 0,
    freteValor: Number(payloadJson.freteValor ?? 0) || 0,
  });

  return {
    codigoExibicao,
    dataEmissao,
    validadeDias,
    vendedorNome: orcRow.vendedor_nome ? String(orcRow.vendedor_nome).trim() || null : null,
    condicaoPagamentoTexto,
    prazoEntregaTexto,
    observacoesComerciais: orcRow.observacoes_comerciais
      ? String(orcRow.observacoes_comerciais).trim()
      : null,
    subtotalItens: fechPdf.subtotalItens,
    descontoValor: fechPdf.descontoValorAplicado,
    descontoLabel:
      fechPdf.descontoTipo === "percent" && fechPdf.descontoValorInput > 0
        ? `Desconto (${formatNumberBR(fechPdf.descontoValorInput, 1)}%)`
        : "Desconto",
    acrescimoValor: fechPdf.acrescimoValorAplicado,
    freteValor: fechPdf.freteAplicado,
    valorTotal,
    exibirValorTotal: payloadJson.exibirValorTotalProposta !== false,
    empresa,
    cliente: {
      nomeRazao: String(cliSnap.nomeRazao ?? orcRow.cliente_nome ?? "Cliente").trim(),
      cpfCnpj: cliSnap.cpfCnpj ? String(cliSnap.cpfCnpj) : null,
      solicitanteNome: cliSnap.solicitanteNome ? String(cliSnap.solicitanteNome) : null,
      telefone:
        (cliSnap.telefoneSolicitante ? String(cliSnap.telefoneSolicitante) : "") ||
        (cliSnap.telefoneEmpresa ? String(cliSnap.telefoneEmpresa) : "") ||
        null,
      email: cliSnap.email ? String(cliSnap.email) : null,
      endereco: cliSnap.enderecoCompleto ? String(cliSnap.enderecoCompleto) : null,
    },
    itens,
  };
}

function isSimulationAllowedLocally(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.MG_ALLOW_LOCAL_WHATSAPP_SIMULATION === "true"
  );
}

/**
 * Envia o resumo comercial de um orçamento técnico pelo WhatsApp do Inbox (ou registra
 * em modo simulado local quando WAHA não está conectado e `MG_ALLOW_LOCAL_WHATSAPP_SIMULATION=true`),
 * grava `enviado_whatsapp_em`, promove proposta para `enviada` e avança o negócio para
 * `"Acompanhar Proposta"` passando `origem_sincronizacao: "metrikgraf_sync"`.
 */
export async function enviarOrcamentoWhatsAppEAvancar(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  ctx: {
    organizationId: string;
    userId: string;
    requestId?: string;
    idioma?: Idioma;
    appBaseUrl?: string | null;
  },
  orcamentoId: string,
): Promise<EnviarOrcamentoWhatsAppResult> {
  if (!isUuid(orcamentoId)) {
    throw new RepoError("validation_failed", "Identificador de orçamento inválido.", 422);
  }

  const requestId = ctx.requestId ?? randomUUID();
  const idioma: Idioma = ctx.idioma ?? "pt-BR";

  const { data: initialOrcData, error: initialOrcErr } = await supabase
    .from("mg_orcamentos")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .eq("id", orcamentoId)
    .maybeSingle();

  if (initialOrcErr) {
    throw new RepoError("internal_error", `Falha ao ler orçamento: ${initialOrcErr.message}`, 500);
  }
  if (!initialOrcData) {
    throw new RepoError("not_found", "Orçamento não encontrado.", 404);
  }

  const initialOrc = initialOrcData as Record<string, unknown>;
  if (initialOrc.ativo === false) {
    throw new RepoError("validation_failed", "Orçamento inativo não pode ser enviado pelo WhatsApp.", 422);
  }

  let propResult: Awaited<ReturnType<typeof gerarOuAtualizarPropostaDoOrcamento>> | null = null;
  const existingProposalId =
    typeof initialOrc.proposal_id === "string" && isUuid(initialOrc.proposal_id)
      ? initialOrc.proposal_id
      : null;
  const existingContactId =
    typeof initialOrc.contact_id === "string" && isUuid(initialOrc.contact_id)
      ? initialOrc.contact_id
      : null;
  const existingLeadId =
    typeof initialOrc.lead_id === "string" && isUuid(initialOrc.lead_id)
      ? initialOrc.lead_id
      : null;

  if (existingProposalId && existingContactId && existingLeadId) {
    const { data: existingProp, error: existingPropErr } = await admin
      .from("crm_proposals")
      .select("id, status, total_cents")
      .eq("organization_id", ctx.organizationId)
      .eq("id", existingProposalId)
      .maybeSingle();

    if (existingPropErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao verificar proposta comercial vinculada: ${existingPropErr.message}`,
        500,
      );
    }

    const typedExistingProp = existingProp as {
      id: string;
      status?: string;
      total_cents?: number | null;
    } | null;

    if (
      typedExistingProp &&
      (typedExistingProp.status === "enviada" || typedExistingProp.status === "aceita")
    ) {
      const valorTotalReais = Math.max(0, Number(initialOrc.valor_total ?? 0));
      propResult = {
        proposalId: typedExistingProp.id,
        contactId: existingContactId,
        leadId: existingLeadId,
        createdContact: false,
        createdLead: false,
        updatedProposal: false,
        totalCents:
          typedExistingProp.total_cents != null
            ? Number(typedExistingProp.total_cents)
            : Math.round(valorTotalReais * 100),
      };
    }
  }

  if (!propResult) {
    propResult = await gerarOuAtualizarPropostaDoOrcamento(
      supabase,
      ctx.organizationId,
      ctx.userId,
      orcamentoId,
    );
  }

  const [{ data: orcData, error: orcErr }, { data: itensData, error: itensErr }, configFinanceira] =
    await Promise.all([
      supabase
        .from("mg_orcamentos")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .eq("id", orcamentoId)
        .single(),
      supabase
        .from("mg_orcamento_itens")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .eq("orcamento_id", orcamentoId)
        .order("ordem", { ascending: true }),
      obterConfigFinanceiraOrg(supabase, ctx.organizationId),
    ]);

  if (orcErr || !orcData) {
    throw new RepoError(
      "internal_error",
      `Falha ao recarregar orçamento após vincular proposta: ${orcErr?.message ?? "ausente"}`,
      500,
    );
  }
  if (itensErr) {
    throw new RepoError("internal_error", `Falha ao ler itens do orçamento: ${itensErr.message}`, 500);
  }

  const orcRow = orcData as Record<string, unknown>;
  const itensRows = Array.isArray(itensData) ? (itensData as Array<Record<string, unknown>>) : [];
  const codigoExibicao = String(orcRow.codigo_exibicao ?? orcamentoId);
  const linkPublico = montarUrlPublicaOrcamento(orcamentoId, ctx.appBaseUrl);
  const mensagemResumo = buildCustomerSafeWhatsAppMessage(orcRow, itensRows, linkPublico);

  const orcConvId =
    typeof orcRow.conversation_id === "string" && isUuid(orcRow.conversation_id)
      ? orcRow.conversation_id
      : null;

  let conversa: { id: string; channel_session_id: string | null; contact_id: string } | null = null;
  if (orcConvId) {
    const { data: convDirect, error: convDirectErr } = await admin
      .from("conversations")
      .select("id, channel_session_id, contact_id")
      .eq("organization_id", ctx.organizationId)
      .eq("id", orcConvId)
      .eq("contact_id", propResult.contactId)
      .maybeSingle();
    if (convDirectErr) {
      throw new RepoError("internal_error", `Falha ao consultar conversa: ${convDirectErr.message}`, 500);
    }
    if (convDirect) {
      conversa = convDirect as { id: string; channel_session_id: string | null; contact_id: string };
    }
  }

  if (!conversa) {
    const { data: convRecent, error: convRecentErr } = await admin
      .from("conversations")
      .select("id, channel_session_id, contact_id")
      .eq("organization_id", ctx.organizationId)
      .eq("contact_id", propResult.contactId)
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (convRecentErr) {
      throw new RepoError("internal_error", `Falha ao localizar conversa recente: ${convRecentErr.message}`, 500);
    }
    if (convRecent) {
      conversa = convRecent as { id: string; channel_session_id: string | null; contact_id: string };
    }
  }

  let sessionReady = false;
  const checkSessionWorking = async (sessionId: string): Promise<boolean> => {
    const { data: sessData, error: sessErr } = await admin
      .from("channel_sessions")
      .select("id, provider, status, archived_at, metadata")
      .eq("organization_id", ctx.organizationId)
      .eq("id", sessionId)
      .maybeSingle();

    if (sessErr) {
      throw new RepoError("internal_error", `Falha ao verificar sessão WhatsApp: ${sessErr.message}`, 500);
    }

    const session = sessData as {
      id: string;
      provider?: string | null;
      status?: string | null;
      archived_at?: string | null;
      metadata?: Record<string, unknown> | null;
    } | null;

    if (session && !session.archived_at && !canalDesativado(session.metadata) && session.status === "WORKING") {
      const provider = (session.provider as ChannelProvider | undefined) ?? DEFAULT_CHANNEL_PROVIDER;
      try {
        return getAdapter(provider).isConfigured();
      } catch {
        return false;
      }
    }
    return false;
  };

  if (conversa?.channel_session_id) {
    sessionReady = await checkSessionWorking(conversa.channel_session_id);
  }

  // Fallback: se a conversa encontrada era de uma sessão antiga/arquivada ou não existia ainda,
  // busca a sessão WhatsApp WORKING ativa da organização e localiza/cria conversa vinculada ao contato.
  if (!sessionReady) {
    const { data: activeSessions } = await admin
      .from("channel_sessions")
      .select("id, provider, status, archived_at, metadata")
      .eq("organization_id", ctx.organizationId)
      .eq("status", "WORKING")
      .is("archived_at", null)
      .order("updated_at", { ascending: false })
      .limit(5);

    const workingSession = ((activeSessions ?? []) as Array<{
      id: string;
      provider?: string | null;
      metadata?: Record<string, unknown> | null;
    }>).find((s) => {
      if (canalDesativado(s.metadata)) return false;
      const provider = (s.provider as ChannelProvider | undefined) ?? DEFAULT_CHANNEL_PROVIDER;
      try {
        return getAdapter(provider).isConfigured();
      } catch {
        return false;
      }
    });

    if (workingSession) {
      const { data: convActive } = await admin
        .from("conversations")
        .select("id, channel_session_id, contact_id")
        .eq("organization_id", ctx.organizationId)
        .eq("contact_id", propResult.contactId)
        .eq("channel_session_id", workingSession.id)
        .order("last_message_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (convActive) {
        conversa = convActive as { id: string; channel_session_id: string | null; contact_id: string };
        sessionReady = true;
      } else {
        const { data: contactRow } = await admin
          .from("contacts")
          .select("id, phone_number, phone_whatsapp")
          .eq("organization_id", ctx.organizationId)
          .eq("id", propResult.contactId)
          .maybeSingle();
        const cObj = contactRow as { phone_number?: string | null; phone_whatsapp?: string | null } | null;
        const phoneDigits = String(cObj?.phone_number ?? "").replace(/\D/g, "");
        if (phoneDigits.length >= 8) {
          const { data: createdConv } = await admin
            .from("conversations")
            .insert({
              organization_id: ctx.organizationId,
              contact_id: propResult.contactId,
              channel_session_id: workingSession.id,
              channel: "whatsapp",
              status: "open",
            })
            .select("id, channel_session_id, contact_id")
            .single();
          if (createdConv) {
            conversa = createdConv as { id: string; channel_session_id: string | null; contact_id: string };
            sessionReady = true;
          }
        }
      }
    }
  }

  const allowSimulation = isSimulationAllowedLocally();
  let simulado = false;
  let messageId: string | null = null;

  if (sessionReady && conversa) {
    const handlerCtx: HandlerCtx = {
      organization_id: ctx.organizationId,
      actor: { type: "user", id: ctx.userId },
      requestId,
      idioma,
    };

    try {
      const safeCode = codigoExibicao.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filename = `Orcamento-${safeCode}.pdf`;
      let uploadedPath: string | null = null;
      let pdfSizeBytes: number | undefined;

      if (admin.storage && typeof admin.storage.from === "function") {
        const pdfInput = await buildOrcamentoPdfInput(
          admin,
          ctx.organizationId,
          orcRow,
          itensRows,
          configFinanceira,
        );
        const pdfBuffer = await renderOrcamentoPdfBuffer(pdfInput);
        const storagePath = `${ctx.organizationId}/${conversa.id}/${filename}`;
        const { error: uploadErr } = await admin.storage
          .from("whatsapp-media")
          .upload(storagePath, pdfBuffer, {
            contentType: "application/pdf",
            upsert: true,
          });
        if (uploadErr) {
          throw new RepoError(
            "internal_error",
            `Falha ao salvar PDF do orçamento para envio: ${uploadErr.message}`,
            500,
          );
        }
        uploadedPath = storagePath;
        pdfSizeBytes = pdfBuffer.length;
      }

      const sent = await sendMessageHandler(
        admin,
        handlerCtx,
        uploadedPath
          ? {
              conversation_id: conversa.id,
              type: "document",
              body: mensagemResumo,
              media_storage_path: uploadedPath,
              media_mime: "application/pdf",
              media_size_bytes: pdfSizeBytes,
              metadata: {
                filename,
                mg_orcamento_id: orcamentoId,
                mg_orcamento_codigo: codigoExibicao,
                proposal_id: propResult.proposalId,
              },
            }
          : {
              conversation_id: conversa.id,
              type: "text",
              body: mensagemResumo,
              metadata: {
                mg_orcamento_id: orcamentoId,
                mg_orcamento_codigo: codigoExibicao,
                proposal_id: propResult.proposalId,
              },
            },
      );

      const queuedReason =
        sent.metadata && typeof sent.metadata === "object" && !Array.isArray(sent.metadata)
          ? String((sent.metadata as Record<string, unknown>).queued_reason ?? "")
          : "";

      const transportDisconnected =
        queuedReason === "channel_session_not_working" || queuedReason.includes("not_configured");

      if (sent.status === "failed" || (sent.status === "queued" && transportDisconnected)) {
        const isInfraDisconnect =
          transportDisconnected ||
          sent.error_code === "channel_archived" ||
          sent.error_code === "channel_disabled";
        if (allowSimulation && isInfraDisconnect) {
          simulado = true;
        } else {
          throw new RepoError(
            "validation_failed",
            sent.error_message ||
              "Não foi possível enviar o orçamento pelo WhatsApp. Verifique a conexão do canal.",
            422,
          );
        }
      } else {
        messageId = sent.id;
      }
    } catch (err) {
      if (err instanceof OrgNaoOperanteError) {
        throw err;
      }
      if (err instanceof RepoError) {
        throw err;
      }
      if (err instanceof ApiError) {
        throw err;
      }
      throw new RepoError(
        "validation_failed",
        err instanceof Error ? err.message : "Falha ao enviar orçamento pelo WhatsApp.",
        422,
      );
    }
  } else if (allowSimulation) {
    simulado = true;
  } else {
    throw new RepoError(
      "validation_failed",
      "WhatsApp/conversa precisa estar conectado e operante para enviar o orçamento.",
      422,
    );
  }

  const nowIso = new Date().toISOString();
  const nextStatus = orcRow.status === "convertido_os" ? "convertido_os" : "enviado";

  const { data: updatedOrcData, error: updOrcErr } = await supabase
    .from("mg_orcamentos")
    .update({
      enviado_whatsapp_em: nowIso,
      status: nextStatus,
      conversation_id: conversa?.id ?? (orcConvId ?? null),
      updated_at: nowIso,
    })
    .eq("organization_id", ctx.organizationId)
    .eq("id", orcamentoId)
    .select("*")
    .single();

  if (updOrcErr || !updatedOrcData) {
    throw new RepoError(
      "internal_error",
      `Falha ao registrar data de envio do orçamento no WhatsApp: ${updOrcErr?.message ?? "ausente"}`,
      500,
    );
  }

  // Atualiza status da proposta comercial para 'enviada' via service_role (fn_crm_proposals_transicao_da_sessao).
  const { data: propRow, error: propSelErr } = await admin
    .from("crm_proposals")
    .select("id, status, numero, ano")
    .eq("organization_id", ctx.organizationId)
    .eq("id", propResult.proposalId)
    .maybeSingle();

  if (propSelErr) {
    throw new RepoError("internal_error", `Falha ao consultar proposta comercial: ${propSelErr.message}`, 500);
  }

  const typedProp = propRow as { id: string; status?: string; numero?: number | null } | null;
  if (typedProp && typedProp.status === "rascunho") {
    if (typedProp.numero == null) {
      try {
        await alocarNumero(admin, { orgId: ctx.organizationId, propostaId: propResult.proposalId });
      } catch (err) {
        logger.warn("whatsappOrcamento: falha ao alocar número de proposta ao enviar", {
          organizationId: ctx.organizationId,
          proposalId: propResult.proposalId,
          erro: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const { error: propUpdErr } = await admin
      .from("crm_proposals")
      .update({
        status: "enviada",
        sent_at: nowIso,
        sent_by_user_id: ctx.userId,
        ...(messageId ? { message_id: messageId } : {}),
      })
      .eq("organization_id", ctx.organizationId)
      .eq("id", propResult.proposalId)
      .eq("status", "rascunho");

    if (propUpdErr) {
      throw new RepoError("internal_error", `Falha ao marcar proposta como enviada: ${propUpdErr.message}`, 500);
    }
  }

  let avancouEtapa = false;
  let movedStageId: string | null = null;
  let stageMoveWarning: string | null = null;
  let etapaNome: string | null = null;

  const { data: leadRow, error: leadSelErr } = await admin
    .from("crm_leads")
    .select("id, pipeline_id, stage_id, status")
    .eq("organization_id", ctx.organizationId)
    .eq("id", propResult.leadId)
    .maybeSingle();

  if (leadSelErr) {
    throw new RepoError("internal_error", `Falha ao consultar negócio do orçamento: ${leadSelErr.message}`, 500);
  }

  if (leadRow) {
    const typedLead = leadRow as {
      id: string;
      pipeline_id: string;
      stage_id: string;
      status?: string;
    };

    if (typedLead.status === "open") {
      const { error: valUpdErr } = await admin
        .from("crm_leads")
        .update({ value_cents: propResult.totalCents })
        .eq("organization_id", ctx.organizationId)
        .eq("id", typedLead.id);

      if (valUpdErr) {
        throw new RepoError("internal_error", `Falha ao sincronizar valor do negócio: ${valUpdErr.message}`, 500);
      }

      const acompanharStageId = await encontrarEtapaDoFunilPorTipo(
        admin,
        ctx.organizationId,
        typedLead.pipeline_id,
        "acompanhar_proposta",
      );

      if (acompanharStageId) {
        const { data: stageMeta } = await admin
          .from("crm_stages")
          .select("name")
          .eq("organization_id", ctx.organizationId)
          .eq("id", acompanharStageId)
          .maybeSingle();
        etapaNome = (stageMeta as { name?: string } | null)?.name ?? "Acompanhar Proposta";

        if (acompanharStageId !== typedLead.stage_id) {
          const moveCtx: HandlerCtx = {
            organization_id: ctx.organizationId,
            actor: { type: "user", id: ctx.userId },
            requestId,
            idioma,
          };
          try {
            await moveLeadHandler(admin, moveCtx, typedLead.id, {
              to_stage_id: acompanharStageId,
              reason: simulado
                ? `Orçamento ${codigoExibicao} enviado (simulado local)`
                : `Orçamento ${codigoExibicao} enviado via WhatsApp`,
              origem_sincronizacao: "metrikgraf_sync",
            });
            avancouEtapa = true;
            movedStageId = acompanharStageId;
          } catch (moveErr) {
            stageMoveWarning =
              moveErr instanceof Error ? moveErr.message : String(moveErr);
            logger.warn(
              "whatsappOrcamento: WhatsApp enviado, mas não foi possível mover o negócio automaticamente",
              {
                organizationId: ctx.organizationId,
                orcamentoId,
                leadId: typedLead.id,
                acompanharStageId,
                aviso: stageMoveWarning,
              },
            );
          }
        }
      }
    }
  }

  void emitLeadActivity(admin, {
    organizationId: ctx.organizationId,
    leadId: propResult.leadId,
    contactId: propResult.contactId,
    type: "proposal_sent",
    sourceModule: "metrikgraf_orcamentos",
    sourceId: orcamentoId,
    actor: { type: "user", id: ctx.userId },
    reason: simulado
      ? `Orçamento ${codigoExibicao} registrado como enviado em modo simulado local`
      : `Orçamento ${codigoExibicao} enviado pelo WhatsApp ao cliente`,
  });

  await audit({
    action: simulado ? "mg.orcamento_whatsapp_simulated" : "mg.orcamento_whatsapp_sent",
    actorUserId: ctx.userId,
    organizationId: ctx.organizationId,
    resourceType: "mg_orcamentos",
    resourceId: orcamentoId,
    requestId,
    metadata: {
      codigo_exibicao: codigoExibicao,
      proposal_id: propResult.proposalId,
      lead_id: propResult.leadId,
      conversation_id: conversa?.id ?? null,
      message_id: messageId,
      simulado,
      avancou_etapa: avancouEtapa,
    },
  });

  return {
    orcamentoId,
    codigoExibicao,
    proposalId: propResult.proposalId,
    contactId: propResult.contactId,
    leadId: propResult.leadId,
    conversationId: conversa?.id ?? null,
    messageId,
    enviadoEm: nowIso,
    simulado,
    avancouEtapa,
    movedStageId,
    stageMoveWarning,
    etapaNome,
    linkPublico,
    record: mapOrcamentoRow(
      updatedOrcData as Record<string, unknown>,
      configFinanceira.margem_minima_alerta_pct,
    ),
  };
}
