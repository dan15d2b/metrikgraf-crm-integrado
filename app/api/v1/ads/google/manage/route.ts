import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  adicionarNegativaCampanhaGoogleAds,
  adicionarPalavraChaveGoogleAds,
  alterarOrcamentoCampanhaGoogleAds,
  alterarStatusAnuncioGoogleAds,
  alterarStatusCampanhaGoogleAds,
  alterarStatusPalavraChaveGoogleAds,
  cleanCustomerId,
  criarAnuncioRsaGoogleAds,
  criarCampanhaPesquisaGoogleAds,
  lerCredenciaisGoogleAds,
  listarAnunciosRsaGoogleAds,
  listarCampanhasGoogleAds,
  listarContasGoogleAds,
  listarGruposAnunciosGoogleAds,
  listarPalavrasChaveGoogleAds,
  listarTermosPesquisaGoogleAds,
} from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const mutateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("campaign_status"),
    customerId: z.string().min(6),
    campaignId: z.string().regex(/^\d+$/),
    status: z.enum(["ENABLED", "PAUSED"]),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("campaign_budget"),
    customerId: z.string().min(6),
    budgetId: z.string().regex(/^\d+$/),
    dailyBudgetBrl: z.number().min(1).max(100_000),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("campaign_create"),
    customerId: z.string().min(6),
    name: z.string().trim().min(2).max(120),
    dailyBudgetBrl: z.number().min(1).max(100_000),
    adGroupName: z.string().trim().min(2).max(120).default("Grupo Principal"),
    status: z.enum(["PAUSED", "ENABLED"]).default("PAUSED"),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("ad_status"),
    customerId: z.string().min(6),
    adGroupId: z.string().regex(/^\d+$/),
    adId: z.string().regex(/^\d+$/),
    status: z.enum(["ENABLED", "PAUSED"]),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("ad_create"),
    customerId: z.string().min(6),
    adGroupId: z.string().regex(/^\d+$/),
    headlines: z.array(z.string().trim().min(2).max(30)).min(3).max(15),
    descriptions: z.array(z.string().trim().min(4).max(90)).min(2).max(4),
    finalUrl: z.string().url(),
    path1: z.string().trim().max(15).optional(),
    path2: z.string().trim().max(15).optional(),
    status: z.enum(["PAUSED", "ENABLED"]).default("PAUSED"),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("keyword_add"),
    customerId: z.string().min(6),
    adGroupId: z.string().regex(/^\d+$/),
    text: z.string().trim().min(2).max(80),
    matchType: z.enum(["EXACT", "PHRASE", "BROAD"]).default("PHRASE"),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("keyword_status"),
    customerId: z.string().min(6),
    adGroupId: z.string().regex(/^\d+$/),
    criterionId: z.string().regex(/^\d+$/),
    status: z.enum(["ENABLED", "PAUSED", "REMOVED"]),
    validateOnly: z.boolean().optional().default(false),
  }),
  z.object({
    action: z.literal("negative_add"),
    customerId: z.string().min(6),
    campaignId: z.string().regex(/^\d+$/),
    text: z.string().trim().min(2).max(80),
    matchType: z.enum(["EXACT", "PHRASE", "BROAD"]).default("EXACT"),
    validateOnly: z.boolean().optional().default(false),
  }),
]);

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "google_ads" });
  if (!authz.ok) return authz.response;

  const creds = await lerCredenciaisGoogleAds(createAdminClient(), authz.org.orgId);
  if (!creds) {
    return fail(
      "validation_failed",
      "Configure primeiro suas credenciais da API do Google Ads.",
      422,
      { requestId },
    );
  }

  const sp = req.nextUrl.searchParams;
  const action = sp.get("action") || "accounts";
  const customerId = cleanCustomerId(sp.get("customerId") || creds.customerId);
  const campaignId = sp.get("campaignId") || undefined;
  const days = Number(sp.get("days") || 30);

  try {
    if (action === "accounts") {
      const accounts = await listarContasGoogleAds(creds);
      return ok({ accounts }, { requestId });
    }

    if (!customerId) {
      return fail("validation_failed", "Selecione uma conta (Customer ID) do Google Ads.", 422, {
        requestId,
      });
    }

    if (action === "campaigns") {
      const [campaigns, adGroups] = await Promise.all([
        listarCampanhasGoogleAds(creds, customerId, days),
        listarGruposAnunciosGoogleAds(creds, customerId),
      ]);
      const totals = campaigns.reduce(
        (acc, c) => ({
          impressions: acc.impressions + c.impressions,
          clicks: acc.clicks + c.clicks,
          costBrl: Number((acc.costBrl + c.costBrl).toFixed(2)),
          conversions: Number((acc.conversions + c.conversions).toFixed(2)),
        }),
        { impressions: 0, clicks: 0, costBrl: 0, conversions: 0 },
      );
      return ok({ campaigns, adGroups, totals }, { requestId });
    }

    if (action === "ads") {
      const ads = await listarAnunciosRsaGoogleAds(creds, customerId, days, campaignId);
      return ok({ ads }, { requestId });
    }

    if (action === "keywords") {
      const keywords = await listarPalavrasChaveGoogleAds(creds, customerId, days, campaignId);
      return ok({ keywords }, { requestId });
    }

    if (action === "search_terms") {
      const searchTerms = await listarTermosPesquisaGoogleAds(creds, customerId, days, campaignId);
      return ok({ searchTerms }, { requestId });
    }

    return fail("validation_failed", "Ação de consulta inválida.", 422, { requestId });
  } catch (err) {
    return fail(
      "upstream_unavailable",
      err instanceof Error ? err.message : "Erro ao consultar a API do Google Ads.",
      502,
      { requestId },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "google_ads" });
  if (!authz.ok) return authz.response;

  const creds = await lerCredenciaisGoogleAds(createAdminClient(), authz.org.orgId);
  if (!creds) {
    return fail(
      "validation_failed",
      "Configure primeiro suas credenciais da API do Google Ads.",
      422,
      { requestId },
    );
  }

  const parsed = mutateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return fail("validation_failed", "Dados da operação no Google Ads inválidos.", 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }

  const d = parsed.data;
  try {
    let result: unknown;
    switch (d.action) {
      case "campaign_status":
        result = await alterarStatusCampanhaGoogleAds(creds, d);
        break;
      case "campaign_budget":
        result = await alterarOrcamentoCampanhaGoogleAds(creds, d);
        break;
      case "campaign_create":
        result = await criarCampanhaPesquisaGoogleAds(creds, d);
        break;
      case "ad_status":
        result = await alterarStatusAnuncioGoogleAds(creds, d);
        break;
      case "ad_create":
        result = await criarAnuncioRsaGoogleAds(creds, d);
        break;
      case "keyword_add":
        result = await adicionarPalavraChaveGoogleAds(creds, d);
        break;
      case "keyword_status":
        result = await alterarStatusPalavraChaveGoogleAds(creds, d);
        break;
      case "negative_add":
        result = await adicionarNegativaCampanhaGoogleAds(creds, d);
        break;
    }

    if (!d.validateOnly) {
      void audit({
        action: "google_ads.mutated",
        actorUserId: authz.user.id,
        organizationId: authz.org.orgId,
        resourceType: "organization",
        resourceId: authz.org.orgId,
        requestId,
        metadata: {
          action: d.action,
          customer_id: cleanCustomerId(d.customerId),
        },
      });
    }

    return ok(
      {
        validated_only: d.validateOnly,
        action: d.action,
        result,
      },
      { requestId },
    );
  } catch (err) {
    return fail(
      "upstream_unavailable",
      err instanceof Error ? err.message : "Google Ads recusou a operação.",
      502,
      { requestId },
    );
  }
}
