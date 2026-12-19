import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { BUCKET_DAS_FOTOS, fotoPertenceAoProduto } from "@/lib/catalogo/fotos";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { formatCents } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const sendCatalogSchema = z.object({
  productId: z.string().uuid().optional(),
  sendCatalogLinkOnly: z.boolean().optional().default(false),
  includePhoto: z.boolean().optional().default(true),
  includeDocumentPath: z.string().max(300).nullable().optional(),
  includeCatalogLink: z.boolean().optional().default(true),
  customCaption: z.string().trim().max(1500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "conversations" });
  if (!authz.ok) return authz.response;

  const orgId = authz.org.orgId;
  const { id: conversationId } = await params;

  const body = await req.json().catch(() => null);
  const parsed = sendCatalogSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_failed", "Parâmetros inválidos para envio do catálogo.", 422, {
      requestId,
    });
  }

  const d = parsed.data;
  if (!d.sendCatalogLinkOnly && !d.productId) {
    return fail("validation_failed", "Selecione um produto ou o link do catálogo completo.", 422, {
      requestId,
    });
  }

  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("conversations")
    .select("id")
    .eq("organization_id", orgId)
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv) {
    return fail("not_found", "Conversa não encontrada.", 404, { requestId });
  }

  const admin = createAdminClient();
  const { data: orgRow } = await admin
    .from("organizations")
    .select("id, slug, display_name")
    .eq("id", orgId)
    .maybeSingle();

  const orgSlug =
    typeof (orgRow as { slug?: unknown } | null)?.slug === "string" &&
    (orgRow as { slug: string }).slug.trim()
      ? (orgRow as { slug: string }).slug.trim()
      : orgId;
  const origin = req.nextUrl.origin;
  const catalogUrl = `${origin}/catalogo/${encodeURIComponent(orgSlug)}`;

  const handlerCtx: HandlerCtx = {
    organization_id: orgId,
    actor: { type: "user", id: authz.user.id },
    requestId,
    idioma: authz.user.idioma,
  };

  if (d.sendCatalogLinkOnly) {
    const orgName =
      typeof (orgRow as { display_name?: unknown } | null)?.display_name === "string"
        ? (orgRow as { display_name: string }).display_name
        : "nosso catálogo";
    const textBody =
      d.customCaption?.trim() ||
      `Confira o catálogo de produtos de *${orgName}* com fotos, modelos e opções:\n${catalogUrl}`;

    const sent = await sendMessageHandler(admin, handlerCtx, {
      conversation_id: conversationId,
      type: "text",
      body: textBody,
      metadata: { source: "catalog_link_share", catalog_url: catalogUrl },
    });

    await audit({
      action: "catalog.shared_in_conversation",
      actorUserId: authz.user.id,
      organizationId: orgId,
      resourceType: "conversation",
      resourceId: conversationId,
      requestId,
      metadata: { mode: "catalog_link_only", message_id: sent.id },
    });

    return ok({ messageId: sent.id, catalogUrl }, { requestId, status: 201 });
  }

  const { data: prodRow } = await supabase
    .from("catalog_products")
    .select("id, codigo, nome, descricao, categoria, preco_cents, moeda, fotos, config_tecnica_grafica")
    .eq("organization_id", orgId)
    .eq("id", d.productId!)
    .maybeSingle();

  if (!prodRow) {
    return fail("not_found", "Produto não encontrado no catálogo.", 404, { requestId });
  }

  const prod = prodRow as {
    id: string;
    codigo: string;
    nome: string;
    descricao: string | null;
    categoria: string | null;
    preco_cents: number;
    moeda: string;
    fotos: string[] | null;
    config_tecnica_grafica: Record<string, unknown> | null;
  };

  const precoFmt =
    prod.preco_cents > 0 ? formatCents(prod.preco_cents, prod.moeda) : "Sob consulta";

  const captionLines = [
    `*${prod.nome}*${prod.categoria ? ` (${prod.categoria})` : ""}`,
    prod.descricao?.trim() || null,
    `💰 Referência: *${precoFmt}*`,
    d.customCaption?.trim() || null,
    d.includeCatalogLink ? `📖 Ver catálogo completo: ${catalogUrl}` : null,
  ].filter(Boolean);
  const caption = captionLines.join("\n");

  const coverPath = (prod.fotos ?? []).find((c) => fotoPertenceAoProduto(c, orgId, prod.id));
  let primarySentId: string | null = null;

  if (d.includePhoto && coverPath) {
    const { data: photoBlob } = await admin.storage.from(BUCKET_DAS_FOTOS).download(coverPath);
    if (photoBlob) {
      const ext = coverPath.split(".").pop()?.toLowerCase() || "jpg";
      const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
      const buf = Buffer.from(await photoBlob.arrayBuffer());
      const destPath = `${orgId}/${conversationId}/catalog-${randomUUID()}.${ext}`;
      const { error: upErr } = await admin.storage
        .from("whatsapp-media")
        .upload(destPath, buf, { contentType: mime, upsert: false });

      if (!upErr) {
        const sentImg = await sendMessageHandler(admin, handlerCtx, {
          conversation_id: conversationId,
          type: "image",
          body: caption,
          media_storage_path: destPath,
          media_mime: mime,
          media_size_bytes: buf.length,
          metadata: {
            source: "catalog_product_share",
            product_id: prod.id,
            product_code: prod.codigo,
          },
        });
        primarySentId = sentImg.id;
      }
    }
  }

  if (!primarySentId) {
    const sentTxt = await sendMessageHandler(admin, handlerCtx, {
      conversation_id: conversationId,
      type: "text",
      body: caption,
      metadata: {
        source: "catalog_product_share",
        product_id: prod.id,
        product_code: prod.codigo,
      },
    });
    primarySentId = sentTxt.id;
  }

  let docSentId: string | null = null;
  if (d.includeDocumentPath) {
    const expectedPrefix = `${orgId}/catalog-docs/${prod.id}/`;
    const docs = Array.isArray(prod.config_tecnica_grafica?.documentos)
      ? (prod.config_tecnica_grafica!.documentos as Array<{ path?: string; nome?: string; tamanho_bytes?: number }>)
      : [];
    const matchedDoc = docs.find(
      (doc) =>
        typeof doc.path === "string" &&
        doc.path === d.includeDocumentPath &&
        doc.path.startsWith(expectedPrefix),
    );
    if (matchedDoc && matchedDoc.path) {
      const ext = matchedDoc.path.split(".").pop()?.toLowerCase() || "pdf";
      const mime =
        ext === "pdf"
          ? "application/pdf"
          : ext === "png"
            ? "image/png"
            : ext === "webp"
              ? "image/webp"
              : "image/jpeg";
      const sentDoc = await sendMessageHandler(admin, handlerCtx, {
        conversation_id: conversationId,
        type: mime === "application/pdf" ? "document" : "image",
        body: matchedDoc.nome ?? `${prod.nome}.pdf`,
        media_storage_path: matchedDoc.path,
        media_mime: mime,
        media_size_bytes: matchedDoc.tamanho_bytes,
        metadata: {
          filename: matchedDoc.nome ?? `${prod.nome}.${ext}`,
          source: "catalog_document_share",
          product_id: prod.id,
        },
      });
      docSentId = sentDoc.id;
    }
  }

  await audit({
    action: "catalog.shared_in_conversation",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "conversation",
    resourceId: conversationId,
    requestId,
    metadata: {
      product_id: prod.id,
      message_id: primarySentId,
      document_message_id: docSentId,
    },
  });

  return ok(
    { messageId: primarySentId, documentMessageId: docSentId, catalogUrl },
    { requestId, status: 201 },
  );
}
