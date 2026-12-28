import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/wrappers";
import { carregarOrcamentoPublicoPorToken } from "@/lib/metrikgraf/orcamentos/publicApproval";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const { token } = await params;

  if (!token || typeof token !== "string") {
    return fail("validation_failed", "Token de orçamento não informado.", 400, { requestId });
  }

  try {
    const admin = createAdminClient();
    const view = await carregarOrcamentoPublicoPorToken(admin, token);
    if (!view) {
      return fail("not_found", "Orçamento não encontrado ou link inválido.", 404, { requestId });
    }
    return ok(view, { requestId });
  } catch {
    return fail("internal_error", "Não foi possível carregar o orçamento agora.", 500, {
      requestId,
    });
  }
}
