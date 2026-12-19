import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { lerCorpoComTeto } from "@/lib/api/corpo-com-teto";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const MAX_DOCS_PER_PRODUCT = 5;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

interface CatalogDocItem {
  path: string;
  nome: string;
  tamanho_bytes?: number;
}

function parseCfg(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function parseDocs(cfg: Record<string, unknown>): CatalogDocItem[] {
  if (!Array.isArray(cfg.documentos)) return [];
  return cfg.documentos.filter(
    (d): d is CatalogDocItem =>
      Boolean(d) &&
      typeof d === "object" &&
      typeof (d as { path?: unknown }).path === "string" &&
      typeof (d as { nome?: unknown }).nome === "string",
  );
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "catalog_products" });
  if (!authz.ok) return authz.response;

  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const orgId = authz.org.orgId;
  const { id } = await params;

  const supabase = await createClient();
  const { data: prod } = await supabase
    .from("catalog_products")
    .select("id, config_tecnica_grafica")
    .eq("organization_id", orgId)
    .eq("id", id)
    .maybeSingle();

  if (!prod) {
    return fail("not_found", t("Produto não encontrado."), 404, { requestId });
  }

  const cfg = parseCfg((prod as { config_tecnica_grafica?: unknown }).config_tecnica_grafica);
  const docs = parseDocs(cfg);
  if (docs.length >= MAX_DOCS_PER_PRODUCT) {
    return fail("validation_failed", t("Cada produto aceita no máximo 5 documentos."), 422, {
      requestId,
    });
  }

  const corpo = await lerCorpoComTeto(req, MAX_DOC_BYTES + 1_048_576, {
    requestId,
    idioma: authz.user.idioma,
    acimaDoTeto: t("O documento precisa ter até 10 MB."),
  });
  if (!corpo.ok) return corpo.response;

  const form = await corpo.corpo.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return fail("validation_failed", t("Campo 'file' (multipart) obrigatório."), 422, { requestId });
  }
  if (file.size <= 0 || file.size > MAX_DOC_BYTES) {
    return fail("validation_failed", t("O documento precisa ter até 10 MB."), 422, { requestId });
  }

  const mime = file.type || "application/pdf";
  if (!ALLOWED_MIME.has(mime)) {
    return fail("validation_failed", t("Envie um PDF ou imagem (JPG/PNG/WebP)."), 422, {
      requestId,
    });
  }

  const ext =
    mime === "application/pdf"
      ? "pdf"
      : mime === "image/png"
        ? "png"
        : mime === "image/webp"
          ? "webp"
          : "jpg";
  const storagePath = `${orgId}/catalog-docs/${id}/${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminClient();
  const { error: uploadErr } = await admin.storage
    .from("whatsapp-media")
    .upload(storagePath, buffer, { contentType: mime, upsert: false });

  if (uploadErr) {
    return fail("internal_error", `Falha ao salvar documento: ${uploadErr.message}`, 500, {
      requestId,
    });
  }

  const nextDocs: CatalogDocItem[] = [
    ...docs,
    {
      path: storagePath,
      nome: (file.name || `documento.${ext}`).slice(0, 180),
      tamanho_bytes: file.size,
    },
  ];

  const { error: updErr } = await supabase
    .from("catalog_products")
    .update({
      config_tecnica_grafica: {
        ...cfg,
        documentos: nextDocs,
      },
    })
    .eq("organization_id", orgId)
    .eq("id", id);

  if (updErr) {
    await admin.storage.from("whatsapp-media").remove([storagePath]).catch(() => undefined);
    return fail("internal_error", updErr.message, 500, { requestId });
  }

  await audit({
    action: "catalog.document_added",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "catalog_product",
    resourceId: id,
    requestId,
    metadata: { nome: file.name, path: storagePath },
  });

  return ok({ documentos: nextDocs }, { requestId, status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "catalog_products" });
  if (!authz.ok) return authz.response;

  const orgId = authz.org.orgId;
  const { id } = await params;
  const targetPath = req.nextUrl.searchParams.get("path")?.trim() ?? "";
  const prefix = `${orgId}/catalog-docs/${id}/`;

  if (!targetPath || !targetPath.startsWith(prefix)) {
    return fail("validation_failed", "Caminho de documento inválido.", 422, { requestId });
  }

  const supabase = await createClient();
  const { data: prod } = await supabase
    .from("catalog_products")
    .select("id, config_tecnica_grafica")
    .eq("organization_id", orgId)
    .eq("id", id)
    .maybeSingle();

  if (!prod) {
    return fail("not_found", "Produto não encontrado.", 404, { requestId });
  }

  const cfg = parseCfg((prod as { config_tecnica_grafica?: unknown }).config_tecnica_grafica);
  const docs = parseDocs(cfg);
  const nextDocs = docs.filter((d) => d.path !== targetPath);

  await supabase
    .from("catalog_products")
    .update({
      config_tecnica_grafica: {
        ...cfg,
        documentos: nextDocs,
      },
    })
    .eq("organization_id", orgId)
    .eq("id", id);

  await createAdminClient()
    .storage.from("whatsapp-media")
    .remove([targetPath])
    .catch(() => undefined);

  await audit({
    action: "catalog.document_removed",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "catalog_product",
    resourceId: id,
    requestId,
    metadata: { path: targetPath },
  });

  return ok({ documentos: nextDocs }, { requestId });
}
