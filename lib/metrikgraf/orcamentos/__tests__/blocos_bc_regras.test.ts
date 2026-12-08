import { describe, expect, it } from "vitest";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { calcularOrcamentoCompleto, evaluatePlanoTechnicalRules } from "@/lib/metrikgraf/orcamentos/calculator";
import { DEFAULT_CONFIG_FINANCEIRA_COMPLETA } from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoPayload, OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";

const BASE_MACHINE: MachineRecord = {
  id: "maq-versant",
  preset_origem_codigo: "MAQ-VERSANT",
  rkw_centro_custo_id: null,
  nome: "Xerox Versant 180",
  fabricante: "Xerox",
  modelo: "Versant 180",
  categoria: "digital_folha",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha"],
  perfis_velocidade_json: [],
  operador_tempo_integral: false,
  formato_max_w_mm: 330,
  formato_max_h_mm: 488,
  formato_min_w_mm: 140,
  formato_min_h_mm: 182,
  pinca_mm: 5,
  contrapinca_mm: 5,
  margem_lateral_mm: 5,
  kerf_mm: 0,
  cores_suportadas_json: ["4x0", "4x4"],
  modos_impressao_json: [
    { id: "hq", label: "HQ", custo_unitario: 1.85, unidade: "clq", velocidade_nominal: 2340 },
  ],
  tempo_acerto_min: 1.2,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 0,
  velocidade_nominal: 2340,
  unidade_velocidade: "fls/h",
  fator_eficiencia: 1,
  consumo_kwh: 3,
  valor_equipamento: 150000,
  valor_residual: 15000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 14,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 60,
  custo_insumo_json: { tipo: "clique_digital", cor_media: 1.85 },
  parametros_especificos_json: {},
  ativo: true,
};

const BASE_SUBSTRATE: SubstrateRecord = {
  id: "sub-couche",
  preset_origem_codigo: "SUB-COUCHE-150",
  nome: "Papel Couché 150g",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 150,
  espessura_mm: 0.14,
  peso_kg: 0,
  sentido_fibra: "longa",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 1.0,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: {},
  ativo: true,
};

const BASE_PLANO: OrcamentoPlanoDraft = {
  id: "pl-1",
  nome: "Miolo",
  aplicacao: "Miolo",
  larguraCm: 10,
  alturaCm: 15,
  paginasOuVias: 1,
  ehPaginado: false,
  cores: "4x0",
  densidade: "Media",
  densidadeModoId: "hq",
  substratoCodigo: "SUB-COUCHE-150",
  substratoNome: "Papel Couché 150g",
  substratoFormatoModo: "especifico",
  maquinaCodigo: "MAQ-VERSANT",
  maquinaNome: "Xerox Versant 180",
  cutMode: "auto",
  manualCutWCm: 33,
  manualCutHCm: 48,
  manualCutParts: 4,
  montagemManualOverride: null,
  custoUnitarioSubstratoOverride: null,
  custoHoraRkwOverride: null,
  horasMaquinaOverride: null,
};

function makePayload(plano: OrcamentoPlanoDraft, qty = 100): OrcamentoPayload {
  return {
    cliente: {
      tipoPessoa: "PJ",
      nomeRazao: "Cliente Teste",
    },
    vendedorNome: "Daniel",
    validadeDias: 15,
    status: "rascunho",
    formaPagamento: "Pix",
    parcelasCredito: 1,
    condicaoPagamento: "a_vista",
    condicaoPagamentoTexto: "À vista / PIX",
    entradaPct: 0,
    totalManualOverride: null,
    itens: [
      {
        id: "it-1",
        tituloServico: "Serviço Teste",
        quantidade: qty,
        unidadeComercial: "Un",
        prazoDiasUteis: 3,
        sangriaMm: 3,
        travaFibra: false,
        planos: [plano],
        acabamentos: [],
        insumosAvulsos: [],
        instalacao: {
          ativo: false,
          horasCampo: 0,
          valorHoraEquipe: 0,
          deslocamentoKm: 0,
          valorKm: 0,
          custoInfraEstrutura: 0,
          terceirizada: false,
          custoTerceirizada: 0,
        },
        matriz: {
          ativo: false,
          reaproveitar: false,
          custoConfeccao: 0,
          descricao: "",
        },
      },
    ],
  };
}

describe("Etapa 2 — Blocos B (ORC-Mat) e C (ORC-Maq) no Motor de Cálculo", () => {
  it("dispara alertas técnicos para gramatura acima de grmax, espessura acima de altmax e preço vencido", () => {
    const subPesado: SubstrateRecord = {
      ...BASE_SUBSTRATE,
      gramatura_g: 350,
      espessura_mm: 4,
      regras_calculo_json: {
        dtvalpr: "2024-01-10",
        checgr: true,
        clomb_mm_folha: 0.15,
      },
    };
    const maqLimites: MachineRecord = {
      ...BASE_MACHINE,
      parametros_especificos_json: {
        grmin: 75,
        grmax: 300,
        altmax: 2,
        checmed: true,
      },
    };
    const planoLivro: OrcamentoPlanoDraft = {
      ...BASE_PLANO,
      cores: "4x4",
      paginasOuVias: 100,
    };

    const rules = evaluatePlanoTechnicalRules(subPesado, maqLimites, planoLivro);
    expect(rules.lombadaMm).toBe(7.5); // 50 folhas frente/verso × 0,15mm
    expect(rules.alertasTecnicos.some((a) => a.includes("acima do máximo"))).toBe(true);
    expect(rules.alertasTecnicos.some((a) => a.includes("excede o máximo"))).toBe(true);
    expect(rules.alertasTecnicos.some((a) => a.includes("vencido em 10/01/2024"))).toBe(true);
  });

  it("aplica tempo mínimo (tmin), fração (fracao), preço fixo de acerto (prac) e valor mínimo (prmin)", () => {
    const maqComMinimos: MachineRecord = {
      ...BASE_MACHINE,
      custo_hora_rkw_efetivo: 60, // R$ 1,00 / min
      parametros_especificos_json: {
        tmin: 15, // mínimo 15 min -> R$ 15,00
        fracao: 10, // arredonda 15 min para cima em blocos de 10 -> 20 min -> R$ 20,00
        prac: 12, // + R$ 12,00 acerto fixo -> R$ 32,00
        prmin: 45, // mínimo R$ 45,00 -> prevalece R$ 45,00!
      },
    };

    const res = calcularOrcamentoCompleto(
      makePayload(BASE_PLANO, 50),
      { machines: [maqComMinimos], substrates: [BASE_SUBSTRATE], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    const pl = res.itens[0]!.planos[0]!;
    expect(pl.tempoMinAplicado).toBe(20);
    expect(pl.custoMaquinaRkw).toBe(45);
  });

  it("aplica multiplicador de tinta (tintmult) e quebra adicional (pacqueb) em bobinas", () => {
    const bobina: SubstrateRecord = {
      ...BASE_SUBSTRATE,
      id: "sub-lona",
      preset_origem_codigo: "SUB-LONA",
      nome: "Lona 440g",
      categoria: "bobinas_vinis",
      formato_tipo: "bobina",
      largura_mm: 1520,
      altura_mm: 50000,
      unidade_consumo: "m2",
      custo_unitario: 10,
      regras_calculo_json: {},
    };
    const bobinaComRegras: SubstrateRecord = {
      ...bobina,
      regras_calculo_json: {
        pacqueb: 10,
        tintmult: 1.5,
      },
    };
    const plotter: MachineRecord = {
      ...BASE_MACHINE,
      id: "maq-mimaki",
      preset_origem_codigo: "MAQ-MIMAKI",
      nome: "Mimaki SWJ",
      categoria: "grande_formato",
      tipo_alimentacao: "bobina_rolo",
      formato_max_w_mm: 1600,
      formato_max_h_mm: 50000,
      velocidade_nominal: 20,
      unidade_velocidade: "m2/h",
      modos_impressao_json: [{ id: "prod", label: "Produção", custo_unitario: 6, unidade: "m2", velocidade_nominal: 20 }],
      custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 6 },
    };
    const plBanner: OrcamentoPlanoDraft = {
      ...BASE_PLANO,
      larguraCm: 100,
      alturaCm: 200,
      densidadeModoId: "prod",
      substratoCodigo: "SUB-LONA",
      maquinaCodigo: "MAQ-MIMAKI",
    };

    const rBase = calcularOrcamentoCompleto(
      makePayload(plBanner, 2),
      { machines: [plotter], substrates: [bobina], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const rRegras = calcularOrcamentoCompleto(
      makePayload(plBanner, 2),
      { machines: [plotter], substrates: [bobinaComRegras], finishes: [] },
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    expect(rRegras.itens[0]!.planos[0]!.custoSubstrato).toBeGreaterThan(
      rBase.itens[0]!.planos[0]!.custoSubstrato,
    );
    expect(rRegras.itens[0]!.planos[0]!.custoImpressaoInsumos).toBeGreaterThan(
      rBase.itens[0]!.planos[0]!.custoImpressaoInsumos * 1.4,
    );
  });
});
