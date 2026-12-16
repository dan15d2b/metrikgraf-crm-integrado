import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  disconnectEmailAccount,
  ensureAndListEmailTags,
  getActiveEmailAccount,
  saveEmailAccount,
} from "@/lib/metrikgraf/email/repo";
import { testEmailConnection } from "@/lib/metrikgraf/email/service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SaveConfigSchema = z.object({
  email: z.string().trim().email("Informe um endereço de e-mail válido."),
  nomeExibicao: z.string().trim().max(120).optional().default(""),
  imapHost: z.string().trim().min(3).max(120).optional().default("imap.gmail.com"),
  imapPort: z.coerce.number().int().min(1).max(65535).optional().default(993),
  smtpHost: z.string().trim().min(3).max(120).optional().default("smtp.gmail.com"),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().default(465),
  appPassword: z.string().trim().max(120).optional(),
});

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_config" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    const [active, tags] = await Promise.all([
      getActiveEmailAccount(supabase, authz.org.orgId),
      ensureAndListEmailTags(supabase, authz.org.orgId),
    ]);
    return ok(
      {
        connected: Boolean(active),
        account: active?.account ?? null,
        tags,
      },
      { requestId },
    );
  } catch (err) {
    return fail(
      "email_config_load_error",
      err instanceof Error ? err.message : "Erro ao carregar configuração de e-mail.",
      500,
      { requestId },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_email_config" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  const parsed = SaveConfigSchema.safeParse(body);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados de configuração inválidos.",
      422,
      { requestId },
    );
  }

  try {
    const supabase = await createClient();
    const existing = await getActiveEmailAccount(supabase, authz.org.orgId).catch(() => null);
    const passwordToTest = parsed.data.appPassword?.trim() || existing?.connection.appPassword || "";
    if (!passwordToTest) {
      return fail(
        "validation_failed",
        "Informe a Senha de App de 16 dígitos gerada na sua conta Google.",
        422,
        { requestId },
      );
    }

    await testEmailConnection({
      email: parsed.data.email,
      nomeExibicao: parsed.data.nomeExibicao,
      imapHost: parsed.data.imapHost,
      imapPort: parsed.data.imapPort,
      smtpHost: parsed.data.smtpHost,
      smtpPort: parsed.data.smtpPort,
      appPassword: passwordToTest,
    });

    const saved = await saveEmailAccount(supabase, authz.org.orgId, {
      ...parsed.data,
      appPassword: passwordToTest,
    });
    const tags = await ensureAndListEmailTags(supabase, authz.org.orgId);

    return ok({ connected: true, account: saved.account, tags }, { requestId });
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : "Não foi possível conectar ao Gmail. Confira o e-mail e a Senha de App.";
    return fail("email_connection_failed", msg, 422, { requestId });
  }
}

export async function DELETE(): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_email_config" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    await disconnectEmailAccount(supabase, authz.org.orgId);
    return ok({ connected: false }, { requestId });
  } catch (err) {
    return fail(
      "email_disconnect_failed",
      err instanceof Error ? err.message : "Erro ao desconectar conta.",
      500,
      { requestId },
    );
  }
}
