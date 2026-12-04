import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/types";
import { RepoError } from "@/lib/metrikgraf/cadastros/repo";

export type TipoEtapaFunilGrafica =
  | "fazer_orcamento"
  | "acompanhar_proposta"
  | "producao"
  | "outra";

export type CodigoTravaEtapaGrafica =
  | "mg_orcamento_nao_enviado_whatsapp"
  | "mg_os_obrigatoria_producao";

export type ResultadoValidacaoTravaGrafica =
  | { ok: true }
  | { ok: false; code: CodigoTravaEtapaGrafica; message: string };

export const MSG_TRAVA_ACOMPANHAR_PROPOSTA =
  "Para mover para Acompanhar Proposta, faça o orçamento e envie pelo WhatsApp primeiro.";

export const MSG_TRAVA_PRODUCAO_OS =
  "Um negócio só pode entrar Em Produção após a Ordem de Serviço (O.S.) ser gerada.";

function normalizeFunilText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Classifica uma etapa do funil pelo nome e slug normalizados sem confundir
 * "Fazer Orçamento" com "Acompanhar Proposta" ou "Em Produção".
 */
export function classificarTipoEtapaFunil(
  stageName: string,
  stageSlug?: string | null,
): TipoEtapaFunilGrafica {
  const combined = `${normalizeFunilText(stageName)} ${normalizeFunilText(stageSlug)}`.trim();
  if (!combined) return "outra";

  if (
    combined.includes("acompanhar") ||
    combined.includes("proposta")
  ) {
    return "acompanhar_proposta";
  }

  if (
    combined.includes("producao") ||
    combined.includes("impressao") ||
    combined.includes("acabamento")
  ) {
    return "producao";
  }

  if (
    combined.includes("fazer orcamento") ||
    combined.includes("orcamento")
  ) {
    return "fazer_orcamento";
  }

  return "outra";
}

function asRows(data: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(data)) return data as Array<Record<string, unknown>>;
  if (data && typeof data === "object") return [data as Record<string, unknown>];
  return [];
}

/**
 * Controle reversível das travas rígidas do funil da gráfica.
 * Em produção fica liberado (false) enquanto o módulo de orçamentos está em
 * implantação; para reativar, basta definir `MG_TRAVAS_FUNIL_ATIVAS=true`.
 */
export function travasFunilGraficaAtivas(): boolean {
  const raw = process.env.MG_TRAVAS_FUNIL_ATIVAS?.trim().toLowerCase();
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  return process.env.NODE_ENV !== "production";
}

/**
 * Aplica as travas rígidas de entrada nas etapas "Acompanhar Proposta" e "Em Produção".
 * Etapas terminais (`is_lost` / `is_won`) e etapas genéricas são sempre liberadas.
 */
export async function validarTravaEtapaGrafica(
  supabase: SupabaseClient,
  organizationId: string,
  leadId: string | null,
  targetStage: {
    id?: string;
    name?: string | null;
    slug?: string | null;
    is_won?: boolean;
    is_lost?: boolean;
  },
  _opts?: { origemSincronizacao?: "metrikgraf_sync" },
): Promise<ResultadoValidacaoTravaGrafica> {
  if (!travasFunilGraficaAtivas()) {
    return { ok: true };
  }

  if (targetStage.is_lost || targetStage.is_won) {
    return { ok: true };
  }

  const tipo = classificarTipoEtapaFunil(targetStage.name ?? "", targetStage.slug ?? null);
  if (tipo === "outra" || tipo === "fazer_orcamento") {
    return { ok: true };
  }

  if (!leadId) {
    return tipo === "acompanhar_proposta"
      ? {
          ok: false,
          code: "mg_orcamento_nao_enviado_whatsapp",
          message: MSG_TRAVA_ACOMPANHAR_PROPOSTA,
        }
      : {
          ok: false,
          code: "mg_os_obrigatoria_producao",
          message: MSG_TRAVA_PRODUCAO_OS,
        };
  }

  if (tipo === "acompanhar_proposta") {
    const { data, error } = await supabase
      .from("mg_orcamentos")
      .select("id, enviado_whatsapp_em, ativo")
      .eq("organization_id", organizationId)
      .eq("lead_id", leadId)
      .eq("ativo", true)
      .not("enviado_whatsapp_em", "is", null)
      .limit(5);

    if (error) {
      throw new ApiError(
        500,
        "internal_error",
        undefined,
        "",
        `Falha ao validar orçamento enviado pelo WhatsApp: ${error.message}`,
      );
    }

    const enviado = asRows(data).some(
      (row) => row.ativo !== false && Boolean(row.enviado_whatsapp_em),
    );
    if (!enviado) {
      return {
        ok: false,
        code: "mg_orcamento_nao_enviado_whatsapp",
        message: MSG_TRAVA_ACOMPANHAR_PROPOSTA,
      };
    }
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("mg_ordens_servico")
    .select("id, ativo, etapa_kanban")
    .eq("organization_id", organizationId)
    .eq("lead_id", leadId)
    .eq("ativo", true)
    .limit(5);

  if (error) {
    throw new ApiError(
      500,
      "internal_error",
      undefined,
      "",
      `Falha ao validar Ordem de Serviço vinculada ao negócio: ${error.message}`,
    );
  }

  const temOs = asRows(data).some((row) => row.ativo !== false);
  if (!temOs) {
    return {
      ok: false,
      code: "mg_os_obrigatoria_producao",
      message: MSG_TRAVA_PRODUCAO_OS,
    };
  }

  return { ok: true };
}

/**
 * Trata a perda de um negócio no CRM:
 * - orçamentos ativos ainda não convertidos em O.S. viram `'recusado'`;
 * - ordens de serviço ativas (não entregues) recebem `alerta_negocio_perdido = true`
 *   sem jamais serem canceladas ou moverem de `etapa_kanban` automaticamente.
 */
export async function tratarPerdaNegocioGrafica(
  supabase: SupabaseClient,
  organizationId: string,
  leadId: string,
): Promise<{ orcamentosRecusados: number; osAlertadas: number }> {
  const nowIso = new Date().toISOString();

  const { data: orcData, error: orcSelErr } = await supabase
    .from("mg_orcamentos")
    .select("id, status, ativo")
    .eq("organization_id", organizationId)
    .eq("lead_id", leadId)
    .eq("ativo", true);

  if (orcSelErr) {
    throw new RepoError(
      "internal_error",
      `Falha ao consultar orçamentos na perda do negócio: ${orcSelErr.message}`,
      500,
    );
  }

  const orcIds = asRows(orcData)
    .filter(
      (r) =>
        r.ativo !== false &&
        r.status !== "convertido_os" &&
        r.status !== "recusado" &&
        typeof r.id === "string",
    )
    .map((r) => String(r.id));

  if (orcIds.length > 0) {
    const { error: orcUpdErr } = await supabase
      .from("mg_orcamentos")
      .update({ status: "recusado", updated_at: nowIso })
      .eq("organization_id", organizationId)
      .in("id", orcIds);

    if (orcUpdErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao marcar orçamento(s) como recusado(s): ${orcUpdErr.message}`,
        500,
      );
    }
  }

  const { data: osData, error: osSelErr } = await supabase
    .from("mg_ordens_servico")
    .select("id, ativo, etapa_kanban, alerta_negocio_perdido")
    .eq("organization_id", organizationId)
    .eq("lead_id", leadId)
    .eq("ativo", true);

  if (osSelErr) {
    throw new RepoError(
      "internal_error",
      `Falha ao consultar O.S. na perda do negócio: ${osSelErr.message}`,
      500,
    );
  }

  const osIds = asRows(osData)
    .filter(
      (r) =>
        r.ativo !== false &&
        r.etapa_kanban !== "entregue" &&
        r.etapa_kanban !== "entregue_concluido" &&
        r.etapa_kanban !== "cancelada" &&
        r.alerta_negocio_perdido !== true &&
        typeof r.id === "string",
    )
    .map((r) => String(r.id));

  if (osIds.length > 0) {
    const { error: osUpdErr } = await supabase
      .from("mg_ordens_servico")
      .update({ alerta_negocio_perdido: true, updated_at: nowIso })
      .eq("organization_id", organizationId)
      .in("id", osIds);

    if (osUpdErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao sinalizar alerta nas O.S. do negócio perdido: ${osUpdErr.message}`,
        500,
      );
    }
  }

  return {
    orcamentosRecusados: orcIds.length,
    osAlertadas: osIds.length,
  };
}

/**
 * Localiza a primeira etapa ativa no funil cujo tipo corresponda a
 * `"acompanhar_proposta"`, `"producao"` ou `"ganho"`.
 */
export async function encontrarEtapaDoFunilPorTipo(
  supabase: SupabaseClient,
  organizationId: string,
  pipelineId: string,
  tipo: "acompanhar_proposta" | "producao" | "ganho",
): Promise<string | null> {
  const { data, error } = await supabase
    .from("crm_stages")
    .select("id, name, slug, position, is_won, is_lost, is_archived")
    .eq("organization_id", organizationId)
    .eq("pipeline_id", pipelineId)
    .eq("is_archived", false)
    .order("position", { ascending: true });

  if (error) {
    throw new RepoError(
      "internal_error",
      `Falha ao buscar etapas do funil: ${error.message}`,
      500,
    );
  }

  const rows = asRows(data).filter((s) => s.is_archived !== true);

  if (tipo === "ganho") {
    const won = rows.find((s) => s.is_won === true);
    return won && typeof won.id === "string" ? won.id : null;
  }

  const match = rows.find(
    (s) =>
      s.is_won !== true &&
      s.is_lost !== true &&
      classificarTipoEtapaFunil(String(s.name ?? ""), s.slug ? String(s.slug) : null) === tipo,
  );
  return match && typeof match.id === "string" ? match.id : null;
}
