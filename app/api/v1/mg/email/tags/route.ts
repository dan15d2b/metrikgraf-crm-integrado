import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  createEmailTag,
  deleteEmailTag,
  ensureAndListEmailTags,
} from "@/lib/metrikgraf/email/repo";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TagActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    nome: z.string().trim().min(2, "Informe o nome da tag.").max(40),
    cor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#2563eb"),
  }),
  z.object({
    action: z.literal("delete"),
    id: z.string().uuid(),
  }),
]);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_tags" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    const tags = await ensureAndListEmailTags(supabase, authz.org.orgId);
    return ok({ tags }, { requestId });
  } catch (err) {
    return fail(
      "email_tags_error",
      err instanceof Error ? err.message : "Erro ao listar tags.",
      500,
      { requestId },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_email_tags" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  const parsed = TagActionSchema.safeParse(body);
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
    if (parsed.data.action === "create") {
      const tag = await createEmailTag(supabase, authz.org.orgId, parsed.data.nome, parsed.data.cor);
      const tags = await ensureAndListEmailTags(supabase, authz.org.orgId);
      return ok({ tag, tags }, { requestId, status: 201 });
    }
    await deleteEmailTag(supabase, authz.org.orgId, parsed.data.id);
    const tags = await ensureAndListEmailTags(supabase, authz.org.orgId);
    return ok({ tags }, { requestId });
  } catch (err) {
    return fail(
      "email_tags_write_error",
      err instanceof Error ? err.message : "Erro ao atualizar tags.",
      500,
      { requestId },
    );
  }
}
