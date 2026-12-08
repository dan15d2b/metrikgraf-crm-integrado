import { describe, expect, it } from "vitest";
import type { RkwCentroRecord, RkwDespesaRecord } from "../defaults";
import {
  calcularCenariosCentro,
  calcularPesosRateioMultiCriterio,
  DEFAULT_RKW_SIMULACAO_PARAMS,
  simularMapaRkw,
} from "../simulador";

const CENTROS: RkwCentroRecord[] = [
  {
    id: "cc-303",
    codigo: "303",
    nome: "Copiadoras",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 176,
    eficiencia_operacional_pct: 80,
    horas_produtivas_mes: 140.8,
    area_m2: 30,
    consumo_kwh_instalado: 10,
    numero_funcionarios: 2,
    peso_rateio_indireto: 1,
    custo_direto_mensal: 0,
    custo_indireto_rateado: 0,
    custo_hora_rkw_calculado: 0,
    ativo: true,
  },
  {
    id: "cc-403",
    codigo: "403",
    nome: "Guilhotina",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 176,
    eficiencia_operacional_pct: 80,
    horas_produtivas_mes: 140.8,
    area_m2: 70,
    consumo_kwh_instalado: 30,
    numero_funcionarios: 2,
    peso_rateio_indireto: 1,
    custo_direto_mensal: 0,
    custo_indireto_rateado: 0,
    custo_hora_rkw_calculado: 0,
    ativo: true,
  },
];

const DESPESAS: RkwDespesaRecord[] = [
  {
    id: "d-aluguel",
    centro_custo_id: null,
    categoria: "Infraestrutura",
    descricao: "Aluguel",
    valor_mensal: 10000,
    criterio_rateio: "area_m2",
    ratear_entre_produtivos: true,
    ativo: true,
  },
  {
    id: "d-sal-303",
    centro_custo_id: "cc-303",
    categoria: "Folha",
    descricao: "Operador Copiadoras",
    valor_mensal: 4000,
    criterio_rateio: "direto_centro",
    ratear_entre_produtivos: false,
    ativo: true,
  },
];

describe("Etapa 4 — Bloco E (Cenários Real/MS1/MS2, Rateio Multi-Critério e Simulador RKW)", () => {
  it("calcula os 3 cenários de custo-hora (Real, MS1 e MS2)", () => {
    const res = calcularCenariosCentro(100, {
      ms1_pct: 15,
      ms2_pct: -10,
      cenario_ativo: "ms1",
    });
    expect(res.real).toBe(100);
    expect(res.ms1).toBe(115);
    expect(res.ms2).toBe(90);
    expect(res.ativo).toBe(115);
  });

  it("calcula matriz de pesos percentuais multi-critério somando 100%", () => {
    const pesos = calcularPesosRateioMultiCriterio(CENTROS, DESPESAS, []);
    expect(pesos).toHaveLength(2);
    expect(pesos[0]!.areaPct).toBe(30);
    expect(pesos[1]!.areaPct).toBe(70);
    expect(pesos[0]!.kwhPct).toBe(25);
    expect(pesos[1]!.kwhPct).toBe(75);
    expect(pesos[0]!.funcionariosPct + pesos[1]!.funcionariosPct).toBe(100);
  });

  it("simula dobrar turnos (2×) reduzindo o custo-hora pela metade e aumento de despesas elevando", () => {
    const sim2x = simularMapaRkw(CENTROS, DESPESAS, [], {
      ...DEFAULT_RKW_SIMULACAO_PARAMS,
      multiplicadorTurnos: 2,
    });
    expect(sim2x.rows[0]!.custoHoraSimulado).toBeCloseTo(sim2x.rows[0]!.custoHoraAtual / 2, 1);
    expect(sim2x.rows[0]!.variacaoPct).toBeCloseTo(-50, 0);

    const simCustoMais = simularMapaRkw(CENTROS, DESPESAS, [], {
      ...DEFAULT_RKW_SIMULACAO_PARAMS,
      variacaoDespesasGlobalPct: 20,
    });
    expect(simCustoMais.rows[0]!.custoHoraSimulado).toBeCloseTo(
      simCustoMais.rows[0]!.custoHoraAtual * 1.2,
      1,
    );
    expect(simCustoMais.rows[0]!.variacaoPct).toBeCloseTo(20, 0);
  });
});
