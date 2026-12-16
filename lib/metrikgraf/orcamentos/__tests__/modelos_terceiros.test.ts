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
} from "@/lib/metrikgraf/cadastros/defaults";
import { DEFAULT_CLIENTES_SEED, DEFAULT_PRODUTOS_SEED } from "@/lib/metrikgraf/comercial/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  calcularSobrasAcabamentoCm,
  MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
  normalizeCoresInput,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import { calcularNestingBobina } from "@/lib/metrikgraf/engine/nestingCv";
import { resolveResumoComercialPdf } from "@/lib/metrikgraf/integracao/whatsappOrcamento";
import {
  createBlankOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";

const testCatalog = {
  machines: buildLocalMachinesFromCatalog(
    MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>,
  ),
  substrates: buildLocalSubstratesFromCatalog(
    MG_PRESETS_SUBSTRATOS as unknown as Array<Record<string, unknown>>,
  ),
  finishes: buildLocalFinishesFromCatalog(
    MG_PRESETS_ACABAMENTOS as unknown as Array<Record<string, unknown>>,
  ),
};

describe("Modelos (Opção A) e Impressão de Terceiros", () => {
  it("altera custo, acertos e perda quando aumenta o número de modelos mesmo em máquina digital", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 2001,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });
    base.itens[0]!.quantidade = 1000;
    base.itens[0]!.planos[0]!.larguraCm = 9;
    base.itens[0]!.planos[0]!.alturaCm = 5;
    base.itens[0]!.planos[0]!.cores = "4x4";
    base.itens[0]!.planos[0]!.numeroModelos = 1;

    const digital = testCatalog.machines.find((m) => m.categoria === "digital_laser");
    if (digital) {
      base.itens[0]!.planos[0]!.maquinaCodigo = digital.preset_origem_codigo || digital.id;
    }

    const res1 = calcularOrcamentoCompleto(base, testCatalog, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    const com5Modelos = structuredClone(base);
    com5Modelos.itens[0]!.planos[0]!.numeroModelos = 5;
    const res5 = calcularOrcamentoCompleto(
      com5Modelos,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    const p1 = res1.itens[0]!.planos[0]!;
    const p5 = res5.itens[0]!.planos[0]!;

    expect(p5.numeroAcertos).toBeGreaterThan(p1.numeroAcertos ?? 1);
    expect(p5.folhasPerda).toBeGreaterThan(p1.folhasPerda);
    expect(res5.custoTotal).toBeGreaterThan(res1.custoTotal);
  });

  it("multiplica chapas offset pelo número de modelos", () => {
    const offset = testCatalog.machines.find(
      (m) => (m.custo_insumo_json as Record<string, unknown> | undefined)?.tipo === "offset_chapa_tinta",
    );
    expect(offset).toBeDefined();

    const base = createBlankOrcamento({
      nextNumeroSeq: 2002,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });
    base.itens[0]!.quantidade = 1000;
    base.itens[0]!.planos[0]!.larguraCm = 21;
    base.itens[0]!.planos[0]!.alturaCm = 29.7;
    base.itens[0]!.planos[0]!.cores = "4x0";
    base.itens[0]!.planos[0]!.maquinaCodigo = offset!.preset_origem_codigo || offset!.id;
    base.itens[0]!.planos[0]!.numeroModelos = 1;

    const r1 = calcularOrcamentoCompleto(base, testCatalog, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    const dois = structuredClone(base);
    dois.itens[0]!.planos[0]!.numeroModelos = 2;
    const r2 = calcularOrcamentoCompleto(dois, testCatalog, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    expect(r2.itens[0]!.planos[0]!.chapasOffsetTotal).toBe(
      (r1.itens[0]!.planos[0]!.chapasOffsetTotal ?? 0) * 2,
    );
    expect(r2.custoTotal).toBeGreaterThan(r1.custoTotal);
  });

  it("calcula papel normalmente e aplica custo manual na máquina Impressão de Terceiros", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 2003,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });
    base.itens[0]!.quantidade = 500;
    base.itens[0]!.planos[0]!.larguraCm = 21;
    base.itens[0]!.planos[0]!.alturaCm = 29.7;
    base.itens[0]!.planos[0]!.maquinaCodigo = MAQUINA_IMPRESSAO_TERCEIROS_CODIGO;
    base.itens[0]!.planos[0]!.custoImpressaoTerceiros = 350;

    const resComCusto = calcularOrcamentoCompleto(
      base,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const planoComCusto = resComCusto.itens[0]!.planos[0]!;

    expect(planoComCusto.custoSubstrato).toBeGreaterThan(0);
    expect(planoComCusto.custoMaquinaRkw).toBe(0);
    expect(planoComCusto.custoHoraHomem).toBe(0);
    expect(planoComCusto.custoImpressaoInsumos).toBe(350);

    const zerado = structuredClone(base);
    zerado.itens[0]!.planos[0]!.custoImpressaoTerceiros = null;
    const resZerado = calcularOrcamentoCompleto(
      zerado,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    expect(resZerado.itens[0]!.planos[0]!.custoImpressaoInsumos).toBe(0);
    expect(resZerado.itens[0]!.planos[0]!.custoMaquinaRkw).toBe(0);
    expect(resZerado.itens[0]!.planos[0]!.custoSubstrato).toBe(planoComCusto.custoSubstrato);
  });

  it("calcula sobra unificada para bolsa/revestimento em todos os modos e respeita rotação 90° na bobina", () => {
    // Banner 100x130 com bolsa 12cm nos 2 lados menores (cima/baixo) => 100x154
    const banner = calcularSobrasAcabamentoCm(100, 130, {
      enabled: true,
      modo: "menor_2",
      valorCm: 12,
    });
    expect(banner.larguraComSobraCm).toBe(100);
    expect(banner.alturaComSobraCm).toBe(154);

    // Revestimento nos 4 lados (+5cm) => 110x140
    const revest = calcularSobrasAcabamentoCm(100, 130, {
      enabled: true,
      modo: "todos_4",
      valorCm: 5,
    });
    expect(revest.larguraComSobraCm).toBe(110);
    expect(revest.alturaComSobraCm).toBe(140);

    // Personalizado
    const custom = calcularSobrasAcabamentoCm(100, 130, {
      enabled: true,
      modo: "personalizado",
      cimaCm: 10,
      baixoCm: 12,
      esquerdaCm: 3,
      direitaCm: 5,
    });
    expect(custom.larguraComSobraCm).toBe(108);
    expect(custom.alturaComSobraCm).toBe(152);

    // Rotação na bobina 1.60m para 100x154: Auto escolhe 90° (154 cabe na boca 158) vs 0° forçado
    const nestAuto = calcularNestingBobina({
      larguraPecaCm: 100,
      alturaPecaCm: 154,
      sangriaMm: 0,
      quantidade: 2,
      bocaBobinaCm: 160,
      margemLateralMm: 10,
      rotacaoModo: "auto",
    });
    const nest0 = calcularNestingBobina({
      larguraPecaCm: 100,
      alturaPecaCm: 154,
      sangriaMm: 0,
      quantidade: 2,
      bocaBobinaCm: 160,
      margemLateralMm: 10,
      rotacaoModo: "0",
    });
    expect(nestAuto.rotacionada90).toBe(true);
    expect(nest0.rotacionada90).toBe(false);
    expect(nestAuto.metrosQuadradosTotais).toBeLessThan(nest0.metrosQuadradosTotais);

    expect(normalizeCoresInput("4/0")).toBe("4x0");
    expect(normalizeCoresInput("sem")).toBe("sem_impressao");
    expect(normalizeCoresInput("")).toBe("");
  });

  it("sincroniza prazo de entrega e pagamento do item no PDF enviado ao cliente", () => {
    const resumo = resolveResumoComercialPdf(
      [{ prazoDiasUteis: 1, condicaoPagamentoTexto: "PIX — À Vista (100%)" }],
      { condicao_pagamento_texto: "50% Entrada" },
      { prazoEntregaTexto: "4 dias úteis, após aprovação da arte." },
    );

    expect(resumo.prazoEntregaTexto).toBe("1 dia útil, após aprovação da arte.");
    expect(resumo.condicaoPagamentoTexto).toBe("PIX — À Vista (100%)");
  });
});
