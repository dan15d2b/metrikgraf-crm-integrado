import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  ConfigGeralGe4PatchSchema,
  normalizeConfigGeralGe4,
} from "@/lib/metrikgraf/config-geral/defaults";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "mg_config_geral" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("mg_config_financeira")
      .select(
        "empresa_grafica_json, orcamento_config_json, feriados_json, os_estoque_fin_config_json",
      )
      .eq("organization_id", authz.org.orgId)
      .maybeSingle();

    if (error) throw error;
    const config = normalizeConfigGeralGe4(data ?? undefined);
    return ok(config, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao carregar Configurações Gerais da Gráfica.");
  }
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_config_geral" });
  if (!authz.ok) return authz.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = ConfigGeralGe4PatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Dados de configuração geral inválidos.",
      422,
      { requestId, details: parsed.error.flatten() },
    );
  }

  try {
    const supabase = await createClient();
    const { data: current, error: readErr } = await supabase
      .from("mg_config_financeira")
      .select(
        "empresa_grafica_json, orcamento_config_json, feriados_json, os_estoque_fin_config_json",
      )
      .eq("organization_id", authz.org.orgId)
      .maybeSingle();

    if (readErr) throw readErr;

    const atual = normalizeConfigGeralGe4(current ?? undefined);
    const next = {
      organization_id: authz.org.orgId,
      empresa_grafica_json: parsed.data.empresa_grafica_json ?? atual.empresa_grafica_json,
      orcamento_config_json: parsed.data.orcamento_config_json ?? atual.orcamento_config_json,
      feriados_json: parsed.data.feriados_json ?? atual.feriados_json,
      os_estoque_fin_config_json:
        parsed.data.os_estoque_fin_config_json ?? atual.os_estoque_fin_config_json,
      updated_at: new Date().toISOString(),
    };

    const { error: upsertErr } = await supabase
      .from("mg_config_financeira")
      .upsert(next, { onConflict: "organization_id" });

    if (upsertErr) throw upsertErr;

    void audit({
      action: "mg.rkw_updated",
      actorUserId: authz.user.id,
      organizationId: authz.org.orgId,
      resourceType: "mg_config_financeira",
      resourceId: authz.org.orgId,
      requestId,
      metadata: { tipo: "config_geral_ge4", sections: Object.keys(parsed.data) },
    });

    return ok(normalizeConfigGeralGe4(next), { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao salvar Configurações Gerais da Gráfica.");
  }
}
