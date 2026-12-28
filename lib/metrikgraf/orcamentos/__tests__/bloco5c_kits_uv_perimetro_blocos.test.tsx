import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Ge4PainelDireito } from "@/components/metrikgraf/orcamentos/Ge4PainelDireito";
import { Ge4PlanoTechGrid } from "@/components/metrikgraf/orcamentos/Ge4PlanoTechGrid";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  calcularCapaContracapaBloco,
  calcularPerimetroRealPlanoM,
  calcularTintaBrancaUvPlano,
} from "@/lib/metrikgraf/orcamentos/extrasTecnicos";
import { buildInsumosFromKitF8, KITS_INSUMOS_F8 } from "@/lib/metrikgraf/orcamentos/kitsF8";
import type { OrcamentoItemDraft, OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";

const SUBSTRATO_BOBINA = {
  id: "sub-adesivo-transp",
  nome: "Vinil Adesivo Transparente 1,22m",
  categoria: "bobinas",
  origem: "Nacional",
  formato_tipo: "bobina",
  largura_mm: 1220,
  altura_mm: 50000,
  gramatura_g: 140,
  espessura_mm: 0.1,
  unidade_compra: "m2",
  unidade_consumo: "m2",
  fator_conversao: 1,
  custo_unitario: 14,
  regras_calculo_json: {},
  ativo: true,
} as unknown as SubstrateRecord;

const MAQUINA_UV = {
  id: "maq-uv-160",
  preset_origem_codigo: "PLOT-UV-01",
  rkw_centro_custo_id: "cc-uv",
  nome: "Plotter UV LED 160",
  fabricante: "Mimaki",
  modelo: "UCJV300",
  categoria: "plotter_uv",
  tipo_alimentacao: "bobina_rolo",
  formato_max_w_mm: 1600,
  formato_max_h_mm: 50000,
  formato_min_w_mm: 100,
  formato_min_h_mm: 100,
  pinca_mm: 0,
  tempo_acerto_min: 5,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 5,
  velocidade_nominal: 10,
  unidade_velocidade: "m2_h",
  valor_equipamento: 120000,
  vida_util_meses: 60,
  horas_mes_referencia: 176,
  depreciacao_hora: 11.36,
  custo_hora_rkw_efetivo: 80,
  custo_insumo_json: { tipo: "tinta_m2", cor_media: 12, cor_pesada: 16 },
  parametros_especificos_json: {},
  ativo: true,
} as unknown as MachineRecord;

const SUBSTRATO_FOLHA = {
  ...SUBSTRATO_BOBINA,
  id: "sub-off-75",
  nome: "Papel Offset 75g 66x96",
  categoria: "papeis",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 75,
  unidade_compra: "folha",
  unidade_consumo: "folha",
  custo_unitario: 0.4,
} as unknown as SubstrateRecord;

const MAQUINA_DIGITAL = {
  ...MAQUINA_UV,
  id: "maq-dig-01",
  preset_origem_codigo: "IMP-DIG-01",
  nome: "Impressora Digital A3",
  categoria: "digital_folha",
  tipo_alimentacao: "folha_plana",
  formato_max_w_mm: 330,
  formato_max_h_mm: 480,
  velocidade_nominal: 1500,
  unidade_velocidade: "folhas_h",
  custo_insumo_json: { tipo: "clique_digital", click_a4_pb: 0.05, click_a3_pb: 0.1, pb: 0.1 },
} as unknown as MachineRecord;

afterEach(() => {
  cleanup();
});

describe("Bloco 5C — Kits Prontos no F8 com cálculo automático", () => {
  it("calcula corretamente todos os 5 kits conforme medida, área e perímetro", () => {
    expect(KITS_INSUMOS_F8.length).toBe(5);

    const kitBanner = buildInsumosFromKitF8("kit_banner", {
      quantidade: 2,
      larguraCm: 80,
      alturaCm: 120,
    });
    expect(kitBanner.length).toBe(3);
    expect(kitBanner[0]!.quantidade).toBeCloseTo(3.2, 2); // 2 * 0.8m * 2 banners
    expect(kitBanner[1]!.quantidade).toBe(8); // 4 ponteiras * 2 banners
    expect(kitBanner[2]!.quantidade).toBe(2); // 1 cordinha * 2 banners

    const kitLona = buildInsumosFromKitF8("kit_lona_ilhos", {
      quantidade: 1,
      larguraCm: 200,
      alturaCm: 100,
    });
    // Perímetro 6m -> ceil(6 / 0.3) = 20 ilhós + 20 abraçadeiras + 6m corda
    expect(kitLona[0]!.quantidade).toBe(20);
    expect(kitLona[1]!.quantidade).toBe(20);
    expect(kitLona[2]!.quantidade).toBe(6);

    const kitPlaca = buildInsumosFromKitF8("kit_placa_dupla_face", {
      quantidade: 3,
      larguraCm: 50,
      alturaCm: 50,
    });
    expect(kitPlaca[0]!.quantidade).toBe(6); // 2m * 3 placas
    expect(kitPlaca[1]!.quantidade).toBeCloseTo(0.75, 2); // 0.25m2 * 3

    const kitAcm = buildInsumosFromKitF8("kit_fachada_acm", {
      quantidade: 1,
      larguraCm: 300,
      alturaCm: 100,
    });
    expect(kitAcm.length).toBe(3);
    expect(kitAcm[0]!.quantidade).toBe(32); // 8m / 0.25m

    const kitEmb = buildInsumosFromKitF8("kit_embalagem", {
      quantidade: 1000,
      larguraCm: 9,
      alturaCm: 5,
    });
    expect(kitEmb[0]!.quantidade).toBe(2); // ceil(1000 / 500)
  });

  it("Aba F8 no Ge4PainelDireito aplica Kit Banner em 1 clique e exibe total", () => {
    const draft = createBlankOrcamento({
      nextNumeroSeq: 1700,
      cliente: null,
      produto: null,
      catalog: { machines: [], substrates: [], finishes: [] },
    });
    const item: OrcamentoItemDraft = {
      ...draft.itens[0]!,
      quantidade: 2,
      planos: [
        createBlankPlanoOrcamento({
          larguraCm: 80,
          alturaCm: 120,
        }),
      ],
    };
    const updatedItems: OrcamentoItemDraft[] = [];

    render(
      <Ge4PainelDireito
        rightTab="out"
        onChangeRightTab={vi.fn()}
        draft={{ ...draft, itens: [item] }}
        activeItem={item}
        activePlano={item.planos[0]!}
        activeItemCalc={undefined}
        activePlanoCalc={undefined}
        activeTipo={undefined}
        catalog={{ machines: [], substrates: [], finishes: [] }}
        podeVerCustos={true}
        saving={false}
        onSave={vi.fn()}
        onUpdateItem={(updater) => {
          updatedItems.push(updater(item));
        }}
        onUpdatePlano={vi.fn()}
        onUpdateDraft={vi.fn()}
        onOpenAcabPanel={vi.fn()}
        onExpandNesting={vi.fn()}
        onOpenMemoria={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId("kit-f8-kit_banner"));
    expect(updatedItems.length).toBe(1);
    expect(updatedItems[0]!.insumosAvulsos.length).toBe(3);
    expect(updatedItems[0]!.insumosAvulsos[0]!.quantidade).toBeCloseTo(3.2, 2);
  });
});

describe("Bloco 5C — Tinta Branca UV, Perímetro de Corte e Capa/Contracapa em Blocos", () => {
  it("Tinta Branca UV soma custo de tinta + tempo de passada extra no motor", () => {
    const basePlano = createBlankPlanoOrcamento({
      larguraCm: 100,
      alturaCm: 100,
      substratoCodigo: SUBSTRATO_BOBINA.id,
      substratoNome: SUBSTRATO_BOBINA.nome,
      maquinaCodigo: MAQUINA_UV.preset_origem_codigo,
      maquinaNome: MAQUINA_UV.nome,
      cores: "4x0",
    });
    const baseDraft = createBlankOrcamento({
      nextNumeroSeq: 1701,
      cliente: null,
      produto: null,
      catalog: { machines: [MAQUINA_UV], substrates: [SUBSTRATO_BOBINA], finishes: [] },
    });
    const itemSemUv: OrcamentoItemDraft = {
      ...baseDraft.itens[0]!,
      tituloServico: "Adesivo Transparente UV",
      quantidade: 2,
      planos: [basePlano],
    };
    const itemComUv: OrcamentoItemDraft = {
      ...itemSemUv,
      planos: [
        {
          ...basePlano,
          tintaBrancaUvConfig: {
            enabled: true,
            modo: "sanduiche_2x",
            custoM2: 20,
            fatorVelocidade: 2.0,
          },
        },
      ],
    };

    const resSem = calcularOrcamentoCompleto(
      { ...baseDraft, itens: [itemSemUv] },
      { machines: [MAQUINA_UV], substrates: [SUBSTRATO_BOBINA], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const resCom = calcularOrcamentoCompleto(
      { ...baseDraft, itens: [itemComUv] },
      { machines: [MAQUINA_UV], substrates: [SUBSTRATO_BOBINA], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    expect(resCom.itens[0]!.planos[0]!.custoTintaBrancaUv).toBeGreaterThan(50);
    expect(resCom.itens[0]!.custoImpressaoTotal).toBeGreaterThan(resSem.itens[0]!.custoImpressaoTotal);
    expect(resCom.itens[0]!.custoMaquinaRkwTotal).toBeGreaterThan(resSem.itens[0]!.custoMaquinaRkwTotal);
    expect(resCom.valorFinalComTaxas).toBeGreaterThan(resSem.valorFinalComTaxas);

    const directUv = calcularTintaBrancaUvPlano(itemComUv.planos[0]!, 2.0, 0.5, 80);
    expect(directUv.custoTintaBranca).toBe(80); // 2 m2 * 2x sanduiche * R$ 20
    expect(directUv.custoRkwExtraPassada).toBe(40); // 0.5h extra * R$ 80
  });

  it("Perímetro Real de Corte multiplica perímetro em contorno complexo, aceita manual e soma taxa R$/m", () => {
    const planoComplexo = createBlankPlanoOrcamento({
      larguraCm: 50,
      alturaCm: 50,
      cortePerimetroConfig: {
        enabled: true,
        tipoCorte: "contorno_complexo",
        fatorComplexidade: 2.2,
        perimetroManualPorPecaM: null,
        custoMetroLinear: 4.5,
      },
    });
    // Base retangular = 2m/peça * 2.2 = 4.4m/peça * 5 peças = 22m * R$ 4,50 = R$ 99,00
    const res = calcularPerimetroRealPlanoM(planoComplexo, 5);
    expect(res.perimetroTotalM).toBeCloseTo(22, 2);
    expect(res.custoCortePerimetro).toBeCloseTo(99, 2);

    const planoManual = createBlankPlanoOrcamento({
      larguraCm: 50,
      alturaCm: 50,
      cortePerimetroConfig: {
        enabled: true,
        tipoCorte: "manual",
        fatorComplexidade: 1,
        perimetroManualPorPecaM: 3.5,
        custoMetroLinear: 2,
      },
    });
    const resManual = calcularPerimetroRealPlanoM(planoManual, 10);
    expect(resManual.perimetroTotalM).toBe(35);
    expect(resManual.custoCortePerimetro).toBe(70);
  });

  it("Capa e Contracapa em Blocos somam no custo total do orçamento e têm toggles na ficha técnica", () => {
    const planoBloco = createBlankPlanoOrcamento({
      larguraCm: 15,
      alturaCm: 21,
      substratoCodigo: SUBSTRATO_FOLHA.id,
      substratoNome: SUBSTRATO_FOLHA.nome,
      maquinaCodigo: MAQUINA_DIGITAL.preset_origem_codigo,
      maquinaNome: MAQUINA_DIGITAL.nome,
      cores: "1x0",
      numVias: 2,
      folhasPorBloco: 50,
      blocoCapaContracapaConfig: {
        incluirCapa: true,
        descricaoCapa: "Capa Kraft 180g",
        custoUnitarioCapa: 0.5,
        incluirContracapa: true,
        descricaoContracapa: "Contracapa Paraná",
        custoUnitarioContracapa: 0.7,
      },
    });

    const capaRes = calcularCapaContracapaBloco(planoBloco, 100);
    expect(capaRes.custoTotal).toBe(120);

    const draft = createBlankOrcamento({
      nextNumeroSeq: 1702,
      cliente: null,
      produto: null,
      catalog: { machines: [MAQUINA_DIGITAL], substrates: [SUBSTRATO_FOLHA], finishes: [] },
    });
    const semCapa = calcularOrcamentoCompleto(
      {
        ...draft,
        itens: [
          {
            ...draft.itens[0]!,
            tituloServico: "Bloco Pedido 2 vias",
            quantidade: 100,
            planos: [{ ...planoBloco, blocoCapaContracapaConfig: undefined }],
          },
        ],
      },
      { machines: [MAQUINA_DIGITAL], substrates: [SUBSTRATO_FOLHA], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const comCapa = calcularOrcamentoCompleto(
      {
        ...draft,
        itens: [
          {
            ...draft.itens[0]!,
            tituloServico: "Bloco Pedido 2 vias",
            quantidade: 100,
            planos: [planoBloco],
          },
        ],
      },
      { machines: [MAQUINA_DIGITAL], substrates: [SUBSTRATO_FOLHA], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    expect(comCapa.itens[0]!.planos[0]!.custoCapaContracapaBloco).toBe(120);
    expect(comCapa.custoTotal - semCapa.custoTotal).toBeCloseTo(120, 2);

    // Verifica controles na tela (Ge4PlanoTechGrid)
    const updates: OrcamentoPlanoDraft[] = [];
    render(
      <Ge4PlanoTechGrid
        plano={{ ...planoBloco, blocoCapaContracapaConfig: undefined }}
        planoCalc={semCapa.itens[0]!.planos[0]}
        sangriaMm={3}
        matrizAtiva={false}
        compatiblePrinters={[MAQUINA_DIGITAL]}
        activeDensityModes={[]}
        motor="blocos"
        exigeVias={true}
        quantidadeItem={100}
        onChangePlano={(updater) => {
          updates.push(updater(planoBloco));
        }}
        onChangeSangriaMm={vi.fn()}
        onChangeMachine={vi.fn()}
        onChangeDensity={vi.fn()}
      />,
    );

    expect(screen.getByTestId("toggle-bloco-capa")).toBeTruthy();
    expect(screen.getByTestId("toggle-bloco-contracapa")).toBeTruthy();
    expect(screen.getByTestId("toggle-tinta-branca-uv")).toBeTruthy();
    expect(screen.getByTestId("toggle-corte-perimetro")).toBeTruthy();

    fireEvent.click(screen.getByTestId("toggle-tinta-branca-uv"));
    fireEvent.click(screen.getByTestId("toggle-corte-perimetro"));
    expect(updates.length).toBe(2);
    expect(updates[0]!.tintaBrancaUvConfig?.enabled).toBe(true);
    expect(updates[1]!.cortePerimetroConfig?.enabled).toBe(true);
  });
});
