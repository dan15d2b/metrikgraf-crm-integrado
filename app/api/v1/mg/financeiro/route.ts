import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { handleMgRepoError } from "@/lib/metrikgraf/apiHelpers";
import {
  atualizarLancamentoFinanceiroOrg,
  criarLancamentoFinanceiroOrg,
  darBaixaLancamentoOrg,
  estornarLancamentoOrg,
  excluirLancamentoFinanceiroOrg,
  importarDespesasRkwMesOrg,
  listarFinanceiroOrg,
} from "@/lib/metrikgraf/financeiro/repo";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const FinanceiroPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_lancamento"),
    data: z.record(z.string(), z.unknown()),
  }),
  z.object({
    action: z.literal("update_lancamento"),
    id: z.string().uuid("ID de lançamento inválido."),
    data: z.record(z.string(), z.unknown()),
  }),
  z.object({
    action: z.literal("delete_lancamento"),
    data: z.object({ id: z.string().uuid("ID de lançamento inválido.") }),
  }),
  z.object({
    action: z.literal("mark_paid"),
    data: z.object({ id: z.string().uuid("ID de lançamento inválido.") }),
  }),
  z.object({
    action: z.literal("mark_pending"),
    data: z.object({ id: z.string().uuid("ID de lançamento inválido.") }),
  }),
  z.object({
    action: z.literal("import_rkw_month"),
    data: z
      .object({
        competencia_mes: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional(),
      })
      .optional(),
  }),
]);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_financeiro" });
  if (!authz.ok) return authz.response;

  try {
    const supabase = await createClient();
    const state = await listarFinanceiroOrg(supabase, authz.org.orgId);
    return ok(state, { requestId });
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao carregar Financeiro Único.");
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "mg_financeiro" });
  if (!authz.ok) return authz.response;

  const rawBody = await req.json().catch(() => null);
  const parsed = FinanceiroPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(
      "validation_failed",
      parsed.error.issues[0]?.message ?? "Payload inválido em /api/v1/mg/financeiro.",
      422,
      { requestId, details: parsed.error.flatten() },
    );
  }

  const supabase = await createClient();

  try {
    switch (parsed.data.action) {
      case "create_lancamento": {
        const record = await criarLancamentoFinanceiroOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.data,
          { requestId },
        );
        return ok(record, { requestId, status: 201 });
      }
      case "update_lancamento": {
        const record = await atualizarLancamentoFinanceiroOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.id,
          parsed.data.data,
          { requestId },
        );
        return ok(record, { requestId });
      }
      case "delete_lancamento": {
        const res = await excluirLancamentoFinanceiroOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.data.id,
          { requestId },
        );
        return ok(res, { requestId });
      }
      case "mark_paid": {
        const record = await darBaixaLancamentoOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.data.id,
          { requestId },
        );
        return ok(record, { requestId });
      }
      case "mark_pending": {
        const record = await estornarLancamentoOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.data.id,
          { requestId },
        );
        return ok(record, { requestId });
      }
      case "import_rkw_month": {
        const res = await importarDespesasRkwMesOrg(
          supabase,
          authz.org.orgId,
          authz.user.id,
          parsed.data.data?.competencia_mes,
          { requestId },
        );
        return ok(res, { requestId });
      }
    }
  } catch (err) {
    return handleMgRepoError(err, requestId, "Erro ao processar ação financeira.");
  }
}
