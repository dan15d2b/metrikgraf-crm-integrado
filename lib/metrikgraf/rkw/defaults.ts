import {
  calcularMapaRkw,
  round,
  type CentroCustoRkwInput,
  type CriterioRateioRkw,
  type DespesaMensalRkwInput,
  type MaquinaRkwInput,
  type ResultadoMapaRkw,
} from "@/lib/metrikgraf/engine";

export interface RkwCentroRecord {
  id: string;
  codigo: string;
  nome: string;
  tipo_centro: "produtivo" | "auxiliar_rateio";
  horas_disponiveis_mes: number;
  eficiencia_operacional_pct: number;
  horas_produtivas_mes: number;
  area_m2: number;
  consumo_kwh_instalado: number;
  numero_funcionarios: number;
  peso_rateio_indireto: number;
  custo_direto_mensal: number;
  custo_indireto_rateado: number;
  custo_hora_rkw_calculado: number;
  ativo: boolean;
}

export interface RkwDespesaRecord {
  id: string;
  centro_custo_id: string | null;
  categoria: string;
  descricao: string;
  valor_mensal: number;
  criterio_rateio: CriterioRateioRkw;
  ratear_entre_produtivos: boolean;
  ativo: boolean;
}

export interface RkwMaquinaRecord {
  id: string;
  nome: string;
  categoria: string;
  rkw_centro_custo_id: string | null;
  valor_equipamento: number;
  valor_residual: number;
  vida_util_meses: number;
  horas_mes_referencia: number;
  depreciacao_hora: number;
  custo_hora_rkw_manual: number | null;
  custo_hora_rkw_efetivo: number;
  custos_diretos_especificos_hora: number;
  /** True quando a Calculadora de Custo já inclui depreciação no clique/m². */
  depreciacao_embutida_no_insumo?: boolean;
}

export interface RkwFuncionarioRecord {
  id: string;
  codigo: string;
  nome: string;
  cargo: string;
  salario_bruto: number;
  encargos_clt_pct: number;
  vt_dia: number;
  vr_dia: number;
  dias_uteis_mes: number;
  beneficios_extras_mensal: number;
  cc1_id: string | null;
  cc1_pct: number;
  cc2_id: string | null;
  cc2_pct: number;
  cc3_id: string | null;
  cc3_pct: number;
  observacoes: string;
  ativo?: boolean;
}

export interface RkwImobilizadoRecord {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  centro_custo_id: string | null;
  maquina_id: string | null;
  valor_reposicao: number;
  vida_util_meses: number;
  valor_residual: number;
  depreciacao_mensal: number;
  observacoes: string;
  ativo?: boolean;
}

export type RkwCenarioPublicacaoId = "real" | "ms1" | "ms2";

export interface RkwConfigIntegracao {
  incluir_folha_funcionarios: boolean;
  incluir_imobilizado: boolean;
  cenario_ativo: RkwCenarioPublicacaoId;
  ms1_pct: number;
  ms2_pct: number;
}

export const DEFAULT_RKW_INTEGRACAO: RkwConfigIntegracao = {
  incluir_folha_funcionarios: true,
  incluir_imobilizado: true,
  cenario_ativo: "real",
  ms1_pct: 15,
  ms2_pct: -10,
};

export interface RkwAlertaDuplicidade {
  id: string;
  tipo: "depreciacao_dupla" | "folha_x_hora_homem" | "folha_x_despesa_manual" | "imobilizado_x_maquina";
  severidade: "critico" | "atencao" | "info";
  titulo: string;
  descricao: string;
  acaoSugerida?: "zerar_hora_homem" | "reprocessar" | null;
}

export interface RkwTotaisOrigem {
  despesasManuaisMensal: number;
  folhaFuncionariosMensal: number;
  depreciacaoImobilizadoMensal: number;
  imobilizadoIgnoradoPorMaquinaQtd: number;
  totalMensalIntegrado: number;
}

export interface RkwVersaoRecord {
  id: string;
  versao_numero: number;
  observacao: string | null;
  total_despesas_mensais: number;
  total_horas_efetivas: number;
  custo_hora_medio_parque: number;
  criado_em: string;
  snapshot_json?: Record<string, unknown>;
}

export function calcularCustoMensalFuncionario(f: Pick<
  RkwFuncionarioRecord,
  "salario_bruto" | "encargos_clt_pct" | "vt_dia" | "vr_dia" | "dias_uteis_mes" | "beneficios_extras_mensal"
>) {
  const sal = Math.max(0, Number(f.salario_bruto) || 0);
  const enc = round(sal * (Math.max(0, Number(f.encargos_clt_pct) || 0) / 100), 2);
  const dias = Math.max(1, Number(f.dias_uteis_mes) || 22);
  const vt = round(Math.max(0, Number(f.vt_dia) || 0) * dias, 2);
  const vr = round(Math.max(0, Number(f.vr_dia) || 0) * dias, 2);
  const ext = Math.max(0, Number(f.beneficios_extras_mensal) || 0);
  return {
    sal,
    enc,
    vt,
    vr,
    ext,
    total: round(sal + enc + vt + vr + ext, 2),
  };
}

export function calcularDepreciacaoMensalBem(b: Pick<
  RkwImobilizadoRecord,
  "valor_reposicao" | "valor_residual" | "vida_util_meses" | "depreciacao_mensal"
>): number {
  const rep = Math.max(0, Number(b.valor_reposicao) || 0);
  const res = Math.max(0, Number(b.valor_residual) || 0);
  const vida = Math.max(1, Number(b.vida_util_meses) || 60);
  const calc = rep > res ? round((rep - res) / vida, 2) : 0;
  if (calc > 0) return calc;
  return Math.max(0, Number(b.depreciacao_mensal) || 0);
}

export function obterMultiplicadorCenarioRkw(integracao?: Partial<RkwConfigIntegracao>): number {
  const ativo = integracao?.cenario_ativo ?? "real";
  if (ativo === "ms1") {
    const pct = Number(integracao?.ms1_pct ?? DEFAULT_RKW_INTEGRACAO.ms1_pct);
    return Math.max(0.1, 1 + (Number.isFinite(pct) ? pct : 0) / 100);
  }
  if (ativo === "ms2") {
    const pct = Number(integracao?.ms2_pct ?? DEFAULT_RKW_INTEGRACAO.ms2_pct);
    return Math.max(0.1, 1 + (Number.isFinite(pct) ? pct : 0) / 100);
  }
  return 1;
}

export function rotuloCenarioRkw(integracao?: Partial<RkwConfigIntegracao>): string {
  const ativo = integracao?.cenario_ativo ?? "real";
  if (ativo === "ms1") {
    const pct = Number(integracao?.ms1_pct ?? DEFAULT_RKW_INTEGRACAO.ms1_pct);
    return `Cenário Segurança (${pct >= 0 ? "+" : ""}${pct}%)`;
  }
  if (ativo === "ms2") {
    const pct = Number(integracao?.ms2_pct ?? DEFAULT_RKW_INTEGRACAO.ms2_pct);
    return `Cenário Volume (${pct >= 0 ? "+" : ""}${pct}%)`;
  }
  return "Custo Real (0%)";
}

export function buildDespesasSinteticasFuncionarios(
  funcionarios: RkwFuncionarioRecord[],
  centros: RkwCentroRecord[],
): DespesaMensalRkwInput[] {
  const activeCentros = new Map(centros.filter((c) => c.ativo).map((c) => [c.id, c]));
  const result: DespesaMensalRkwInput[] = [];

  for (const f of funcionarios) {
    if (f.ativo === false) continue;
    const { total } = calcularCustoMensalFuncionario(f);
    if (total <= 0) continue;

    const rawAllocs: Array<{ ccId: string; pct: number }> = [];
    const pairs: Array<[string | null | undefined, number | undefined]> = [
      [f.cc1_id, f.cc1_pct],
      [f.cc2_id, f.cc2_pct],
      [f.cc3_id, f.cc3_pct],
    ];
    for (const [ccId, pctRaw] of pairs) {
      const pct = Math.max(0, Number(pctRaw) || 0);
      if (ccId && activeCentros.has(ccId) && pct > 0) {
        rawAllocs.push({ ccId, pct });
      }
    }

    if (rawAllocs.length === 0) {
      result.push({
        id: `func-${f.id}-global`,
        centroCustoId: null,
        categoria: "Folha (Funcionários)",
        descricao: `${f.nome}${f.cargo ? ` (${f.cargo})` : ""}`,
        valorMensal: total,
        criterioRateio: "peso_produtivo",
        ratearEntreProdutivos: true,
      });
      continue;
    }

    const sumPct = rawAllocs.reduce((acc, a) => acc + a.pct, 0);
    const divisor = sumPct > 100 ? sumPct : 100;
    let alocado = 0;

    rawAllocs.forEach((a, idx) => {
      const cc = activeCentros.get(a.ccId)!;
      const isLastAndFull = idx === rawAllocs.length - 1 && sumPct >= 100;
      const parcela = isLastAndFull
        ? round(Math.max(0, total - alocado), 2)
        : round(total * (a.pct / divisor), 2);
      alocado = round(alocado + parcela, 2);
      if (parcela <= 0) return;
      const isAux = cc.tipo_centro === "auxiliar_rateio";
      result.push({
        id: `func-${f.id}-cc-${idx + 1}`,
        centroCustoId: cc.id,
        categoria: "Folha (Funcionários)",
        descricao: `${f.nome} (${round((a.pct / divisor) * 100, 1)}% em ${cc.codigo})`,
        valorMensal: parcela,
        criterioRateio: isAux ? "peso_produtivo" : "direto_cc",
        ratearEntreProdutivos: isAux,
      });
    });

    const sobra = round(total - alocado, 2);
    if (sobra > 0.01) {
      result.push({
        id: `func-${f.id}-sobra`,
        centroCustoId: null,
        categoria: "Folha (Funcionários)",
        descricao: `${f.nome} (saldo não alocado)`,
        valorMensal: sobra,
        criterioRateio: "peso_produtivo",
        ratearEntreProdutivos: true,
      });
    }
  }

  return result;
}

export function buildDespesasSinteticasImobilizado(
  bens: RkwImobilizadoRecord[],
  centros: RkwCentroRecord[],
  maquinas: RkwMaquinaRecord[],
): { despesas: DespesaMensalRkwInput[]; ignoradosPorMaquina: RkwImobilizadoRecord[] } {
  const activeCentros = new Map(centros.filter((c) => c.ativo).map((c) => [c.id, c]));
  const maqById = new Map(maquinas.map((m) => [m.id, m]));
  const despesas: DespesaMensalRkwInput[] = [];
  const ignoradosPorMaquina: RkwImobilizadoRecord[] = [];

  for (const b of bens) {
    if (b.ativo === false) continue;
    const depMensal = calcularDepreciacaoMensalBem(b);
    if (depMensal <= 0) continue;

    // Se o bem estiver vinculado a uma máquina que já calcula depreciação (no RKW ou no clique/m²),
    // pula no rateio geral para impedir cobrança duplicada.
    if (b.maquina_id) {
      const m = maqById.get(b.maquina_id);
      if (m && (m.depreciacao_hora > 0 || m.valor_equipamento > m.valor_residual || m.depreciacao_embutida_no_insumo)) {
        ignoradosPorMaquina.push(b);
        continue;
      }
    }

    const cc = b.centro_custo_id ? activeCentros.get(b.centro_custo_id) : undefined;
    const isAux = !cc || cc.tipo_centro === "auxiliar_rateio";
    despesas.push({
      id: `imob-${b.id}`,
      centroCustoId: cc ? cc.id : null,
      categoria: "Depreciação (Imobilizado)",
      descricao: b.nome,
      valorMensal: depMensal,
      criterioRateio: isAux ? "peso_produtivo" : "direto_cc",
      ratearEntreProdutivos: isAux,
    });
  }

  return { despesas, ignoradosPorMaquina };
}

export interface ComputeRkwOptions {
  funcionarios?: RkwFuncionarioRecord[];
  imobilizado?: RkwImobilizadoRecord[];
  integracao?: Partial<RkwConfigIntegracao>;
}

export function calcularTotaisOrigemRkw(
  centros: RkwCentroRecord[],
  despesas: RkwDespesaRecord[],
  maquinas: RkwMaquinaRecord[],
  opts?: ComputeRkwOptions,
): RkwTotaisOrigem {
  const integracao = { ...DEFAULT_RKW_INTEGRACAO, ...(opts?.integracao ?? {}) };
  const despesasManuaisMensal = round(
    despesas.filter((d) => d.ativo).reduce((acc, d) => acc + Math.max(0, d.valor_mensal), 0),
    2,
  );
  const funcItems = integracao.incluir_folha_funcionarios
    ? buildDespesasSinteticasFuncionarios(opts?.funcionarios ?? [], centros)
    : [];
  const imobRes = integracao.incluir_imobilizado
    ? buildDespesasSinteticasImobilizado(opts?.imobilizado ?? [], centros, maquinas)
    : { despesas: [], ignoradosPorMaquina: [] };

  const folhaFuncionariosMensal = round(funcItems.reduce((acc, d) => acc + d.valorMensal, 0), 2);
  const depreciacaoImobilizadoMensal = round(imobRes.despesas.reduce((acc, d) => acc + d.valorMensal, 0), 2);

  return {
    despesasManuaisMensal,
    folhaFuncionariosMensal,
    depreciacaoImobilizadoMensal,
    imobilizadoIgnoradoPorMaquinaQtd: imobRes.ignoradosPorMaquina.length,
    totalMensalIntegrado: round(
      despesasManuaisMensal + folhaFuncionariosMensal + depreciacaoImobilizadoMensal,
      2,
    ),
  };
}

export function detectarAlertasDuplicidadeRkw(params: {
  centros: RkwCentroRecord[];
  despesas: RkwDespesaRecord[];
  maquinas: RkwMaquinaRecord[];
  funcionarios: RkwFuncionarioRecord[];
  imobilizado: RkwImobilizadoRecord[];
  integracao?: Partial<RkwConfigIntegracao>;
  custoHoraHomemPadrao: number;
}): RkwAlertaDuplicidade[] {
  const integracao = { ...DEFAULT_RKW_INTEGRACAO, ...(params.integracao ?? {}) };
  const alertas: RkwAlertaDuplicidade[] = [];

  const ativosFunc = params.funcionarios.filter((f) => f.ativo !== false && calcularCustoMensalFuncionario(f).total > 0);
  const despesasFolhaManual = params.despesas.filter(
    (d) =>
      d.ativo &&
      d.valor_mensal > 0 &&
      /sal[aá]rio|folha|operador|m[aã]o de obra|encargos/i.test(`${d.categoria} ${d.descricao}`),
  );
  const temFolhaNoRkw =
    (integracao.incluir_folha_funcionarios && ativosFunc.length > 0) || despesasFolhaManual.length > 0;

  if (temFolhaNoRkw && params.custoHoraHomemPadrao > 0) {
    alertas.push({
      id: "folha-x-hora-homem",
      tipo: "folha_x_hora_homem",
      severidade: "critico",
      titulo: "Atenção: Mão de obra pode estar sendo cobrada duas vezes",
      descricao: `Você tem folha de pagamento ativa no RKW e também o campo "Hora-Homem Padrão" em R$ ${params.custoHoraHomemPadrao.toFixed(2).replace(".", ",")}/h. Para cobrar a equipe apenas pelo RKW sem duplicar, zere a Hora-Homem.`,
      acaoSugerida: "zerar_hora_homem",
    });
  }

  if (integracao.incluir_folha_funcionarios && ativosFunc.length > 0 && despesasFolhaManual.length > 0) {
    const nomes = despesasFolhaManual.slice(0, 2).map((d) => `"${d.descricao}"`).join(", ");
    alertas.push({
      id: "folha-x-despesa-manual",
      tipo: "folha_x_despesa_manual",
      severidade: "atencao",
      titulo: "Confira se a folha não está lançada em dois lugares",
      descricao: `${ativosFunc.length} funcionário(s) já estão entrando automaticamente no RKW e há também despesa manual de folha (${nomes}). Remova a despesa manual se ela representar os mesmos salários.`,
      acaoSugerida: null,
    });
  }

  const maqsDepNoInsumo = params.maquinas.filter((m) => m.depreciacao_embutida_no_insumo);
  if (maqsDepNoInsumo.length > 0) {
    alertas.push({
      id: "depreciacao-protegida",
      tipo: "depreciacao_dupla",
      severidade: "info",
      titulo: `Proteção automática de depreciação ativa (${maqsDepNoInsumo.length} máquina${maqsDepNoInsumo.length > 1 ? "s" : ""})`,
      descricao: `${maqsDepNoInsumo.map((m) => m.nome).slice(0, 3).join(", ")} já inclui depreciação no preço do clique/m² pela Calculadora — o RKW zerou a depreciação/hora automaticamente para não cobrar dobrado.`,
      acaoSugerida: null,
    });
  }

  if (integracao.incluir_imobilizado && params.imobilizado.length > 0) {
    const { ignoradosPorMaquina } = buildDespesasSinteticasImobilizado(
      params.imobilizado,
      params.centros,
      params.maquinas,
    );
    if (ignoradosPorMaquina.length > 0) {
      alertas.push({
        id: "imob-x-maquina",
        tipo: "imobilizado_x_maquina",
        severidade: "info",
        titulo: `${ignoradosPorMaquina.length} bem(ns) do Imobilizado já depreciam direto na máquina`,
        descricao: `Para evitar cobrança duplicada, a depreciação de ${ignoradosPorMaquina.map((b) => b.nome).slice(0, 3).join(", ")} não foi somada novamente no rateio geral do setor.`,
        acaoSugerida: null,
      });
    }
  }

  return alertas;
}

export function computeRkwState(
  centros: RkwCentroRecord[],
  despesas: RkwDespesaRecord[],
  maquinas: RkwMaquinaRecord[],
  opts?: ComputeRkwOptions,
): ResultadoMapaRkw {
  const integracao = { ...DEFAULT_RKW_INTEGRACAO, ...(opts?.integracao ?? {}) };
  const ativosCentros = centros.filter((c) => c.ativo);
  const ativasDespesas = despesas.filter((d) => d.ativo);

  const centroInputs: CentroCustoRkwInput[] = ativosCentros.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    nome: c.nome,
    tipoCentro: c.tipo_centro,
    horasDisponiveisMes: c.horas_disponiveis_mes,
    eficienciaOperacionalPct: c.eficiencia_operacional_pct,
    areaM2: c.area_m2,
    consumoKwhInstalado: c.consumo_kwh_instalado,
    numeroFuncionarios: c.numero_funcionarios,
    pesoRateioIndireto: c.peso_rateio_indireto,
  }));

  const despesaInputs: DespesaMensalRkwInput[] = ativasDespesas.map((d) => ({
    id: d.id,
    centroCustoId: d.centro_custo_id,
    categoria: d.categoria,
    descricao: d.descricao,
    valorMensal: d.valor_mensal,
    criterioRateio: d.criterio_rateio,
    ratearEntreProdutivos: d.ratear_entre_produtivos,
  }));

  if (integracao.incluir_folha_funcionarios && opts?.funcionarios?.length) {
    despesaInputs.push(...buildDespesasSinteticasFuncionarios(opts.funcionarios, ativosCentros));
  }

  if (integracao.incluir_imobilizado && opts?.imobilizado?.length) {
    const imobRes = buildDespesasSinteticasImobilizado(opts.imobilizado, ativosCentros, maquinas);
    despesaInputs.push(...imobRes.despesas);
  }

  const maquinaInputs: MaquinaRkwInput[] = maquinas.map((m) => ({
    id: m.id,
    nome: m.nome,
    centroCustoId: m.rkw_centro_custo_id,
    valorEquipamento: m.valor_equipamento,
    valorResidual: m.valor_residual,
    vidaUtilMeses: m.vida_util_meses,
    horasMesReferencia: m.horas_mes_referencia,
    custosDiretosEspecificosHora: m.custos_diretos_especificos_hora,
    custoHoraManualOverride: m.custo_hora_rkw_manual,
    depreciacaoEmbutidaNoInsumo: Boolean(m.depreciacao_embutida_no_insumo),
  }));

  const cenarioMultiplicador = obterMultiplicadorCenarioRkw(integracao);
  return calcularMapaRkw(centroInputs, despesaInputs, maquinaInputs, { cenarioMultiplicador });
}

export const DEFAULT_RKW_CENTROS_SEED: Array<
  Omit<RkwCentroRecord, "horas_produtivas_mes" | "custo_direto_mensal" | "custo_indireto_rateado" | "custo_hora_rkw_calculado"> & {
    localId: string;
  }
> = [
  {
    localId: "cc-dig",
    id: "00000000-0000-4000-8000-000000000101",
    codigo: "CC-DIG",
    nome: "Impressão Digital",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 200,
    eficiencia_operacional_pct: 80,
    area_m2: 35,
    consumo_kwh_instalado: 12,
    numero_funcionarios: 2,
    peso_rateio_indireto: 30,
    ativo: true,
  },
  {
    localId: "cc-plt",
    id: "00000000-0000-4000-8000-000000000102",
    codigo: "CC-PLT",
    nome: "Grande Formato",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 200,
    eficiencia_operacional_pct: 80,
    area_m2: 45,
    consumo_kwh_instalado: 15,
    numero_funcionarios: 2,
    peso_rateio_indireto: 25,
    ativo: true,
  },
  {
    localId: "cc-cnc",
    id: "00000000-0000-4000-8000-000000000103",
    codigo: "CC-CNC",
    nome: "Router CNC & Laser",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 175,
    eficiencia_operacional_pct: 80,
    area_m2: 60,
    consumo_kwh_instalado: 24,
    numero_funcionarios: 2,
    peso_rateio_indireto: 25,
    ativo: true,
  },
  {
    localId: "cc-acb",
    id: "00000000-0000-4000-8000-000000000104",
    codigo: "CC-ACB",
    nome: "Corte & Acabamento",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 200,
    eficiencia_operacional_pct: 90,
    area_m2: 40,
    consumo_kwh_instalado: 9,
    numero_funcionarios: 2,
    peso_rateio_indireto: 20,
    ativo: true,
  },
  {
    localId: "cc-adm",
    id: "00000000-0000-4000-8000-000000000105",
    codigo: "CC-ADM",
    nome: "Admin & Comercial",
    tipo_centro: "auxiliar_rateio",
    horas_disponiveis_mes: 0,
    eficiencia_operacional_pct: 0,
    area_m2: 30,
    consumo_kwh_instalado: 5,
    numero_funcionarios: 3,
    peso_rateio_indireto: 0,
    ativo: true,
  },
];

export const DEFAULT_RKW_DESPESAS_SEED: Array<{
  id: string;
  centroCodigo: string | null;
  categoria: string;
  descricao: string;
  valor_mensal: number;
  criterio_rateio: CriterioRateioRkw;
  ratear_entre_produtivos: boolean;
}> = [
  // RKW não inclui operadores diretos (custo de operador entra via Hora-Homem padrão da empresa).
  {
    id: "00000000-0000-4000-8000-000000000205",
    centroCodigo: "CC-ADM",
    categoria: "Despesas Administrativas",
    descricao: "Pró-Labore, Atendimento & Comercial",
    valor_mensal: 7500,
    criterio_rateio: "peso_produtivo",
    ratear_entre_produtivos: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000206",
    centroCodigo: null,
    categoria: "Aluguel e Condomínio",
    descricao: "Galpão Industrial + Sala Comercial",
    valor_mensal: 4800,
    criterio_rateio: "area_m2",
    ratear_entre_produtivos: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000207",
    centroCodigo: null,
    categoria: "Energia Elétrica",
    descricao: "Consumo Trifásico Máquinas & Climatização",
    valor_mensal: 2950,
    criterio_rateio: "kwh",
    ratear_entre_produtivos: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000208",
    centroCodigo: "CC-CNC",
    categoria: "Manutenção Preventiva",
    descricao: "Fresas, Lubrificantes & Tubo Laser",
    valor_mensal: 1450,
    criterio_rateio: "direto_cc",
    ratear_entre_produtivos: false,
  },
  {
    id: "00000000-0000-4000-8000-000000000209",
    centroCodigo: "CC-ADM",
    categoria: "Softwares, Internet & TI",
    descricao: "Adobe CC, RIPs, ERP & Fibra",
    valor_mensal: 1700,
    criterio_rateio: "peso_produtivo",
    ratear_entre_produtivos: true,
  },
  {
    id: "00000000-0000-4000-8000-000000000210",
    centroCodigo: "CC-DIG",
    categoria: "Materiais Auxiliares",
    descricao: "Solventes, Lâminas & Limpeza de Cabeças",
    valor_mensal: 900,
    criterio_rateio: "direto_cc",
    ratear_entre_produtivos: false,
  },
];

export function buildInitialRkwLocalState(): {
  centros: RkwCentroRecord[];
  despesas: RkwDespesaRecord[];
  maquinas: RkwMaquinaRecord[];
  versoes: RkwVersaoRecord[];
} {
  const centrosBase: RkwCentroRecord[] = DEFAULT_RKW_CENTROS_SEED.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    nome: c.nome,
    tipo_centro: c.tipo_centro,
    horas_disponiveis_mes: c.horas_disponiveis_mes,
    eficiencia_operacional_pct: c.eficiencia_operacional_pct,
    horas_produtivas_mes:
      c.tipo_centro === "produtivo"
        ? Math.round(c.horas_disponiveis_mes * (c.eficiencia_operacional_pct / 100) * 100) / 100
        : 0,
    area_m2: c.area_m2,
    consumo_kwh_instalado: c.consumo_kwh_instalado,
    numero_funcionarios: c.numero_funcionarios,
    peso_rateio_indireto: c.peso_rateio_indireto,
    custo_direto_mensal: 0,
    custo_indireto_rateado: 0,
    custo_hora_rkw_calculado: 0,
    ativo: c.ativo,
  }));

  const centroByCodigo = new Map(centrosBase.map((c) => [c.codigo, c.id]));

  const despesas: RkwDespesaRecord[] = DEFAULT_RKW_DESPESAS_SEED.map((d) => ({
    id: d.id,
    centro_custo_id: d.centroCodigo ? (centroByCodigo.get(d.centroCodigo) ?? null) : null,
    categoria: d.categoria,
    descricao: d.descricao,
    valor_mensal: d.valor_mensal,
    criterio_rateio: d.criterio_rateio,
    ratear_entre_produtivos: d.ratear_entre_produtivos,
    ativo: true,
  }));

  const maquinasBase: RkwMaquinaRecord[] = [
    {
      id: "00000000-0000-4000-8000-000000000301",
      nome: "Xerox Versant 180",
      categoria: "digital_folha",
      rkw_centro_custo_id: centroByCodigo.get("CC-DIG") ?? null,
      valor_equipamento: 180000,
      valor_residual: 19200,
      vida_util_meses: 60,
      horas_mes_referencia: 160,
      depreciacao_hora: 16.75,
      custo_hora_rkw_manual: null,
      custo_hora_rkw_efetivo: 0,
      custos_diretos_especificos_hora: 0,
    },
    {
      id: "00000000-0000-4000-8000-000000000302",
      nome: "Mimaki CJV150-160",
      categoria: "grande_formato",
      rkw_centro_custo_id: centroByCodigo.get("CC-PLT") ?? null,
      valor_equipamento: 118000,
      valor_residual: 18000,
      vida_util_meses: 60,
      horas_mes_referencia: 160,
      depreciacao_hora: 10.42,
      custo_hora_rkw_manual: null,
      custo_hora_rkw_efetivo: 0,
      custos_diretos_especificos_hora: 0,
    },
    {
      id: "00000000-0000-4000-8000-000000000303",
      nome: "Router CNC 1325",
      categoria: "router_cnc",
      rkw_centro_custo_id: centroByCodigo.get("CC-CNC") ?? null,
      valor_equipamento: 145000,
      valor_residual: 25000,
      vida_util_meses: 60,
      horas_mes_referencia: 140,
      depreciacao_hora: 14.29,
      custo_hora_rkw_manual: null,
      custo_hora_rkw_efetivo: 0,
      custos_diretos_especificos_hora: 0,
    },
    {
      id: "00000000-0000-4000-8000-000000000304",
      nome: "Guilhotina Programada 92cm",
      categoria: "guilhotina_dobradeira",
      rkw_centro_custo_id: centroByCodigo.get("CC-ACB") ?? null,
      valor_equipamento: 68000,
      valor_residual: 14000,
      vida_util_meses: 72,
      horas_mes_referencia: 180,
      depreciacao_hora: 4.17,
      custo_hora_rkw_manual: null,
      custo_hora_rkw_efetivo: 0,
      custos_diretos_especificos_hora: 0,
    },
  ];

  const calc = computeRkwState(centrosBase, despesas, maquinasBase);
  const centroMap = new Map(calc.centros.map((c) => [c.id, c]));
  const maqMap = new Map(calc.maquinas.map((m) => [m.id, m]));

  const centros = centrosBase.map((c) => {
    const res = centroMap.get(c.id);
    return res
      ? {
          ...c,
          horas_produtivas_mes: res.horasEfetivasMes,
          custo_direto_mensal: res.custoDiretoMensal,
          custo_indireto_rateado: res.custoIndiretoRateado,
          custo_hora_rkw_calculado: res.custoHoraBaseSetor,
        }
      : c;
  });

  const maquinas = maquinasBase.map((m) => {
    const res = maqMap.get(m.id);
    return res
      ? {
          ...m,
          depreciacao_hora: res.depreciacaoHora,
          custo_hora_rkw_efetivo: res.custoHoraRkwEfetivo,
        }
      : m;
  });

  const versoes: RkwVersaoRecord[] = [
    {
      id: "local-v1",
      versao_numero: 1,
      observacao: "Modelo inicial de referência (Simulação Local)",
      total_despesas_mensais: calc.totalDespesasMensais,
      total_horas_efetivas: calc.totalHorasEfetivasProdutivas,
      custo_hora_medio_parque: calc.custoHoraMedioParque,
      criado_em: new Date().toISOString(),
    },
  ];

  return { centros, despesas, maquinas, versoes };
}
