import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { existeConexaoDeLeitura } from "@/lib/plataformas-de-anuncio/credenciais-de-leitura";
import { lerConfigPublicaGoogleAds } from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { DashboardUnificadaClient } from "./_components/DashboardUnificadaClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard" };

const ABAS_VALIDAS = new Set(["visao_geral", "desempenho", "anuncios", "atividades"]);

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app/inbox");

  const isPlatformAdmin = user.is_platform_admin && !user.support;
  // Restrita a Dono / Admin / Gerente; atendentes abrem direto no Inbox.
  if (!isPlatformAdmin && !roleAtLeast(activeOrg.role, "manager")) {
    redirect("/app/inbox");
  }

  const canManageAdsConfig = isPlatformAdmin || roleAtLeast(activeOrg.role, "admin");

  const admin = createAdminClient();
  const [conexaoMeta, googleConfig] = await Promise.all([
    existeConexaoDeLeitura(admin, activeOrg.orgId, "meta_ads").catch(() => ({
      conectada: false as const,
      contaPadrao: null,
    })),
    lerConfigPublicaGoogleAds(admin, activeOrg.orgId),
  ]);

  const { aba } = await searchParams;
  const initialTab = (aba && ABAS_VALIDAS.has(aba) ? aba : "visao_geral") as
    | "visao_geral"
    | "desempenho"
    | "anuncios"
    | "atividades";

  return (
    <DashboardUnificadaClient
      initialTab={initialTab}
      currentUserId={user.id}
      canManageAdsConfig={canManageAdsConfig}
      idioma={user.idioma}
      metaConectada={conexaoMeta.conectada}
      metaContaPadrao={conexaoMeta.contaPadrao}
      googleConfig={googleConfig}
    />
  );
}
