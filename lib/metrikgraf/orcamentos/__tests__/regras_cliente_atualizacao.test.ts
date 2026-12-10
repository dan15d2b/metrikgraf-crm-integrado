import { describe, expect, it } from "vitest";
import {
  MG_PRESETS_ACABAMENTOS,
  MG_PRESETS_MAQUINAS,
  MG_PRESETS_SUBSTRATOS,
} from "@/lib/metrikgraf/presets/catalogData";
import {
  buildLocalFinishesFromCatalog,
  buildLocalMachinesFromCatalog,
  buildLocalSubstratesFromCatalog,
  type SubstrateRecord,
} from "@/lib/metrikgraf/cadastros/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import { filtrarMaquinasCompativeis, resolverMotorOrcamento } from "@/lib/metrikgraf/orcamentos/compatibilidade";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  createOrcamentoItemFromProduto,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";

const testCatalog = {
  machines: buildLocalMachinesFromCatalog(
    MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>
  ),
  substrates: buildLocalSubstratesFromCatalog(
    MG_PRESETS_SUBSTRATOS as unknown as Array<Record<string, unknown>>
  ),
  finishes: buildLocalFinishesFromCatalog(
    MG_PRESETS_ACABAMENTOS as unknown as Array<Record<string, unknown>>
  ),
};

describe("Regras atualizadas de Orçamento, Chapa, Router, Blocos e Revistas", () => {
  it("inicia novo item com produto=null completamente zerado e custo 0", () => {
    const item = createOrcamentoItemFromProduto(null, testCatalog, 1);
    expect(item.quantidade).toBe(0);
    expect(item.tituloServico).toBe("");
    expect(item.tipoOrcamentoId).toBeNull();
    expect(item.acabamentos).toHaveLength(0);
    expect(item.planos).toHaveLength(1);
    expect(item.planos[0]!.larguraCm).toBe(0);
    expect(item.planos[0]!.alturaCm).toBe(0);
    expect(item.planos[0]!.substratoCodigo).toBeNull();
    expect(item.planos[0]!.maquinaCodigo).toBeNull();

    const orc = createBlankOrcamento({ nextNumeroSeq: 9001 });
    orc.itens = [item];
    const calc = calcularOrcamentoCompleto(orc, testCatalog, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    expect(calc.custoTotal).toBe(0);
    expect(calc.valorFinalComTaxas).toBe(0);
    expect(calc.itens[0]!.planos[0]!.folhasInteirasEstoque).toBe(0);
  });

  it("exclui Router CNC e Laser da seleção de impressoras compatíveis com chapa", () => {
    const regra = resolverMotorOrcamento({ motorExplicito: "placas_cnc" });
    const impressoresPlacas = filtrarMaquinasCompativeis(testCatalog.machines, regra, "chapa");
    for (const m of impressoresPlacas) {
      expect(m.categoria).not.toBe("router_cnc");
      expect(m.categoria).not.toBe("laser");
      expect(m.categoria).not.toBe("corte_cnc");
    }
  });

  it("calcula chapa por fração m² (retalho) menor do que chapa inteira e sem router no comparador", () => {
    const chapaVps: SubstrateRecord = {
      ...(testCatalog.substrates.find((s) => s.formato_tipo === "chapa") ??
        testCatalog.substrates[0]!),
      id: "chapa-acrilico-test",
      preset_origem_codigo: "CHAPA-ACRILICO-TEST",
      nome: "Chapa Acrílico Branco 3mm",
      categoria: "chapas_rigidas",
      formato_tipo: "chapa",
      largura_mm: 2000,
      altura_mm: 1000,
      espessura_mm: 3,
      gramatura_g: 0,
      unidade_compra: "m2",
      unidade_consumo: "m2",
      custo_unitario: 170.01,
      regras_calculo_json: { calcula_fracao_digital: true },
    };

    const localCatalog = {
      ...testCatalog,
      substrates: [chapaVps, ...testCatalog.substrates],
    };

    const orc = createBlankOrcamento({ nextNumeroSeq: 9002 });
    const baseItem = createOrcamentoItemFromProduto(null, localCatalog, 1);
    baseItem.quantidade = 1;
    baseItem.tituloServico = "Placa Acrílico Pequena";

    const planoFracao = createBlankPlanoOrcamento({
      nome: "Chapa",
      larguraCm: 40,
      alturaCm: 50,
      cores: "0x0",
      substratoCodigo: chapaVps.preset_origem_codigo!,
      substratoNome: chapaVps.nome,
      chapaModoCobranca: "fracao_m2",
    });

    const planoInteira = {
      ...planoFracao,
      chapaModoCobranca: "chapa_inteira" as const,
    };

    const resFracao = calcularOrcamentoCompleto(
      { ...orc, itens: [{ ...baseItem, planos: [planoFracao] }] },
      localCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    const resInteira = calcularOrcamentoCompleto(
      { ...orc, itens: [{ ...baseItem, planos: [planoInteira] }] },
      localCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    const pFracao = resFracao.itens[0]!.planos[0]!;
    const pInteira = resInteira.itens[0]!.planos[0]!;

    // 1 peça 40x50cm = 0.20 m² (+ pequena quebra) ≈ R$ 34-40 vs 1 chapa inteira 2.00 m² = R$ 340,02
    expect(pFracao.custoSubstrato).toBeGreaterThan(25);
    expect(pFracao.custoSubstrato).toBeLessThan(80);
    expect(pInteira.custoSubstrato).toBeGreaterThan(300);

    // Garante que nenhuma router entrou no comparador de máquinas
    for (const row of pFracao.comparadorMaquinas) {
      expect(row.machineName.toLowerCase()).not.toContain("router");
    }
  });

  it("escala demanda de Blocos (vias × folhasPorBloco) e cadernos de Revistas corretamente", () => {
    const papel = testCatalog.substrates.find((s) => s.formato_tipo === "folha");
    const digital = testCatalog.machines.find((m) => m.categoria === "digital_folha");
    expect(papel).toBeDefined();
    expect(digital).toBeDefined();

    const orc = createBlankOrcamento({ nextNumeroSeq: 9003 });
    const bloco1Via = createOrcamentoItemFromProduto(null, testCatalog, 1);
    bloco1Via.quantidade = 20;
    bloco1Via.tituloServico = "Talão 20 blocos";
    bloco1Via.planos = [
      createBlankPlanoOrcamento({
        nome: "Miolo Bloco",
        larguraCm: 15,
        alturaCm: 21,
        cores: "1x0",
        numVias: 1,
        folhasPorBloco: 50,
        substratoCodigo: papel!.preset_origem_codigo || papel!.id,
        substratoNome: papel!.nome,
        maquinaCodigo: digital!.preset_origem_codigo || digital!.id,
        maquinaNome: digital!.nome,
      }),
    ];

    const bloco2Vias = {
      ...bloco1Via,
      planos: [{ ...bloco1Via.planos[0]!, numVias: 2 }],
    };

    const calc1 = calcularOrcamentoCompleto(
      { ...orc, itens: [bloco1Via] },
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    const calc2 = calcularOrcamentoCompleto(
      { ...orc, itens: [bloco2Vias] },
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(calc2.itens[0]!.planos[0]!.folhasLiquidasMaquina).toBe(
      calc1.itens[0]!.planos[0]!.folhasLiquidasMaquina * 2
    );

    const revistaItem = createOrcamentoItemFromProduto(null, testCatalog, 1);
    revistaItem.quantidade = 500;
    revistaItem.tituloServico = "Revista 64 págs";
    revistaItem.planos = [
      createBlankPlanoOrcamento({
        nome: "Miolo Revista",
        larguraCm: 21,
        alturaCm: 29.7,
        cores: "4x4",
        ehPaginado: true,
        paginasOuVias: 64,
        paginasPorCaderno: 16,
        substratoCodigo: papel!.preset_origem_codigo || papel!.id,
        substratoNome: papel!.nome,
        maquinaCodigo: digital!.preset_origem_codigo || digital!.id,
        maquinaNome: digital!.nome,
      }),
    ];
    const calcRev = calcularOrcamentoCompleto(
      { ...orc, itens: [revistaItem] },
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(calcRev.itens[0]!.planos[0]!.numeroCadernos).toBe(4);
  });
});
