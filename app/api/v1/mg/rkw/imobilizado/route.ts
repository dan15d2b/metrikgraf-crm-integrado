import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ImobPayloadSchema = z.object({
  codigo: z.string().trim().max(40).default(""),
  nome: z.string().trim().min(2, "Nome do bem é obrigatório").max(180),
  categoria: z.string().trim().max(80).default("equipamento"),
  centro_custo_id: z.string().uuid().nullable().optional().default(null),
  maquina_id: z.string().uuid().nullable().optional().default(null),
  valor_reposicao: z.number().finite().min(0).default(0),
  vida_util_meses: z.number().int().min(1).max(600).default(60),
  valor_residual: z.number().finite().min(0).default(0),
  observacoes: z.string().trim().max(500).default(""),
});

const PostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    id: z.string().uuid().optional(),
    payload: ImobPayloadSchema,
  }),
  z.object({
    action: z.literal("delete"),
    id: z.string().uuid(),
  }),
]);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw_imobilizado" });
  if (!authz.ok) return authz.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mg_rkw_imobilizado")
    .select("*")
    .eq("organization_id", authz.org.orgId)
    .eq("ativo", true)
    .order("valor_reposicao", { ascending: false });
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205" || /does not exist/i.test(error.message ?? "");
    return fail(
      missing ? "rkw_imobilizado_table_missing" : "rkw_imobilizado_load_error",
      missing
        ? "Tabela de imobilizado do RKW ainda não foi criada no banco. Atualize o servidor para aplicar o schema mais recente."
        : error.message,
      missing ? 503 : 500,
      { requestId },
    );
  }
  return ok({ bens: data ?? [] }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw_imobilizado" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_failed", parsed.error.issues[0]?.message ?? "Dados inválidos", 400, { requestId });
  }

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  if (parsed.data.action === "delete") {
    const { error } = await supabase
      .from("mg_rkw_imobilizado")
      .update({ ativo: false, updated_at: new Date().toISOString() })
      .eq("organization_id", orgId)
      .eq("id", parsed.data.id);
    if (error) return fail("rkw_imob_delete_error", error.message, 500, { requestId });
    void audit({
      action: "mg.rkw_updated",
      actorUserId: authz.user.id,
      organizationId: orgId,
      resourceType: "mg_rkw_imobilizado",
      resourceId: parsed.data.id,
      requestId,
      metadata: { tipo: "imobilizado", operacao: "delete" },
    });
    return ok({ deleted: true }, { requestId });
  }

  const p = parsed.data.payload;
  const depMensal = Math.round(((Math.max(0, p.valor_reposicao - p.valor_residual)) / Math.max(1, p.vida_util_meses)) * 100) / 100;
  const row = {
    organization_id: orgId,
    codigo: p.codigo,
    nome: p.nome,
    categoria: p.categoria,
    centro_custo_id: p.centro_custo_id,
    maquina_id: p.maquina_id,
    valor_reposicao: p.valor_reposicao,
    vida_util_meses: p.vida_util_meses,
    valor_residual: p.valor_residual,
    depreciacao_mensal: depMensal,
    observacoes: p.observacoes,
    ativo: true,
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("mg_rkw_imobilizado")
      .update(row)
      .eq("organization_id", orgId)
      .eq("id", parsed.data.id)
      .select("*")
      .single();
    if (error) return fail("rkw_imob_update_error", error.message, 500, { requestId });
    void audit({
      action: "mg.rkw_updated",
      actorUserId: authz.user.id,
      organizationId: orgId,
      resourceType: "mg_rkw_imobilizado",
      resourceId: parsed.data.id,
      requestId,
      metadata: { tipo: "imobilizado", operacao: "update", nome: p.nome },
    });
    return ok({ bem: data }, { requestId });
  }

  const { data, error } = await supabase
    .from("mg_rkw_imobilizado")
    .insert(row)
    .select("*")
    .single();
  if (error) return fail("rkw_imob_insert_error", error.message, 500, { requestId });
  void audit({
    action: "mg.rkw_updated",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "mg_rkw_imobilizado",
    resourceId: String(data?.id ?? ""),
    requestId,
    metadata: { tipo: "imobilizado", operacao: "create", nome: p.nome },
  });
  return ok({ bem: data }, { status: 201, requestId });
}
