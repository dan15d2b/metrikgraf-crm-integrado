import {
  calcularMapaRkw,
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

export function computeRkwState(
  centros: RkwCentroRecord[],
  despesas: RkwDespesaRecord[],
  maquinas: RkwMaquinaRecord[]
): ResultadoMapaRkw {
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
  }));

  return calcularMapaRkw(centroInputs, despesaInputs, maquinaInputs);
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
