"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Unlink,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import type {
  GoogleAdsAccountSummary,
  GoogleAdsAdGroupItem,
  GoogleAdsCampaignItem,
  GoogleAdsKeywordItem,
  GoogleAdsPublicConfig,
  GoogleAdsRsaItem,
  GoogleAdsSearchTermItem,
} from "@/lib/plataformas-de-anuncio/google/gestao-api";

type SubTab = "campanhas" | "anuncios" | "palavras" | "termos" | "conexao";

function fmtBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function GoogleAdsManagerPanel({
  initialConfig,
}: {
  initialConfig: GoogleAdsPublicConfig;
}) {
  const [config, setConfig] = useState<GoogleAdsPublicConfig>(initialConfig);
  const [subTab, setSubTab] = useState<SubTab>(
    initialConfig.connected ? "campanhas" : "conexao",
  );

  // Credenciais form
  const [devToken, setDevToken] = useState("");
  const [clientId, setClientId] = useState(initialConfig.client_id);
  const [clientSecret, setClientSecret] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [loginCustomerId, setLoginCustomerId] = useState(initialConfig.login_customer_id);
  const [defaultCustomerId, setDefaultCustomerId] = useState(initialConfig.customer_id);
  const [savingCreds, setSavingCreds] = useState(false);

  // Live Google Ads state
  const [accounts, setAccounts] = useState<GoogleAdsAccountSummary[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialConfig.customer_id);
  const [days, setDays] = useState<number>(30);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");

  const [campaigns, setCampaigns] = useState<GoogleAdsCampaignItem[]>([]);
  const [adGroups, setAdGroups] = useState<GoogleAdsAdGroupItem[]>([]);
  const [totals, setTotals] = useState({ impressions: 0, clicks: 0, costBrl: 0, conversions: 0 });
  const [ads, setAds] = useState<GoogleAdsRsaItem[]>([]);
  const [keywords, setKeywords] = useState<GoogleAdsKeywordItem[]>([]);
  const [searchTerms, setSearchTerms] = useState<GoogleAdsSearchTermItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [mutatingKey, setMutatingKey] = useState<string | null>(null);

  // Inline budget editing
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [budgetDraft, setBudgetDraft] = useState("");

  // Create campaign form
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [newCampName, setNewCampName] = useState("");
  const [newCampBudget, setNewCampBudget] = useState("30");
  const [newCampGroup, setNewCampGroup] = useState("Grupo Principal");

  // Create RSA ad form
  const [showNewAd, setShowNewAd] = useState(false);
  const [newAdGroupId, setNewAdGroupId] = useState("");
  const [newAdUrl, setNewAdUrl] = useState("");
  const [newAdPath1, setNewAdPath1] = useState("");
  const [newAdPath2, setNewAdPath2] = useState("");
  const [newAdHeadlines, setNewAdHeadlines] = useState(
    "Gráfica Rápida em Sua Cidade\nImpressão Digital de Alta Qualidade\nOrçamento Rápido no WhatsApp",
  );
  const [newAdDescriptions, setNewAdDescriptions] = useState(
    "Cartões, banners, adesivos e etiquetas com entrega rápida e acabamento profissional.\nSolicite seu orçamento agora pelo WhatsApp e receba atendimento direto.",
  );

  // Add keyword / negative forms
  const [newKwGroupId, setNewKwGroupId] = useState("");
  const [newKwText, setNewKwText] = useState("");
  const [newKwMatch, setNewKwMatch] = useState<"PHRASE" | "EXACT" | "BROAD">("PHRASE");

  const [newNegCampId, setNewNegCampId] = useState("");
  const [newNegText, setNewNegText] = useState("");
  const [newNegMatch, setNewNegMatch] = useState<"EXACT" | "PHRASE" | "BROAD">("EXACT");

  const loadAccounts = useCallback(async () => {
    try {
      const res = await apiClient.get<{ accounts: GoogleAdsAccountSummary[] }>(
        "/api/v1/ads/google/manage?action=accounts",
      );
      const list = res?.accounts ?? [];
      setAccounts(list);
      if (!selectedCustomerId && list.length > 0) {
        const firstClient = list.find((a) => !a.manager) ?? list[0];
        if (firstClient) setSelectedCustomerId(firstClient.id);
      }
    } catch {
      // Silencioso no boot inicial; erro aparece ao recarregar
    }
  }, [selectedCustomerId]);

  const loadTabData = useCallback(
    async (tab: SubTab, cid: string, d: number, campId: string) => {
      if (!config.connected || !cid || tab === "conexao") return;
      setLoadingData(true);
      try {
        const qBase = `customerId=${encodeURIComponent(cid)}&days=${d}${campId ? `&campaignId=${encodeURIComponent(campId)}` : ""}`;
        if (tab === "campanhas") {
          const res = await apiClient.get<{
            campaigns: GoogleAdsCampaignItem[];
            adGroups: GoogleAdsAdGroupItem[];
            totals: { impressions: number; clicks: number; costBrl: number; conversions: number };
          }>(`/api/v1/ads/google/manage?action=campaigns&${qBase}`);
          setCampaigns(res?.campaigns ?? []);
          setAdGroups(res?.adGroups ?? []);
          if (res?.totals) setTotals(res.totals);
          if (!newAdGroupId && res?.adGroups?.[0]) setNewAdGroupId(res.adGroups[0].id);
          if (!newKwGroupId && res?.adGroups?.[0]) setNewKwGroupId(res.adGroups[0].id);
          if (!newNegCampId && res?.campaigns?.[0]) setNewNegCampId(res.campaigns[0].id);
        } else if (tab === "anuncios") {
          const res = await apiClient.get<{ ads: GoogleAdsRsaItem[] }>(
            `/api/v1/ads/google/manage?action=ads&${qBase}`,
          );
          setAds(res?.ads ?? []);
        } else if (tab === "palavras") {
          const res = await apiClient.get<{ keywords: GoogleAdsKeywordItem[] }>(
            `/api/v1/ads/google/manage?action=keywords&${qBase}`,
          );
          setKeywords(res?.keywords ?? []);
        } else if (tab === "termos") {
          const res = await apiClient.get<{ searchTerms: GoogleAdsSearchTermItem[] }>(
            `/api/v1/ads/google/manage?action=search_terms&${qBase}`,
          );
          setSearchTerms(res?.searchTerms ?? []);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao consultar Google Ads.");
      } finally {
        setLoadingData(false);
      }
    },
    [config.connected, newAdGroupId, newKwGroupId, newNegCampId],
  );

  useEffect(() => {
    if (!config.connected) return;
    void loadAccounts();
  }, [config.connected, loadAccounts]);

  useEffect(() => {
    if (!config.connected || !selectedCustomerId || subTab === "conexao") return;
    void loadTabData(subTab, selectedCustomerId, days, selectedCampaignId);
  }, [config.connected, selectedCustomerId, days, selectedCampaignId, subTab, loadTabData]);

  async function salvarCredenciais(e: React.FormEvent) {
    e.preventDefault();
    setSavingCreds(true);
    try {
      const res = await apiClient.put<{
        config: GoogleAdsPublicConfig;
        test_ok: boolean;
        test_error: string | null;
        accounts_count: number;
      }>("/api/v1/ads/google/config", {
        developer_token: devToken,
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        login_customer_id: loginCustomerId,
        customer_id: defaultCustomerId,
      });

      if (res?.config) {
        setConfig(res.config);
        setDevToken("");
        setClientSecret("");
        setRefreshToken("");
        if (res.config.customer_id) setSelectedCustomerId(res.config.customer_id);
      }
      if (res?.test_ok) {
        toast.success(
          `Google Ads conectado com sucesso! ${res.accounts_count} conta(s) encontrada(s).`,
        );
        setSubTab("campanhas");
        void loadAccounts();
      } else if (res?.test_error) {
        toast.warning(`Credenciais salvas, mas o teste retornou: ${res.test_error}`);
      } else {
        toast.success("Credenciais salvas.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar credenciais.");
    } finally {
      setSavingCreds(false);
    }
  }

  async function desconectar() {
    if (!confirm("Remover as credenciais do Google Ads desta organização?")) return;
    try {
      await apiClient.delete("/api/v1/ads/google/config");
      setConfig({
        connected: false,
        has_developer_token: false,
        has_client_secret: false,
        has_refresh_token: false,
        client_id: "",
        login_customer_id: "",
        customer_id: "",
        updated_at: null,
      });
      setAccounts([]);
      setCampaigns([]);
      setSubTab("conexao");
      toast.success("Google Ads desconectado.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desconectar.");
    }
  }

  async function executarMutacao(
    key: string,
    payload: Record<string, unknown>,
    successMsg: string,
    confirmText?: string,
  ) {
    if (confirmText && !confirm(confirmText)) return;
    setMutatingKey(key);
    try {
      // 1) Valida no Google Ads (validateOnly=true) antes de aplicar de verdade
      await apiClient.post("/api/v1/ads/google/manage", {
        ...payload,
        customerId: selectedCustomerId,
        validateOnly: true,
      });
      // 2) Executa de fato
      await apiClient.post("/api/v1/ads/google/manage", {
        ...payload,
        customerId: selectedCustomerId,
        validateOnly: false,
      });
      toast.success(successMsg);
      void loadTabData(subTab, selectedCustomerId, days, selectedCampaignId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "O Google Ads recusou esta alteração.");
    } finally {
      setMutatingKey(null);
    }
  }

  async function handleCriarCampanha(e: React.FormEvent) {
    e.preventDefault();
    const budget = Number(newCampBudget.replace(",", "."));
    if (!newCampName.trim() || !Number.isFinite(budget) || budget < 1) {
      toast.error("Informe o nome e um orçamento diário válido (mínimo R$ 1,00).");
      return;
    }
    await executarMutacao(
      "create-campaign",
      {
        action: "campaign_create",
        name: newCampName.trim(),
        dailyBudgetBrl: budget,
        adGroupName: newCampGroup.trim() || "Grupo Principal",
        status: "PAUSED",
      },
      "Campanha criada (como PAUSADA para sua revisão)!",
      `Criar a campanha "${newCampName.trim()}" com orçamento de ${fmtBRL(budget)}/dia (inicia PAUSADA)?`,
    );
    setShowNewCampaign(false);
    setNewCampName("");
  }

  async function handleCriarAnuncio(e: React.FormEvent) {
    e.preventDefault();
    const headlines = newAdHeadlines
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const descriptions = newAdDescriptions
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!newAdGroupId) {
      toast.error("Selecione o grupo de anúncios.");
      return;
    }
    if (headlines.length < 3 || descriptions.length < 2) {
      toast.error("Informe pelo menos 3 títulos (até 30 chars) e 2 descrições (até 90 chars).");
      return;
    }
    await executarMutacao(
      "create-ad",
      {
        action: "ad_create",
        adGroupId: newAdGroupId,
        headlines,
        descriptions,
        finalUrl: newAdUrl.trim(),
        path1: newAdPath1.trim() || undefined,
        path2: newAdPath2.trim() || undefined,
        status: "PAUSED",
      },
      "Anúncio responsivo criado (inicia PAUSADO)!",
      "Criar este novo anúncio responsivo (RSA) como PAUSADO?",
    );
    setShowNewAd(false);
  }

  async function handleAdicionarKeyword(e: React.FormEvent) {
    e.preventDefault();
    if (!newKwGroupId || !newKwText.trim()) {
      toast.error("Escolha o grupo e digite a palavra-chave.");
      return;
    }
    await executarMutacao(
      "add-kw",
      {
        action: "keyword_add",
        adGroupId: newKwGroupId,
        text: newKwText.trim(),
        matchType: newKwMatch,
      },
      `Palavra-chave "${newKwText.trim()}" adicionada!`,
    );
    setNewKwText("");
  }

  async function handleAdicionarNegativa(e: React.FormEvent) {
    e.preventDefault();
    if (!newNegCampId || !newNegText.trim()) {
      toast.error("Escolha a campanha e digite a palavra negativa.");
      return;
    }
    await executarMutacao(
      "add-neg",
      {
        action: "negative_add",
        campaignId: newNegCampId,
        text: newNegText.trim(),
        matchType: newNegMatch,
      },
      `Negativa "${newNegText.trim()}" aplicada na campanha!`,
    );
    setNewNegText("");
  }

  const ctrGeral =
    totals.impressions > 0 ? ((totals.clicks / totals.impressions) * 100).toFixed(2) : "0.00";
  const cpcMedio = totals.clicks > 0 ? totals.costBrl / totals.clicks : 0;

  return (
    <div className="space-y-5">
      {/* Barra de Navegação + Seletor de Conta / Período */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "campanhas", label: "Campanhas" },
              { id: "anuncios", label: "Anúncios (RSA)" },
              { id: "palavras", label: "Palavras-chave" },
              { id: "termos", label: "Termos de Pesquisa" },
              { id: "conexao", label: "Conexão API" },
            ] as Array<{ id: SubTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                subTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {config.connected && subTab !== "conexao" && (
          <div className="flex flex-wrap items-center gap-2">
            {accounts.length > 0 ? (
              <select
                aria-label="Conta Google Ads"
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setSelectedCampaignId("");
                }}
                className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-medium outline-hidden"
              >
                {accounts
                  .filter((a) => !a.manager)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.id})
                    </option>
                  ))}
              </select>
            ) : (
              <Input
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value.replace(/\D/g, ""))}
                placeholder="Customer ID (só números)"
                className="h-8 w-44 text-xs"
              />
            )}

            {campaigns.length > 0 && subTab !== "campanhas" && (
              <select
                aria-label="Filtrar por campanha"
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs outline-hidden"
              >
                <option value="">Todas as campanhas</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Período"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs outline-hidden"
            >
              <option value={7}>Últimos 7 dias</option>
              <option value={14}>Últimos 14 dias</option>
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingData}
              onClick={() =>
                void loadTabData(subTab, selectedCustomerId, days, selectedCampaignId)
              }
              className="h-8 gap-1.5 text-xs"
            >
              {loadingData ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Atualizar
            </Button>
          </div>
        )}
      </div>

      {/* ABA CONEXÃO API */}
      {subTab === "conexao" && (
        <form onSubmit={salvarCredenciais}>
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Credenciais da API do Google Ads
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Todas as chaves ficam criptografadas no servidor (AES-256-GCM) e nunca são
                    exibidas de volta. Deixe em branco um campo secreto já salvo para mantê-lo.
                  </p>
                </div>
              </div>
              {config.connected && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Conectado
                </span>
              )}
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
              <div className="font-semibold text-foreground">
                Onde pegar cada credencial (links diretos oficiais):
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href="https://ads.google.com/aw/apicenter"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 font-medium text-primary hover:border-primary"
                >
                  1. Developer Token (Central de API)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://console.cloud.google.com/apis/credentials"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 font-medium text-primary hover:border-primary"
                >
                  2. Client ID e Client Secret (Google Cloud)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://developers.google.com/oauthplayground/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 font-medium text-primary hover:border-primary"
                >
                  3. Gerar Refresh Token (OAuth Playground)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="https://ads.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 font-medium text-primary hover:border-primary"
                >
                  4. Ver Customer ID / MCC (Google Ads)
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                No OAuth Playground, clique na engrenagem, marque <em>Use your own OAuth credentials</em>,
                cole seu Client ID/Secret e autorize o escopo{" "}
                <code>https://www.googleapis.com/auth/adwords</code>.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="gads-dev" className="block text-xs font-semibold">
                    Developer Token {config.has_developer_token ? "(já salvo)" : "*"}
                  </Label>
                  <a
                    href="https://ads.google.com/aw/apicenter"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    Pegar no Google Ads
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <Input
                  id="gads-dev"
                  type="password"
                  value={devToken}
                  onChange={(e) => setDevToken(e.target.value)}
                  placeholder={config.has_developer_token ? "•••••••••••• (mantido)" : "Cole o Developer Token"}
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="gads-cid" className="block text-xs font-semibold">
                    OAuth Client ID *
                  </Label>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    Abrir Google Cloud
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <Input
                  id="gads-cid"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Cole o OAuth Client ID do Google Cloud"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="gads-secret" className="block text-xs font-semibold">
                    OAuth Client Secret {config.has_client_secret ? "(já salvo)" : "*"}
                  </Label>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    Abrir Google Cloud
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <Input
                  id="gads-secret"
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder={config.has_client_secret ? "•••••••••••• (mantido)" : "GOCSPX-..."}
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="gads-refresh" className="block text-xs font-semibold">
                    OAuth Refresh Token {config.has_refresh_token ? "(já salvo)" : "*"}
                  </Label>
                  <a
                    href="https://developers.google.com/oauthplayground/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    Gerar no Playground
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <Input
                  id="gads-refresh"
                  type="password"
                  value={refreshToken}
                  onChange={(e) => setRefreshToken(e.target.value)}
                  placeholder={config.has_refresh_token ? "•••••••••••• (mantido)" : "1//0..."}
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gads-mcc" className="block text-xs font-semibold">
                  Login Customer ID (MCC — opcional, só números)
                </Label>
                <Input
                  id="gads-mcc"
                  value={loginCustomerId}
                  onChange={(e) => setLoginCustomerId(e.target.value.replace(/\D/g, ""))}
                  placeholder="Ex.: 1234567890"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gads-cust" className="block text-xs font-semibold">
                  Customer ID padrão da conta de anúncios (só números)
                </Label>
                <Input
                  id="gads-cust"
                  value={defaultCustomerId}
                  onChange={(e) => setDefaultCustomerId(e.target.value.replace(/\D/g, ""))}
                  placeholder="Ex.: 9876543210"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {config.connected ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void desconectar()}
                  className="gap-1.5 text-rose-600 hover:text-rose-700"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Desconectar Google Ads
                </Button>
              ) : (
                <div />
              )}
              <Button type="submit" disabled={savingCreds} className="gap-1.5">
                {savingCreds ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Salvar e testar conexão
              </Button>
            </div>
          </Card>
        </form>
      )}

      {/* AVISO SE NÃO CONECTADO */}
      {!config.connected && subTab !== "conexao" && (
        <Card className="p-6 text-center">
          <p className="text-sm font-medium text-foreground">
            Conecte suas credenciais da API do Google Ads para gerenciar campanhas, orçamentos,
            anúncios e palavras-chave direto por aqui.
          </p>
          <Button type="button" size="sm" onClick={() => setSubTab("conexao")} className="mt-3">
            Configurar conexão API
          </Button>
        </Card>
      )}

      {/* ABA CAMPANHAS */}
      {config.connected && subTab === "campanhas" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-3.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">Custo ({days}d)</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground">{fmtBRL(totals.costBrl)}</div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">Impressões</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground">
                {totals.impressions.toLocaleString("pt-BR")}
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">Cliques / CTR</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground">
                {totals.clicks.toLocaleString("pt-BR")}{" "}
                <span className="text-xs font-medium text-muted-foreground">({ctrGeral}%)</span>
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">CPC Médio</div>
              <div className="mt-1 font-mono text-lg font-bold text-foreground">{fmtBRL(cpcMedio)}</div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">Conversões</div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-600">
                {totals.conversions.toLocaleString("pt-BR")}
              </div>
            </Card>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Campanhas ({campaigns.length})
            </h3>
            <Button
              type="button"
              size="sm"
              onClick={() => setShowNewCampaign((v) => !v)}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova Campanha de Pesquisa
            </Button>
          </div>

          {showNewCampaign && (
            <form onSubmit={handleCriarCampanha}>
              <Card className="grid gap-3 border-primary/40 bg-primary/5 p-4 sm:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="nc-name" className="block text-xs font-semibold">
                    Nome da campanha
                  </Label>
                  <Input
                    id="nc-name"
                    value={newCampName}
                    onChange={(e) => setNewCampName(e.target.value)}
                    placeholder="Ex.: [Pesquisa] Gráfica Rápida - Cidade"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nc-budget" className="block text-xs font-semibold">
                    Orçamento diário (R$)
                  </Label>
                  <Input
                    id="nc-budget"
                    value={newCampBudget}
                    onChange={(e) => setNewCampBudget(e.target.value)}
                    placeholder="30"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nc-group" className="block text-xs font-semibold">
                    Grupo inicial
                  </Label>
                  <Input
                    id="nc-group"
                    value={newCampGroup}
                    onChange={(e) => setNewCampGroup(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between sm:col-span-4">
                  <span className="text-xs text-muted-foreground">
                    Nasce <strong>PAUSADA</strong> e validada antes de gravar (Rede de Pesquisa Google).
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowNewCampaign(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={mutatingKey === "create-campaign"}
                    >
                      Criar Campanha
                    </Button>
                  </div>
                </div>
              </Card>
            </form>
          )}

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Campanha</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Orçamento/dia</th>
                  <th className="px-3 py-2.5 text-right">Impr.</th>
                  <th className="px-3 py-2.5 text-right">Cliques</th>
                  <th className="px-3 py-2.5 text-right">CTR</th>
                  <th className="px-3 py-2.5 text-right">Custo</th>
                  <th className="px-3 py-2.5 text-right">Conv.</th>
                  <th className="px-3 py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const ativo = c.status === "ENABLED";
                  return (
                    <tr key={c.id} className="border-b border-border/60 last:border-b-0">
                      <td className="px-3 py-2.5 font-semibold text-foreground">
                        <div>{c.name}</div>
                        <div className="text-[10px] font-normal text-muted-foreground">
                          {c.channelType} • ID {c.id}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            ativo
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {ativo ? "Ativa" : "Pausada"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {editingBudgetId === c.budgetId ? (
                          <div className="inline-flex items-center gap-1">
                            <Input
                              value={budgetDraft}
                              onChange={(e) => setBudgetDraft(e.target.value)}
                              className="h-7 w-20 text-right text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                const val = Number(budgetDraft.replace(",", "."));
                                if (!Number.isFinite(val) || val < 1) return;
                                void executarMutacao(
                                  `budget-${c.id}`,
                                  {
                                    action: "campaign_budget",
                                    budgetId: c.budgetId,
                                    dailyBudgetBrl: val,
                                  },
                                  `Orçamento alterado para ${fmtBRL(val)}/dia!`,
                                  `Alterar orçamento de "${c.name}" de ${fmtBRL(c.dailyBudgetBrl)} para ${fmtBRL(val)}/dia?`,
                                );
                                setEditingBudgetId(null);
                              }}
                            >
                              OK
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBudgetId(c.budgetId);
                              setBudgetDraft(String(c.dailyBudgetBrl));
                            }}
                            title="Clique para editar o orçamento diário"
                            className="underline decoration-dotted hover:text-primary"
                          >
                            {fmtBRL(c.dailyBudgetBrl)}
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {c.impressions.toLocaleString("pt-BR")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {c.clicks.toLocaleString("pt-BR")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{c.ctr}%</td>
                      <td className="px-3 py-2.5 text-right font-mono">{fmtBRL(c.costBrl)}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-600">
                        {c.conversions}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={mutatingKey === `status-${c.id}`}
                          onClick={() =>
                            void executarMutacao(
                              `status-${c.id}`,
                              {
                                action: "campaign_status",
                                campaignId: c.id,
                                status: ativo ? "PAUSED" : "ENABLED",
                              },
                              ativo ? "Campanha pausada." : "Campanha ativada!",
                              `${ativo ? "Pausar" : "Ativar"} a campanha "${c.name}"?`,
                            )
                          }
                          className="h-7 gap-1 px-2 text-xs"
                        >
                          {ativo ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          {ativo ? "Pausar" : "Ativar"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {campaigns.length === 0 && !loadingData && (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">
                      Nenhuma campanha encontrada nesta conta.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* ABA ANÚNCIOS (RSA) */}
      {config.connected && subTab === "anuncios" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Anúncios Responsivos de Pesquisa ({ads.length})
            </h3>
            <Button
              type="button"
              size="sm"
              onClick={() => setShowNewAd((v) => !v)}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Anúncio RSA
            </Button>
          </div>

          {showNewAd && (
            <form onSubmit={handleCriarAnuncio}>
              <Card className="space-y-3 border-primary/40 bg-primary/5 p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="na-group" className="block text-xs font-semibold">
                      Grupo de Anúncios
                    </Label>
                    <select
                      id="na-group"
                      value={newAdGroupId}
                      onChange={(e) => setNewAdGroupId(e.target.value)}
                      className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                    >
                      <option value="">Selecione...</option>
                      {adGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.campaignName} → {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="na-url" className="block text-xs font-semibold">
                      URL Final (página de destino)
                    </Label>
                    <Input
                      id="na-url"
                      type="url"
                      value={newAdUrl}
                      onChange={(e) => setNewAdUrl(e.target.value)}
                      placeholder="https://seusite.example/orcamento"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="na-h" className="block text-xs font-semibold">
                      Títulos (1 por linha — mín. 3, máx. 30 caracteres cada)
                    </Label>
                    <textarea
                      id="na-h"
                      rows={4}
                      value={newAdHeadlines}
                      onChange={(e) => setNewAdHeadlines(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="na-d" className="block text-xs font-semibold">
                      Descrições (1 por linha — mín. 2, máx. 90 caracteres cada)
                    </Label>
                    <textarea
                      id="na-d"
                      rows={4}
                      value={newAdDescriptions}
                      onChange={(e) => setNewAdDescriptions(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs outline-hidden"
                    />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    value={newAdPath1}
                    onChange={(e) => setNewAdPath1(e.target.value)}
                    placeholder="Caminho 1 (opcional, ex.: grafica)"
                    maxLength={15}
                    className="h-8 text-xs"
                  />
                  <Input
                    value={newAdPath2}
                    onChange={(e) => setNewAdPath2(e.target.value)}
                    placeholder="Caminho 2 (opcional, ex.: orcamento)"
                    maxLength={15}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowNewAd(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={mutatingKey === "create-ad"}>
                    Criar Anúncio (Pausado)
                  </Button>
                </div>
              </Card>
            </form>
          )}

          <div className="grid gap-3">
            {ads.map((ad) => {
              const ativo = ad.status === "ENABLED";
              return (
                <Card key={ad.adId} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground">
                        {ad.campaignName} › {ad.adGroupName} • Força: <strong>{ad.adStrength}</strong>
                      </div>
                      <div className="mt-1 text-sm font-bold text-primary">
                        {ad.headlines.slice(0, 3).join(" | ")}
                      </div>
                      <div className="text-xs text-emerald-700 dark:text-emerald-400">
                        {ad.finalUrls[0]}
                        {ad.path1 ? `/${ad.path1}` : ""}
                        {ad.path2 ? `/${ad.path2}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {ad.clicks} cliques • {fmtBRL(ad.costBrl)} • {ad.conversions} conv.
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void executarMutacao(
                            `ad-${ad.adId}`,
                            {
                              action: "ad_status",
                              adGroupId: ad.adGroupId,
                              adId: ad.adId,
                              status: ativo ? "PAUSED" : "ENABLED",
                            },
                            ativo ? "Anúncio pausado." : "Anúncio ativado!",
                            `${ativo ? "Pausar" : "Ativar"} este anúncio?`,
                          )
                        }
                        className="h-7 gap-1 px-2 text-xs"
                      >
                        {ativo ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        {ativo ? "Pausar" : "Ativar"}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{ad.descriptions.join(" • ")}</p>
                </Card>
              );
            })}
            {ads.length === 0 && !loadingData && (
              <Card className="p-6 text-center text-xs text-muted-foreground">
                Nenhum anúncio responsivo encontrado neste filtro.
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ABA PALAVRAS-CHAVE & NEGATIVAS */}
      {config.connected && subTab === "palavras" && (
        <div className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-2">
            <form onSubmit={handleAdicionarKeyword}>
              <Card className="space-y-2.5 p-4">
                <div className="text-xs font-semibold text-foreground">
                  + Adicionar Palavra-chave
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={newKwGroupId}
                    onChange={(e) => setNewKwGroupId(e.target.value)}
                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                  >
                    <option value="">Grupo...</option>
                    {adGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.campaignName} → {g.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={newKwText}
                    onChange={(e) => setNewKwText(e.target.value)}
                    placeholder="Ex.: gráfica cartão de visita"
                    className="h-8 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={newKwMatch}
                      onChange={(e) =>
                        setNewKwMatch(e.target.value as "PHRASE" | "EXACT" | "BROAD")
                      }
                      className="h-8 flex-1 rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                    >
                      <option value="PHRASE">&quot;Frase&quot;</option>
                      <option value="EXACT">[Exata]</option>
                      <option value="BROAD">Ampla</option>
                    </select>
                    <Button type="submit" size="sm" className="h-8 text-xs">
                      Add
                    </Button>
                  </div>
                </div>
              </Card>
            </form>

            <form onSubmit={handleAdicionarNegativa}>
              <Card className="space-y-2.5 p-4">
                <div className="text-xs font-semibold text-foreground">
                  - Adicionar Palavra Negativa (na Campanha)
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={newNegCampId}
                    onChange={(e) => setNewNegCampId(e.target.value)}
                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                  >
                    <option value="">Campanha...</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={newNegText}
                    onChange={(e) => setNewNegText(e.target.value)}
                    placeholder="Ex.: grátis, curso, pdf"
                    className="h-8 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={newNegMatch}
                      onChange={(e) =>
                        setNewNegMatch(e.target.value as "EXACT" | "PHRASE" | "BROAD")
                      }
                      className="h-8 flex-1 rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                    >
                      <option value="EXACT">[Exata]</option>
                      <option value="PHRASE">&quot;Frase&quot;</option>
                      <option value="BROAD">Ampla</option>
                    </select>
                    <Button type="submit" variant="outline" size="sm" className="h-8 text-xs">
                      Negativar
                    </Button>
                  </div>
                </div>
              </Card>
            </form>
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Palavra-chave</th>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2">Campanha / Grupo</th>
                  <th className="px-3 py-2 text-right">Cliques</th>
                  <th className="px-3 py-2 text-right">Custo</th>
                  <th className="px-3 py-2 text-right">Conv.</th>
                  <th className="px-3 py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {keywords.map((k) => {
                  const ativo = k.status === "ENABLED";
                  return (
                    <tr key={`${k.adGroupId}-${k.criterionId}`} className="border-b border-border/60 last:border-b-0">
                      <td className="px-3 py-2 font-semibold text-foreground">{k.text}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                        {k.matchType}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {k.campaignName} › {k.adGroupName}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{k.clicks}</td>
                      <td className="px-3 py-2 text-right font-mono">{fmtBRL(k.costBrl)}</td>
                      <td className="px-3 py-2 text-right font-mono">{k.conversions}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void executarMutacao(
                                `kw-${k.criterionId}`,
                                {
                                  action: "keyword_status",
                                  adGroupId: k.adGroupId,
                                  criterionId: k.criterionId,
                                  status: ativo ? "PAUSED" : "ENABLED",
                                },
                                ativo ? "Palavra-chave pausada." : "Palavra-chave ativada!",
                              )
                            }
                            className="h-7 px-2 text-xs"
                          >
                            {ativo ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void executarMutacao(
                                `kw-del-${k.criterionId}`,
                                {
                                  action: "keyword_status",
                                  adGroupId: k.adGroupId,
                                  criterionId: k.criterionId,
                                  status: "REMOVED",
                                },
                                "Palavra-chave removida.",
                                `Remover definitivamente "${k.text}"?`,
                              )
                            }
                            className="h-7 px-2 text-xs text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {keywords.length === 0 && !loadingData && (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                      Nenhuma palavra-chave encontrada no período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* ABA TERMOS DE PESQUISA */}
      {config.connected && subTab === "termos" && (
        <Card className="overflow-x-auto">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-xs text-muted-foreground">
            <Search className="h-4 w-4 text-primary" />
            <span>
              Termos reais buscados pelos usuários no Google. Negativar termos irrelevantes economiza
              verba imediatamente.
            </span>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Termo pesquisado</th>
                <th className="px-3 py-2">Campanha</th>
                <th className="px-3 py-2 text-right">Impr.</th>
                <th className="px-3 py-2 text-right">Cliques</th>
                <th className="px-3 py-2 text-right">Custo</th>
                <th className="px-3 py-2 text-right">Conv.</th>
                <th className="px-3 py-2 text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              {searchTerms.map((st, idx) => (
                <tr key={`${st.campaignId}-${st.searchTerm}-${idx}`} className="border-b border-border/60 last:border-b-0">
                  <td className="px-3 py-2 font-semibold text-foreground">{st.searchTerm}</td>
                  <td className="px-3 py-2 text-muted-foreground">{st.campaignName}</td>
                  <td className="px-3 py-2 text-right font-mono">{st.impressions}</td>
                  <td className="px-3 py-2 text-right font-mono">{st.clicks}</td>
                  <td className="px-3 py-2 text-right font-mono">{fmtBRL(st.costBrl)}</td>
                  <td className="px-3 py-2 text-right font-mono">{st.conversions}</td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void executarMutacao(
                          `neg-st-${idx}`,
                          {
                            action: "negative_add",
                            campaignId: st.campaignId,
                            text: st.searchTerm,
                            matchType: "EXACT",
                          },
                          `Termo "${st.searchTerm}" negativado na campanha!`,
                          `Negativar [${st.searchTerm}] na campanha "${st.campaignName}"?`,
                        )
                      }
                      className="h-7 gap-1 px-2 text-xs text-rose-600"
                    >
                      <Ban className="h-3 w-3" />
                      Negativar
                    </Button>
                  </td>
                </tr>
              ))}
              {searchTerms.length === 0 && !loadingData && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                    Nenhum termo de pesquisa registrado neste período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
