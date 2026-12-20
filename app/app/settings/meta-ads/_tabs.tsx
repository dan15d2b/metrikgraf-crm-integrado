"use client";

import { useState } from "react";
import type { Idioma } from "@/lib/i18n/idiomas";
import type { GoogleAdsPublicConfig } from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { GoogleAdsManagerPanel } from "@/components/ads/GoogleAdsManagerPanel";
import { FormularioDeMetaAds } from "./_form";

export function AdsSettingsTabs({
  googleConfig,
  metaConectada,
  metaContaPadrao,
  idioma,
}: {
  googleConfig: GoogleAdsPublicConfig;
  metaConectada: boolean;
  metaContaPadrao: string | null;
  idioma: Idioma;
}) {
  const [aba, setAba] = useState<"google" | "meta">("google");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setAba("google")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            aba === "google"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          Google Ads (Gestão Completa via API)
        </button>
        <button
          type="button"
          onClick={() => setAba("meta")}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            aba === "meta"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-card text-muted-foreground hover:text-foreground"
          }`}
        >
          Meta Ads (Facebook / Instagram)
        </button>
      </div>

      {aba === "google" ? (
        <GoogleAdsManagerPanel initialConfig={googleConfig} />
      ) : (
        <div className="space-y-4">
          <div className="rounded-md border border-sky-500/40 bg-sky-500/10 p-4 text-sm">
            O token precisa da permissão <code>ads_read</code>. Gere-o no Meta for Developers, na
            sua conta de aplicativo, e cole abaixo — ele fica guardado criptografado e nunca é
            mostrado de volta.
          </div>

          <FormularioDeMetaAds
            conectada={metaConectada}
            contaPadrao={metaContaPadrao}
            idioma={idioma}
          />

          {metaConectada && (
            <p className="text-sm text-muted-foreground">
              Para trocar apenas a conta padrão, deixe o campo do token em branco — o token guardado
              é mantido.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
