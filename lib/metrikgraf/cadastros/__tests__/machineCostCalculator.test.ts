import { describe, expect, it } from "vitest";
import { MG_PRESETS_MAQUINAS } from "@/lib/metrikgraf/presets/catalogData";
import { buildLocalMachinesFromCatalog } from "@/lib/metrikgraf/cadastros/defaults";
import {
  applyCalculatedCostToMachine,
  calculateLaserMachineCost,
  calculatePlotterMachineCost,
  inferCostInputFromMachine,
  MACHINE_COST_PRESETS,
  type LaserCostInput,
  type PlotterCostInput,
} from "@/lib/metrikgraf/cadastros/machineCostCalculator";

const machines = buildLocalMachinesFromCatalog(
  MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>,
);

describe("Calculadora Real de Custo de Máquinas (Laser + Plotter)", () => {
  it("calcula custo real progressivo por cobertura em impressoras laser digitais", () => {
    const konica = MACHINE_COST_PRESETS.find((p) => p.id === "konica_accuriopress_c3070")!;
    const res = calculateLaserMachineCost(konica.input as LaserCostInput);

    expect(res.faixas).toHaveLength(5);
    const pb = res.faixas.find((f) => f.id === "pb")!;
    const media = res.faixas.find((f) => f.id === "cor_media")!;
    const chapado = res.faixas.find((f) => f.id === "cor_chapado")!;

    expect(pb.totalA4Brl).toBeGreaterThan(0);
    expect(media.totalA4Brl).toBeGreaterThan(pb.totalA4Brl);
    expect(chapado.totalA4Brl).toBeGreaterThan(media.totalA4Brl);
    expect(media.totalA3Brl).toBeGreaterThan(media.totalA4Brl * 1.6);
    expect(res.pecasCorPorA4Brl).toBeGreaterThan(res.pecasPbPorA4Brl);
  });

  it("calcula custo por m² em plotters somando tinta + purga + cabeça + peças periódicas + energia", () => {
    const plotter = MACHINE_COST_PRESETS.find((p) => p.id === "plotter_eco_i3200")!;
    const res = calculatePlotterMachineCost(plotter.input as PlotterCostInput);

    const p4 = res.modos.find((m) => m.id === "4p")!;
    const p6 = res.modos.find((m) => m.id === "6p")!;
    const p8 = res.modos.find((m) => m.id === "8p")!;

    expect(res.cabecasEPecasM2Brl).toBeGreaterThan(0.5);
    expect(p4.totalM2Brl).toBeGreaterThan(p4.tintaM2Brl);
    expect(p6.totalM2Brl).toBeGreaterThan(p4.totalM2Brl);
    expect(p8.totalM2Brl).toBeGreaterThan(p6.totalM2Brl);
    expect(p6.rendimentoEfetivoM2PorLitro).toBeLessThan(100);
  });

  it("aplica e persiste o custo calculado diretamente em MachineRecord (laser e plotter) sem perder vínculo", () => {
    const digital = machines.find((m) => m.categoria === "digital_folha")!;
    const plotter = machines.find((m) => m.categoria === "grande_formato")!;

    const laserInput = inferCostInputFromMachine(digital);
    expect(laserInput.kind).toBe("laser_digital");
    const updatedDigital = applyCalculatedCostToMachine(digital, laserInput);
    expect(Number(updatedDigital.custo_insumo_json.cor_media)).toBeGreaterThan(0);
    expect(updatedDigital.modos_impressao_json.length).toBe(3);

    const roundtripLaser = inferCostInputFromMachine(updatedDigital);
    expect(roundtripLaser).toEqual(laserInput);

    const plotterInput = inferCostInputFromMachine(plotter);
    expect(plotterInput.kind).toBe("plotter_grande_formato");
    const updatedPlotter = applyCalculatedCostToMachine(plotter, plotterInput);
    expect(Number(updatedPlotter.custo_insumo_json.custo_m2_medio)).toBeGreaterThan(0);
    expect(updatedPlotter.modos_impressao_json.length).toBe(3);
  });
});
