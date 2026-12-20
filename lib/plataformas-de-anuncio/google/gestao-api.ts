import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { decryptEmailSecret, encryptEmailSecret } from "@/lib/metrikgraf/email/crypto";
import { VERSAO_DA_API_DO_GOOGLE_ADS } from "./versao-da-api";

const GOOGLE_ADS_BASE = "https://googleads.googleapis.com";
const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_TIMEOUT_MS = 20_000;

export const googleAdsCredsInputSchema = z.object({
  developer_token: z.string().trim().max(200).optional().default(""),
  client_id: z.string().trim().max(300).optional().default(""),
  client_secret: z.string().trim().max(300).optional().default(""),
  refresh_token: z.string().trim().max(600).optional().default(""),
  login_customer_id: z.string().trim().max(30).optional().default(""),
  customer_id: z.string().trim().max(30).optional().default(""),
});

export interface GoogleAdsStoredConfig {
  developer_token_enc?: string | null;
  client_id?: string | null;
  client_secret_enc?: string | null;
  refresh_token_enc?: string | null;
  login_customer_id?: string | null;
  customer_id?: string | null;
  updated_at?: string | null;
}

export interface GoogleAdsRuntimeCreds {
  developerToken: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  loginCustomerId: string;
  customerId: string;
}

export interface GoogleAdsPublicConfig {
  connected: boolean;
  has_developer_token: boolean;
  has_client_secret: boolean;
  has_refresh_token: boolean;
  client_id: string;
  login_customer_id: string;
  customer_id: string;
  updated_at: string | null;
}

export function cleanCustomerId(id: string | null | undefined): string {
  return String(id ?? "").replace(/\D/g, "");
}

function safeDecrypt(enc: string | null | undefined): string {
  if (!enc) return "";
  try {
    return decryptEmailSecret(enc);
  } catch {
    return "";
  }
}

export async function lerConfigPublicaGoogleAds(
  admin: SupabaseClient,
  orgId: string,
): Promise<GoogleAdsPublicConfig> {
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();

  const settings = ((data as { settings?: Record<string, unknown> } | null)?.settings ??
    {}) as Record<string, unknown>;
  const raw = (settings.google_ads_api ?? {}) as GoogleAdsStoredConfig;

  const hasDev = Boolean(raw.developer_token_enc || process.env.GOOGLE_ADS_DEVELOPER_TOKEN);
  const hasSecret = Boolean(raw.client_secret_enc || process.env.GOOGLE_ADS_CLIENT_SECRET);
  const hasRefresh = Boolean(raw.refresh_token_enc || process.env.GOOGLE_ADS_REFRESH_TOKEN);
  const clientId = raw.client_id || process.env.GOOGLE_ADS_CLIENT_ID || "";
  const loginCustomerId = cleanCustomerId(
    raw.login_customer_id || process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || "",
  );
  const customerId = cleanCustomerId(raw.customer_id || process.env.GOOGLE_ADS_CUSTOMER_ID || "");

  return {
    connected: Boolean(hasDev && clientId && hasSecret && hasRefresh),
    has_developer_token: hasDev,
    has_client_secret: hasSecret,
    has_refresh_token: hasRefresh,
    client_id: clientId,
    login_customer_id: loginCustomerId,
    customer_id: customerId,
    updated_at: raw.updated_at ?? null,
  };
}

export async function lerCredenciaisGoogleAds(
  admin: SupabaseClient,
  orgId: string,
): Promise<GoogleAdsRuntimeCreds | null> {
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();

  const settings = ((data as { settings?: Record<string, unknown> } | null)?.settings ??
    {}) as Record<string, unknown>;
  const raw = (settings.google_ads_api ?? {}) as GoogleAdsStoredConfig;

  const developerToken =
    safeDecrypt(raw.developer_token_enc) || process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim() || "";
  const clientId = raw.client_id?.trim() || process.env.GOOGLE_ADS_CLIENT_ID?.trim() || "";
  const clientSecret =
    safeDecrypt(raw.client_secret_enc) || process.env.GOOGLE_ADS_CLIENT_SECRET?.trim() || "";
  const refreshToken =
    safeDecrypt(raw.refresh_token_enc) || process.env.GOOGLE_ADS_REFRESH_TOKEN?.trim() || "";
  const loginCustomerId = cleanCustomerId(
    raw.login_customer_id || process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || "",
  );
  const customerId = cleanCustomerId(raw.customer_id || process.env.GOOGLE_ADS_CUSTOMER_ID || "");

  if (!developerToken || !clientId || !clientSecret || !refreshToken) {
    return null;
  }

  return {
    developerToken,
    clientId,
    clientSecret,
    refreshToken,
    loginCustomerId,
    customerId,
  };
}

export async function salvarCredenciaisGoogleAds(
  admin: SupabaseClient,
  orgId: string,
  input: z.infer<typeof googleAdsCredsInputSchema>,
): Promise<GoogleAdsPublicConfig> {
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();

  const settings = ((data as { settings?: Record<string, unknown> } | null)?.settings ??
    {}) as Record<string, unknown>;
  const prev = (settings.google_ads_api ?? {}) as GoogleAdsStoredConfig;

  const next: GoogleAdsStoredConfig = {
    developer_token_enc: input.developer_token
      ? encryptEmailSecret(input.developer_token)
      : (prev.developer_token_enc ?? null),
    client_id: input.client_id || prev.client_id || null,
    client_secret_enc: input.client_secret
      ? encryptEmailSecret(input.client_secret)
      : (prev.client_secret_enc ?? null),
    refresh_token_enc: input.refresh_token
      ? encryptEmailSecret(input.refresh_token)
      : (prev.refresh_token_enc ?? null),
    login_customer_id: cleanCustomerId(input.login_customer_id) || prev.login_customer_id || null,
    customer_id: cleanCustomerId(input.customer_id) || prev.customer_id || null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await admin
    .from("organizations")
    .update({
      settings: {
        ...settings,
        google_ads_api: next,
      },
    })
    .eq("id", orgId);

  if (error) {
    throw new Error(error.message);
  }

  return lerConfigPublicaGoogleAds(admin, orgId);
}

export async function desconectarGoogleAds(
  admin: SupabaseClient,
  orgId: string,
): Promise<void> {
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();

  const settings = ((data as { settings?: Record<string, unknown> } | null)?.settings ??
    {}) as Record<string, unknown>;
  const { google_ads_api: _removed, ...rest } = settings;

  const { error } = await admin
    .from("organizations")
    .update({ settings: rest })
    .eq("id", orgId);
  if (error) throw new Error(error.message);
}

// ── Transporte Google Ads API ───────────────────────────────────────────────

async function getAccessToken(creds: GoogleAdsRuntimeCreds): Promise<string> {
  const body = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    refresh_token: creds.refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    cache: "no-store",
  });

  const json = (await res.json().catch(() => null)) as {
    access_token?: string;
    error_description?: string;
    error?: string;
  } | null;

  if (!res.ok || !json?.access_token) {
    throw new Error(
      json?.error_description ||
        json?.error ||
        `Falha ao renovar token OAuth do Google (HTTP ${res.status}).`,
    );
  }
  return json.access_token;
}

function extractGoogleError(json: unknown, status: number): string {
  const obj = json as {
    error?: {
      message?: string;
      details?: Array<{ errors?: Array<{ message?: string }> }>;
    };
  } | null;
  const detailed = obj?.error?.details?.[0]?.errors?.[0]?.message;
  if (detailed) return detailed;
  if (obj?.error?.message) return obj.error.message;
  return `Google Ads API retornou HTTP ${status}.`;
}

async function googleAdsRequest<T>(
  creds: GoogleAdsRuntimeCreds,
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: unknown;
    loginCustomerIdOverride?: string | null;
  } = {},
): Promise<T> {
  const accessToken = await getAccessToken(creds);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": creds.developerToken,
    "content-type": "application/json",
  };
  const loginCid =
    options.loginCustomerIdOverride !== undefined
      ? cleanCustomerId(options.loginCustomerIdOverride)
      : cleanCustomerId(creds.loginCustomerId);
  if (loginCid) {
    headers["login-customer-id"] = loginCid;
  }

  const url = `${GOOGLE_ADS_BASE}/${VERSAO_DA_API_DO_GOOGLE_ADS}/${path}`;
  const res = await fetch(url, {
    method: options.method ?? "POST",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    cache: "no-store",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(extractGoogleError(json, res.status));
  }
  return json as T;
}

async function gaqlSearch<T extends Record<string, unknown>>(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  query: string,
): Promise<T[]> {
  const cid = cleanCustomerId(customerId);
  if (!cid) throw new Error("Informe um Customer ID válido do Google Ads.");
  const data = await googleAdsRequest<{ results?: T[] }>(
    creds,
    `customers/${cid}/googleAds:search`,
    {
      method: "POST",
      body: { query },
    },
  );
  return Array.isArray(data?.results) ? data.results : [];
}

function dateRangeClause(days: number): string {
  const safe = [7, 14, 30, 90].includes(days) ? days : 30;
  if (safe === 7) return "LAST_7_DAYS";
  if (safe === 14) return "LAST_14_DAYS";
  if (safe === 90) return "LAST_90_DAYS";
  return "LAST_30_DAYS";
}

function microsToBrl(micros: string | number | undefined): number {
  const n = Number(micros ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Number((n / 1_000_000).toFixed(2));
}

function brlToMicros(brl: number): string {
  return String(Math.round(Math.max(1, brl) * 1_000_000));
}

// ── Leituras ────────────────────────────────────────────────────────────────

export interface GoogleAdsAccountSummary {
  id: string;
  name: string;
  currency: string;
  manager: boolean;
  status: string;
}

export async function listarContasGoogleAds(
  creds: GoogleAdsRuntimeCreds,
): Promise<GoogleAdsAccountSummary[]> {
  // Se tiver MCC configurado, lista as contas filhas via customer_client
  if (creds.loginCustomerId) {
    try {
      const rows = await gaqlSearch<{
        customerClient?: {
          id?: string;
          descriptiveName?: string;
          currencyCode?: string;
          manager?: boolean;
          status?: string;
        };
      }>(
        creds,
        creds.loginCustomerId,
        `SELECT customer_client.id, customer_client.descriptive_name, customer_client.currency_code, customer_client.manager, customer_client.status FROM customer_client WHERE customer_client.status = 'ENABLED' ORDER BY customer_client.descriptive_name`,
      );
      if (rows.length > 0) {
        return rows
          .map((r) => ({
            id: cleanCustomerId(r.customerClient?.id),
            name: r.customerClient?.descriptiveName || `Conta ${r.customerClient?.id ?? ""}`,
            currency: r.customerClient?.currencyCode || "BRL",
            manager: Boolean(r.customerClient?.manager),
            status: r.customerClient?.status || "ENABLED",
          }))
          .filter((a) => a.id);
      }
    } catch {
      // Fallback abaixo para listAccessibleCustomers
    }
  }

  const accRes = await googleAdsRequest<{ resourceNames?: string[] }>(
    creds,
    "customers:listAccessibleCustomers",
    { method: "GET", loginCustomerIdOverride: null },
  );

  const ids = (accRes.resourceNames ?? [])
    .map((rn) => cleanCustomerId(rn.split("/").pop()))
    .filter(Boolean);

  const out: GoogleAdsAccountSummary[] = [];
  for (const id of ids.slice(0, 15)) {
    try {
      const info = await gaqlSearch<{
        customer?: {
          id?: string;
          descriptiveName?: string;
          currencyCode?: string;
          manager?: boolean;
          status?: string;
        };
      }>(
        creds,
        id,
        "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.manager, customer.status FROM customer LIMIT 1",
      );
      const c = info[0]?.customer;
      out.push({
        id,
        name: c?.descriptiveName || `Conta ${id}`,
        currency: c?.currencyCode || "BRL",
        manager: Boolean(c?.manager),
        status: c?.status || "ENABLED",
      });
    } catch {
      out.push({ id, name: `Conta ${id}`, currency: "BRL", manager: false, status: "UNKNOWN" });
    }
  }
  return out;
}

export interface GoogleAdsCampaignItem {
  id: string;
  name: string;
  status: string;
  channelType: string;
  budgetId: string;
  dailyBudgetBrl: number;
  impressions: number;
  clicks: number;
  ctr: number;
  avgCpcBrl: number;
  costBrl: number;
  conversions: number;
}

export async function listarCampanhasGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  days = 30,
): Promise<GoogleAdsCampaignItem[]> {
  const rows = await gaqlSearch<{
    campaign?: {
      id?: string;
      name?: string;
      status?: string;
      advertisingChannelType?: string;
    };
    campaignBudget?: {
      id?: string;
      amountMicros?: string;
    };
    metrics?: {
      impressions?: string;
      clicks?: string;
      ctr?: number;
      averageCpc?: string;
      costMicros?: string;
      conversions?: number;
    };
  }>(
    creds,
    customerId,
    `SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign_budget.id, campaign_budget.amount_micros, metrics.impressions, metrics.clicks, metrics.ctr, metrics.average_cpc, metrics.cost_micros, metrics.conversions FROM campaign WHERE campaign.status != 'REMOVED' AND segments.date DURING ${dateRangeClause(days)} ORDER BY metrics.cost_micros DESC`,
  );

  // Também busca campanhas sem impressões no período (ex.: pausadas ou recém-criadas)
  const allRows = await gaqlSearch<{
    campaign?: {
      id?: string;
      name?: string;
      status?: string;
      advertisingChannelType?: string;
    };
    campaignBudget?: {
      id?: string;
      amountMicros?: string;
    };
  }>(
    creds,
    customerId,
    `SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign_budget.id, campaign_budget.amount_micros FROM campaign WHERE campaign.status != 'REMOVED' ORDER BY campaign.name`,
  );

  const metricsMap = new Map<string, GoogleAdsCampaignItem>();
  for (const r of rows) {
    const id = String(r.campaign?.id ?? "");
    if (!id) continue;
    metricsMap.set(id, {
      id,
      name: r.campaign?.name || `Campanha ${id}`,
      status: r.campaign?.status || "UNKNOWN",
      channelType: r.campaign?.advertisingChannelType || "SEARCH",
      budgetId: String(r.campaignBudget?.id ?? ""),
      dailyBudgetBrl: microsToBrl(r.campaignBudget?.amountMicros),
      impressions: Number(r.metrics?.impressions ?? 0),
      clicks: Number(r.metrics?.clicks ?? 0),
      ctr: Number(((r.metrics?.ctr ?? 0) * 100).toFixed(2)),
      avgCpcBrl: microsToBrl(r.metrics?.averageCpc),
      costBrl: microsToBrl(r.metrics?.costMicros),
      conversions: Number((r.metrics?.conversions ?? 0).toFixed(2)),
    });
  }

  for (const r of allRows) {
    const id = String(r.campaign?.id ?? "");
    if (!id || metricsMap.has(id)) continue;
    metricsMap.set(id, {
      id,
      name: r.campaign?.name || `Campanha ${id}`,
      status: r.campaign?.status || "UNKNOWN",
      channelType: r.campaign?.advertisingChannelType || "SEARCH",
      budgetId: String(r.campaignBudget?.id ?? ""),
      dailyBudgetBrl: microsToBrl(r.campaignBudget?.amountMicros),
      impressions: 0,
      clicks: 0,
      ctr: 0,
      avgCpcBrl: 0,
      costBrl: 0,
      conversions: 0,
    });
  }

  return Array.from(metricsMap.values()).sort((a, b) => b.costBrl - a.costBrl);
}

export interface GoogleAdsAdGroupItem {
  id: string;
  name: string;
  status: string;
  campaignId: string;
  campaignName: string;
}

export async function listarGruposAnunciosGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  campaignId?: string,
): Promise<GoogleAdsAdGroupItem[]> {
  const filter = campaignId && /^\d+$/.test(campaignId) ? ` AND campaign.id = ${campaignId}` : "";
  const rows = await gaqlSearch<{
    adGroup?: { id?: string; name?: string; status?: string };
    campaign?: { id?: string; name?: string };
  }>(
    creds,
    customerId,
    `SELECT ad_group.id, ad_group.name, ad_group.status, campaign.id, campaign.name FROM ad_group WHERE ad_group.status != 'REMOVED' AND campaign.status != 'REMOVED'${filter} ORDER BY campaign.name, ad_group.name LIMIT 100`,
  );

  return rows
    .map((r) => ({
      id: String(r.adGroup?.id ?? ""),
      name: r.adGroup?.name || "",
      status: r.adGroup?.status || "UNKNOWN",
      campaignId: String(r.campaign?.id ?? ""),
      campaignName: r.campaign?.name || "",
    }))
    .filter((g) => g.id);
}

export interface GoogleAdsRsaItem {
  adId: string;
  adGroupId: string;
  adGroupName: string;
  campaignId: string;
  campaignName: string;
  status: string;
  adStrength: string;
  headlines: string[];
  descriptions: string[];
  finalUrls: string[];
  path1: string;
  path2: string;
  impressions: number;
  clicks: number;
  costBrl: number;
  conversions: number;
}

export async function listarAnunciosRsaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  days = 30,
  campaignId?: string,
): Promise<GoogleAdsRsaItem[]> {
  const filter = campaignId && /^\d+$/.test(campaignId) ? ` AND campaign.id = ${campaignId}` : "";
  const rows = await gaqlSearch<{
    campaign?: { id?: string; name?: string };
    adGroup?: { id?: string; name?: string };
    adGroupAd?: {
      status?: string;
      adStrength?: string;
      ad?: {
        id?: string;
        finalUrls?: string[];
        responsiveSearchAd?: {
          headlines?: Array<{ text?: string }>;
          descriptions?: Array<{ text?: string }>;
          path1?: string;
          path2?: string;
        };
      };
    };
    metrics?: {
      impressions?: string;
      clicks?: string;
      costMicros?: string;
      conversions?: number;
    };
  }>(
    creds,
    customerId,
    `SELECT campaign.id, campaign.name, ad_group.id, ad_group.name, ad_group_ad.status, ad_group_ad.ad_strength, ad_group_ad.ad.id, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM ad_group_ad WHERE ad_group_ad.ad.type = 'RESPONSIVE_SEARCH_AD' AND ad_group_ad.status != 'REMOVED' AND campaign.status != 'REMOVED'${filter} AND segments.date DURING ${dateRangeClause(days)} ORDER BY metrics.impressions DESC LIMIT 80`,
  );

  return rows
    .map((r) => ({
      adId: String(r.adGroupAd?.ad?.id ?? ""),
      adGroupId: String(r.adGroup?.id ?? ""),
      adGroupName: r.adGroup?.name || "",
      campaignId: String(r.campaign?.id ?? ""),
      campaignName: r.campaign?.name || "",
      status: r.adGroupAd?.status || "UNKNOWN",
      adStrength: r.adGroupAd?.adStrength || "UNSPECIFIED",
      headlines: (r.adGroupAd?.ad?.responsiveSearchAd?.headlines ?? [])
        .map((h) => h.text || "")
        .filter(Boolean),
      descriptions: (r.adGroupAd?.ad?.responsiveSearchAd?.descriptions ?? [])
        .map((d) => d.text || "")
        .filter(Boolean),
      finalUrls: r.adGroupAd?.ad?.finalUrls ?? [],
      path1: r.adGroupAd?.ad?.responsiveSearchAd?.path1 || "",
      path2: r.adGroupAd?.ad?.responsiveSearchAd?.path2 || "",
      impressions: Number(r.metrics?.impressions ?? 0),
      clicks: Number(r.metrics?.clicks ?? 0),
      costBrl: microsToBrl(r.metrics?.costMicros),
      conversions: Number((r.metrics?.conversions ?? 0).toFixed(2)),
    }))
    .filter((a) => a.adId);
}

export interface GoogleAdsKeywordItem {
  criterionId: string;
  adGroupId: string;
  adGroupName: string;
  campaignId: string;
  campaignName: string;
  text: string;
  matchType: string;
  status: string;
  qualityScore: number | null;
  impressions: number;
  clicks: number;
  costBrl: number;
  conversions: number;
}

export async function listarPalavrasChaveGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  days = 30,
  campaignId?: string,
): Promise<GoogleAdsKeywordItem[]> {
  const filter = campaignId && /^\d+$/.test(campaignId) ? ` AND campaign.id = ${campaignId}` : "";
  const rows = await gaqlSearch<{
    campaign?: { id?: string; name?: string };
    adGroup?: { id?: string; name?: string };
    adGroupCriterion?: {
      criterionId?: string;
      status?: string;
      keyword?: { text?: string; matchType?: string };
      qualityInfo?: { qualityScore?: number };
    };
    metrics?: {
      impressions?: string;
      clicks?: string;
      costMicros?: string;
      conversions?: number;
    };
  }>(
    creds,
    customerId,
    `SELECT campaign.id, campaign.name, ad_group.id, ad_group.name, ad_group_criterion.criterion_id, ad_group_criterion.status, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.quality_info.quality_score, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE ad_group_criterion.status != 'REMOVED' AND campaign.status != 'REMOVED'${filter} AND segments.date DURING ${dateRangeClause(days)} ORDER BY metrics.cost_micros DESC LIMIT 120`,
  );

  return rows
    .map((r) => ({
      criterionId: String(r.adGroupCriterion?.criterionId ?? ""),
      adGroupId: String(r.adGroup?.id ?? ""),
      adGroupName: r.adGroup?.name || "",
      campaignId: String(r.campaign?.id ?? ""),
      campaignName: r.campaign?.name || "",
      text: r.adGroupCriterion?.keyword?.text || "",
      matchType: r.adGroupCriterion?.keyword?.matchType || "PHRASE",
      status: r.adGroupCriterion?.status || "UNKNOWN",
      qualityScore:
        typeof r.adGroupCriterion?.qualityInfo?.qualityScore === "number"
          ? r.adGroupCriterion.qualityInfo.qualityScore
          : null,
      impressions: Number(r.metrics?.impressions ?? 0),
      clicks: Number(r.metrics?.clicks ?? 0),
      costBrl: microsToBrl(r.metrics?.costMicros),
      conversions: Number((r.metrics?.conversions ?? 0).toFixed(2)),
    }))
    .filter((k) => k.criterionId);
}

export interface GoogleAdsSearchTermItem {
  searchTerm: string;
  campaignId: string;
  campaignName: string;
  adGroupName: string;
  status: string;
  impressions: number;
  clicks: number;
  costBrl: number;
  conversions: number;
}

export async function listarTermosPesquisaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  customerId: string,
  days = 30,
  campaignId?: string,
): Promise<GoogleAdsSearchTermItem[]> {
  const filter = campaignId && /^\d+$/.test(campaignId) ? ` AND campaign.id = ${campaignId}` : "";
  const rows = await gaqlSearch<{
    campaign?: { id?: string; name?: string };
    adGroup?: { name?: string };
    searchTermView?: { searchTerm?: string; status?: string };
    metrics?: {
      impressions?: string;
      clicks?: string;
      costMicros?: string;
      conversions?: number;
    };
  }>(
    creds,
    customerId,
    `SELECT campaign.id, campaign.name, ad_group.name, search_term_view.search_term, search_term_view.status, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM search_term_view WHERE campaign.status != 'REMOVED'${filter} AND segments.date DURING ${dateRangeClause(days)} ORDER BY metrics.cost_micros DESC LIMIT 100`,
  );

  return rows
    .map((r) => ({
      searchTerm: r.searchTermView?.searchTerm || "",
      campaignId: String(r.campaign?.id ?? ""),
      campaignName: r.campaign?.name || "",
      adGroupName: r.adGroup?.name || "",
      status: r.searchTermView?.status || "NONE",
      impressions: Number(r.metrics?.impressions ?? 0),
      clicks: Number(r.metrics?.clicks ?? 0),
      costBrl: microsToBrl(r.metrics?.costMicros),
      conversions: Number((r.metrics?.conversions ?? 0).toFixed(2)),
    }))
    .filter((s) => s.searchTerm);
}

// ── Mutações (todas aceitam validateOnly) ───────────────────────────────────

export async function alterarStatusCampanhaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: { customerId: string; campaignId: string; status: "ENABLED" | "PAUSED"; validateOnly?: boolean },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/campaigns:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          update: {
            resourceName: `customers/${cid}/campaigns/${params.campaignId}`,
            status: params.status,
          },
          updateMask: "status",
        },
      ],
    },
  });
}

export async function alterarOrcamentoCampanhaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: { customerId: string; budgetId: string; dailyBudgetBrl: number; validateOnly?: boolean },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/campaignBudgets:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          update: {
            resourceName: `customers/${cid}/campaignBudgets/${params.budgetId}`,
            amountMicros: brlToMicros(params.dailyBudgetBrl),
          },
          updateMask: "amount_micros",
        },
      ],
    },
  });
}

export async function criarCampanhaPesquisaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    name: string;
    dailyBudgetBrl: number;
    adGroupName: string;
    status?: "PAUSED" | "ENABLED";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  const budgetTemp = `customers/${cid}/campaignBudgets/-1`;
  const campaignTemp = `customers/${cid}/campaigns/-2`;

  return googleAdsRequest<unknown>(creds, `customers/${cid}/googleAds:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      mutateOperations: [
        {
          campaignBudgetOperation: {
            create: {
              resourceName: budgetTemp,
              name: `${params.name.trim().slice(0, 80)} - Orçamento #${Date.now().toString().slice(-4)}`,
              amountMicros: brlToMicros(params.dailyBudgetBrl),
              deliveryMethod: "STANDARD",
            },
          },
        },
        {
          campaignOperation: {
            create: {
              resourceName: campaignTemp,
              name: params.name.trim(),
              advertisingChannelType: "SEARCH",
              status: params.status ?? "PAUSED",
              campaignBudget: budgetTemp,
              maximizeClicks: {},
              networkSettings: {
                targetGoogleSearch: true,
                targetSearchNetwork: false,
                targetContentNetwork: false,
              },
              containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
            },
          },
        },
        {
          adGroupOperation: {
            create: {
              campaign: campaignTemp,
              name: params.adGroupName.trim() || "Grupo Principal",
              type: "SEARCH_STANDARD",
              status: "ENABLED",
            },
          },
        },
      ],
    },
  });
}

export async function alterarStatusAnuncioGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    adGroupId: string;
    adId: string;
    status: "ENABLED" | "PAUSED";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/adGroupAds:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          update: {
            resourceName: `customers/${cid}/adGroupAds/${params.adGroupId}~${params.adId}`,
            status: params.status,
          },
          updateMask: "status",
        },
      ],
    },
  });
}

export async function criarAnuncioRsaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    adGroupId: string;
    headlines: string[];
    descriptions: string[];
    finalUrl: string;
    path1?: string;
    path2?: string;
    status?: "PAUSED" | "ENABLED";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/adGroupAds:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          create: {
            adGroup: `customers/${cid}/adGroups/${params.adGroupId}`,
            status: params.status ?? "PAUSED",
            ad: {
              finalUrls: [params.finalUrl.trim()],
              responsiveSearchAd: {
                headlines: params.headlines.map((text) => ({ text: text.trim().slice(0, 30) })),
                descriptions: params.descriptions.map((text) => ({
                  text: text.trim().slice(0, 90),
                })),
                ...(params.path1?.trim() ? { path1: params.path1.trim().slice(0, 15) } : {}),
                ...(params.path2?.trim() ? { path2: params.path2.trim().slice(0, 15) } : {}),
              },
            },
          },
        },
      ],
    },
  });
}

export async function adicionarPalavraChaveGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    adGroupId: string;
    text: string;
    matchType: "EXACT" | "PHRASE" | "BROAD";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/adGroupCriteria:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          create: {
            adGroup: `customers/${cid}/adGroups/${params.adGroupId}`,
            status: "ENABLED",
            keyword: {
              text: params.text.trim(),
              matchType: params.matchType,
            },
          },
        },
      ],
    },
  });
}

export async function alterarStatusPalavraChaveGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    adGroupId: string;
    criterionId: string;
    status: "ENABLED" | "PAUSED" | "REMOVED";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  const resourceName = `customers/${cid}/adGroupCriteria/${params.adGroupId}~${params.criterionId}`;
  const operation =
    params.status === "REMOVED"
      ? { remove: resourceName }
      : { update: { resourceName, status: params.status }, updateMask: "status" };

  return googleAdsRequest<unknown>(creds, `customers/${cid}/adGroupCriteria:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [operation],
    },
  });
}

export async function adicionarNegativaCampanhaGoogleAds(
  creds: GoogleAdsRuntimeCreds,
  params: {
    customerId: string;
    campaignId: string;
    text: string;
    matchType: "EXACT" | "PHRASE" | "BROAD";
    validateOnly?: boolean;
  },
) {
  const cid = cleanCustomerId(params.customerId);
  return googleAdsRequest<unknown>(creds, `customers/${cid}/campaignCriteria:mutate`, {
    method: "POST",
    body: {
      validateOnly: Boolean(params.validateOnly),
      operations: [
        {
          create: {
            campaign: `customers/${cid}/campaigns/${params.campaignId}`,
            negative: true,
            keyword: {
              text: params.text.trim(),
              matchType: params.matchType,
            },
          },
        },
      ],
    },
  });
}
