import { VARIAVEIS_PADRAO_FORMULA } from "@/lib/metrikgraf/engine";
import { buildInitialRkwLocalState } from "@/lib/metrikgraf/rkw/defaults";
import {
  buildDefaultSpeedProfiles,
  inferDefaultMediaTypes,
  inferMachineGroup,
  mapPresetToFinishPayload,
  mapPresetToMachinePayload,
  mapPresetToSubstratePayload,
  type MachineFamilyId,
  type SubstrateFamilyId,
} from "@/lib/metrikgraf/catalog/categories";
import type {
  FinishPayload,
  FormulaPayload,
  MachinePayload,
  SubstratePayload,
} from "@/lib/metrikgraf/validators/cadastros";

export type TabId = "maquinas" | "substratos" | "acabamentos" | "formulas";

export type MachineRecord = MachinePayload & {
  id: string;
  isNew?: boolean;
};

export type SubstrateRecord = SubstratePayload & {
  id: string;
  isNew?: boolean;
};

export type FinishRecord = FinishPayload & {
  id: string;
  isNew?: boolean;
};

export type FormulaRecord = FormulaPayload & {
  id: string;
  versao: number;
  isNew?: boolean;
};

export interface CentroCustoRkwOption {
  id: string;
  codigo: string;
  nome: string;
  custo_hora_rkw_calculado: number;
}

export interface PresetCatalogItem {
  codigo: string;
  entidade: "maquina" | "substrato" | "acabamento";
  categoria_bruta: string;
  categoria_familia: string;
  nome: string;
  payload: Record<string, unknown>;
  raw: Record<string, unknown>;
}

/** Paleta corporativa sóbria (Navy, Steel, Slate, Amber, Muted Teal) para badges das categorias. */
export const FAMILY_COLORS: Record<string, string> = {
  offset: "#1e3a8a",
  digital_folha: "#1d4ed8",
  grande_formato: "#0369a1",
  plotter_recorte: "#b45309",
  laminadora: "#475569",
  guilhotina_dobradeira: "#334155",
  router_cnc: "#991b1b",
  laser: "#c2410c",
  acabamento_equip: "#475569",
  papeis: "#1e40af",
  vinis_adesivos: "#0284c7",
  lonas_banners: "#0369a1",
  bobinas_vinis: "#0369a1",
  chapas_rigidas: "#334155",
  fachadas_acm: "#0f4c81",
  fachadas_metalon: "#0f4c81",
  perfis_metalon: "#475569",
  madeiras: "#78350f",
  tecidos_sublimacao: "#0f766e",
  tecidos_outros: "#0f766e",
  tintas_quimicos: "#6d28d9",
  led_acessorios: "#b45309",
};

export const FORMULA_DEFAULT_SEED: FormulaRecord[] = [
  {
    id: "local-frm-1",
    codigo: "FRM-ACAB-AREA-M2",
    nome: "Acabamento por Área (m² + Setup)",
    escopo: "acabamento",
    expressao:
      "(SETUP_H * CUSTO_HORA_RKW) + ((AREA_M2 * QTD / max(VELOCIDADE, 1)) * CUSTO_HORA_RKW) + (AREA_M2 * QTD * CUSTO_INSUMO)",
    variaveis_aceitas_json: [...VARIAVEIS_PADRAO_FORMULA],
    versao: 1,
    descricao: "Cálculo padrão para laminação BOPP, verniz e acabamentos por metro quadrado.",
    ativo: true,
  },
  {
    id: "local-frm-2",
    codigo: "FRM-ACAB-PERIMETRO",
    nome: "Acabamento Linear por Perímetro (m)",
    escopo: "acabamento",
    expressao: "(SETUP_H * CUSTO_HORA_RKW) + (PERIMETRO_M * QTD * CUSTO_INSUMO)",
    variaveis_aceitas_json: [...VARIAVEIS_PADRAO_FORMULA],
    versao: 1,
    descricao: "Ideal para solda eletrônica de lona, bainha, fita dupla face e perfil de letra-caixa.",
    ativo: true,
  },
  {
    id: "local-frm-3",
    codigo: "FRM-ACAB-FOLHA-BRUTA",
    nome: "Acabamento por Folha de Máquina",
    escopo: "acabamento",
    expressao:
      "(SETUP_H * CUSTO_HORA_RKW) + ((FOLHAS_BRUTAS / max(VELOCIDADE, 1)) * CUSTO_HORA_RKW) + (FOLHAS_BRUTAS * CUSTO_INSUMO)",
    variaveis_aceitas_json: [...VARIAVEIS_PADRAO_FORMULA],
    versao: 1,
    descricao: "Usado para corte/vinco, dobra, refile em guilhotina e intercala.",
    ativo: true,
  },
  {
    id: "local-frm-4",
    codigo: "FRM-PRECO-MARKUP-DIVISOR",
    nome: "Formação de Preço por Mark-up Divisor",
    escopo: "preco",
    expressao: "CUSTO_PRODUCAO / max(0.05, 1 - ((IMPOSTOS_PCT + MARGEM_PCT + TAXA_PGTO_PCT) / 100))",
    variaveis_aceitas_json: [...VARIAVEIS_PADRAO_FORMULA],
    versao: 1,
    descricao: "Garante margem líquida real sobre o preço final de venda.",
    ativo: true,
  },
];

export function createMachineDefaultsForFamily(familia: MachineFamilyId): Omit<MachineRecord, "id"> {
  const base = buildMachineDefaultsBase(familia);
  return {
    ...base,
    tipo_alimentacao: base.tipo_alimentacao as MachineRecord["tipo_alimentacao"],
    grupo_maquina: inferMachineGroup(base.categoria),
    tipos_midia_json: inferDefaultMediaTypes(base.tipo_alimentacao, base.categoria),
    perfis_velocidade_json: buildDefaultSpeedProfiles({
      familia,
      velocidadeNominal: base.velocidade_nominal,
      unidadeVelocidade: base.unidade_velocidade,
    }),
    operador_tempo_integral: true,
  };
}

function buildMachineDefaultsBase(familia: MachineFamilyId) {
  switch (familia) {
    case "offset":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Impressora Offset",
        fabricante: "",
        modelo: "",
        categoria: "offset",
        tipo_alimentacao: "folha_plana",
        formato_max_w_mm: 530,
        formato_max_h_mm: 740,
        formato_min_w_mm: 210,
        formato_min_h_mm: 280,
        pinca_mm: 10,
        contrapinca_mm: 5,
        margem_lateral_mm: 5,
        kerf_mm: 0,
        cores_suportadas_json: ["1x0", "2x0", "4x0", "4x4"],
        modos_impressao_json: ["simplex", "sheetwise", "tiro_retiro"],
        tempo_acerto_min: 30,
        perda_acerto_fixa: 80,
        perda_variavel_pct: 3,
        velocidade_nominal: 9000,
        unidade_velocidade: "fls/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 12,
        valor_equipamento: 280000,
        valor_residual: 40000,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 25,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 165,
        custo_insumo_json: { tipo: "offset_chapa_tinta", custo_chapa_un: 28, custo_tinta_kg: 68 },
        parametros_especificos_json: {
          capacidade_cor: "cmyk",
          gramatura_min_g: 40,
          gramatura_max_g: 450,
          grmin: 40,
          grmax: 450,
          numero_torres: 4,
          tempo_lavagem_min: 12,
          duplex_modo: "manual_2_passadas",
        },
        ativo: true,
      };
    case "digital_folha":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Impressora Digital Folha",
        fabricante: "",
        modelo: "",
        categoria: "digital_folha",
        tipo_alimentacao: "folha_plana",
        formato_max_w_mm: 330,
        formato_max_h_mm: 488,
        formato_min_w_mm: 100,
        formato_min_h_mm: 148,
        pinca_mm: 3.5,
        contrapinca_mm: 3.5,
        margem_lateral_mm: 3.5,
        kerf_mm: 0,
        cores_suportadas_json: ["1x0", "1x1", "4x0", "4x4"],
        modos_impressao_json: ["simplex", "duplex_auto"],
        tempo_acerto_min: 15,
        perda_acerto_fixa: 5,
        perda_variavel_pct: 1,
        velocidade_nominal: 2200,
        unidade_velocidade: "fls/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 2.4,
        valor_equipamento: 180000,
        valor_residual: 19200,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 16.75,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 84.5,
        custo_insumo_json: { tipo: "clique_digital", pb: 0.06, cor_traco: 0.18, cor_media: 0.28, cor_pesada: 0.42, cor_chapado: 0.55 },
        parametros_especificos_json: {
          capacidade_cor: "cmyk",
          aceita_banner: true,
          formato_banner_mm: [330, 660],
          banner_gramatura_max_g: 210,
          gramatura_min_g: 52,
          gramatura_max_g: 360,
          grmin: 52,
          grmax: 360,
          duplex_auto: true,
          duplex_modo: "auto_ate_gramatura",
          duplex_gramatura_max_g: 250,
        },
        ativo: true,
      };
    case "grande_formato":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Plotter Grande Formato",
        fabricante: "",
        modelo: "",
        categoria: "grande_formato",
        tipo_alimentacao: "bobina_rolo",
        formato_max_w_mm: 1620,
        formato_max_h_mm: 50000,
        formato_min_w_mm: 0,
        formato_min_h_mm: 0,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 15,
        kerf_mm: 0,
        cores_suportadas_json: ["4x0", "CMYK"],
        modos_impressao_json: ["4_passadas_alta_prod", "6_passadas_comercial", "8_passadas_foto"],
        tempo_acerto_min: 10,
        perda_acerto_fixa: 0.4,
        perda_variavel_pct: 3,
        velocidade_nominal: 16,
        unidade_velocidade: "m2/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 2.8,
        valor_equipamento: 85000,
        valor_residual: 15000,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 7.29,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 76.8,
        custo_insumo_json: { tipo: "tinta_m2", custo_m2_medio: 4.8, adicional_branco_m2: 0 },
        parametros_especificos_json: { tipo_tinta: "Eco-Solvente", recorte_integrado: false, espessura_max_mm: 2 },
        ativo: true,
      };
    case "plotter_recorte":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Plotter de Recorte",
        fabricante: "",
        modelo: "",
        categoria: "plotter_recorte",
        tipo_alimentacao: "bobina_rolo",
        formato_max_w_mm: 1200,
        formato_max_h_mm: 50000,
        formato_min_w_mm: 100,
        formato_min_h_mm: 0,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 20,
        kerf_mm: 0.2,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["meio_corte", "corte_contorno_arms"],
        tempo_acerto_min: 5,
        perda_acerto_fixa: 0.2,
        perda_variavel_pct: 2,
        velocidade_nominal: 25,
        unidade_velocidade: "m2/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 0.3,
        valor_equipamento: 18000,
        valor_residual: 3000,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 1.56,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 34,
        custo_insumo_json: { tipo: "hora_ferramenta", custo_hora: 1.2 },
        parametros_especificos_json: { sensor_optico: true, velocidade_corte_mms: 800, margem_roletes_mm: 20 },
        ativo: true,
      };
    case "laminadora":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Laminadora",
        fabricante: "",
        modelo: "",
        categoria: "laminadora",
        tipo_alimentacao: "folha_plana",
        formato_max_w_mm: 350,
        formato_max_h_mm: 50000,
        formato_min_w_mm: 100,
        formato_min_h_mm: 100,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 5,
        kerf_mm: 0,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["bopp_quente", "fria_cv"],
        tempo_acerto_min: 10,
        perda_acerto_fixa: 2,
        perda_variavel_pct: 2,
        velocidade_nominal: 180,
        unidade_velocidade: "m2/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 2.2,
        valor_equipamento: 28000,
        valor_residual: 4000,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 2.5,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 38.4,
        custo_insumo_json: { tipo: "energia_setup", custo_hora: 1.8 },
        parametros_especificos_json: { tipo_laminacao: "BOPP Quente / Fria", temperatura_c: 115, consumo_filme_m2: 1.05 },
        ativo: true,
      };
    case "guilhotina_dobradeira":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Guilhotina / Dobradeira",
        fabricante: "",
        modelo: "",
        categoria: "guilhotina_dobradeira",
        tipo_alimentacao: "folha_plana",
        formato_max_w_mm: 920,
        formato_max_h_mm: 920,
        formato_min_w_mm: 50,
        formato_min_h_mm: 50,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 0,
        kerf_mm: 0,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["refile", "corte_programado"],
        tempo_acerto_min: 6,
        perda_acerto_fixa: 0,
        perda_variavel_pct: 0.5,
        velocidade_nominal: 800,
        unidade_velocidade: "cortes/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 3.5,
        valor_equipamento: 65000,
        valor_residual: 12000,
        vida_util_meses: 84,
        horas_mes_referencia: 160,
        depreciacao_hora: 3.94,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 52,
        custo_insumo_json: { tipo: "hora_ferramenta", custo_hora: 1.1 },
        parametros_especificos_json: { altura_pilha_mm: 120, numero_bolsas_dobra: 0, programacao_cnc: true },
        ativo: true,
      };
    case "router_cnc":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Router CNC",
        fabricante: "",
        modelo: "",
        categoria: "router_cnc",
        tipo_alimentacao: "corte_cnc",
        formato_max_w_mm: 1300,
        formato_max_h_mm: 2500,
        formato_min_w_mm: 50,
        formato_min_h_mm: 50,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 15,
        kerf_mm: 6,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["corte_reto", "v_groove_acm", "usinagem_3d"],
        tempo_acerto_min: 10,
        perda_acerto_fixa: 0,
        perda_variavel_pct: 3,
        velocidade_nominal: 18,
        unidade_velocidade: "m2/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 5.5,
        valor_equipamento: 110000,
        valor_residual: 20000,
        vida_util_meses: 72,
        horas_mes_referencia: 160,
        depreciacao_hora: 7.81,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 118.9,
        custo_insumo_json: { tipo: "hora_ferramenta", custo_hora: 6.5 },
        parametros_especificos_json: {
          espessura_max_mm: 40,
          curso_z_mm: 180,
          avanco_mm_min: 4500,
          fixacao_mesa: "Grampo / Sem Sucção (Alívio Aspire)",
        },
        ativo: true,
      };
    case "laser":
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Nova Máquina Laser CO2 / Fibra",
        fabricante: "",
        modelo: "",
        categoria: "laser",
        tipo_alimentacao: "corte_cnc",
        formato_max_w_mm: 1300,
        formato_max_h_mm: 900,
        formato_min_w_mm: 10,
        formato_min_h_mm: 10,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 10,
        kerf_mm: 0.2,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["corte_laser", "gravacao_raster"],
        tempo_acerto_min: 6,
        perda_acerto_fixa: 0,
        perda_variavel_pct: 2,
        velocidade_nominal: 12,
        unidade_velocidade: "m2/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 2.2,
        valor_equipamento: 48000,
        valor_residual: 8000,
        vida_util_meses: 48,
        horas_mes_referencia: 160,
        depreciacao_hora: 5.21,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 78,
        custo_insumo_json: { tipo: "hora_ferramenta", custo_hora: 4.8 },
        parametros_especificos_json: {
          tipo_laser: "CO2",
          potencia_w: 150,
          espessura_max_mm: 20,
          velocidade_gravacao_mms: 400,
        },
        ativo: true,
      };
    case "acabamento_equip":
    default:
      return {
        preset_origem_codigo: null,
        rkw_centro_custo_id: null,
        nome: "Novo Equipamento de Acabamento",
        fabricante: "",
        modelo: "",
        categoria: "acabamento_equip",
        tipo_alimentacao: "folha_plana",
        formato_max_w_mm: 500,
        formato_max_h_mm: 700,
        formato_min_w_mm: 100,
        formato_min_h_mm: 100,
        pinca_mm: 0,
        contrapinca_mm: 0,
        margem_lateral_mm: 10,
        kerf_mm: 0,
        cores_suportadas_json: ["sem_impressao"],
        modos_impressao_json: ["acabamento_padrao"],
        tempo_acerto_min: 10,
        perda_acerto_fixa: 2,
        perda_variavel_pct: 1.5,
        velocidade_nominal: 300,
        unidade_velocidade: "ciclos/h",
        fator_eficiencia: 0.85,
        consumo_kwh: 1.8,
        valor_equipamento: 35000,
        valor_residual: 5000,
        vida_util_meses: 60,
        horas_mes_referencia: 160,
        depreciacao_hora: 3.13,
        custo_hora_rkw_manual: null,
        custo_hora_rkw_efetivo: 45,
        custo_insumo_json: { tipo: "energia_setup", custo_hora: 1.9 },
        parametros_especificos_json: { subtipo_equipamento: "Vincadeira / Corte e Vinco", exige_matriz_faca: false },
        ativo: true,
      };
  }
}

export function createSubstrateDefaultsForFamily(familia: SubstrateFamilyId): Omit<SubstrateRecord, "id"> {
  switch (familia) {
    case "papeis":
      return {
        preset_origem_codigo: null,
        nome: "Novo Papel / Cartão",
        categoria: "papeis",
        origem: "Nacional",
        formato_tipo: "folha",
        largura_mm: 660,
        altura_mm: 960,
        gramatura_g: 170,
        espessura_mm: 0.14,
        peso_kg: 0,
        sentido_fibra: "longa",
        unidade_compra: "folha",
        unidade_consumo: "folha",
        fator_conversao: 1,
        custo_unitario: 1.42,
        perda_tecnica_pct: 2,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: true,
        retalho_min_w_mm: 150,
        retalho_min_h_mm: 210,
        regras_calculo_json: { resma_folhas: 500 },
        ativo: true,
      };
    case "vinis_adesivos":
      return {
        preset_origem_codigo: null,
        nome: "Novo Vinil Adesivo / Filme",
        categoria: "vinis_adesivos",
        origem: "Nacional",
        formato_tipo: "bobina",
        largura_mm: 1220,
        altura_mm: 50000,
        gramatura_g: 0,
        espessura_mm: 0.08,
        peso_kg: 0,
        sentido_fibra: "livre",
        unidade_compra: "rolo",
        unidade_consumo: "m2",
        fator_conversao: 61,
        custo_unitario: 680,
        perda_tecnica_pct: 5,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: false,
        retalho_min_w_mm: 200,
        retalho_min_h_mm: 200,
        regras_calculo_json: {
          perda_inicial_cm: 20,
          espessura_micras: 80,
          tipo_vinil: "Polimérico",
          tipo_cola: "Permanente",
        },
        ativo: true,
      };
    case "lonas_banners":
      return {
        preset_origem_codigo: null,
        nome: "Nova Lona Frontlight 440g",
        categoria: "lonas_banners",
        origem: "Importado",
        formato_tipo: "bobina",
        largura_mm: 1600,
        altura_mm: 50000,
        gramatura_g: 440,
        espessura_mm: 0.38,
        peso_kg: 0,
        sentido_fibra: "livre",
        unidade_compra: "rolo",
        unidade_consumo: "m2",
        fator_conversao: 80,
        custo_unitario: 920,
        perda_tecnica_pct: 5,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: false,
        retalho_min_w_mm: 200,
        retalho_min_h_mm: 200,
        regras_calculo_json: {
          perda_inicial_cm: 20,
          tipo_lona: "Frontlight",
          trama_fio: "500×500",
          acabamento_superficie: "Brilho",
          permite_soldar_digital: true,
        },
        ativo: true,
      };
    case "chapas_rigidas":
      return {
        preset_origem_codigo: null,
        nome: "Nova Chapa Rígida (PVC / Acrílico / PS)",
        categoria: "chapas_rigidas",
        origem: "Nacional",
        formato_tipo: "chapa",
        largura_mm: 1220,
        altura_mm: 2440,
        gramatura_g: 0,
        espessura_mm: 3,
        peso_kg: 5.5,
        sentido_fibra: "livre",
        unidade_compra: "chapa",
        unidade_consumo: "chapa",
        fator_conversao: 1,
        custo_unitario: 185,
        perda_tecnica_pct: 3,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: true,
        retalho_min_w_mm: 300,
        retalho_min_h_mm: 300,
        regras_calculo_json: {
          tipo_polimero: "PVC Expandido",
          cor_acabamento: "Branco Fosco",
          compativel_router: true,
          compativel_laser: false,
          margem_chapa_mm: 15,
          alivio_fresa_mm: 9,
          calcula_fracao_digital: true,
        },
        ativo: true,
      };
    case "fachadas_acm":
      return {
        preset_origem_codigo: null,
        nome: "Nova Chapa ACM 3mm (1,22×5,00m)",
        categoria: "fachadas_acm",
        origem: "Importado",
        formato_tipo: "chapa",
        largura_mm: 1220,
        altura_mm: 5000,
        gramatura_g: 0,
        espessura_mm: 3,
        peso_kg: 22,
        sentido_fibra: "livre",
        unidade_compra: "chapa",
        unidade_consumo: "chapa",
        fator_conversao: 1,
        custo_unitario: 480,
        perda_tecnica_pct: 3,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: true,
        retalho_min_w_mm: 300,
        retalho_min_h_mm: 300,
        regras_calculo_json: {
          tipo_chapa_fachada: "ACM Polietileno (PE)",
          tipo_pintura: "Poliéster",
          permite_bandeja_acm: true,
          espessura_aluminio_mm: 0.21,
          aba_vgroove_padrao_mm: 40,
          calcula_fracao_digital: true,
        },
        ativo: true,
      };
    case "perfis_metalon":
      return {
        preset_origem_codigo: null,
        nome: "Metalon Galvanizado 20×20mm Chapa #18 (Barra 6m)",
        categoria: "perfis_metalon",
        origem: "Nacional",
        formato_tipo: "barra",
        largura_mm: 20,
        altura_mm: 6000,
        gramatura_g: 0,
        espessura_mm: 1.2,
        peso_kg: 4.5,
        sentido_fibra: "livre",
        unidade_compra: "barra",
        unidade_consumo: "metro_linear",
        fator_conversao: 6,
        custo_unitario: 54,
        perda_tecnica_pct: 8,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: true,
        retalho_min_w_mm: 500,
        retalho_min_h_mm: 0,
        regras_calculo_json: {
          secao_largura_mm: 20,
          secao_altura_mm: 20,
          comprimento_barra_mm: 6000,
          parede_chapa: "#18 (1,20mm)",
          material_perfil: "Aço Galvanizado",
        },
        ativo: true,
      };
    case "madeiras":
      return {
        preset_origem_codigo: null,
        nome: "Nova Chapa MDF / Madeira",
        categoria: "madeiras",
        origem: "Nacional",
        formato_tipo: "chapa",
        largura_mm: 1850,
        altura_mm: 2750,
        gramatura_g: 0,
        espessura_mm: 6,
        peso_kg: 22,
        sentido_fibra: "livre",
        unidade_compra: "chapa",
        unidade_consumo: "chapa",
        fator_conversao: 1,
        custo_unitario: 135,
        perda_tecnica_pct: 3,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: true,
        retalho_min_w_mm: 300,
        retalho_min_h_mm: 300,
        regras_calculo_json: {
          acabamento_madeira: "MDF Cru",
          compativel_router: true,
          compativel_laser: true,
        },
        ativo: true,
      };
    case "tintas_quimicos":
      return {
        preset_origem_codigo: null,
        nome: "Nova Tinta / Toner / Químico",
        categoria: "tintas_quimicos",
        origem: "Importado",
        formato_tipo: "liquido",
        largura_mm: 0,
        altura_mm: 0,
        gramatura_g: 0,
        espessura_mm: 0,
        peso_kg: 1,
        sentido_fibra: "livre",
        unidade_compra: "litro",
        unidade_consumo: "ml",
        fator_conversao: 1000,
        custo_unitario: 145,
        perda_tecnica_pct: 5,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: false,
        retalho_min_w_mm: 0,
        retalho_min_h_mm: 0,
        regras_calculo_json: {
          tecnologia_tinta: "Eco-Solvente",
          cor_tinta: "Ciano (C)",
          volume_embalagem: 1000,
          unidade_embalagem: "mL",
          rendimento_m2_litro: 65,
        },
        ativo: true,
      };
    case "led_acessorios":
      return {
        preset_origem_codigo: null,
        nome: "Novo Módulo LED / Fonte / Acessório",
        categoria: "led_acessorios",
        origem: "Importado",
        formato_tipo: "unidade",
        largura_mm: 0,
        altura_mm: 0,
        gramatura_g: 0,
        espessura_mm: 0,
        peso_kg: 0,
        sentido_fibra: "livre",
        unidade_compra: "unidade",
        unidade_consumo: "unidade",
        fator_conversao: 1,
        custo_unitario: 3.5,
        perda_tecnica_pct: 0,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: false,
        retalho_min_w_mm: 0,
        retalho_min_h_mm: 0,
        regras_calculo_json: {
          subtipo_acessorio: "Módulo LED IP67",
          especificacao_tecnica: "12V • 3 Lentes • 6500K",
        },
        ativo: true,
      };
    case "tecidos_sublimacao":
    default:
      return {
        preset_origem_codigo: null,
        nome: "Novo Tecido / Canvas Sublimação",
        categoria: "tecidos_sublimacao",
        origem: "Nacional",
        formato_tipo: "bobina",
        largura_mm: 1600,
        altura_mm: 50000,
        gramatura_g: 180,
        espessura_mm: 0.35,
        peso_kg: 0,
        sentido_fibra: "livre",
        unidade_compra: "rolo",
        unidade_consumo: "m2",
        fator_conversao: 80,
        custo_unitario: 680,
        perda_tecnica_pct: 4,
        estoque_atual: 0,
        estoque_minimo: 0,
        aceita_retalho_util: false,
        retalho_min_w_mm: 200,
        retalho_min_h_mm: 200,
        regras_calculo_json: { tipo_tecido: "Oxford / Poliéster", encolhimento_termico_pct: 2.5 },
        ativo: true,
      };
  }
}

export function createFinishDefaults(categoria = "bopp"): Omit<FinishRecord, "id"> {
  return {
    preset_origem_codigo: null,
    maquina_id: null,
    formula_id: null,
    nome: "Novo Acabamento / Processo",
    categoria,
    tipo_aplicacao: categoria === "ilhos" || categoria === "instalacao_cv" || categoria === "fachada_letra" ? "comunicacao_visual" : "grafico",
    escala_tiragem: "ambas",
    unidade_calculo: "m2",
    custo_insumo_unitario: 1.8,
    tempo_setup_min: 10,
    velocidade_hora: 180,
    custo_hora_rkw: 45,
    exige_operador: categoria !== "terceirizado",
    quebra_variavel_pct: 2,
    parametros_json: {},
    ativo: true,
  };
}

export function createBlankFormula(): Omit<FormulaRecord, "id"> {
  return {
    codigo: "FRM-NOVA-01",
    nome: "Nova Fórmula Personalizada",
    escopo: "acabamento",
    expressao: "(SETUP_H * CUSTO_HORA_RKW) + (AREA_M2 * QTD * CUSTO_INSUMO)",
    variaveis_aceitas_json: [...VARIAVEIS_PADRAO_FORMULA],
    versao: 1,
    descricao: "",
    ativo: true,
  };
}

const DEFAULT_PRESET_RKW_LINK: Record<string, string> = {
  "MAQ-DIG-VERSANT180": "00000000-0000-4000-8000-000000000101",
  "MAQ-PLT-MIMAKICJV150": "00000000-0000-4000-8000-000000000102",
  "MAQ-CNC-ROUTER1325": "00000000-0000-4000-8000-000000000103",
  "MAQ-GUI-POLAR92": "00000000-0000-4000-8000-000000000104",
};

export function buildLocalMachinesFromCatalog(rawMaquinas: Array<Record<string, unknown>>): MachineRecord[] {
  const baseCcRate = new Map(buildInitialRkwLocalState().centros.map((c) => [c.id, c.custo_hora_rkw_calculado]));
  return rawMaquinas.map((r, i) => {
    const payload = mapPresetToMachinePayload(r);
    const defaultCc = payload.preset_origem_codigo
      ? (DEFAULT_PRESET_RKW_LINK[payload.preset_origem_codigo] ?? null)
      : null;
    const effectiveCc = payload.rkw_centro_custo_id ?? defaultCc;
    const setorBase = effectiveCc ? (baseCcRate.get(effectiveCc) ?? 0) : 0;
    const calcRkw = effectiveCc ? Math.round((setorBase + payload.depreciacao_hora) * 100) / 100 : null;
    return {
      id: `local-maq-${i}`,
      ...payload,
      rkw_centro_custo_id: effectiveCc,
      custo_hora_rkw_manual: effectiveCc ? null : payload.custo_hora_rkw_manual,
      custo_hora_rkw_efetivo: calcRkw && calcRkw > 0 ? calcRkw : payload.custo_hora_rkw_efetivo,
    };
  });
}

export function buildLocalSubstratesFromCatalog(rawSubstratos: Array<Record<string, unknown>>): SubstrateRecord[] {
  return rawSubstratos.map((r, i) => ({
    id: `local-sub-${i}`,
    ...mapPresetToSubstratePayload(r),
  }));
}

export function buildLocalFinishesFromCatalog(rawAcabamentos: Array<Record<string, unknown>>): FinishRecord[] {
  return rawAcabamentos.map((r, i) => ({
    id: `local-acab-${i}`,
    ...mapPresetToFinishPayload(r),
  }));
}
