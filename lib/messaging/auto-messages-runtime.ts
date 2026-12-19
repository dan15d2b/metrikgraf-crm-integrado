import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { idsDosCanaisDesativados } from "@/lib/channels/desativado";
import { logger } from "@/lib/logger";
import {
  avaliarMensagemAutomatica,
  lerConfigAutoMessages,
  temAlgumaMensagemAutomaticaAtiva,
  type TipoMensagemAutomatica,
} from "./auto-messages";

export interface AutoMessageInboundInput {
  organizationId: string;
  contactId: string;
  conversationId: string;
  messageId: string | null;
  channelSessionId: string;
  nomeDoContato: string | null;
  requestId?: string;
}

function normalizarTag(tag: string): string {
  return tag
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Avalia e dispara a mensagem automática (Comunicado, Ausência ou Saudação)
 * para uma mensagem inbound recém-chegada.
 *
 * Nunca lança exceção — erro aqui não pode bloquear a ingestão nem o despacho da IA.
 */
export async function dispararMensagemAutomaticaSeAplicavel(
  admin: SupabaseClient,
  entrada: AutoMessageInboundInput,
): Promise<{ sent: boolean; tipo?: TipoMensagemAutomatica; motivo?: string }> {
  try {
    if (!entrada.messageId) {
      return { sent: false, motivo: "reentrega" };
    }

    // 1) Leitura única das configurações da organização (custo mínimo quando desligado)
    const { data: orgRow } = await admin
      .from("organizations")
      .select("id, slug, display_name, timezone, settings")
      .eq("id", entrada.organizationId)
      .maybeSingle();

    if (!orgRow) return { sent: false, motivo: "org_nao_encontrada" };

    const settings = ((orgRow as { settings?: Record<string, unknown> | null }).settings ??
      {}) as Record<string, unknown>;
    const config = lerConfigAutoMessages(settings);
    if (!temAlgumaMensagemAutomaticaAtiva(config)) {
      return { sent: false, motivo: "desligado" };
    }

    // 2) Canal desativado não dispara automático
    const desativados = await idsDosCanaisDesativados(admin, entrada.organizationId);
    if (desativados.includes(entrada.channelSessionId)) {
      return { sent: false, motivo: "canal_desativado" };
    }

    // 3) Verifica conversa e contato (bloqueios, grupo, silêncio e cooldown)
    const [{ data: convRow }, { data: contactRow }] = await Promise.all([
      admin
        .from("conversations")
        .select("id, is_group, tags, metadata, bot_silenced_until, contato_trava_humano")
        .eq("organization_id", entrada.organizationId)
        .eq("id", entrada.conversationId)
        .maybeSingle(),
      admin
        .from("contacts")
        .select("id, name, display_name, tags, is_blocked, is_personal, force_human, ai_opt_out")
        .eq("organization_id", entrada.organizationId)
        .eq("id", entrada.contactId)
        .maybeSingle(),
    ]);

    if (!convRow || !contactRow) {
      return { sent: false, motivo: "conversa_ou_contato_ausente" };
    }

    const conv = convRow as {
      id: string;
      is_group: boolean;
      tags: string[] | null;
      metadata: Record<string, unknown> | null;
      bot_silenced_until: string | null;
      contato_trava_humano: boolean;
    };
    const contact = contactRow as {
      id: string;
      name: string | null;
      display_name: string | null;
      tags: string[] | null;
      is_blocked: boolean;
      is_personal: boolean;
      force_human: boolean;
      ai_opt_out: boolean;
    };

    if (
      conv.is_group ||
      contact.is_blocked ||
      contact.is_personal ||
      contact.ai_opt_out ||
      contact.force_human ||
      conv.contato_trava_humano
    ) {
      return { sent: false, motivo: "contato_bloqueado_ou_humano" };
    }

    const agora = new Date();
    if (conv.bot_silenced_until && Date.parse(conv.bot_silenced_until) > agora.getTime()) {
      return { sent: false, motivo: "bot_silenciado" };
    }

    // 4) Respeita tags de exclusão dos agentes publicados da organização
    if (config.respeitar_tags_bloqueio) {
      const tagsConversa = new Set<string>([
        ...(Array.isArray(conv.tags) ? conv.tags.map(normalizarTag) : []),
        ...(Array.isArray(contact.tags) ? contact.tags.map(normalizarTag) : []),
      ]);

      if (tagsConversa.size > 0) {
        const { data: versoes } = await admin
          .from("ai_agent_versions")
          .select("trigger_config")
          .eq("organization_id", entrada.organizationId)
          .eq("status", "published")
          .limit(20);

        const bloqueadas = new Set<string>(["nao responder", "não responder"]);
        for (const v of (versoes ?? []) as Array<{ trigger_config?: unknown }>) {
          const tc = v.trigger_config as { filters?: { exclude_tags?: unknown } } | null;
          const exc = tc?.filters?.exclude_tags;
          if (Array.isArray(exc)) {
            for (const t of exc) {
              if (typeof t === "string" && t.trim()) {
                bloqueadas.add(normalizarTag(t));
              }
            }
          }
        }

        if (bloqueadas.has("*") || bloqueadas.has("todas")) {
          return { sent: false, motivo: "tag_bloqueada_wildcard" };
        }
        for (const tag of tagsConversa) {
          if (bloqueadas.has(tag)) {
            return { sent: false, motivo: `tag_bloqueada:${tag}` };
          }
        }
      }
    }

    // 5) Descobre timestamp da mensagem inbound ANTERIOR a esta (para saber se é retorno/novo)
    const { data: prevMsgs } = await admin
      .from("messages")
      .select("created_at")
      .eq("organization_id", entrada.organizationId)
      .eq("conversation_id", entrada.conversationId)
      .eq("direction", "inbound")
      .neq("id", entrada.messageId)
      .order("created_at", { ascending: false })
      .limit(1);

    const ultimaInboundAntesEm =
      Array.isArray(prevMsgs) && prevMsgs[0] && typeof prevMsgs[0].created_at === "string"
        ? prevMsgs[0].created_at
        : null;

    const metadata = conv.metadata && typeof conv.metadata === "object" ? conv.metadata : {};
    const autoSentRaw =
      metadata.auto_message_last_sent && typeof metadata.auto_message_last_sent === "object"
        ? (metadata.auto_message_last_sent as Record<string, unknown>)
        : {};

    const ultimoEnvioPorTipo: Partial<Record<TipoMensagemAutomatica, string | null>> = {
      comunicado: typeof autoSentRaw.comunicado === "string" ? autoSentRaw.comunicado : null,
      ausencia: typeof autoSentRaw.ausencia === "string" ? autoSentRaw.ausencia : null,
      saudacao: typeof autoSentRaw.saudacao === "string" ? autoSentRaw.saudacao : null,
    };

    // 6) Monta variáveis de contexto da empresa
    const companyProfile =
      settings.company_profile && typeof settings.company_profile === "object"
        ? (settings.company_profile as Record<string, unknown>)
        : {};
    const orgSlug =
      typeof (orgRow as { slug?: unknown }).slug === "string" &&
      (orgRow as { slug: string }).slug.trim()
        ? (orgRow as { slug: string }).slug.trim()
        : entrada.organizationId;
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "").replace(/\/$/, "");
    const catalogUrl = baseUrl
      ? `${baseUrl}/catalogo/${encodeURIComponent(orgSlug)}`
      : `/catalogo/${encodeURIComponent(orgSlug)}`;

    const decisao = avaliarMensagemAutomatica({
      config,
      agora,
      timezone:
        typeof (orgRow as { timezone?: unknown }).timezone === "string"
          ? (orgRow as { timezone: string }).timezone
          : "America/Sao_Paulo",
      ultimoEnvioPorTipo,
      ultimaInboundAntesEm,
      variaveis: {
        nome: entrada.nomeDoContato || contact.display_name || contact.name || "",
        empresa:
          typeof (orgRow as { display_name?: unknown }).display_name === "string"
            ? (orgRow as { display_name: string }).display_name
            : "",
        catalogo: catalogUrl,
        horario:
          typeof companyProfile.horario_funcionamento === "string"
            ? companyProfile.horario_funcionamento
            : "",
        endereco:
          typeof companyProfile.endereco === "string" ? companyProfile.endereco : "",
      },
    });

    if (!decisao) {
      return { sent: false, motivo: "nenhuma_regra_aplicavel" };
    }

    // 7) Registra carimbo de cooldown ANTES de enviar (evita duplicidade em rajada simultânea)
    const nowIso = agora.toISOString();
    const novoMetadata = {
      ...metadata,
      auto_message_last_sent: {
        ...autoSentRaw,
        [decisao.tipo]: nowIso,
      },
    };
    await admin
      .from("conversations")
      .update({ metadata: novoMetadata })
      .eq("organization_id", entrada.organizationId)
      .eq("id", entrada.conversationId);

    // 8) Dispara pelo handler canônico de envio (respeita abstração de canal e fila)
    const sent = await sendMessageHandler(
      admin,
      {
        organization_id: entrada.organizationId,
        actor: { type: "webhook_source", id: `auto-message:${decisao.tipo}` },
        requestId: entrada.requestId ?? `auto-msg:${entrada.conversationId}:${decisao.tipo}`,
      },
      {
        conversation_id: entrada.conversationId,
        type: "text",
        body: decisao.texto,
        metadata: { auto_message_type: decisao.tipo },
      },
    );

    if (sent.status === "failed") {
      logger.warn("[auto-messages] envio falhou no handler", {
        organization_id: entrada.organizationId,
        conversation_id: entrada.conversationId,
        tipo: decisao.tipo,
      });
      return { sent: false, motivo: "envio_falhou" };
    }

    logger.info("[auto-messages] mensagem automática enviada", {
      organization_id: entrada.organizationId,
      conversation_id: entrada.conversationId,
      tipo: decisao.tipo,
    });
    return { sent: true, tipo: decisao.tipo };
  } catch (err) {
    logger.warn("[auto-messages] erro ao avaliar/enviar mensagem automática", {
      organization_id: entrada.organizationId,
      conversation_id: entrada.conversationId,
      detail: err instanceof Error ? err.message.slice(0, 160) : "desconhecido",
    });
    return { sent: false, motivo: "erro_interno" };
  }
}
