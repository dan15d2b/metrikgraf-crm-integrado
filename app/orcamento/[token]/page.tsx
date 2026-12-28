import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrcamentoPublicoClient } from "@/components/metrikgraf/orcamentos/OrcamentoPublicoClient";
import { carregarOrcamentoPublicoPorToken } from "@/lib/metrikgraf/orcamentos/publicApproval";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const admin = createAdminClient();
  const data = await carregarOrcamentoPublicoPorToken(admin, token).catch(() => null);
  if (!data) {
    return { title: "Orçamento" };
  }
  return {
    title: `Orçamento #${data.orcamento.codigoExibicao} • ${data.empresa.nomeFantasia}`,
    description: `Confira e aprove o orçamento #${data.orcamento.codigoExibicao} de ${data.empresa.nomeFantasia}.`,
  };
}

export default async function OrcamentoPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();
  const data = await carregarOrcamentoPublicoPorToken(admin, token);
  if (!data) notFound();

  return <OrcamentoPublicoClient token={token} initialData={data} />;
}
