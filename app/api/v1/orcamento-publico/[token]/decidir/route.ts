import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { decidirOrcamentoPublicoPorToken } from "@/lib/metrikgraf/orcamentos/publicApproval";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const decidirBodySchema = z.object({
  action: z.enum(["aprovar", "pedir_ajuste"]),
  nomeCliente: z.string().trim().max(120).optional().nullable(),
  comentario: z.string().trim().max(1000).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { token } = await params;

  if (!token || typeof token !== "string") {
    return fail("validation_failed", "Token de orçamento não informado.", 400, { requestId });
  }

  const body = await req.json().catch(() => null);
  const parsed = decidirBodySchema.safeParse(body);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      "Ação inválida. Escolha aprovar ou pedir ajuste.",
      422,
      { requestId, details: parsed.error.flatten() },
    );
  }

  try {
    const admin = createAdminClient();
    const result = await decidirOrcamentoPublicoPorToken(admin, {
      token,
      action: parsed.data.action,
      nomeCliente: parsed.data.nomeCliente,
      comentario: parsed.data.comentario,
      requestId,
    });

    if (!result.ok) {
      const statusHttp =
        result.code === "not_found"
          ? 404
          : result.code === "already_decided"
            ? 409
            : result.code === "validation_failed"
              ? 422
              : 500;
      return fail(result.code, result.message, statusHttp, { requestId });
    }

    return ok(result, { requestId });
  } catch {
    return fail(
      "internal_error",
      "Erro ao registrar sua resposta. Tente novamente em alguns instantes.",
      500,
      { requestId },
    );
  }
}
