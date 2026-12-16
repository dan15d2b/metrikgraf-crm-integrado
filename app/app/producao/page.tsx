import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { ProducaoOsClient } from "./_client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Produção",
  description: "Controle da fila de impressão, prazos de entrega e ordens de serviço ativas.",
};

export default async function ProducaoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "agent")) {
    redirect("/403");
  }

  const sp = await searchParams;
  const rawOsId = sp.os ?? sp.osId ?? sp.id;
  const initialOsId = typeof rawOsId === "string" && rawOsId.trim() ? rawOsId.trim() : undefined;
  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Produção")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Controle da fila de impressão, prazos de entrega e ordens de serviço ativas.")}
        </p>
      </header>

      <ProducaoOsClient
        role={activeOrg.role}
        isPlatformAdmin={isBypassPlatform}
        usuarioNome={user.full_name || user.email || "Operador"}
        initialOsId={initialOsId}
      />
    </div>
  );
}
