import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CHANNEL_SESSION_REF_COLUMNS,
  resolveSessionRef,
  type ChannelSessionRef,
} from "@/lib/channels/session-ref";
import { getWahaClient } from "@/lib/waha/client";
import { sincronizarEtiquetasPassivoSessao } from "@/lib/waha/sync-labels-passivo";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest): Promise<Response> {
  const requestId = randomUUID();

  const authz = await requireRole("manager", { requestId });
  if (!authz.ok) return authz.response;

  const orgId = authz.org.orgId;
  const admin = createAdminClient();
  const wahaClient = getWahaClient();

  if (!wahaClient) {
    return fail("waha_not_configured", "WAHA não está configurado.", 503, { requestId });
  }

  try {
    // 1. Carrega sessões WAHA ativas da organização
    const { data: sessions, error: sessErr } = await admin
      .from("channel_sessions")
      .select(`${CHANNEL_SESSION_REF_COLUMNS}, id`)
      .eq("organization_id", orgId)
      .eq("provider", "waha")
      .is("archived_at", null);

    if (sessErr || !sessions || sessions.length === 0) {
      return ok({ synced_conversations: 0, total_labels: 0, message: "Nenhuma sessão ativa." }, { requestId });
    }

    let totalLabelsCount = 0;
    let updatedCount = 0;

    for (const sess of sessions) {
      const sessionRef = resolveSessionRef(sess as unknown as ChannelSessionRef);
      if (!sessionRef) continue;
      const res = await sincronizarEtiquetasPassivoSessao(admin, {
        organizationId: orgId,
        channelSessionId: sess.id,
        sessionName: sessionRef,
        wahaClient,
      });
      totalLabelsCount += res.totalLabels;
      updatedCount += res.updatedConversations;
    }

    return ok(
      {
        synced_conversations: updatedCount,
        total_labels: totalLabelsCount,
      },
      { requestId },
    );
  } catch (err) {
    logger.error("[sync-labels] erro na sincronização em massa", {
      error: err instanceof Error ? err.message : String(err),
    });
    return fail("internal_error", "Erro ao sincronizar etiquetas do canal.", 500, { requestId });
  }
}
