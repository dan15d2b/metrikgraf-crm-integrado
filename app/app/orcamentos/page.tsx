import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OrcamentosWorkspaceView } from "@/components/metrikgraf/orcamentos/OrcamentosWorkspaceView";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import {
  podeVerCustosMargem,
  resolvePapelVisibilidade,
} from "@/lib/metrikgraf/orcamentos/visibilidade";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orçamentos" };

export default async function OrcamentosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");

  const isBypassPlatform = user.is_platform_admin && !user.support;
  if (!isBypassPlatform && !roleAtLeast(activeOrg.role, "agent")) {
    redirect("/403");
  }

  const visRole = resolvePapelVisibilidade({
    role: activeOrg.role,
    isPlatformAdmin: user.is_platform_admin,
    support: Boolean(user.support),
  });
  const podeVerCustos = podeVerCustosMargem(visRole);

  const sp = await searchParams;
  const pickStr = (k: string): string | undefined => {
    const v = sp[k];
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };

  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Orçamentos")}</h1>
        <p className="text-sm text-muted-foreground">
          {podeVerCustos
            ? t("Orçamentos técnicos com nesting 2D, consumo de substrato, RKW e margem.")
            : t("Orçamentos técnicos integrados com catálogo, imposição 2D e geração de propostas no CRM.")}
        </p>
      </header>

      <OrcamentosWorkspaceView
        podeVerCustos={podeVerCustos}
        usuarioNome={user.full_name?.trim() || user.email}
        initialParams={{
          leadId: pickStr("leadId") ?? pickStr("lead_id"),
          contactId: pickStr("contactId") ?? pickStr("contact_id"),
          conversationId: pickStr("conversationId") ?? pickStr("conversation_id"),
          orcamentoId: pickStr("orcamentoId") ?? pickStr("id"),
          clienteNome: pickStr("clienteNome"),
          clienteEmail: pickStr("clienteEmail"),
          assunto: pickStr("assunto"),
        }}
      />
    </div>
  );
}
