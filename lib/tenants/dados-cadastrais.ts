/**
 * Os DADOS CADASTRAIS da organização — uma gravação só para as duas portas que
 * os editam: a tela de Configurações do próprio tenant (`updateTenant`) e a de
 * gestão de tenants do admin da plataforma (`PATCH /api/v1/admin/tenants/[id]`).
 *
 * Duas portas com duas cópias da regra divergiriam na primeira mudança — e a
 * regra aqui não é trivial: o país só entra se tiver PERFIL REVISADO (issue
 * #1033), porque é ele que decide qual lei o PDF de acesso do titular cita.
 *
 * A escrita vai pelo service role porque a única policy de escrita de
 * `organizations` é a do admin da plataforma (ver o comentário em
 * `app/actions/settings/updateTenant.ts`). Quem chama já decidiu a autorização.
 */
import { invalidarOrg } from "@/lib/auth/cache-curto";
import { paisesOferecidos } from "@/lib/legal/perfil-do-pais";
import type { TenantInput } from "@/lib/schemas/settings";
import type { createAdminClient } from "@/lib/supabase/admin";

export type ResultadoDaGravacao = { ok: true } | { ok: false; erro: string };

export async function gravarDadosCadastrais(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  dados: TenantInput,
): Promise<ResultadoDaGravacao> {
  const pais = dados.country ?? null;
  if (pais !== null && !paisesOferecidos().some((p) => p.codigo === pais)) {
    return { ok: false, erro: `País sem perfil revisado: ${pais}` };
  }

  const hasCompanyProfilePatch =
    dados.endereco !== undefined ||
    dados.localizacao_url !== undefined ||
    dados.horario_funcionamento !== undefined ||
    dados.telefone_comercial !== undefined;

  let mergedSettings: Record<string, unknown> | undefined;
  if (hasCompanyProfilePatch) {
    const { data: currentOrg } = await admin
      .from("organizations")
      .select("settings")
      .eq("id", orgId)
      .maybeSingle();
    const prevSettings =
      currentOrg &&
      typeof (currentOrg as { settings?: unknown }).settings === "object" &&
      (currentOrg as { settings?: unknown }).settings !== null &&
      !Array.isArray((currentOrg as { settings?: unknown }).settings)
        ? ((currentOrg as { settings: Record<string, unknown> }).settings)
        : {};
    const prevCompanyProfile =
      typeof prevSettings.company_profile === "object" &&
      prevSettings.company_profile !== null &&
      !Array.isArray(prevSettings.company_profile)
        ? (prevSettings.company_profile as Record<string, unknown>)
        : {};
    mergedSettings = {
      ...prevSettings,
      company_profile: {
        ...prevCompanyProfile,
        ...(dados.endereco !== undefined ? { endereco: dados.endereco } : {}),
        ...(dados.localizacao_url !== undefined ? { localizacao_url: dados.localizacao_url } : {}),
        ...(dados.horario_funcionamento !== undefined
          ? { horario_funcionamento: dados.horario_funcionamento }
          : {}),
        ...(dados.telefone_comercial !== undefined
          ? { telefone_comercial: dados.telefone_comercial }
          : {}),
      },
    };
  }

  const { error } = await admin
    .from("organizations")
    .update({
      display_name: dados.display_name,
      legal_name: dados.legal_name,
      cnpj: dados.cnpj ?? null,
      country: pais,
      timezone: dados.timezone,
      locale: dados.locale,
      currency: dados.currency,
      media_retention_days: dados.media_retention_days,
      media_retention_enforced: dados.media_retention_enforced,
      dpo_email: dados.dpo_email ?? null,
      privacy_policy_url: dados.privacy_policy_url ?? null,
      ...(mergedSettings !== undefined ? { settings: mergedSettings } : {}),
    })
    .eq("id", orgId);
  // #3696: nome, idioma, fuso, moeda e país viajam no snapshot de cada membro.
  // Aqui, e não em quem chama: a tela do tenant e a gestão da plataforma passam por este ponto.
  invalidarOrg(orgId);
  if (error) {
    // CNPJ é único na instalação: dois tenants com o mesmo documento é erro de
    // cadastro, e a mensagem precisa dizer isso em vez do texto do Postgres.
    if (error.code === "23505") return { ok: false, erro: "cnpj_em_uso" };
    return { ok: false, erro: error.message };
  }
  return { ok: true };
}
