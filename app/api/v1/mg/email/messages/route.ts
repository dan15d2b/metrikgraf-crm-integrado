import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  ensureAndListEmailTags,
  getActiveEmailAccount,
  listEmailMessagesMeta,
} from "@/lib/metrikgraf/email/repo";
import {
  listEmailFolders,
  listEmailMessages,
  sendEmailViaSmtp,
} from "@/lib/metrikgraf/email/service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_messages" });
  if (!authz.ok) return authz.response;

  const sp = req.nextUrl.searchParams;
  const folder = sp.get("folder") || "INBOX";
  const search = sp.get("search") || "";
  const tagFilter = sp.get("tag") || "";
  const onlyUnread = sp.get("unread") === "1";
  const includeFolders = sp.get("folders") === "1";
  const limit = Number(sp.get("limit") || 50);

  try {
    const supabase = await createClient();
    const active = await getActiveEmailAccount(supabase, authz.org.orgId);
    const tags = await ensureAndListEmailTags(supabase, authz.org.orgId);

    if (!active) {
      return ok(
        {
          connected: false,
          account: null,
          folders: [],
          tags,
          messages: [],
          total: 0,
          unseen: 0,
        },
        { requestId },
      );
    }

    const [listed, folders] = await Promise.all([
      listEmailMessages(active.connection, { folder, limit, search }),
      includeFolders ? listEmailFolders(active.connection) : Promise.resolve(undefined),
    ]);

    const uids = listed.messages.map((m) => m.uid);
    const metaMap = await listEmailMessagesMeta(
      supabase,
      authz.org.orgId,
      active.account.id,
      folder,
      uids,
    );

    let merged = listed.messages.map((m) => {
      const meta = metaMap.get(m.uid);
      return {
        ...m,
        tags: meta?.tags ?? [],
        starred: Boolean(m.flagged || meta?.starred),
        notes: meta?.notes ?? null,
      };
    });

    if (onlyUnread) {
      merged = merged.filter((m) => !m.seen);
    }
    if (tagFilter) {
      merged = merged.filter((m) => m.tags.includes(tagFilter));
    }

    // Atualiza timestamp da última sincronização em segundo plano
    void supabase
      .from("mg_email_contas")
      .update({ ultima_sincronizacao_em: new Date().toISOString(), ultimo_erro: null })
      .eq("id", active.account.id);

    return ok(
      {
        connected: true,
        account: active.account,
        ...(folders ? { folders } : {}),
        tags,
        messages: merged,
        total: listed.total,
        unseen: listed.unseen,
      },
      { requestId },
    );
  } catch (err) {
    return fail(
      "email_list_error",
      err instanceof Error ? err.message : "Erro ao sincronizar mensagens do Gmail.",
      502,
      { requestId },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_send" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    const active = await getActiveEmailAccount(supabase, authz.org.orgId);
    if (!active) {
      return fail("email_not_configured", "Conecte sua conta Gmail antes de enviar e-mails.", 422, {
        requestId,
      });
    }

    const contentType = req.headers.get("content-type") ?? "";
    let to = "";
    let cc = "";
    let subject = "";
    let text = "";
    let inReplyTo: string | null = null;
    let references: string[] = [];
    const attachments: Array<{ filename: string; content: Buffer; contentType?: string }> = [];

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      to = String(fd.get("to") ?? "").trim();
      cc = String(fd.get("cc") ?? "").trim();
      subject = String(fd.get("subject") ?? "").trim();
      text = String(fd.get("text") ?? "").trim();
      inReplyTo = String(fd.get("inReplyTo") ?? "").trim() || null;
      const refsRaw = String(fd.get("references") ?? "").trim();
      references = refsRaw ? refsRaw.split(/\s+/).filter(Boolean) : [];

      for (const entry of fd.getAll("attachments")) {
        if (entry instanceof File && entry.size > 0) {
          if (entry.size > MAX_ATTACHMENT_BYTES) {
            return fail(
              "validation_failed",
              `Anexo "${entry.name}" excede o limite de 12 MB.`,
              422,
              { requestId },
            );
          }
          attachments.push({
            filename: entry.name || "anexo",
            content: Buffer.from(await entry.arrayBuffer()),
            contentType: entry.type || "application/octet-stream",
          });
        }
      }
    } else {
      const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
      to = String(body?.to ?? "").trim();
      cc = String(body?.cc ?? "").trim();
      subject = String(body?.subject ?? "").trim();
      text = String(body?.text ?? "").trim();
      inReplyTo = typeof body?.inReplyTo === "string" && body.inReplyTo ? body.inReplyTo : null;
      references = Array.isArray(body?.references) ? body.references.map(String) : [];
    }

    if (!to || !to.includes("@")) {
      return fail("validation_failed", "Informe um destinatário válido.", 422, { requestId });
    }
    if (!subject) {
      return fail("validation_failed", "Informe o assunto do e-mail.", 422, { requestId });
    }
    if (!text) {
      return fail("validation_failed", "Escreva o texto da mensagem.", 422, { requestId });
    }

    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#111827;white-space:pre-wrap;">${text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")}</div>`;

    const sent = await sendEmailViaSmtp(active.connection, {
      to,
      cc,
      subject,
      text,
      html,
      inReplyTo,
      references,
      attachments,
    });

    return ok({ sent: true, messageId: sent.messageId }, { requestId, status: 201 });
  } catch (err) {
    return fail(
      "email_send_error",
      err instanceof Error ? err.message : "Erro ao enviar e-mail pelo Gmail.",
      502,
      { requestId },
    );
  }
}
