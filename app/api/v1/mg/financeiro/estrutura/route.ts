import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { assertOrgRecordExists } from "@/lib/metrikgraf/cadastros/repo";
import { calcularSaldosPorConta } from "@/lib/metrikgraf/financeiro/repo";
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
  const [cRes, pRes, lancPagosRes] = await Promise.all([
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
    supabase
      .from("mg_financeiro_lancamentos")
      .select("tipo, status, valor_bruto, valor_liquido, conta_id")
      .eq("organization_id", orgId)
      .eq("status", "pago")
      .not("conta_id", "is", null)
      .limit(5000),
  ]);

  if (cRes.error || pRes.error || lancPagosRes.error) {
    return fail(
      "financeiro_estrutura_load_error",
      cRes.error?.message ||
        pRes.error?.message ||
        lancPagosRes.error?.message ||
        "Erro ao carregar estrutura financeira",
      500,
      { requestId },
    );
  }

  const rawContas = (cRes.data ?? []) as Array<Record<string, unknown>>;
  const rawLancPagos = (lancPagosRes.data ?? []) as Array<Record<string, unknown>>;
  const { saldosPorConta } = calcularSaldosPorConta(
    rawContas.map((c) => ({
      id: String(c.id),
      saldo_inicial: Number(c.saldo_inicial ?? 0),
    })),
    rawLancPagos.map((l) => ({
      tipo: String(l.tipo) === "receber" ? "receber" : "pagar",
      status: "pago",
      valor_bruto: Number(l.valor_bruto ?? 0),
      valor_liquido: Number(l.valor_liquido ?? l.valor_bruto ?? 0),
      conta_id: l.conta_id ? String(l.conta_id) : null,
    })),
  );

  const contas = rawContas.map((c) => {
    const id = String(c.id);
    return {
      ...c,
      saldo_inicial: Number(c.saldo_inicial ?? 0),
      saldo_atual: saldosPorConta[id] ?? Number(c.saldo_inicial ?? 0),
    };
  });

  return ok(
    {
      contas,
      planoContas: pRes.data ?? [],
    },
    { requestId },
  );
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
  const userId = authz.user.id;
  const d = parsed.data;
  const nowIso = new Date().toISOString();

  if (d.action === "delete_conta") {
    const { error } = await supabase
      .from("mg_financeiro_contas")
      .update({ ativo: false, padrao: false, updated_at: nowIso })
      .eq("organization_id", orgId)
      .eq("id", d.id);
    if (error) return fail("conta_delete_error", error.message, 500, { requestId });
    await audit({
      action: "mg.financeiro_conta_deleted",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_contas",
      resourceId: d.id,
      requestId,
    });
    return ok({ deleted: true }, { requestId });
  }

  if (d.action === "save_conta") {
    if (d.padrao) {
      await supabase
        .from("mg_financeiro_contas")
        .update({ padrao: false, updated_at: nowIso })
        .eq("organization_id", orgId)
        .eq("padrao", true);
    }

    const baseRow = {
      organization_id: orgId,
      codigo: d.codigo,
      nome: d.nome,
      tipo: d.tipo,
      banco_codigo: d.banco_codigo,
      banco_nome: d.banco_nome,
      agencia: d.agencia,
      conta_numero: d.conta_numero,
      saldo_inicial: d.saldo_inicial,
      padrao: d.padrao,
      ativo: true,
      updated_at: nowIso,
    };

    // Ao editar, NÃO sobrescreve saldo_atual (o saldo real é calculado dinamicamente no GET)
    const q = d.id
      ? supabase
          .from("mg_financeiro_contas")
          .update(baseRow)
          .eq("organization_id", orgId)
          .eq("id", d.id)
          .select("*")
          .single()
      : supabase
          .from("mg_financeiro_contas")
          .insert({ ...baseRow, saldo_atual: d.saldo_inicial })
          .select("*")
          .single();
    const { data, error } = await q;
    if (error) return fail("conta_save_error", error.message, 500, { requestId });
    await audit({
      action: d.id ? "mg.financeiro_conta_updated" : "mg.financeiro_conta_created",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_contas",
      resourceId: data?.id ? String(data.id) : (d.id ?? null),
      requestId,
      metadata: { tipo: d.tipo, padrao: d.padrao, saldo_inicial: d.saldo_inicial },
    });
    return ok({ conta: data }, { status: d.id ? 200 : 201, requestId });
  }

  if (d.action === "delete_plano_conta") {
    const { error } = await supabase
      .from("mg_financeiro_plano_contas")
      .update({ ativo: false, updated_at: nowIso })
      .eq("organization_id", orgId)
      .eq("id", d.id);
    if (error) return fail("plano_conta_delete_error", error.message, 500, { requestId });
    await audit({
      action: "mg.financeiro_plano_conta_deleted",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_plano_contas",
      resourceId: d.id,
      requestId,
    });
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
      updated_at: nowIso,
    };
    const q = d.id
      ? supabase
          .from("mg_financeiro_plano_contas")
          .update(row)
          .eq("organization_id", orgId)
          .eq("id", d.id)
          .select("*")
          .single()
      : supabase.from("mg_financeiro_plano_contas").insert(row).select("*").single();
    const { data, error } = await q;
    if (error) return fail("plano_conta_save_error", error.message, 500, { requestId });
    await audit({
      action: d.id ? "mg.financeiro_plano_conta_updated" : "mg.financeiro_plano_conta_created",
      actorUserId: userId,
      organizationId: orgId,
      resourceType: "mg_financeiro_plano_contas",
      resourceId: data?.id ? String(data.id) : (d.id ?? null),
      requestId,
      metadata: { codigo: d.codigo, tipo: d.tipo, grupo: d.grupo },
    });
    return ok({ planoConta: data }, { status: d.id ? 200 : 201, requestId });
  }

  if (d.conta_id) {
    try {
      await assertOrgRecordExists(supabase, "mg_financeiro_contas", d.conta_id, orgId, "Conta Bancária");
    } catch {
      return fail("not_found", "Conta bancária não encontrada nesta organização.", 404, { requestId });
    }
  }

  const patch: Record<string, unknown> = {
    conciliado: d.conciliado,
    conciliado_em: d.conciliado ? nowIso : null,
    updated_at: nowIso,
  };
  if (d.conta_id !== undefined) patch.conta_id = d.conta_id;
  const { error } = await supabase
    .from("mg_financeiro_lancamentos")
    .update(patch)
    .eq("organization_id", orgId)
    .eq("id", d.lancamento_id);
  if (error) return fail("conciliacao_error", error.message, 500, { requestId });
  await audit({
    action: "mg.financeiro_lancamento_reconciled",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_financeiro_lancamentos",
    resourceId: d.lancamento_id,
    requestId,
    metadata: { conciliado: d.conciliado, conta_id: d.conta_id ?? null },
  });
  return ok({ conciliado: d.conciliado }, { requestId });
}
