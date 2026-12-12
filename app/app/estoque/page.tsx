import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EstoqueWorkspaceView } from "@/components/metrikgraf/estoque/EstoqueWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Substratos & Estoque" };

export default async function EstoquePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "agent")) {
    redirect("/403");
  }
  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Substratos & Estoque")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Substratos, ficha técnica de papéis/chapas, insumos e controle de estoque.")}
        </p>
      </header>

      <EstoqueWorkspaceView />
    </div>
  );
}
