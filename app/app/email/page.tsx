import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GmailWorkspaceView } from "@/components/metrikgraf/email/GmailWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Gmail",
  description: "Caixa de entrada do Gmail integrada ao CRM com tags de organização e resposta rápida.",
};

export default async function EmailPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "agent")) {
    redirect("/403");
  }

  const canManageConfig = isBypassPlatform || roleAtLeast(activeOrg.role, "manager");

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Gmail</h1>
        <p className="text-sm text-muted-foreground">
          E-mails integrados com tags da gráfica, notas internas e abertura direta de orçamento.
        </p>
      </header>
      <GmailWorkspaceView canManageConfig={canManageConfig} />
    </div>
  );
}
