import { describe, expect, it } from "vitest";
import {
  buildLocalFinishesFromCatalog,
  buildLocalMachinesFromCatalog,
  buildLocalSubstratesFromCatalog,
  createMachineDefaultsForFamily,
  type MachineRecord,
  type SubstrateRecord,
} from "@/lib/metrikgraf/cadastros/defaults";
import { DEFAULT_CLIENTES_SEED, DEFAULT_PRODUTOS_SEED } from "@/lib/metrikgraf/comercial/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  createBlankOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  isFinishingOrCutMachine,
  isMachineColorCompatible,
  isMachineCompatibleWithPlano,
} from "@/lib/metrikgraf/orcamentos/machineRules";
import {
  MG_PRESETS_ACABAMENTOS,
  MG_PRESETS_MAQUINAS,
  MG_PRESETS_SUBSTRATOS,
} from "@/lib/metrikgraf/presets/catalogData";

const baseSubstrates = buildLocalSubstratesFromCatalog(
  MG_PRESETS_SUBSTRATOS as unknown as Array<Record<string, unknown>>,
);
const baseFinishes = buildLocalFinishesFromCatalog(
  MG_PRESETS_ACABAMENTOS as unknown as Array<Record<string, unknown>>,
);

function makeDigitalPrinter(
  id: string,
  overrides: Partial<MachineRecord> = {},
): MachineRecord {
  const def = createMachineDefaultsForFamily("digital_folha");
  return {
    ...def,
    id,
    preset_origem_codigo: id,
    nome: overrides.nome ?? id,
    ...overrides,
  };
}

describe("Regras de Máquinas — Cores, Acabamento, Duplex e Banner", () => {
  it("nunca aceita máquina de acabamento/corte quando o plano exige impressão", () => {
    const allMachines = buildLocalMachinesFromCatalog(
      MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>,
    );
    const router = allMachines.find((m) => m.categoria === "router_cnc")!;
    const laminadora = allMachines.find((m) => m.categoria === "laminadora")!;
    expect(isFinishingOrCutMachine(router)).toBe(true);
    expect(isFinishingOrCutMachine(laminadora)).toBe(true);

    expect(
      isMachineCompatibleWithPlano({ machine: router, cores: "4x0" }).ok,
    ).toBe(false);
    expect(
      isMachineCompatibleWithPlano({ machine: laminadora, cores: "4x4" }).ok,
    ).toBe(false);

    // Por padrão, comparador/auto-seleção de impressão exclui Router/Laminadora mesmo sem impressão;
    // apenas o seletor manual com `allowFinishingWhenNoPrint: true` libera CNC/Router em "sem_impressao".
    expect(
      isMachineCompatibleWithPlano({ machine: router, cores: "sem_impressao" }).ok,
    ).toBe(false);
    expect(
      isMachineCompatibleWithPlano({
        machine: router,
        cores: "sem_impressao",
        allowFinishingWhenNoPrint: true,
      }).ok,
    ).toBe(true);
  });

  it("bloqueia máquina P&B para trabalho colorido (4x4/4x0), mas libera máquina colorida para P&B (1x0/1x1)", () => {
    const maqPb = makeDigitalPrinter("COPIADORA-PB", {
      nome: "Copiadora Mono P&B",
      cores_suportadas_json: ["1x0", "1x1"],
      custo_insumo_json: { tipo: "clique_digital", pb: 0.03 },
      parametros_especificos_json: {
        capacidade_cor: "somente_pb",
        gramatura_min_g: 52,
        gramatura_max_g: 300,
      },
    });
    const maqCor = makeDigitalPrinter("COPIADORA-COR", {
      nome: "Impressora Color CMYK",
      cores_suportadas_json: ["1x0", "1x1", "4x0", "4x4"],
      custo_insumo_json: { tipo: "clique_digital", pb: 0.08, cor_media: 0.35 },
      parametros_especificos_json: {
        capacidade_cor: "cmyk",
        gramatura_min_g: 52,
        gramatura_max_g: 360,
      },
    });

    expect(isMachineColorCompatible(maqPb, "4x0").ok).toBe(false);
    expect(isMachineColorCompatible(maqPb, "4x4").ok).toBe(false);
    expect(isMachineColorCompatible(maqPb, "1x0").ok).toBe(true);
    expect(isMachineColorCompatible(maqPb, "1x1").ok).toBe(true);
    expect(isMachineColorCompatible(maqCor, "1x0").ok).toBe(true);
    expect(isMachineColorCompatible(maqCor, "4x4").ok).toBe(true);

    // No orçamento automático (4x4), mesmo a P&B sendo mais barata, escolhe a Colorida
    const couche150: SubstrateRecord =
      baseSubstrates.find((s) => s.formato_tipo === "folha" && s.gramatura_g === 150) ??
      baseSubstrates.find((s) => s.formato_tipo === "folha")!;

    const orc = createBlankOrcamento({
      nextNumeroSeq: 5001,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: { machines: [maqPb, maqCor], substrates: [couche150], finishes: baseFinishes },
    });
    orc.itens[0]!.quantidade = 500;
    orc.itens[0]!.planos[0]!.maquinaCodigo = "";
    orc.itens[0]!.planos[0]!.cores = "4x4";
    orc.itens[0]!.planos[0]!.substratoCodigo = couche150.preset_origem_codigo || couche150.id;

    const calcCor = calcularOrcamentoCompleto(
      orc,
      { machines: [maqPb, maqCor], substrates: [couche150], finishes: baseFinishes },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    expect(calcCor.itens[0]!.planos[0]!.machine?.id).toBe("COPIADORA-COR");

    // Já em 1x1 P&B, pode puxar a máquina P&B mais barata
    const orcPb = structuredClone(orc);
    orcPb.itens[0]!.planos[0]!.cores = "1x1";
    const calcPb = calcularOrcamentoCompleto(
      orcPb,
      { machines: [maqPb, maqCor], substrates: [couche150], finishes: baseFinishes },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    expect(calcPb.itens[0]!.planos[0]!.machine?.id).toBe("COPIADORA-PB");
  });

  it("aplica duplex automático até Xg, passa para 2 passadas manuais acima do limite e respeita limite de banner (210g)", () => {
    const couche170: SubstrateRecord = {
      ...baseSubstrates.find((s) => s.formato_tipo === "folha")!,
      id: "sub-170",
      preset_origem_codigo: "SUB-170",
      nome: "Couché 170g 66x96",
      largura_mm: 660,
      altura_mm: 960,
      gramatura_g: 170,
    };
    const couche300: SubstrateRecord = {
      ...couche170,
      id: "sub-300",
      preset_origem_codigo: "SUB-300",
      nome: "Couché 300g 66x96",
      gramatura_g: 300,
    };

    const copiadora = makeDigitalPrinter("COPIADORA-PRO", {
      nome: "Copiadora Duplex/Banner",
      formato_max_w_mm: 330,
      formato_max_h_mm: 488,
      parametros_especificos_json: {
        capacidade_cor: "cmyk",
        gramatura_min_g: 60,
        gramatura_max_g: 350,
        grmin: 60,
        grmax: 350,
        duplex_modo: "auto_ate_gramatura",
        duplex_gramatura_max_g: 250,
        aceita_banner: true,
        formato_banner_mm: [330, 700],
        banner_gramatura_max_g: 210,
      },
    });

    const cat = {
      machines: [copiadora],
      substrates: [couche170, couche300],
      finishes: baseFinishes,
    };

    const orc = createBlankOrcamento({
      nextNumeroSeq: 5002,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: cat,
    });
    orc.itens[0]!.quantidade = 100;
    orc.itens[0]!.planos[0]!.maquinaCodigo = "COPIADORA-PRO";
    orc.itens[0]!.planos[0]!.cores = "4x4";
    orc.itens[0]!.planos[0]!.larguraCm = 21;
    orc.itens[0]!.planos[0]!.alturaCm = 29.7;
    orc.itens[0]!.planos[0]!.substratoPerfilKey = null;
    orc.itens[0]!.planos[0]!.substratoFormatoModo = "especifico";
    orc.itens[0]!.planos[0]!.substratoCodigo = "SUB-300";

    // Papel 300g > 250g duplex auto -> dispara alerta de 2 passadas manuais
    const calc300 = calcularOrcamentoCompleto(orc, cat, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    expect(
      (calc300.itens[0]?.planos[0]?.alertasTecnicos ?? []).some((a) =>
        a.includes("2 passadas manuais"),
      ),
    ).toBe(true);

    // Banner 30x65cm: permitido em 170g (<= 210g), incompatível em 300g (> 210g)
    expect(
      isMachineCompatibleWithPlano({
        machine: copiadora,
        substrate: couche170,
        cores: "4x0",
        larguraCm: 30,
        alturaCm: 65,
      }).ok,
    ).toBe(true);
    expect(
      isMachineCompatibleWithPlano({
        machine: copiadora,
        substrate: couche300,
        cores: "4x0",
        larguraCm: 30,
        alturaCm: 65,
      }).ok,
    ).toBe(false);
  });
});
