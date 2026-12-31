import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularDepreciacaoHora, calcularHorasEfetivas, type CriterioRateioRkw } from "@/lib/metrikgraf/engine";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  type ConfigFinanceiraCompleta,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  DEFAULT_OS_ESTOQUE_FIN_CONFIG,
  normalizeConfigGeralGe4,
} from "@/lib/metrikgraf/config-geral/defaults";
import {
  calcularTotaisOrigemRkw,
  computeRkwState,
  DEFAULT_RKW_CENTROS_SEED,
  DEFAULT_RKW_DESPESAS_SEED,
  DEFAULT_RKW_INTEGRACAO,
  detectarAlertasDuplicidadeRkw,
  rotuloCenarioRkw,
  type RkwCentroRecord,
  type RkwConfigIntegracao,
  type RkwDespesaRecord,
  type RkwFuncionarioRecord,
  type RkwImobilizadoRecord,
  type RkwMaquinaRecord,
  type RkwVersaoRecord,
} from "@/lib/metrikgraf/rkw/defaults";
import { assertOrgRecordExists, isUuid, RepoError } from "@/lib/metrikgraf/cadastros/repo";
import type {
  CentroCustoRkwPayload,
  DespesaMensalRkwPayload,
  MaquinaRkwVinculoPayload,
} from "@/lib/metrikgraf/validators/rkw";

function throwRkwPgError(error: { code?: string; message?: string }, context: string): never {
  if (error.code === "23505") {
    throw new RepoError("conflict", "Já existe um registro RKW com este código.", 409);
  }
  if (error.code === "23503") {
    throw new RepoError("conflict", "Referência RKW não encontrada ou vinculada.", 409);
  }
  throw new RepoError("internal_error", `${context}: ${error.message ?? "erro desconhecido"}`, 500);
}

export function mapCentroCustoRow(r: Record<string, unknown>): RkwCentroRecord {
  return {
    id: String(r.id),
    codigo: String(r.codigo),
    nome: String(r.nome),
    tipo_centro: String(r.tipo_centro) === "auxiliar_rateio" ? "auxiliar_rateio" : "produtivo",
    horas_disponiveis_mes: Number(r.horas_disponiveis_mes ?? 0),
    eficiencia_operacional_pct: Number(r.eficiencia_operacional_pct ?? 0),
    horas_produtivas_mes: Number(r.horas_produtivas_mes ?? 0),
    area_m2: Number(r.area_m2 ?? 0),
    consumo_kwh_instalado: Number(r.consumo_kwh_instalado ?? 0),
    numero_funcionarios: Number(r.numero_funcionarios ?? 0),
    peso_rateio_indireto: Number(r.peso_rateio_indireto ?? 0),
    custo_direto_mensal: Number(r.custo_direto_mensal ?? 0),
    custo_indireto_rateado: Number(r.custo_indireto_rateado ?? 0),
    custo_hora_rkw_calculado: Number(r.custo_hora_rkw_calculado ?? 0),
    ativo: Boolean(r.ativo),
  };
}

export function mapDespesaRow(r: Record<string, unknown>): RkwDespesaRecord {
  return {
    id: String(r.id),
    centro_custo_id: r.centro_custo_id ? String(r.centro_custo_id) : null,
    categoria: String(r.categoria),
    descricao: String(r.descricao),
    valor_mensal: Number(r.valor_mensal ?? 0),
    criterio_rateio: String(r.criterio_rateio ?? "peso_produtivo") as CriterioRateioRkw,
    ratear_entre_produtivos: Boolean(r.ratear_entre_produtivos),
    ativo: Boolean(r.ativo),
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /does not exist|could not find the table/i.test(error.message ?? "");
}

export function mapFuncionarioRow(r: Record<string, unknown>): RkwFuncionarioRecord {
  return {
    id: String(r.id),
    codigo: String(r.codigo ?? ""),
    nome: String(r.nome ?? ""),
    cargo: String(r.cargo ?? ""),
    salario_bruto: Number(r.salario_bruto ?? 0),
    encargos_clt_pct: Number(r.encargos_clt_pct ?? 32.2),
    vt_dia: Number(r.vt_dia ?? 0),
    vr_dia: Number(r.vr_dia ?? 0),
    dias_uteis_mes: Number(r.dias_uteis_mes ?? 22),
    beneficios_extras_mensal: Number(r.beneficios_extras_mensal ?? 0),
    cc1_id: r.cc1_id ? String(r.cc1_id) : null,
    cc1_pct: Number(r.cc1_pct ?? 100),
    cc2_id: r.cc2_id ? String(r.cc2_id) : null,
    cc2_pct: Number(r.cc2_pct ?? 0),
    cc3_id: r.cc3_id ? String(r.cc3_id) : null,
    cc3_pct: Number(r.cc3_pct ?? 0),
    observacoes: String(r.observacoes ?? ""),
    ativo: r.ativo !== false,
  };
}

export function mapImobilizadoRow(r: Record<string, unknown>): RkwImobilizadoRecord {
  return {
    id: String(r.id),
    codigo: String(r.codigo ?? ""),
    nome: String(r.nome ?? ""),
    categoria: String(r.categoria ?? "equipamento"),
    centro_custo_id: r.centro_custo_id ? String(r.centro_custo_id) : null,
    maquina_id: r.maquina_id ? String(r.maquina_id) : null,
    valor_reposicao: Number(r.valor_reposicao ?? 0),
    vida_util_meses: Number(r.vida_util_meses ?? 60),
    valor_residual: Number(r.valor_residual ?? 0),
    depreciacao_mensal: Number(r.depreciacao_mensal ?? 0),
    observacoes: String(r.observacoes ?? ""),
    ativo: r.ativo !== false,
  };
}

function extrairIntegracaoRkw(
  configFinanceira: ConfigFinanceiraCompleta,
): RkwConfigIntegracao {
  const osCfg = configFinanceira.os_estoque_fin_config_json;
  const cenarioRaw = osCfg?.rkw_cenario_ativo;
  const cenario_ativo =
    cenarioRaw === "ms1" || cenarioRaw === "ms2" || cenarioRaw === "real"
      ? cenarioRaw
      : DEFAULT_RKW_INTEGRACAO.cenario_ativo;
  return {
    incluir_folha_funcionarios:
      osCfg?.rkw_incluir_folha_funcionarios ?? DEFAULT_RKW_INTEGRACAO.incluir_folha_funcionarios,
    incluir_imobilizado:
      osCfg?.rkw_incluir_imobilizado ?? DEFAULT_RKW_INTEGRACAO.incluir_imobilizado,
    cenario_ativo,
    ms1_pct: Number.isFinite(Number(osCfg?.rkw_ms1_pct))
      ? Number(osCfg?.rkw_ms1_pct)
      : DEFAULT_RKW_INTEGRACAO.ms1_pct,
    ms2_pct: Number.isFinite(Number(osCfg?.rkw_ms2_pct))
      ? Number(osCfg?.rkw_ms2_pct)
      : DEFAULT_RKW_INTEGRACAO.ms2_pct,
  };
}

export function mapMaquinaRkwRow(r: Record<string, unknown>): RkwMaquinaRecord {
  const insumo = (r.custo_insumo_json as Record<string, unknown> | null) ?? {};
  const paramsEsp = (r.parametros_especificos_json as Record<string, unknown> | null) ?? {};
  const calcJson = (paramsEsp.calculadora_custo_json as Record<string, unknown> | null) ?? {};
  const depEmbutida =
    calcJson.incluirDepreciacaoNoClique === true || calcJson.incluirDepreciacaoNoM2 === true;
  const especificos = Number(insumo.custo_direto_especifico_hora ?? 0);
  return {
    id: String(r.id),
    nome: String(r.nome),
    categoria: String(r.categoria),
    rkw_centro_custo_id: r.rkw_centro_custo_id ? String(r.rkw_centro_custo_id) : null,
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
    custos_diretos_especificos_hora: Number.isFinite(especificos) ? especificos : 0,
    depreciacao_embutida_no_insumo: depEmbutida,
  };
}

export function mapHistoricoVersaoRow(r: Record<string, unknown>): RkwVersaoRecord {
  return {
    id: String(r.id),
    versao_numero: Number(r.versao_numero ?? 1),
    observacao: r.observacao ? String(r.observacao) : null,
    total_despesas_mensais: Number(r.total_despesas_mensais ?? 0),
    total_horas_efetivas: Number(r.total_horas_efetivas ?? 0),
    custo_hora_medio_parque: Number(r.custo_hora_medio_parque ?? 0),
    criado_em: String(r.created_at ?? r.criado_em ?? ""),
    snapshot_json: (r.snapshot_json as Record<string, unknown> | undefined) ?? undefined,
  };
}

export async function obterConfigFinanceiraOrg(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<ConfigFinanceiraCompleta & { alerta_vencimento_dias: number }> {
  const { data, error } = await supabase
    .from("mg_config_financeira")
    .select("*")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) throwRkwPgError(error, "consultar configuração financeira");
  if (!data) {
    return {
      ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      alerta_vencimento_dias: 3,
    };
  }

  const parcelasRaw = (data.taxas_credito_parcelas_json as Record<string, unknown> | null) ?? {};
  const parcelas: Record<number, number> = { ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxas_credito_parcelas_json };
  for (const [k, v] of Object.entries(parcelasRaw)) {
    const n = Number(k);
    const val = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 12 && Number.isFinite(val)) {
      parcelas[n] = val;
    }
  }

  const cfgGeral = normalizeConfigGeralGe4({
    empresa_grafica_json: data.empresa_grafica_json,
    orcamento_config_json: data.orcamento_config_json,
    feriados_json: data.feriados_json,
    os_estoque_fin_config_json: data.os_estoque_fin_config_json,
  });

  return {
    margem_lucro_padrao_pct: Number(data.margem_lucro_padrao_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.margem_lucro_padrao_pct),
    margem_minima_alerta_pct: Number(data.margem_minima_alerta_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.margem_minima_alerta_pct),
    impostos_padrao_pct: Number(data.impostos_padrao_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.impostos_padrao_pct),
    comissao_padrao_pct: Number(data.comissao_padrao_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.comissao_padrao_pct ?? 1),
    taxa_pix_pct: Number(data.taxa_pix_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_pix_pct),
    taxa_dinheiro_pct: Number(data.taxa_dinheiro_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_dinheiro_pct),
    taxa_debito_pct: Number(data.taxa_debito_pct ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_debito_pct),
    taxas_credito_parcelas_json: parcelas,
    condicoes_pagamento_json:
      Array.isArray(data.condicoes_pagamento_json) && data.condicoes_pagamento_json.length > 0
        ? (data.condicoes_pagamento_json as ConfigFinanceiraCompleta["condicoes_pagamento_json"])
        : DEFAULT_CONFIG_FINANCEIRA_COMPLETA.condicoes_pagamento_json,
    custo_hora_homem_padrao: Number(
      data.custo_hora_homem_padrao ?? DEFAULT_CONFIG_FINANCEIRA_COMPLETA.custo_hora_homem_padrao,
    ),
    alerta_vencimento_dias: Number(data.alerta_vencimento_dias ?? 3),
    ...cfgGeral,
  };
}

export async function salvarConfigFinanceiraOrg(
  supabase: SupabaseClient,
  organizationId: string,
  patch: Partial<ConfigFinanceiraCompleta> & { alerta_vencimento_dias?: number },
): Promise<ConfigFinanceiraCompleta & { alerta_vencimento_dias: number }> {
  const atual = await obterConfigFinanceiraOrg(supabase, organizationId);
  const merged = {
    organization_id: organizationId,
    margem_lucro_padrao_pct: patch.margem_lucro_padrao_pct ?? atual.margem_lucro_padrao_pct,
    margem_minima_alerta_pct: patch.margem_minima_alerta_pct ?? atual.margem_minima_alerta_pct,
    impostos_padrao_pct: patch.impostos_padrao_pct ?? atual.impostos_padrao_pct,
    comissao_padrao_pct: patch.comissao_padrao_pct ?? atual.comissao_padrao_pct ?? 1,
    taxa_pix_pct: patch.taxa_pix_pct ?? atual.taxa_pix_pct,
    taxa_dinheiro_pct: patch.taxa_dinheiro_pct ?? atual.taxa_dinheiro_pct,
    taxa_debito_pct: patch.taxa_debito_pct ?? atual.taxa_debito_pct,
    taxas_credito_parcelas_json:
      patch.taxas_credito_parcelas_json ?? atual.taxas_credito_parcelas_json,
    condicoes_pagamento_json:
      patch.condicoes_pagamento_json ?? atual.condicoes_pagamento_json,
    custo_hora_homem_padrao: patch.custo_hora_homem_padrao ?? atual.custo_hora_homem_padrao,
    alerta_vencimento_dias: patch.alerta_vencimento_dias ?? atual.alerta_vencimento_dias,
    empresa_grafica_json: patch.empresa_grafica_json ?? atual.empresa_grafica_json,
    orcamento_config_json: patch.orcamento_config_json ?? atual.orcamento_config_json,
    feriados_json: patch.feriados_json ?? atual.feriados_json,
    os_estoque_fin_config_json: patch.os_estoque_fin_config_json ?? atual.os_estoque_fin_config_json,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("mg_config_financeira")
    .upsert(merged, { onConflict: "organization_id" });

  if (error) throwRkwPgError(error, "salvar configuração financeira");

  return obterConfigFinanceiraOrg(supabase, organizationId);
}

async function carregarFuncionariosEImobilizadoSafe(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<{
  funcionarios: RkwFuncionarioRecord[];
  imobilizado: RkwImobilizadoRecord[];
  tabelasAuxiliaresAusentes: boolean;
}> {
  const [funcRes, imobRes] = await Promise.all([
    supabase
      .from("mg_rkw_funcionarios")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("codigo", { ascending: true })
      .order("nome", { ascending: true }),
    supabase
      .from("mg_rkw_imobilizado")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("valor_reposicao", { ascending: false }),
  ]);

  let tabelasAuxiliaresAusentes = false;
  if (funcRes.error) {
    if (isMissingTableError(funcRes.error)) {
      tabelasAuxiliaresAusentes = true;
    } else {
      throwRkwPgError(funcRes.error, "listar funcionários RKW");
    }
  }
  if (imobRes.error) {
    if (isMissingTableError(imobRes.error)) {
      tabelasAuxiliaresAusentes = true;
    } else {
      throwRkwPgError(imobRes.error, "listar imobilizado RKW");
    }
  }

  return {
    funcionarios: (funcRes.data ?? []).map((r) => mapFuncionarioRow(r as Record<string, unknown>)),
    imobilizado: (imobRes.data ?? []).map((r) => mapImobilizadoRow(r as Record<string, unknown>)),
    tabelasAuxiliaresAusentes,
  };
}

export async function salvarIntegracaoRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  patch: Partial<RkwConfigIntegracao>,
): Promise<RkwConfigIntegracao> {
  const atual = await obterConfigFinanceiraOrg(supabase, organizationId);
  const osAtual = atual.os_estoque_fin_config_json ?? DEFAULT_OS_ESTOQUE_FIN_CONFIG;
  const nextOs = {
    ...DEFAULT_OS_ESTOQUE_FIN_CONFIG,
    ...osAtual,
    rkw_incluir_folha_funcionarios:
      patch.incluir_folha_funcionarios ??
      osAtual.rkw_incluir_folha_funcionarios ??
      DEFAULT_RKW_INTEGRACAO.incluir_folha_funcionarios,
    rkw_incluir_imobilizado:
      patch.incluir_imobilizado ??
      osAtual.rkw_incluir_imobilizado ??
      DEFAULT_RKW_INTEGRACAO.incluir_imobilizado,
    rkw_cenario_ativo:
      patch.cenario_ativo ??
      osAtual.rkw_cenario_ativo ??
      DEFAULT_RKW_INTEGRACAO.cenario_ativo,
    rkw_ms1_pct:
      patch.ms1_pct ?? osAtual.rkw_ms1_pct ?? DEFAULT_RKW_INTEGRACAO.ms1_pct,
    rkw_ms2_pct:
      patch.ms2_pct ?? osAtual.rkw_ms2_pct ?? DEFAULT_RKW_INTEGRACAO.ms2_pct,
  };
  const saved = await salvarConfigFinanceiraOrg(supabase, organizationId, {
    os_estoque_fin_config_json: nextOs,
  });
  return extrairIntegracaoRkw(saved);
}

export async function listarEstadoRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  includeInactive = false,
) {
  let centrosQ = supabase
    .from("mg_rkw_centros_custo")
    .select("*")
    .eq("organization_id", organizationId)
    .order("tipo_centro", { ascending: false })
    .order("codigo");

  let despesasQ = supabase
    .from("mg_rkw_despesas_mensais")
    .select("*")
    .eq("organization_id", organizationId)
    .order("valor_mensal", { ascending: false })
    .order("descricao");

  if (!includeInactive) {
    centrosQ = centrosQ.eq("ativo", true);
    despesasQ = despesasQ.eq("ativo", true);
  }

  const [centrosRes, despesasRes, maquinasRes, versoesRes, configFinanceira, auxRes] = await Promise.all([
    centrosQ,
    despesasQ,
    supabase
      .from("mg_maquinas")
      .select(
        "id, nome, categoria, rkw_centro_custo_id, valor_equipamento, valor_residual, vida_util_meses, horas_mes_referencia, depreciacao_hora, custo_hora_rkw_manual, custo_hora_rkw_efetivo, custo_insumo_json, parametros_especificos_json",
      )
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("nome"),
    supabase
      .from("mg_rkw_historico_versoes")
      .select(
        "id, versao_numero, observacao, total_despesas_mensais, total_horas_efetivas, custo_hora_medio_parque, snapshot_json, created_at",
      )
      .eq("organization_id", organizationId)
      .order("versao_numero", { ascending: false })
      .limit(25),
    obterConfigFinanceiraOrg(supabase, organizationId),
    carregarFuncionariosEImobilizadoSafe(supabase, organizationId),
  ]);

  if (centrosRes.error) throwRkwPgError(centrosRes.error, "listar centros RKW");
  if (despesasRes.error) throwRkwPgError(despesasRes.error, "listar despesas RKW");
  if (maquinasRes.error) throwRkwPgError(maquinasRes.error, "listar máquinas RKW");
  if (versoesRes.error) throwRkwPgError(versoesRes.error, "listar histórico RKW");

  const centros = (centrosRes.data ?? []).map((r) => mapCentroCustoRow(r as Record<string, unknown>));
  const despesas = (despesasRes.data ?? []).map((r) => mapDespesaRow(r as Record<string, unknown>));
  const maquinas = (maquinasRes.data ?? []).map((r) => mapMaquinaRkwRow(r as Record<string, unknown>));
  const versoes = (versoesRes.data ?? []).map((r) => mapHistoricoVersaoRow(r as Record<string, unknown>));
  const { funcionarios, imobilizado, tabelasAuxiliaresAusentes } = auxRes;
  const rkwIntegracao = extrairIntegracaoRkw(configFinanceira);

  const resultado = computeRkwState(centros, despesas, maquinas, {
    funcionarios,
    imobilizado,
    integracao: rkwIntegracao,
  });
  const totaisOrigem = calcularTotaisOrigemRkw(centros, despesas, maquinas, {
    funcionarios,
    imobilizado,
    integracao: rkwIntegracao,
  });
  const alertasDuplicidade = detectarAlertasDuplicidadeRkw({
    centros,
    despesas,
    maquinas,
    funcionarios,
    imobilizado,
    integracao: rkwIntegracao,
    custoHoraHomemPadrao: configFinanceira.custo_hora_homem_padrao ?? 0,
  });

  const ultimaVersao = versoes[0];
  const pendenteReprocessamento =
    centros.some((c) => {
      if (!c.ativo) return false;
      const calc = resultado.centros.find((rc) => rc.id === c.id);
      return calc ? Math.abs(calc.custoHoraBaseSetor - c.custo_hora_rkw_calculado) > 0.01 : false;
    }) ||
    maquinas.some((m) => {
      const calc = resultado.maquinas.find((rm) => rm.id === m.id);
      return calc
        ? Math.abs(calc.custoHoraRkwEfetivo - m.custo_hora_rkw_efetivo) > 0.01 ||
          Math.abs(calc.depreciacaoHora - m.depreciacao_hora) > 0.01
        : false;
    }) ||
    (ultimaVersao
      ? Math.abs(ultimaVersao.total_despesas_mensais - resultado.totalDespesasMensais) > 0.01
      : centros.length > 0);

  return {
    centros,
    despesas,
    maquinas,
    funcionarios,
    imobilizado,
    rkwIntegracao,
    totaisOrigem,
    alertasDuplicidade,
    tabelasAuxiliaresAusentes,
    versoes,
    resultado,
    pendenteReprocessamento,
    configFinanceira,
  };
}

export async function salvarCentroRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: CentroCustoRkwPayload & { id?: string },
): Promise<{ record: RkwCentroRecord; created: boolean }> {
  const horasEfetivas =
    d.tipo_centro === "produtivo"
      ? calcularHorasEfetivas(d.horas_disponiveis_mes, d.eficiencia_operacional_pct)
      : 0;

  const payload = {
    codigo: d.codigo,
    nome: d.nome,
    tipo_centro: d.tipo_centro,
    horas_disponiveis_mes: d.horas_disponiveis_mes,
    eficiencia_operacional_pct: d.eficiencia_operacional_pct,
    horas_produtivas_mes: horasEfetivas,
    area_m2: d.area_m2,
    consumo_kwh_instalado: d.consumo_kwh_instalado,
    numero_funcionarios: d.numero_funcionarios,
    peso_rateio_indireto: d.peso_rateio_indireto,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data, error } = await supabase
      .from("mg_rkw_centros_custo")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .maybeSingle();

    if (error) throwRkwPgError(error, "atualizar centro RKW");
    if (!data) throw new RepoError("not_found", "Centro de custo RKW não encontrado.", 404);
    return { record: mapCentroCustoRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_rkw_centros_custo")
    .insert({ ...payload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwRkwPgError(error, "criar centro RKW");
  return { record: mapCentroCustoRow(data as Record<string, unknown>), created: true };
}

export async function inativarCentroRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<RkwCentroRecord> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de centro RKW inválido.", 400);
  const { data, error } = await supabase
    .from("mg_rkw_centros_custo")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", organizationId)
    .select("*")
    .maybeSingle();

  if (error) throwRkwPgError(error, "inativar centro RKW");
  if (!data) throw new RepoError("not_found", "Centro de custo RKW não encontrado.", 404);
  return mapCentroCustoRow(data as Record<string, unknown>);
}

export async function salvarDespesaRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  d: DespesaMensalRkwPayload & { id?: string },
): Promise<{ record: RkwDespesaRecord; created: boolean }> {
  const centroCustoId = d.centro_custo_id || null;
  await assertOrgRecordExists(
    supabase,
    "mg_rkw_centros_custo",
    centroCustoId,
    organizationId,
    "Centro de custo RKW",
  );

  const payload = {
    centro_custo_id: centroCustoId,
    categoria: d.categoria,
    descricao: d.descricao,
    valor_mensal: d.valor_mensal,
    criterio_rateio: d.criterio_rateio,
    ratear_entre_produtivos: d.ratear_entre_produtivos,
    ativo: d.ativo,
  };

  if (isUuid(d.id)) {
    const { data, error } = await supabase
      .from("mg_rkw_despesas_mensais")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("organization_id", organizationId)
      .select("*")
      .maybeSingle();

    if (error) throwRkwPgError(error, "atualizar despesa RKW");
    if (!data) throw new RepoError("not_found", "Despesa mensal RKW não encontrada.", 404);
    return { record: mapDespesaRow(data as Record<string, unknown>), created: false };
  }

  const { data, error } = await supabase
    .from("mg_rkw_despesas_mensais")
    .insert({ ...payload, organization_id: organizationId })
    .select("*")
    .single();

  if (error) throwRkwPgError(error, "criar despesa RKW");
  return { record: mapDespesaRow(data as Record<string, unknown>), created: true };
}

export async function inativarDespesaRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  id: string,
): Promise<{ id: string; deleted: boolean }> {
  if (!isUuid(id)) throw new RepoError("validation_failed", "ID de despesa RKW inválido.", 400);
  const { error } = await supabase
    .from("mg_rkw_despesas_mensais")
    .delete()
    .eq("id", id)
    .eq("organization_id", organizationId);

  if (error) throwRkwPgError(error, "excluir despesa RKW");
  return { id, deleted: true };
}

export async function vincularMaquinaRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  maquinaId: string,
  d: MaquinaRkwVinculoPayload,
): Promise<RkwMaquinaRecord> {
  if (!isUuid(maquinaId)) {
    throw new RepoError("validation_failed", "ID de máquina inválido.", 400);
  }

  const { data: prevRow, error: prevErr } = await supabase
    .from("mg_maquinas")
    .select("*")
    .eq("id", maquinaId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (prevErr) throwRkwPgError(prevErr, "consultar máquina");
  if (!prevRow) throw new RepoError("not_found", "Máquina não encontrada.", 404);

  const prev = mapMaquinaRkwRow(prevRow as Record<string, unknown>);
  const nextCentroId =
    d.rkw_centro_custo_id !== undefined ? d.rkw_centro_custo_id : prev.rkw_centro_custo_id;
  const nextManual =
    d.custo_hora_rkw_manual !== undefined ? d.custo_hora_rkw_manual : prev.custo_hora_rkw_manual;
  const nextEquip = d.valor_equipamento ?? prev.valor_equipamento;
  const nextResid = d.valor_residual ?? prev.valor_residual;
  const nextVida = d.vida_util_meses ?? prev.vida_util_meses;
  const nextHoras = d.horas_mes_referencia ?? prev.horas_mes_referencia;
  const nextDep = prev.depreciacao_embutida_no_insumo
    ? 0
    : calcularDepreciacaoHora(nextEquip, nextResid, nextVida, nextHoras);

  let baseSetor = 0;
  if (nextCentroId) {
    if (!isUuid(nextCentroId)) {
      throw new RepoError("validation_failed", "Centro de custo RKW inválido.", 422);
    }
    const { data: ccRow, error: ccErr } = await supabase
      .from("mg_rkw_centros_custo")
      .select("custo_hora_rkw_calculado")
      .eq("id", nextCentroId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (ccErr) throwRkwPgError(ccErr, "consultar centro RKW da máquina");
    if (!ccRow) {
      throw new RepoError(
        "not_found",
        "Centro de custo RKW não encontrado para esta organização.",
        404,
      );
    }
    baseSetor = Number(ccRow.custo_hora_rkw_calculado ?? 0);
  }

  const efetivo =
    nextManual !== null && nextManual > 0
      ? nextManual
      : Math.round((baseSetor + nextDep + prev.custos_diretos_especificos_hora) * 100) / 100;

  const { data: updated, error: updErr } = await supabase
    .from("mg_maquinas")
    .update({
      rkw_centro_custo_id: nextCentroId,
      custo_hora_rkw_manual: nextManual,
      valor_equipamento: nextEquip,
      valor_residual: nextResid,
      vida_util_meses: nextVida,
      horas_mes_referencia: nextHoras,
      depreciacao_hora: nextDep,
      custo_hora_rkw_efetivo: efetivo,
      updated_at: new Date().toISOString(),
    })
    .eq("id", maquinaId)
    .eq("organization_id", organizationId)
    .select("*")
    .single();

  if (updErr) throwRkwPgError(updErr, "vincular máquina ao RKW");
  return mapMaquinaRkwRow(updated as Record<string, unknown>);
}

export async function importarModeloRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
): Promise<{ seeded: boolean; centrosCriados: number; despesasCriadas: number }> {
  const { count, error: countErr } = await supabase
    .from("mg_rkw_centros_custo")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  if (countErr) throwRkwPgError(countErr, "verificar centros existentes");
  if ((count ?? 0) > 0) {
    return { seeded: false, centrosCriados: 0, despesasCriadas: 0 };
  }

  const centrosRows = DEFAULT_RKW_CENTROS_SEED.map((c) => {
    const horasEfetivas =
      c.tipo_centro === "produtivo"
        ? calcularHorasEfetivas(c.horas_disponiveis_mes, c.eficiencia_operacional_pct)
        : 0;
    return {
      organization_id: organizationId,
      codigo: c.codigo,
      nome: c.nome,
      tipo_centro: c.tipo_centro,
      horas_disponiveis_mes: c.horas_disponiveis_mes,
      eficiencia_operacional_pct: c.eficiencia_operacional_pct,
      horas_produtivas_mes: horasEfetivas,
      area_m2: c.area_m2,
      consumo_kwh_instalado: c.consumo_kwh_instalado,
      numero_funcionarios: c.numero_funcionarios,
      peso_rateio_indireto: c.peso_rateio_indireto,
      ativo: true,
    };
  });

  const { data: insertedCentros, error: insCentrosErr } = await supabase
    .from("mg_rkw_centros_custo")
    .insert(centrosRows)
    .select("id, codigo");

  if (insCentrosErr) throwRkwPgError(insCentrosErr, "importar centros modelo RKW");

  const codigoToId = new Map<string, string>();
  for (const row of insertedCentros ?? []) {
    codigoToId.set(String(row.codigo), String(row.id));
  }

  const despesasRows = DEFAULT_RKW_DESPESAS_SEED.map((d) => ({
    organization_id: organizationId,
    centro_custo_id: d.centroCodigo ? (codigoToId.get(d.centroCodigo) ?? null) : null,
    categoria: d.categoria,
    descricao: d.descricao,
    valor_mensal: d.valor_mensal,
    criterio_rateio: d.criterio_rateio,
    ratear_entre_produtivos: d.ratear_entre_produtivos,
    ativo: true,
  }));

  const { error: insDespErr } = await supabase
    .from("mg_rkw_despesas_mensais")
    .insert(despesasRows);

  if (insDespErr) throwRkwPgError(insDespErr, "importar despesas modelo RKW");

  return {
    seeded: true,
    centrosCriados: centrosRows.length,
    despesasCriadas: despesasRows.length,
  };
}

export async function reprocessarRkwOrg(
  supabase: SupabaseClient,
  organizationId: string,
  opts?: { userId?: string | null; observacao?: string },
) {
  const [centrosRes, despesasRes, maquinasRes, lastVerRes, configFinanceira, auxRes] = await Promise.all([
    supabase
      .from("mg_rkw_centros_custo")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true)
      .order("codigo"),
    supabase
      .from("mg_rkw_despesas_mensais")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("ativo", true),
    supabase
      .from("mg_maquinas")
      .select(
        "id, nome, categoria, rkw_centro_custo_id, valor_equipamento, valor_residual, vida_util_meses, horas_mes_referencia, depreciacao_hora, custo_hora_rkw_manual, custo_hora_rkw_efetivo, custo_insumo_json, parametros_especificos_json",
      )
      .eq("organization_id", organizationId)
      .eq("ativo", true),
    supabase
      .from("mg_rkw_historico_versoes")
      .select("versao_numero")
      .eq("organization_id", organizationId)
      .order("versao_numero", { ascending: false })
      .limit(1)
      .maybeSingle(),
    obterConfigFinanceiraOrg(supabase, organizationId),
    carregarFuncionariosEImobilizadoSafe(supabase, organizationId),
  ]);

  if (centrosRes.error) throwRkwPgError(centrosRes.error, "carregar centros para reprocessar");
  if (despesasRes.error) throwRkwPgError(despesasRes.error, "carregar despesas para reprocessar");
  if (maquinasRes.error) throwRkwPgError(maquinasRes.error, "carregar máquinas para reprocessar");
  if (lastVerRes.error) throwRkwPgError(lastVerRes.error, "consultar versão anterior RKW");

  const centros = (centrosRes.data ?? []).map((r) => mapCentroCustoRow(r as Record<string, unknown>));
  const despesas = (despesasRes.data ?? []).map((r) => mapDespesaRow(r as Record<string, unknown>));
  const maquinas = (maquinasRes.data ?? []).map((r) => mapMaquinaRkwRow(r as Record<string, unknown>));
  const rkwIntegracao = extrairIntegracaoRkw(configFinanceira);

  const resultado = computeRkwState(centros, despesas, maquinas, {
    funcionarios: auxRes.funcionarios,
    imobilizado: auxRes.imobilizado,
    integracao: rkwIntegracao,
  });
  const nowIso = new Date().toISOString();

  await Promise.all([
    ...resultado.centros.map(async (cRes) => {
      const { error } = await supabase
        .from("mg_rkw_centros_custo")
        .update({
          horas_produtivas_mes: cRes.horasEfetivasMes,
          custo_direto_mensal: cRes.custoDiretoMensal,
          custo_indireto_rateado: cRes.custoIndiretoRateado,
          custo_hora_rkw_calculado: cRes.custoHoraBaseSetor,
          updated_at: nowIso,
        })
        .eq("id", cRes.id)
        .eq("organization_id", organizationId);
      if (error) throwRkwPgError(error, `atualizar centro RKW ${cRes.codigo}`);
    }),
    ...resultado.maquinas.map(async (mRes) => {
      const { error } = await supabase
        .from("mg_maquinas")
        .update({
          depreciacao_hora: mRes.depreciacaoHora,
          custo_hora_rkw_efetivo: mRes.custoHoraRkwEfetivo,
          updated_at: nowIso,
        })
        .eq("id", mRes.id)
        .eq("organization_id", organizationId);
      if (error) throwRkwPgError(error, `atualizar máquina RKW ${mRes.nome}`);
    }),
  ]);

  const nextVersion = Number(lastVerRes.data?.versao_numero ?? 0) + 1;
  const cenarioLabel = rotuloCenarioRkw(rkwIntegracao);
  const observacao = opts?.observacao
    ? `${opts.observacao} • ${cenarioLabel}`
    : `Reprocessamento manual do Mapa RKW • ${cenarioLabel}`;

  const { data: insertedVer, error: verErr } = await supabase
    .from("mg_rkw_historico_versoes")
    .insert({
      organization_id: organizationId,
      versao_numero: nextVersion,
      usuario_id: opts?.userId ?? null,
      observacao,
      total_despesas_mensais: resultado.totalDespesasMensais,
      total_horas_efetivas: resultado.totalHorasEfetivasProdutivas,
      custo_hora_medio_parque: resultado.custoHoraMedioParque,
      snapshot_json: resultado as unknown as Record<string, unknown>,
    })
    .select("*")
    .single();

  if (verErr) throwRkwPgError(verErr, "registrar versão histórica RKW");

  const versao = mapHistoricoVersaoRow(insertedVer as Record<string, unknown>);
  const state = await listarEstadoRkwOrg(supabase, organizationId, false);
  return { versao, state };
}
