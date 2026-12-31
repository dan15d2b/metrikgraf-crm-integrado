import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Ge4PlanoTechGrid } from "@/components/metrikgraf/orcamentos/Ge4PlanoTechGrid";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { calcularPlanoConsumo } from "@/lib/metrikgraf/engine/consumo";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import { calcularSobrasAcabamentoCm } from "@/lib/metrikgraf/orcamentos/cvRules";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  createBlankOrcamento,
  createBlankPlanoOrcamento,
} from "@/lib/metrikgraf/orcamentos/defaults";
import { calcularTelemetriaPainelVisual } from "@/lib/metrikgraf/orcamentos/telemetria";

const SUB_LONA: SubstrateRecord = {
  id: "sub-lona440",
  preset_origem_codigo: "GE-2013-LONA",
  nome: "Lona Front Brilho 440g",
  categoria: "lonas",
  origem: "Nacional",
  formato_tipo: "bobina",
  largura_mm: 1520,
  altura_mm: 50000,
  gramatura_g: 440,
  espessura_mm: 0.44,
  peso_kg: 0,
  sentido_fibra: "livre",
  unidade_compra: "m2",
  unidade_consumo: "m2",
  fator_conversao: 1,
  custo_unitario: 12.0,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 0,
  retalho_min_h_mm: 0,
  regras_calculo_json: {},
  ativo: true,
};

const MAQ_PLOTTER: MachineRecord = {
  id: "maq-plotter",
  preset_origem_codigo: "IMP-CV-002",
  rkw_centro_custo_id: null,
  nome: "Plotter Solvente 160",
  fabricante: "Mimaki",
  modelo: "CJV 150-160",
  categoria: "grande_formato",
  grupo_maquina: "impressao",
  tipo_alimentacao: "bobina_rolo",
  tipos_midia_json: ["bobina"],
  perfis_velocidade_json: [],
  operador_tempo_integral: true,
  formato_max_w_mm: 1600,
  formato_max_h_mm: 50000,
  formato_min_w_mm: 100,
  formato_min_h_mm: 100,
  pinca_mm: 0,
  contrapinca_mm: 0,
  margem_lateral_mm: 10,
  kerf_mm: 0,
  cores_suportadas_json: ["4x0"],
  modos_impressao_json: [
    { id: "mi720", label: "720 dpi", custo_unitario: 7.5, unidade: "m2", velocidade_nominal: 20 },
  ],
  tempo_acerto_min: 10,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 0,
  velocidade_nominal: 20,
  unidade_velocidade: "m2/h",
  fator_eficiencia: 1,
  consumo_kwh: 2,
  valor_equipamento: 80000,
  valor_residual: 10000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 0,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 60,
  custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 7.5 },
  parametros_especificos_json: {},
  ativo: true,
};

const CATALOG_CV = {
  substrates: [SUB_LONA],
  machines: [MAQ_PLOTTER],
  finishes: [],
};

describe("Bloco 3 — Bolsa para Banner (12cm Cima/Baixo ou Laterais) e Lona c/ Ilhós (5cm 4 lados)", () => {
  it("calcula exatamente +12cm cima/baixo, +12cm laterais e +5cm nos 4 lados", () => {
    // Banner 80x120 com bolsa cima e baixo (12cm cada) -> 80x144 cm
    const bannerCb = calcularSobrasAcabamentoCm(80, 120, {
      enabled: true,
      modo: "cima_baixo",
      valorCm: 12,
    });
    expect(bannerCb.larguraComSobraCm).toBe(80);
    expect(bannerCb.alturaComSobraCm).toBe(144);
    expect(bannerCb.resumo).toContain("+12cm cima/baixo");

    // Banner 80x120 com bolsa nas laterais (12cm cada) -> 104x120 cm
    const bannerLat = calcularSobrasAcabamentoCm(80, 120, {
      enabled: true,
      modo: "laterais",
      valorCm: 12,
    });
    expect(bannerLat.larguraComSobraCm).toBe(104);
    expect(bannerLat.alturaComSobraCm).toBe(120);
    expect(bannerLat.resumo).toContain("+12cm laterais");

    // Lona com ilhós 200x100 com bolsa nos 4 lados (5cm cada) -> 210x110 cm
    const lona4 = calcularSobrasAcabamentoCm(200, 100, {
      enabled: true,
      modo: "todos_4",
      valorCm: 5,
    });
    expect(lona4.larguraComSobraCm).toBe(210);
    expect(lona4.alturaComSobraCm).toBe(110);
    expect(lona4.resumo).toContain("+5cm nos 4 lados");
  });

  it("checkboxes Bolsa e Bainha só exibem controles quando marcados e permitem editar posição e tamanho em cm", () => {
    function Harness() {
      const [plano, setPlano] = useState(() =>
        createBlankPlanoOrcamento({
          nome: "Lona",
          larguraCm: 80,
          alturaCm: 120,
          substratoCodigo: SUB_LONA.id,
          substratoNome: SUB_LONA.nome,
          maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
          maquinaNome: MAQ_PLOTTER.nome,
          cores: "4x0",
        }),
      );
      const calc = calcularOrcamentoCompleto(
        {
          itens: [
            {
              ...createBlankOrcamento({ nextNumeroSeq: 1300, catalog: CATALOG_CV }).itens[0]!,
              quantidade: 1,
              planos: [plano],
            },
          ],
          formaPagamento: "Pix",
          parcelasCredito: 1,
          margemOverridePct: null,
          impostosOverridePct: null,
          totalManualOverride: null,
        },
        CATALOG_CV,
        DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      );
      return (
        <Ge4PlanoTechGrid
          plano={plano}
          planoCalc={calc.itens[0]!.planos[0]}
          sangriaMm={0}
          matrizAtiva={false}
          compatiblePrinters={[MAQ_PLOTTER]}
          activeDensityModes={[]}
          onChangePlano={(updater) => setPlano((prev) => updater(prev))}
          onChangeSangriaMm={vi.fn()}
          onChangeMachine={vi.fn()}
          onChangeDensity={vi.fn()}
        />
      );
    }

    render(<Harness />);

    // Inicialmente nada marcado -> campos extras ocultos
    expect(screen.queryByTestId("bolsa-sobra-resumo")).toBeNull();

    // Marca Bolsa (padrão 12cm cima/baixo -> 80x144 cm)
    fireEvent.click(screen.getByTestId("toggle-sobra-bolsa"));
    expect(screen.getByTestId("bolsa-sobra-resumo").textContent).toContain("80×144 cm");

    // Muda posição da Bolsa para Laterais -> 104x120 cm
    const selectPos = screen.getByLabelText(/Posição da bolsa/i);
    fireEvent.change(selectPos, { target: { value: "laterais" } });
    expect(screen.getByTestId("bolsa-sobra-resumo").textContent).toContain("104×120 cm");

    // Marca Bainha (padrão 5cm nos 4 lados -> 90x130 cm)
    fireEvent.click(screen.getByTestId("toggle-sobra-bainha"));
    expect(screen.getByTestId("bolsa-sobra-resumo").textContent).toContain("90×130 cm");

    // Desmarca Bainha -> volta a ocultar campos extras
    fireEvent.click(screen.getByTestId("toggle-sobra-bainha"));
    expect(screen.queryByTestId("bolsa-sobra-resumo")).toBeNull();
  });

  it("telemetria visual de bobina reflete exatamente a bolsa/sobra e rotação 90° (Bug A15)", () => {
    const base = createBlankOrcamento({ nextNumeroSeq: 1301, catalog: CATALOG_CV });
    const item = base.itens[0]!;
    item.quantidade = 2;
    item.planos[0] = {
      ...item.planos[0]!,
      larguraCm: 80,
      alturaCm: 120,
      cores: "4x0",
      substratoCodigo: SUB_LONA.id,
      substratoNome: SUB_LONA.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_PLOTTER.nome,
      bobinaRotacaoModo: "0",
      sobraAcabamentoConfig: {
        enabled: true,
        modo: "cima_baixo",
        valorCm: 12,
        ladoUnico: "cima",
        cimaCm: 12,
        baixoCm: 12,
        esquerdaCm: 0,
        direitaCm: 0,
      },
    };

    const calc = calcularOrcamentoCompleto(base, CATALOG_CV, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const pCalc = calc.itens[0]!.planos[0]!;
    const telem = calcularTelemetriaPainelVisual(pCalc.painelInput, "auto", 1, 152, 200, false);

    expect(telem.grossWCm).toBeCloseTo(80, 1);
    expect(telem.grossHCm).toBeCloseTo(144, 1);
    expect(telem.fullStockSheets).toBeCloseTo(pCalc.metrosQuadradosTotais, 2);
    expect(telem.rotated).toBe(false);
  });
});

describe("Bloco 3 — Orçamento zerado sem fantasmas e acessórios não descartados (Bugs A6, A11, A12)", () => {
  it("orçamento com quantidade 0 não exibe papel/máquina fantasma e zera acabamentos/matriz/instalação", () => {
    const blank = createBlankOrcamento({ nextNumeroSeq: 1302, catalog: CATALOG_CV });
    blank.itens[0]!.quantidade = 0;
    blank.itens[0]!.matriz = { ativo: true, descricao: "Faca", reaproveitar: false, custoConfeccao: 200 };
    blank.itens[0]!.instalacao = {
      ativo: true,
      equipeDescricao: "Campo",
      horasCampo: 3,
      valorHoraEquipe: 150,
      deslocamentoKm: 10,
      valorKm: 2,
      custoInfraEstrutura: 0,
      adicionalNoturnoShopping: false,
    };
    blank.itens[0]!.acabamentos = [
      {
        id: "ac-1",
        acabamentoCodigo: "GE-372-GUILHOT",
        nome: "Guilhotina",
        categoria: "corte_guilhotina",
        unidadeCalculo: "hora",
        checked: true,
        custoInsumoAuto: 0,
        custoHoraRkwAuto: 30,
        tempoSetupMinAuto: 10,
        velocidadeHoraAuto: 100,
        exigeOperador: true,
        custoManualOverride: 50,
        tempoSetupMinOverride: null,
        velocidadeHoraOverride: null,
        fornecedorObs: "",
      },
    ];

    const res = calcularOrcamentoCompleto(blank, CATALOG_CV, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    expect(res.itens[0]!.planos[0]!.substrate).toBeNull();
    expect(res.itens[0]!.planos[0]!.machine).toBeNull();
    expect(res.custoTotal).toBe(0);
    expect(res.valorFinalComTaxas).toBe(0);
  });

  it("custoAcessoriosBanner explicitamente ativado é somado no custoTotalItem e no F5 (não descartado)", () => {
    const semAc = createBlankOrcamento({ nextNumeroSeq: 1303, catalog: CATALOG_CV });
    semAc.itens[0]!.quantidade = 2;
    semAc.itens[0]!.planos[0] = {
      ...semAc.itens[0]!.planos[0]!,
      larguraCm: 80,
      alturaCm: 120,
      cores: "4x0",
      substratoCodigo: SUB_LONA.id,
      substratoNome: SUB_LONA.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_PLOTTER.nome,
      bannerConfig: {
        enabled: false,
        tipoBolsa: "cima_baixo",
        sobraBolsaCm: 12,
        incluirBastao: true,
        tipoBastao: "madeira",
        custoBastaoMetro: 2,
        incluirCordao: true,
        custoCordaoMetro: 0.5,
        incluirPonteiras: true,
        custoPonteiraPar: 1,
      },
    };
    const comAc = structuredClone(semAc);
    comAc.itens[0]!.planos[0]!.bannerConfig!.enabled = true;

    const rSem = calcularOrcamentoCompleto(semAc, CATALOG_CV, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const rCom = calcularOrcamentoCompleto(comAc, CATALOG_CV, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    expect(rCom.custoTotal).toBeGreaterThan(rSem.custoTotal);
    expect(rCom.valorFinalComTaxas).toBeGreaterThan(rSem.valorFinalComTaxas);
    const somaF5 =
      (rCom.itens[0]!.f5Resumo?.materiaPrima ?? 0) +
      (rCom.itens[0]!.f5Resumo?.servicos3os ?? 0) +
      (rCom.itens[0]!.f5Resumo?.producao ?? 0);
    expect(somaF5).toBeCloseTo(rCom.itens[0]!.custoTotalItem, 1);
  });

  it("copiadora com clickVtb aumenta tempo de máquina quando requer 2 passadas manuais (Bug A12)", () => {
    const baseNesting = {
      corteMae: {
        nomeFormato: "F4 (33x48)",
        formatoN: 4,
        ehIrregular: false,
        larguraMaquinaMm: 330,
        alturaMaquinaMm: 480,
        aproveitamentoFolhaMaePct: 100,
        geraRetalhoUtil: false,
        retalhoLarguraMm: null,
        retalhoAlturaMm: null,
      },
      papelLarguraMm: 330,
      papelAlturaMm: 480,
      manchaUtilLarguraMm: 320,
      manchaUtilAlturaMm: 470,
      pincaMm: 5,
      contrapincaMm: 0,
      margemLateralMm: 5,
      orientacao: "Retrato0" as const,
      pecasPorFace: 10,
      colunas: 2,
      linhas: 5,
      aproveitamentoManchaPct: 80,
      pecasSvg: [],
    };
    const baseInput = {
      nomePlano: "Cartão",
      tiragem: 1000,
      paginasOuVias: 1,
      ehPaginado: false,
      cores: "4x4",
      densidade: "Media" as const,
      espessuraSubstratoMm: 0.3,
      custoUnitarioSubstrato: 2,
      unidadeCompraSubstrato: "folha",
      tempoAcertoMin: 6,
      perdaAcertoFixa: 20,
      perdaVariavelMaquinaPct: 0,
      quebraAcabamentosCascataPct: 0,
      acertoFixoAcabamentosFolhas: 0,
      velocidadeNominal: 1000,
      unidadeVelocidade: "folhas_h",
      fatorEficiencia: 1,
      custoHoraRkwEfetivo: 60,
      tipoInsumoMaquina: "clique_digital" as const,
      valorInsumoBase: 0.5,
      valorInsumoExtra: 0,
      clickVtb: [0.2, 0.3, 0.4, 0.4, 0.6, 0.9],
    };

    const autoDuplex = calcularPlanoConsumo(
      { ...baseInput, requer2PassadasManuais: false },
      baseNesting,
    );
    const manual2Passadas = calcularPlanoConsumo(
      { ...baseInput, requer2PassadasManuais: true },
      baseNesting,
    );

    expect(manual2Passadas.horasTotaisMaquina).toBeGreaterThan(autoDuplex.horasTotaisMaquina);
  });
});
