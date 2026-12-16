import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { audit, isServiceRoleConfigured } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { normalizeAuthPassword } from "@/lib/auth/simple-password";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ChangePasswordSchema = z.object({
  current_password: z.string().min(1).max(128).optional(),
  new_password: z.string().min(4, "A nova senha deve ter pelo menos 4 caracteres.").max(128),
  target_user_id: z.string().uuid().optional(),
});

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const body = await req.json().catch(() => null);
  const parsed = ChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados inválidos para alterar senha.",
      422,
      { requestId },
    );
  }

  const { current_password, new_password, target_user_id } = parsed.data;
  const isResettingOther = Boolean(target_user_id);

  const authz = await requireRole(isResettingOther ? "admin" : "viewer", {
    requestId,
    resource: "auth_change_password",
  });
  if (!authz.ok) return authz.response;

  const { user, org } = authz;

  if (!isServiceRoleConfigured()) {
    return fail("service_unavailable", "Serviço de alteração de senha indisponível.", 503, {
      requestId,
    });
  }

  const admin = createAdminClient();
  const normalizedNew = normalizeAuthPassword(new_password);

  // Caso 1: Admin alterando senha de um membro da organização
  if (target_user_id && target_user_id !== user.id) {
    const { data: membership } = await admin
      .from("user_organizations")
      .select("user_id")
      .eq("organization_id", org.orgId)
      .eq("user_id", target_user_id)
      .maybeSingle();

    if (!membership) {
      return fail("not_found", "Usuário não encontrado nesta empresa.", 404, { requestId });
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(target_user_id, {
      password: normalizedNew,
    });
    if (updErr) {
      return fail("password_update_failed", updErr.message || "Falha ao alterar senha.", 500, {
        requestId,
      });
    }

    await audit({
      action: "auth.admin_password_reset",
      actorUserId: user.id,
      organizationId: org.orgId,
      resourceType: "user",
      resourceId: target_user_id,
      requestId,
      metadata: { mode: "team_reset" },
    }).catch(() => undefined);

    return ok({ updated: true }, { requestId });
  }

  // Caso 2: Próprio usuário alterando sua senha
  if (current_password) {
    const supabase = await createClient();
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: normalizeAuthPassword(current_password),
    });
    if (verifyErr) {
      return fail("invalid_credentials", "A senha atual informada está incorreta.", 401, {
        requestId,
      });
    }
  }

  const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
    password: normalizedNew,
  });
  if (updErr) {
    return fail("password_update_failed", updErr.message || "Falha ao alterar senha.", 500, {
      requestId,
    });
  }

  await audit({
    action: "auth.password_changed",
    actorUserId: user.id,
    organizationId: org.orgId,
    resourceType: "user",
    resourceId: user.id,
    requestId,
    metadata: { mode: "self_service" },
  }).catch(() => undefined);

  return ok({ updated: true }, { requestId });
}
