"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Clock,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { MetricsClient } from "@/app/app/metrics/_components/MetricsClient";
import { MetaAdsClient } from "@/app/app/ads/meta/_components/MetaAdsClient";
import { Relatorios } from "@/app/app/activities/_components/Relatorios";
import { GoogleAdsManagerPanel } from "@/components/ads/GoogleAdsManagerPanel";
import type { Idioma } from "@/lib/i18n/idiomas";
import type { GoogleAdsPublicConfig } from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { subscribeWorkspaceTabCommands } from "@/lib/ui/workspace-tabs";
import { VisaoGeralGrafica } from "./VisaoGeralGrafica";

type DashboardTab = "visao_geral" | "desempenho" | "anuncios" | "atividades";

interface DashboardUnificadaClientProps {
  initialTab: DashboardTab;
  currentUserId: string;
  canManageAdsConfig: boolean;
  idioma: Idioma;
  metaConectada: boolean;
  metaContaPadrao: string | null;
  googleConfig: GoogleAdsPublicConfig;
}

export function DashboardUnificadaClient({
  initialTab,
  currentUserId,
  canManageAdsConfig,
  idioma,
  metaConectada,
  metaContaPadrao,
  googleConfig,
}: DashboardUnificadaClientProps) {
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [adsSubTab, setAdsSubTab] = useState<"google" | "meta">(
    googleConfig.connected ? "google" : metaConectada ? "meta" : "google",
  );

  // Ao clicar em "Dashboard" na barra lateral estando em outra sub-aba, volta para Visão Geral
  useEffect(() => {
    return subscribeWorkspaceTabCommands((cmd) => {
      if (cmd.type === "navigate-root") {
        setTab("visao_geral");
      }
    });
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as DashboardTab)}
        className="flex min-h-0 flex-1 flex-col gap-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">Dashboard</h1>
              <p className="text-xs text-muted-foreground">
                Centro de comando unificado — Gráfica, Financeiro, Desempenho, Anúncios e Operação
              </p>
            </div>
          </div>

          <TabsList className="h-auto flex-wrap gap-1 bg-surface-elevated p-1">
            <TabsTrigger value="visao_geral" className="gap-1.5 text-xs font-semibold">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Visão Geral
            </TabsTrigger>
            <TabsTrigger value="desempenho" className="gap-1.5 text-xs font-semibold">
              <BarChart3 className="h-3.5 w-3.5" />
              Desempenho &amp; Metas
            </TabsTrigger>
            <TabsTrigger value="anuncios" className="gap-1.5 text-xs font-semibold">
              <Megaphone className="h-3.5 w-3.5" />
              Anúncios (Meta &amp; Google)
            </TabsTrigger>
            <TabsTrigger value="atividades" className="gap-1.5 text-xs font-semibold">
              <Activity className="h-3.5 w-3.5" />
              Atividades &amp; Histórico
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ABA 1: VISÃO GERAL */}
        <TabsContent value="visao_geral" className="mt-0 flex-1">
          <VisaoGeralGrafica onSwitchTab={(next) => setTab(next)} />
        </TabsContent>

        {/* ABA 2: DESEMPENHO & METAS */}
        <TabsContent value="desempenho" className="mt-0 flex-1">
          <MetricsClient canCompare currentUserId={currentUserId} />
        </TabsContent>

        {/* ABA 3: ANÚNCIOS (META & GOOGLE ADS UNIFICADO) */}
        <TabsContent value="anuncios" className="mt-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface p-1">
              <button
                type="button"
                onClick={() => setAdsSubTab("google")}
                className={
                  adsSubTab === "google"
                    ? "rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                }
              >
                Google Ads
              </button>
              <button
                type="button"
                onClick={() => setAdsSubTab("meta")}
                className={
                  adsSubTab === "meta"
                    ? "rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                }
              >
                Meta Ads
              </button>
            </div>

            {canManageAdsConfig && (
              <Link
                href="/app/settings/meta-ads"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Configurar contas e chaves de API →
              </Link>
            )}
          </div>

          {adsSubTab === "google" ? (
            <GoogleAdsManagerPanel initialConfig={googleConfig} />
          ) : metaConectada ? (
            <MetaAdsClient contaPadrao={metaContaPadrao} idioma={idioma} />
          ) : (
            <Card className="p-6 text-sm">
              <p className="font-semibold text-foreground">
                Nenhuma conta do Meta Ads conectada ainda.
              </p>
              <p className="mt-1 text-muted-foreground">
                {canManageAdsConfig
                  ? "Conecte seu token do Meta Ads em Configurações › Meta & Google Ads para acompanhar campanhas e custo por lead aqui."
                  : "Peça a um administrador para conectar a conta do Meta Ads em Configurações."}
              </p>
              {canManageAdsConfig && (
                <Link
                  href="/app/settings/meta-ads"
                  className="mt-4 inline-block rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-surface-elevated"
                >
                  Conectar Meta Ads
                </Link>
              )}
            </Card>
          )}
        </TabsContent>

        {/* ABA 4: ATIVIDADES & HISTÓRICO */}
        <TabsContent value="atividades" className="mt-0 flex-1 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link href="/app/relatorios-grafica">
              <Card className="flex items-center gap-3 p-4 transition-colors hover:border-primary">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-bg text-info-fg">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Relatórios RKW &amp; Margem</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Custos por máquina, margem por produto e giro
                  </p>
                </div>
              </Card>
            </Link>

            <Link href="/app/ai/evolution">
              <Card className="flex items-center gap-3 p-4 transition-colors hover:border-primary">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-success-bg text-success-fg">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Evolução da IA</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Acertos, correções e qualidade dos agentes
                  </p>
                </div>
              </Card>
            </Link>

            <Link href="/app/audit">
              <Card className="flex items-center gap-3 p-4 transition-colors hover:border-primary">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-foreground">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Audit Log</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Histórico imutável de quem fez o quê e quando
                  </p>
                </div>
              </Card>
            </Link>
          </div>

          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              Atividades da Equipe e Etiquetas
            </div>
            <Relatorios abaInicial="atividades" />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
