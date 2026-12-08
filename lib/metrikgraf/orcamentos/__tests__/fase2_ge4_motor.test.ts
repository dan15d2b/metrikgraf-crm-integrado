import { describe, expect, it } from "vitest";
import {
  calcularOrcamentoCompleto,
  getMachineDensityModes,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  calcularVendaPorMargemReal,
  calcularVendaPorUnitario,
} from "@/lib/metrikgraf/engine";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { DEFAULT_CONFIG_FINANCEIRA_COMPLETA } from "@/lib/metrikgraf/orcamentos/defaults";
import { OrcamentoItemDraftSchema } from "@/lib/metrikgraf/validators/orcamentos";

const XEROX_VERSANT_180: MachineRecord = {
  id: "maq-versant-180",
  preset_origem_codigo: "XEPRESHQ",
  rkw_centro_custo_id: null,
  nome: "Xerox Versant 180 Press",
  fabricante: "Xerox",
  modelo: "Versant 180",
  categoria: "digital_folha",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha"],
  perfis_velocidade_json: [],
  operador_tempo_integral: false,
  formato_max_w_mm: 330,
  formato_max_h_mm: 660, // inclui bandeja banner — testa que NÃO escolhe 64x22!
  formato_min_w_mm: 140,
  formato_min_h_mm: 182,
  pinca_mm: 5,
  contrapinca_mm: 0,
  margem_lateral_mm: 0,
  kerf_mm: 0,
  cores_suportadas_json: ["4x0", "4x4", "1x0", "1x1"],
  modos_impressao_json: [
    { id: "leve", label: "Leve / Texto", custo_unitario: 0.4, unidade: "clq", velocidade_nominal: 2600 },
    { id: "media", label: "Média / Padrão", custo_unitario: 0.6, unidade: "clq", velocidade_nominal: 2340 },
    { id: "hq", label: "HQ / Pesada", custo_unitario: 1.85, unidade: "clq", velocidade_nominal: 2340 },
  ],
  tempo_acerto_min: 1.2,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 0,
  velocidade_nominal: 2340,
  unidade_velocidade: "fls/h",
  fator_eficiencia: 1.0,
  consumo_kwh: 3,
  valor_equipamento: 180000,
  valor_residual: 20000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 16.67,
  custo_hora_rkw_manual: 74.14,
  custo_hora_rkw_efetivo: 74.14,
  custo_insumo_json: {
    tipo: "clique_digital",
    pb: 0.3,
    cor_traco: 0.4,
    cor_media: 0.6,
    cor_pesada: 1.85,
    cor_chapado: 1.85,
  },
  parametros_especificos_json: { base_clique: "duplo_banner" },
  ativo: true,
};

const MIMAKI_SWJ_S4: MachineRecord = {
  ...XEROX_VERSANT_180,
  id: "maq-mimaki-s4",
  preset_origem_codigo: "MIS4",
  nome: "Mimaki SWJ S4",
  fabricante: "Mimaki",
  modelo: "SWJ-320 S4",
  categoria: "grande_formato",
  tipo_alimentacao: "bobina_rolo",
  tipos_midia_json: ["bobina"],
  formato_max_w_mm: 3180,
  formato_max_h_mm: 50000,
  pinca_mm: 0,
  tempo_acerto_min: 10,
  perda_acerto_fixa: 0.4,
  velocidade_nominal: 35,
  unidade_velocidade: "m2/h",
  custo_hora_rkw_manual: 29.58,
  custo_hora_rkw_efetivo: 29.58,
  modos_impressao_json: [
    { id: "4p", label: "4 Passadas (Produção)", custo_unitario: 2.95, unidade: "m2", velocidade_nominal: 35 },
    { id: "6p", label: "6 Passadas (Qualidade)", custo_unitario: 3.85, unidade: "m2", velocidade_nominal: 24 },
    { id: "8p", label: "8 Passadas (Alta Dens.)", custo_unitario: 4.9, unidade: "m2", velocidade_nominal: 16 },
  ],
  custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 2.95, custo_m2_medio: 2.95 },
  parametros_especificos_json: {},
};

const ROUTER_CNC: MachineRecord = {
  ...XEROX_VERSANT_180,
  id: "maq-router",
  preset_origem_codigo: "RECROUTE",
  nome: "Recorte Eletrônico Router",
  categoria: "router_cnc",
  grupo_maquina: "corte_cnc",
  tipo_alimentacao: "corte_cnc",
  tipos_midia_json: ["chapa"],
  formato_max_w_mm: 2000,
  formato_max_h_mm: 3000,
  tempo_acerto_min: 15,
  velocidade_nominal: 4,
  unidade_velocidade: "m2/h",
  custo_hora_rkw_manual: 52.41,
  custo_hora_rkw_efetivo: 52.41,
  modos_impressao_json: [],
  custo_insumo_json: { tipo: "energia_setup" },
  parametros_especificos_json: {},
};

const COUCHE_115_6696: SubstrateRecord = {
  id: "sub-couche-115-6696",
  preset_origem_codigo: "2073",
  nome: "Papel Couché Brilho 115g 66x96",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 115,
  espessura_mm: 0.1,
  peso_kg: 0,
  sentido_fibra: "livre",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 0.75,
  perda_tecnica_pct: 0,
  estoque_atual: 1000,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: {},
  ativo: true,
};

const COUCHE_115_6488: SubstrateRecord = {
  ...COUCHE_115_6696,
  id: "sub-couche-115-6488",
  preset_origem_codigo: "2074",
  nome: "Papel Couché Brilho 115g 64x88",
  largura_mm: 640,
  altura_mm: 880,
  custo_unitario: 0.74,
};

const OFFSET_75_6696: SubstrateRecord = {
  ...COUCHE_115_6696,
  id: "sub-offset-75",
  preset_origem_codigo: "2080",
  nome: "Papel Offset 75g 66x96",
  gramatura_g: 75,
  custo_unitario: 0.64,
};

const LONA_440: SubstrateRecord = {
  ...COUCHE_115_6696,
  id: "sub-lona-440",
  preset_origem_codigo: "LONA440",
  nome: "Lona Frontlit 440g",
  categoria: "bobinas_vinis",
  formato_tipo: "bobina",
  largura_mm: 1600,
  altura_mm: 50000,
  gramatura_g: 440,
  unidade_compra: "m2",
  unidade_consumo: "m2",
  custo_unitario: 12.5,
};

const PVC_3MM: SubstrateRecord = {
  ...COUCHE_115_6696,
  id: "sub-pvc-3mm",
  preset_origem_codigo: "PVC3MM",
  nome: "Chapa PVC Expandido 3mm (122x244)",
  categoria: "chapas_rigidas",
  formato_tipo: "chapa",
  largura_mm: 1220,
  altura_mm: 2440,
  espessura_mm: 3,
  unidade_compra: "chapa",
  unidade_consumo: "chapa",
  custo_unitario: 95.0,
};

const FINISHES_GE4: FinishRecord[] = [
  {
    id: "fin-guilhot",
    preset_origem_codigo: "GE-372-GUILHOT",
    maquina_id: null,
    formula_id: null,
    nome: "Guilhotina — Corte + Refile",
    categoria: "corte_guilhotina",
    tipo_aplicacao: "grafico",
    escala_tiragem: "ambas",
    unidade_calculo: "golpe",
    custo_insumo_unitario: 0,
    tempo_setup_min: 10,
    velocidade_hora: 180,
    custo_hora_rkw: 26.53,
    quebra_variavel_pct: 0,
    parametros_json: { sigla: "GUILHOT", cc: "403" },
    exige_operador: false,
    ativo: true,
  },
  {
    id: "fin-colbast",
    preset_origem_codigo: "GE-326-COLBAST",
    maquina_id: null,
    formula_id: null,
    nome: "Colocar Bastão de Madeira",
    categoria: "comunicacao_visual",
    tipo_aplicacao: "comunicacao_visual",
    escala_tiragem: "ambas",
    unidade_calculo: "metro_linear",
    custo_insumo_unitario: 2.8,
    tempo_setup_min: 2,
    velocidade_hora: 30,
    custo_hora_rkw: 52.41,
    quebra_variavel_pct: 0,
    parametros_json: { sigla: "COLBAST", cc: "401" },
    exige_operador: false,
    ativo: true,
  },
  {
    id: "fin-recplot",
    preset_origem_codigo: "GE-307-RECPLOT",
    maquina_id: null,
    formula_id: null,
    nome: "Recorte Eletrônico Plotter",
    categoria: "plotter_router_laser",
    tipo_aplicacao: "comunicacao_visual",
    escala_tiragem: "ambas",
    unidade_calculo: "m2",
    custo_insumo_unitario: 0.1,
    tempo_setup_min: 5,
    velocidade_hora: 12,
    custo_hora_rkw: 52.41,
    quebra_variavel_pct: 0,
    parametros_json: { sigla: "RECPLOT", cc: "401" },
    exige_operador: false,
    ativo: true,
  },
  {
    id: "fin-adrigido",
    preset_origem_codigo: "GE-312-ADRIGIDO",
    maquina_id: null,
    formula_id: null,
    nome: "Adesivação em Rígidos",
    categoria: "comunicacao_visual",
    tipo_aplicacao: "comunicacao_visual",
    escala_tiragem: "ambas",
    unidade_calculo: "m2",
    custo_insumo_unitario: 0.5,
    tempo_setup_min: 5,
    velocidade_hora: 12,
    custo_hora_rkw: 52.41,
    quebra_variavel_pct: 0,
    parametros_json: { sigla: "ADRIGIDO", cc: "401" },
    exige_operador: false,
    ativo: true,
  },
];

const CATALOG: CatalogoCalculo = {
  machines: [XEROX_VERSANT_180, MIMAKI_SWJ_S4, ROUTER_CNC],
  substrates: [COUCHE_115_6696, COUCHE_115_6488, OFFSET_75_6696, LONA_440, PVC_3MM],
  finishes: FINISHES_GE4,
};

describe("Fase 2 — Motor de Cálculo GE4 Completo e Calibrado", () => {
  it("Caso 1 (Benchmark 001125.01): 1.000 Panfletos 10x15 4x0 Couché 115g 66x96 bate no GE4 (~R$ 430)", () => {
    const item = OrcamentoItemDraftSchema.parse({
      id: "it-1",
      tituloServico: "1.000 Panfletos 10x15 4x0 Cores",
      quantidade: 1000,
      sangriaMm: 2.5,
      planos: [
        {
          id: "pl-1",
          nome: "Panfleto 10x15",
          substratoFormatoModo: "especifico",
          substratoCodigo: "2073",
          maquinaCodigo: "XEPRESHQ",
          larguraCm: 10,
          alturaCm: 15,
          paginasOuVias: 1,
          cores: "4x0",
          densidade: "Pesada",
          densidadeModoId: "hq",
        },
      ],
      acabamentos: [
        {
          id: "ac-guil",
          acabamentoCodigo: "GE-372-GUILHOT",
          nome: "Guilhotina — Corte + Refile",
          categoria: "corte_guilhotina",
          unidadeCalculo: "golpe",
          checked: true,
          incluirCorteEntrada: true,
          incluirRefileFinal: true,
        },
      ],
    });

    const res = calcularOrcamentoCompleto(
      {
        itens: [item],
        formaPagamento: "Pix",
        parcelasCredito: 1,
        impostosOverridePct: 11.7,
        comissaoOverridePct: 1.0,
        taxaFinOverridePct: 2.0,
        margemOverridePct: 26.72,
        totalManualOverride: null,
      },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    const pl = res.itens[0]!.planos[0]!;
    expect(pl.pecasPorFolha).toBe(9);
    expect(pl.folhasBrutasMaquina).toBe(117);
    expect(pl.custoImpressaoInsumos).toBe(216.45);
    expect(pl.custoMaquinaRkw).toBe(5.19);
    // Guilhotina GE4: ~0.30h × R$ 26,53/h = R$ 8,00 (antes era R$ 350,00!)
    expect(res.custoAcabamentosTotal).toBeGreaterThanOrEqual(7.5);
    expect(res.custoAcabamentosTotal).toBeLessThanOrEqual(9.0);
    // Custo total ~R$ 252,14 (GE4: R$ 251,88 — diferença < 0,2%!)
    expect(res.custoTotal).toBeGreaterThanOrEqual(251.0);
    expect(res.custoTotal).toBeLessThanOrEqual(253.5);
    // Venda ~R$ 430,00
    expect(res.valorFinalComTaxas).toBeGreaterThanOrEqual(427);
    expect(res.valorFinalComTaxas).toBeLessThanOrEqual(433);
  });

  it("Bug Fix Crítico: 64x88 com 10x15 escolhe 32x44 (NUNCA tira 64x22 Banner x2)", () => {
    const item = OrcamentoItemDraftSchema.parse({
      id: "it-6488",
      tituloServico: "1.000 Panfletos 10x15 em 64x88",
      quantidade: 1000,
      sangriaMm: 3,
      planos: [
        {
          id: "pl-1",
          nome: "Panfleto",
          substratoFormatoModo: "especifico",
          substratoCodigo: "2074",
          maquinaCodigo: "XEPRESHQ",
          larguraCm: 10,
          alturaCm: 15,
          cores: "4x0",
          densidade: "Pesada",
          densidadeModoId: "hq",
        },
      ],
      acabamentos: [],
    });

    const res = calcularOrcamentoCompleto(
      {
        itens: [item],
        formaPagamento: "Pix",
        parcelasCredito: 1,
        margemOverridePct: 30,
        impostosOverridePct: 11.8,
        totalManualOverride: null,
      },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    const pl = res.itens[0]!.planos[0]!;
    expect(pl.corteMaqHCm).toBeLessThanOrEqual(48.8);
    expect(pl.insumoDetalhe).not.toContain("Banner ×2");
    expect(pl.custoImpressaoInsumos).toBeLessThan(300);
  });

  it("Caso 2 (Banner Lona): IMPRES -> DENS troca custo de tinta/m² + fórmula GE-326-COLBAST", () => {
    const modes = getMachineDensityModes(MIMAKI_SWJ_S4);
    expect(modes.map((m) => m.id)).toEqual(["4p", "6p", "8p"]);

    const makeBanner = (densId: string) =>
      OrcamentoItemDraftSchema.parse({
        id: "it-ban",
        tituloServico: "Banner 100x150 cm Lona 440g",
        quantidade: 2,
        planos: [
          {
            id: "pl-b",
            nome: "Banner Lona",
            substratoFormatoModo: "especifico",
            substratoCodigo: "LONA440",
            maquinaCodigo: "MIS4",
            larguraCm: 100,
            alturaCm: 150,
            cores: "4x0",
            densidadeModoId: densId,
          },
        ],
        acabamentos: [
          {
            id: "ac-bast",
            acabamentoCodigo: "GE-326-COLBAST",
            nome: "Colocar Bastão de Madeira",
            categoria: "comunicacao_visual",
            unidadeCalculo: "metro_linear",
            checked: true,
            par1: 2,
          },
        ],
      });

    const res4p = calcularOrcamentoCompleto(
      { itens: [makeBanner("4p")], formaPagamento: "Pix", parcelasCredito: 1, margemOverridePct: 30, impostosOverridePct: 11.8, totalManualOverride: null },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    const res8p = calcularOrcamentoCompleto(
      { itens: [makeBanner("8p")], formaPagamento: "Pix", parcelasCredito: 1, margemOverridePct: 30, impostosOverridePct: 11.8, totalManualOverride: null },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(res8p.itens[0]!.custoImpressaoTotal).toBeGreaterThan(res4p.itens[0]!.custoImpressaoTotal);
    expect(res4p.custoAcabamentosTotal).toBeGreaterThan(0);
  });

  it("Caso 3 & 4 (Placa PVC + Adesivo Plotter): fórmulas GE-312-ADRIGIDO e GE-307-RECPLOT respondem à dificuldade", () => {
    const makeJob = (dificuldade: "facil" | "dificil") =>
      OrcamentoItemDraftSchema.parse({
        id: "it-pl",
        tituloServico: "Placa PVC 60x90 Adesivada com Recorte",
        quantidade: 5,
        planos: [
          {
            id: "pl-pvc",
            nome: "Chapa PVC 3mm",
            substratoFormatoModo: "especifico",
            substratoCodigo: "PVC3MM",
            maquinaCodigo: "RECROUTE",
            larguraCm: 60,
            alturaCm: 90,
            cores: "sem_impressao",
          },
        ],
        acabamentos: [
          {
            id: "ac-ad",
            acabamentoCodigo: "GE-312-ADRIGIDO",
            nome: "Adesivação em Rígidos",
            categoria: "comunicacao_visual",
            unidadeCalculo: "m2",
            checked: true,
          },
          {
            id: "ac-plot",
            acabamentoCodigo: "GE-307-RECPLOT",
            nome: "Recorte Eletrônico Plotter",
            categoria: "plotter_router_laser",
            unidadeCalculo: "m2",
            checked: true,
            dificuldade,
          },
        ],
      });

    const resFacil = calcularOrcamentoCompleto(
      { itens: [makeJob("facil")], formaPagamento: "Pix", parcelasCredito: 1, margemOverridePct: 30, impostosOverridePct: 11.8, totalManualOverride: null },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    const resDificil = calcularOrcamentoCompleto(
      { itens: [makeJob("dificil")], formaPagamento: "Pix", parcelasCredito: 1, margemOverridePct: 30, impostosOverridePct: 11.8, totalManualOverride: null },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(resDificil.custoAcabamentosTotal).toBeGreaterThan(resFacil.custoAcabamentosTotal);
  });

  it("Caso 5 (Multi-plano + TODOS os overrides editáveis): V.FL, FORM, CORTE, MONT, Acabamento, Unitário e M.REAL", () => {
    const item = OrcamentoItemDraftSchema.parse({
      id: "it-multi",
      tituloServico: "Apostila Capa + Miolo",
      quantidade: 200,
      planos: [
        {
          id: "pl-capa",
          nome: "Capa",
          substratoFormatoModo: "especifico",
          substratoCodigo: "2073",
          maquinaCodigo: "XEPRESHQ",
          larguraCm: 15,
          alturaCm: 21,
          cores: "4x0",
          densidadeModoId: "media",
          custoUnitarioSubstratoOverride: 1.5, // V.FL editável
          folhaMaeLarguraCmOverride: 64, // FORM editável
          folhaMaeAlturaCmOverride: 88,
        },
        {
          id: "pl-miolo",
          nome: "Miolo",
          substratoFormatoModo: "especifico",
          substratoCodigo: "2080",
          maquinaCodigo: "XEPRESHQ",
          larguraCm: 15,
          alturaCm: 21,
          paginasOuVias: 10,
          cores: "1x1",
          montagemManualOverride: 4, // MONT editável
        },
      ],
      acabamentos: [
        {
          id: "ac-guil",
          acabamentoCodigo: "GE-372-GUILHOT",
          nome: "Guilhotina",
          categoria: "corte_guilhotina",
          unidadeCalculo: "golpe",
          checked: true,
          custoManualOverride: 25.0, // Custo da linha editável!
        },
      ],
    });

    const base = calcularOrcamentoCompleto(
      {
        itens: [item],
        formaPagamento: "Pix",
        parcelasCredito: 1,
        impostosOverridePct: 11.8,
        comissaoOverridePct: 1.0,
        taxaFinOverridePct: 5.99, // PAGTO Crédito 3x -> FIN %
        margemOverridePct: 30,
        totalManualOverride: null,
      },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );

    expect(base.itens[0]!.planos[0]!.folhaMaeWCm).toBe(64);
    expect(base.itens[0]!.planos[0]!.custoUnitarioSubstratoAplicado).toBe(1.5);
    expect(base.itens[0]!.planos[1]!.pecasPorFolha).toBe(4);
    expect(base.custoAcabamentosTotal).toBe(25);
    expect(base.taxaPagamentoPct).toBe(5.99);
    expect(base.comissaoAplicadaPct).toBe(1);

    // Bidirecional: editar Preço Unitário -> Venda Total
    const vendaPorUnit = calcularVendaPorUnitario(3.5, 200);
    expect(vendaPorUnit).toBe(700);

    // Bidirecional: editar M.REAL (ex.: 25%) -> Venda Total exata que resulta em M.REAL = 25%
    const vendaPorMreal = calcularVendaPorMargemReal({
      custoProducaoTotal: base.custoTotal,
      margemRealDesejadaPct: 25,
      impostosPct: 11.8,
      comissaoPct: 1.0,
      taxaFinPct: 5.99,
    });
    const recomputed = calcularOrcamentoCompleto(
      {
        itens: [item],
        formaPagamento: "Pix",
        parcelasCredito: 1,
        impostosOverridePct: 11.8,
        comissaoOverridePct: 1.0,
        taxaFinOverridePct: 5.99,
        margemOverridePct: 30,
        totalManualOverride: vendaPorMreal,
      },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA
    );
    expect(recomputed.margemRealSobreVendaPct).toBeCloseTo(25, 1);
  });
});
