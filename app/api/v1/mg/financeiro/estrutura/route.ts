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
    action: z.literal("save_conta"),
    id: z.string().uuid().optional(),
    codigo: z.string().trim().max(20).default(""),
    nome: z.string().trim().min(2).max(140),
    tipo: z.enum(["caixa", "conta_corrente", "poupanca", "carteira_digital"]).default("conta_corrente"),
    banco_codigo: z.string().trim().max(16).default(""),
    banco_nome: z.string().trim().max(120).default(""),
    agencia: z.string().trim().max(24).default(""),
    conta_numero: z.string().trim().max(40).default(""),
    saldo_inicial: z.number().finite().default(0),
    padrao: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("delete_conta"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("save_plano_conta"),
    id: z.string().uuid().optional(),
    codigo: z.string().trim().min(1).max(30),
    nome: z.string().trim().min(2).max(160),
    tipo: z.enum(["receita", "despesa_fixa", "despesa_variavel", "custo_direto", "transferencia"]).default("despesa_fixa"),
    grupo: z.string().trim().max(120).default("Geral"),
  }),
  z.object({
    action: z.literal("delete_plano_conta"),
    id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("conciliar_lancamento"),
    lancamento_id: z.string().uuid(),
    conciliado: z.boolean(),
    conta_id: z.string().uuid().nullable().optional(),
  }),
]);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_financeiro_estrutura" });
  if (!authz.ok) return authz.response;

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const [cRes, pRes] = await Promise.all([
    supabase
      .from("mg_financeiro_contas")
      .select("*")
      .eq("organization_id", orgId)
      .eq("ativo", true)
      .order("codigo", { ascending: true })
      .order("nome", { ascending: true }),
    supabase
      .from("mg_financeiro_plano_contas")
      .select("*")
      .eq("organization_id", orgId)
      .eq("ativo", true)
      .order("codigo", { ascending: true }),
  ]);

  if (cRes.error || pRes.error) {
    return fail(
      "financeiro_estrutura_load_error",
      cRes.error?.message || pRes.error?.message || "Erro ao carregar estrutura financeira",
      500,
      { requestId }
    );
  }

  return ok({
    contas: cRes.data ?? [],
    planoContas: pRes.data ?? [],
  }, { requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_financeiro_estrutura" });
  if (!authz.ok) return authz.response;

  const body = await req.json().catch(() => null);
  const parsed = PostSchema.safeParse(body);
  if (!parsed.success) {
    return fail("validation_failed", parsed.error.issues[0]?.message ?? "Dados inválidos", 400, { requestId });
  }

  const supabase = await createClient();
  const orgId = authz.org.orgId;
  const d = parsed.data;

  if (d.action === "delete_conta") {
    const { error } = await supabase
      .from("mg_financeiro_contas")
      .update({ ativo: false, updated_at: new Date().toISOString() })
      .eq("organization_id", orgId)
      .eq("id", d.id);
    if (error) return fail("conta_delete_error", error.message, 500, { requestId });
    return ok({ deleted: true }, { requestId });
  }

  if (d.action === "save_conta") {
    const row = {
      organization_id: orgId,
      codigo: d.codigo,
      nome: d.nome,
      tipo: d.tipo,
      banco_codigo: d.banco_codigo,
      banco_nome: d.banco_nome,
      agencia: d.agencia,
      conta_numero: d.conta_numero,
      saldo_inicial: d.saldo_inicial,
      saldo_atual: d.saldo_inicial,
      padrao: d.padrao,
      ativo: true,
      updated_at: new Date().toISOString(),
    };
    const q = d.id
      ? supabase.from("mg_financeiro_contas").update(row).eq("organization_id", orgId).eq("id", d.id).select("*").single()
      : supabase.from("mg_financeiro_contas").insert(row).select("*").single();
    const { data, error } = await q;
    if (error) return fail("conta_save_error", error.message, 500, { requestId });
    return ok({ conta: data }, { status: d.id ? 200 : 201, requestId });
  }

  if (d.action === "delete_plano_conta") {
    const { error } = await supabase
      .from("mg_financeiro_plano_contas")
      .update({ ativo: false, updated_at: new Date().toISOString() })
      .eq("organization_id", orgId)
      .eq("id", d.id);
    if (error) return fail("plano_conta_delete_error", error.message, 500, { requestId });
    return ok({ deleted: true }, { requestId });
  }

  if (d.action === "save_plano_conta") {
    const row = {
      organization_id: orgId,
      codigo: d.codigo,
      nome: d.nome,
      tipo: d.tipo,
      grupo: d.grupo,
      ativo: true,
      updated_at: new Date().toISOString(),
    };
    const q = d.id
      ? supabase.from("mg_financeiro_plano_contas").update(row).eq("organization_id", orgId).eq("id", d.id).select("*").single()
      : supabase.from("mg_financeiro_plano_contas").insert(row).select("*").single();
    const { data, error } = await q;
    if (error) return fail("plano_conta_save_error", error.message, 500, { requestId });
    return ok({ planoConta: data }, { status: d.id ? 200 : 201, requestId });
  }

  const patch: Record<string, unknown> = {
    conciliado: d.conciliado,
    conciliado_em: d.conciliado ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (d.conta_id !== undefined) patch.conta_id = d.conta_id;
  const { error } = await supabase
    .from("mg_financeiro_lancamentos")
    .update(patch)
    .eq("organization_id", orgId)
    .eq("id", d.lancamento_id);
  if (error) return fail("conciliacao_error", error.message, 500, { requestId });
  return ok({ conciliado: d.conciliado }, { requestId });
}
