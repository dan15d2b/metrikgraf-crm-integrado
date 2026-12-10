import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wrench } from "lucide-react";
import { OnboardingGraficaView } from "@/components/metrikgraf/onboarding/OnboardingGraficaView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Boas-Vindas Gráfica" };

export default async function BoasVindasGraficaPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.manager) {
    redirect("/403");
  }
  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-5">
      <div className="flex items-center justify-end">
        <Link
          href="/app/cadastros-tecnicos"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-muted"
        >
          <Wrench className="h-3.5 w-3.5" />
          {t("Cadastros Técnicos")}
        </Link>
      </div>

      <OnboardingGraficaView />
    </div>
  );
}
