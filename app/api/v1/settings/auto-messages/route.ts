import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  autoMessagesConfigSchema,
  lerConfigAutoMessages,
} from "@/lib/messaging/auto-messages";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function lerSettings(orgId: string) {
  const { data, error } = await createAdminClient()
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  if (error) return { error };
  return {
    settings: ((data as { settings?: Record<string, unknown> } | null)?.settings ?? {}) as Record<
      string,
      unknown
    >,
  };
}

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "auto_messages" });
  if (!authz.ok) return authz.response;

  const lido = await lerSettings(authz.org.orgId);
  if ("error" in lido) {
    return fail("internal_error", lido.error?.message ?? "Erro ao ler configurações.", 500, {
      requestId,
    });
  }

  return ok(lerConfigAutoMessages(lido.settings), { requestId });
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "auto_messages" });
  if (!authz.ok) return authz.response;

  const parsed = autoMessagesConfigSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Configuração de mensagens automáticas inválida.", 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }

  const lido = await lerSettings(authz.org.orgId);
  if ("error" in lido) {
    return fail("internal_error", lido.error?.message ?? "Erro ao ler configurações.", 500, {
      requestId,
    });
  }

  const { error } = await createAdminClient()
    .from("organizations")
    .update({
      settings: {
        ...lido.settings,
        auto_messages: parsed.data,
      },
    })
    .eq("id", authz.org.orgId);

  if (error) {
    return fail("internal_error", error.message, 500, { requestId });
  }

  void audit({
    action: "settings.auto_messages_updated",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: {
      saudacao_ativo: parsed.data.saudacao.ativo,
      ausencia_ativo: parsed.data.ausencia.ativo,
      comunicado_ativo: parsed.data.comunicado.ativo,
    },
  });

  return ok(parsed.data, { requestId });
}
