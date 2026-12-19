import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  gerarTokenPublicoOs,
  montarUrlAcompanhamentoOs,
} from "@/lib/metrikgraf/ordens-servico/publicToken";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_ordens_servico" });
  if (!authz.ok) return authz.response;

  const { id } = await params;
  const supabase = await createClient();
  const { data: osRow } = await supabase
    .from("mg_ordens_servico")
    .select("id, codigo_exibicao")
    .eq("organization_id", authz.org.orgId)
    .eq("id", id)
    .maybeSingle();

  if (!osRow) {
    return fail("not_found", "Ordem de Serviço não encontrada.", 404, { requestId });
  }

  const token = gerarTokenPublicoOs(id);
  const url = montarUrlAcompanhamentoOs(id, req.nextUrl.origin);

  return ok(
    {
      os_id: id,
      codigo_exibicao: (osRow as { codigo_exibicao?: string }).codigo_exibicao ?? "",
      token,
      url,
    },
    { requestId },
  );
}
