import { describe, expect, it } from "vitest";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { calcularComparadorMaquinasPlano, calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import { DEFAULT_CONFIG_FINANCEIRA_COMPLETA } from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoItemDraft } from "@/lib/metrikgraf/validators/orcamentos";

const COUCHE_115: SubstrateRecord = {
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
};

const VERSANT_180: MachineRecord = {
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
};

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

const ITEM_001125: OrcamentoItemDraft = {
  id: "it-1125",
  produtoTemplateCodigo: "GE-252",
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
      custoManualOverride: 8.49,
      tempoMinAuto: 19,
      tempoMinOverride: null,
      velocidadeNominalOverride: null,
    },
  ],
  insumosAvulsos: [],
  instalacao: {
    habilitada: false,
    horasCampo: 0,
    deslocamentoKm: 0,
    custoHoraCampo: 0,
    custoPorKm: 0,
    adicionalNoturnoShopping: false,
    observacao: "",
  },
  matriz: { habilitada: false, descricao: "", custoUnico: 0 },
  observacoesTecnicas: "",
};

describe("Calibração GE4 — Orçamento 001125.01 (Greger 1.000 Panfletos 10x15 4x0)", () => {
  it("escolhe formato de corte ótimo (>= 8 pçs/fl), cobra cliques reais HQ e bate a faixa de R$ 430 do GE4", () => {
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
        templates: [],
      },
      {
        ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
        impostos_padrao_pct: 11.7,
        margem_lucro_padrao_pct: 30,
        taxa_pix_pct: 3, // CM 1% + TJ 2% equivalente no GE4
        custo_hora_homem_padrao: 0,
      }
    );

    const plano = res.itens[0]!.planos[0]!;
    // Nunca escolhe Formato 16 (2 pçs/fl) — escolhe corte ótimo SRA3/33x48 com >= 8 pçs/fl!
    expect(plano.pecasPorFolha).toBeGreaterThanOrEqual(8);
    // Cliques reais cobrados (nunca R$ 0,00!)
    expect(plano.custoImpressaoInsumos).toBeGreaterThan(150);
    // Preço de venda na faixa real do GE4 (~R$ 410 a R$ 470 vs R$ 430,00 no GE4)
    const venda = res.itens[0]!.valorVendaItemComTaxas;
    expect(venda).toBeGreaterThan(390);
    expect(venda).toBeLessThan(490);
  });

  it("filtra fora Coladeira (acabamento) e Ricoh MP 6000 (somente P&B) no comparador de panfleto 4x0 colorido", () => {
    const rows = calcularComparadorMaquinasPlano({
      item: ITEM_001125,
      plano: ITEM_001125.planos[0]!,
      substrate: COUCHE_115,
      machines: [VERSANT_180, RICOH_PB, COLADEIRA],
      selectedMachineCode: "IMP-DIG-001",
    });

    expect(rows.map((r) => r.maquinaCodigo)).toEqual(["IMP-DIG-001"]);
  });
});
