import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels/session-ref";
import { getWahaClient } from "@/lib/waha/client";
import { obterEtiquetasDoChatWaha, listarEtiquetasWaha } from "@/lib/waha/labels";
import { sincronizarEtapaDoFunilPorTags } from "@/lib/leads/sincronia-tags-funil";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

interface RouteCtx {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const { id } = await ctx.params;

  if (!z.uuid().safeParse(id).success) {
    return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  }

  const authz = await requireRole("viewer", { requestId });
  if (!authz.ok) return authz.response;

  const orgId = authz.org.orgId;
  const admin = createAdminClient();

  try {
    const { data: conv, error } = await admin
      .from("conversations")
      .select(`
        id, organization_id, channel, channel_session_id, is_group, group_chat_id, tags,
        contacts:contact_id (id, phone_number, wa_identity, wa_lid),
        channel_sessions:channel_session_id (${CHANNEL_SESSION_REF_COLUMNS})
      `)
      .eq("id", id)
      .eq("organization_id", orgId)
      .maybeSingle();

    if (error || !conv) {
      return fail("not_found", "Conversa não encontrada.", 404, { requestId });
    }

    if (conv.is_group || !conv.channel_sessions) {
      return ok({ tags: conv.tags ?? [], synced: false, reason: "unsupported" }, { requestId });
    }

    const rawSession = conv.channel_sessions;
    const session = (Array.isArray(rawSession) ? rawSession[0] : rawSession) as unknown as ChannelSessionRef;
    if (!session || !session.provider) {
      return ok({ tags: conv.tags ?? [], synced: false, reason: "no_provider" }, { requestId });
    }

    const rawContact = conv.contacts;
    const contact = (Array.isArray(rawContact) ? rawContact[0] : rawContact) as {
      id: string;
      phone_number: string | null;
      wa_identity: string | null;
      wa_lid: string | null;
    } | null;

    const sessionRef = resolveSessionRef(session);
    const wahaClient = getWahaClient();

    const remoteTags: string[] = [];

    if (session.provider === "waha" && wahaClient) {
      // 1. Atualiza vocabulário global da organização com todas as etiquetas do WhatsApp
      try {
        const todasLabels = await listarEtiquetasWaha(sessionRef, wahaClient);
        if (Array.isArray(todasLabels) && todasLabels.length > 0) {
          const validas = todasLabels
            .filter((l) => l.name && !["não lidas", "favoritos", "grupos"].includes(l.name.trim().toLowerCase()))
            .map((l) => ({
              tag: l.name.trim().toLowerCase(),
              cor: (l as { colorHex?: string }).colorHex || null,
            }));
          const nomes = validas.map((l) => l.tag);
          const { data: orgData } = await admin
            .from("organizations")
            .select("settings")
            .eq("id", orgId)
            .maybeSingle();
          if (orgData) {
            const currentSettings = (orgData.settings as Record<string, unknown>) || {};
            await admin
              .from("organizations")
              .update({
                settings: {
                  ...currentSettings,
                  tags: validas,
                  canonical_conversation_tags: nomes,
                },
              })
              .eq("id", orgId);
          }
        }
      } catch (labelErr) {
        logger.warn("[sync-tags] falha ao atualizar vocabulário geral de tags", {
          error: labelErr instanceof Error ? labelErr.message : String(labelErr),
        });
      }

      const chatIdsToCheck: string[] = [];
      if (contact?.wa_lid) {
        chatIdsToCheck.push(`${contact.wa_lid}@lid`);
      }
      if (contact?.phone_number) {
        const digits = contact.phone_number.replace(/\D/g, "");
        chatIdsToCheck.push(`${digits}@c.us`);
        chatIdsToCheck.push(`${digits}@s.whatsapp.net`);
      }

      for (const cid of chatIdsToCheck) {
        try {
          const labels = await obterEtiquetasDoChatWaha(sessionRef, cid, wahaClient);
          if (Array.isArray(labels) && labels.length > 0) {
            for (const l of labels) {
              if (l.name) remoteTags.push(l.name.trim().toLowerCase());
            }
          }
        } catch {
          // Continua tentando outros formatos de identificador
        }
      }
    }

    const currentTags = Array.isArray(conv.tags) ? conv.tags : [];
    // As etiquetas do WhatsApp são a fonte autoritativa: reflete fielmente o WhatsApp
    const finalTags = remoteTags.length > 0 ? remoteTags : currentTags;

    // Atualiza conversa no banco com as tags sincronizadas do WhatsApp (100% Unidirecional WhatsApp -> CRM)
    await admin
      .from("conversations")
      .update({ tags: finalTags, updated_at: new Date().toISOString() })
      .eq("id", conv.id);

    // Atualiza também o contato preservando tags exclusivas de ficha (ex.: importado_ge)
    if (contact?.id) {
      const { data: contactRow } = await admin
        .from("contacts")
        .select("tags")
        .eq("id", contact.id)
        .eq("organization_id", orgId)
        .maybeSingle();
      const norm = (t: string) => t.trim().toLowerCase();
      const nextSet = new Set(finalTags.map(norm).filter(Boolean));
      const removedSet = new Set(
        currentTags.map(norm).filter((t) => t !== "" && !nextSet.has(t)),
      );
      const existingContactTags = Array.isArray(contactRow?.tags)
        ? (contactRow.tags as string[])
        : [];
      const mergedContactTags: string[] = [];
      const seen = new Set<string>();
      for (const t of existingContactTags) {
        const n = norm(t);
        if (!n || removedSet.has(n) || seen.has(n)) continue;
        seen.add(n);
        mergedContactTags.push(n);
      }
      for (const t of finalTags.map(norm)) {
        if (!t || seen.has(t)) continue;
        seen.add(t);
        mergedContactTags.push(t);
      }
      await admin
        .from("contacts")
        .update({ tags: mergedContactTags })
        .eq("id", contact.id)
        .eq("organization_id", orgId);
    }

    // Sincroniza etapa do funil automaticamente
    void sincronizarEtapaDoFunilPorTags(admin as never, {
      organizationId: orgId,
      conversationId: conv.id,
      tags: finalTags,
    });

    return ok(
      {
        tags: finalTags,
        remote_tags: remoteTags,
        synced: true,
      },
      { requestId },
    );
  } catch (err) {
    logger.error("[sync-tags] falha geral", {
      conversation_id: id,
      error: err instanceof Error ? err.message : String(err),
    });
    return fail("internal_error", "Erro ao sincronizar tags com o WhatsApp.", 500, { requestId });
  }
}
