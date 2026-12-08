import { describe, expect, it } from "vitest";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { createOrcamentoItemFromProduto } from "@/lib/metrikgraf/orcamentos/defaults";
import { mapCatalogProductRowToTemplate } from "@/lib/metrikgraf/orcamentos/repo";

const SAMPLE_MACHINE: MachineRecord = {
  id: "m-versant",
  preset_origem_codigo: "MAQ-VERSANT",
  rkw_centro_custo_id: null,
  nome: "Xerox Versant 180",
  fabricante: "Xerox",
  modelo: "180",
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
  custo_hora_rkw_efetivo: 74.14,
  custo_insumo_json: { tipo: "clique_digital" },
  parametros_especificos_json: {},
  ativo: true,
};

const SAMPLE_SUBSTRATE: SubstrateRecord = {
  id: "s-couche",
  preset_origem_codigo: "SUB-COUCHE",
  nome: "Papel Couché Brilho",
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
  custo_unitario: 1.12,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: {
    perfil_nome: "Papel Couché Brilho",
    variacao_especificacao: "150g 66×96",
    variacoes_extras: [
      {
        id: "PAP-300",
        especificacao: "300g 66×96",
        larguraMm: 660,
        alturaMm: 960,
        gramaturaG: 300,
        espessuraMm: 0.28,
        custoUnitario: 2.25,
        unidadeCompra: "folha",
        unidadeConsumo: "folha",
        fatorConversao: 1,
        estoqueAtual: 0,
        ativo: true,
      },
    ],
  },
  ativo: true,
};

describe("Etapa 3 — Bloco D (Tipos de Orçamento ORC-Tipo)", () => {
  it("mapeia todos os campos ORC-Tipo de catalog_products para ProdutoTemplateRecord", () => {
    const tpl = mapCatalogProductRowToTemplate(
      {
        id: "prod-apostila",
        nome: "Apostila Encadernada",
        ativo: true,
        config_tecnica_grafica: {
          sangria_padrao_mm: 4,
          margem_padrao_pct: 35,
          valor_minimo_item: 80,
          unidade_padrao: "Un",
          tipo_nota_fiscal: "nfse",
          ncm_padrao: "4901.99.00",
          iss_pct: 5,
          observacao_padrao_os: "Encadernar com espiral preto 14mm",
          tabela_precos_qtd: [
            { quantidade: 10, preco_total: 250 },
            { quantidade: 50, preco_total: 980 },
          ],
          planos_padrao_json: [
            {
              nome: "Capa",
              aplicacao: "editorial",
              largura_mm: 210,
              altura_mm: 297,
              paginas: 2,
              cores: "4x0",
              maquina_codigo: "MAQ-VERSANT",
              densidade_modo_id: "hq",
              substrato_codigo: "SUB-COUCHE::PAP-300",
              substrato_especificacao: "300g 66×96",
            },
            {
              nome: "Miolo",
              aplicacao: "editorial",
              largura_mm: 210,
              altura_mm: 297,
              paginas: 80,
              cores: "1x1",
              maquina_codigo: "MAQ-VERSANT",
              densidade_modo_id: "hq",
              substrato_codigo: "SUB-COUCHE",
              substrato_especificacao: "150g 66×96",
            },
          ],
        },
      },
      { machines: [SAMPLE_MACHINE], substrates: [SAMPLE_SUBSTRATE], finishes: [] },
    );

    expect(tpl.valor_minimo_item).toBe(80);
    expect(tpl.tipo_nota_fiscal).toBe("nfse");
    expect(tpl.iss_pct).toBe(5);
    expect(tpl.observacao_padrao_os).toBe("Encadernar com espiral preto 14mm");
    expect(tpl.tabela_precos_qtd).toHaveLength(2);
    expect(tpl.planos_padrao_json).toHaveLength(2);
    expect(tpl.planos_padrao_json[0]!.densidade_modo_id).toBe("hq");
    expect(tpl.planos_padrao_json[1]!.paginas).toBe(80);
  });

  it("cria item multi-plano com Capa + Miolo, DENS, Gram./Esp. e obs padrão de O.S.", () => {
    const produto: ProdutoTemplateRecord = {
      id: "prod-apostila",
      nome: "Apostila Encadernada",
      sangria_padrao_mm: 4,
      exige_paginas: true,
      exige_vias: false,
      trava_fibra: false,
      margem_padrao_pct: 35,
      impostos_padrao_pct: null,
      unidade_padrao: "Kit",
      valor_minimo_item: 80,
      observacao_padrao_os: "Encadernar com wire-o branco",
      planos_padrao_json: [
        {
          nome: "Capa",
          aplicacao: "editorial",
          largura_mm: 210,
          altura_mm: 297,
          paginas: 2,
          cores: "4x0",
          familia_maquina: "digital_folha",
          familia_substrato: "papeis",
          maquina_codigo: "MAQ-VERSANT",
          maquina_nome: "Xerox Versant 180",
          densidade_modo_id: "hq",
          substrato_perfil_key: "papel-couche-brilho",
          substrato_especificacao: "300g 66×96",
          substrato_codigo: "SUB-COUCHE::PAP-300",
          substrato_nome: "Papel Couché Brilho 300g",
          observacoes: "",
        },
        {
          nome: "Miolo",
          aplicacao: "editorial",
          largura_mm: 210,
          altura_mm: 297,
          paginas: 60,
          cores: "1x1",
          familia_maquina: "digital_folha",
          familia_substrato: "papeis",
          maquina_codigo: "MAQ-VERSANT",
          maquina_nome: "Xerox Versant 180",
          densidade_modo_id: "hq",
          substrato_perfil_key: "papel-couche-brilho",
          substrato_especificacao: "150g 66×96",
          substrato_codigo: "SUB-COUCHE",
          substrato_nome: "Papel Couché Brilho 150g",
          observacoes: "",
        },
      ],
      acabamentos_comuns_json: [],
      ativo: true,
    };

    const item = createOrcamentoItemFromProduto(
      produto,
      { machines: [SAMPLE_MACHINE], substrates: [SAMPLE_SUBSTRATE], finishes: [] },
      1,
    );

    expect(item.unidadeComercial).toBe("Kit");
    expect(item.sangriaMm).toBe(4);
    expect(item.instrucoesTecnicasInternas).toBe("Encadernar com wire-o branco");
    expect(item.planos).toHaveLength(2);
    expect(item.planos[0]!.nome).toBe("Capa");
    expect(item.planos[0]!.substratoEspecificacao).toBe("300g 66×96");
    expect(item.planos[0]!.densidadeModoId).toBe("hq");
    expect(item.planos[1]!.nome).toBe("Miolo");
    expect(item.planos[1]!.paginasOuVias).toBe(60);
  });
});
