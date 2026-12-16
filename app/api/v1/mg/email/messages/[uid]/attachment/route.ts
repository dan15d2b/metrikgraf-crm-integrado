import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { getActiveEmailAccount } from "@/lib/metrikgraf/email/repo";
import { getEmailAttachmentBuffer } from "@/lib/metrikgraf/email/service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_attachment" });
  if (!authz.ok) return authz.response;

  const { uid: uidRaw } = await context.params;
  const uid = Number(uidRaw);
  const index = Number(req.nextUrl.searchParams.get("index") ?? -1);
  const folder = req.nextUrl.searchParams.get("folder") || "INBOX";

  if (!Number.isInteger(uid) || uid <= 0 || !Number.isInteger(index) || index < 0) {
    return fail("validation_failed", "Parâmetros de anexo inválidos.", 422, { requestId });
  }

  try {
    const supabase = await createClient();
    const active = await getActiveEmailAccount(supabase, authz.org.orgId);
    if (!active) {
      return fail("email_not_configured", "Conta Gmail não configurada.", 422, { requestId });
    }

    const att = await getEmailAttachmentBuffer(active.connection, { folder, uid, index });
    if (!att) {
      return fail("not_found", "Anexo não encontrado.", 404, { requestId });
    }

    const safeName = att.filename.replace(/["\r\n]/g, "_");
    return new Response(new Uint8Array(att.content), {
      status: 200,
      headers: {
        "Content-Type": att.contentType,
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    return fail(
      "email_attachment_error",
      err instanceof Error ? err.message : "Erro ao baixar anexo.",
      502,
      { requestId },
    );
  }
}
