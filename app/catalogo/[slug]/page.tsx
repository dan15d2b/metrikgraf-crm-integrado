import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  VitrineCatalogoClient,
  type PublicCatalogProduct,
} from "@/components/catalogo/VitrineCatalogoClient";
import { BUCKET_DAS_FOTOS, fotoPertenceAoProduto } from "@/lib/catalogo/fotos";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import { marcaDaOrganizacaoParaPdf } from "@/lib/propostas/marca-da-organizacao-para-pdf";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catálogo de Produtos",
  description: "Veja os produtos, fotos, modelos e solicite orçamento pelo WhatsApp.",
};

export default async function CatalogoPublicoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const trimmed = slug.trim();
  if (!trimmed) notFound();

  const admin = createAdminClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);

  const orgQuery = admin
    .from("organizations")
    .select("id, slug, display_name, legal_name, settings, status");

  const { data: orgRow } = await (isUuid ? orgQuery.eq("id", trimmed) : orgQuery.eq("slug", trimmed))
    .maybeSingle();

  if (!orgRow || (orgRow as { status?: string }).status === "suspended") {
    notFound();
  }

  const org = orgRow as {
    id: string;
    slug: string | null;
    display_name: string | null;
    legal_name: string | null;
    settings: Record<string, unknown> | null;
  };

  const [{ data: prodRows }, configFin, marca] = await Promise.all([
    admin
      .from("catalog_products")
      .select("id, codigo, nome, descricao, categoria, preco_cents, moeda, fotos, config_tecnica_grafica")
      .eq("organization_id", org.id)
      .eq("ativo", true)
      .order("categoria", { ascending: true })
      .order("nome", { ascending: true })
      .limit(300),
    obterConfigFinanceiraOrg(admin, org.id).catch(() => null),
    marcaDaOrganizacaoParaPdf(admin, org.id).catch(() => ({
      appName: null,
      accentHex: null,
      logoUrl: null,
    })),
  ]);

  const rawProds = ((prodRows ?? []) as Array<{
    id: string;
    codigo: string;
    nome: string;
    descricao: string | null;
    categoria: string | null;
    preco_cents: number;
    moeda: string;
    fotos: string[] | null;
    config_tecnica_grafica: Record<string, unknown> | null;
  }>).filter((p) => p.config_tecnica_grafica?.visivel_catalogo_publico !== false);

  const photoPaths = rawProds.flatMap((p) =>
    (p.fotos ?? []).filter((c) => fotoPertenceAoProduto(c, org.id, p.id)),
  );
  const docPaths = rawProds.flatMap((p) => {
    const docs = Array.isArray(p.config_tecnica_grafica?.documentos)
      ? (p.config_tecnica_grafica!.documentos as Array<{ path?: string }>)
      : [];
    const prefix = `${org.id}/catalog-docs/${p.id}/`;
    return docs
      .map((d) => d.path)
      .filter((path): path is string => typeof path === "string" && path.startsWith(prefix));
  });

  const photoMap: Record<string, string> = {};
  if (photoPaths.length > 0) {
    const { data: signedPhotos } = await admin.storage
      .from(BUCKET_DAS_FOTOS)
      .createSignedUrls(photoPaths, 3600);
    for (const item of signedPhotos ?? []) {
      if (item.path && item.signedUrl) photoMap[item.path] = item.signedUrl;
    }
  }

  const docMap: Record<string, string> = {};
  if (docPaths.length > 0) {
    const { data: signedDocs } = await admin.storage
      .from("whatsapp-media")
      .createSignedUrls(docPaths, 3600);
    for (const item of signedDocs ?? []) {
      if (item.path && item.signedUrl) docMap[item.path] = item.signedUrl;
    }
  }

  const produtos: PublicCatalogProduct[] = rawProds.map((p) => {
    const prefix = `${org.id}/catalog-docs/${p.id}/`;
    const rawDocs = Array.isArray(p.config_tecnica_grafica?.documentos)
      ? (p.config_tecnica_grafica!.documentos as Array<{ path?: string; nome?: string }>)
      : [];
    return {
      id: p.id,
      codigo: p.codigo,
      nome: p.nome,
      descricao: p.descricao,
      categoria: p.categoria,
      preco_cents: p.preco_cents,
      moeda: p.moeda || "BRL",
      fotosUrls: (p.fotos ?? [])
        .map((c) => photoMap[c])
        .filter((u): u is string => Boolean(u)),
      documentos: rawDocs
        .filter((d) => typeof d.path === "string" && d.path.startsWith(prefix) && docMap[d.path])
        .map((d) => ({
          nome: d.nome || "Documento.pdf",
          url: docMap[d.path!]!,
        })),
    };
  });

  const cp =
    org.settings &&
    typeof org.settings.company_profile === "object" &&
    org.settings.company_profile !== null
      ? (org.settings.company_profile as Record<string, unknown>)
      : {};
  const emp = configFin?.empresa_grafica_json;
  const whatsappRaw =
    (typeof cp.telefone_comercial === "string" && cp.telefone_comercial.trim()) ||
    emp?.whatsapp ||
    emp?.telefone ||
    null;

  return (
    <VitrineCatalogoClient
      empresa={{
        nome: emp?.nome_fantasia || org.display_name || org.legal_name || marca.appName || "Catálogo",
        logoUrl: marca.logoUrl ?? (emp?.logo_url || null),
        accentHex:
          marca.accentHex && /^#[0-9a-fA-F]{6}$/.test(marca.accentHex)
            ? marca.accentHex
            : "#0f172a",
        endereco:
          (typeof cp.endereco === "string" && cp.endereco.trim()) ||
          (emp ? formatEmpresaEnderecoCompleto(emp) : null) ||
          null,
        localizacaoUrl:
          (typeof cp.localizacao_url === "string" && cp.localizacao_url.trim()) ||
          emp?.localizacao_url ||
          null,
        horario:
          (typeof cp.horario_funcionamento === "string" && cp.horario_funcionamento.trim()) ||
          emp?.horario_funcionamento ||
          null,
        whatsappDigits: whatsappRaw ? whatsappRaw.replace(/\D/g, "") : null,
        whatsappDisplay: whatsappRaw,
      }}
      produtos={produtos}
    />
  );
}
