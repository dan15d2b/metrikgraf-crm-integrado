import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  lerConfigSystemUpdate,
  lerVersaoLocal,
  sanitizarConfigSystemUpdate,
  verificarAtualizacaoRemota,
} from "@/lib/system/local-version";
import { SystemUpdateClient } from "./_components/SystemUpdateClient";

export const metadata = { title: "Atualização do sistema" };
export const dynamic = "force-dynamic";

export default async function AtualizacaoSistemaPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isAdmin =
    (user.is_platform_admin && !user.support) ||
    ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin;
  if (!isAdmin) redirect("/403");

  const { data: orgRow } = await createAdminClient()
    .from("organizations")
    .select("settings")
    .eq("id", activeOrg.orgId)
    .maybeSingle();

  const settings = ((orgRow as { settings?: Record<string, unknown> } | null)?.settings ??
    {}) as Record<string, unknown>;
  const config = lerConfigSystemUpdate(settings);
  const local = lerVersaoLocal();
  const remote = await verificarAtualizacaoRemota({
    repoSlug: config.repo_slug,
    branch: config.branch,
    localFullSha: local.full_sha,
    githubToken: config.github_token,
  });

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Atualização do sistema</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Acompanhe a versão instalada, atualize quando houver novidades e configure a atualização
          automática do servidor.
        </p>
      </header>

      <SystemUpdateClient
        initial={{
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
          config: sanitizarConfigSystemUpdate(config),
        }}
      />
    </div>
  );
}
