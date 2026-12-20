import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { existeConexaoDeLeitura } from "@/lib/plataformas-de-anuncio/credenciais-de-leitura";
import { lerConfigPublicaGoogleAds } from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdsSettingsTabs } from "./_tabs";

export const metadata = { title: "Meta & Google Ads" };
export const dynamic = "force-dynamic";

export default async function MetaAndGoogleAdsSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  const admin = createAdminClient();
  const [conexaoMeta, googleConfig] = await Promise.all([
    existeConexaoDeLeitura(admin, activeOrg.orgId, "meta_ads"),
    lerConfigPublicaGoogleAds(admin, activeOrg.orgId),
  ]);

  const idioma = user.idioma;
  const t = (texto: string) => traduzir(texto, idioma);

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Meta & Google Ads")}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {t(
            "Conecte e controle suas contas do Google Ads (campanhas, orçamentos, anúncios RSA, palavras-chave e negativas) e do Meta Ads em um único painel.",
          )}
        </p>
      </header>

      <AdsSettingsTabs
        googleConfig={googleConfig}
        metaConectada={conexaoMeta.conectada}
        metaContaPadrao={conexaoMeta.contaPadrao}
        idioma={idioma}
      />
    </div>
  );
}
