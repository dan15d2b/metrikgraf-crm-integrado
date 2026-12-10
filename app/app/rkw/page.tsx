import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wrench } from "lucide-react";
import { RkwWorkspaceView } from "@/components/metrikgraf/rkw/RkwWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Custos RKW" };

export default async function RkwPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }
  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{t("Custos RKW")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("Centros de custo, rateio de despesas mensais, custo-hora e margem financeira.")}
          </p>
        </div>
        <Link
          href="/app/cadastros-tecnicos"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
        >
          <Wrench className="h-3.5 w-3.5" />
          {t("Cadastros Técnicos")}
        </Link>
      </header>

      <RkwWorkspaceView />
    </div>
  );
}
