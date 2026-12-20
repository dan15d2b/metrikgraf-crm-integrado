import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { traduzir } from "@/lib/i18n/dicionario";
import { marcaDaInstalacao } from "@/lib/branding/instalacao";
import { marcaDaOrganizacaoDeSettings } from "@/lib/branding/organizacao";
import { dominioDeEndereco } from "@/lib/email/dominio-de-envio";
import { estadoDaContaResend } from "@/lib/email/resend-da-organizacao";
import { env } from "@/lib/env";
import { alineasDoArt15Visiveis, art15DoControlador } from "@/lib/legal/art15";
import { perfilDoPais } from "@/lib/legal/perfil-do-pais";
import { moedaServidaOu } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DominioDeEnvio } from "../marca/_dominio-de-envio";
import { FormularioDaMarcaDaOrganizacao } from "../marca/_form";
import { Art15Form } from "./_art15";
import { CatalogoDaEmpresaForm } from "./_catalogo";
import { ZonaDePerigoDaOrganizacao } from "./_danger-zone";
import { InboxDaEmpresaForm } from "./_inbox";
import { TenantForm } from "./_form";
import { InterfaceDaEmpresaForm } from "./_interface";
import { camposDoNegocioDosFunis } from "@/lib/leads/compras-do-contato";
import { capacidadesLigadas } from "@/lib/organizacao/capacidades";

export const dynamic = "force-dynamic";

interface OrgRow {
  display_name: string;
  legal_name: string;
  cnpj: string | null;
  country: string | null;
  timezone: string;
  locale: string;
  currency: string;
  media_retention_days: number;
  media_retention_enforced: boolean;
  dpo_email: string | null;
  privacy_policy_url: string | null;
  /** Portas escolhidas pela EMPRESA (issue #1341). Opaco aqui: quem lê é `lerInterface`. */
  interface_settings: unknown;
  /** `settings` inteiro é lido aqui; para o cliente vai SÓ o bloco `art15`. */
  settings: unknown;
}

export default async function TenantSettingsPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  if (!(user.is_platform_admin && !user.support) && ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("organizations")
    .select(
      "display_name, legal_name, cnpj, country, timezone, locale, currency, media_retention_days, media_retention_enforced, dpo_email, privacy_policy_url, interface_settings, settings",
    )
    .eq("id", activeOrg.orgId)
    .maybeSingle();

  // Os campos do NEGÓCIO dos funis — a lista que a empresa escolhe para a linha
  // de "Últimas compras" (issue #3179). Leitura só de apresentação; a RLS decide
  // o que aparece. Vazia quando não há funil com campos.
  const { data: funis } = await supabase
    .from("crm_pipelines")
    .select("settings")
    .eq("organization_id", activeOrg.orgId);
  const camposDeCompra = camposDoNegocioDosFunis(funis ?? []);

  const row = (data ?? null) as OrgRow | null;
  const orgSettings =
    row?.settings && typeof row.settings === "object" && !Array.isArray(row.settings)
      ? (row.settings as Record<string, unknown>)
      : {};
  const companyProfile =
    orgSettings.company_profile &&
    typeof orgSettings.company_profile === "object" &&
    !Array.isArray(orgSettings.company_profile)
      ? (orgSettings.company_profile as Record<string, unknown>)
      : {};
  const idioma = user.idioma;
  // O bloco lido pela MESMA função que o relatório lê (`art15DoControlador`):
  // o que a tela mostra é o que o PDF vai imprimir, inclusive o `null` de quem
  // deixou a alínea em branco.
  const alineas = row ? art15DoControlador(row.settings) : null;
  const gravadaMarca = marcaDaOrganizacaoDeSettings(row?.settings ?? null);
  const linhaInstalacao = await marcaDaInstalacao();
  const perfilPais = perfilDoPais(row?.country);
  let contaResend: Awaited<ReturnType<typeof estadoDaContaResend>> = null;
  let contaIndisponivel = false;
  try {
    contaResend = await estadoDaContaResend(createAdminClient(), activeOrg.orgId);
  } catch {
    contaIndisponivel = true;
  }
  const dominioDoRemetente = dominioDeEndereco(contaResend?.from_email);

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {traduzir("Organização e Marca", idioma)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {traduzir(
            "Dados da empresa, identidade visual (nome, logo e cor), endereço, horário, CNPJ e LGPD.",
            idioma,
          )}
        </p>
      </header>
      {row && (
        <TenantForm
          initial={{
            display_name: row.display_name,
            legal_name: row.legal_name,
            cnpj: row.cnpj,
            // `null` na coluna é Brasil (migration 0277): o seletor não tem
            // opção vazia, então o país padrão aparece EXPLÍCITO. Salvar sem
            // trocar nada grava `BR` onde estava `null` — mesmo país, mesma
            // lei, mesmo calendário; o que muda é a linha deixar de depender
            // do default implícito.
            country: row.country ?? "BR",
            timezone: row.timezone,
            // `en-US` saiu da lista (nunca teve tradução). Uma linha antiga
            // com ele cai no padrão em vez de quebrar a tela.
            locale: normalizarIdioma(row.locale),
            currency: moedaServidaOu(row.currency),
            media_retention_days: row.media_retention_days,
            media_retention_enforced: row.media_retention_enforced,
            dpo_email: row.dpo_email,
            privacy_policy_url: row.privacy_policy_url,
            endereco: typeof companyProfile.endereco === "string" ? companyProfile.endereco : null,
            localizacao_url:
              typeof companyProfile.localizacao_url === "string"
                ? companyProfile.localizacao_url
                : null,
            horario_funcionamento:
              typeof companyProfile.horario_funcionamento === "string"
                ? companyProfile.horario_funcionamento
                : null,
            telefone_comercial:
              typeof companyProfile.telefone_comercial === "string"
                ? companyProfile.telefone_comercial
                : null,
          }}
        />
      )}
      {row && (
        <section id="marca" className="space-y-4 scroll-mt-6 border-t border-border pt-6">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              {traduzir("Identidade Visual & Marca", idioma)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {traduzir(
                "Personalize o nome exibido, logotipo, cor principal do sistema e o domínio de envio de e-mails da empresa.",
                idioma,
              )}
            </p>
          </div>
          <FormularioDaMarcaDaOrganizacao
            gravada={{
              app_name: gravadaMarca?.app_name ?? null,
              accent_hex: gravadaMarca?.accent_hex ?? null,
              accent_dark_hex: gravadaMarca?.accent_dark_hex ?? null,
              sidebar_color: gravadaMarca?.sidebar_color ?? null,
              sidebar_dark_color: gravadaMarca?.sidebar_dark_color ?? null,
              logo_path: gravadaMarca?.logo_path ?? null,
              logo_dark_path: gravadaMarca?.logo_dark_path ?? null,
              email_from_name: gravadaMarca?.email_from_name ?? null,
              email_reply_to: gravadaMarca?.email_reply_to ?? null,
            }}
            contaResend={{
              from_email: contaResend?.from_email ?? null,
              last4: contaResend?.api_key_last4 ?? null,
              indisponivel: contaIndisponivel,
            }}
            instalacao={{
              app_name: linhaInstalacao?.app_name ?? null,
              logo_url: linhaInstalacao?.logo_url ?? null,
              logo_path: linhaInstalacao?.logo_path ?? null,
              accent_hex: linhaInstalacao?.accent_hex ?? null,
              accent_dark_hex: linhaInstalacao?.accent_dark_hex ?? null,
            }}
            ambiente={{
              APP_NAME: env.APP_NAME,
              APP_LOGO_URL: env.APP_LOGO_URL,
              APP_ACCENT_HEX: env.APP_ACCENT_HEX,
            }}
            vocabulario={{
              lei: perfilPais.lei?.nome ?? null,
              rotuloNomeLegal: perfilPais.empresa.rotuloNomeLegal,
            }}
          />
          <DominioDeEnvio
            key={dominioDoRemetente ?? "sem-conta"}
            dominioInicial={dominioDoRemetente}
            contaIndisponivel={contaIndisponivel}
            idioma={idioma}
          />
        </section>
      )}
      {row && alineas && alineasDoArt15Visiveis(row.country) && (
        <Art15Form
          pais={row.country}
          initial={{
            finalidades: alineas.finalidades ?? "",
            destinatarios: alineas.destinatarios ?? "",
            prazo_conservacao: alineas.prazo_conservacao ?? "",
          }}
        />
      )}
      {row && (
        <InterfaceDaEmpresaForm
          initial={row.interface_settings}
          role={activeOrg.role}
          camposDeCompra={camposDeCompra}
        />
      )}
      {row && <InboxDaEmpresaForm initial={row.interface_settings} />}
      {row && (
        <CatalogoDaEmpresaForm
          inicial={capacidadesLigadas(row.settings, []).includes("apresentacao_do_catalogo")}
        />
      )}
      {row && <ZonaDePerigoDaOrganizacao displayName={row.display_name} />}
    </div>
  );
}
