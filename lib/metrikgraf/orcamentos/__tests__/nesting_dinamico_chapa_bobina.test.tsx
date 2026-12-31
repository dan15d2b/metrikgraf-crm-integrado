import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Ge4PlanoTechGrid } from "@/components/metrikgraf/orcamentos/Ge4PlanoTechGrid";
import {
  buildSheetDiagramDataFromOsPlano,
  buildSheetDiagramDataFromPlano,
  SheetDiagram3Fases,
} from "@/components/metrikgraf/shared/SheetDiagram3Fases";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { buildSubstrateProfileGroups } from "@/lib/metrikgraf/catalog/substrateVariations";
import { calcularNestingBobina } from "@/lib/metrikgraf/engine";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  defaultCorteChapaConfig,
  inferirModoCorteChapa,
  isPvcMaterialName,
  resolveCorteChapaSpacingMm,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";
import { buildOrdemServicoFromOrcamento } from "@/lib/metrikgraf/ordens-servico/defaults";

vi.mock("@/hooks/i18n/useT", () => ({
  useT: () => (s: string) => s,
}));

const SUB_CHAPA_PVC: SubstrateRecord = {
  id: "sub-pvc-3mm",
  preset_origem_codigo: "SUB-CHAPA-PVC3",
  nome: "Chapa PVC Expandido 3mm 244x122",
  categoria: "chapas",
  origem: "Nacional",
  formato_tipo: "chapa",
  largura_mm: 2440,
  altura_mm: 1220,
  gramatura_g: 0,
  espessura_mm: 3,
  peso_kg: 5.5,
  sentido_fibra: "livre",
  unidade_compra: "chapa",
  unidade_consumo: "chapa",
  fator_conversao: 1,
  custo_unitario: 185,
  perda_tecnica_pct: 0,
  estoque_atual: 10,
  estoque_minimo: 2,
  aceita_retalho_util: true,
  retalho_min_w_mm: 300,
  retalho_min_h_mm: 300,
  regras_calculo_json: { calcula_fracao_digital: false },
  ativo: true,
};

const SUB_LONA: SubstrateRecord = {
  id: "sub-lona-150",
  preset_origem_codigo: "SUB-LONA-150",
  nome: "Lona Front 440g 150cm",
  categoria: "lonas",
  origem: "Nacional",
  formato_tipo: "bobina",
  largura_mm: 1500,
  altura_mm: 50000,
  gramatura_g: 440,
  espessura_mm: 0.44,
  peso_kg: 0,
  sentido_fibra: "livre",
  unidade_compra: "m2",
  unidade_consumo: "m2",
  fator_conversao: 1,
  custo_unitario: 14,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 0,
  retalho_min_h_mm: 0,
  regras_calculo_json: {},
  ativo: true,
};

const SUB_PAPEL: SubstrateRecord = {
  id: "sub-couche-300",
  preset_origem_codigo: "SUB-COUCHE-300",
  nome: "Papel Couché 300g 66x96",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 300,
  espessura_mm: 0.3,
  peso_kg: 0.19,
  sentido_fibra: "livre",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 2.2,
  perda_tecnica_pct: 0,
  estoque_atual: 500,
  estoque_minimo: 50,
  aceita_retalho_util: false,
  retalho_min_w_mm: 0,
  retalho_min_h_mm: 0,
  regras_calculo_json: {},
  ativo: true,
};

const MAQ_ROUTER: MachineRecord = {
  id: "maq-router-2030",
  preset_origem_codigo: "CNC-ROUTER-2030",
  rkw_centro_custo_id: null,
  nome: "Router CNC 2030",
  fabricante: "Redsail",
  modelo: "2030 ATC",
  categoria: "router_cnc",
  grupo_maquina: "acabamento",
  tipo_alimentacao: "corte_cnc",
  tipos_midia_json: ["chapa"],
  perfis_velocidade_json: [],
  operador_tempo_integral: true,
  formato_max_w_mm: 2500,
  formato_max_h_mm: 1300,
  formato_min_w_mm: 50,
  formato_min_h_mm: 50,
  pinca_mm: 0,
  contrapinca_mm: 0,
  margem_lateral_mm: 15,
  kerf_mm: 6,
  cores_suportadas_json: ["sem_impressao"],
  modos_impressao_json: [],
  tempo_acerto_min: 10,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 0,
  velocidade_nominal: 2500,
  unidade_velocidade: "mm/min",
  fator_eficiencia: 1,
  consumo_kwh: 4,
  valor_equipamento: 95000,
  valor_residual: 15000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 0,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 85,
  custo_insumo_json: { tipo: "sem_insumo" },
  parametros_especificos_json: {},
  ativo: true,
};

const MAQ_PLOTTER: MachineRecord = {
  ...MAQ_ROUTER,
  id: "maq-plotter-roland",
  preset_origem_codigo: "PLOTTER-160",
  nome: "Roland VersaEXPRESS 160",
  categoria: "grande_formato",
  grupo_maquina: "impressao",
  tipo_alimentacao: "bobina_rolo",
  tipos_midia_json: ["bobina"],
  formato_max_w_mm: 1600,
  formato_max_h_mm: 50000,
  margem_lateral_mm: 10,
  kerf_mm: 0,
  cores_suportadas_json: ["4x0"],
  velocidade_nominal: 18,
  unidade_velocidade: "m2/h",
  custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 8 },
};

const MAQ_DIGITAL: MachineRecord = {
  ...MAQ_ROUTER,
  id: "maq-xerox",
  preset_origem_codigo: "DIG-XEROX",
  nome: "Impressora Digital A3+",
  categoria: "digital_laser",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_solta",
  tipos_midia_json: ["folha"],
  formato_max_w_mm: 330,
  formato_max_h_mm: 488,
  pinca_mm: 10,
  contrapinca_mm: 10,
  margem_lateral_mm: 5,
  kerf_mm: 0,
  cores_suportadas_json: ["4x4", "4x0", "1x1"],
  velocidade_nominal: 1200,
  unidade_velocidade: "folhas/h",
  custo_insumo_json: { tipo: "clique_a3", custo_clique_a3: 0.45 },
};

const CATALOG = {
  substrates: [SUB_CHAPA_PVC, SUB_LONA, SUB_PAPEL],
  machines: [MAQ_ROUTER, MAQ_PLOTTER, MAQ_DIGITAL],
  finishes: [],
};

describe("Nesting Dinâmico — Chapa (Serra / Router CNC / Laser), Bobina (Plotter) e Papel (2 fases)", () => {
  it("infere corretamente modo de corte, espaçamento real (Ø fresa + folga / kerf + folga / serra) e alerta PVC", () => {
    expect(inferirModoCorteChapa(MAQ_ROUTER)).toBe("router_cnc");
    expect(inferirModoCorteChapa({ categoria: "laser", nome: "Laser CO2 130W" })).toBe("laser");
    expect(inferirModoCorteChapa({ categoria: "grande_formato", nome: "UV Flatbed" })).toBe("padrao_serra");

    const rCfg = defaultCorteChapaConfig("router_cnc");
    expect(resolveCorteChapaSpacingMm(rCfg)).toEqual({
      fresaOuKerfMm: 6,
      folgaMm: 2,
      totalMm: 8,
      bordaMm: 15,
    });

    const sCfg = defaultCorteChapaConfig("padrao_serra");
    expect(resolveCorteChapaSpacingMm(sCfg).totalMm).toBe(8);

    const lCfg = defaultCorteChapaConfig("laser");
    expect(resolveCorteChapaSpacingMm(lCfg).totalMm).toBe(2);

    expect(isPvcMaterialName("Chapa PVC Expandido 3mm")).toBe(true);
    expect(isPvcMaterialName("Chapa Acrílico Cristal 3mm")).toBe(false);
  });

  it("alterar Ø Fresa + Folga na Router CNC recalcula ao vivo peças por chapa e chapas inteiras necessárias", () => {
    // Chapa 244×122 cm com peças 40×40 cm (18 unidades):
    // Borda 10mm -> área útil 242×120 cm.
    // Com fresa 2mm + folga 0mm (= 2mm = 0,2cm): 40*3 + 2*0,2 = 120,4cm -> 2 linhas (ou com borda 0mm -> 3 linhas!).
    // Testamos 39×39 cm: 39*3 = 117cm -> com 4mm (0,4cm): 117 + 0,8 = 117,8cm <= 119cm (borda 15mm) => 3 linhas x 6 cols = 18 peças em 1 chapa!
    // Com fresa 10mm + folga 15mm = 25mm (2,5cm): 39*3 + 5 = 122cm > 119cm => cai para 2 linhas -> precisa de 2 chapas!
    const makeOrc = (diametroFresaMm: number, folgaSegurancaMm: number) => {
      const orc = createBlankOrcamento({ nextNumeroSeq: 2001, catalog: CATALOG });
      orc.itens[0]!.quantidade = 18;
      orc.itens[0]!.planos[0] = {
        ...orc.itens[0]!.planos[0]!,
        larguraCm: 39,
        alturaCm: 39,
        cores: "sem_impressao",
        substratoCodigo: SUB_CHAPA_PVC.id,
        substratoNome: SUB_CHAPA_PVC.nome,
        substratoFormatoModo: "especifico",
        maquinaCodigo: MAQ_ROUTER.preset_origem_codigo ?? null,
        maquinaNome: MAQ_ROUTER.nome,
        corteChapaConfig: {
          ...defaultCorteChapaConfig("router_cnc"),
          diametroFresaMm,
          folgaSegurancaMm,
          margemBordaMm: 15,
        },
      };
      return calcularOrcamentoCompleto(orc, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    };

    const apertado = makeOrc(2, 2); // 4 mm total
    const largo = makeOrc(10, 15); // 25 mm total

    const pApertado = apertado.itens[0]!.planos[0]!;
    const pLargo = largo.itens[0]!.planos[0]!;

    expect(pApertado.folhasInteirasEstoque).toBe(1);
    expect(pApertado.pecasPorFolha).toBe(18);
    expect(pLargo.folhasInteirasEstoque).toBeGreaterThan(pApertado.folhasInteirasEstoque);
    expect(pLargo.pecasPorFolha).toBeLessThan(pApertado.pecasPorFolha);
    expect(pLargo.custoSubstrato).toBeGreaterThan(pApertado.custoSubstrato);
  });

  it("bobina: espaçamento entre peças e margem de roletes recalculam o avanço linear sem alterar quando omitidos", () => {
    const semGap = calcularNestingBobina({
      larguraPecaCm: 70,
      alturaPecaCm: 100,
      sangriaMm: 0,
      quantidade: 4,
      bocaBobinaCm: 150,
      margemLateralMm: 10,
    });
    const comGap0 = calcularNestingBobina({
      larguraPecaCm: 70,
      alturaPecaCm: 100,
      sangriaMm: 0,
      quantidade: 4,
      bocaBobinaCm: 150,
      margemLateralMm: 10,
      espacamentoPecasMm: 0,
    });
    expect(comGap0.metrosLinearesBrutos).toBe(semGap.metrosLinearesBrutos);

    // Com margem de roletes maior (6cm/lado = 60mm -> boca útil 138cm) não cabem mais 2 colunas de 70cm!
    const roleteMaior = calcularNestingBobina({
      larguraPecaCm: 70,
      alturaPecaCm: 100,
      sangriaMm: 0,
      quantidade: 4,
      bocaBobinaCm: 150,
      margemLateralMm: 60,
      espacamentoPecasMm: 20,
    });
    expect(roleteMaior.colunasPorBoca).toBe(1);
    expect(roleteMaior.metrosLinearesBrutos).toBeGreaterThan(semGap.metrosLinearesBrutos);
  });

  it("Papel renderiza SOMENTE 2 quadros (1. Folha Mãe / Corte e 2. Folha na Máquina) sem 3º quadro", () => {
    const orc = createBlankOrcamento({ nextNumeroSeq: 2002, catalog: CATALOG });
    orc.itens[0]!.quantidade = 500;
    orc.itens[0]!.planos[0] = {
      ...orc.itens[0]!.planos[0]!,
      larguraCm: 21,
      alturaCm: 29.7,
      cores: "4x4",
      substratoCodigo: SUB_PAPEL.id,
      substratoNome: SUB_PAPEL.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_DIGITAL.preset_origem_codigo ?? null,
      maquinaNome: MAQ_DIGITAL.nome,
    };
    const calc = calcularOrcamentoCompleto(orc, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const data = buildSheetDiagramDataFromPlano(
      orc.itens[0]!.planos[0]!,
      calc.itens[0]!.planos[0],
      orc.itens[0]!.quantidade,
    );

    render(<SheetDiagram3Fases data={data} />);

    expect(screen.getByTestId("nesting-diagram-folha")).toBeTruthy();
    expect(screen.getByText(/1\.\s*Folha Mãe \/ Corte/i)).toBeTruthy();
    expect(screen.getByText(/2\.\s*Folha na Máquina/i)).toBeTruthy();
    expect(screen.queryByText(/3\.\s*Formato Final/i)).toBeNull();
  });

  it("propaga configuração Router CNC / Laser / Bolsa para a O.S. e renderiza o nesting correspondente", () => {
    const orcBase = createBlankOrcamento({ nextNumeroSeq: 2003, catalog: CATALOG });
    orcBase.itens[0]!.quantidade = 6;
    orcBase.itens[0]!.planos[0] = {
      ...orcBase.itens[0]!.planos[0]!,
      larguraCm: 50,
      alturaCm: 50,
      cores: "sem_impressao",
      substratoCodigo: SUB_CHAPA_PVC.id,
      substratoNome: SUB_CHAPA_PVC.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_ROUTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_ROUTER.nome,
      corteChapaConfig: {
        ...defaultCorteChapaConfig("router_cnc"),
        diametroFresaMm: 6,
        folgaSegurancaMm: 2,
        margemBordaMm: 15,
        passesZ: 3,
      },
    };

    const osDraft = buildOrdemServicoFromOrcamento({
      orcamento: orcBase,
      catalog: CATALOG,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      nextSeq: 501,
    });

    const osPlano = osDraft.snapshotProducao.planos[0]!;
    expect(osPlano.corteChapaConfig?.modoCorte).toBe("router_cnc");
    expect(osPlano.corteChapaConfig?.diametroFresaMm).toBe(6);
    expect(osPlano.corteChapaConfig?.folgaSegurancaMm).toBe(2);
    expect(osPlano.corteChapaConfig?.passesZ).toBe(3);
    expect(osPlano.instrucaoAlmoxarifado).toContain("Router CNC");
    expect(osPlano.instrucaoAlmoxarifado).toContain("Ø6mm");

    const osDiagData = buildSheetDiagramDataFromOsPlano(osPlano);
    render(<SheetDiagram3Fases data={osDiagData} printMode />);
    expect(screen.getByTestId("nesting-diagram-chapa")).toBeTruthy();
    expect(screen.getByText(/Chapa Rígida — Router CNC/i)).toBeTruthy();
  });

  it("renderiza nesting de Bobina / Plotter (estilo VersaWorks) com régua, roletes e bolsa", () => {
    const orc = createBlankOrcamento({ nextNumeroSeq: 2005, catalog: CATALOG });
    orc.itens[0]!.quantidade = 3;
    orc.itens[0]!.planos[0] = {
      ...orc.itens[0]!.planos[0]!,
      larguraCm: 80,
      alturaCm: 120,
      cores: "4x0",
      substratoCodigo: SUB_LONA.id,
      substratoNome: SUB_LONA.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_PLOTTER.nome,
      bobinaNestingConfig: { margemRoletesCm: 2, espacamentoPecasMm: 15 },
      sobraAcabamentoConfig: {
        enabled: true,
        tipoSobra: "bolsa",
        modo: "cima_baixo",
        valorCm: 12,
        ladoUnico: "cima",
        cimaCm: 12,
        baixoCm: 12,
        esquerdaCm: 0,
        direitaCm: 0,
      },
    };
    const calc = calcularOrcamentoCompleto(orc, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const data = buildSheetDiagramDataFromPlano(
      orc.itens[0]!.planos[0]!,
      calc.itens[0]!.planos[0],
      orc.itens[0]!.quantidade,
    );
    render(<SheetDiagram3Fases data={data} />);
    expect(screen.getByTestId("nesting-diagram-bobina")).toBeTruthy();
    expect(screen.getByText(/Plotter \/ Bobina/i)).toBeTruthy();
    expect(screen.getByText(/Bolsa:/i)).toBeTruthy();
  });

  it("banner 100x150 com bolsa 12cm (100x174) na bobina 100cm (98cm úteis) NÃO emenda sozinho e calcula 1,74m + 0,40m = 2,14m", () => {
    const subLona100: SubstrateRecord = {
      ...SUB_LONA,
      id: "sub-lona-100",
      preset_origem_codigo: "SUB-LONA-100",
      nome: "Lona Frontlight 340g Brilho",
      largura_mm: 1000,
    };
    const subLona120: SubstrateRecord = {
      ...SUB_LONA,
      id: "sub-lona-120",
      preset_origem_codigo: "SUB-LONA-120",
      nome: "Lona Frontlight 340g Brilho",
      largura_mm: 1200,
    };
    const cat = {
      substrates: [subLona100, subLona120],
      machines: [MAQ_PLOTTER],
      finishes: [],
    };

    // 1) Mídia 100cm escolhida manualmente -> NÃO emenda, avisa 98cm úteis e consome 1,74 + 0,40 = 2,14m
    const orc100 = createBlankOrcamento({ nextNumeroSeq: 2010, catalog: cat });
    orc100.itens[0]!.quantidade = 1;
    orc100.itens[0]!.sangriaMm = 0;
    orc100.itens[0]!.planos[0] = {
      ...orc100.itens[0]!.planos[0]!,
      larguraCm: 100,
      alturaCm: 150,
      cores: "4x0",
      substratoCodigo: subLona100.id,
      substratoNome: subLona100.nome,
      substratoFormatoModo: "especifico",
      maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_PLOTTER.nome,
      sobraAcabamentoConfig: {
        enabled: true,
        tipoSobra: "bolsa",
        modo: "cima_baixo",
        valorCm: 12,
        ladoUnico: "cima",
        cimaCm: 12,
        baixoCm: 12,
        esquerdaCm: 0,
        direitaCm: 0,
      },
    };

    const res100 = calcularOrcamentoCompleto(orc100, cat, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const p100 = res100.itens[0]!.planos[0]!;
    expect(p100.bobinaDiagnostico?.precisaEmenda).toBe(false);
    expect(p100.bobinaDiagnostico?.limiteMotivo).toBe("roletes_boca_util");
    expect(p100.bobinaDiagnostico?.ajustadoNaBocaUtil).toBe(true);
    expect(p100.bobinaDiagnostico?.larguraImpressaUtilCm).toBe(98);
    expect(p100.bobinaDiagnostico?.acertoMaquinaCm).toBe(40);
    expect(p100.metrosLinearesBobina).toBeCloseTo(2.14, 2);

    // 2) Se o operador escolher explicitamente emendar -> usa sobreposição de 1 cm (padrão RIP)
    orc100.itens[0]!.planos[0]!.bobinaNestingConfig = {
      margemRoletesCm: 1,
      espacamentoPecasMm: 0,
      acertoMaquinaCm: 40,
      sobreposicaoEmendaCm: 1,
      confirmarEmenda: true,
    };
    const resEmenda = calcularOrcamentoCompleto(orc100, cat, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const pEmenda = resEmenda.itens[0]!.planos[0]!;
    expect(pEmenda.bobinaDiagnostico?.precisaEmenda).toBe(true);
    expect(pEmenda.bobinaDiagnostico?.sobreposicaoEmendaCm).toBe(1);
    expect(pEmenda.bobinaDiagnostico?.emendaConfirmada).toBe(true);

    // 3) No modo Auto entre 1,00m (98cm útil) e 1,20m (118cm útil) -> Auto prioriza 1,20m inteira sem corte/emenda!
    const lonaProfileKey = buildSubstrateProfileGroups([subLona100, subLona120])[0]!.profileKey;
    const orcAuto = createBlankOrcamento({ nextNumeroSeq: 2011, catalog: cat });
    orcAuto.itens[0]!.quantidade = 1;
    orcAuto.itens[0]!.sangriaMm = 0;
    orcAuto.itens[0]!.planos[0] = {
      ...orcAuto.itens[0]!.planos[0]!,
      larguraCm: 100,
      alturaCm: 150,
      cores: "4x0",
      substratoPerfilKey: lonaProfileKey,
      substratoCodigo: subLona100.id,
      substratoNome: subLona100.nome,
      substratoFormatoModo: "auto_melhor",
      maquinaCodigo: MAQ_PLOTTER.preset_origem_codigo ?? null,
      maquinaNome: MAQ_PLOTTER.nome,
      sobraAcabamentoConfig: {
        enabled: true,
        tipoSobra: "bolsa",
        modo: "cima_baixo",
        valorCm: 12,
        ladoUnico: "cima",
        cimaCm: 12,
        baixoCm: 12,
        esquerdaCm: 0,
        direitaCm: 0,
      },
    };
    const resAuto = calcularOrcamentoCompleto(orcAuto, cat, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const pAuto = resAuto.itens[0]!.planos[0]!;
    expect(pAuto.bobinaDiagnostico?.bocaBobinaCm).toBe(120);
    expect(pAuto.bobinaDiagnostico?.precisaEmenda).toBe(false);
    expect(pAuto.bobinaDiagnostico?.ajustadoNaBocaUtil).toBe(false);
    expect(pAuto.metrosLinearesBobina).toBeCloseTo(2.14, 2);
  });

  it("exibe alerta de segurança quando PVC é selecionado em Corte a Laser na barra de chapa", () => {
    function HarnessChapa() {
      const [plano, setPlano] = useState(() =>
        createBlankPlanoOrcamento({
          nome: "Placa PVC",
          larguraCm: 40,
          alturaCm: 40,
          substratoCodigo: SUB_CHAPA_PVC.id,
          substratoNome: SUB_CHAPA_PVC.nome,
          maquinaCodigo: MAQ_ROUTER.preset_origem_codigo ?? null,
          maquinaNome: MAQ_ROUTER.nome,
          cores: "sem_impressao",
        }),
      );
      const calc = calcularOrcamentoCompleto(
        {
          itens: [
            {
              ...createBlankOrcamento({ nextNumeroSeq: 2004, catalog: CATALOG }).itens[0]!,
              quantidade: 4,
              planos: [plano],
            },
          ],
          formaPagamento: "Pix",
          parcelasCredito: 1,
          margemOverridePct: null,
          impostosOverridePct: null,
          totalManualOverride: null,
        },
        CATALOG,
        DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      );
      return (
        <Ge4PlanoTechGrid
          plano={plano}
          planoCalc={calc.itens[0]!.planos[0]}
          sangriaMm={0}
          matrizAtiva={false}
          compatiblePrinters={[MAQ_ROUTER]}
          activeDensityModes={[]}
          onChangePlano={(updater) => setPlano((prev) => updater(prev))}
          onChangeSangriaMm={vi.fn()}
          onChangeMachine={vi.fn()}
          onChangeDensity={vi.fn()}
        />
      );
    }

    render(<HarnessChapa />);
    expect(screen.getByTestId("corte-chapa-config-bar")).toBeTruthy();
    fireEvent.click(screen.getByTestId("corte-chapa-modo-laser"));
    expect(screen.getByRole("alert").textContent).toContain("PVC não deve ser cortado a Laser CO2");
  });
});
