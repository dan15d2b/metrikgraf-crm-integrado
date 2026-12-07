import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const PostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_etapa"),
    nome_etapa: z.string().trim().min(2).max(160),
    setor: z.string().trim().max(80).default("Produção"),
    maquina_nome: z.string().trim().max(140).default(""),
    operador_nome: z.string().trim().max(120).default(""),
    tempo_previsto_min: z.number().finite().min(0).default(0),
    observacoes: z.string().trim().max(400).default(""),
  }),
  z.object({
    action: z.literal("update_etapa"),
    etapa_id: z.string().uuid(),
    status: z.enum(["pendente", "em_execucao", "concluida", "pausada"]).optional(),
    tempo_realizado_min: z.number().finite().min(0).optional(),
    operador_nome: z.string().trim().max(120).optional(),
  }),
  z.object({
    action: z.literal("add_material"),
    descricao: z.string().trim().min(2).max(200),
    unidade: z.string().trim().max(24).default("un"),
    qtd_prevista: z.number().finite().min(0).default(0),
    qtd_consumida: z.number().finite().min(0).default(0),
    custo_unitario: z.number().finite().min(0).default(0),
    observacoes: z.string().trim().max(300).default(""),
  }),
  z.object({
    action: z.literal("toggle_material_baixado"),
    material_id: z.string().uuid(),
    baixado: z.boolean(),
    qtd_consumida: z.number().finite().min(0).optional(),
  }),
  z.object({
    action: z.literal("add_entrega"),
    quantidade_entregue: z.number().finite().positive(),
    recebedor_nome: z.string().trim().min(2).max(160),
    documento_protocolo: z.string().trim().max(80).default(""),
    observacoes: z.string().trim().max(400).default(""),
  }),
]);

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_os_detalhes" });
  if (!authz.ok) return authz.response;

  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return fail("invalid_id", "ID de O.S. inválido.", 400, { requestId });
  }

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const [etRes, matRes, entRes] = await Promise.all([
    supabase
      .from("mg_os_etapas")
      .select("*")
      .eq("organization_id", orgId)
      .eq("os_id", id)
      .order("ordem", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("mg_os_materiais")
      .select("*")
      .eq("organization_id", orgId)
      .eq("os_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("mg_os_entregas")
      .select("*")
      .eq("organization_id", orgId)
      .eq("os_id", id)
      .order("data_entrega", { ascending: false }),
  ]);

  if (etRes.error || matRes.error || entRes.error) {
    return fail(
      "os_detalhes_load_error",
      etRes.error?.message || matRes.error?.message || entRes.error?.message || "Erro ao carregar detalhes da O.S.",
      500,
      { requestId }
    );
  }

  return ok({
    etapas: etRes.data ?? [],
    materiais: matRes.data ?? [],
    entregas: entRes.data ?? [],
  }, { requestId });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_os_detalhes" });
  if (!authz.ok) return authz.response;

  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return fail("invalid_id", "ID de O.S. inválido.", 400, { requestId });
  }

  const body = await req.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_failed", parsed.error.issues[0]?.message ?? "Dados inválidos", 400, { requestId });
  }

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const d = parsed.data;

  if (d.action === "add_etapa") {
    const { count } = await supabase
      .from("mg_os_etapas")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("os_id", id);

    const { data, error } = await supabase
      .from("mg_os_etapas")
      .insert({
        organization_id: orgId,
        os_id: id,
        ordem: (count ?? 0) + 1,
        nome_etapa: d.nome_etapa,
        setor: d.setor,
        maquina_nome: d.maquina_nome,
        operador_nome: d.operador_nome,
        tempo_previsto_min: d.tempo_previsto_min,
        observacoes: d.observacoes,
      })
      .select("*")
      .single();
    if (error) return fail("os_etapa_insert_error", error.message, 500, { requestId });
    return ok({ etapa: data }, { status: 201, requestId });
  }

  if (d.action === "update_etapa") {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (d.status) {
      patch.status = d.status;
      if (d.status === "em_execucao") patch.iniciado_em = new Date().toISOString();
      if (d.status === "concluida") patch.concluido_em = new Date().toISOString();
    }
    if (d.tempo_realizado_min !== undefined) patch.tempo_realizado_min = d.tempo_realizado_min;
    if (d.operador_nome !== undefined) patch.operador_nome = d.operador_nome;
    const { data, error } = await supabase
      .from("mg_os_etapas")
      .update(patch)
      .eq("organization_id", orgId)
      .eq("os_id", id)
      .eq("id", d.etapa_id)
      .select("*")
      .single();
    if (error) return fail("os_etapa_update_error", error.message, 500, { requestId });
    return ok({ etapa: data }, { requestId });
  }

  if (d.action === "add_material") {
    const custoTotal = Math.round(d.qtd_prevista * d.custo_unitario * 100) / 100;
    const { data, error } = await supabase
      .from("mg_os_materiais")
      .insert({
        organization_id: orgId,
        os_id: id,
        descricao: d.descricao,
        unidade: d.unidade,
        qtd_prevista: d.qtd_prevista,
        qtd_consumida: d.qtd_consumida,
        custo_unitario: d.custo_unitario,
        custo_total: custoTotal,
        observacoes: d.observacoes,
      })
      .select("*")
      .single();
    if (error) return fail("os_material_insert_error", error.message, 500, { requestId });
    return ok({ material: data }, { status: 201, requestId });
  }

  if (d.action === "toggle_material_baixado") {
    const patch: Record<string, unknown> = {
      baixado: d.baixado,
      updated_at: new Date().toISOString(),
    };
    if (d.qtd_consumida !== undefined) patch.qtd_consumida = d.qtd_consumida;
    const { data, error } = await supabase
      .from("mg_os_materiais")
      .update(patch)
      .eq("organization_id", orgId)
      .eq("os_id", id)
      .eq("id", d.material_id)
      .select("*")
      .single();
    if (error) return fail("os_material_update_error", error.message, 500, { requestId });
    return ok({ material: data }, { requestId });
  }

  const { data, error } = await supabase
    .from("mg_os_entregas")
    .insert({
      organization_id: orgId,
      os_id: id,
      quantidade_entregue: d.quantidade_entregue,
      recebedor_nome: d.recebedor_nome,
      documento_protocolo: d.documento_protocolo,
      observacoes: d.observacoes,
    })
    .select("*")
    .single();
  if (error) return fail("os_entrega_insert_error", error.message, 500, { requestId });
  return ok({ entrega: data }, { status: 201, requestId });
}
