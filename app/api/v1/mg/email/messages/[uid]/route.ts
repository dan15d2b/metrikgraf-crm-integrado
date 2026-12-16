import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  getActiveEmailAccount,
  listEmailMessagesMeta,
  upsertEmailMessageMeta,
} from "@/lib/metrikgraf/email/repo";
import {
  getEmailMessageDetail,
  updateEmailImapFlags,
} from "@/lib/metrikgraf/email/service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchMessageSchema = z.object({
  folder: z.string().trim().min(1).default("INBOX"),
  messageId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional(),
  notes: z.string().max(2000).nullable().optional(),
  seen: z.boolean().optional(),
  flagged: z.boolean().optional(),
  moveToTrash: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_message_detail" });
  if (!authz.ok) return authz.response;

  const { uid: uidRaw } = await context.params;
  const uid = Number(uidRaw);
  if (!Number.isInteger(uid) || uid <= 0) {
    return fail("validation_failed", "UID de mensagem inválido.", 422, { requestId });
  }

  const folder = req.nextUrl.searchParams.get("folder") || "INBOX";

  try {
    const supabase = await createClient();
    const active = await getActiveEmailAccount(supabase, authz.org.orgId);
    if (!active) {
      return fail("email_not_configured", "Conta Gmail não configurada.", 422, { requestId });
    }

    const detail = await getEmailMessageDetail(active.connection, {
      folder,
      uid,
      markSeen: true,
    });
    if (!detail) {
      return fail("not_found", "Mensagem não encontrada nesta pasta.", 404, { requestId });
    }

    const metaMap = await listEmailMessagesMeta(
      supabase,
      authz.org.orgId,
      active.account.id,
      folder,
      [uid],
    );
    const meta = metaMap.get(uid);

    return ok(
      {
        message: {
          ...detail,
          tags: meta?.tags ?? [],
          starred: Boolean(detail.flagged || meta?.starred),
          notes: meta?.notes ?? null,
        },
      },
      { requestId },
    );
  } catch (err) {
    return fail(
      "email_detail_error",
      err instanceof Error ? err.message : "Erro ao abrir mensagem do Gmail.",
      502,
      { requestId },
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> },
): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_message_patch" });
  if (!authz.ok) return authz.response;

  const { uid: uidRaw } = await context.params;
  const uid = Number(uidRaw);
  if (!Number.isInteger(uid) || uid <= 0) {
    return fail("validation_failed", "UID de mensagem inválido.", 422, { requestId });
  }

  const body = await req.json().catch(() => null);
  const parsed = PatchMessageSchema.safeParse(body);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Payload inválido.",
      422,
      { requestId },
    );
  }

  try {
    const supabase = await createClient();
    const active = await getActiveEmailAccount(supabase, authz.org.orgId);
    if (!active) {
      return fail("email_not_configured", "Conta Gmail não configurada.", 422, { requestId });
    }

    const d = parsed.data;
    if (d.seen !== undefined || d.flagged !== undefined || d.moveToTrash) {
      await updateEmailImapFlags(active.connection, {
        folder: d.folder,
        uid,
        seen: d.seen,
        flagged: d.flagged,
        moveToTrash: d.moveToTrash,
      });
    }

    let meta = null;
    if (d.tags !== undefined || d.notes !== undefined || d.flagged !== undefined) {
      meta = await upsertEmailMessageMeta(supabase, authz.org.orgId, active.account.id, {
        folder: d.folder,
        uid,
        messageId: d.messageId ?? null,
        tags: d.tags,
        starred: d.flagged,
        notes: d.notes,
      });
    }

    return ok({ updated: true, meta }, { requestId });
  } catch (err) {
    return fail(
      "email_patch_error",
      err instanceof Error ? err.message : "Erro ao atualizar mensagem.",
      502,
      { requestId },
    );
  }
}
