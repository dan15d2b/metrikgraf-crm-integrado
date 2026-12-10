import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Sliders } from "lucide-react";
import { RelatoriosGraficaView } from "@/components/metrikgraf/relatorios/RelatoriosGraficaView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Relatórios da Gráfica" };

export default async function RelatoriosGraficaPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "manager")) {
    redirect("/403");
  }

  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{t("Relatórios da Gráfica")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("Rentabilidade por centro de custo RKW, conversão de orçamentos e giro de substratos.")}
          </p>
        </div>
        <Link
          href="/app/rkw"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
        >
          <Sliders className="h-3.5 w-3.5" />
          {t("Abrir Custos RKW")}
        </Link>
      </header>

      <RelatoriosGraficaView />
    </div>
  );
}
