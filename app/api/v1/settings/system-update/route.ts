import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { loadAuthUser, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  lerConfigSystemUpdate,
  lerVersaoLocal,
  sanitizarConfigSystemUpdate,
  systemUpdateSettingsSchema,
  verificarAtualizacaoRemota,
} from "@/lib/system/local-version";

export const dynamic = "force-dynamic";

async function lerSettingsOrg(orgId: string) {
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

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const user = await loadAuthUser();
  if (!user) return fail("unauthenticated", "Faça login para continuar.", 401, { requestId });

  const activeOrg = await resolveActiveOrg(user);
  const canManage = Boolean(
    (user.is_platform_admin && !user.support) ||
      (activeOrg && ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin),
  );

  const force = req.nextUrl.searchParams.get("force") === "1";
  const local = lerVersaoLocal(force);

  let config = lerConfigSystemUpdate(null);
  if (activeOrg) {
    const lido = await lerSettingsOrg(activeOrg.orgId);
    if (!("error" in lido)) {
      config = lerConfigSystemUpdate(lido.settings);
    }
  }

  const remote = await verificarAtualizacaoRemota({
    repoSlug: config.repo_slug,
    branch: config.branch,
    localFullSha: local.full_sha,
    githubToken: config.github_token,
    force,
  });

  return ok(
    {
      current_version: local.version,
      current_sha: local.sha,
      current_commit_date: local.commit_date,
      current_commit_message: local.commit_message,
      latest_sha: remote.latest_sha,
      latest_commit_date: remote.latest_commit_date,
      latest_commit_message: remote.latest_commit_message,
      remote_checked: remote.checked,
      remote_error: remote.error ?? null,
      update_available: remote.update_available,
      can_manage: canManage,
      config: canManage ? sanitizarConfigSystemUpdate(config) : undefined,
    },
    { requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "system_update" });
  if (!authz.ok) return authz.response;

  const parsed = systemUpdateSettingsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Configuração de atualização inválida.", 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }

  const lido = await lerSettingsOrg(authz.org.orgId);
  if ("error" in lido) {
    return fail("internal_error", lido.error?.message ?? "Erro ao ler configurações.", 500, {
      requestId,
    });
  }

  const existingConfig = lerConfigSystemUpdate(lido.settings);
  const incomingToken = parsed.data.github_token?.trim();
  const nextConfig = {
    ...parsed.data,
    github_token: incomingToken ? incomingToken : existingConfig.github_token,
    last_checked_at: new Date().toISOString(),
  };

  const { error } = await createAdminClient()
    .from("organizations")
    .update({
      settings: {
        ...lido.settings,
        system_update: nextConfig,
      },
    })
    .eq("id", authz.org.orgId);

  if (error) return fail("internal_error", error.message, 500, { requestId });

  void audit({
    action: "settings.system_update_updated",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: {
      auto_update_enabled: nextConfig.auto_update_enabled,
      frequencia: nextConfig.frequencia,
      repo_slug: nextConfig.repo_slug,
      branch: nextConfig.branch,
    },
  });

  return ok(sanitizarConfigSystemUpdate(nextConfig), { requestId });
}

export async function POST(): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "system_update" });
  if (!authz.ok) return authz.response;

  const lido = await lerSettingsOrg(authz.org.orgId);
  if ("error" in lido) {
    return fail("internal_error", lido.error?.message ?? "Erro ao ler configurações.", 500, {
      requestId,
    });
  }

  const config = lerConfigSystemUpdate(lido.settings);
  const local = lerVersaoLocal(true);
  const remote = await verificarAtualizacaoRemota({
    repoSlug: config.repo_slug,
    branch: config.branch,
    localFullSha: local.full_sha,
    githubToken: config.github_token,
    force: true,
  });

  if (!remote.update_available) {
    return fail(
      "conflict",
      "O sistema já está na versão mais recente disponível.",
      409,
      { requestId },
    );
  }

  const nowIso = new Date().toISOString();
  const webhookUrl = config.webhook_url.trim() || process.env.LOCAL_UPDATE_WEBHOOK_URL?.trim() || "";
  let webhookTriggered = false;
  let message =
    "Solicitação de atualização registrada! O agendador do seu servidor aplicará a atualização na próxima verificação.";

  if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: "crm-ui",
          repo: config.repo_slug,
          branch: config.branch,
          from_sha: local.sha,
          to_sha: remote.latest_sha,
          requested_at: nowIso,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (hookRes.ok) {
        webhookTriggered = true;
        message =
          "Atualização disparada no seu servidor! Aguarde alguns instantes e recarregue a página.";
      }
    } catch {
      message =
        "Pedido registrado, mas o webhook local não respondeu agora. O script automático do servidor assumirá na próxima checagem.";
    }
  }

  const updatedConfig = {
    ...config,
    last_triggered_at: nowIso,
    pending_update_requested_at: nowIso,
  };

  await createAdminClient()
    .from("organizations")
    .update({
      settings: {
        ...lido.settings,
        system_update: updatedConfig,
      },
    })
    .eq("id", authz.org.orgId);

  void audit({
    action: "settings.system_update_triggered",
    actorUserId: authz.user.id,
    organizationId: authz.org.orgId,
    resourceType: "organization",
    resourceId: authz.org.orgId,
    requestId,
    metadata: {
      from_sha: local.sha,
      to_sha: remote.latest_sha,
      webhook_triggered: webhookTriggered,
    },
  });

  return ok(
    {
      triggered: true,
      webhook_triggered: webhookTriggered,
      message,
      from_sha: local.sha,
      to_sha: remote.latest_sha,
      config: sanitizarConfigSystemUpdate(updatedConfig),
    },
    { requestId },
  );
}
