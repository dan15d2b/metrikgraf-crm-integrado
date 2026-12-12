import { describe, expect, it } from "vitest";
import { calcularOrcamentoCompleto } from "../calculator";
import { calcularEspessuraFolhaMm, calcularLombadaEditorial } from "@/lib/metrikgraf/engine/papelEspessura";
import {
  avaliarElegibilidadeCv,
  calcularCompensacaoAcmCmPorLado,
  sanitizeTextoSemTerceirizacao,
} from "../cvRules";
import { avaliarClickGe4, avaliarFormulaGe4 } from "@/lib/metrikgraf/engine";
import { getGe4FinishSpec } from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { OrcamentoAcabamentoDraft } from "@/lib/metrikgraf/validators/orcamentos";
import type { ConfigFinanceiraCompleta } from "../defaults";

const CONFIG_FIN_CONTCORTE: ConfigFinanceiraCompleta = {
  margem_lucro_padrao_pct: 30,
  margem_minima_alerta_pct: 18,
  impostos_padrao_pct: 11.7,
  comissao_padrao_pct: 0,
  taxa_pix_pct: 0,
  taxa_dinheiro_pct: 0,
  taxa_debito_pct: 1.5,
  taxas_credito_parcelas_json: { 1: 3.2, 2: 4.5, 3: 5.8 },
  custo_hora_homem_padrao: 0,
};

const SUB_CB300: SubstrateRecord = {
  id: "sub-cb300",
  preset_origem_codigo: "GE-2073-CB300",
  nome: "Papel Couche Brilho 300g 66x96",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 300,
  espessura_mm: 0.255,
  peso_kg: 0,
  sentido_fibra: "longa",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 2.76,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: true,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: { ge4_num: "2073", ge4_cod: "CB", preco_por_kg: 14.52, constante_lombada: 42600 },
  ativo: true,
};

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
  custo_unitario: 9.66,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 0,
  retalho_min_h_mm: 0,
  regras_calculo_json: { ge4_num: "2013", ge4_cod: "LONA" },
  ativo: true,
};

const MAQ_VERSANT: MachineRecord = {
  id: "maq-versant",
  preset_origem_codigo: "IMP-DIG-001",
  rkw_centro_custo_id: null,
  nome: "Xerox Versant 180 Press",
  fabricante: "Xerox",
  modelo: "Versant 180",
  categoria: "digital_folha",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha"],
  perfis_velocidade_json: [],
  operador_tempo_integral: true,
  formato_max_w_mm: 330,
  formato_max_h_mm: 660,
  formato_min_w_mm: 98,
  formato_min_h_mm: 146,
  pinca_mm: 5,
  contrapinca_mm: 0,
  margem_lateral_mm: 2.5,
  kerf_mm: 0,
  cores_suportadas_json: ["4x4", "4x0", "4x1", "1x1", "1x0"],
  modos_impressao_json: [
    { id: "leve", label: "Leve (XEPRESSL)", custo_unitario: 0.25, unidade: "clq", velocidade_nominal: 2000, vtb: [0.17, 0.26, 0.34, 0.25, 0.39, 0.51] },
    { id: "media", label: "Médio (XEPRESSM)", custo_unitario: 0.56, unidade: "clq", velocidade_nominal: 2000, vtb: [0.48, 0.89, 1.2, 0.56, 1.02, 1.37] },
    { id: "hq", label: "HQ (XEPRESHQ)", custo_unitario: 1.01, unidade: "clq", velocidade_nominal: 2000, vtb: [0.64, 1.2, 1.63, 1.01, 1.85, 2.51] },
  ],
  tempo_acerto_min: 1.0,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 0,
  velocidade_nominal: 2000,
  unidade_velocidade: "folhas_h",
  fator_eficiencia: 1.0,
  consumo_kwh: 3,
  valor_equipamento: 180000,
  valor_residual: 20000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 0,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 74.14,
  custo_insumo_json: { tipo: "clique_digital", pb: 0.48, cor_traco: 0.25, cor_media: 0.56, cor_pesada: 1.01 },
  parametros_especificos_json: { base_clique: "ge4_a4_a3_banner", ge4_num: "383", ge4_sigla: "XEPRESHQ" },
  ativo: true,
};

const MAQ_MIMAKI_CJV: MachineRecord = {
  ...MAQ_VERSANT,
  id: "maq-cjv",
  preset_origem_codigo: "IMP-CV-002",
  nome: "Mimaki CJV 150-160",
  categoria: "grande_formato",
  tipo_alimentacao: "bobina_rolo",
  tipos_midia_json: ["bobina"],
  formato_max_w_mm: 1600,
  formato_max_h_mm: 50000,
  pinca_mm: 0,
  margem_lateral_mm: 10,
  modos_impressao_json: [
    { id: "mi720", label: "720 dpi (MI720)", custo_unitario: 7.44, unidade: "m2", velocidade_nominal: 20 },
    { id: "mi1080", label: "1080 dpi (MI1080)", custo_unitario: 9.92, unidade: "m2", velocidade_nominal: 12 },
  ],
  tempo_acerto_min: 15,
  velocidade_nominal: 20,
  unidade_velocidade: "m2/h",
  custo_hora_rkw_efetivo: 34.19,
  custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 7.44 },
  parametros_especificos_json: { ge4_num: "353", ge4_sigla: "MI720" },
};

const FINISH_GUILHOT: FinishRecord = {
  id: "fin-372",
  preset_origem_codigo: "GE-372-GUILHOT",
  maquina_id: null,
  formula_id: null,
  nome: "Guilhotina",
  categoria: "corte_guilhotina",
  tipo_aplicacao: "grafico",
  escala_tiragem: "ambas",
  unidade_calculo: "golpe",
  custo_insumo_unitario: 0,
  tempo_setup_min: 8.5,
  velocidade_hora: 180,
  custo_hora_rkw: 26.53,
  exige_operador: false,
  quebra_variavel_pct: 0,
  parametros_json: { ge4_num: "372", ge4_sigla: "GUILHOT", ge4_altmax: 120 },
  ativo: true,
};

const FINISH_BOPP_FOSCA: FinishRecord = {
  id: "fin-392",
  preset_origem_codigo: "GE-392-BOPPFOIN",
  maquina_id: null,
  formula_id: null,
  nome: "Laminacao Bopp Fosca",
  categoria: "laminacao_bopp",
  tipo_aplicacao: "grafico",
  escala_tiragem: "ambas",
  unidade_calculo: "m2",
  custo_insumo_unitario: 0.6003,
  tempo_setup_min: 10,
  velocidade_hora: 30,
  custo_hora_rkw: 67.48,
  exige_operador: false,
  quebra_variavel_pct: 0,
  parametros_json: {
    ge4_num: "392",
    ge4_sigla: "BOPPFOIN",
    ge4_flsac: 2,
    ge4_tbvals: [10, 30],
    ge4_parspd: ["1"],
    ge4_matscod: ["2147"],
    ge4_mats_info: { "2147": { nome: "Bopp Fosco", un: "mt2", preco: 0.6003 } },
    ge4_script:
      "ACERTO=VTB[1]/60\nPROD=VTB[2]\nSE PAR1>1 ENTAO NLADOS=2 SENAO NLADOS=1\nQUEBRA=1+(PQ/100)\nAREA=NM2FC*NLADOS*QUEBRA\nMAT1=AREA\nRESULT=ACERTO+(AREA/PROD)",
  },
  ativo: true,
};

const FINISH_REFILAR: FinishRecord = {
  id: "fin-321",
  preset_origem_codigo: "GE-321-REFILAR",
  maquina_id: null,
  formula_id: null,
  nome: "Refilar",
  categoria: "personalizado",
  tipo_aplicacao: "geral",
  escala_tiragem: "ambas",
  unidade_calculo: "metro_linear",
  custo_insumo_unitario: 0,
  tempo_setup_min: 0,
  velocidade_hora: 50,
  custo_hora_rkw: 80.07,
  exige_operador: false,
  quebra_variavel_pct: 0,
  parametros_json: {
    ge4_num: "321",
    ge4_sigla: "REFILAR",
    ge4_tbvals: [0, 50],
    ge4_script:
      "ACERTO=VTB[1]/60\nPROD=VTB[2]\nPERIMETRO=((L1/1000*2)+(L2/1000*2))\nRESULT=ACERTO+(QTP*PERIMETRO/PROD)\nSE PAR1>0 ENTAO RESULT=PAR1/60",
  },
  ativo: true,
};

function makeCartaoDraft(overrides: Partial<{
  quantidade: number;
  densidadeModoId: string;
  cores: string;
  sangriaMm: number;
  cutMode: "auto" | "manual";
  manualCutWCm: number;
  manualCutHCm: number;
  manualCutParts: number;
  montagemManualOverride: number | null;
  withBopp: boolean;
  boppLados: number;
  arredondarPrecoGe4: boolean;
}> = {}) {
  const acabs: OrcamentoAcabamentoDraft[] = [
    {
      id: "ac-guil",
      acabamentoCodigo: "GE-372-GUILHOT",
      nome: "Guilhotina",
      categoria: "corte_guilhotina",
      unidadeCalculo: "golpe",
      checked: true,
      custoInsumoAuto: 0,
      custoHoraRkwAuto: 26.53,
      tempoSetupMinAuto: 8.5,
      velocidadeHoraAuto: 180,
      custoManualOverride: null,
      incluirCorteEntrada: true,
      incluirRefileFinal: true,
    },
  ];
  if (overrides.withBopp !== false) {
    acabs.push({
      id: "ac-bopp",
      acabamentoCodigo: "GE-392-BOPPFOIN",
      nome: "Laminacao Bopp Fosca",
      categoria: "laminacao_bopp",
      unidadeCalculo: "m2",
      checked: true,
      custoInsumoAuto: 0.6003,
      custoHoraRkwAuto: 67.48,
      tempoSetupMinAuto: 10,
      velocidadeHoraAuto: 30,
      custoManualOverride: null,
      par1: overrides.boppLados ?? 2,
    });
  }
  return {
    formaPagamento: "Pix" as const,
    parcelasCredito: 1,
    margemOverridePct: 30,
    impostosOverridePct: 11.7,
    comissaoOverridePct: 0,
    taxaFinOverridePct: 0,
    totalManualOverride: null,
    arredondarPrecoGe4: overrides.arredondarPrecoGe4 ?? true,
    itens: [
      {
        id: "it-1",
        tipoOrcamentoId: "240",
        tipoOrcamentoNome: "Cartão de Visita",
        tituloServico: "Cartão de Visita",
        quantidade: overrides.quantidade ?? 1000,
        unidadeComercial: "Un",
        prazoDiasUteis: 4,
        sangriaMm: overrides.sangriaMm ?? 0,
        travaFibra: false,
        margemTipoPct: null,
        impostosTipoPct: null,
        planos: [
          {
            id: "pl-1",
            nome: "Plano #1",
            substratoCodigo: SUB_CB300.id,
            substratoNome: SUB_CB300.nome,
            substratoFormatoModo: "especifico" as const,
            maquinaCodigo: MAQ_VERSANT.preset_origem_codigo,
            maquinaNome: MAQ_VERSANT.nome,
            larguraCm: 9,
            alturaCm: 5,
            paginasOuVias: 1,
            ehPaginado: false,
            cores: overrides.cores ?? "4x4",
            densidade: "Pesada" as const,
            densidadeModoId: overrides.densidadeModoId ?? "hq",
            cutMode: overrides.cutMode ?? "auto",
            manualCutParts: overrides.manualCutParts ?? 6,
            manualCutWCm: overrides.manualCutWCm ?? 33,
            manualCutHCm: overrides.manualCutHCm ?? 32,
            rotatedManual: false,
            montagemManualOverride: overrides.montagemManualOverride ?? null,
            horasMaquinaOverride: null,
            custoUnitarioSubstratoOverride: null,
            custoHoraRkwOverride: null,
          },
        ],
        acabamentos: acabs,
        insumosAvulsos: [],
        instalacao: {
          ativo: false,
          equipeDescricao: "",
          horasCampo: 0,
          valorHoraEquipe: 0,
          deslocamentoKm: 0,
          valorKm: 0,
          custoInfraEstrutura: 0,
          adicionalNoturnoShopping: false,
        },
        matriz: { ativo: false, descricao: "", reaproveitar: false, custoConfeccao: 0 },
        observacoesComerciais: "",
        instrucoesTecnicasInternas: "",
      },
    ],
  };
}

describe("Paridade 1:1 GE4 — Gabarito Real ContCorte & 20 Cenários", () => {
  const catalog = {
    substrates: [SUB_CB300, SUB_LONA],
    machines: [MAQ_VERSANT, MAQ_MIMAKI_CJV],
    finishes: [FINISH_GUILHOT, FINISH_BOPP_FOSCA, FINISH_REFILAR],
  };

  it("1. Gabarito EXATO das 4 prints GE4: 1.000 Cartões 9×5 4×4 CB300 + XEPRESHQ + GUILHOT + BOPPFOIN(2) = R$ 377,00", () => {
    const res = calcularOrcamentoCompleto(makeCartaoDraft(), catalog, CONFIG_FIN_CONTCORTE);
    const it = res.itens[0]!;
    const pl = it.planos[0]!;
    const guil = it.acabamentos[0]!;
    const bopp = it.acabamentos[1]!;

    // Imposição & Folha Mãe exatas do GE4
    expect(pl.formatoCorteN).toBe(6);
    expect(pl.corteMaqWCm).toBe(33);
    expect(pl.corteMaqHCm).toBe(32);
    expect(pl.pecasPorFolha).toBe(18);
    expect(pl.montagemTexto).toBe("9TR");
    expect(pl.pecasPorFolhaMae).toBe(108);
    expect(pl.aparaPct).toBeCloseTo(23.3, 1);
    expect(pl.folhasInteirasEstoque).toBe(11);
    expect(pl.pesoEstimadoKg).toBeCloseTo(2.09, 2);
    expect(pl.precoKgSubstrato).toBeCloseTo(14.52, 2);
    expect(pl.impressoesLiquidas).toBe(112);

    // F5-Cálculos linha a linha idêntico ao print
    expect(pl.custoMaquinaRkw).toBeCloseTo(5.19, 1); // 0,07h × 74,14 = 5,19
    expect(pl.cliquesTotal).toBe(126);
    expect(pl.clickFaixaLabel).toBe("A4");
    expect(pl.clickPrecoUnitario).toBe(1.01);
    expect(pl.custoImpressaoInsumos).toBe(127.26); // 126 × 1,01
    expect(pl.custoSubstrato).toBe(30.36); // 11 × 2,76
    expect(guil.custoAplicado).toBeCloseTo(8.49, 0); // 0,32h × 26,53 = 8,49
    expect(bopp.horasAplicadas).toBeCloseTo(0.60, 2);
    expect(bopp.custoMaquina).toBeCloseTo(40.49, 1);
    expect(bopp.quantidadeMaterial).toBeCloseTo(13.11, 1);
    expect(bopp.custoMaterial).toBeCloseTo(7.87, 1);

    // Resumo F5 & Preço Final = R$ 377,00 (0,377/un)
    expect(it.f5Resumo?.materiaPrima).toBeCloseTo(38.23, 1);
    expect(it.f5Resumo?.servicos3os).toBe(127.26);
    expect(it.f5Resumo?.producao).toBeCloseTo(54.17, 1);
    expect(res.custoTotal).toBeCloseTo(219.66, 1);
    expect(res.valorFinalComTaxas).toBeGreaterThanOrEqual(376);
    expect(res.valorFinalComTaxas).toBeLessThanOrEqual(378);
    expect(it.valorUnitarioFinal).toBeCloseTo(0.377, 2);
    expect(res.margemRealSobreVendaPct).toBeCloseTo(30.03, 0);
    expect(it.f5Resumo?.contribuicaoMarginalPct).toBeCloseTo(44.4, 0);
  });

  it("2. Regressão crítica: digitação inválida (483333 cm no CORTE) NUNCA explode Guilhotina nem dobra cliques", () => {
    const res = calcularOrcamentoCompleto(
      makeCartaoDraft({
        cutMode: "manual",
        manualCutWCm: 32,
        manualCutHCm: 483333,
        manualCutParts: 4,
        montagemManualOverride: 18,
      }),
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    const guil = res.itens[0]!.acabamentos[0]!;
    expect(guil.custoAplicado).toBeLessThan(25);
    // Clamped to 32×66 (Banner) instead of 4.8 km = R$ 29.418,90!
    expect(res.valorFinalComTaxas).toBeLessThan(900);
  });

  it("3. Cartão 001043.01 (1.000 un 4×4 XEPRESSM + CLICKFM A4 R$ 0,56 + GUILHOT sem BOPP)", () => {
    const res = calcularOrcamentoCompleto(
      makeCartaoDraft({ densidadeModoId: "media", withBopp: false }),
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    const pl = res.itens[0]!.planos[0]!;
    expect(pl.cliquesTotal).toBe(122); // (56 + 5) * 2 = 122!
    expect(pl.clickPrecoUnitario).toBe(0.56);
    expect(pl.custoImpressaoInsumos).toBe(68.32); // 122 × 0,56 = R$ 68,32 (idêntico a 001043.01!)
    expect(pl.folhasInteirasEstoque).toBe(11);
  });

  it("4. Cartão 001121.01 (500 un 4×4 XEPRESHQ + GUILHOT + BOPPFOIN(2))", () => {
    const res = calcularOrcamentoCompleto(
      makeCartaoDraft({ quantidade: 500, densidadeModoId: "hq", withBopp: true, boppLados: 2 }),
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    const pl = res.itens[0]!.planos[0]!;
    // 500/18 = 28 + 5 + 2 = 35 fls * 2 = 70 cliques × 1,01 = R$ 70,70 (EXATO a 001121.01!)
    expect(pl.cliquesTotal).toBe(70);
    expect(pl.custoImpressaoInsumos).toBe(70.7);
    expect(pl.folhasInteirasEstoque).toBe(6); // ceil(35/6) = 6 fls × 2,76 = R$ 16,56 (EXATO a 001121.01!)
    expect(pl.custoSubstrato).toBe(16.56);
  });

  it("5. Cartão 001112.01 (XEPRESSL Leve + CLICKFO A4 R$ 0,25 no formato 33×32)", () => {
    const res = calcularOrcamentoCompleto(
      makeCartaoDraft({
        densidadeModoId: "leve",
        withBopp: true,
        boppLados: 2,
        cutMode: "manual",
        manualCutWCm: 33,
        manualCutHCm: 32,
        manualCutParts: 6,
      }),
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    const pl = res.itens[0]!.planos[0]!;
    expect(pl.clickFaixaLabel).toBe("A4");
    expect(pl.clickPrecoUnitario).toBe(0.25);
    expect(pl.custoImpressaoInsumos).toBe(31.5); // 126 × 0,25
  });

  it("6. Cliques GE4 nas 3 faixas reais (A4 <= 330mm, A3 331..486mm, Banner >= 487mm) e 4×1 (Cor frente + PB verso)", () => {
    const vtbHq = [0.64, 1.2, 1.63, 1.01, 1.85, 2.51];
    const a4 = avaliarClickGe4({ folhasBrutasMaquina: 63, l1cMm: 330, l2cMm: 320, ncf: 4, ncv: 4, vtb: vtbHq });
    expect(a4.faixaLabel).toBe("A4");
    expect(a4.custoTotal).toBe(127.26);

    const a3 = avaliarClickGe4({ folhasBrutasMaquina: 50, l1cMm: 330, l2cMm: 480, ncf: 4, ncv: 0, vtb: vtbHq });
    expect(a3.faixaLabel).toBe("A3");
    expect(a3.custoTotal).toBe(92.5); // 50 × 1,85

    const banner = avaliarClickGe4({ folhasBrutasMaquina: 20, l1cMm: 320, l2cMm: 660, ncf: 4, ncv: 0, vtb: vtbHq });
    expect(banner.faixaLabel).toBe("Banner");
    expect(banner.custoTotal).toBe(50.2); // 20 × 2,51

    const c4x1 = avaliarClickGe4({ folhasBrutasMaquina: 100, l1cMm: 330, l2cMm: 320, ncf: 4, ncv: 1, vtb: vtbHq });
    expect(c4x1.totalCliques).toBe(200);
    expect(c4x1.custoTotal).toBe(165); // 100*1.01 + 100*0.64 = 165,00
  });

  it("7. Panfleto 001125.01 (1.000 un 10×15 4×0 XEPRESHQ + GUILHOT)", () => {
    const d = makeCartaoDraft({ quantidade: 1000, cores: "4x0", withBopp: false, sangriaMm: 0 });
    d.itens[0]!.planos[0]!.larguraCm = 10;
    d.itens[0]!.planos[0]!.alturaCm = 15;
    const res = calcularOrcamentoCompleto(d, catalog, CONFIG_FIN_CONTCORTE);
    const pl = res.itens[0]!.planos[0]!;
    expect(pl.custoImpressaoInsumos).toBeGreaterThan(150);
    expect(pl.custoImpressaoInsumos).toBeLessThan(260);
    expect(res.itens[0]!.acabamentos[0]!.custoAplicado).toBeGreaterThan(5);
    expect(res.itens[0]!.acabamentos[0]!.custoAplicado).toBeLessThan(15);
  });

  it("8. Lona/Banner 001121.02 (Mimaki CJV 720dpi + Refilar)", () => {
    const res = calcularOrcamentoCompleto(
      {
        formaPagamento: "Pix",
        parcelasCredito: 1,
        margemOverridePct: 30,
        impostosOverridePct: 11.7,
        comissaoOverridePct: 0,
        taxaFinOverridePct: 0,
        totalManualOverride: null,
        itens: [
          {
            id: "it-lona",
            tipoOrcamentoId: "204",
            tipoOrcamentoNome: "Lona",
            tituloServico: "Lona 150×400",
            quantidade: 1,
            unidadeComercial: "Un",
            prazoDiasUteis: 3,
            sangriaMm: 0,
            travaFibra: false,
            margemTipoPct: null,
            impostosTipoPct: null,
            planos: [
              {
                id: "pl-lona",
                nome: "Lona",
                substratoCodigo: SUB_LONA.id,
                substratoNome: SUB_LONA.nome,
                substratoFormatoModo: "especifico",
                maquinaCodigo: MAQ_MIMAKI_CJV.preset_origem_codigo,
                maquinaNome: MAQ_MIMAKI_CJV.nome,
                larguraCm: 150,
                alturaCm: 400,
                paginasOuVias: 1,
                ehPaginado: false,
                cores: "4x0",
                densidade: "Media",
                densidadeModoId: "mi720",
                cutMode: "auto",
                manualCutParts: 1,
                manualCutWCm: 150,
                manualCutHCm: 400,
                rotatedManual: false,
                montagemManualOverride: null,
                horasMaquinaOverride: null,
                custoUnitarioSubstratoOverride: null,
                custoHoraRkwOverride: null,
              },
            ],
            acabamentos: [
              {
                id: "ac-ref",
                acabamentoCodigo: "GE-321-REFILAR",
                nome: "Refilar",
                categoria: "personalizado",
                unidadeCalculo: "metro_linear",
                checked: true,
                custoInsumoAuto: 0,
                custoHoraRkwAuto: 80.07,
                tempoSetupMinAuto: 0,
                velocidadeHoraAuto: 50,
                custoManualOverride: null,
                par1: 5, // 5 min manual como em 001121.02 ('321d|5')!
              },
            ],
            insumosAvulsos: [],
            instalacao: { ativo: false, equipeDescricao: "", horasCampo: 0, valorHoraEquipe: 0, deslocamentoKm: 0, valorKm: 0, custoInfraEstrutura: 0, adicionalNoturnoShopping: false },
            matriz: { ativo: false, descricao: "", reaproveitar: false, custoConfeccao: 0 },
            observacoesComerciais: "",
            instrucoesTecnicasInternas: "",
          },
        ],
      },
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    // 5 min = 0.08h × 80.07 = R$ 6,41 (idêntico a 001121.02: '+!0,08|h|6,41|321'!)
    expect(res.itens[0]!.acabamentos[0]!.horasAplicadas).toBe(0.08);
    expect(res.itens[0]!.acabamentos[0]!.custoAplicado).toBe(6.41);
  });

  it("9-18. Execução fiel dos scripts REAIS do ORC-Maq.ZDF (COLILHOS, EMBPAC, SVCTERC, INSTALAC, INST3OSM, ADRIGIDO, DEPILARA, MEIOCORT, COLBAST, WIREOG)", () => {
    // 9. COLILHOS (305) com PAR1=30cm e sem PAR1 (deve disparar MSG + SAIR!)
    const ilhosSpec = getGe4FinishSpec("GE-305-COLILHOS")!;
    expect(ilhosSpec.script).toContain("MSG(");
    const ilhosSemPar = avaliarFormulaGe4(ilhosSpec.script, {
      QT: 2, QTP: 2, L1: 1000, L2: 2000, MONT: 1, PED: 1, ACERTO: 0, PROD: 400,
      VTB: ilhosSpec.tbvals, PAR1: 0, custoHoraRkw: ilhosSpec.custoHora,
    });
    expect(ilhosSemPar.avisoOperador).toBeTruthy();
    expect(ilhosSemPar.horas).toBe(0);

    const ilhosOk = avaliarFormulaGe4(ilhosSpec.script, {
      QT: 2, QTP: 2, L1: 1000, L2: 2000, MONT: 1, PED: 1, ACERTO: 0, PROD: 400,
      VTB: ilhosSpec.tbvals, PAR1: 30, custoHoraRkw: ilhosSpec.custoHora, precoMaterialPadrao: 0.1,
    });
    expect(ilhosOk.avisoOperador).toBeNull();
    expect(ilhosOk.horas).toBeGreaterThan(0);
    expect(ilhosOk.quantidadeMaterial).toBeGreaterThanOrEqual(40);

    // 10. SVCTERC (340)
    const tercSpec = getGe4FinishSpec("GE-340-SVCTERC")!;
    const tercRes = avaliarFormulaGe4(tercSpec.script, {
      QT: 1, QTP: 1, L1: 100, L2: 100, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      PAR1: 250, custoHoraRkw: 0, unidadeCusto: "un",
    });
    expect(tercRes.custoDireto).toBe(250);

    // 11. INSTALAC (332)
    const instSpec = getGe4FinishSpec("GE-332-INSTALAC")!;
    const instRes = avaliarFormulaGe4(instSpec.script, {
      QT: 1, QTP: 1, L1: 1000, L2: 1000, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      VTB: instSpec.tbvals, PAR1: 2, PAR2: 2, PAR3: 50, custoHoraRkw: instSpec.custoHora,
    });
    expect(instRes.horas).toBeGreaterThan(0);
    expect(instRes.custoTotal).toBeGreaterThan(50);

    // 12. INST3OSM (390)
    const inst3Spec = getGe4FinishSpec("GE-390-INST3OSM")!;
    const inst3Res = avaliarFormulaGe4(inst3Spec.script, {
      QT: 1, QTP: 1, L1: 2000, L2: 3000, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      PAR1: 35, custoHoraRkw: 0, unidadeCusto: "mt2",
    });
    expect(inst3Res.custoDireto).toBe(210); // 6m² × R$ 35

    // 13. ADRIGIDO (312)
    const adSpec = getGe4FinishSpec("GE-312-ADRIGIDO")!;
    const adRes = avaliarFormulaGe4(adSpec.script, {
      QT: 5, QTP: 5, L1: 1000, L2: 1000, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      VTB: adSpec.tbvals, custoHoraRkw: adSpec.custoHora,
    });
    expect(adRes.horas).toBeGreaterThan(0);

    // 14. DEPILARA (315)
    const depSpec = getGe4FinishSpec("GE-315-DEPILARA")!;
    const depRes = avaliarFormulaGe4(depSpec.script, {
      QT: 2, QTP: 2, L1: 1000, L2: 1000, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      VTB: depSpec.tbvals, custoHoraRkw: depSpec.custoHora,
    });
    expect(depRes.horas).toBeGreaterThan(0);

    // 15. MEIOCORT (401) exige dificuldade CEM1/CEM2/CEM3
    const mcSpec = getGe4FinishSpec("GE-401-MEIOCORT")!;
    const mcSemDif = avaliarFormulaGe4(mcSpec.script, {
      QT: 100, QTP: 100, L1: 50, L2: 50, MONT: 20, PED: 5, ACERTO: 0, PROD: 1,
      VTB: mcSpec.tbvals, CEM1: 0, CEM2: 0, CEM3: 0, custoHoraRkw: mcSpec.custoHora,
    });
    expect(mcSemDif.avisoOperador).toBeTruthy();
    const mcComDif = avaliarFormulaGe4(mcSpec.script, {
      QT: 100, QTP: 100, L1: 50, L2: 50, MONT: 20, PED: 5, ACERTO: 0, PROD: 1,
      VTB: mcSpec.tbvals, CEM1: 1, CEM2: 0, CEM3: 0, custoHoraRkw: mcSpec.custoHora,
    });
    expect(mcComDif.avisoOperador).toBeNull();
    expect(mcComDif.horas).toBeGreaterThan(0);

    // 16. EMBPAC (341)
    const embSpec = getGe4FinishSpec("GE-341-EMBPAC")!;
    const embOk = avaliarFormulaGe4(embSpec.script, {
      QT: 1000, QTP: 1000, L1: 90, L2: 50, MONT: 18, PED: 63, ACERTO: 0, PROD: 1,
      VTB: embSpec.tbvals, PAR1: 100, custoHoraRkw: embSpec.custoHora,
    });
    expect(embOk.horas).toBeGreaterThan(0);

    // 17. COLBAST (326)
    const bastSpec = getGe4FinishSpec("GE-326-COLBAST")!;
    const bastOk = avaliarFormulaGe4(bastSpec.script, {
      QT: 10, QTP: 10, L1: 800, L2: 1200, MONT: 1, PED: 1, ACERTO: 0, PROD: 1,
      VTB: bastSpec.tbvals, PAR1: 2, custoHoraRkw: bastSpec.custoHora, precoMaterialPadrao: 2.5,
    });
    expect(bastOk.horas).toBeGreaterThan(0);

    // 18. WIREOG (358)
    const wireSpec = getGe4FinishSpec("GE-358-WIREOG")!;
    const wireOk = avaliarFormulaGe4(wireSpec.script, {
      QT: 50, QTP: 50, L1: 210, L2: 297, MONT: 1, PED: 50, ACERTO: 0, PROD: 1,
      VTB: wireSpec.tbvals, PAR1: 1, PAR2: 23, custoHoraRkw: wireSpec.custoHora, precoMaterialPadrao: 0.05,
    });
    expect(wireOk.horas).toBeGreaterThan(0);
  });

  it("19. Comparador de Máquinas e Formatos (FF | MO | FI | Máquina | Material | Dif.custo)", () => {
    const res = calcularOrcamentoCompleto(makeCartaoDraft(), catalog, CONFIG_FIN_CONTCORTE);
    const comp = res.itens[0]!.planos[0]!.comparadorMaquinas;
    expect(comp.length).toBeGreaterThanOrEqual(2);
    // Primeira linha deve ser o corte mais barato (FC 33×32 = 6, difCusto = 0)
    expect(comp[0]!.difCusto).toBe(0);
    expect(comp[0]!.fi).toBe(6);
    expect(comp[0]!.ff).toBe(108);
    expect(comp[0]!.mo).toBe("9TR");
    expect(comp[0]!.melhorDaMaquina).toBe(true);
    // Outras opções da mesma máquina têm difCusto > 0 (ex.: F4 33×48 A3 ou F3 32×66 Banner)
    expect(comp.some((r) => (r.difCusto ?? 0) > 0)).toBe(true);
  });

  it("20. Impostos detalhados GE4 (ISS+ICM+IPI+ISV) + Comissões (CV+CA+CE+CI+OV) + Frete", () => {
    const draft = makeCartaoDraft({ arredondarPrecoGe4: false });
    const res = calcularOrcamentoCompleto(
      { ...draft, isvPct: 11.7, cvPct: 2, freteValor: 25 },
      catalog,
      CONFIG_FIN_CONTCORTE
    );
    expect(res.impostosAplicadosPct).toBe(11.7);
    expect(res.comissaoAplicadaPct).toBe(2);
    // Com 2% de comissão + R$ 25 de frete, preço > R$ 400
    expect(res.valorFinalComTaxas).toBeGreaterThan(400);
  });

  it("21. Livro multi-plano (Capa 2 págs + Miolo 298 págs): BOPP somente no Plano 01 (Capa) lamina 200 capas, não o miolo", () => {
    const base = makeCartaoDraft();
    const basePlano = base.itens[0]!.planos[0]!;
    const boppBrilho: OrcamentoAcabamentoDraft = {
      id: "ac-bopp-capa",
      acabamentoCodigo: "GE-391-BOPPBRIN",
      nome: "Laminação BOPP Brilho",
      categoria: "laminacao",
      unidadeCalculo: "m2",
      checked: true,
      custoInsumoAuto: 0,
      custoHoraRkwAuto: 67.48,
      tempoSetupMinAuto: 0,
      velocidadeHoraAuto: 30,
      exigeOperador: false,
      tempoSetupMinOverride: null,
      velocidadeHoraOverride: null,
      custoManualOverride: null,
      planoId: "pl-capa",
      planoIds: ["pl-capa"],
      par1: 1,
      fornecedorObs: "",
    };

    const livroDraft = {
      ...base,
      itens: [
        {
          ...base.itens[0]!,
          tituloServico: "Livro 300 páginas",
          quantidade: 200,
          planos: [
            {
              ...basePlano,
              id: "pl-capa",
              nome: "Capa",
              larguraCm: 44,
              alturaCm: 29.7,
              paginasOuVias: 2,
              ehPaginado: true,
              cores: "4x4",
              cutMode: "manual" as const,
              manualCutParts: 4,
              manualCutWCm: 33,
              manualCutHCm: 48,
              montagemManualOverride: null,
              tiroRetiro: false,
              montagemTexto: null,
              quebraPctOverride: 2.5,
            },
            {
              ...basePlano,
              id: "pl-miolo",
              nome: "Miolo",
              larguraCm: 21,
              alturaCm: 29.7,
              paginasOuVias: 298,
              ehPaginado: true,
              cores: "4x4",
              cutMode: "manual" as const,
              manualCutParts: 4,
              manualCutWCm: 33,
              manualCutHCm: 48,
              montagemManualOverride: null,
              tiroRetiro: false,
              montagemTexto: null,
              quebraPctOverride: 2.5,
            },
          ],
          acabamentos: [boppBrilho],
        },
      ],
    };

    const resSoCapa = calcularOrcamentoCompleto(livroDraft, catalog, CONFIG_FIN_CONTCORTE);
    const acCapa = resSoCapa.itens[0]!.acabamentos[0]!;
    // 200 capas em folha 33x48 cm = 200 * 0.33 * 0.48 = 31,68 m² (+2,5% quebra = ~32,47 m²)
    // 10 min acerto + 32,47 / 30 h = 1,25h * R$ 67,48 + 32,47 * ~0,60 ≈ R$ 103,80 (NUNCA R$ 14.000!)
    expect(acCapa.quantidadeMaterial).toBeGreaterThan(30);
    expect(acCapa.quantidadeMaterial).toBeLessThan(36);
    expect(acCapa.custoAplicado).toBeGreaterThan(80);
    expect(acCapa.custoAplicado).toBeLessThan(140);
    // Linha F5-Cálculos da laminação deve mostrar planoNumero = 1
    const f5Bopp = resSoCapa.itens[0]!.f5Linhas?.find((l) => l.descricao.includes("BOPP"));
    expect(f5Bopp?.planoNumero).toBe(1);
  });

  it("22. Copiadoras (C60, Konica, Versant): clique por tamanho A4 (<=33cm), A3 (<=48,6cm) e Banner (>=48,7cm)", () => {
    // Testa Xerox C60 (tabela GE4 407: A4 PB 0,20 | A3 PB 0,40 | Banner PB 0,80 | A4 Cor 0,40 | A3 Cor 0,90 | Banner Cor 1,80)
    const c60Machine: MachineRecord = {
      ...MAQ_VERSANT,
      id: "maq-c60",
      preset_origem_codigo: "IMP-DIG-004",
      nome: "Xerox Color C60",
      custo_insumo_json: {
        tipo: "clique_digital",
        click_a4_pb: 0.2,
        click_a3_pb: 0.4,
        click_banner_pb: 0.8,
        click_a4_color: 0.4,
        click_a3_color: 0.9,
        click_banner_color: 1.8,
      },
      modos_impressao_json: [
        { id: "media", label: "Padrão (C60)", custo_unitario: 0.4, unidade: "clq", velocidade_nominal: 2000 },
      ],
      parametros_especificos_json: { base_clique: "ge4_a4_a3_banner" },
    };

    const catC60 = { ...catalog, machines: [c60Machine] };
    const makeC60Cut = (cutW: number, cutH: number, parts: number, cores: string) => {
      const base = makeCartaoDraft();
      const p0 = base.itens[0]!.planos[0]!;
      return {
        ...base,
        itens: [
          {
            ...base.itens[0]!,
            quantidade: 100,
            planos: [
              {
                ...p0,
                maquinaCodigo: "IMP-DIG-004",
                densidadeModoId: "media",
                larguraCm: 10,
                alturaCm: 10,
                cores,
                cutMode: "manual" as const,
                manualCutWCm: cutW,
                manualCutHCm: cutH,
                manualCutParts: parts,
                montagemManualOverride: 1,
                tiroRetiro: false,
                montagemTexto: null,
              },
            ],
            acabamentos: [],
          },
        ],
      };
    };

    // A4 (33x32 -> ldMaior=330mm <= 330): Cor 4x4 => R$ 0,40/clq
    const resA4Cor = calcularOrcamentoCompleto(makeC60Cut(33, 32, 6, "4x4"), catC60, CONFIG_FIN_CONTCORTE);
    expect(resA4Cor.itens[0]!.planos[0]!.clickFaixaLabel).toBe("A4");
    expect(resA4Cor.itens[0]!.planos[0]!.clickPrecoUnitario).toBe(0.4);

    // A3 (33x48 -> ldMaior=480mm > 330 e < 487): Cor 4x4 => R$ 0,90/clq
    const resA3Cor = calcularOrcamentoCompleto(makeC60Cut(33, 48, 4, "4x4"), catC60, CONFIG_FIN_CONTCORTE);
    expect(resA3Cor.itens[0]!.planos[0]!.clickFaixaLabel).toBe("A3");
    expect(resA3Cor.itens[0]!.planos[0]!.clickPrecoUnitario).toBe(0.9);

    // Banner (32x66 -> ldMaior=660mm >= 487): Cor 4x4 => R$ 1,80/clq
    const resBanCor = calcularOrcamentoCompleto(makeC60Cut(32, 66, 3, "4x4"), catC60, CONFIG_FIN_CONTCORTE);
    expect(resBanCor.itens[0]!.planos[0]!.clickFaixaLabel).toBe("Banner");
    expect(resBanCor.itens[0]!.planos[0]!.clickPrecoUnitario).toBe(1.8);

    // A3 Misto 4x1 (frente Cor 0,90 + verso PB 0,40 => média 0,65/clq)
    const resA3Misto = calcularOrcamentoCompleto(makeC60Cut(33, 48, 4, "4x1"), catC60, CONFIG_FIN_CONTCORTE);
    expect(resA3Misto.itens[0]!.planos[0]!.clickFaixaLabel).toBe("A3");
    expect(resA3Misto.itens[0]!.planos[0]!.clickPrecoUnitario).toBe(0.65);

    // A3 P&B 1x1 => R$ 0,40/clq
    const resA3Pb = calcularOrcamentoCompleto(makeC60Cut(33, 48, 4, "1x1"), catC60, CONFIG_FIN_CONTCORTE);
    expect(resA3Pb.itens[0]!.planos[0]!.clickFaixaLabel).toBe("A3");
    expect(resA3Pb.itens[0]!.planos[0]!.clickPrecoUnitario).toBe(0.4);
  });

  it("23. Wire-o (todos os tamanhos): calcula anéis × R$ 0,05/anel + mão de obra e exibe linha MP no F5-Cálculos", () => {
    const wire38Finish: FinishRecord = {
      id: "fin-wire38",
      preset_origem_codigo: "GE-119-AWIRE38",
      maquina_id: null,
      nome: "Aplicar Wire-o 3/8",
      categoria: "acabamento",
      unidade_calculo: "unidade",
      custo_insumo_unitario: 0.05,
      custo_hora_rkw: 35.45,
      tempo_setup_min: 10,
      velocidade_hora: 200,
      exige_operador: false,
      quebra_variavel_pct: 0,
      parametros_json: {
        ge4_num: "119",
        ge4_sigla: "AWIRE38",
        ge4_tbvals: [10, 200, 350.19, 45000, 5, 15, 0.88],
        ge4_parsdesc: ["Lado Wire-o (cm)", "Qt. Anéis por Un.", "Custo por Anel (R$)"],
        ge4_parspd: ["", "", "0.05"],
        ge4_matscod: ["0105"],
        ge4_mats_info: { "0105": { cod: "WIREO", nome: "Wire-o (Anel)", un: "un", preco: 0.05 } },
        ge4_calcauto: [true],
        ge4_script:
          "ACERTO=VTB[1]/60\nPROD=VTB[2]\n\nESP=VTB[7]\nSE ESP<=0 ENTAO ESP=0.88\nSE PAR1>0 ENTAO LADO=PAR1 SENAO LADO=L2/10\nSE PAR2>0 ENTAO QTANEIS=PAR2 SENAO QTANEIS=UPROUND(LADO/ESP)\n\nSE PAR3>0 ENTAO PRANEL=PAR3 SENAO PRANEL=PRMAT1\nSE PRANEL<=0 ENTAO PRANEL=0.05\nACRES=1\nSE CEM2=T ENTAO ACRES=1+(VTB[5]/100)\nSE CEM3=T ENTAO ACRES=1+(VTB[6]/100)\n\nPRMAT1=PRANEL*ACRES\nMAT1=QT*QTANEIS\n\nRESULT=ACERTO+(QT/PROD)",
      },
      ativo: true,
    };

    const base = makeCartaoDraft();
    const p0 = base.itens[0]!.planos[0]!;
    const draftWire = {
      ...base,
      itens: [
        {
          ...base.itens[0]!,
          quantidade: 10,
          planos: [
            {
              ...p0,
              larguraCm: 21,
              alturaCm: 29.7,
              paginasOuVias: 1,
              ehPaginado: false,
            },
          ],
          acabamentos: [
            {
              id: "ac-wire-38",
              acabamentoCodigo: "GE-119-AWIRE38",
              nome: "Aplicar Wire-o 3/8",
              categoria: "acabamento",
              unidadeCalculo: "unidade",
              checked: true,
              custoInsumoAuto: 0.05,
              custoHoraRkwAuto: 35.45,
              tempoSetupMinAuto: 10,
              velocidadeHoraAuto: 200,
              exigeOperador: false,
              tempoSetupMinOverride: null,
              velocidadeHoraOverride: null,
              custoManualOverride: null,
              fornecedorObs: "",
            },
          ],
        },
      ],
    };

    const res = calcularOrcamentoCompleto(
      draftWire,
      { ...catalog, finishes: [...catalog.finishes, wire38Finish] },
      CONFIG_FIN_CONTCORTE
    );

    const ac = res.itens[0]!.acabamentos[0]!;
    // 10 cadernos A4 (altura 29,7cm / 0,88 passo 3:1 = ceil 34 anéis/un => 340 anéis × R$ 0,05 = R$ 17,00)
    // Mão de obra: 10/60 + 10/200 = 0,2167h -> 0,22h × R$ 35,45 = R$ 7,80
    expect(ac.quantidadeMaterial).toBe(340);
    expect(ac.precoMaterialUnitario).toBe(0.05);
    expect(ac.custoMaterial).toBe(17);
    expect(ac.custoMaquina).toBe(7.8);
    expect(ac.custoAplicado).toBe(24.8);
    const f5MpWire = res.itens[0]!.f5Linhas?.find((l) => l.tipo === "MP" && l.descricao.includes("Wire-o"));
    expect(f5MpWire).toBeDefined();
    expect(f5MpWire?.quantidade).toBe(340);
    expect(f5MpWire?.precoUnitario).toBe(0.05);
    expect(f5MpWire?.custoTotal).toBe(17);
  });

  it("24. Multi-itens: preço e override independentes por item, soma exata no total e filtro incluirNaProposta", () => {
    const base = makeCartaoDraft();
    const item1 = {
      ...base.itens[0]!,
      id: "item-01",
      tituloServico: "Etiqueta Adesiva",
      quantidade: 100,
      valorManualOverride: 120,
      incluirNaProposta: true,
    };
    const item2 = {
      ...base.itens[0]!,
      id: "item-02",
      tituloServico: "Adesivo com Manta Magnética",
      quantidade: 2,
      valorManualOverride: 170,
      incluirNaProposta: true,
    };

    // Ambos marcados na proposta: soma exata 120 + 170 = 290 (sem esmagar item 1!)
    const resAmbos = calcularOrcamentoCompleto(
      { ...base, totalManualOverride: null, itens: [item1, item2] },
      catalog,
      CONFIG_FIN_CONTCORTE,
    );
    expect(resAmbos.itens[0]!.valorVendaItemComTaxas).toBe(120);
    expect(resAmbos.itens[0]!.valorUnitarioFinal).toBe(1.2);
    expect(resAmbos.itens[1]!.valorVendaItemComTaxas).toBe(170);
    expect(resAmbos.itens[1]!.valorUnitarioFinal).toBe(85);
    expect(resAmbos.valorFinalComTaxas).toBe(290);

    // Somente Item 2 incluído na proposta: total = 170, mas Item 1 continua calculado em calc.itens[0]
    const resSoItem2 = calcularOrcamentoCompleto(
      {
        ...base,
        totalManualOverride: null,
        itens: [{ ...item1, incluirNaProposta: false }, item2],
      },
      catalog,
      CONFIG_FIN_CONTCORTE,
    );
    expect(resSoItem2.itens[0]!.valorVendaItemComTaxas).toBe(120);
    expect(resSoItem2.itens[0]!.incluirNaProposta).toBe(false);
    expect(resSoItem2.itens[1]!.valorVendaItemComTaxas).toBe(170);
    expect(resSoItem2.itens[1]!.incluirNaProposta).toBe(true);
    expect(resSoItem2.valorFinalComTaxas).toBe(170);
  });

  it("25. Terceirização (medida + custo) e sanitização: nunca expõe 'terceirização' ao cliente", () => {
    const base = makeCartaoDraft({ arredondarPrecoGe4: false });
    const itemTerc = {
      ...base.itens[0]!,
      id: "item-terc",
      tipoOrcamentoNome: "Terceirização",
      tituloServico: "Caneta Personalizada Laser",
      quantidade: 50,
      ehTerceirizado: true,
      custoTerceirizado: 200,
      prazoDiasUteis: 7,
      condicaoPagamentoTextoItem: "PIX — 50% entrada + 50% na entrega",
      planos: [{ ...base.itens[0]!.planos[0]!, larguraCm: 14, alturaCm: 1.5 }],
      acabamentos: [],
    };
    const res = calcularOrcamentoCompleto(
      { ...base, totalManualOverride: null, itens: [itemTerc] },
      catalog,
      CONFIG_FIN_CONTCORTE,
    );
    expect(res.itens[0]!.ehTerceirizado).toBe(true);
    expect(res.itens[0]!.custoTotalItem).toBe(200);
    expect(res.valorFinalComTaxas).toBeGreaterThan(200);
    expect(sanitizeTextoSemTerceirizacao("Terceirização — Banner")).toBe("Banner");
    expect(sanitizeTextoSemTerceirizacao("Terceirização")).toBe("Serviço Gráfico");
  });

  it("26. Metalon como Acabamento + compensação ACM 3mm + elegibilidade CV (exceto adesivos)", () => {
    expect(avaliarElegibilidadeCv({ tipoNome: "Adesivo Vinil" }).mostrarCvPainel).toBe(false);
    expect(avaliarElegibilidadeCv({ tipoNome: "Cartão de Visita" }).mostrarCvPainel).toBe(false);
    const lonaCv = avaliarElegibilidadeCv({ tipoNome: "Lona com Ilhós" });
    expect(lonaCv.mostrarCvPainel).toBe(true);
    expect(lonaCv.permiteEstruturaMetalica).toBe(true);
    expect(lonaCv.permiteBandejaAcm).toBe(false);
    const fachadaCv = avaliarElegibilidadeCv({ tipoNome: "Fachada ACM" });
    expect(fachadaCv.mostrarCvPainel).toBe(true);
    expect(fachadaCv.permiteEstruturaMetalica).toBe(true);
    expect(fachadaCv.permiteBandejaAcm).toBe(true);

    expect(calcularCompensacaoAcmCmPorLado({ espessuraAcmMm: 3, folgaEncaixeMm: 2 })).toBe(0.5);

    const metalonFinish: FinishRecord = {
      id: "fin-metalon",
      preset_origem_codigo: "GE-335-METALON",
      maquina_id: null,
      nome: "Estrutura em Metalon (Serralheria)",
      categoria: "comunicacao_visual",
      unidade_calculo: "unidade",
      custo_insumo_unitario: 40,
      custo_hora_rkw: 0,
      tempo_setup_min: 0,
      velocidade_hora: 100,
      exige_operador: false,
      quebra_variavel_pct: 0,
      parametros_json: {},
      ativo: true,
    };
    const metalonSub: SubstrateRecord = {
      ...SUB_CB300,
      id: "sub-met-2020",
      preset_origem_codigo: "MET-2020",
      nome: "Metalon 20x20 Chapa 18 (Barra 6m)",
      categoria: "fachadas_metalon",
      formato_tipo: "barra",
      largura_mm: 20,
      altura_mm: 6000,
      espessura_mm: 1.2,
      custo_unitario: 45,
      unidade_compra: "barra",
      unidade_consumo: "barra",
    };

    const base = makeCartaoDraft();
    const resMet = calcularOrcamentoCompleto(
      {
        ...base,
        itens: [
          {
            ...base.itens[0]!,
            quantidade: 1,
            planos: [
              {
                ...base.itens[0]!.planos[0]!,
                larguraCm: 300,
                alturaCm: 100,
                chapaConfig: {
                  tipoServico: "bandeja_acm",
                  fatiamentoModo: "automatico",
                  colunasManuais: 1,
                  linhasManuais: 1,
                  dobraUniforme: true,
                  dobraSuperiorCm: 3.5,
                  dobraInferiorCm: 3.5,
                  dobraEsquerdaCm: 3.5,
                  dobraDireitaCm: 3.5,
                  retornoDobraCm: 0,
                  juntaDilatacaoCm: 1,
                  profundidadeTotemCm: 25,
                  facesTotem: 2,
                  diametroFresaMm: 6,
                  distanciaEntrePecasMm: 10,
                  margemBordaChapaMm: 15,
                  espessuraAcmMm: 3,
                  folgaEncaixeMm: 2,
                },
              },
            ],
            acabamentos: [
              {
                id: "ac-met",
                acabamentoCodigo: "GE-335-METALON",
                nome: "Estrutura em Metalon (Serralheria)",
                categoria: "comunicacao_visual",
                unidadeCalculo: "unidade",
                checked: true,
                custoInsumoAuto: 40,
                custoHoraRkwAuto: 0,
                tempoSetupMinAuto: 0,
                velocidadeHoraAuto: 100,
                exigeOperador: false,
                tempoSetupMinOverride: null,
                velocidadeHoraOverride: null,
                custoManualOverride: null,
                metalonSubstratoCodigo: "MET-2020",
                metalonEspacamentoModo: "100",
                fornecedorObs: "",
              },
            ],
          },
        ],
      },
      {
        ...catalog,
        substrates: [...catalog.substrates, metalonSub],
        finishes: [...catalog.finishes, metalonFinish],
      },
      CONFIG_FIN_CONTCORTE,
    );
    const acMet = resMet.itens[0]!.acabamentos[0]!;
    expect(acMet.quantidadeMaterial).toBeGreaterThanOrEqual(2);
    expect(acMet.precoMaterialUnitario).toBe(45);
    expect(acMet.custoMaterial).toBe((acMet.quantidadeMaterial ?? 0) * 45);
    expect(acMet.detalhe).toContain("Compensação ACM: -0,50 cm/lado");
  });

  it("27. Espessura automática via Bulk (Gramatura × Bulk ÷ 1000) e lombada editorial", () => {
    const couche90 = calcularEspessuraFolhaMm({ gramaturaG: 90, nome: "Papel Couché Brilho 90g" });
    expect(couche90.bulkUsado).toBe(0.85);
    expect(couche90.espessuraMm).toBe(0.0765);

    const offset90 = calcularEspessuraFolhaMm({ gramaturaG: 90, nome: "Papel Offset Alta Alvura 90g" });
    expect(offset90.bulkUsado).toBe(1.25);
    expect(offset90.espessuraMm).toBe(0.1125);

    const polen90 = calcularEspessuraFolhaMm({ gramaturaG: 90, nome: "Papel Pólen Soft 90g" });
    expect(polen90.bulkUsado).toBe(1.45);
    expect(polen90.espessuraMm).toBe(0.1305);

    const lomb = calcularLombadaEditorial([
      { nome: "Capa", paginasOuVias: 2, ehPaginado: false, espessuraFolhaMm: 0.255 },
      { nome: "Miolo", paginasOuVias: 200, ehPaginado: true, espessuraFolhaMm: offset90.espessuraMm },
    ]);
    expect(lomb.lombadaMm).toBe(11.76);
    expect(lomb.wireoBitolaSugerida).toContain('9/16"');
  });
});
