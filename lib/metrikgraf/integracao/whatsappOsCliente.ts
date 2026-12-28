import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import {
  DEFAULT_CHANNEL_PROVIDER,
  getAdapter,
  type ChannelProvider,
} from "@/lib/channels";
import { canalDesativado } from "@/lib/channels/desativado";
import type { Idioma } from "@/lib/i18n/idiomas";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import { formatBRL } from "@/lib/metrikgraf/format";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import { DEFAULT_TENANT_EMPRESA } from "@/lib/metrikgraf/orcamentos/defaults";
import {
  computeOsFinanceiro,
  resolveOsItens,
  type OrdemServicoRecord,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import { renderOsClientePdfBuffer } from "@/lib/metrikgraf/ordens-servico/osClientePdfBuffer";
import { montarUrlAcompanhamentoOs } from "@/lib/metrikgraf/ordens-servico/publicToken";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import { marcaDaOrganizacaoParaPdf } from "@/lib/propostas/marca-da-organizacao-para-pdf";

export async function enviarOsClienteWhatsApp(
  admin: SupabaseClient,
  ctx: {
    organizationId: string;
    userId: string;
    requestId?: string;
    idioma?: Idioma;
  },
  os: OrdemServicoRecord,
): Promise<{ sent: boolean; messageId: string | null; warning?: string }> {
  const requestId = ctx.requestId ?? randomUUID();
  const idioma: Idioma = ctx.idioma ?? "pt-BR";

  // 1. Localiza sessão WhatsApp WORKING ativa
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

  if (!workingSession) {
    return {
      sent: false,
      messageId: null,
      warning: "O.S. gerada, mas nenhuma sessão WhatsApp ativa foi encontrada para envio automático.",
    };
  }

  // 2. Localiza contato e conversa vinculada
  let contactId = os.contactId ?? os.cliente.clienteId ?? null;
  const phoneDigits = String(
    os.cliente.telefoneSolicitante || os.cliente.telefoneEmpresa || "",
  ).replace(/\D/g, "");

  if (!contactId && phoneDigits.length >= 8) {
    const tail = phoneDigits.slice(-8);
    const { data: matchedContacts } = await admin
      .from("contacts")
      .select("id, phone_number")
      .eq("organization_id", ctx.organizationId)
      .ilike("phone_number", `%${tail}%`)
      .limit(1);
    const first = Array.isArray(matchedContacts)
      ? (matchedContacts[0] as { id?: string } | undefined)
      : undefined;
    if (first?.id) contactId = first.id;
  }

  if (!contactId) {
    return {
      sent: false,
      messageId: null,
      warning: "O.S. gerada, mas o contato não possui cadastro vinculado para envio pelo WhatsApp.",
    };
  }

  let conversationId: string | null = null;
  const { data: convActive } = await admin
    .from("conversations")
    .select("id")
    .eq("organization_id", ctx.organizationId)
    .eq("contact_id", contactId)
    .eq("channel_session_id", workingSession.id)
    .order("last_message_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (convActive && typeof (convActive as { id?: unknown }).id === "string") {
    conversationId = (convActive as { id: string }).id;
  } else if (phoneDigits.length >= 8) {
    const { data: createdConv } = await admin
      .from("conversations")
      .insert({
        organization_id: ctx.organizationId,
        contact_id: contactId,
        channel_session_id: workingSession.id,
        channel: "whatsapp",
        status: "open",
      })
      .select("id")
      .single();
    if (createdConv && typeof (createdConv as { id?: unknown }).id === "string") {
      conversationId = (createdConv as { id: string }).id;
    }
  }

  if (!conversationId) {
    return {
      sent: false,
      messageId: null,
      warning: "O.S. gerada, mas não foi possível localizar/abrir conversa no WhatsApp para o cliente.",
    };
  }

  // 3. Carrega dados da empresa e monta PDF comprovante da O.S. (Via do Cliente)
  const [configFinanceira, { data: orgData }, { data: integData }, marca] = await Promise.all([
    obterConfigFinanceiraOrg(admin, ctx.organizationId),
    admin
      .from("organizations")
      .select("display_name, legal_name, cnpj, settings")
      .eq("id", ctx.organizationId)
      .maybeSingle(),
    admin
      .from("mg_integracoes")
      .select("inscricao_estadual, endereco_completo, cep, cidade, uf, email_comercial")
      .eq("organization_id", ctx.organizationId)
      .maybeSingle(),
    marcaDaOrganizacaoParaPdf(admin, ctx.organizationId).catch(() => ({
      appName: null,
      accentHex: null,
      logoUrl: null,
    })),
  ]);

  const org = (orgData as Record<string, unknown> | null) ?? {};
  const integ = (integData as Record<string, unknown> | null) ?? {};
  const empCfg = configFinanceira.empresa_grafica_json as
    | (typeof configFinanceira.empresa_grafica_json & {
        numero?: string;
        complemento?: string;
        localizacao_url?: string;
        horario_funcionamento?: string;
      })
    | undefined;
  const orgSettings =
    org.settings && typeof org.settings === "object" && !Array.isArray(org.settings)
      ? (org.settings as Record<string, unknown>)
      : {};
  const empSettings =
    orgSettings.company_profile &&
    typeof orgSettings.company_profile === "object" &&
    !Array.isArray(orgSettings.company_profile)
      ? (orgSettings.company_profile as Record<string, unknown>)
      : {};

  const enderecoBase =
    (typeof empSettings.endereco === "string" && empSettings.endereco.trim()) ||
    (empCfg ? formatEmpresaEnderecoCompleto(empCfg) : "") ||
    (integ.endereco_completo ? String(integ.endereco_completo).trim() : "") ||
    DEFAULT_TENANT_EMPRESA.enderecoCompleto;

  const localizacaoUrl =
    (typeof empSettings.localizacao_url === "string" && empSettings.localizacao_url.trim()) ||
    empCfg?.localizacao_url?.trim() ||
    null;

  const horarioFuncionamento =
    (typeof empSettings.horario_funcionamento === "string" &&
      empSettings.horario_funcionamento.trim()) ||
    empCfg?.horario_funcionamento?.trim() ||
    null;

  const empresa = {
    nomeFantasia:
      empCfg?.nome_fantasia ||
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
    telefone: [empCfg?.telefone, empCfg?.whatsapp].filter(Boolean).join(" / ") || null,
    email: empCfg?.email || (integ.email_comercial ? String(integ.email_comercial) : null),
    endereco: enderecoBase,
    localizacaoUrl,
    horarioFuncionamento,
    logoUrl: marca.logoUrl ?? null,
    accentHex: marca.accentHex ?? null,
  };

  const fin = computeOsFinanceiro(os);
  const prazoFmt = os.prazoEntrega
    ? new Date(os.prazoEntrega).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "A confirmar";

  const itensOs = resolveOsItens(os);
  const titulo = sanitizeTextoSemTerceirizacao(os.tituloServico, "Serviço Gráfico");
  const linhasItensWhatsapp =
    itensOs.length > 1
      ? [
          `• Itens do pedido (${itensOs.length} serviços):`,
          ...itensOs.map(
            (it) =>
              `  ${String(it.numeroItem).padStart(2, "0")}. *${sanitizeTextoSemTerceirizacao(it.tituloServico, "Serviço Gráfico")}* — ${it.quantidade.toLocaleString("pt-BR")} ${it.unidadeComercial}${it.valorTotal > 0 ? ` (${formatBRL(it.valorTotal)})` : ""}`,
          ),
        ]
      : [
          `• Serviço: *${itensOs[0]?.tituloServico ?? titulo}* (${(itensOs[0]?.quantidade ?? os.quantidade).toLocaleString("pt-BR")} ${itensOs[0]?.unidadeComercial ?? os.unidadeComercial})`,
        ];

  const mensagemResumo = [
    `Olá ${os.cliente.solicitanteNome || os.cliente.nomeRazao}!`,
    `Seu pedido foi confirmado na *${os.codigoExibicao}*:`,
    ...linhasItensWhatsapp,
    `• Entrega prevista: *${prazoFmt}* (${os.modalidadeEntrega})`,
    `• Total: *${formatBRL(fin.valorTotal)}* | Pago: *${formatBRL(fin.totalPagoBruto)}* | Saldo: *${formatBRL(fin.saldoRestante)}*`,
    `• Condição: ${os.condicaoPagamentoTexto}`,
    enderecoBase ? `• Local para retirada: ${enderecoBase}` : null,
    localizacaoUrl ? `📍 Mapa: ${localizacaoUrl}` : null,
    (() => {
      const urlStatus = montarUrlAcompanhamentoOs(os.id);
      return urlStatus.startsWith("http") ? `🔎 Acompanhe o andamento online: ${urlStatus}` : null;
    })(),
    `Ao retirar, informe o código *${os.codigoExibicao}* no balcão.`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const safeCode = os.codigoExibicao.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filename = `OS-${safeCode}-Cliente.pdf`;
    let uploadedPath: string | null = null;
    let pdfSizeBytes: number | undefined;

    if (admin.storage && typeof admin.storage.from === "function") {
      const pdfBuffer = await renderOsClientePdfBuffer({
        codigoOs: os.codigoExibicao,
        codigoOrcamento: os.orcamentoCodigo,
        dataEmissao: new Date().toLocaleDateString("pt-BR", {
          timeZone: "America/Sao_Paulo",
        }),
        prazoEntrega: prazoFmt,
        modalidadeEntrega: os.modalidadeEntrega,
        localEntrega: os.localEntrega,
        vendedorNome: os.vendedorNome,
        tituloServico: titulo,
        quantidade: os.quantidade,
        unidadeComercial: os.unidadeComercial,
        itens: itensOs,
        valorTotal: fin.valorTotal,
        valorPago: fin.totalPagoBruto,
        saldoRestante: fin.saldoRestante,
        condicaoPagamentoTexto: os.condicaoPagamentoTexto,
        formaPagamentoPrevista: os.formaPagamentoPrevista,
        situacaoFinanceiraLabel: fin.badgeLabel,
        empresa,
        cliente: {
          nomeRazao: os.cliente.nomeRazao,
          cpfCnpj: os.cliente.cpfCnpj,
          solicitanteNome: os.cliente.solicitanteNome,
          telefone: os.cliente.telefoneSolicitante || os.cliente.telefoneEmpresa,
          email: os.cliente.email,
        },
      });
      const storagePath = `${ctx.organizationId}/${conversationId}/${filename}`;
      const { error: uploadErr } = await admin.storage
        .from("whatsapp-media")
        .upload(storagePath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: true,
        });
      if (!uploadErr) {
        uploadedPath = storagePath;
        pdfSizeBytes = pdfBuffer.length;
      }
    }

    const handlerCtx: HandlerCtx = {
      organization_id: ctx.organizationId,
      actor: { type: "user", id: ctx.userId },
      requestId,
      idioma,
    };

    const sent = await sendMessageHandler(
      admin,
      handlerCtx,
      uploadedPath
        ? {
            conversation_id: conversationId,
            type: "document",
            body: mensagemResumo,
            media_storage_path: uploadedPath,
            media_mime: "application/pdf",
            media_size_bytes: pdfSizeBytes,
            metadata: {
              filename,
              mg_os_id: os.id,
              mg_os_codigo: os.codigoExibicao,
            },
          }
        : {
            conversation_id: conversationId,
            type: "text",
            body: mensagemResumo,
            metadata: {
              mg_os_id: os.id,
              mg_os_codigo: os.codigoExibicao,
            },
          },
    );

    return { sent: sent.status !== "failed", messageId: sent.id };
  } catch (err) {
    return {
      sent: false,
      messageId: null,
      warning:
        err instanceof Error
          ? `O.S. gerada, mas falha ao enviar WhatsApp: ${err.message}`
          : "O.S. gerada, mas falha ao enviar WhatsApp.",
    };
  }
}
