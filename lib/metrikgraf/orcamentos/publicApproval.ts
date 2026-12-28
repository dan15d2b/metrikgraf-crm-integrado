import type { SupabaseClient } from "@supabase/supabase-js";
import { audit } from "@/lib/audit";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import {
  formatCoresLabel,
  sanitizeTextoSemTerceirizacao,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import { calcularFechamentoFinanceiro } from "@/lib/metrikgraf/orcamentos/fechamento";
import { validarTokenPublicoOrcamento } from "@/lib/metrikgraf/orcamentos/publicToken";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import type { OrcamentoStatus } from "@/lib/metrikgraf/validators/orcamentos";

export interface OrcamentoPublicoItemView {
  numero: string;
  titulo: string;
  quantidade: number;
  unidade: string;
  medidasLabel: string | null;
  coresLabel: string | null;
  prazoDiasUteis: number;
  condicaoItem: string | null;
  valorUnitario: number;
  valorTotal: number;
  observacoes: string | null;
}

export interface DecisaoClientePublica {
  acao: "aprovado" | "pedir_ajuste";
  decididoEm: string;
  nomeQuemDecidiu: string | null;
  comentario: string | null;
}

export interface OrcamentoPublicoView {
  empresa: {
    nomeFantasia: string;
    logoUrl: string | null;
    accentHex: string;
    endereco: string;
    horario: string;
    mapaUrl: string;
    whatsappHref: string | null;
  };
  orcamento: {
    id: string;
    codigoExibicao: string;
    status: OrcamentoStatus;
    dataEmissao: string;
    validadeDias: number;
    vencido: boolean;
    clienteNome: string;
    solicitanteNome: string | null;
    condicaoPagamentoTexto: string;
    prazoEntregaTexto: string | null;
    observacoesComerciais: string | null;
    exibirValorTotal: boolean;
    subtotalItens: number;
    descontoTipo: "percent" | "valor";
    descontoValorInput: number;
    descontoValorAplicado: number;
    acrescimoValorAplicado: number;
    freteAplicado: number;
    valorTotal: number;
    itens: OrcamentoPublicoItemView[];
    decisaoCliente: DecisaoClientePublica | null;
  };
}

function parseJsonObj(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

function isSafeHexColor(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : null;
}

/**
 * Monta uma projeção 100% segura para o cliente final (ZERO custos internos,
 * ZERO margens, ZERO RKW e ZERO menção a terceirização).
 */
export function buildOrcamentoPublicoProjection(params: {
  orcRow: Record<string, unknown>;
  itensRows: Array<Record<string, unknown>>;
  empresa: OrcamentoPublicoView["empresa"];
  nowMs?: number;
}): OrcamentoPublicoView {
  const { orcRow, itensRows, empresa } = params;
  const nowMs = params.nowMs ?? Date.now();
  const payloadJson = parseJsonObj(orcRow.payload_json);
  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);

  const fallbackItens = Array.isArray(payloadJson.itens)
    ? (payloadJson.itens as Array<Record<string, unknown>>)
    : [];
  const allRawItems = itensRows.length > 0 ? itensRows : fallbackItens;
  const includedRaw = allRawItems.filter((it) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    return dados.incluirNaProposta !== false;
  });
  const selectedRaw = includedRaw.length > 0 ? includedRaw : allRawItems;

  const valorTotalBanco = Math.max(0, Number(orcRow.valor_total ?? 0) || 0);

  const itens: OrcamentoPublicoItemView[] = selectedRaw.map((it, idx) => {
    const dados = parseJsonObj(it.dados_json ?? it);
    const planos = Array.isArray(dados.planos)
      ? (dados.planos as Array<Record<string, unknown>>)
      : [];
    const firstPlano = planos[0] ? parseJsonObj(planos[0]) : {};
    const larg = Number(firstPlano.larguraCm ?? 0) || 0;
    const alt = Number(firstPlano.alturaCm ?? 0) || 0;
    const medidasLabel =
      larg > 0 && alt > 0
        ? `${formatNumberBR(larg, larg % 1 === 0 ? 0 : 1)} × ${formatNumberBR(alt, alt % 1 === 0 ? 0 : 1)} cm`
        : null;
    const rawCores = typeof firstPlano.cores === "string" ? firstPlano.cores.trim() : "";
    const coresLabel = rawCores ? formatCoresLabel(rawCores) : null;

    const quantidade = Math.max(1, Number(it.quantidade ?? dados.quantidade ?? 1) || 1);
    const unidade = String(it.unidade_comercial ?? dados.unidadeComercial ?? "Un").trim() || "Un";
    const valorItem = Math.max(
      0,
      Number(
        it.valor_total ??
          dados.valorTotal ??
          (idx === 0 && selectedRaw.length === 1 ? valorTotalBanco : 0),
      ) || 0,
    );
    const valorUnitario = quantidade > 0 ? valorItem / quantidade : valorItem;
    const prazoDiasUteis = Math.max(
      1,
      Math.trunc(Number(it.prazo_dias_uteis ?? dados.prazoDiasUteis ?? 4) || 4),
    );
    const condicaoItem =
      typeof dados.condicaoPagamentoTextoItem === "string" &&
      dados.condicaoPagamentoTextoItem.trim()
        ? dados.condicaoPagamentoTextoItem.trim()
        : null;
    const observacoesRaw =
      typeof dados.observacoesComerciais === "string" && dados.observacoesComerciais.trim()
        ? sanitizeTextoSemTerceirizacao(dados.observacoesComerciais.trim(), "")
        : null;

    return {
      numero: String(idx + 1).padStart(2, "0"),
      titulo: sanitizeTextoSemTerceirizacao(
        String(it.titulo_servico ?? dados.tituloServico ?? "Serviço Gráfico"),
        "Serviço Gráfico",
      ),
      quantidade,
      unidade,
      medidasLabel,
      coresLabel,
      prazoDiasUteis,
      condicaoItem,
      valorUnitario,
      valorTotal: valorItem,
      observacoes: observacoesRaw || null,
    };
  });

  const somaItens = itens.reduce((s, it) => s + it.valorTotal, 0);
  const fechamento = calcularFechamentoFinanceiro({
    subtotalItens: somaItens > 0 ? somaItens : valorTotalBanco,
    descontoTipo: payloadJson.descontoTipo === "valor" ? "valor" : "percent",
    descontoValor: Number(payloadJson.descontoValor ?? 0) || 0,
    acrescimoValor: Number(payloadJson.acrescimoValor ?? 0) || 0,
    freteValor: Number(payloadJson.freteValor ?? 0) || 0,
  });

  const statusRaw = String(orcRow.status ?? "enviado") as OrcamentoStatus;
  const validadeDias = Math.max(1, Math.trunc(Number(orcRow.validade_dias ?? 15) || 15));
  const baseDateStr =
    (typeof payloadJson.revalidadoEm === "string" && payloadJson.revalidadoEm) ||
    (typeof orcRow.created_at === "string" && orcRow.created_at) ||
    (typeof orcRow.updated_at === "string" && orcRow.updated_at) ||
    new Date(nowMs).toISOString();
  const baseMs = new Date(baseDateStr).getTime();
  const vencido =
    (statusRaw === "rascunho" || statusRaw === "enviado") &&
    !Number.isNaN(baseMs) &&
    nowMs > baseMs + validadeDias * 86_400_000;

  const createdRaw = orcRow.created_at ? new Date(String(orcRow.created_at)) : new Date(nowMs);
  const dataEmissao = Number.isNaN(createdRaw.getTime())
    ? new Date(nowMs).toLocaleDateString("pt-BR")
    : createdRaw.toLocaleDateString("pt-BR");

  const decisaoRaw = parseJsonObj(payloadJson.decisaoCliente);
  const decisaoCliente: DecisaoClientePublica | null =
    (decisaoRaw.acao === "aprovado" || decisaoRaw.acao === "pedir_ajuste") &&
    typeof decisaoRaw.decididoEm === "string"
      ? {
          acao: decisaoRaw.acao,
          decididoEm: decisaoRaw.decididoEm,
          nomeQuemDecidiu:
            typeof decisaoRaw.nomeQuemDecidiu === "string" && decisaoRaw.nomeQuemDecidiu.trim()
              ? decisaoRaw.nomeQuemDecidiu.trim()
              : null,
          comentario:
            typeof decisaoRaw.comentario === "string" && decisaoRaw.comentario.trim()
              ? decisaoRaw.comentario.trim()
              : null,
        }
      : null;

  const uniquePrazos = Array.from(new Set(itens.map((it) => it.prazoDiasUteis))).sort(
    (a, b) => a - b,
  );
  const prazoEntregaTexto =
    uniquePrazos.length === 1
      ? `${uniquePrazos[0]} ${uniquePrazos[0] === 1 ? "dia útil" : "dias úteis"} após aprovação`
      : uniquePrazos.length > 1
        ? `${uniquePrazos[0]} a ${uniquePrazos[uniquePrazos.length - 1]} dias úteis (conforme item)`
        : typeof orcRow.prazo_entrega_texto === "string" && orcRow.prazo_entrega_texto.trim()
          ? orcRow.prazo_entrega_texto.trim()
          : null;

  const obsComerciais =
    typeof orcRow.observacoes_comerciais === "string" && orcRow.observacoes_comerciais.trim()
      ? sanitizeTextoSemTerceirizacao(orcRow.observacoes_comerciais.trim(), "")
      : null;

  return {
    empresa,
    orcamento: {
      id: String(orcRow.id ?? ""),
      codigoExibicao: String(orcRow.codigo_exibicao ?? orcRow.id ?? ""),
      status: statusRaw,
      dataEmissao,
      validadeDias,
      vencido,
      clienteNome: String(cliSnap.nomeRazao ?? orcRow.cliente_nome ?? "Cliente").trim(),
      solicitanteNome:
        typeof cliSnap.solicitanteNome === "string" && cliSnap.solicitanteNome.trim()
          ? cliSnap.solicitanteNome.trim()
          : null,
      condicaoPagamentoTexto:
        String(orcRow.condicao_pagamento_texto ?? "À vista / PIX").trim() || "À vista / PIX",
      prazoEntregaTexto,
      observacoesComerciais: obsComerciais || null,
      exibirValorTotal: payloadJson.exibirValorTotalProposta !== false,
      subtotalItens: fechamento.subtotalItens,
      descontoTipo: fechamento.descontoTipo,
      descontoValorInput: fechamento.descontoValorInput,
      descontoValorAplicado: fechamento.descontoValorAplicado,
      acrescimoValorAplicado: fechamento.acrescimoValorAplicado,
      freteAplicado: fechamento.freteAplicado,
      valorTotal: valorTotalBanco > 0 ? valorTotalBanco : fechamento.totalFinal,
      itens,
      decisaoCliente,
    },
  };
}

export async function carregarOrcamentoPublicoPorToken(
  admin: SupabaseClient,
  token: string,
): Promise<OrcamentoPublicoView | null> {
  const orcamentoId = validarTokenPublicoOrcamento(token);
  if (!orcamentoId) return null;

  const { data: orcRow } = await admin
    .from("mg_orcamentos")
    .select(
      "id, organization_id, codigo_exibicao, status, validade_dias, prazo_entrega_texto, condicao_pagamento_texto, observacoes_comerciais, valor_total, ativo, cliente_nome, cliente_snapshot_json, payload_json, created_at, updated_at",
    )
    .eq("id", orcamentoId)
    .eq("ativo", true)
    .maybeSingle();

  if (!orcRow) return null;
  const row = orcRow as Record<string, unknown>;
  const organizationId = String(row.organization_id);

  const [{ data: itensData }, { data: orgRow }, configFin] = await Promise.all([
    admin
      .from("mg_orcamento_itens")
      .select(
        "id, ordem, titulo_servico, quantidade, unidade_comercial, prazo_dias_uteis, valor_total, dados_json",
      )
      .eq("organization_id", organizationId)
      .eq("orcamento_id", orcamentoId)
      .order("ordem", { ascending: true }),
    admin
      .from("organizations")
      .select("id, display_name, legal_name, settings")
      .eq("id", organizationId)
      .maybeSingle(),
    obterConfigFinanceiraOrg(admin, organizationId).catch(() => null),
  ]);

  const org =
    (orgRow as {
      display_name?: string | null;
      legal_name?: string | null;
      settings?: Record<string, unknown> | null;
    } | null) ?? {};
  const settings = parseJsonObj(org.settings);
  const branding = parseJsonObj(settings.branding);
  const companyProfile = parseJsonObj(settings.company_profile);
  const empCfg = configFin?.empresa_grafica_json;

  const nomeFantasia =
    (typeof empCfg?.nome_fantasia === "string" && empCfg.nome_fantasia.trim()) ||
    (typeof branding.app_name === "string" && branding.app_name.trim()) ||
    org.display_name?.trim() ||
    org.legal_name?.trim() ||
    "Atendimento Comercial";

  const logoUrl =
    (typeof empCfg?.logo_url === "string" && empCfg.logo_url.trim()) ||
    (typeof branding.logo_url === "string" && branding.logo_url.trim()) ||
    null;

  const accentHex =
    isSafeHexColor(branding.accent_hex) ||
    isSafeHexColor(process.env.APP_ACCENT_HEX) ||
    "#0f52ba";

  const endereco =
    (typeof companyProfile.endereco === "string" && companyProfile.endereco.trim()) ||
    (empCfg ? formatEmpresaEnderecoCompleto(empCfg) : "");

  const horario =
    (typeof companyProfile.horario_funcionamento === "string" &&
      companyProfile.horario_funcionamento.trim()) ||
    (typeof empCfg?.horario_funcionamento === "string" ? empCfg.horario_funcionamento.trim() : "");

  const mapaUrl =
    (typeof companyProfile.localizacao_url === "string" && companyProfile.localizacao_url.trim()) ||
    (typeof empCfg?.localizacao_url === "string" ? empCfg.localizacao_url.trim() : "");

  const whatsappRaw =
    (typeof companyProfile.telefone_comercial === "string" && companyProfile.telefone_comercial) ||
    empCfg?.whatsapp ||
    empCfg?.telefone ||
    "";
  const waDigits = String(whatsappRaw).replace(/\D/g, "");
  const codigo = String(row.codigo_exibicao ?? "");
  const whatsappHref = waDigits
    ? `https://wa.me/${waDigits.startsWith("55") ? waDigits : `55${waDigits}`}?text=${encodeURIComponent(
        `Olá! Estou falando sobre o orçamento #${codigo}.`,
      )}`
    : null;

  return buildOrcamentoPublicoProjection({
    orcRow: row,
    itensRows: Array.isArray(itensData) ? (itensData as Array<Record<string, unknown>>) : [],
    empresa: {
      nomeFantasia,
      logoUrl,
      accentHex,
      endereco,
      horario,
      mapaUrl,
      whatsappHref,
    },
  });
}

export interface DecidirOrcamentoPublicoInput {
  token: string;
  action: "aprovar" | "pedir_ajuste";
  nomeCliente?: string | null;
  comentario?: string | null;
  requestId: string;
}

export type DecidirOrcamentoPublicoResult =
  | {
      ok: true;
      status: OrcamentoStatus;
      decisaoCliente: DecisaoClientePublica;
      alreadyApproved?: boolean;
    }
  | {
      ok: false;
      code: "not_found" | "already_decided" | "validation_failed" | "internal_error";
      message: string;
    };

export async function decidirOrcamentoPublicoPorToken(
  admin: SupabaseClient,
  input: DecidirOrcamentoPublicoInput,
): Promise<DecidirOrcamentoPublicoResult> {
  const orcamentoId = validarTokenPublicoOrcamento(input.token);
  if (!orcamentoId) {
    return { ok: false, code: "not_found", message: "Link de orçamento inválido ou expirado." };
  }

  const comentarioLimpo = (input.comentario ?? "").trim();
  const nomeLimpo = (input.nomeCliente ?? "").trim() || null;

  if (input.action === "pedir_ajuste" && comentarioLimpo.length < 3) {
    return {
      ok: false,
      code: "validation_failed",
      message: "Descreva brevemente o ajuste desejado (mínimo 3 caracteres).",
    };
  }

  const { data: orcRow, error: loadErr } = await admin
    .from("mg_orcamentos")
    .select(
      "id, organization_id, codigo_exibicao, status, lead_id, contact_id, proposal_id, ativo, payload_json",
    )
    .eq("id", orcamentoId)
    .eq("ativo", true)
    .maybeSingle();

  if (loadErr || !orcRow) {
    return { ok: false, code: "not_found", message: "Orçamento não encontrado." };
  }

  const row = orcRow as Record<string, unknown>;
  const organizationId = String(row.organization_id);
  const currentStatus = String(row.status ?? "enviado") as OrcamentoStatus;
  const codigo = String(row.codigo_exibicao ?? orcamentoId);

  if (currentStatus === "convertido_os") {
    return {
      ok: false,
      code: "already_decided",
      message: "Este orçamento já foi aprovado e convertido em Ordem de Serviço.",
    };
  }

  const existingPayload = parseJsonObj(row.payload_json);
  const nowIso = new Date().toISOString();
  const decisaoCliente: DecisaoClientePublica = {
    acao: input.action === "aprovar" ? "aprovado" : "pedir_ajuste",
    decididoEm: nowIso,
    nomeQuemDecidiu: nomeLimpo,
    comentario: comentarioLimpo || null,
  };

  const nextStatus: OrcamentoStatus =
    input.action === "aprovar"
      ? "aprovado"
      : currentStatus === "aprovado"
        ? "enviado"
        : currentStatus;

  const { error: updateErr } = await admin
    .from("mg_orcamentos")
    .update({
      status: nextStatus,
      updated_at: nowIso,
      payload_json: {
        ...existingPayload,
        decisaoCliente,
      },
    })
    .eq("organization_id", organizationId)
    .eq("id", orcamentoId);

  if (updateErr) {
    return {
      ok: false,
      code: "internal_error",
      message: "Não foi possível registrar sua resposta agora. Tente novamente em instantes.",
    };
  }

  // Atualiza proposta vinculada no CRM se houver (falha aqui não desfaz aprovação do cliente)
  const proposalId = typeof row.proposal_id === "string" ? row.proposal_id : null;
  if (proposalId && input.action === "aprovar") {
    try {
      await admin
        .from("crm_proposals")
        .update({ status: "aceita", updated_at: nowIso })
        .eq("organization_id", organizationId)
        .eq("id", proposalId);
    } catch {
      // ignora silenciosamente se tabela/status divergir
    }
  }

  // Fecha o laço no CRM: registra atividade na timeline do negócio (se houver lead vinculado)
  const leadId = typeof row.lead_id === "string" ? row.lead_id : null;
  const contactId = typeof row.contact_id === "string" ? row.contact_id : null;
  if (leadId) {
    try {
      const reason =
        input.action === "aprovar"
          ? `Orçamento #${codigo} aprovado online pelo cliente via link público.`
          : `Cliente solicitou ajuste no orçamento #${codigo} via link público.`;
      await emitLeadActivity(admin, {
        organizationId,
        leadId,
        contactId,
        type: "note",
        sourceModule: "mg_orcamentos_public",
        sourceId: orcamentoId,
        actor: { type: "webhook_source", id: "public-approval-link" },
        reason,
        payload: {
          orcamento_id: orcamentoId,
          codigo_exibicao: codigo,
          acao: decisaoCliente.acao,
          tem_comentario: Boolean(comentarioLimpo),
        },
      });
    } catch {
      // telemetria não deve quebrar a resposta do cliente
    }
  }

  void audit({
    action: "mg.orcamento_saved",
    actorUserId: null,
    organizationId,
    resourceType: "mg_orcamentos",
    resourceId: orcamentoId,
    requestId: input.requestId,
    metadata: {
      via: "link_publico",
      codigo_exibicao: codigo,
      acao: decisaoCliente.acao,
      status_novo: nextStatus,
    },
  });

  return {
    ok: true,
    status: nextStatus,
    decisaoCliente,
    alreadyApproved: input.action === "aprovar" && currentStatus === "aprovado",
  };
}
