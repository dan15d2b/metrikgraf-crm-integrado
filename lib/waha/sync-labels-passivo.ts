/**
 * Sincronização passiva 100% UNIDIRECIONAL de etiquetas (WhatsApp → CRM).
 *
 * REGRAS DE SEGURANÇA:
 * - NUNCA escreve/empurra etiquetas do CRM para o WhatsApp (zero PUT/POST de
 *   labels no WAHA — evita AppStateSync rejeitado e queda de sessão na Meta).
 * - Faz apenas leituras passivas no store local do WAHA (`GET /labels` e
 *   `GET /labels/:id/chats`), sem gerar tráfego de escrita nos servidores do WhatsApp.
 * - Persiste o mapa `labelId -> { name, colorHex }` em
 *   `organizations.settings.waha_label_map` para que webhooks `label.chat.added` /
 *   `label.chat.deleted` (que frequentemente chegam com `payload.label = null` no
 *   WAHA NOWEB) continuem resolvendo o nome da etiqueta em < 1s mesmo quando o
 *   store SQLite local do WAHA reiniciar vazio.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { phoneLookupVariants } from "@/lib/channels/phone-variants";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels/session-ref";
import { sincronizarEtapaDoFunilPorTags } from "@/lib/leads/sincronia-tags-funil";
import { logger } from "@/lib/logger";
import { getWahaClient, type WahaClient } from "@/lib/waha/client";
import {
  listarEtiquetasWaha,
  obterChatsPorEtiquetaWaha,
  type WahaLabel,
} from "@/lib/waha/labels";

const LABELS_SISTEMA_IGNORADAS = new Set(["não lidas", "nao lidas", "favoritos", "grupos"]);
const SYSTEM_CONTACT_TAGS_PRESERVADAS = new Set(["importado_ge"]);

export interface WahaLabelMapEntry {
  name: string;
  colorHex?: string | null;
}

export type WahaLabelMap = Record<string, WahaLabelMapEntry>;

function normTag(tag: string): string {
  return tag.trim().toLowerCase();
}

function sameTagSet(a: readonly string[], b: readonly string[]): boolean {
  const sa = new Set(a.map(normTag).filter(Boolean));
  const sb = new Set(b.map(normTag).filter(Boolean));
  if (sa.size !== sb.size) return false;
  for (const t of sa) {
    if (!sb.has(t)) return false;
  }
  return true;
}

export function lerMapaEtiquetasDoSettings(settings: unknown): WahaLabelMap {
  if (!settings || typeof settings !== "object") return {};
  const raw = (settings as Record<string, unknown>).waha_label_map;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: WahaLabelMap = {};
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanId = id.trim();
    if (!cleanId) continue;
    if (typeof val === "string" && val.trim()) {
      out[cleanId] = { name: normTag(val), colorHex: null };
    } else if (val && typeof val === "object") {
      const obj = val as Record<string, unknown>;
      if (typeof obj.name === "string" && obj.name.trim()) {
        out[cleanId] = {
          name: normTag(obj.name),
          colorHex: typeof obj.colorHex === "string" ? obj.colorHex : null,
        };
      }
    }
  }
  return out;
}

/**
 * Mescla definições de etiquetas do WAHA no cache `organizations.settings.waha_label_map`
 * e atualiza o vocabulário canônico de tags da organização.
 */
export async function salvarMapaEtiquetasWahaOrg(
  admin: SupabaseClient,
  organizationId: string,
  labels: readonly WahaLabel[],
): Promise<WahaLabelMap> {
  const validas = labels.filter(
    (l) => l.id && l.name && !LABELS_SISTEMA_IGNORADAS.has(normTag(l.name)),
  );

  const { data: orgData } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();

  const currentSettings = ((orgData?.settings as Record<string, unknown>) ?? {}) as Record<
    string,
    unknown
  >;
  const prevMap = lerMapaEtiquetasDoSettings(currentSettings);
  if (validas.length === 0) return prevMap;

  const nextMap: WahaLabelMap = { ...prevMap };
  let mapChanged = false;
  for (const l of validas) {
    const id = String(l.id).trim();
    const name = normTag(l.name);
    const colorHex = l.colorHex ?? prevMap[id]?.colorHex ?? null;
    if (!prevMap[id] || prevMap[id]!.name !== name || prevMap[id]!.colorHex !== colorHex) {
      nextMap[id] = { name, colorHex };
      mapChanged = true;
    }
  }

  const prevTagsArr = Array.isArray(currentSettings.tags)
    ? (currentSettings.tags as Array<{ tag?: string; cor?: string | null }>)
    : [];
  const tagsByName = new Map<string, string | null>();
  for (const item of prevTagsArr) {
    if (item && typeof item.tag === "string" && item.tag.trim()) {
      tagsByName.set(normTag(item.tag), item.cor ?? null);
    }
  }
  let vocabChanged = false;
  for (const entry of Object.values(nextMap)) {
    const existingColor = tagsByName.get(entry.name);
    const nextColor = entry.colorHex ?? existingColor ?? null;
    if (!tagsByName.has(entry.name) || existingColor !== nextColor) {
      tagsByName.set(entry.name, nextColor);
      vocabChanged = true;
    }
  }

  if (!mapChanged && !vocabChanged) return nextMap;

  const nextTagsList = [...tagsByName.entries()].map(([tag, cor]) => ({ tag, cor }));
  const nextCanonical = [...tagsByName.keys()];

  await admin
    .from("organizations")
    .update({
      settings: {
        ...currentSettings,
        waha_label_map: nextMap,
        tags: nextTagsList,
        canonical_conversation_tags: nextCanonical,
      },
    })
    .eq("id", organizationId);

  return nextMap;
}

/**
 * Remove uma etiqueta do cache `waha_label_map` quando o WhatsApp emite `label.deleted`.
 */
export async function removerEtiquetaDoMapaWahaOrg(
  admin: SupabaseClient,
  organizationId: string,
  labelId: string,
): Promise<void> {
  const cleanId = labelId.trim();
  if (!cleanId) return;
  const { data: orgData } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  const currentSettings = ((orgData?.settings as Record<string, unknown>) ?? {}) as Record<
    string,
    unknown
  >;
  const prevMap = lerMapaEtiquetasDoSettings(currentSettings);
  if (!(cleanId in prevMap)) return;
  const nextMap = { ...prevMap };
  delete nextMap[cleanId];
  await admin
    .from("organizations")
    .update({
      settings: {
        ...currentSettings,
        waha_label_map: nextMap,
      },
    })
    .eq("id", organizationId);
}

/**
 * Resolve o nome de uma etiqueta pelo `labelId`:
 * 1) consulta WAHA `GET /labels` (e hidrata o cache se houver resultado),
 * 2) fallback para o cache persistido em `organizations.settings.waha_label_map`.
 */
export async function resolverNomeEtiquetaWahaPorId(
  admin: SupabaseClient,
  organizationId: string,
  labelId: string,
  sessionName?: string | null,
  wahaClient?: WahaClient | null,
): Promise<string | null> {
  const cleanId = labelId.trim();
  if (!cleanId) return null;

  if (sessionName) {
    try {
      const labels = await listarEtiquetasWaha(sessionName, wahaClient);
      if (Array.isArray(labels) && labels.length > 0) {
        const updatedMap = await salvarMapaEtiquetasWahaOrg(admin, organizationId, labels);
        if (updatedMap[cleanId]?.name) {
          return updatedMap[cleanId]!.name;
        }
        const direct = labels.find((l) => String(l.id).trim() === cleanId);
        if (direct?.name) return normTag(direct.name);
      }
    } catch {
      // Continua para o fallback em banco
    }
  }

  const { data: orgData } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", organizationId)
    .maybeSingle();
  const cachedMap = lerMapaEtiquetasDoSettings(orgData?.settings);
  return cachedMap[cleanId]?.name ?? null;
}

/**
 * Mescla tags da conversa para `contacts.tags` preservando tags exclusivas de ficha
 * (ex.: `importado_ge`) e refletindo tanto adições quanto remoções das tags de conversa.
 */
export function mesclarTagsParaContato(
  existingContactTags: readonly string[] | null | undefined,
  prevConvTags: readonly string[] | null | undefined,
  nextConvTags: readonly string[],
): string[] {
  const nextNormalized = nextConvTags.map(normTag).filter(Boolean);
  const nextSet = new Set(nextNormalized);
  const removedSet = new Set(
    (prevConvTags ?? []).map(normTag).filter((t) => t !== "" && !nextSet.has(t)),
  );
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const t of existingContactTags ?? []) {
    const n = normTag(t);
    if (!n || seen.has(n)) continue;
    if (removedSet.has(n) && !SYSTEM_CONTACT_TAGS_PRESERVADAS.has(n)) continue;
    seen.add(n);
    merged.push(n);
  }
  for (const t of nextNormalized) {
    if (seen.has(t)) continue;
    seen.add(t);
    merged.push(t);
  }
  return merged;
}

async function resolverContatoPorChatWaha(
  admin: SupabaseClient,
  organizationId: string,
  chat: { id: string; pnJid?: string; accountLid?: string },
): Promise<string | null> {
  const identifiers = [chat.id, chat.accountLid, chat.pnJid].filter(Boolean) as string[];
  for (const rawId of identifiers) {
    const digits = rawId.replace(/@.*$/, "").replace(/^\+/, "");
    if (!digits) continue;
    const ehLid = rawId.endsWith("@lid");
    if (ehLid) {
      const { data: cLid } = await admin
        .from("contacts")
        .select("id")
        .eq("organization_id", organizationId)
        .or(`wa_lid.eq.${digits},wa_identity.eq.lid:${digits}`)
        .limit(1)
        .maybeSingle();
      if (cLid?.id) return cLid.id;
    } else {
      const variantes = phoneLookupVariants(digits);
      const phones = [
        ...variantes,
        ...variantes.map((v) => v.replace(/\D/g, "")),
        `+${digits}`,
        digits,
      ];
      const uniquePhones = [...new Set(phones)];
      const { data: cPhone } = await admin
        .from("contacts")
        .select("id")
        .eq("organization_id", organizationId)
        .in("phone_number", uniquePhones)
        .limit(1)
        .maybeSingle();
      if (cPhone?.id) return cPhone.id;
    }
  }
  return null;
}

/**
 * Sincronização passiva (leitura apenas) de todas as etiquetas de uma sessão WAHA
 * para `conversations.tags` e `contacts.tags`.
 */
export async function sincronizarEtiquetasPassivoSessao(
  admin: SupabaseClient,
  params: {
    organizationId: string;
    channelSessionId?: string;
    sessionName: string;
    wahaClient?: WahaClient | null;
  },
): Promise<{ totalLabels: number; updatedConversations: number }> {
  const cli = params.wahaClient ?? getWahaClient();
  if (!cli) return { totalLabels: 0, updatedConversations: 0 };

  let labels: WahaLabel[];
  try {
    labels = await listarEtiquetasWaha(params.sessionName, cli);
  } catch (err) {
    logger.warn("[waha-labels-sync] falha ao listar etiquetas da sessão", {
      organization_id: params.organizationId,
      session: params.sessionName,
      error: err instanceof Error ? err.message : String(err),
    });
    return { totalLabels: 0, updatedConversations: 0 };
  }

  if (!Array.isArray(labels) || labels.length === 0) {
    return { totalLabels: 0, updatedConversations: 0 };
  }

  await salvarMapaEtiquetasWahaOrg(admin, params.organizationId, labels);

  const labelsValidas = labels.filter(
    (l) => l.id && l.name && !LABELS_SISTEMA_IGNORADAS.has(normTag(l.name)),
  );
  const contactRemoteTags = new Map<string, Set<string>>();

  for (const label of labelsValidas) {
    const tagName = normTag(label.name);
    if (!tagName) continue;
    let chats: Array<{ id: string; pnJid?: string; accountLid?: string }>;
    try {
      chats = await obterChatsPorEtiquetaWaha(params.sessionName, label.id, cli);
    } catch {
      continue;
    }
    for (const chat of chats) {
      const contatoId = await resolverContatoPorChatWaha(admin, params.organizationId, chat);
      if (!contatoId) continue;
      if (!contactRemoteTags.has(contatoId)) {
        contactRemoteTags.set(contatoId, new Set());
      }
      contactRemoteTags.get(contatoId)!.add(tagName);
    }
  }

  let updatedConversations = 0;
  for (const [contatoId, remoteTagSet] of contactRemoteTags.entries()) {
    const remoteTags = [...remoteTagSet];
    const convQuery = admin
      .from("conversations")
      .select("id, tags")
      .eq("organization_id", params.organizationId)
      .eq("contact_id", contatoId)
      .order("updated_at", { ascending: false })
      .limit(3);
    if (params.channelSessionId) {
      convQuery.eq("channel_session_id", params.channelSessionId);
    }
    const { data: convs } = await convQuery;
    if (!convs || convs.length === 0) continue;

    let anyConvChanged = false;
    const prevTagsRef: string[] = Array.isArray(convs[0]?.tags) ? (convs[0]!.tags as string[]) : [];

    for (const conv of convs) {
      const prev = Array.isArray(conv.tags) ? (conv.tags as string[]) : [];
      const mergedConv = [...new Set([...prev.map(normTag), ...remoteTags].filter(Boolean))];
      if (sameTagSet(prev, mergedConv)) continue;

      await admin
        .from("conversations")
        .update({ tags: mergedConv, updated_at: new Date().toISOString() })
        .eq("id", conv.id)
        .eq("organization_id", params.organizationId);

      void sincronizarEtapaDoFunilPorTags(admin as never, {
        organizationId: params.organizationId,
        conversationId: conv.id,
        tags: mergedConv,
      });

      anyConvChanged = true;
      updatedConversations += 1;
    }

    const { data: contactRow } = await admin
      .from("contacts")
      .select("tags")
      .eq("id", contatoId)
      .eq("organization_id", params.organizationId)
      .maybeSingle();

    const prevContactTags = Array.isArray(contactRow?.tags) ? (contactRow.tags as string[]) : [];
    const nextContactTags = mesclarTagsParaContato(prevContactTags, prevTagsRef, [
      ...new Set([...prevTagsRef.map(normTag), ...remoteTags].filter(Boolean)),
    ]);

    if (anyConvChanged || !sameTagSet(prevContactTags, nextContactTags)) {
      await admin
        .from("contacts")
        .update({ tags: nextContactTags })
        .eq("id", contatoId)
        .eq("organization_id", params.organizationId);
    }
  }

  return { totalLabels: labelsValidas.length, updatedConversations };
}

/**
 * Sincroniza todas as sessões WAHA ativas (leitura passiva).
 * Chamado periodicamente pelo worker para garantir convergência rápida mesmo se
 * algum webhook `label.chat.*` tiver sido perdido durante reconexão.
 */
export async function sincronizarTodasSessoesWahaPassivo(
  admin: SupabaseClient,
  wahaClient?: WahaClient | null,
): Promise<{ sessionsChecked: number; updatedConversations: number }> {
  const cli = wahaClient ?? getWahaClient();
  if (!cli) return { sessionsChecked: 0, updatedConversations: 0 };

  const { data: sessions, error } = await admin
    .from("channel_sessions")
    .select(`${CHANNEL_SESSION_REF_COLUMNS}, id, organization_id, status`)
    .eq("provider", "waha")
    .eq("status", "WORKING")
    .is("archived_at", null);

  if (error || !sessions || sessions.length === 0) {
    return { sessionsChecked: 0, updatedConversations: 0 };
  }

  let updatedConversations = 0;
  let sessionsChecked = 0;
  for (const sess of sessions) {
    const sessionRef = resolveSessionRef(sess as unknown as ChannelSessionRef);
    const orgId = (sess as { organization_id?: string }).organization_id;
    const sessId = (sess as { id?: string }).id;
    if (!sessionRef || !orgId) continue;
    sessionsChecked += 1;
    const res = await sincronizarEtiquetasPassivoSessao(admin, {
      organizationId: orgId,
      channelSessionId: sessId,
      sessionName: sessionRef,
      wahaClient: cli,
    });
    updatedConversations += res.updatedConversations;
  }

  return { sessionsChecked, updatedConversations };
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Loop em background no worker (padrão: a cada 30 segundos) para espelhar
 * etiquetas do WhatsApp → CRM de forma 100% passiva (somente leitura).
 */
export async function runWahaLabelsSyncLoop(deps: {
  admin: SupabaseClient;
  signal: AbortSignal;
  intervalMs?: number;
  log?: { info: (msg: string, fields?: Record<string, unknown>) => void; warn: (msg: string, fields?: Record<string, unknown>) => void };
}): Promise<void> {
  const intervalMs = Math.max(10_000, deps.intervalMs ?? 30_000);
  // Espera curta no boot para não disputar com o aquecimento inicial do worker.
  await sleepAbortable(5_000, deps.signal);

  while (!deps.signal.aborted) {
    try {
      const res = await sincronizarTodasSessoesWahaPassivo(deps.admin);
      if (res.updatedConversations > 0) {
        deps.log?.info("waha-labels-sync: etiquetas espelhadas do WhatsApp para o CRM", {
          sessions_checked: res.sessionsChecked,
          updated_conversations: res.updatedConversations,
        });
      }
    } catch (err) {
      deps.log?.warn("waha-labels-sync: erro na rodada passiva (será tentado novamente)", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await sleepAbortable(intervalMs, deps.signal);
  }
}
