import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  gerarTokenPublicoOrcamento,
  montarUrlPublicaOrcamento,
} from "@/lib/metrikgraf/orcamentos/publicToken";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const paramsSchema = z.object({ id: z.string().uuid("ID de orçamento inválido.") });

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return fail("validation_failed", "ID de orçamento inválido.", 422, { requestId });
  }
  const id = parsed.data.id;

  const supabase = await createClient();
  const { data: orcRow } = await supabase
    .from("mg_orcamentos")
    .select("id, codigo_exibicao")
    .eq("organization_id", authz.org.orgId)
    .eq("id", id)
    .eq("ativo", true)
    .maybeSingle();

  if (!orcRow) {
    return fail("not_found", "Orçamento não encontrado.", 404, { requestId });
  }

  const token = gerarTokenPublicoOrcamento(id);
  const url = montarUrlPublicaOrcamento(id, req.nextUrl.origin);

  return ok(
    {
      orcamento_id: id,
      codigo_exibicao: String((orcRow as { codigo_exibicao?: string }).codigo_exibicao ?? ""),
      token,
      url,
    },
    { requestId },
  );
}
