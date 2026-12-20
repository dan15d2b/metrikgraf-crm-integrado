import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import {
  desconectarGoogleAds,
  googleAdsCredsInputSchema,
  lerConfigPublicaGoogleAds,
  lerCredenciaisGoogleAds,
  listarContasGoogleAds,
  salvarCredenciaisGoogleAds,
} from "@/lib/plataformas-de-anuncio/google/gestao-api";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "google_ads" });
  if (!authz.ok) return authz.response;

  const config = await lerConfigPublicaGoogleAds(createAdminClient(), authz.org.orgId);
  return ok(config, { requestId });
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "google_ads" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  const parsed = googleAdsCredsInputSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_failed", "Credenciais do Google Ads inválidas.", 422, {
      requestId,
      details: parsed.error.flatten().fieldErrors as Record<string, unknown>,
    });
  }

  const admin = createAdminClient();
  try {
    const config = await salvarCredenciaisGoogleAds(admin, authz.org.orgId, parsed.data);

    let testOk = false;
    let testError: string | null = null;
    let accountsCount = 0;

    if (config.connected) {
      const creds = await lerCredenciaisGoogleAds(admin, authz.org.orgId);
      if (creds) {
        try {
          const accounts = await listarContasGoogleAds(creds);
          testOk = true;
          accountsCount = accounts.length;
        } catch (err) {
          testError = err instanceof Error ? err.message : "Falha ao validar conexão com o Google.";
        }
      }
    }

    void audit({
      action: "settings.google_ads_updated",
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "organization",
      resourceId: authz.org.orgId,
      requestId,
      metadata: {
        connected: config.connected,
        login_customer_id: config.login_customer_id,
        customer_id: config.customer_id,
        test_ok: testOk,
      },
    });

    return ok(
      {
        config,
        test_ok: testOk,
        test_error: testError,
        accounts_count: accountsCount,
      },
      { requestId },
    );
  } catch (err) {
    return fail(
      "internal_error",
      err instanceof Error ? err.message : "Erro ao salvar credenciais do Google Ads.",
      500,
      { requestId },
    );
  }
}

export async function DELETE(): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;

  const requestId = randomUUID();
  const authz = await requireRole("admin", { requestId, resource: "google_ads" });
  if (!authz.ok) return authz.response;

  try {
    await desconectarGoogleAds(createAdminClient(), authz.org.orgId);
    void audit({
      action: "settings.google_ads_disconnected",
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "organization",
      resourceId: authz.org.orgId,
      requestId,
    });
    return ok({ disconnected: true }, { requestId });
  } catch (err) {
    return fail(
      "internal_error",
      err instanceof Error ? err.message : "Erro ao desconectar Google Ads.",
      500,
      { requestId },
    );
  }
}
