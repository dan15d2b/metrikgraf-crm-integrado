import { describe, expect, it } from "vitest";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import {
  avaliarFormulaGe4,
  calcularGuilhotinaAutomaticaGe4,
  GE4_FORMULAS_CATALOGO,
} from "@/lib/metrikgraf/engine/ge4Formulas";
import { calcularComparadorMaquinasPlano, calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import { DEFAULT_CONFIG_FINANCEIRA_COMPLETA } from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoItemDraft } from "@/lib/metrikgraf/validators/orcamentos";

const COUCHE_115 = {
  id: "sub-couche-115",
  nome: "Papel Couché Brilho (Suzano / Nevia)",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 115,
  espessura_mm: 0.1,
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 0.75,
  regras_calculo_json: {},
  ativo: true,
} as unknown as SubstrateRecord;

const VERSANT_180 = {
  id: "maq-versant",
  preset_origem_codigo: "IMP-DIG-001",
  rkw_centro_custo_id: "cc-303",
  nome: "Xerox Versant 180 Press",
  fabricante: "Xerox",
  modelo: "Versant 180 Press",
  categoria: "digital_folha",
  tipo_alimentacao: "folha_plana",
  formato_max_w_mm: 330,
  formato_max_h_mm: 660,
  formato_min_w_mm: 98,
  formato_min_h_mm: 146,
  pinca_mm: 5,
  tempo_acerto_min: 1.2,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 0,
  velocidade_nominal: 2000,
  unidade_velocidade: "folhas_h",
  valor_equipamento: 130000,
  vida_util_meses: 60,
  horas_mes_referencia: 176,
  depreciacao_hora: 12.31,
  custo_hora_rkw_efetivo: 74.14,
  custo_insumo_json: {
    tipo: "clique_digital",
    pb: 0.3,
    cor_traco: 0.4,
    cor_media: 0.6,
    cor_pesada: 1.85,
    cor_chapado: 1.85,
    click_a4_pb: 0.15,
    click_a4_color: 0.3,
    click_a3_pb: 0.3,
    click_a3_color: 0.6,
  },
  parametros_especificos_json: { base_clique: "duplo_banner" },
  ativo: true,
} as unknown as MachineRecord;

const RICOH_PB: MachineRecord = {
  ...VERSANT_180,
  id: "maq-ricoh",
  preset_origem_codigo: "IMP-DIG-002",
  nome: "Ricoh Aficio MP 6000",
  custo_insumo_json: { somente_pb: true, click_a4_pb: 0.04, click_a3_pb: 0.08 },
  parametros_especificos_json: { modo_cor: "pb" },
};

const COLADEIRA: MachineRecord = {
  ...VERSANT_180,
  id: "maq-coladeira",
  preset_origem_codigo: "ACAB-DIG-002",
  nome: "Coladeira",
  categoria: "acabamento_equip",
  custo_insumo_json: {},
  parametros_especificos_json: {},
};

const ITEM_001125 = {
  id: "it-1125",
  tipoOrcamentoId: null,
  tipoOrcamentoNome: "Panfletos 10x15 4x0 Cores",
  tituloServico: "Panfletos 10x15 4x0 Cores",
  quantidade: 1000,
  unidadeComercial: "un",
  sangriaMm: 2,
  travaFibra: false,
  prazoDiasUteis: 2,
  margemTipoPct: 30,
  impostosTipoPct: 11.7,
  planos: [
    {
      id: "pl-1",
      nome: "Panfleto 10x15",
      substratoPerfilKey: null,
      substratoEspecificacao: null,
      substratoFormatoModo: "auto_melhor",
      substratoCodigo: COUCHE_115.id,
      substratoNome: COUCHE_115.nome,
      maquinaCodigo: "IMP-DIG-001",
      maquinaNome: VERSANT_180.nome,
      larguraCm: 10,
      alturaCm: 15,
      paginasOuVias: 1,
      ehPaginado: false,
      cores: "4x0",
      densidade: "Pesada",
      cutMode: "auto",
      manualCutParts: 4,
      manualCutWCm: 33,
      manualCutHCm: 48,
      rotatedManual: false,
      montagemManualOverride: null,
      horasMaquinaOverride: null,
      custoUnitarioSubstratoOverride: null,
      custoHoraRkwOverride: null,
      perfilVelocidadeId: null,
      perfilVelocidadeLabel: null,
      velocidadeNominalOverride: null,
      tempoAcertoMinOverride: null,
    },
  ],
  acabamentos: [
    {
      id: "ac-guilhot",
      acabamentoCodigo: "GUILHOT",
      nome: "Guilhotina (Corte + Refile)",
      categoria: "corte",
      unidadeCalculo: "hora",
      checked: true,
      custoInsumoAuto: 0,
      custoHoraRkwAuto: 8.49,
      tempoSetupMinAuto: 10,
      velocidadeHoraAuto: 180,
      exigeOperador: true,
      custoManualOverride: 8.49,
      tempoSetupMinOverride: null,
      velocidadeHoraOverride: null,
      fornecedorObs: "",
    },
  ],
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
  observacoesTecnicas: "",
  instrucoesTecnicasInternas: "",
} as unknown as OrcamentoItemDraft;

function findFormula(sigla: string) {
  const f = GE4_FORMULAS_CATALOGO.find((x) => x.sigla === sigla);
  if (!f) throw new Error(`Fórmula ${sigla} não encontrada`);
  return f;
}

describe("Calibração GE4 — Orçamento 001125.01 e Motor de Fórmulas Programáveis", () => {
  it("001125.01 (1.000 Panfletos 10x15 4x0): escolhe corte econômico na Versant (F6 A4 ou F4 A3), cobra cliques e mantém preço competitivo", () => {
    const res = calcularOrcamentoCompleto(
      {
        itens: [ITEM_001125],
        formaPagamento: "Pix",
        parcelasCredito: 1,
        margemOverridePct: null,
        impostosOverridePct: null,
        totalManualOverride: null,
      },
      {
        substrates: [COUCHE_115],
        machines: [VERSANT_180, RICOH_PB, COLADEIRA],
        finishes: [],
      },
      {
        ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
        impostos_padrao_pct: 11.7,
        margem_lucro_padrao_pct: 30,
        taxa_pix_pct: 3,
        custo_hora_homem_padrao: 0,
      }
    );

    const plano = res.itens[0]!.planos[0]!;
    // Motor otimiza automaticamente entre F6 (6 pçs/fl A4 clique mais barato) e F4 (9 pçs/fl A3)
    expect([6, 9]).toContain(plano.pecasPorFolha);
    expect(plano.folhasInteirasEstoque).toBeGreaterThanOrEqual(29);
    expect(plano.folhasInteirasEstoque).toBeLessThanOrEqual(31);
    expect(plano.custoImpressaoInsumos).toBeGreaterThan(40);
    const venda = res.itens[0]!.valorVendaItemComTaxas;
    expect(venda).toBeGreaterThan(400);
    expect(venda).toBeLessThan(750);
  });

  it("filtra fora Coladeira (acabamento) e Ricoh MP 6000 (somente P&B) no comparador colorido 4x0", () => {
    const rows = calcularComparadorMaquinasPlano({
      item: ITEM_001125,
      plano: ITEM_001125.planos[0]!,
      substrate: COUCHE_115,
      machines: [VERSANT_180, RICOH_PB, COLADEIRA],
      selectedMachineCode: "IMP-DIG-001",
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(Array.from(new Set(rows.map((r) => r.maquinaCodigo)))).toEqual(["IMP-DIG-001"]);
  });

  it("Guilhotina Automática (001125.01: 29 fls mãe, 117 fls máq, 3x3): calcula ~0,29h e ~R$ 8,10", () => {
    const g = calcularGuilhotinaAutomaticaGe4({
      incluirCorteEntrada: true,
      incluirRefileFinal: true,
      folhasMae: 29,
      folhasMaquina: 117,
      formatoCorteN: 4,
      colunas: 3,
      linhas: 3,
      custoHoraGuilhotinaRkw: 28.31,
    });
    expect(g.golpes).toBe(18);
    expect(g.horas).toBeCloseTo(0.29, 2);
    expect(g.custo).toBeGreaterThan(7.5);
    expect(g.custo).toBeLessThan(9.5);
  });

  it("Banner 80x120cm (2 un): calcula COLBAST + COLCORD + COLPONT via motor de fórmulas GE4", () => {
    const baseCtx = { QT: 2, QTP: 2, L1: 800, L2: 1200, MONT: 1, PED: 2, custoHoraRkw: 52.41 };
    const bast = findFormula("COLBAST");
    const rBast = avaliarFormulaGe4(bast.formula, {
      ...baseCtx, ACERTO: bast.acertoMinPadrao / 60, PROD: bast.produtividadePadrao,
      precoMaterialPadrao: bast.precoMaterialPadrao, PAR1: 2,
    });
    expect(rBast.erro).toBeNull();
    expect(rBast.quantidadeMaterial).toBeCloseTo(3.2, 2); // 2 un * 2 bastoes * 0.8m
    expect(rBast.custoTotal).toBeGreaterThan(10);

    const cord = findFormula("COLCORD");
    const rCord = avaliarFormulaGe4(cord.formula, {
      ...baseCtx, ACERTO: cord.acertoMinPadrao / 60, PROD: cord.produtividadePadrao,
      precoMaterialPadrao: cord.precoMaterialPadrao, PAR1: 100,
    });
    expect(rCord.quantidadeMaterial).toBeCloseTo(2.0, 2);

    const pont = findFormula("COLPONT");
    const rPont = avaliarFormulaGe4(pont.formula, {
      ...baseCtx, ACERTO: pont.acertoMinPadrao / 60, PROD: pont.produtividadePadrao,
      precoMaterialPadrao: pont.precoMaterialPadrao, PAR1: 2,
    });
    expect(rPont.quantidadeMaterial).toBe(4);
  });

  it("Lona 200x100cm com Ilhós a cada 30cm (COLILHOS) + REFILAR", () => {
    const ilh = findFormula("COLILHOS");
    const rIlh = avaliarFormulaGe4(ilh.formula, {
      QT: 1, QTP: 1, L1: 2000, L2: 1000, MONT: 1, PED: 1,
      ACERTO: ilh.acertoMinPadrao / 60, PROD: ilh.produtividadePadrao,
      precoMaterialPadrao: 1.1, PAR1: 30, custoHoraRkw: 52.41,
    });
    expect(rIlh.quantidadeMaterial).toBe(20); // perimetro 6m / 0.30m = 20 ilhoses
    expect(rIlh.custoMaterial).toBeCloseTo(22.0, 2);
  });

  it("Placa Rígida Adesivada (ADRIGIDO + RECROUTE) e Apostila (WIREOG + BOPPFOIN)", () => {
    const router = findFormula("RECROUTE");
    const rRouter = avaliarFormulaGe4(router.formula, {
      QT: 2, QTP: 2, L1: 1000, L2: 1000, MONT: 1, PED: 2,
      ACERTO: router.acertoMinPadrao / 60, PROD: 4, PAR1: 2, custoHoraRkw: 52.41,
    });
    expect(rRouter.horas).toBeCloseTo(1.0, 2); // 0.5h acerto + 2m² / 4m²/h = 1.0h

    const wire = findFormula("WIREOG");
    const rWire = avaliarFormulaGe4(wire.formula, {
      QT: 50, QTP: 50, L1: 210, L2: 297, MONT: 1, PED: 50,
      ACERTO: wire.acertoMinPadrao / 60, PROD: wire.produtividadePadrao,
      precoMaterialPadrao: 0.12, PAR1: 20, custoHoraRkw: 52.41,
    });
    expect(rWire.quantidadeMaterial).toBe(1000); // 50 un * 20 aneis
    expect(rWire.custoMaterial).toBeCloseTo(120, 2);
  });

  it("Terceirização (SVCTERC) e Instalação Terceirizada m² (INST3OSM)", () => {
    const terc = findFormula("SVCTERC");
    const rTerc = avaliarFormulaGe4(terc.formula, {
      QT: 30, QTP: 30, L1: 300, L2: 300, MONT: 1, PED: 1,
      ACERTO: 0, PROD: 1, PAR1: 850, custoHoraRkw: 0,
    });
    expect(rTerc.custoTotal).toBe(850);

    const inst = findFormula("INST3OSM");
    const rInst = avaliarFormulaGe4(inst.formula, {
      QT: 1, QTP: 1, L1: 3000, L2: 2000, MONT: 1, PED: 1,
      ACERTO: 0, PROD: 1, PAR1: 40, custoHoraRkw: 0,
    });
    expect(rInst.custoTotal).toBe(240); // 6m² * R$ 40
  });
});
