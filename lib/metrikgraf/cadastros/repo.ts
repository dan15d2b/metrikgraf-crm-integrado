import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calcularDepreciacaoHora,
  inferDefaultMediaTypes,
  inferMachineGroup,
  mapPresetToFinishPayload,
  mapPresetToMachinePayload,
  mapPresetToSubstratePayload,
} from "@/lib/metrikgraf/catalog/categories";
import type { CatalogoCalculo } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  MG_PRESETS_ACABAMENTOS,
  MG_PRESETS_MAQUINAS,
  MG_PRESETS_SUBSTRATOS,
} from "@/lib/metrikgraf/presets/catalogData";
import type {
  CentroCustoRkwOption,
  FinishRecord,
  FormulaRecord,
  MachineRecord,
  PresetCatalogItem,
  SubstrateRecord,
} from "@/lib/metrikgraf/cadastros/defaults";
import type {
  FinishPayload,
  FormulaPayload,
  MachinePayload,
  SubstratePayload,
} from "@/lib/metrikgraf/validators/cadastros";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class RepoError extends Error {
  constructor(
    public readonly code: "not_found" | "conflict" | "validation_failed" | "internal_error",
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "RepoError";
  }
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Verifies that an optional foreign-key record ID belongs to the caller's organization before
 * inserting or updating a dependent MetrikGraf row.
 */
export async function assertOrgRecordExists(
  supabase: SupabaseClient,
  table: string,
  id: string | null | undefined,
  organizationId: string,
  label: string,
): Promise<void> {
  if (!id) return;
  if (!isUuid(id)) {
    throw new RepoError("validation_failed", `${label} inválido.`, 422);
  }
  const { data, error } = await supabase
    .from(table)
    .select("id")
    .eq("id", id)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) throwPgError(error, `validar ${label}`);
  if (!data) {
    throw new RepoError(
      "not_found",
      `${label} não encontrado(a) para esta organização.`,
      404,
    );
  }
}

function throwPgError(error: { code?: string; message?: string }, context: string): never {
  if (error.code === "23505") {
    throw new RepoError("conflict", "Já existe um registro com este código/identificador.", 409);
  }
  if (error.code === "23503") {
    throw new RepoError("conflict", "Referência vinculada não encontrada ou protegida por integridade.", 409);
  }
  throw new RepoError("internal_error", `${context}: ${error.message ?? "erro desconhecido"}`, 500);
}

export function mapMachineRow(r: Record<string, unknown>): MachineRecord {
  const categoria = String(r.categoria);
  const tipoAlimentacao = String(r.tipo_alimentacao) as MachineRecord["tipo_alimentacao"];
  const grupoRaw = r.grupo_maquina ? String(r.grupo_maquina) : "";
  const grupo_maquina =
    grupoRaw === "impressao" || grupoRaw === "acabamento" || grupoRaw === "corte_cnc"
      ? grupoRaw
      : inferMachineGroup(categoria);
  const tiposMidiaRaw = Array.isArray(r.tipos_midia_json)
    ? r.tipos_midia_json.map(String).filter(Boolean)
    : [];
  const tipos_midia_json =
    tiposMidiaRaw.length > 0 ? tiposMidiaRaw : inferDefaultMediaTypes(tipoAlimentacao, categoria);
  const perfisRaw = Array.isArray(r.perfis_velocidade_json)
    ? (r.perfis_velocidade_json as Array<Record<string, unknown>>)
    : [];
  const perfis_velocidade_json = perfisRaw
    .filter((p) => p && typeof p.label === "string" && Number(p.velocidade_nominal) > 0)
    .map((p, idx) => ({
      id: String(p.id ?? `perf-${idx + 1}`),
      label: String(p.label),
      velocidade_nominal: Number(p.velocidade_nominal),
      unidade_velocidade: p.unidade_velocidade ? String(p.unidade_velocidade) : undefined,
      fator_eficiencia:
        p.fator_eficiencia !== undefined && p.fator_eficiencia !== null
          ? Number(p.fator_eficiencia)
          : undefined,
      padrao: Boolean(p.padrao),
    }));

  return {
    id: String(r.id),
    preset_origem_codigo: r.preset_origem_codigo ? String(r.preset_origem_codigo) : null,
    rkw_centro_custo_id: r.rkw_centro_custo_id ? String(r.rkw_centro_custo_id) : null,
    nome: String(r.nome),
    fabricante: String(r.fabricante ?? ""),
    modelo: String(r.modelo ?? ""),
    categoria,
    grupo_maquina,
    tipos_midia_json,
    perfis_velocidade_json,
    operador_tempo_integral: r.operador_tempo_integral === undefined ? true : Boolean(r.operador_tempo_integral),
    tipo_alimentacao: tipoAlimentacao,
    formato_max_w_mm: Number(r.formato_max_w_mm ?? 0),
    formato_max_h_mm: Number(r.formato_max_h_mm ?? 0),
    formato_min_w_mm: Number(r.formato_min_w_mm ?? 0),
    formato_min_h_mm: Number(r.formato_min_h_mm ?? 0),
    pinca_mm: Number(r.pinca_mm ?? 0),
    contrapinca_mm: Number(r.contrapinca_mm ?? 0),
    margem_lateral_mm: Number(r.margem_lateral_mm ?? 0),
    kerf_mm: Number(r.kerf_mm ?? 0),
    cores_suportadas_json: Array.isArray(r.cores_suportadas_json)
      ? r.cores_suportadas_json.map(String)
      : [],
    modos_impressao_json: Array.isArray(r.modos_impressao_json)
      ? r.modos_impressao_json.map((item) => {
          if (item && typeof item === "object" && "id" in item && "label" in item) {
            const obj = item as Record<string, unknown>;
            return {
              id: String(obj.id),
              label: String(obj.label),
              custo_unitario: Number(obj.custo_unitario ?? 0),
              unidade: String(obj.unidade ?? "clq"),
              ...(obj.velocidade_nominal !== undefined && obj.velocidade_nominal !== null
                ? { velocidade_nominal: Number(obj.velocidade_nominal) }
                : {}),
            };
          }
          return String(item);
        })
      : [],
    tempo_acerto_min: Number(r.tempo_acerto_min ?? 0),
    perda_acerto_fixa: Number(r.perda_acerto_fixa ?? 0),
    perda_variavel_pct: Number(r.perda_variavel_pct ?? 0),
    velocidade_nominal: Number(r.velocidade_nominal ?? 1),
    unidade_velocidade: String(r.unidade_velocidade ?? "fls/h"),
    fator_eficiencia: Number(r.fator_eficiencia ?? 0.85),
    consumo_kwh: Number(r.consumo_kwh ?? 0),
    valor_equipamento: Number(r.valor_equipamento ?? 0),
    valor_residual: Number(r.valor_residual ?? 0),
    vida_util_meses: Number(r.vida_util_meses ?? 60),
    horas_mes_referencia: Number(r.horas_mes_referencia ?? 160),
    depreciacao_hora: Number(r.depreciacao_hora ?? 0),
    custo_hora_rkw_manual:
      r.custo_hora_rkw_manual !== null && r.custo_hora_rkw_manual !== undefined
        ? Number(r.custo_hora_rkw_manual)
        : null,
    custo_hora_rkw_efetivo: Number(r.custo_hora_rkw_efetivo ?? 0),
    custo_insumo_json: (r.custo_insumo_json as Record<string, unknown>) ?? {},
    parametros_especificos_json: (r.parametros_especificos_json as Record<string, unknown>) ?? {},
    ativo: Boolean(r.ativo),
  };
}

export function mapSubstrateRow(r: Record<string, unknown>): SubstrateRecord {
  return {
    id: String(r.id),
    preset_origem_codigo: r.preset_origem_codigo ? String(r.preset_origem_codigo) : null,
    nome: String(r.nome),
    categoria: String(r.categoria),
    origem: String(r.origem ?? "Nacional"),
    formato_tipo: String(r.formato_tipo) as SubstrateRecord["formato_tipo"],
    largura_mm: Number(r.largura_mm ?? 0),
    altura_mm: Number(r.altura_mm ?? 0),
    gramatura_g: Number(r.gramatura_g ?? 0),
    espessura_mm: Number(r.espessura_mm ?? 0),
    peso_kg: Number(r.peso_kg ?? 0),
    sentido_fibra: String(r.sentido_fibra ?? "livre") as SubstrateRecord["sentido_fibra"],
    unidade_compra: String(r.unidade_compra ?? "folha") as SubstrateRecord["unidade_compra"],
    unidade_consumo: String(r.unidade_consumo ?? "folha"),
    fator_conversao: Number(r.fator_conversao ?? 1),
    custo_unitario: Number(r.custo_unitario ?? 0),
    perda_tecnica_pct: Number(r.perda_tecnica_pct ?? 0),
    estoque_atual: Number(r.estoque_atual ?? 0),
    estoque_minimo: Number(r.estoque_minimo ?? 0),
    aceita_retalho_util: Boolean(r.aceita_retalho_util),
    retalho_min_w_mm: Number(r.retalho_min_w_mm ?? 150),
    retalho_min_h_mm: Number(r.retalho_min_h_mm ?? 210),
    regras_calculo_json: (r.regras_calculo_json as Record<string, unknown>) ?? {},
    ativo: Boolean(r.ativo),
  };
}

export function mapFinishRow(r: Record<string, unknown>): FinishRecord {
  return {
    id: String(r.id),
    preset_origem_codigo: r.preset_origem_codigo ? String(r.preset_origem_codigo) : null,
    maquina_id: r.maquina_id ? String(r.maquina_id) : null,
    formula_id: r.formula_id ? String(r.formula_id) : null,
    nome: String(r.nome),
    categoria: String(r.categoria),
    tipo_aplicacao: String(r.tipo_aplicacao ?? "grafico"),
    escala_tiragem: String(r.escala_tiragem ?? "ambas") as FinishRecord["escala_tiragem"],
    unidade_calculo: String(r.unidade_calculo ?? "m2"),
    custo_insumo_unitario: Number(r.custo_insumo_unitario ?? 0),
    tempo_setup_min: Number(r.tempo_setup_min ?? 0),
    velocidade_hora: Number(r.velocidade_hora ?? 0),
    custo_hora_rkw: Number(r.custo_hora_rkw ?? 0),
    exige_operador: r.exige_operador === undefined ? String(r.categoria ?? "") !== "terceirizado" : Boolean(r.exige_operador),
    quebra_variavel_pct: Number(r.quebra_variavel_pct ?? 0),
    parametros_json: (r.parametros_json as Record<string, unknown>) ?? {},
    ativo: Boolean(r.ativo),
  };
}

export function mapFormulaRow(r: Record<string, unknown>): FormulaRecord {
  return {
    id: String(r.id),
    codigo: String(r.codigo),
    nome: String(r.nome),
    escopo: String(r.escopo) as FormulaRecord["escopo"],
    expressao: String(r.expressao),
    variaveis_aceitas_json: Array.isArray(r.variaveis_aceitas_json)
      ? r.variaveis_aceitas_json.map(String)
      : [],
    versao: Number(r.versao ?? 1),
    descricao: r.descricao ? String(r.descricao) : null,
    ativo: Boolean(r.ativo),
  };
}

function mapRawToPresetItem(
  entidade: "maquina" | "substrato" | "acabamento",
  raw: Record<string, unknown>,
): PresetCatalogItem {
  const payload =
    entidade === "maquina"
      ? mapPresetToMachinePayload(raw)
      : entidade === "substrato"
        ? mapPresetToSubstratePayload(raw)
        : mapPresetToFinishPayload(raw);

  return {
    codigo: String(raw.codigo ?? ""),
    entidade,
    categoria_bruta: String(raw.categoria ?? ""),
    categoria_familia: payload.categoria,
    nome: String(raw.nome ?? ""),
    payload,
    raw,
  };
}

export function buildStaticPresetCatalog(): PresetCatalogItem[] {
  return [
    ...MG_PRESETS_MAQUINAS.map((raw) => mapRawToPresetItem("maquina", raw)),
    ...MG_PRESETS_SUBSTRATOS.map((raw) => mapRawToPresetItem("substrato", raw)),
    ...MG_PRESETS_ACABAMENTOS.map((raw) => mapRawToPresetItem("acabamento", raw)),
  ];
}

export async function listarPresetsCatalogoOrg(supabase: SupabaseClient): Promise<PresetCatalogItem[]> {
  const { data, error } = await supabase
    .from("mg_catalogo_presets")
    .select("codigo, entidade, categoria, nome, payload_json")
    .in("entidade", ["maquina", "substrato", "acabamento"])
    .order("entidade")
    .order("nome");

  if (!error && Array.isArray(data) && data.length > 0) {
    const fromDb = data.map((row) =>
      mapRawToPresetItem(
        row.entidade as "maquina" | "substrato" | "acabamento",
        (row.payload_json as Record<string, unknown>) ?? {
          codigo: row.codigo,
          categoria: row.categoria,
          nome: row.nome,
        },
      ),
    );
    const seen = new Set(fromDb.map((item) => `${item.entidade}:${item.codigo}`));
    const missingStatic = buildStaticPresetCatalog().filter(
      (item) => !seen.has(`${item.entidade}:${item.codigo}`),
    );
    return [...fromDb, ...missingStatic];
  }

  return buildStaticPresetCatalog();
}

export async function listarCatalogoCalculoOrg(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<CatalogoCalculo> {
  const [maqRes, subRes, acabRes] = await Promise.all([
    supabase
      .from("mg_maquinas")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("categoria")
      .order("nome"),
    supabase
      .from("mg_substratos")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("categoria")
      .order("nome"),
    supabase
      .from("mg_acabamentos")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("categoria")
      .order("nome"),
  ]);

  if (maqRes.error) throwPgError(maqRes.error, "listar máquinas");
  if (subRes.error) throwPgError(subRes.error, "listar substratos");
  if (acabRes.error) throwPgError(acabRes.error, "listar acabamentos");

  return {
    machines: (maqRes.data ?? []).map((r) => mapMachineRow(r as Record<string, unknown>)),
    substrates: (subRes.data ?? []).map((r) => mapSubstrateRow(r as Record<string, unknown>)),
    finishes: (acabRes.data ?? []).map((r) => mapFinishRow(r as Record<string, unknown>)),
  };
}

export async function listarCadastrosCompletoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  includeInactive = false,
): Promise<{
  maquinas: MachineRecord[];
  substratos: SubstrateRecord[];
  acabamentos: FinishRecord[];
  formulas: FormulaRecord[];
  centrosCustoRkw: CentroCustoRkwOption[];
  presets: PresetCatalogItem[];
  tiposOrcamento?: Record<string, unknown>[];
}> {
  let maqQ = supabase
    .from("mg_maquinas")
    .select("*")
    .eq("organization_id", organizationId)
    .order("categoria")
    .order("nome");
  let subQ = supabase
    .from("mg_substratos")
    .select("*")
    .eq("organization_id", organizationId)
    .order("categoria")
    .order("nome");
  let acabQ = supabase
    .from("mg_acabamentos")
    .select("*")
    .eq("organization_id", organizationId)
    .order("categoria")
    .order("nome");
  let frmQ = supabase
    .from("mg_formulas")
    .select("*")
    .eq("organization_id", organizationId)
    .order("escopo")
    .order("codigo");
  let prodQ = supabase
    .from("catalog_products")
    .select("id, codigo, nome, descricao, categoria, preco_cents, config_tecnica_grafica, ativo")
    .eq("organization_id", organizationId)
    .order("categoria")
    .order("nome");

  if (!includeInactive) {
    maqQ = maqQ.eq("ativo", true);
    subQ = subQ.eq("ativo", true);
    acabQ = acabQ.eq("ativo", true);
    frmQ = frmQ.eq("ativo", true);
    prodQ = prodQ.eq("ativo", true);
  }

  const [maqRes, subRes, acabRes, frmRes, ccRes, prodRes, presets] = await Promise.all([
    maqQ,
    subQ,
    acabQ,
    frmQ,
    supabase
      .from("mg_rkw_centros_custo")
      .select("id, codigo, nome, custo_hora_rkw_calculado")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .eq("tipo_centro", "produtivo")
      .order("codigo"),
    prodQ,
    listarPresetsCatalogoOrg(supabase),
  ]);

  if (maqRes.error) throwPgError(maqRes.error, "listar máquinas");
  if (subRes.error) throwPgError(subRes.error, "listar substratos");
  if (acabRes.error) throwPgError(acabRes.error, "listar acabamentos");
  if (frmRes.error) throwPgError(frmRes.error, "listar fórmulas");
  if (ccRes.error) throwPgError(ccRes.error, "listar centros RKW");
  if (prodRes.error) throwPgError(prodRes.error, "listar tipos de orçamento");

  return {
    maquinas: (maqRes.data ?? []).map((r) => mapMachineRow(r as Record<string, unknown>)),
    substratos: (subRes.data ?? []).map((r) => mapSubstrateRow(r as Record<string, unknown>)),
    acabamentos: (acabRes.data ?? []).map((r) => mapFinishRow(r as Record<string, unknown>)),
    formulas: (frmRes.data ?? []).map((r) => mapFormulaRow(r as Record<string, unknown>)),
    tiposOrcamento: (prodRes.data ?? []) as Record<string, unknown>[],
    centrosCustoRkw: (ccRes.data ?? []).map((c) => ({
      id: String(c.id),
      codigo: String(c.codigo),
      nome: String(c.nome),
      custo_hora_rkw_calculado: Number(c.custo_hora_rkw_calculado ?? 0),
    })),
    presets,
  };
}

export async function salvarMaquinaOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: MachinePayload & { id?: string },
): Promise<{ record: MachineRecord; created: boolean }> {
  const rkwCentroCustoId = d.rkw_centro_custo_id || null;
  await assertOrgRecordExists(
    supabase,
    "mg_rkw_centros_custo",
    rkwCentroCustoId,
    organizationId,
    "Centro de custo RKW",
  );

  const depCalculada =
    d.valor_equipamento > 0
      ? calcularDepreciacaoHora(
          d.valor_equipamento,
          d.valor_residual,
          d.vida_util_meses,
          d.horas_mes_referencia,
        )
      : d.depreciacao_hora;
  const rkwEfetivo = d.custo_hora_rkw_manual ?? d.custo_hora_rkw_efetivo;

  const payload = {
    preset_origem_codigo: d.preset_origem_codigo ?? null,
    rkw_centro_custo_id: rkwCentroCustoId,
    nome: d.nome,
    fabricante: d.fabricante,
    modelo: d.modelo,
    categoria: d.categoria,
    grupo_maquina: d.grupo_maquina ?? inferMachineGroup(d.categoria),
    tipos_midia_json:
      d.tipos_midia_json && d.tipos_midia_json.length > 0
        ? d.tipos_midia_json
        : inferDefaultMediaTypes(d.tipo_alimentacao, d.categoria),
    perfis_velocidade_json: d.perfis_velocidade_json ?? [],
    operador_tempo_integral: d.operador_tempo_integral ?? true,
    tipo_alimentacao: d.tipo_alimentacao,
    formato_max_w_mm: d.formato_max_w_mm,
    formato_max_h_mm: d.formato_max_h_mm,
    formato_min_w_mm: d.formato_min_w_mm,
    formato_min_h_mm: d.formato_min_h_mm,
    pinca_mm: d.pinca_mm,
    contrapinca_mm: d.contrapinca_mm,
    margem_lateral_mm: d.margem_lateral_mm,
    kerf_mm: d.kerf_mm,
    cores_suportadas_json: d.cores_suportadas_json,
    modos_impressao_json: d.modos_impressao_json,
    tempo_acerto_min: d.tempo_acerto_min,
    perda_acerto_fixa: d.perda_acerto_fixa,
    perda_variavel_pct: d.perda_variavel_pct,
    velocidade_nominal: d.velocidade_nominal,
    unidade_velocidade: d.unidade_velocidade,
    fator_eficiencia: d.fator_eficiencia,
    consumo_kwh: d.consumo_kwh,
    valor_equipamento: d.valor_equipamento,
    valor_residual: d.valor_residual,
    vida_util_meses: d.vida_util_meses,
    horas_mes_referencia: d.horas_mes_referencia,
    depreciacao_hora: depCalculada,
    custo_hora_rkw_manual: d.custo_hora_rkw_manual ?? null,
    custo_hora_rkw_efetivo: rkwEfetivo,
    custo_insumo_json: d.custo_insumo_json,
    parametros_especificos_json: d.parametros_especificos_json,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data, error } = await supabase
      .from("mg_maquinas")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .maybeSingle();

    if (error) throwPgError(error, "atualizar máquina");
    if (!data) throw new RepoError("not_found", "Máquina não encontrada.", 404);
    return { record: mapMachineRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_maquinas")
    .insert({ ...payload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwPgError(error, "criar máquina");
  return { record: mapMachineRow(data as Record<string, unknown>), created: true };
}

export async function inativarMaquinaOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<MachineRecord> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de máquina inválido.", 400);
  const { data, error } = await supabase
    .from("mg_maquinas")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "inativar máquina");
  if (!data) throw new RepoError("not_found", "Máquina não encontrada.", 404);
  return mapMachineRow(data as Record<string, unknown>);
}

export async function salvarSubstratoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: SubstratePayload & { id?: string },
): Promise<{ record: SubstrateRecord; created: boolean }> {
  const payload = {
    preset_origem_codigo: d.preset_origem_codigo ?? null,
    nome: d.nome,
    categoria: d.categoria,
    origem: d.origem,
    formato_tipo: d.formato_tipo,
    largura_mm: d.largura_mm,
    altura_mm: d.altura_mm,
    gramatura_g: d.gramatura_g,
    espessura_mm: d.espessura_mm,
    peso_kg: d.peso_kg,
    sentido_fibra: d.sentido_fibra,
    unidade_compra: d.unidade_compra,
    unidade_consumo: d.unidade_consumo,
    fator_conversao: d.fator_conversao,
    custo_unitario: d.custo_unitario,
    perda_tecnica_pct: d.perda_tecnica_pct,
    estoque_atual: d.estoque_atual,
    estoque_minimo: d.estoque_minimo,
    aceita_retalho_util: d.aceita_retalho_util,
    retalho_min_w_mm: d.retalho_min_w_mm,
    retalho_min_h_mm: d.retalho_min_h_mm,
    regras_calculo_json: d.regras_calculo_json,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data, error } = await supabase
      .from("mg_substratos")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .maybeSingle();

    if (error) throwPgError(error, "atualizar substrato");
    if (!data) throw new RepoError("not_found", "Substrato não encontrado.", 404);
    return { record: mapSubstrateRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_substratos")
    .insert({ ...payload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwPgError(error, "criar substrato");
  return { record: mapSubstrateRow(data as Record<string, unknown>), created: true };
}

export async function inativarSubstratoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<SubstrateRecord> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de substrato inválido.", 400);
  const { data, error } = await supabase
    .from("mg_substratos")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "inativar substrato");
  if (!data) throw new RepoError("not_found", "Substrato não encontrado.", 404);
  return mapSubstrateRow(data as Record<string, unknown>);
}

export async function salvarAcabamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: FinishPayload & { id?: string },
): Promise<{ record: FinishRecord; created: boolean }> {
  const maquinaId = d.maquina_id || null;
  const formulaId = d.formula_id || null;
  await Promise.all([
    assertOrgRecordExists(supabase, "mg_maquinas", maquinaId, organizationId, "Máquina vinculada"),
    assertOrgRecordExists(supabase, "mg_formulas", formulaId, organizationId, "Fórmula AST"),
  ]);

  const payload = {
    preset_origem_codigo: d.preset_origem_codigo ?? null,
    maquina_id: maquinaId,
    formula_id: formulaId,
    nome: d.nome,
    categoria: d.categoria,
    tipo_aplicacao: d.tipo_aplicacao,
    escala_tiragem: d.escala_tiragem,
    unidade_calculo: d.unidade_calculo,
    custo_insumo_unitario: d.custo_insumo_unitario,
    tempo_setup_min: d.tempo_setup_min,
    velocidade_hora: d.velocidade_hora,
    custo_hora_rkw: d.custo_hora_rkw,
    exige_operador: d.exige_operador,
    quebra_variavel_pct: d.quebra_variavel_pct,
    parametros_json: d.parametros_json,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data, error } = await supabase
      .from("mg_acabamentos")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .maybeSingle();

    if (error) throwPgError(error, "atualizar acabamento");
    if (!data) throw new RepoError("not_found", "Acabamento não encontrado.", 404);
    return { record: mapFinishRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_acabamentos")
    .insert({ ...payload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwPgError(error, "criar acabamento");
  return { record: mapFinishRow(data as Record<string, unknown>), created: true };
}

export async function inativarAcabamentoOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<FinishRecord> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de acabamento inválido.", 400);
  const { data, error } = await supabase
    .from("mg_acabamentos")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "inativar acabamento");
  if (!data) throw new RepoError("not_found", "Acabamento não encontrado.", 404);
  return mapFinishRow(data as Record<string, unknown>);
}

export async function salvarFormulaOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: FormulaPayload & { id?: string },
): Promise<{ record: FormulaRecord; created: boolean }> {
  const basePayload = {
    codigo: d.codigo.toUpperCase(),
    nome: d.nome,
    escopo: d.escopo,
    expressao: d.expressao,
    variaveis_aceitas_json: d.variaveis_aceitas_json,
    descricao: d.descricao ?? null,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data: existing, error: findError } = await supabase
      .from("mg_formulas")
      .select("versao")
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (findError) throwPgError(findError, "buscar fórmula");
    if (!existing) throw new RepoError("not_found", "Fórmula não encontrada.", 404);

    const nextVersao = Number(existing.versao ?? 1) + 1;
    const { data, error } = await supabase
      .from("mg_formulas")
      .update({
        ...basePayload,
        versao: nextVersao,
        updated_at: new Date().toISOString(),
      })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .single();

    if (error) throwPgError(error, "atualizar fórmula");
    return { record: mapFormulaRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_formulas")
    .insert({ ...basePayload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwPgError(error, "criar fórmula");
  return { record: mapFormulaRow(data as Record<string, unknown>), created: true };
}

export async function inativarFormulaOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<FormulaRecord> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de fórmula inválido.", 400);
  const { data, error } = await supabase
    .from("mg_formulas")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("*")
    .maybeSingle();

  if (error) throwPgError(error, "inativar fórmula");
  if (!data) throw new RepoError("not_found", "Fórmula não encontrada.", 404);
  return mapFormulaRow(data as Record<string, unknown>);
}

export async function importarPresetsOrg(
  supabase: SupabaseClient,
  organizationId: string,
  entidade: "maquina" | "substrato" | "acabamento",
  codigos?: string[],
): Promise<{ entidade: string; insertedCount: number; skippedExisting: number }> {
  const sourceList: Array<Record<string, unknown>> =
    entidade === "maquina"
      ? MG_PRESETS_MAQUINAS
      : entidade === "substrato"
        ? MG_PRESETS_SUBSTRATOS
        : MG_PRESETS_ACABAMENTOS;

  const selected =
    codigos && codigos.length > 0
      ? sourceList.filter((item) => codigos.includes(String(item.codigo ?? "")))
      : sourceList;

  const tableName =
    entidade === "maquina"
      ? "mg_maquinas"
      : entidade === "substrato"
        ? "mg_substratos"
        : "mg_acabamentos";

  const { data: existingRows, error: existingErr } = await supabase
    .from(tableName)
    .select("preset_origem_codigo")
    .eq("organization_id", organizationId)
    .not("preset_origem_codigo", "is", null);

  if (existingErr) throwPgError(existingErr, `consultar presets existentes em ${tableName}`);

  const existingCodes = new Set(
    (existingRows ?? [])
      .map((r) => (r.preset_origem_codigo ? String(r.preset_origem_codigo) : null))
      .filter((v): v is string => v !== null),
  );

  const toInsert = selected.filter((raw) => {
    const code = String(raw.codigo ?? "");
    return code.length > 0 && !existingCodes.has(code);
  });

  if (toInsert.length > 0) {
    const rowsToInsert = toInsert.map((raw) => {
      if (entidade === "maquina") {
        const d = mapPresetToMachinePayload(raw);
        return {
          organization_id: organizationId,
          preset_origem_codigo: d.preset_origem_codigo,
          rkw_centro_custo_id: null,
          nome: d.nome,
          fabricante: d.fabricante,
          modelo: d.modelo,
          categoria: d.categoria,
          grupo_maquina: d.grupo_maquina,
          tipos_midia_json: d.tipos_midia_json,
          perfis_velocidade_json: d.perfis_velocidade_json,
          operador_tempo_integral: d.operador_tempo_integral,
          tipo_alimentacao: d.tipo_alimentacao,
          formato_max_w_mm: d.formato_max_w_mm,
          formato_max_h_mm: d.formato_max_h_mm,
          formato_min_w_mm: d.formato_min_w_mm,
          formato_min_h_mm: d.formato_min_h_mm,
          pinca_mm: d.pinca_mm,
          contrapinca_mm: d.contrapinca_mm,
          margem_lateral_mm: d.margem_lateral_mm,
          kerf_mm: d.kerf_mm,
          cores_suportadas_json: d.cores_suportadas_json,
          modos_impressao_json: d.modos_impressao_json,
          tempo_acerto_min: d.tempo_acerto_min,
          perda_acerto_fixa: d.perda_acerto_fixa,
          perda_variavel_pct: d.perda_variavel_pct,
          velocidade_nominal: d.velocidade_nominal,
          unidade_velocidade: d.unidade_velocidade,
          fator_eficiencia: d.fator_eficiencia,
          consumo_kwh: d.consumo_kwh,
          valor_equipamento: d.valor_equipamento,
          valor_residual: d.valor_residual,
          vida_util_meses: d.vida_util_meses,
          horas_mes_referencia: d.horas_mes_referencia,
          depreciacao_hora: d.depreciacao_hora,
          custo_hora_rkw_manual: d.custo_hora_rkw_manual,
          custo_hora_rkw_efetivo: d.custo_hora_rkw_efetivo,
          custo_insumo_json: d.custo_insumo_json,
          parametros_especificos_json: d.parametros_especificos_json,
          ativo: true,
        };
      }
      if (entidade === "substrato") {
        const d = mapPresetToSubstratePayload(raw);
        return {
          organization_id: organizationId,
          preset_origem_codigo: d.preset_origem_codigo,
          nome: d.nome,
          categoria: d.categoria,
          origem: d.origem,
          formato_tipo: d.formato_tipo,
          largura_mm: d.largura_mm,
          altura_mm: d.altura_mm,
          gramatura_g: d.gramatura_g,
          espessura_mm: d.espessura_mm,
          peso_kg: d.peso_kg,
          sentido_fibra: d.sentido_fibra,
          unidade_compra: d.unidade_compra,
          unidade_consumo: d.unidade_consumo,
          fator_conversao: d.fator_conversao,
          custo_unitario: d.custo_unitario,
          perda_tecnica_pct: d.perda_tecnica_pct,
          estoque_atual: d.estoque_atual,
          estoque_minimo: d.estoque_minimo,
          aceita_retalho_util: d.aceita_retalho_util,
          retalho_min_w_mm: d.retalho_min_w_mm,
          retalho_min_h_mm: d.retalho_min_h_mm,
          regras_calculo_json: d.regras_calculo_json,
          ativo: true,
        };
      }
      const d = mapPresetToFinishPayload(raw);
      return {
        organization_id: organizationId,
        preset_origem_codigo: d.preset_origem_codigo,
        maquina_id: null,
        formula_id: null,
        nome: d.nome,
        categoria: d.categoria,
        tipo_aplicacao: d.tipo_aplicacao,
        escala_tiragem: d.escala_tiragem,
        unidade_calculo: d.unidade_calculo,
        custo_insumo_unitario: d.custo_insumo_unitario,
        tempo_setup_min: d.tempo_setup_min,
        velocidade_hora: d.velocidade_hora,
        custo_hora_rkw: d.custo_hora_rkw,
        exige_operador: d.exige_operador,
        quebra_variavel_pct: d.quebra_variavel_pct,
        parametros_json: d.parametros_json,
        ativo: true,
      };
    });

    const { error: insertErr } = await supabase.from(tableName).insert(rowsToInsert);
    if (insertErr) throwPgError(insertErr, `importar presets em ${tableName}`);
  }

  return {
    entidade,
    insertedCount: toInsert.length,
    skippedExisting: selected.length - toInsert.length,
  };
}
