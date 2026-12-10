import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComprasWorkspaceView } from "@/components/metrikgraf/compras/ComprasWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compras & Fornecedores" };

export default async function ComprasPage() {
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
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Compras & Fornecedores")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Pedidos de compra de papel, chapas, insumos e recebimento automático.")}
        </p>
      </header>

      <ComprasWorkspaceView />
    </div>
  );
}
