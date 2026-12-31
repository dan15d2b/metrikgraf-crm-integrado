import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const FuncionarioPayloadSchema = z.object({
  codigo: z.string().trim().max(30).default(""),
  nome: z.string().trim().min(2, "Nome é obrigatório").max(160),
  cargo: z.string().trim().max(120).default(""),
  salario_bruto: z.number().finite().min(0).default(0),
  encargos_clt_pct: z.number().finite().min(0).max(200).default(32.2),
  vt_dia: z.number().finite().min(0).default(11),
  vr_dia: z.number().finite().min(0).default(26),
  dias_uteis_mes: z.number().int().min(1).max(31).default(22),
  beneficios_extras_mensal: z.number().finite().min(0).default(0),
  cc1_id: z.string().uuid().nullable().optional().default(null),
  cc1_pct: z.number().finite().min(0).max(100).default(100),
  cc2_id: z.string().uuid().nullable().optional().default(null),
  cc2_pct: z.number().finite().min(0).max(100).default(0),
  cc3_id: z.string().uuid().nullable().optional().default(null),
  cc3_pct: z.number().finite().min(0).max(100).default(0),
  observacoes: z.string().trim().max(500).default(""),
});

const PostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    id: z.string().uuid().optional(),
    payload: FuncionarioPayloadSchema,
  }),
  z.object({
    action: z.literal("delete"),
    id: z.string().uuid(),
  }),
]);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw_funcionarios" });
  if (!authz.ok) return authz.response;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mg_rkw_funcionarios")
    .select("*")
    .eq("organization_id", authz.org.orgId)
    .eq("ativo", true)
    .order("codigo", { ascending: true })
    .order("nome", { ascending: true });
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205" || /does not exist/i.test(error.message ?? "");
    return fail(
      missing ? "rkw_funcionarios_table_missing" : "rkw_funcionarios_load_error",
      missing
        ? "Tabela de funcionários do RKW ainda não foi criada no banco. Atualize o servidor para aplicar o schema mais recente."
        : error.message,
      missing ? 503 : 500,
      { requestId },
    );
  }
  return ok({ funcionarios: data ?? [] }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_rkw_funcionarios" });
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
      .from("mg_rkw_funcionarios")
      .update({ ativo: false, updated_at: new Date().toISOString() })
      .eq("organization_id", orgId)
      .eq("id", parsed.data.id);
    if (error) return fail("rkw_funcionario_delete_error", error.message, 500, { requestId });
    void audit({
      action: "mg.rkw_updated",
      actorUserId: authz.user.id,
      organizationId: orgId,
      resourceType: "mg_rkw_funcionarios",
      resourceId: parsed.data.id,
      requestId,
      metadata: { tipo: "funcionario", operacao: "delete" },
    });
    return ok({ deleted: true }, { requestId });
  }

  const p = parsed.data.payload;
  const row = {
    organization_id: orgId,
    codigo: p.codigo,
    nome: p.nome,
    cargo: p.cargo,
    salario_bruto: p.salario_bruto,
    encargos_clt_pct: p.encargos_clt_pct,
    vt_dia: p.vt_dia,
    vr_dia: p.vr_dia,
    dias_uteis_mes: p.dias_uteis_mes,
    beneficios_extras_mensal: p.beneficios_extras_mensal,
    cc1_id: p.cc1_id,
    cc1_pct: p.cc1_pct,
    cc2_id: p.cc2_id,
    cc2_pct: p.cc2_pct,
    cc3_id: p.cc3_id,
    cc3_pct: p.cc3_pct,
    observacoes: p.observacoes,
    ativo: true,
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("mg_rkw_funcionarios")
      .update(row)
      .eq("organization_id", orgId)
      .eq("id", parsed.data.id)
      .select("*")
      .single();
    if (error) return fail("rkw_funcionario_update_error", error.message, 500, { requestId });
    void audit({
      action: "mg.rkw_updated",
      actorUserId: authz.user.id,
      organizationId: orgId,
      resourceType: "mg_rkw_funcionarios",
      resourceId: parsed.data.id,
      requestId,
      metadata: { tipo: "funcionario", operacao: "update", nome: p.nome },
    });
    return ok({ funcionario: data }, { requestId });
  }

  const { data, error } = await supabase
    .from("mg_rkw_funcionarios")
    .insert(row)
    .select("*")
    .single();
  if (error) return fail("rkw_funcionario_insert_error", error.message, 500, { requestId });
  void audit({
    action: "mg.rkw_updated",
    actorUserId: authz.user.id,
    organizationId: orgId,
    resourceType: "mg_rkw_funcionarios",
    resourceId: String(data?.id ?? ""),
    requestId,
    metadata: { tipo: "funcionario", operacao: "create", nome: p.nome },
  });
  return ok({ funcionario: data }, { status: 201, requestId });
}
