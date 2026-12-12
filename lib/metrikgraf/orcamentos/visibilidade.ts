import { ROLE_RANK, type Role } from "@/lib/auth/types";

export type RoleVisibilidade = Role | "owner" | (string & {}) | null | undefined;

const EXACT_SENSITIVE_KEYS = new Set([
  "custo",
  "custoTotal",
  "custo_total",
  "custoTotalCalculado",
  "custoMaterialTotal",
  "custoMaquinaRkwTotal",
  "custoAcabamentosTotal",
  "custoInstalacaoTotal",
  "custoMatrizesInsumosTotal",
  "custoSubstrato",
  "custoSubstratoTotal",
  "custoImpressao",
  "custoImpressaoTotal",
  "custoImpressaoInsumos",
  "custoMaquinaRkw",
  "custoMetalon",
  "custoMetalonTotal",
  "custoInsumosAvulsosTotal",
  "custoMatrizesTotal",
  "custoTotalItem",
  "custoTotalPlano",
  "custoHoraRkw",
  "custoHoraRkwAuto",
  "custoHoraRkwAplicado",
  "custoHoraRkwOverride",
  "custoUnitario",
  "custo_unitario",
  "custoUnitarioSubstrato",
  "custoUnitarioSubstratoAuto",
  "custoUnitarioSubstratoAplicado",
  "custoUnitarioSubstratoOverride",
  "custoPorPassada",
  "custoPorBarra",
  "custoAutomatico",
  "custoAplicado",
  "custoManualOverride",
  "custoInsumoAuto",
  "custoConfeccao",
  "custoInfraEstrutura",
  "custo_hora_rkw",
  "custo_hora_rkw_manual",
  "custo_hora_rkw_efetivo",
  "custo_insumo_unitario",
  "custo_insumo_json",
  "depreciacao_hora",
  "valor_equipamento",
  "valor_residual",
  "valorHoraEquipe",
  "valorKm",
  "lucroLiquido",
  "lucroLiquidoCalculado",
  "lucroLiquidoReal",
  "lucro_liquido",
  "margem",
  "margemPct",
  "margem_lucro_pct",
  "margem_lucro_padrao_pct",
  "margem_minima_alerta_pct",
  "margemConfiguradaPct",
  "margemRealSobreVendaPct",
  "margemRealPct",
  "margemOverridePct",
  "margemTipoPct",
  "margem_padrao_pct",
  "impostosAplicadosPct",
  "impostos_pct",
  "impostos_padrao_pct",
  "impostosOverridePct",
  "impostosTipoPct",
  "taxaPagamentoPct",
  "taxa_pagamento_pct",
  "taxa_pix_pct",
  "taxa_dinheiro_pct",
  "taxa_debito_pct",
  "taxas_credito_parcelas_json",
  "totalManualOverride",
  "total_manual_override",
  "hasTotalManualOverride",
  "valorManualOverride",
  "hasManualOverride",
  "custoTerceirizado",
  "ehTerceirizado",
  "tabela_cliques",
  "tabela_cliques_json",
  "rkwRows",
  "memoriaCalculo",
  "memoria_calculo",
  "overridesDetectados",
  "overrides",
  "insumoDetalhe",
  "planCost",
]);

function isSensitiveKey(key: string, parentKey?: string): boolean {
  if (EXACT_SENSITIVE_KEYS.has(key)) return true;

  const lower = key.toLowerCase();
  if (lower === "semaforomargem" || lower === "semaforo_margem") return false;
  if (lower.startsWith("margem_lateral") || lower.startsWith("margemborda")) return false;

  if (lower.startsWith("custo") || lower.includes("_custo") || lower.startsWith("lucro")) {
    return true;
  }
  if (lower.startsWith("rkw") || lower.includes("rkw_") || lower.endsWith("rkw")) {
    return true;
  }
  if (lower.startsWith("depreciacao")) {
    return true;
  }
  if (
    lower.startsWith("margem") &&
    (lower.includes("pct") ||
      lower.includes("lucro") ||
      lower.includes("override") ||
      lower.includes("configurada") ||
      lower.includes("real") ||
      lower === "margem")
  ) {
    return true;
  }
  if (parentKey === "acabamentos" && key === "detalhe") {
    return true;
  }
  if (parentKey === "comparadorMaquinas" && key === "badge") {
    return true;
  }
  return false;
}

function sanitizeValue(value: unknown, parentKey?: string): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return value;
  if (value instanceof Date) return value;

  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeValue(entry, parentKey));
  }

  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    if (isSensitiveKey(key, parentKey)) continue;
    output[key] = sanitizeValue(val, key);
  }
  return output;
}

/**
 * Regra 4a: apenas `manager`, `admin` e `owner` (ou platform admin em escrita/leitura)
 * podem visualizar custos RKW, composição detalhada de custos, lucro líquido e % de margem.
 * `agent` e `viewer` veem apenas preço final de venda, condições e `semaforoMargem`.
 */
export function podeVerCustosMargem(role: RoleVisibilidade): boolean {
  if (!role) return false;
  if (role === "owner") return true;
  const rank = (ROLE_RANK as Record<string, number>)[role];
  return typeof rank === "number" && rank >= ROLE_RANK.manager;
}

export function resolvePapelVisibilidade(params: {
  role: RoleVisibilidade;
  isPlatformAdmin?: boolean;
  support?: unknown;
}): RoleVisibilidade {
  if (params.isPlatformAdmin && !Boolean(params.support)) return "admin";
  return params.role;
}

export function sanitizarOrcamentoPorPapel<T extends Record<string, unknown>>(
  payload: T,
  role: RoleVisibilidade,
): T {
  if (podeVerCustosMargem(role)) {
    return payload;
  }
  return sanitizeValue(payload) as T;
}
