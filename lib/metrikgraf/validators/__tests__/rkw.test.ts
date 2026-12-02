import { describe, expect, it } from "vitest";
import { buildInitialRkwLocalState, computeRkwState } from "@/lib/metrikgraf/rkw/defaults";
import {
  CentroCustoRkwSchema,
  DespesaMensalRkwSchema,
  MaquinaRkwVinculoSchema,
} from "@/lib/metrikgraf/validators/rkw";

describe("Validadores & Modelo Base RKW (Passo 3)", () => {
  it("valida centros produtivos e auxiliares com regras consistentes", () => {
    const okProd = CentroCustoRkwSchema.safeParse({
      codigo: "cc-dig",
      nome: "Impressão Digital",
      tipo_centro: "produtivo",
      horas_disponiveis_mes: 200,
      eficiencia_operacional_pct: 80,
      area_m2: 35,
      consumo_kwh_instalado: 12,
      numero_funcionarios: 2,
      peso_rateio_indireto: 30,
    });
    expect(okProd.success).toBe(true);
    if (okProd.success) {
      expect(okProd.data.codigo).toBe("CC-DIG");
    }

    const badProd = CentroCustoRkwSchema.safeParse({
      codigo: "CC-ZERO",
      nome: "Produtivo sem horas",
      tipo_centro: "produtivo",
      horas_disponiveis_mes: 0,
      eficiencia_operacional_pct: 80,
    });
    expect(badProd.success).toBe(false);

    const okAux = CentroCustoRkwSchema.safeParse({
      codigo: "CC-ADM",
      nome: "Administração",
      tipo_centro: "auxiliar_rateio",
      horas_disponiveis_mes: 0,
      eficiencia_operacional_pct: 0,
    });
    expect(okAux.success).toBe(true);
  });

  it("valida lançamentos de despesas mensais e vínculo/override de máquina", () => {
    expect(
      DespesaMensalRkwSchema.safeParse({
        categoria: "Aluguel e Condomínio",
        descricao: "Galpão principal",
        valor_mensal: 4800,
        criterio_rateio: "area_m2",
        ratear_entre_produtivos: true,
      }).success
    ).toBe(true);

    expect(
      DespesaMensalRkwSchema.safeParse({
        categoria: "Aluguel",
        descricao: "Valor inválido",
        valor_mensal: 0,
      }).success
    ).toBe(false);

    expect(
      MaquinaRkwVinculoSchema.safeParse({
        rkw_centro_custo_id: null,
        custo_hora_rkw_manual: 92.5,
      }).success
    ).toBe(true);
  });

  it("calcula o estado inicial RKW completo (centros, rateios, depreciação e override)", () => {
    const local = buildInitialRkwLocalState();
    expect(local.centros.length).toBe(5);
    expect(local.despesas.length).toBe(6);
    expect(local.maquinas.length).toBe(4);

    const calc = computeRkwState(local.centros, local.despesas, local.maquinas);
    expect(calc.totalDespesasMensais).toBe(19300);
    expect(calc.totalHorasEfetivasProdutivas).toBe(640);
    expect(calc.custoHoraMedioParque).toBeGreaterThan(0);

    const aux = calc.centros.find((c) => c.tipoCentro === "auxiliar_rateio");
    expect(aux).toBeDefined();
    expect(aux!.custoTotalCentro).toBe(0);

    const somaProdutivos = calc.centros
      .filter((c) => c.tipoCentro === "produtivo")
      .reduce((acc, c) => acc + c.custoTotalCentro, 0);
    expect(Math.round(somaProdutivos * 100) / 100).toBe(calc.totalDespesasMensais);

    const maquinasOverride = local.maquinas.map((m, idx) =>
      idx === 0 ? { ...m, custo_hora_rkw_manual: 120 } : m
    );
    const calcOverride = computeRkwState(local.centros, local.despesas, maquinasOverride);
    expect(calcOverride.maquinas[0]!.usandoOverrideManual).toBe(true);
    expect(calcOverride.maquinas[0]!.custoHoraRkwEfetivo).toBe(120);
  });
});
