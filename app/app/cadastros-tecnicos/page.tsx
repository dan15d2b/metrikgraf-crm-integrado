import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Sliders, Sparkles } from "lucide-react";
import { CadastrosWorkspaceView } from "@/components/metrikgraf/cadastros/CadastrosWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cadastros Técnicos" };

export default async function CadastrosTecnicosPage() {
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
          <h1 className="text-2xl font-semibold tracking-tight">{t("Cadastros Técnicos")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("Parque de máquinas, substratos, acabamentos e produtos técnicos.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/rkw"
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
          >
            <Sliders className="h-3.5 w-3.5" />
            {t("Custos RKW")}
          </Link>
          <Link
            href="/app/boas-vindas-grafica"
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t("Boas-Vindas Gráfica")}
          </Link>
        </div>
      </header>

      <CadastrosWorkspaceView />
    </div>
  );
}
