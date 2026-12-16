import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok, fail } from "@/lib/api/wrappers";
import { audit, isServiceRoleConfigured } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { INTERFACE_COMPLETA } from "@/lib/navigation/interface";
import {
  normalizeAuthPassword,
  resolveDirectUserLogin,
} from "@/lib/auth/simple-password";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const createDirectUserSchema = z.object({
  full_name: z.string().trim().min(2, "Informe o nome do usuário.").max(120),
  email: z.string().trim().min(2, "Informe um nome de usuário ou e-mail.").max(200),
  password: z.string().min(4, "A senha deve ter pelo menos 4 caracteres.").max(128),
  role: z.enum(["viewer", "agent", "manager", "admin"]).default("agent"),
});

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  const { user: actor, org: activeOrg } = authz;

  if (!isServiceRoleConfigured()) {
    return fail("service_unavailable", "Serviço de administração de usuários indisponível.", 503, {
      requestId,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("validation_error", "Corpo JSON inválido.", 400, { requestId });
  }

  const parsed = createDirectUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message ?? "Dados inválidos.";
    return fail("validation_error", firstMsg, 400, {
      requestId,
      details: parsed.error.flatten(),
    });
  }

  const { full_name, email: rawLogin, password: rawPassword, role } = parsed.data;
  const { email, username } = resolveDirectUserLogin(rawLogin, full_name);
  const password = normalizeAuthPassword(rawPassword);
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  // Verifica se já existe usuário no GoTrue ou cria novo já confirmado
  let targetUserId: string | null = null;
  let createdNew = false;

  const { data: createdRes, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name, username },
  });

  if (createErr) {
    const msgLower = (createErr.message ?? "").toLowerCase();
    if (msgLower.includes("already") || msgLower.includes("exists") || msgLower.includes("registered")) {
      const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existing = listed?.users?.find((u) => (u.email ?? "").toLowerCase() === email);
      if (!existing) {
        return fail("conflict", "Este usuário/e-mail já está cadastrado no sistema.", 409, { requestId });
      }
      targetUserId = existing.id;
      await admin.auth.admin.updateUserById(existing.id, {
        password,
        email_confirm: true,
        user_metadata: { ...(existing.user_metadata ?? {}), full_name, username },
      });
    } else {
      return fail("internal_error", createErr.message || "Falha ao criar usuário.", 500, {
        requestId,
      });
    }
  } else {
    targetUserId = createdRes?.user?.id ?? null;
    createdNew = true;
  }

  if (!targetUserId) {
    return fail("internal_error", "Usuário criado sem identificador válido.", 500, { requestId });
  }

  const { data: existingMembership } = await admin
    .from("user_organizations")
    .select("user_id, revoked_at")
    .eq("organization_id", activeOrg.orgId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (existingMembership && !existingMembership.revoked_at) {
    return fail("conflict", "Este usuário já faz parte da sua equipe.", 409, { requestId });
  }

  if (existingMembership && existingMembership.revoked_at) {
    const { error: updErr } = await admin
      .from("user_organizations")
      .update({
        role,
        revoked_at: null,
        accepted_at: nowIso,
        interface_settings: INTERFACE_COMPLETA,
      })
      .eq("organization_id", activeOrg.orgId)
      .eq("user_id", targetUserId);
    if (updErr) {
      return fail("internal_error", updErr.message, 500, { requestId });
    }
  } else {
    const { error: insErr } = await admin.from("user_organizations").insert({
      organization_id: activeOrg.orgId,
      user_id: targetUserId,
      role,
      invited_at: nowIso,
      accepted_at: nowIso,
      revoked_at: null,
      interface_settings: INTERFACE_COMPLETA,
    });
    if (insErr) {
      return fail("internal_error", insErr.message, 500, { requestId });
    }
  }

  await audit({
    action: "member.invited",
    actorUserId: actor.id,
    organizationId: activeOrg.orgId,
    resourceType: "user",
    resourceId: targetUserId,
    requestId,
    metadata: { email, role, createdNew, mode: "direct_create" },
  }).catch(() => undefined);

  return ok(
    {
      user_id: targetUserId,
      email,
      username,
      full_name,
      role,
    },
    { status: 201, requestId },
  );
}
