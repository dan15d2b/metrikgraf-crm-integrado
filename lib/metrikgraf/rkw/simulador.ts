import { round } from "@/lib/metrikgraf/engine";
import {
  computeRkwState,
  type RkwCentroRecord,
  type RkwDespesaRecord,
  type RkwMaquinaRecord,
} from "@/lib/metrikgraf/rkw/defaults";

export type RkwCenarioId = "real" | "ms1" | "ms2";

export interface RkwCenariosConfig {
  ms1_pct: number; // ex.: +15% (Cenário Mercado / Segurança)
  ms2_pct: number; // ex.: -10% (Cenário Promocional / Volume)
  cenario_ativo: RkwCenarioId;
}

export const DEFAULT_RKW_CENARIOS: RkwCenariosConfig = {
  ms1_pct: 15,
  ms2_pct: -10,
  cenario_ativo: "real",
};

export interface RkwCentroCenarios {
  centroId: string;
  codigo: string;
  nome: string;
  custoHoraReal: number;
  custoHoraMs1: number;
  custoHoraMs2: number;
  custoHoraAtivo: number;
}

export function calcularCenariosCentro(
  custoHoraReal: number,
  cenarios: RkwCenariosConfig,
): { real: number; ms1: number; ms2: number; ativo: number } {
  const real = round(Math.max(0, custoHoraReal), 2);
  const ms1 = round(Math.max(0, real * (1 + cenarios.ms1_pct / 100)), 2);
  const ms2 = round(Math.max(0, real * (1 + cenarios.ms2_pct / 100)), 2);
  const ativo =
    cenarios.cenario_ativo === "ms1" ? ms1 : cenarios.cenario_ativo === "ms2" ? ms2 : real;
  return { real, ms1, ms2, ativo };
}

export interface RkwRateioPesoRow {
  centroId: string;
  codigo: string;
  nome: string;
  areaM2: number;
  areaPct: number;
  kwh: number;
  kwhPct: number;
  funcionarios: number;
  funcionariosPct: number;
  horasProdutivas: number;
  horasPct: number;
  pesoIndireto: number;
  pesoPct: number;
  custoDiretoMensal: number;
  custoIndiretoRateado: number;
  custoHoraReal: number;
}

export function calcularPesosRateioMultiCriterio(
  centros: RkwCentroRecord[],
  despesas: RkwDespesaRecord[],
  maquinas: RkwMaquinaRecord[],
): RkwRateioPesoRow[] {
  const estado = computeRkwState(centros, despesas, maquinas);
  const prod = centros.filter((c) => c.ativo && c.tipo_centro === "produtivo");
  const calcById = new Map(estado.centros.map((c) => [c.id, c]));

  const sumArea = prod.reduce((s, c) => s + Math.max(0, c.area_m2), 0);
  const sumKwh = prod.reduce((s, c) => s + Math.max(0, c.consumo_kwh_instalado), 0);
  const sumFunc = prod.reduce((s, c) => s + Math.max(0, c.numero_funcionarios), 0);
  const sumHoras = prod.reduce(
    (s, c) => s + Math.max(0, calcById.get(c.id)?.horasEfetivasMes ?? c.horas_produtivas_mes),
    0,
  );
  const sumPeso = prod.reduce((s, c) => s + Math.max(0, c.peso_rateio_indireto), 0);

  const pct = (v: number, total: number) => (total > 0 ? round((v / total) * 100, 1) : 0);

  return prod.map((c) => {
    const calc = calcById.get(c.id);
    const horas = Math.max(0, calc?.horasEfetivasMes ?? c.horas_produtivas_mes);
    return {
      centroId: c.id,
      codigo: c.codigo,
      nome: c.nome,
      areaM2: c.area_m2,
      areaPct: pct(Math.max(0, c.area_m2), sumArea),
      kwh: c.consumo_kwh_instalado,
      kwhPct: pct(Math.max(0, c.consumo_kwh_instalado), sumKwh),
      funcionarios: c.numero_funcionarios,
      funcionariosPct: pct(Math.max(0, c.numero_funcionarios), sumFunc),
      horasProdutivas: round(horas, 1),
      horasPct: pct(horas, sumHoras),
      pesoIndireto: c.peso_rateio_indireto,
      pesoPct: pct(Math.max(0, c.peso_rateio_indireto), sumPeso),
      custoDiretoMensal: round(calc?.custoDiretoMensal ?? c.custo_direto_mensal, 2),
      custoIndiretoRateado: round(calc?.custoIndiretoRateado ?? c.custo_indireto_rateado, 2),
      custoHoraReal: round(calc?.custoHoraBaseSetor ?? c.custo_hora_rkw_calculado, 2),
    };
  });
}

export interface RkwSimulacaoCentroOverride {
  horasDisponiveisMes?: number;
  eficienciaOperacionalPct?: number;
  despesaExtraMensal?: number;
}

export interface RkwSimulacaoParams {
  multiplicadorTurnos: number; // 1 = atual, 1.5 = 1,5 turno, 2 = 2 turnos
  deltaEficienciaPct: number; // ex.: +5 pontos percentuais
  variacaoDespesasGlobalPct: number; // ex.: +10% (reajuste folha/custos)
  despesaExtraGlobalMensal: number; // ex.: +R$ 2.500 (novo aluguel/equipamento)
  overridesPorCentro: Record<string, RkwSimulacaoCentroOverride>;
}

export const DEFAULT_RKW_SIMULACAO_PARAMS: RkwSimulacaoParams = {
  multiplicadorTurnos: 1,
  deltaEficienciaPct: 0,
  variacaoDespesasGlobalPct: 0,
  despesaExtraGlobalMensal: 0,
  overridesPorCentro: {},
};

export interface RkwSimulacaoRow {
  centroId: string;
  codigo: string;
  nome: string;
  horasAtual: number;
  horasSimulado: number;
  custoHoraAtual: number;
  custoHoraSimulado: number;
  diferencaReais: number;
  variacaoPct: number;
}

export interface RkwSimulacaoResult {
  rows: RkwSimulacaoRow[];
  totalDespesasAtual: number;
  totalDespesasSimulado: number;
  totalHorasAtual: number;
  totalHorasSimulado: number;
  custoMedioAtual: number;
  custoMedioSimulado: number;
  centrosSimulados: RkwCentroRecord[];
}

export function simularMapaRkw(
  centros: RkwCentroRecord[],
  despesas: RkwDespesaRecord[],
  maquinas: RkwMaquinaRecord[],
  params: RkwSimulacaoParams,
): RkwSimulacaoResult {
  const atualState = computeRkwState(centros, despesas, maquinas);
  const atualById = new Map(atualState.centros.map((c) => [c.id, c]));

  const multTurnos = Math.max(0.25, params.multiplicadorTurnos || 1);

  const centrosSimulados: RkwCentroRecord[] = centros.map((c) => {
    const ov = params.overridesPorCentro[c.id];
    const horasDisp =
      ov?.horasDisponiveisMes !== undefined
        ? Math.max(1, ov.horasDisponiveisMes)
        : round(Math.max(1, c.horas_disponiveis_mes * multTurnos), 1);
    const efic =
      ov?.eficienciaOperacionalPct !== undefined
        ? Math.max(10, Math.min(100, ov.eficienciaOperacionalPct))
        : Math.max(10, Math.min(100, round(c.eficiencia_operacional_pct + params.deltaEficienciaPct, 1)));
    return {
      ...c,
      horas_disponiveis_mes: horasDisp,
      eficiencia_operacional_pct: efic,
    };
  });

  const multDesp = Math.max(0, 1 + (params.variacaoDespesasGlobalPct || 0) / 100);
  const despesasSimuladas: RkwDespesaRecord[] = despesas.map((d) => ({
    ...d,
    valor_mensal: round(d.valor_mensal * multDesp, 2),
  }));

  if (params.despesaExtraGlobalMensal !== 0) {
    despesasSimuladas.push({
      id: "sim-extra-global",
      centro_custo_id: null,
      categoria: "Simulação",
      descricao: "Ajuste global simulado",
      valor_mensal: params.despesaExtraGlobalMensal,
      criterio_rateio: "peso_produtivo",
      ratear_entre_produtivos: true,
      ativo: true,
    });
  }

  for (const [ccId, ov] of Object.entries(params.overridesPorCentro)) {
    if (ov.despesaExtraMensal && ov.despesaExtraMensal !== 0) {
      despesasSimuladas.push({
        id: `sim-extra-${ccId}`,
        centro_custo_id: ccId,
        categoria: "Simulação",
        descricao: "Ajuste direto no CC simulado",
        valor_mensal: ov.despesaExtraMensal,
        criterio_rateio: "direto_cc",
        ratear_entre_produtivos: false,
        ativo: true,
      });
    }
  }

  const simState = computeRkwState(centrosSimulados, despesasSimuladas, maquinas);
  const simById = new Map(simState.centros.map((c) => [c.id, c]));

  const rows: RkwSimulacaoRow[] = centros
    .filter((c) => c.ativo && c.tipo_centro === "produtivo")
    .map((c) => {
      const a = atualById.get(c.id);
      const s = simById.get(c.id);
      const custoHoraAtual = round(a?.custoHoraBaseSetor ?? c.custo_hora_rkw_calculado, 2);
      const custoHoraSimulado = round(s?.custoHoraBaseSetor ?? custoHoraAtual, 2);
      const diferencaReais = round(custoHoraSimulado - custoHoraAtual, 2);
      const variacaoPct =
        custoHoraAtual > 0 ? round((diferencaReais / custoHoraAtual) * 100, 1) : 0;
      return {
        centroId: c.id,
        codigo: c.codigo,
        nome: c.nome,
        horasAtual: round(a?.horasEfetivasMes ?? c.horas_produtivas_mes, 1),
        horasSimulado: round(s?.horasEfetivasMes ?? c.horas_produtivas_mes, 1),
        custoHoraAtual,
        custoHoraSimulado,
        diferencaReais,
        variacaoPct,
      };
    });

  return {
    rows,
    totalDespesasAtual: round(atualState.totalDespesasMensais, 2),
    totalDespesasSimulado: round(simState.totalDespesasMensais, 2),
    totalHorasAtual: round(atualState.totalHorasEfetivasProdutivas, 1),
    totalHorasSimulado: round(simState.totalHorasEfetivasProdutivas, 1),
    custoMedioAtual: round(atualState.custoHoraMedioParque, 2),
    custoMedioSimulado: round(simState.custoHoraMedioParque, 2),
    centrosSimulados,
  };
}
