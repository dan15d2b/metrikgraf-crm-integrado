import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import { enviarOrcamentoWhatsAppEAvancar } from "@/lib/metrikgraf/integracao/whatsappOrcamento";
import { sePropostasDesligadas } from "@/lib/propostas/porta";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const paramsSchema = z.object({ id: z.string().uuid("ID de orçamento inválido.") });

type RouteCtx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const desligada = await sePropostasDesligadas(authz.org.orgId, requestId);
  if (desligada) return desligada;

  const parsedParams = paramsSchema.safeParse(await ctx.params);
  if (!parsedParams.success) {
    return fail("validation_failed", "ID de orçamento inválido.", 422, { requestId });
  }
  const orcamentoId = parsedParams.data.id;

  try {
    const supabase = await createClient();
    const admin = createAdminClient();
    const result = await enviarOrcamentoWhatsAppEAvancar(
      supabase,
      admin,
      {
        organizationId: authz.org.orgId,
        userId: authz.user.id,
        requestId,
        idioma: authz.user.idioma,
        appBaseUrl: req.nextUrl.origin,
      },
      orcamentoId,
    );

    return ok(result, { requestId });
  } catch (err) {
    return handleMgRepoError(
      err,
      requestId,
      "Erro ao enviar orçamento pelo WhatsApp.",
    );
  }
}
