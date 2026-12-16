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
import {
  calcularOrcamentoCompleto,
  calcularSimulacaoMultiQtd,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  buildDefaultOrcamentosSeed,
  createBlankOrcamento,
  createInstalacaoFinishDraft,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  filtrarMaquinasCompativeis,
  resolverMotorOrcamento,
} from "@/lib/metrikgraf/orcamentos/compatibilidade";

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

describe("Orcamentos Calculator Engine (Passo 5)", () => {
  it("calculates seeded quotes cleanly across paper, ACM+Metalon and banner", () => {
    const seeded = buildDefaultOrcamentosSeed({
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      catalog: testCatalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    });

    expect(seeded).toHaveLength(3);
    for (const q of seeded) {
      expect(q.custoTotalCalculado).toBeGreaterThan(0);
      expect(q.valorTotalCalculado).toBeGreaterThan(q.custoTotalCalculado);
      expect(q.codigoExibicao).toMatch(/^\d{6}\.\d{2}$/);
    }
    const fachada = calcularOrcamentoCompleto(
      seeded[1]!,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(fachada.itens[0]!.custoMetalonTotal).toBeGreaterThan(0);
  });

  it("supports manual price overrides on Substrate, Machine RKW and Finishes uniformly", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1010,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });

    const autoRes = calcularOrcamentoCompleto(
      base,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    const modified = structuredClone(base);
    modified.itens[0]!.planos[0]!.custoUnitarioSubstratoOverride = 5.0;
    modified.itens[0]!.planos[0]!.custoHoraRkwOverride = 220.0;
    modified.itens[0]!.acabamentos[0]!.custoManualOverride = 199.5;

    const ovRes = calcularOrcamentoCompleto(
      modified,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(ovRes.itens[0]!.acabamentos[0]!.custoAplicado).toBe(199.5);
    expect(ovRes.itens[0]!.acabamentos[0]!.hasManualOverride).toBe(true);
    expect(ovRes.custoTotal).not.toBe(autoRes.custoTotal);
    expect(ovRes.overridesDetectados.length).toBeGreaterThanOrEqual(3);
    expect(
      ovRes.overridesDetectados.some((o) => o.campo === "custo_unitario_substrato")
    ).toBe(true);
    expect(ovRes.overridesDetectados.some((o) => o.campo === "custo_hora_rkw")).toBe(true);
  });

  it("back-computes margin & semaphore on totalManualOverride and scales Multi-Qtd", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1015,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });

    const normal = calcularOrcamentoCompleto(
      base,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    const lowPrice = {
      ...base,
      totalManualOverride: Math.max(10, Math.round(normal.custoTotal * 0.9)),
    };
    const lowRes = calcularOrcamentoCompleto(
      lowPrice,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(lowRes.hasTotalManualOverride).toBe(true);
    expect(lowRes.margemRealSobreVendaPct).toBeLessThan(0);
    expect(lowRes.semaforoMargem).toBe("coral_abaixo_minimo");

    const tiers = calcularSimulacaoMultiQtd(
      base,
      0,
      [250, 500, 1000, 2500],
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(tiers.length).toBeGreaterThanOrEqual(4);
    expect(tiers[0]!.valorUnitario).toBeGreaterThan(tiers[tiers.length - 1]!.valorUnitario);
  });

  it("tests multiple substrate formats automatically for the same material/gramatura and handles payment conditions", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1020,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });

    const modified = {
      ...base,
      formaPagamento: "BoletoPJ" as const,
      condicaoPagamento: "faturado" as const,
      entradaPct: 0,
      prazoFaturamentoDias: 30,
      itens: [
        {
          ...base.itens[0]!,
          planos: [
            {
              ...base.itens[0]!.planos[0]!,
              substratoPerfilKey: "papel-couche",
              substratoEspecificacao: "150g",
              substratoFormatoModo: "auto_melhor" as const,
              substratoCodigo: null,
            },
          ],
        },
      ],
    };

    const res = calcularOrcamentoCompleto(
      modified,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(res.exigeEntrada).toBe(false);
    expect(res.valorEntrada).toBe(0);
    expect(res.valorSaldo).toBe(res.valorFinalComTaxas);
    expect(res.itens[0]!.planos[0]!.substratoOpcoesTestadas.length).toBeGreaterThanOrEqual(2);
    expect(
      res.itens[0]!.planos[0]!.substratoOpcoesTestadas.filter((o) => o.escolhido).length
    ).toBe(1);
  });

  it("applies base_clique equivalente_a4 vs folha_maquina on SRA3 and defaults Banner sangria to 50mm", () => {
    const seeded = buildDefaultOrcamentosSeed({
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      catalog: testCatalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    });
    const bannerOrc = seeded.find((o) => o.itens[0]?.tipoOrcamentoId?.endsWith("0505"))!;
    expect(bannerOrc).toBeDefined();
    expect(bannerOrc.itens[0]!.sangriaMm).toBe(50);

    const folderOrc = seeded[0]!;
    const digitalMachine = testCatalog.machines.find((m) =>
      String((m.custo_insumo_json as Record<string, unknown> | undefined)?.tipo) === "clique_digital"
    )!;
    expect(digitalMachine).toBeDefined();

    const catFolha = {
      ...testCatalog,
      machines: testCatalog.machines.map((m) =>
        m.id === digitalMachine.id
          ? { ...m, parametros_especificos_json: { ...m.parametros_especificos_json, base_clique: "folha_maquina" } }
          : m
      ),
    };
    const catA4 = {
      ...testCatalog,
      machines: testCatalog.machines.map((m) =>
        m.id === digitalMachine.id
          ? { ...m, parametros_especificos_json: { ...m.parametros_especificos_json, base_clique: "equivalente_a4" } }
          : m
      ),
    };

    const quoteSra3 = {
      ...folderOrc,
      itens: [
        {
          ...folderOrc.itens[0]!,
          quantidade: 100,
          planos: [
            {
              ...folderOrc.itens[0]!.planos[0]!,
              maquinaCodigo: digitalMachine.preset_origem_codigo || digitalMachine.id,
              substratoFormatoModo: "auto_melhor" as const,
            },
          ],
        },
      ],
    };

    const resFolha = calcularOrcamentoCompleto(quoteSra3, catFolha, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const resA4 = calcularOrcamentoCompleto(quoteSra3, catA4, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    expect(resA4.itens[0]!.custoImpressaoTotal).toBeGreaterThan(
      resFolha.itens[0]!.custoImpressaoTotal
    );
    expect(resA4.itens[0]!.planos[0]!.insumoDetalhe).toContain("Eq. A4");
  });

  it("sums standard Hora-Homem on machine and finish/service time and respects operator toggles", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1030,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });

    const instalacao = {
      ...createInstalacaoFinishDraft(),
      tempoSetupMinOverride: 15,
      velocidadeHoraOverride: 60, // 60 m2/h
    };
    const quoteWithService = {
      ...base,
      itens: [
        {
          ...base.itens[0]!,
          quantidade: 1000,
          acabamentos: [instalacao],
        },
      ],
    };

    const configComOp = {
      ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      custo_hora_homem_padrao: 40,
    };
    const configSemOp = {
      ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      custo_hora_homem_padrao: 0,
    };

    const resComOp = calcularOrcamentoCompleto(quoteWithService, testCatalog, configComOp);
    const resSemOp = calcularOrcamentoCompleto(quoteWithService, testCatalog, configSemOp);

    const planoComOp = resComOp.itens[0]!.planos[0]!;
    const planoSemOp = resSemOp.itens[0]!.planos[0]!;
    expect(planoComOp.custoHoraHomem ?? 0).toBeGreaterThan(0);
    expect(planoSemOp.custoHoraHomem ?? 0).toBe(0);
    expect(planoComOp.custoTotalPlano).toBeGreaterThan(planoSemOp.custoTotalPlano);

    const finishComOp = resComOp.itens[0]!.acabamentos[0]!;
    const finishSemOp = resSemOp.itens[0]!.acabamentos[0]!;
    expect(finishComOp.tempoMin).toBeGreaterThan(0);
    expect(finishComOp.custoMaoDeObra ?? 0).toBeGreaterThan(0);
    expect(finishSemOp.custoMaoDeObra ?? 0).toBe(0);
    expect(finishComOp.custoAplicado).toBeGreaterThan(finishSemOp.custoAplicado);

    const quoteExigeOpFalse = {
      ...quoteWithService,
      itens: [
        {
          ...quoteWithService.itens[0]!,
          acabamentos: [{ ...instalacao, exigeOperador: false }],
        },
      ],
    };
    const resExigeOpFalse = calcularOrcamentoCompleto(quoteExigeOpFalse, testCatalog, configComOp);
    expect(resExigeOpFalse.itens[0]!.acabamentos[0]!.custoMaoDeObra ?? 0).toBe(0);
  });

  it("applies machine speed profiles (720 vs 1080 DPI) and inline productivity/setup overrides", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1031,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });
    const plotter = testCatalog.machines.find(
      (m) => (m.perfis_velocidade_json?.length ?? 0) >= 2 && m.grupo_maquina === "impressao"
    );
    expect(plotter).toBeDefined();

    const pRapido = plotter!.perfis_velocidade_json![0]!;
    const pQualidade = plotter!.perfis_velocidade_json![1]!;
    expect(pRapido.velocidade_nominal).toBeGreaterThan(pQualidade.velocidade_nominal);

    const quoteBase = {
      ...base,
      itens: [
        {
          ...base.itens[0]!,
          larguraMm: 1000,
          alturaMm: 1000,
          quantidade: 10,
          planos: [
            {
              ...base.itens[0]!.planos[0]!,
              maquinaCodigo: plotter!.preset_origem_codigo || plotter!.id,
              substratoFormatoModo: "especifico" as const,
              perfilVelocidadeId: pRapido.id,
            },
          ],
        },
      ],
    };

    const resRapido = calcularOrcamentoCompleto(
      quoteBase,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    const resQualidade = calcularOrcamentoCompleto(
      {
        ...quoteBase,
        itens: [
          {
            ...quoteBase.itens[0]!,
            planos: [
              {
                ...quoteBase.itens[0]!.planos[0]!,
                perfilVelocidadeId: pQualidade.id,
              },
            ],
          },
        ],
      },
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(resQualidade.itens[0]!.planos[0]!.tempoMinCalculado).toBeGreaterThan(
      resRapido.itens[0]!.planos[0]!.tempoMinCalculado
    );
    expect(resQualidade.itens[0]!.planos[0]!.perfilVelocidadeLabel).toBe(pQualidade.label);

    const resOverride = calcularOrcamentoCompleto(
      {
        ...quoteBase,
        itens: [
          {
            ...quoteBase.itens[0]!,
            planos: [
              {
                ...quoteBase.itens[0]!.planos[0]!,
                velocidadeNominalOverride: 2,
                tempoAcertoMinOverride: 30,
              },
            ],
          },
        ],
      },
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(resOverride.itens[0]!.planos[0]!.velocidadeNominalAplicada).toBe(2);
    expect(resOverride.itens[0]!.planos[0]!.tempoAcertoMinAplicado).toBe(30);
    expect(resOverride.itens[0]!.planos[0]!.tempoMinCalculado).toBeGreaterThan(
      resQualidade.itens[0]!.planos[0]!.tempoMinCalculado
    );
  });

  it("excludes finishing equipment (Coladeira, Corte e Vinco, Wire-o) from printing machine options", () => {
    const finishingNames = ["Coladeira", "Corte e Vinco", "Fechadora de Wire-o"];
    const hasFinishingInSeed = testCatalog.machines.some((m) =>
      finishingNames.some((n) => m.nome.includes(n))
    );
    expect(hasFinishingInSeed).toBe(true);

    const regra = resolverMotorOrcamento({
      nomeProduto: "Folder A5",
    });
    const compatOffsetA5 = filtrarMaquinasCompativeis(
      testCatalog.machines,
      regra,
      "folha"
    );
    for (const m of compatOffsetA5) {
      expect(m.grupo_maquina).not.toBe("acabamento");
    }
    expect(
      compatOffsetA5.some((m) => finishingNames.some((n) => m.nome.includes(n)))
    ).toBe(false);
  });

  it("respeita entradaValorOverride customizada em R$ com precisão de centavos", () => {
    const base = createBlankOrcamento({
      nextNumeroSeq: 1099,
      cliente: DEFAULT_CLIENTES_SEED[0]!,
      produto: DEFAULT_PRODUTOS_SEED[0]!,
      catalog: testCatalog,
    });
    const comEntradaCustom = {
      ...base,
      totalManualOverride: 350,
      condicaoPagamento: "entrada_personalizada" as const,
      entradaPct: 40,
      entradaValorOverride: 137.5,
      itens: [
        {
          ...base.itens[0]!,
          condicaoPagamentoItem: "entrada_personalizada" as const,
          entradaPctItem: 40,
          entradaValorItemOverride: 137.5,
        },
      ],
    };

    const res = calcularOrcamentoCompleto(
      comEntradaCustom,
      testCatalog,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    expect(res.exigeEntrada).toBe(true);
    expect(res.valorEntrada).toBe(137.5);
    expect(res.valorSaldo).toBe(212.5);
    expect(res.itens[0]!.valorEntradaItem).toBe(137.5);
    expect(res.itens[0]!.valorSaldoItem).toBe(212.5);
  });
});
