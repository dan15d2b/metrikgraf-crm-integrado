export type MgPresetEntidade = "maquina" | "substrato" | "acabamento" | "produto";

export interface MgMaquinaPreset {
  codigo: string;
  nome: string;
  categoria: string;
  tipo_alimentacao: string;
  formato_max_mm: [number, number];
  formato_min_mm?: [number, number];
  pinca_mm?: number;
  contrapinca_mm?: number;
  margem_lateral_mm?: number;
  mancha_util_mm?: [number, number];
  gramatura_min_g?: number;
  gramatura_max_g?: number;
  cores?: string[];
  modos_impressao?: string[];
  tempo_acerto_min?: number;
  perda_acerto_fixa?: number;
  perda_variavel_pct?: number;
  velocidade_nominal: number;
  unidade_velocidade: string;
  depreciacao_hora_est?: number;
  custo_hora_rkw_est?: number;
  custo_insumo_est?: Record<string, unknown>;
  formato_banner_mm?: [number, number];
  exige_matriz_faca?: boolean;
  espessura_max_mm?: number;
  kerf_mm?: number;
  sensor_optico?: boolean;
  altura_pilha_mm?: number;
  [key: string]: unknown;
}

export interface MgSubstratoPreset {
  codigo: string;
  nome: string;
  categoria: string;
  formato_tipo: string;
  largura_mm: number;
  altura_mm: number;
  gramatura_g?: number;
  espessura_mm?: number;
  unidade_compra: string;
  custo_unitario_est: number;
  [key: string]: unknown;
}

export interface MgAcabamentoPreset {
  codigo: string;
  nome: string;
  categoria: string;
  tipo_aplicacao: string;
  escala_tiragem: string;
  unidade_calculo: string;
  setup_min?: number;
  custo_insumo_unitario_est?: number;
  velocidade_hora?: number;
  custo_hora_rkw_est?: number;
  [key: string]: unknown;
}

export interface MgProdutoPlanoPreset {
  nome: string;
  aplicacao: "grafico" | "comunicacao_visual" | "editorial" | "fachada" | "personalizado";
  largura_mm: number;
  altura_mm: number;
  cores: string;
  familia_maquina: string;
  familia_substrato: string;
  maquina_codigo: string | null;
  maquina_nome: string | null;
  substrato_codigo: string | null;
  substrato_nome: string | null;
  observacoes: string;
}

export interface MgProdutoAcabamentoPreset {
  tipo: "cadastrado" | "terceirizado";
  acabamento_codigo: string | null;
  nome: string;
  unidade_calculo: string;
  custo_manual: number;
  fornecedor_obs: string;
}

export interface MgProdutoPreset {
  codigo: string;
  categoria: string;
  nome: string;
  sangria_padrao_mm: number;
  exige_paginas: boolean;
  exige_vias: boolean;
  trava_fibra: boolean;
  margem_padrao_pct: number | null;
  impostos_padrao_pct: number | null;
  planos_padrao_json: MgProdutoPlanoPreset[];
  acabamentos_comuns_json: MgProdutoAcabamentoPreset[];
  ncm_padrao?: string;
  cfop_padrao?: string;
  codigo_servico_municipal?: string;
  ativo: boolean;
  [key: string]: unknown;
}

export interface MgCatalogoPresetRow {
  codigo: string;
  entidade: MgPresetEntidade;
  categoria: string;
  nome: string;
  tags_busca: string;
  payload_json: Record<string, unknown>;
}

export const MG_PRESETS_MAQUINAS: MgMaquinaPreset[] = [
  {
    "codigo": "MAQ-OFF-GTO52",
    "nome": "Heidelberg GTO 52 (Offset 1/4 Folha)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      360,
      520
    ],
    "formato_min_mm": [
      105,
      180
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      340,
      505
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 350,
    "cores": [
      "1x0",
      "2x0",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 50,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 6000,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 11.5,
    "custo_hora_rkw_est": 98,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 18,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-SM52",
    "nome": "Heidelberg Speedmaster SM 52 (Offset 1/4 Folha Alta Prod.)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      370,
      520
    ],
    "formato_min_mm": [
      105,
      145
    ],
    "pinca_mm": 9,
    "contrapinca_mm": 4,
    "margem_lateral_mm": 4,
    "mancha_util_mm": [
      360,
      520
    ],
    "gramatura_min_g": 30,
    "gramatura_max_g": 400,
    "cores": [
      "4x0",
      "4x4",
      "5x0"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 12,
    "perda_acerto_fixa": 40,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 10500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 16.8,
    "custo_hora_rkw_est": 125,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 18,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-RYOBI524",
    "nome": "Ryobi 524 GX (Offset 1/4 Folha 4 Cores)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      375,
      520
    ],
    "formato_min_mm": [
      100,
      150
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      350,
      505
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 400,
    "cores": [
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 45,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 9500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 14.2,
    "custo_hora_rkw_est": 115,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 18,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-SM74",
    "nome": "Heidelberg Speedmaster SM 74 (Offset Meia-Folha)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      530,
      740
    ],
    "formato_min_mm": [
      210,
      280
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      510,
      730
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 450,
    "cores": [
      "4x0",
      "4x4",
      "5x0"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 20,
    "perda_acerto_fixa": 70,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 9500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 24.6,
    "custo_hora_rkw_est": 165,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 28,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-RYOBI750",
    "nome": "Ryobi 750 / 754 (Offset Meia-Folha)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      600,
      750
    ],
    "formato_min_mm": [
      200,
      280
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      545,
      745
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 500,
    "cores": [
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 20,
    "perda_acerto_fixa": 65,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 9000,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 19.5,
    "custo_hora_rkw_est": 145,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 28,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-SAKURAI475",
    "nome": "Sakurai Oliver 475 / 575 (Offset Meia-Folha)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      580,
      760
    ],
    "formato_min_mm": [
      200,
      297
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      560,
      750
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 450,
    "cores": [
      "4x0",
      "4x4",
      "5x0"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 18,
    "perda_acerto_fixa": 65,
    "perda_variavel_pct": 2.8,
    "velocidade_nominal": 10000,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 21,
    "custo_hora_rkw_est": 152,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 28,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-CX102",
    "nome": "Heidelberg Speedmaster CX / CD 102 (Offset Folha Inteira)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      720,
      1020
    ],
    "formato_min_mm": [
      280,
      420
    ],
    "pinca_mm": 11,
    "contrapinca_mm": 6,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      700,
      1020
    ],
    "gramatura_min_g": 30,
    "gramatura_max_g": 600,
    "cores": [
      "4x0",
      "4x4",
      "6x0"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 25,
    "perda_acerto_fixa": 100,
    "perda_variavel_pct": 3.5,
    "velocidade_nominal": 11500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 38,
    "custo_hora_rkw_est": 230,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 45,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-OFF-KOMORIG40",
    "nome": "Komori Lithrone G40 (Offset Folha Inteira + Verniz em Linha)",
    "categoria": "offset_plana",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      720,
      1030
    ],
    "formato_min_mm": [
      360,
      520
    ],
    "pinca_mm": 11,
    "contrapinca_mm": 6,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      705,
      1020
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 600,
    "cores": [
      "4x0",
      "4x4",
      "5x0+Verniz",
      "6x0+Verniz"
    ],
    "modos_impressao": [
      "simplex",
      "sheetwise",
      "tiro_retiro"
    ],
    "tempo_acerto_min": 22,
    "perda_acerto_fixa": 90,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 13000,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 42,
    "custo_hora_rkw_est": 255,
    "custo_insumo_est": {
      "tipo": "offset_chapa_tinta",
      "custo_chapa_un": 45,
      "custo_tinta_kg": 68
    }
  },
  {
    "codigo": "MAQ-DIG-VERSANT180",
    "nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      488
    ],
    "formato_banner_mm": [
      330,
      660
    ],
    "formato_min_mm": [
      98,
      146
    ],
    "pinca_mm": 3.5,
    "contrapinca_mm": 3.5,
    "margem_lateral_mm": 3.5,
    "mancha_util_mm": [
      323,
      480
    ],
    "gramatura_min_g": 52,
    "gramatura_max_g": 400,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 3,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 2400,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 15.9,
    "custo_hora_rkw_est": 65,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.06,
      "cor_traco": 0.18,
      "cor_media": 0.28,
      "cor_pesada": 0.42,
      "cor_chapado": 0.55
    }
  },
  {
    "codigo": "MAQ-DIG-XEROXC60",
    "nome": "Xerox Color C60 / C70 (Digital Entrada Produção)",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      488
    ],
    "formato_min_mm": [
      100,
      148
    ],
    "pinca_mm": 4,
    "contrapinca_mm": 4,
    "margem_lateral_mm": 4,
    "mancha_util_mm": [
      322,
      480
    ],
    "gramatura_min_g": 60,
    "gramatura_max_g": 300,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 4,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 1800,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 5.2,
    "custo_hora_rkw_est": 38,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.08,
      "cor_traco": 0.24,
      "cor_media": 0.38,
      "cor_pesada": 0.55,
      "cor_chapado": 0.72
    }
  },
  {
    "codigo": "MAQ-DIG-KONICAC4070",
    "nome": "Konica Minolta AccurioPress C4070 / C4080",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      487
    ],
    "formato_banner_mm": [
      330,
      1300
    ],
    "formato_min_mm": [
      100,
      140
    ],
    "pinca_mm": 3.5,
    "contrapinca_mm": 3.5,
    "margem_lateral_mm": 3.5,
    "mancha_util_mm": [
      323,
      480
    ],
    "gramatura_min_g": 62,
    "gramatura_max_g": 360,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 3,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 2200,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 14.5,
    "custo_hora_rkw_est": 60,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.05,
      "cor_traco": 0.17,
      "cor_media": 0.26,
      "cor_pesada": 0.39,
      "cor_chapado": 0.52
    }
  },
  {
    "codigo": "MAQ-DIG-RICOHC5300",
    "nome": "Ricoh Pro C5300s / C7500",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      487
    ],
    "formato_banner_mm": [
      330,
      1260
    ],
    "formato_min_mm": [
      100,
      140
    ],
    "pinca_mm": 3.5,
    "contrapinca_mm": 3.5,
    "margem_lateral_mm": 3.5,
    "mancha_util_mm": [
      323,
      480
    ],
    "gramatura_min_g": 52,
    "gramatura_max_g": 360,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 3,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 2100,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 14,
    "custo_hora_rkw_est": 58,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.06,
      "cor_traco": 0.18,
      "cor_media": 0.27,
      "cor_pesada": 0.4,
      "cor_chapado": 0.54
    }
  },
  {
    "codigo": "MAQ-DIG-CANONV900",
    "nome": "Canon imagePRESS V700 / V900 (Digital Produção)",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      487
    ],
    "formato_banner_mm": [
      330,
      1300
    ],
    "formato_min_mm": [
      100,
      148
    ],
    "pinca_mm": 3.5,
    "contrapinca_mm": 3.5,
    "margem_lateral_mm": 3.5,
    "mancha_util_mm": [
      323,
      480
    ],
    "gramatura_min_g": 52,
    "gramatura_max_g": 350,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 3,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 2500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 15.2,
    "custo_hora_rkw_est": 62,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.05,
      "cor_traco": 0.18,
      "cor_media": 0.27,
      "cor_pesada": 0.4,
      "cor_chapado": 0.53
    }
  },
  {
    "codigo": "MAQ-DIG-KONICA6120PB",
    "nome": "Konica Minolta AccurioPress 6120 / 6136 (Monocromática P&B Livros/Apostilas)",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      324,
      483
    ],
    "formato_min_mm": [
      100,
      148
    ],
    "pinca_mm": 3.5,
    "contrapinca_mm": 3.5,
    "margem_lateral_mm": 3.5,
    "mancha_util_mm": [
      317,
      476
    ],
    "gramatura_min_g": 40,
    "gramatura_max_g": 350,
    "cores": [
      "1x0",
      "1x1"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 4,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 0.8,
    "velocidade_nominal": 3800,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 10.5,
    "custo_hora_rkw_est": 48,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.025,
      "cor_traco": 0.025,
      "cor_media": 0.03,
      "cor_pesada": 0.035,
      "cor_chapado": 0.04
    }
  },
  {
    "codigo": "MAQ-DIG-EPSONAMC5000",
    "nome": "Epson WorkForce Enterprise AM-C5000 / WF-C20750 (Jato Tinta Prod.)",
    "categoria": "digital_office_prod",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      483
    ],
    "formato_banner_mm": [
      297,
      1200
    ],
    "formato_min_mm": [
      89,
      127
    ],
    "pinca_mm": 3,
    "contrapinca_mm": 3,
    "margem_lateral_mm": 3,
    "mancha_util_mm": [
      324,
      477
    ],
    "gramatura_min_g": 60,
    "gramatura_max_g": 350,
    "cores": [
      "1x0",
      "1x1",
      "4x0",
      "4x4"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 3,
    "perda_acerto_fixa": 1,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 1900,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 4.1,
    "custo_hora_rkw_est": 32,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.02,
      "cor_traco": 0.09,
      "cor_media": 0.14,
      "cor_pesada": 0.2,
      "cor_chapado": 0.28
    }
  },
  {
    "codigo": "MAQ-DIG-HPINDIGO7K",
    "nome": "HP Indigo 7K / 7900 (Offset Digital)",
    "categoria": "digital_producao",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      482
    ],
    "formato_min_mm": [
      140,
      200
    ],
    "pinca_mm": 6.5,
    "contrapinca_mm": 6.5,
    "margem_lateral_mm": 6.5,
    "mancha_util_mm": [
      317,
      464
    ],
    "gramatura_min_g": 70,
    "gramatura_max_g": 400,
    "cores": [
      "4x0",
      "4x4",
      "6x6",
      "7x7"
    ],
    "modos_impressao": [
      "simplex",
      "duplex_auto"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 5,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 3600,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 42,
    "custo_hora_rkw_est": 135,
    "custo_insumo_est": {
      "tipo": "clique_digital",
      "pb": 0.06,
      "cor_traco": 0.22,
      "cor_media": 0.32,
      "cor_pesada": 0.45,
      "cor_chapado": 0.6
    }
  },
  {
    "codigo": "MAQ-CV-EXOPRINT",
    "nome": "Exoprint Mesa de Corte e Vinco Digital",
    "categoria": "corte_vinco_digital",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      500,
      700
    ],
    "formato_min_mm": [
      210,
      297
    ],
    "pinca_mm": 0,
    "contrapinca_mm": 0,
    "margem_lateral_mm": 12,
    "mancha_util_mm": [
      476,
      676
    ],
    "exige_matriz_faca": false,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_vinco_digital"
    ],
    "tempo_acerto_min": 6,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 180,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 4.9,
    "custo_hora_rkw_est": 36,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.8
    }
  },
  {
    "codigo": "MAQ-CV-RIZOR",
    "nome": "Rizor / Risor Corte e Vinco Digital Automática",
    "categoria": "corte_vinco_digital",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      600,
      800
    ],
    "formato_min_mm": [
      210,
      297
    ],
    "pinca_mm": 0,
    "contrapinca_mm": 0,
    "margem_lateral_mm": 12,
    "mancha_util_mm": [
      576,
      776
    ],
    "exige_matriz_faca": false,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_vinco_digital"
    ],
    "tempo_acerto_min": 6,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 220,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 5.5,
    "custo_hora_rkw_est": 38,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 2
    }
  },
  {
    "codigo": "MAQ-CV-IECHO",
    "nome": "IECHO PK-0604 / PK-0705 Mesa Corte Digital Oscilante",
    "categoria": "corte_vinco_digital",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      750,
      530
    ],
    "formato_min_mm": [
      210,
      297
    ],
    "pinca_mm": 0,
    "contrapinca_mm": 0,
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      730,
      510
    ],
    "exige_matriz_faca": false,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_vinco_digital"
    ],
    "tempo_acerto_min": 6,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 240,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 6.8,
    "custo_hora_rkw_est": 42,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 2.2
    }
  },
  {
    "codigo": "MAQ-CV-VULCANSC350",
    "nome": "Vulcan SC-350 Corte e Vinco Folha Solta",
    "categoria": "corte_vinco_digital",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      350,
      500
    ],
    "formato_min_mm": [
      180,
      250
    ],
    "pinca_mm": 0,
    "contrapinca_mm": 0,
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      330,
      480
    ],
    "exige_matriz_faca": false,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_vinco_digital"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 180,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 2.6,
    "custo_hora_rkw_est": 28,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.4
    }
  },
  {
    "codigo": "MAQ-CV-CATU660",
    "nome": "Catu CV 660 Boca de Sapo (Corte e Vinco Batida Tradicional)",
    "categoria": "corte_vinco_batida",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      480,
      660
    ],
    "formato_min_mm": [
      150,
      200
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      470,
      645
    ],
    "exige_matriz_faca": true,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "batida_faca"
    ],
    "tempo_acerto_min": 25,
    "perda_acerto_fixa": 15,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 900,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 2.2,
    "custo_hora_rkw_est": 45,
    "custo_insumo_est": {
      "tipo": "matriz_faca",
      "custo_faca_media": 180
    }
  },
  {
    "codigo": "MAQ-CV-FEVA70100",
    "nome": "FEVA / Super Vinco 70x100 cm (Corte e Vinco Plana Tradicional)",
    "categoria": "corte_vinco_batida",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      700,
      1000
    ],
    "formato_min_mm": [
      250,
      350
    ],
    "pinca_mm": 12,
    "contrapinca_mm": 6,
    "margem_lateral_mm": 6,
    "mancha_util_mm": [
      688,
      982
    ],
    "exige_matriz_faca": true,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "batida_faca"
    ],
    "tempo_acerto_min": 30,
    "perda_acerto_fixa": 20,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 850,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 4.5,
    "custo_hora_rkw_est": 55,
    "custo_insumo_est": {
      "tipo": "matriz_faca",
      "custo_faca_media": 260
    }
  },
  {
    "codigo": "MAQ-CV-CILINDRICA",
    "nome": "Heidelberg Cilíndrica OHT / SBD 64x90 cm (Corte e Vinco Auto)",
    "categoria": "corte_vinco_batida",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      640,
      900
    ],
    "formato_min_mm": [
      210,
      297
    ],
    "pinca_mm": 10,
    "contrapinca_mm": 5,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      630,
      885
    ],
    "exige_matriz_faca": true,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "cilindrica_faca"
    ],
    "tempo_acerto_min": 35,
    "perda_acerto_fixa": 30,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 2800,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 8.5,
    "custo_hora_rkw_est": 78,
    "custo_insumo_est": {
      "tipo": "matriz_faca",
      "custo_faca_media": 290
    }
  },
  {
    "codigo": "MAQ-PLT-MIMAKICJV150",
    "nome": "Mimaki CJV150-160 / JV100-160 (Plotter Eco-Solvente 1,60m)",
    "categoria": "plotter_ecosolvente",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1620,
      50000
    ],
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      1600,
      50000
    ],
    "cores": [
      "4x0",
      "8_cores"
    ],
    "modos_impressao": [
      "rolo_continuo",
      "print_and_cut"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.35,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 12,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 6.65,
    "custo_hora_rkw_est": 42,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 4.8
    }
  },
  {
    "codigo": "MAQ-PLT-ECOSOLV-I3200",
    "nome": "Plotter Eco-Solvente 1,60m / 1,80m (Cabeça Epson I3200 / DX5)",
    "categoria": "plotter_ecosolvente",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1800,
      50000
    ],
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      1780,
      50000
    ],
    "cores": [
      "4x0"
    ],
    "modos_impressao": [
      "rolo_continuo"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.4,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 18,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 4.2,
    "custo_hora_rkw_est": 36,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 3.9
    }
  },
  {
    "codigo": "MAQ-PLT-ROLANDVG3",
    "nome": "Roland TrueVIS VG3-640 / SG3-540 (Plotter Eco-Solvente 1,60m)",
    "categoria": "plotter_ecosolvente",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1625,
      50000
    ],
    "margem_lateral_mm": 7.5,
    "mancha_util_mm": [
      1610,
      50000
    ],
    "cores": [
      "4x0",
      "8_cores"
    ],
    "modos_impressao": [
      "rolo_continuo",
      "print_and_cut"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.35,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 13,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 7.4,
    "custo_hora_rkw_est": 45,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 5.1
    }
  },
  {
    "codigo": "MAQ-PLT-HPLATEX800",
    "nome": "HP Latex 700 / 800W (Plotter Látex Base Água + Branco)",
    "categoria": "plotter_latex",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1625,
      50000
    ],
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      1615,
      50000
    ],
    "cores": [
      "4x0",
      "CMYK+Branco"
    ],
    "modos_impressao": [
      "rolo_continuo"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.4,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 18,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 8.9,
    "custo_hora_rkw_est": 48,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 5.6
    }
  },
  {
    "codigo": "MAQ-PLT-UVROLO160",
    "nome": "Mimaki UCJV300-160 (Plotter UV LED Rolo + Branco/Verniz)",
    "categoria": "plotter_uv_rolo",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1620,
      50000
    ],
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      1600,
      50000
    ],
    "cores": [
      "4x0",
      "CMYK+Branco+Verniz"
    ],
    "modos_impressao": [
      "rolo_continuo",
      "print_and_cut"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.3,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 10,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 9.2,
    "custo_hora_rkw_est": 50,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 6.2,
      "adicional_branco_m2": 3.5
    }
  },
  {
    "codigo": "MAQ-PLT-SOLV320",
    "nome": "Plotter Solvente Alta Produção 3,20m (Konica 512i / Starfire)",
    "categoria": "plotter_solvente",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      3200,
      50000
    ],
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      3180,
      50000
    ],
    "cores": [
      "4x0"
    ],
    "modos_impressao": [
      "rolo_continuo"
    ],
    "tempo_acerto_min": 12,
    "perda_acerto_fixa": 0.6,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 45,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 13.3,
    "custo_hora_rkw_est": 68,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 3.38
    }
  },
  {
    "codigo": "MAQ-PLT-UVHIBRIDA320",
    "nome": "Impressora UV Híbrida 3,20m (Rolo + Chapas Rígidas — Grande Produção)",
    "categoria": "flatbed_uv",
    "tipo_alimentacao": "hibrida_rolo_chapa",
    "formato_max_mm": [
      3200,
      50000
    ],
    "espessura_max_mm": 50,
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      3180,
      50000
    ],
    "cores": [
      "4x0",
      "CMYK+Branco"
    ],
    "modos_impressao": [
      "rolo_continuo",
      "mesa_plana_1x0"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 0.45,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 32,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 26.5,
    "custo_hora_rkw_est": 110,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 5.2,
      "adicional_branco_m2": 3.8
    }
  },
  {
    "codigo": "MAQ-DTF-TEXTIL60",
    "nome": "DTF Têxtil 60cm (2x Epson I3200 + Forno Curador)",
    "categoria": "dtf_textil",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      600,
      100000
    ],
    "margem_lateral_mm": 10,
    "kerf_mm": 3,
    "mancha_util_mm": [
      580,
      100000
    ],
    "cores": [
      "CMYK+Branco"
    ],
    "modos_impressao": [
      "rolo_continuo_espelho"
    ],
    "tempo_acerto_min": 10,
    "perda_acerto_fixa": 0.8,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 12,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 8.45,
    "custo_hora_rkw_est": 45,
    "custo_insumo_est": {
      "tipo": "dtf_textil_m2",
      "tinta_m2": 5.7,
      "po_poliamida_m2": 2.88
    }
  },
  {
    "codigo": "MAQ-DTF-UV60",
    "nome": "DTF UV 60cm Produção (3x I3200-U1 — Branco + CMYK + Verniz)",
    "categoria": "dtf_uv",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      600,
      50000
    ],
    "margem_lateral_mm": 10,
    "kerf_mm": 4,
    "mancha_util_mm": [
      580,
      50000
    ],
    "cores": [
      "Branco+CMYK+Verniz"
    ],
    "modos_impressao": [
      "rolo_continuo_laminado"
    ],
    "tempo_acerto_min": 10,
    "perda_acerto_fixa": 0.6,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 10,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 9.75,
    "custo_hora_rkw_est": 48,
    "custo_insumo_est": {
      "tipo": "dtf_uv_m2",
      "tinta_uv_m2": 9.9,
      "filme_b_m2": 6.5
    }
  },
  {
    "codigo": "MAQ-SUB-EPSONF9470",
    "nome": "Epson SureColor F6470 / F9470 (Plotter Sublimática 1,62m)",
    "categoria": "plotter_sublimatica",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1626,
      50000
    ],
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      1616,
      50000
    ],
    "cores": [
      "4x0",
      "6_cores"
    ],
    "modos_impressao": [
      "rolo_continuo_espelho"
    ],
    "tempo_acerto_min": 6,
    "perda_acerto_fixa": 0.3,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 35,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 7.1,
    "custo_hora_rkw_est": 44,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 3.15
    }
  },
  {
    "codigo": "MAQ-FLAT-MIMAKIJFX200",
    "nome": "Mimaki JFX200-2513 EX (Mesa Rígida Flatbed UV 2,50x1,30m)",
    "categoria": "flatbed_uv",
    "tipo_alimentacao": "mesa_rigida",
    "formato_max_mm": [
      2500,
      1300
    ],
    "espessura_max_mm": 50,
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      2490,
      1290
    ],
    "cores": [
      "4x0",
      "CMYK+Branco+Verniz"
    ],
    "modos_impressao": [
      "mesa_plana_1x0",
      "mesa_plana_1x1"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 0.15,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 16,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 19.2,
    "custo_hora_rkw_est": 85,
    "custo_insumo_est": {
      "tipo": "tinta_m2",
      "custo_m2_medio": 5.5,
      "adicional_branco_verniz_m2": 4.95
    }
  },
  {
    "codigo": "MAQ-REC-GRAPHTECCE7000",
    "nome": "Graphtec CE7000-130 (Plotter Recorte 1,30m c/ Sensor ARMS)",
    "categoria": "plotter_recorte",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1372,
      50000
    ],
    "margem_lateral_mm": 15,
    "mancha_util_mm": [
      1270,
      50000
    ],
    "sensor_optico": true,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "recorte_vinil",
      "recorte_contorno_arms"
    ],
    "tempo_acerto_min": 6,
    "perda_acerto_fixa": 0.15,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 14,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 1.9,
    "custo_hora_rkw_est": 28,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.2
    }
  },
  {
    "codigo": "MAQ-REC-SEMSENSOR",
    "nome": "Plotter Recorte Entrada 1,30m / 72cm Sem Sensor Óptico (Refine LH721)",
    "categoria": "plotter_recorte",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1350,
      50000
    ],
    "margem_lateral_mm": 15,
    "mancha_util_mm": [
      1260,
      50000
    ],
    "sensor_optico": false,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "recorte_vinil_liso"
    ],
    "tempo_acerto_min": 4,
    "perda_acerto_fixa": 0.15,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 10,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 0.65,
    "custo_hora_rkw_est": 22,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 0.8
    }
  },
  {
    "codigo": "MAQ-CNC-ROUTER1325",
    "nome": "Router CNC 1325 (Mesa Usinagem 1,30 x 2,50 m)",
    "categoria": "router_cnc",
    "tipo_alimentacao": "corte_cnc",
    "formato_max_mm": [
      1300,
      2500
    ],
    "espessura_max_mm": 200,
    "margem_lateral_mm": 20,
    "kerf_mm": 6,
    "mancha_util_mm": [
      1260,
      2460
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "fresagem_2d_3d"
    ],
    "tempo_acerto_min": 10,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 4500,
    "unidade_velocidade": "mm/min",
    "depreciacao_hora_est": 6.35,
    "custo_hora_rkw_est": 52,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 6.5
    }
  },
  {
    "codigo": "MAQ-CNC-ROUTER2030",
    "nome": "Router CNC 2030 ATC (Troca Automática — ACM/MDF 2,00 x 3,00 m)",
    "categoria": "router_cnc",
    "tipo_alimentacao": "corte_cnc",
    "formato_max_mm": [
      2000,
      3000
    ],
    "espessura_max_mm": 200,
    "margem_lateral_mm": 20,
    "kerf_mm": 6,
    "mancha_util_mm": [
      1960,
      2960
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "fresagem_2d_3d",
      "usinagem_acm"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 7500,
    "unidade_velocidade": "mm/min",
    "depreciacao_hora_est": 11.2,
    "custo_hora_rkw_est": 78,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 8.5
    }
  },
  {
    "codigo": "MAQ-CNC-LASER1390",
    "nome": "Router Laser CO2 1390 (130W — Mesa 1,30 x 0,90 m)",
    "categoria": "router_laser",
    "tipo_alimentacao": "corte_cnc",
    "formato_max_mm": [
      1300,
      900
    ],
    "espessura_max_mm": 15,
    "margem_lateral_mm": 10,
    "kerf_mm": 0.2,
    "mancha_util_mm": [
      1280,
      880
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_laser",
      "gravacao_laser"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 1200,
    "unidade_velocidade": "mm/min",
    "depreciacao_hora_est": 3.35,
    "custo_hora_rkw_est": 38,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 4.8
    }
  },
  {
    "codigo": "MAQ-CNC-LASERFIBRA50",
    "nome": "Laser Fibra Óptica 50W (Gravação Metal, Inox e Brindes)",
    "categoria": "router_laser",
    "tipo_alimentacao": "mesa_rigida",
    "formato_max_mm": [
      200,
      200
    ],
    "espessura_max_mm": 150,
    "margem_lateral_mm": 2,
    "kerf_mm": 0.05,
    "mancha_util_mm": [
      196,
      196
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "gravacao_laser_metal"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 180,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 3.1,
    "custo_hora_rkw_est": 35,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.5
    }
  },
  {
    "codigo": "MAQ-FLX-ETIRAMA260",
    "nome": "Etirama SPX / Mark Andy 260mm (Flexografia Banda Estreita)",
    "categoria": "flexografica",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      260,
      431.8
    ],
    "margem_lateral_mm": 5,
    "mancha_util_mm": [
      250,
      431.8
    ],
    "cores": [
      "4x0",
      "4x1"
    ],
    "modos_impressao": [
      "rotativo_continuo"
    ],
    "tempo_acerto_min": 35,
    "perda_acerto_fixa": 45,
    "perda_variavel_pct": 3,
    "velocidade_nominal": 80,
    "unidade_velocidade": "m/min",
    "depreciacao_hora_est": 22.5,
    "custo_hora_rkw_est": 120,
    "custo_insumo_est": {
      "tipo": "flexo_cliche_tinta",
      "custo_cliche_cm2": 0.45,
      "custo_tinta_100m2": 3.8
    }
  },
  {
    "codigo": "MAQ-LAM-PSG350",
    "nome": "Laminadora Térmica Rolo PSG 350mm (BOPP & Hot Stamping — Pequena/Média Tiragem)",
    "categoria": "laminadora",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      350,
      1000
    ],
    "margem_lateral_mm": 0,
    "mancha_util_mm": [
      350,
      1000
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "laminacao_bopp",
      "hot_stamping_toner"
    ],
    "tempo_acerto_min": 12,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 320,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 1.4,
    "custo_hora_rkw_est": 32,
    "custo_insumo_est": {
      "tipo": "energia_setup",
      "custo_hora": 1.8
    }
  },
  {
    "codigo": "MAQ-LAM-IND720",
    "nome": "Laminadora Térmica Industrial Automática 520 / 720mm (BOPP Grande Tiragem)",
    "categoria": "laminadora",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      720,
      1020
    ],
    "margem_lateral_mm": 0,
    "mancha_util_mm": [
      720,
      1020
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "laminacao_bopp_industrial"
    ],
    "tempo_acerto_min": 20,
    "perda_acerto_fixa": 15,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 2400,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 8.5,
    "custo_hora_rkw_est": 64,
    "custo_insumo_est": {
      "tipo": "energia_setup",
      "custo_hora": 4.2
    }
  },
  {
    "codigo": "MAQ-LAM-FRIO160",
    "nome": "Laminadora a Frio / Calandra CV 1,60m (Proteção Vinil & Aplicação em Chapa)",
    "categoria": "laminadora",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1600,
      50000
    ],
    "margem_lateral_mm": 10,
    "mancha_util_mm": [
      1580,
      50000
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "laminacao_frio_cv",
      "aplicacao_chapa"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0.3,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 35,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 2.1,
    "custo_hora_rkw_est": 30,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 0.8
    }
  },
  {
    "codigo": "MAQ-GUI-ELETRICA52",
    "nome": "Guilhotina Elétrica Programável 48 / 52cm (Gráfica Rápida)",
    "categoria": "guilhotina_dobradeira",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      520,
      520
    ],
    "altura_pilha_mm": 60,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "refile_guilhotina"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 1800,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 1.6,
    "custo_hora_rkw_est": 28,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.1
    }
  },
  {
    "codigo": "MAQ-GUI-POLAR92",
    "nome": "Guilhotina Industrial Programável 78 / 92cm (Polar / Guarani / Wohlenberg)",
    "categoria": "guilhotina_dobradeira",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      920,
      920
    ],
    "altura_pilha_mm": 120,
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "corte_folha_mae",
      "refile_industrial"
    ],
    "tempo_acerto_min": 8,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 6500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 4.8,
    "custo_hora_rkw_est": 48,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 2.2
    }
  },
  {
    "codigo": "MAQ-DOB-STAHL52",
    "nome": "Dobradeira Automática de Bolsas 52cm (Stahl / Horizon / MBO)",
    "categoria": "guilhotina_dobradeira",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      520,
      820
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "dobra_automatica",
      "serrilha_linha"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 15,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 5500,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 5.4,
    "custo_hora_rkw_est": 46,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 1.2
    }
  },
  {
    "codigo": "MAQ-VIN-VINCADEIRA",
    "nome": "Vincadeira / Serrilhadeira Elétrica Automática (Morgana / CreaseStream)",
    "categoria": "guilhotina_dobradeira",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      660
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "vinco_automatico",
      "serrilha_automatica"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 1800,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 2.3,
    "custo_hora_rkw_est": 30,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 0.6
    }
  },
  {
    "codigo": "MAQ-ACB-LOMBADA-HOTMELT",
    "nome": "Encadernadora Lombada Quadrada Hotmelt (Pequena / Média Tiragem)",
    "categoria": "acabamento_editorial",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      320,
      440
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "lombada_quadrada_hotmelt"
    ],
    "tempo_acerto_min": 15,
    "perda_acerto_fixa": 2,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 180,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 3.4,
    "custo_hora_rkw_est": 38,
    "custo_insumo_est": {
      "tipo": "cola_hotmelt",
      "custo_un_est": 0.35
    }
  },
  {
    "codigo": "MAQ-ACB-LOMBADA-PUR",
    "nome": "Encadernadora Lombada Quadrada PUR Automática (Grande Tiragem)",
    "categoria": "acabamento_editorial",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      320,
      450
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "lombada_quadrada_pur"
    ],
    "tempo_acerto_min": 30,
    "perda_acerto_fixa": 10,
    "perda_variavel_pct": 1.5,
    "velocidade_nominal": 900,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 12.8,
    "custo_hora_rkw_est": 82,
    "custo_insumo_est": {
      "tipo": "cola_pur",
      "custo_un_est": 0.55
    }
  },
  {
    "codigo": "MAQ-ACB-BOOKLET",
    "nome": "Alceadeira / Grampeadeira Canoa Automática (Horizon / Duplo)",
    "categoria": "acabamento_editorial",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      330,
      480
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "grampo_canoa"
    ],
    "tempo_acerto_min": 12,
    "perda_acerto_fixa": 5,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 1500,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 6.2,
    "custo_hora_rkw_est": 52,
    "custo_insumo_est": {
      "tipo": "grampo",
      "custo_un_est": 0.04
    }
  },
  {
    "codigo": "MAQ-ACB-WIREO-ESPIRAL",
    "nome": "Perfuradora Elétrica Espiral / Wire-o + Fechadora",
    "categoria": "acabamento_editorial",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      360,
      500
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "perfuracao_wireo",
      "perfuracao_espiral"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 1,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 60,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 1.1,
    "custo_hora_rkw_est": 26,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 0.5
    }
  },
  {
    "codigo": "MAQ-ACB-VERNIZUV",
    "nome": "Envernizadora UV Total / Localizado (Meia-Folha)",
    "categoria": "acabamento_enobrecimento",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      540,
      740
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "verniz_uv_total",
      "verniz_uv_localizado"
    ],
    "tempo_acerto_min": 25,
    "perda_acerto_fixa": 25,
    "perda_variavel_pct": 2.5,
    "velocidade_nominal": 2200,
    "unidade_velocidade": "fls/h",
    "depreciacao_hora_est": 7.9,
    "custo_hora_rkw_est": 68,
    "custo_insumo_est": {
      "tipo": "verniz_uv_m2",
      "custo_m2": 1.25
    }
  },
  {
    "codigo": "MAQ-ACB-COLADEIRACAIXA",
    "nome": "Dobradeira-Coladeira Automática de Caixas e Cartuchos",
    "categoria": "acabamento_embalagem",
    "tipo_alimentacao": "folha_plana",
    "formato_max_mm": [
      650,
      800
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "colagem_lateral",
      "fundo_automatico"
    ],
    "tempo_acerto_min": 35,
    "perda_acerto_fixa": 30,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 8000,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 14.5,
    "custo_hora_rkw_est": 88,
    "custo_insumo_est": {
      "tipo": "cola_pva",
      "custo_milheiro": 4.5
    }
  },
  {
    "codigo": "MAQ-ACB-SOLDALONA",
    "nome": "Máquina de Solda Eletrônica / Alta Frequência (Lonas e Banners)",
    "categoria": "acabamento_cv",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      5000,
      50000
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "solda_bainha",
      "emenda_lona"
    ],
    "tempo_acerto_min": 5,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 0.5,
    "velocidade_nominal": 45,
    "unidade_velocidade": "m/h",
    "depreciacao_hora_est": 1.8,
    "custo_hora_rkw_est": 30,
    "custo_insumo_est": {
      "tipo": "energia_setup",
      "custo_hora": 1.9
    }
  },
  {
    "codigo": "MAQ-ACB-PRENSATERMICA",
    "nome": "Prensa Térmica Plana 40x60 / 60x80 cm (DTF & Sublimação)",
    "categoria": "acabamento_textil",
    "tipo_alimentacao": "mesa_rigida",
    "formato_max_mm": [
      600,
      800
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "prensagem_dtf",
      "sublimacao_plana"
    ],
    "tempo_acerto_min": 10,
    "perda_acerto_fixa": 0,
    "perda_variavel_pct": 1,
    "velocidade_nominal": 45,
    "unidade_velocidade": "un/h",
    "depreciacao_hora_est": 0.9,
    "custo_hora_rkw_est": 24,
    "custo_insumo_est": {
      "tipo": "energia_setup",
      "custo_hora": 1.6
    }
  },
  {
    "codigo": "MAQ-ACB-CALANDRASUB",
    "nome": "Calandra Sublimática 1,70m (Tecidos em Rolo — Grande Tiragem)",
    "categoria": "acabamento_textil",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      1700,
      50000
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "calandragem_sublimacao"
    ],
    "tempo_acerto_min": 25,
    "perda_acerto_fixa": 0.5,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 45,
    "unidade_velocidade": "m2/h",
    "depreciacao_hora_est": 5.8,
    "custo_hora_rkw_est": 48,
    "custo_insumo_est": {
      "tipo": "energia_setup",
      "custo_hora": 6.5
    }
  },
  {
    "codigo": "MAQ-CV-DOBRADEIRALETRA",
    "nome": "Dobradeira CNC de Letras-Caixa (Alumínio / Galvanizado / Inox)",
    "categoria": "acabamento_cv",
    "tipo_alimentacao": "bobina_rolo",
    "formato_max_mm": [
      130,
      50000
    ],
    "cores": [
      "sem_impressao"
    ],
    "modos_impressao": [
      "dobra_letra_caixa"
    ],
    "tempo_acerto_min": 10,
    "perda_acerto_fixa": 0.2,
    "perda_variavel_pct": 2,
    "velocidade_nominal": 18,
    "unidade_velocidade": "m/h",
    "depreciacao_hora_est": 6.9,
    "custo_hora_rkw_est": 56,
    "custo_insumo_est": {
      "tipo": "hora_ferramenta",
      "custo_hora": 2.8
    }
  }
];

export const MG_PRESETS_SUBSTRATOS: MgSubstratoPreset[] = [
  {
    "codigo": "SUB-PAP-COUCHE90-6696",
    "nome": "Papel Couché Brilho/Fosco 90g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 90,
    "espessura_mm": 0.08,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.56
  },
  {
    "codigo": "SUB-PAP-COUCHE115-6696",
    "nome": "Papel Couché Brilho 115g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 115,
    "espessura_mm": 0.1,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.68
  },
  {
    "codigo": "SUB-PAP-COUCHE150-6696",
    "nome": "Papel Couché Brilho/Fosco 150g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 150,
    "espessura_mm": 0.13,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.92
  },
  {
    "codigo": "SUB-PAP-COUCHE170-6696",
    "nome": "Papel Couché Brilho/Fosco 170g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 170,
    "espessura_mm": 0.15,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.05
  },
  {
    "codigo": "SUB-PAP-COUCHE250-6696",
    "nome": "Papel Couché Brilho/Fosco 250g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 250,
    "espessura_mm": 0.23,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.54
  },
  {
    "codigo": "SUB-PAP-COUCHE300-6696",
    "nome": "Papel Couché Brilho/Fosco 300g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 300,
    "espessura_mm": 0.28,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.85
  },
  {
    "codigo": "SUB-PAP-COUCHE150-76112",
    "nome": "Papel Couché Brilho 150g Formato BB (76x112 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 760,
    "altura_mm": 1120,
    "gramatura_g": 150,
    "espessura_mm": 0.13,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.24
  },
  {
    "codigo": "SUB-PAP-COUCHE300-76112",
    "nome": "Papel Couché Brilho/Fosco 300g Formato BB (76x112 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 760,
    "altura_mm": 1120,
    "gramatura_g": 300,
    "espessura_mm": 0.28,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.48
  },
  {
    "codigo": "SUB-PAP-OFFSET75-6696",
    "nome": "Papel Offset Alta Alvura 75g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 75,
    "espessura_mm": 0.09,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.48
  },
  {
    "codigo": "SUB-PAP-OFFSET90-6696",
    "nome": "Papel Offset Alta Alvura 90g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 90,
    "espessura_mm": 0.11,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.58
  },
  {
    "codigo": "SUB-PAP-OFFSET120-6696",
    "nome": "Papel Offset Alta Alvura 120g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 120,
    "espessura_mm": 0.15,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.78
  },
  {
    "codigo": "SUB-PAP-OFFSET150-6696",
    "nome": "Papel Offset Alta Alvura 150g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 150,
    "espessura_mm": 0.19,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.96
  },
  {
    "codigo": "SUB-PAP-OFFSET180-6696",
    "nome": "Papel Offset Alta Alvura 180g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.22,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.15
  },
  {
    "codigo": "SUB-PAP-OFFSET240-6696",
    "nome": "Papel Offset Alta Alvura 240g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 240,
    "espessura_mm": 0.3,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.58
  },
  {
    "codigo": "SUB-PAP-SUPREMO250-6696",
    "nome": "Cartão Supremo (C1S) 250g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 250,
    "espessura_mm": 0.31,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.65
  },
  {
    "codigo": "SUB-PAP-SUPREMO300-6696",
    "nome": "Cartão Supremo (C1S) 300g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 300,
    "espessura_mm": 0.37,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.95
  },
  {
    "codigo": "SUB-PAP-SUPREMO350-6696",
    "nome": "Cartão Supremo (C1S) 350g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 350,
    "espessura_mm": 0.44,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.35
  },
  {
    "codigo": "SUB-PAP-TRIPLEX250-6696",
    "nome": "Cartão Triplex C2S 250g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 250,
    "espessura_mm": 0.32,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.68
  },
  {
    "codigo": "SUB-PAP-TRIPLEX300-6696",
    "nome": "Cartão Triplex C2S 300g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 300,
    "espessura_mm": 0.38,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.98
  },
  {
    "codigo": "SUB-PAP-TRIPLEX350-6696",
    "nome": "Cartão Triplex C2S 350g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 350,
    "espessura_mm": 0.45,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.4
  },
  {
    "codigo": "SUB-PAP-DUPLEX250-6696",
    "nome": "Cartão Duplex C1S 250g Embalagem (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 250,
    "espessura_mm": 0.34,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.38
  },
  {
    "codigo": "SUB-PAP-DUPLEX300-6696",
    "nome": "Cartão Duplex C1S 300g Nacional (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 300,
    "espessura_mm": 0.4,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.62
  },
  {
    "codigo": "SUB-PAP-DUPLEX350-6696",
    "nome": "Cartão Duplex C1S 350g Embalagem (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 350,
    "espessura_mm": 0.47,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.92
  },
  {
    "codigo": "SUB-PAP-KRAFT110-6696",
    "nome": "Papel Kraft Natural Pardo 110g Sacolas/Envelopes (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 110,
    "espessura_mm": 0.14,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.54
  },
  {
    "codigo": "SUB-PAP-KRAFT200-6696",
    "nome": "Papel Kraft Natural Pardo 200g (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 200,
    "espessura_mm": 0.27,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.95
  },
  {
    "codigo": "SUB-PAP-KRAFT300-6696",
    "nome": "Papel Kraft Natural Pardo 300g Caixas/Tags (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 300,
    "espessura_mm": 0.39,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.48
  },
  {
    "codigo": "SUB-PAP-RECICLATO90-6696",
    "nome": "Papel Reciclato 90g Suzano (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 90,
    "espessura_mm": 0.12,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.65
  },
  {
    "codigo": "SUB-PAP-RECICLATO240-6696",
    "nome": "Papel Reciclato 240g Suzano (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 240,
    "espessura_mm": 0.31,
    "unidade_compra": "folha",
    "custo_unitario_est": 1.72
  },
  {
    "codigo": "SUB-PAP-POLEN80-6696",
    "nome": "Papel Pólen Bold / Soft 80g Livros (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 80,
    "espessura_mm": 0.11,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.62
  },
  {
    "codigo": "SUB-PAP-JORNAL52-6696",
    "nome": "Papel Jornal / Pisa Brite 52g Tabloides (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 52,
    "espessura_mm": 0.08,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.32
  },
  {
    "codigo": "SUB-PAP-AUTOCOP-6696",
    "nome": "Papel Autocopiativo CB / CFB / CF 55g (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 55,
    "espessura_mm": 0.07,
    "unidade_compra": "folha",
    "custo_unitario_est": 0.56
  },
  {
    "codigo": "SUB-PAP-ADESIVO-6696",
    "nome": "Papel Adesivo Couché Brilho/Fosco 180g (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.18,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.65
  },
  {
    "codigo": "SUB-PAP-ADESIVOOFF-6696",
    "nome": "Papel Adesivo Offset Fosco 180g (66x96 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.19,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.55
  },
  {
    "codigo": "SUB-PAP-HOLLER15-80100",
    "nome": "Papelão Paraná / Holler Cinza 1,5mm (80x100 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 800,
    "altura_mm": 1000,
    "gramatura_g": 1000,
    "espessura_mm": 1.5,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.4
  },
  {
    "codigo": "SUB-PAP-HOLLER20-80100",
    "nome": "Papelão Paraná / Holler Cinza 2,0mm (80x100 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 800,
    "altura_mm": 1000,
    "gramatura_g": 1300,
    "espessura_mm": 2,
    "unidade_compra": "folha",
    "custo_unitario_est": 5.6
  },
  {
    "codigo": "SUB-PAP-MICROONDAE-80100",
    "nome": "Papelão Microondulado Onda E Branco/Pardo (80x100 cm)",
    "categoria": "papel_nacional",
    "formato_tipo": "folha",
    "largura_mm": 800,
    "altura_mm": 1000,
    "gramatura_g": 420,
    "espessura_mm": 1.5,
    "unidade_compra": "folha",
    "custo_unitario_est": 3.4
  },
  {
    "codigo": "SUB-PAP-COLORPLUS120-6696",
    "nome": "Papel Color Plus 120g Massa Colorida Fedrigoni (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 120,
    "espessura_mm": 0.16,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.25
  },
  {
    "codigo": "SUB-PAP-COLORPLUS180-6696",
    "nome": "Papel Color Plus 180g Massa Colorida Fedrigoni (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.23,
    "unidade_compra": "folha",
    "custo_unitario_est": 3.15
  },
  {
    "codigo": "SUB-PAP-COLORPLUS240-6696",
    "nome": "Papel Color Plus 240g Massa Colorida Fedrigoni (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 240,
    "espessura_mm": 0.31,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.2
  },
  {
    "codigo": "SUB-PAP-MARKATTO250-6696",
    "nome": "Papel Markatto Concetto / Stile 250g Importado Fedrigoni (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 250,
    "espessura_mm": 0.33,
    "unidade_compra": "folha",
    "custo_unitario_est": 5.8
  },
  {
    "codigo": "SUB-PAP-PEROLIZADO180-6696",
    "nome": "Papel Perolizado Aspen / Majorca / Stardream 180g Importado (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.24,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.9
  },
  {
    "codigo": "SUB-PAP-VERGE180-6696",
    "nome": "Papel Vergê Branco / Marfim 180g (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.23,
    "unidade_compra": "folha",
    "custo_unitario_est": 2.15
  },
  {
    "codigo": "SUB-PAP-VEGETAL180-6696",
    "nome": "Papel Vegetal Translúcido 180g (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 180,
    "espessura_mm": 0.16,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.6
  },
  {
    "codigo": "SUB-PAP-LINHO240-6696",
    "nome": "Papel Telado / Linho / Casca de Ovo 240g (66x96 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "gramatura_g": 240,
    "espessura_mm": 0.3,
    "unidade_compra": "folha",
    "custo_unitario_est": 3.45
  },
  {
    "codigo": "SUB-PAP-RIVES250-70100",
    "nome": "Papel Rives Design / Tradition 250g Importado (70x100 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 700,
    "altura_mm": 1000,
    "gramatura_g": 250,
    "espessura_mm": 0.34,
    "unidade_compra": "folha",
    "custo_unitario_est": 8.9
  },
  {
    "codigo": "SUB-PAP-SINTETICO200-3348",
    "nome": "Papel Sintético Poliéster/BOPP Laser 200µ à Prova d'Água (33x48 cm)",
    "categoria": "papel_importado",
    "formato_tipo": "folha",
    "largura_mm": 330,
    "altura_mm": 480,
    "gramatura_g": 220,
    "espessura_mm": 0.2,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.2
  },
  {
    "codigo": "SUB-CHP-ACRILICO2-200100",
    "nome": "Chapa Acrílico Cast Cristal / Colorido 2mm (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 2,
    "unidade_compra": "chapa",
    "custo_unitario_est": 240
  },
  {
    "codigo": "SUB-CHP-ACRILICO3-200100",
    "nome": "Chapa Acrílico Cast Cristal 3mm (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 350
  },
  {
    "codigo": "SUB-CHP-ACRILICOLEIT3-200100",
    "nome": "Chapa Acrílico Cast Branco Leitoso 3mm Luminosos (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 365
  },
  {
    "codigo": "SUB-CHP-ACRILICO5-200100",
    "nome": "Chapa Acrílico Cast Cristal / Colorido 5mm (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 5,
    "unidade_compra": "chapa",
    "custo_unitario_est": 580
  },
  {
    "codigo": "SUB-CHP-ACRILICO10-200100",
    "nome": "Chapa Acrílico Cast Cristal 10mm Troféus/Letras (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 10,
    "unidade_compra": "chapa",
    "custo_unitario_est": 1150
  },
  {
    "codigo": "SUB-CHP-ACRILICOESP2-200100",
    "nome": "Chapa Acrílico Espelhado Prata / Dourado / Rose 2mm (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 2,
    "unidade_compra": "chapa",
    "custo_unitario_est": 340
  },
  {
    "codigo": "SUB-CHP-MDF3-275185",
    "nome": "Chapa MDF Cru 3mm (2,75 x 1,85 m)",
    "categoria": "chapa_mdf",
    "formato_tipo": "chapa",
    "largura_mm": 2750,
    "altura_mm": 1850,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 78
  },
  {
    "codigo": "SUB-CHP-MDF6-275185",
    "nome": "Chapa MDF Cru 6mm (2,75 x 1,85 m)",
    "categoria": "chapa_mdf",
    "formato_tipo": "chapa",
    "largura_mm": 2750,
    "altura_mm": 1850,
    "espessura_mm": 6,
    "unidade_compra": "chapa",
    "custo_unitario_est": 115
  },
  {
    "codigo": "SUB-CHP-MDF15-275185",
    "nome": "Chapa MDF Branco TX 2 Faces 15mm (2,75 x 1,85 m)",
    "categoria": "chapa_mdf",
    "formato_tipo": "chapa",
    "largura_mm": 2750,
    "altura_mm": 1850,
    "espessura_mm": 15,
    "unidade_compra": "chapa",
    "custo_unitario_est": 215
  },
  {
    "codigo": "SUB-CHP-COMPNAV15-220160",
    "nome": "Chapa Compensado Naval 15mm (2,20 x 1,60 m)",
    "categoria": "chapa_mdf",
    "formato_tipo": "chapa",
    "largura_mm": 2200,
    "altura_mm": 1600,
    "espessura_mm": 15,
    "unidade_compra": "chapa",
    "custo_unitario_est": 235
  },
  {
    "codigo": "SUB-CHP-ACM3-500122",
    "nome": "Chapa ACM 3mm Lâmina 0,21mm (5,00 x 1,22 m)",
    "categoria": "chapa_acm",
    "formato_tipo": "chapa",
    "largura_mm": 5000,
    "altura_mm": 1220,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 490
  },
  {
    "codigo": "SUB-CHP-ACM4-500122",
    "nome": "Chapa ACM 4mm Lâmina 0,50mm Fachada (5,00 x 1,22 m)",
    "categoria": "chapa_acm",
    "formato_tipo": "chapa",
    "largura_mm": 5000,
    "altura_mm": 1220,
    "espessura_mm": 4,
    "unidade_compra": "chapa",
    "custo_unitario_est": 840
  },
  {
    "codigo": "SUB-CHP-PVC2-244122",
    "nome": "Chapa PVC Expandido Branco 2mm (2,44 x 1,22 m)",
    "categoria": "chapa_pvc",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 2,
    "unidade_compra": "chapa",
    "custo_unitario_est": 92
  },
  {
    "codigo": "SUB-CHP-PVC3-244122",
    "nome": "Chapa PVC Expandido Branco 3mm (2,44 x 1,22 m)",
    "categoria": "chapa_pvc",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 125
  },
  {
    "codigo": "SUB-CHP-PVC5-244122",
    "nome": "Chapa PVC Expandido Branco / Preto 5mm (2,44 x 1,22 m)",
    "categoria": "chapa_pvc",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 5,
    "unidade_compra": "chapa",
    "custo_unitario_est": 205
  },
  {
    "codigo": "SUB-CHP-PVC10-244122",
    "nome": "Chapa PVC Expandido Branco / Preto 10mm (2,44 x 1,22 m)",
    "categoria": "chapa_pvc",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 10,
    "unidade_compra": "chapa",
    "custo_unitario_est": 370
  },
  {
    "codigo": "SUB-CHP-PVC15-244122",
    "nome": "Chapa PVC Expandido 15mm Letras Relevo (2,44 x 1,22 m)",
    "categoria": "chapa_pvc",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 15,
    "unidade_compra": "chapa",
    "custo_unitario_est": 540
  },
  {
    "codigo": "SUB-CHP-PS1-200100",
    "nome": "Chapa PS (Poliestireno Alto Impacto) 1mm (2,00 x 1,00 m)",
    "categoria": "chapa_ps",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 1,
    "unidade_compra": "chapa",
    "custo_unitario_est": 68
  },
  {
    "codigo": "SUB-CHP-PS2-200100",
    "nome": "Chapa PS (Poliestireno Alto Impacto) 2mm (2,00 x 1,00 m)",
    "categoria": "chapa_ps",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 2,
    "unidade_compra": "chapa",
    "custo_unitario_est": 132
  },
  {
    "codigo": "SUB-CHP-FOAM5-244122",
    "nome": "Chapa Foam Board Branco 5mm Placas Internas (2,44 x 1,22 m)",
    "categoria": "chapa_ps",
    "formato_tipo": "chapa",
    "largura_mm": 2440,
    "altura_mm": 1220,
    "espessura_mm": 5,
    "unidade_compra": "chapa",
    "custo_unitario_est": 145
  },
  {
    "codigo": "SUB-CHP-POLICARB3-200100",
    "nome": "Chapa Policarbonato Compacto Cristal 3mm (2,00 x 1,00 m)",
    "categoria": "chapa_acrilico",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 3,
    "unidade_compra": "chapa",
    "custo_unitario_est": 410
  },
  {
    "codigo": "SUB-FAC-ACM3-150500",
    "nome": "Chapa ACM 3mm Lâmina 0,21mm Poliéster (1,50 x 5,00 m)",
    "categoria": "fachadas_acm",
    "formato_tipo": "chapa",
    "largura_mm": 1500,
    "altura_mm": 5000,
    "espessura_mm": 3,
    "peso_kg": 27.5,
    "unidade_compra": "chapa",
    "custo_unitario_est": 595
  },
  {
    "codigo": "SUB-FAC-ACM3-030-122500",
    "nome": "Chapa ACM 3mm Lâmina 0,30mm PVDF Fachada (1,22 x 5,00 m)",
    "categoria": "fachadas_acm",
    "formato_tipo": "chapa",
    "largura_mm": 1220,
    "altura_mm": 5000,
    "espessura_mm": 3,
    "peso_kg": 24,
    "unidade_compra": "chapa",
    "custo_unitario_est": 640
  },
  {
    "codigo": "SUB-FAC-GALV24-200100",
    "nome": "Chapa Aço Galvanizado nº 24 (0,65mm — Letras-Caixa/Placas 2,00 x 1,00 m)",
    "categoria": "fachadas_acm",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 0.65,
    "peso_kg": 10.2,
    "unidade_compra": "chapa",
    "custo_unitario_est": 135
  },
  {
    "codigo": "SUB-FAC-GALV26-200100",
    "nome": "Chapa Aço Galvanizado nº 26 (0,50mm — Revestimento/Caixa 2,00 x 1,00 m)",
    "categoria": "fachadas_acm",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 0.5,
    "peso_kg": 7.9,
    "unidade_compra": "chapa",
    "custo_unitario_est": 108
  },
  {
    "codigo": "SUB-FAC-INOX304-200100",
    "nome": "Chapa Aço Inox 304 Escovado/Polido 0,8mm (2,00 x 1,00 m)",
    "categoria": "fachadas_acm",
    "formato_tipo": "chapa",
    "largura_mm": 2000,
    "altura_mm": 1000,
    "espessura_mm": 0.8,
    "peso_kg": 12.6,
    "unidade_compra": "chapa",
    "custo_unitario_est": 520
  },
  {
    "codigo": "SUB-MET-1515-C20",
    "nome": "Metalon Galvanizado 15x15mm Chapa #20 (0,90mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 15,
    "altura_mm": 6000,
    "espessura_mm": 0.9,
    "peso_kg": 2.4,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 34
  },
  {
    "codigo": "SUB-FAC-METALON2020",
    "nome": "Metalon Galvanizado 20x20mm Chapa #18 (1,20mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 20,
    "altura_mm": 6000,
    "espessura_mm": 1.2,
    "peso_kg": 4.5,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 54
  },
  {
    "codigo": "SUB-FAC-METALON3020",
    "nome": "Metalon Galvanizado 30x20mm Chapa #18 (1,20mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 30,
    "altura_mm": 6000,
    "espessura_mm": 1.2,
    "peso_kg": 5.6,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 68
  },
  {
    "codigo": "SUB-MET-2525-C18",
    "nome": "Metalon Galvanizado 25x25mm Chapa #18 (1,20mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 25,
    "altura_mm": 6000,
    "espessura_mm": 1.2,
    "peso_kg": 5.6,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 66
  },
  {
    "codigo": "SUB-MET-3030-C18",
    "nome": "Metalon Galvanizado 30x30mm Chapa #18 (1,20mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 30,
    "altura_mm": 6000,
    "espessura_mm": 1.2,
    "peso_kg": 6.8,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 79
  },
  {
    "codigo": "SUB-MET-4020-C18",
    "nome": "Metalon Galvanizado 40x20mm Chapa #18 (1,20mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 40,
    "altura_mm": 6000,
    "espessura_mm": 1.2,
    "peso_kg": 6.8,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 82
  },
  {
    "codigo": "SUB-MET-4040-C16",
    "nome": "Metalon Galvanizado 40x40mm Chapa #16 (1,50mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 40,
    "altura_mm": 6000,
    "espessura_mm": 1.5,
    "peso_kg": 11.2,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 124
  },
  {
    "codigo": "SUB-MET-5030-C16",
    "nome": "Metalon Galvanizado 50x30mm Chapa #16 (1,50mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 50,
    "altura_mm": 6000,
    "espessura_mm": 1.5,
    "peso_kg": 11.2,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 128
  },
  {
    "codigo": "SUB-MET-5050-C14",
    "nome": "Metalon Galvanizado 50x50mm Chapa #14 (1,90mm — Totem/Pilar Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 50,
    "altura_mm": 6000,
    "espessura_mm": 1.9,
    "peso_kg": 17.8,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 189
  },
  {
    "codigo": "SUB-MET-CANTONEIRA-1POL",
    "nome": "Cantoneira Aço L 1\" x 1/8\" (25x25mm — Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 25,
    "altura_mm": 6000,
    "espessura_mm": 3.17,
    "peso_kg": 6.9,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 64
  },
  {
    "codigo": "SUB-MET-ALUM-PERFIL-U",
    "nome": "Perfil Alumínio U 25x25mm Natural/Anodizado (Barra 6m)",
    "categoria": "perfis_metalon",
    "formato_tipo": "barra",
    "largura_mm": 25,
    "altura_mm": 6000,
    "espessura_mm": 1.5,
    "peso_kg": 2.1,
    "unidade_compra": "barra",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 6,
    "custo_unitario_est": 74
  },
  {
    "codigo": "SUB-PLS-PVCRIG030-6696",
    "nome": "Plástico PVC Rígido Cristal / Branco 0,30mm Folha (66x96 cm)",
    "categoria": "plastico_rigido",
    "formato_tipo": "folha",
    "largura_mm": 660,
    "altura_mm": 960,
    "espessura_mm": 0.3,
    "unidade_compra": "folha",
    "custo_unitario_est": 4.8
  },
  {
    "codigo": "SUB-PLS-PVCRIG050-BOB",
    "nome": "Plástico PVC Rígido Cristal / Branco 0,50mm Bobina 1,22m",
    "categoria": "plastico_rigido",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.5,
    "unidade_compra": "m2",
    "custo_unitario_est": 19.8
  },
  {
    "codigo": "SUB-PLS-PETG075-BOB",
    "nome": "Plástico PETG Cristal Virgem 0,75mm Bobina 1,22m",
    "categoria": "plastico_rigido",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.75,
    "unidade_compra": "m2",
    "custo_unitario_est": 70.5
  },
  {
    "codigo": "SUB-VIN-IMPRIMAX-DIGI",
    "nome": "Adesivo Vinil Imprimax DigiMax Branco Brilho/Fosco 0,08mm (1,22/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 8.9
  },
  {
    "codigo": "SUB-VIN-TRANSP",
    "nome": "Adesivo Vinil Transparente Brilho/Fosco Digital 0,08mm (1,22/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 9.8
  },
  {
    "codigo": "SUB-VIN-PERFURADO",
    "nome": "Adesivo Vinil Perfurado (One Way Vision) 0,14mm (1,37/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1370,
    "altura_mm": 0,
    "espessura_mm": 0.14,
    "unidade_compra": "m2",
    "custo_unitario_est": 16.5
  },
  {
    "codigo": "SUB-VIN-JATEADO",
    "nome": "Adesivo Vinil Jateado (Vidros/Divisórias) 0,08mm (1,22m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 15.8
  },
  {
    "codigo": "SUB-VIN-BLACKOUT",
    "nome": "Adesivo Vinil Blackout (Fundo Cinza/Preto Bloqueio) 0,10mm (1,22/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.1,
    "unidade_compra": "m2",
    "custo_unitario_est": 12.4
  },
  {
    "codigo": "SUB-VIN-REFLETIVO",
    "nome": "Adesivo Vinil Refletivo Grau Técnico Sinalização (1,22m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.12,
    "unidade_compra": "m2",
    "custo_unitario_est": 38
  },
  {
    "codigo": "SUB-VIN-ELETROSTATICO",
    "nome": "Adesivo Vinil Eletrostático Sem Cola (Branco/Transparente 1,22m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.15,
    "unidade_compra": "m2",
    "custo_unitario_est": 21.5
  },
  {
    "codigo": "SUB-VIN-IMPRIMAX-GOLD",
    "nome": "Adesivo Vinil Imprimax Gold Max Colorido Recorte 0,08mm (1,22m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 14.5
  },
  {
    "codigo": "SUB-VIN-ALLTAK-COLOR",
    "nome": "Adesivo Vinil Alltak Color Recorte Colorido (1,22m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 12.8
  },
  {
    "codigo": "SUB-VIN-ALLTAK-WRAP",
    "nome": "Adesivo Vinil Alltak Auto Wrap Branco Moldável Airflow (1,38m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1380,
    "altura_mm": 0,
    "espessura_mm": 0.1,
    "unidade_compra": "m2",
    "custo_unitario_est": 24.5
  },
  {
    "codigo": "SUB-VIN-ORACAL651",
    "nome": "Adesivo Vinil Oracal 651 Colorido Recorte Orafol (1,26m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1260,
    "altura_mm": 0,
    "espessura_mm": 0.075,
    "unidade_compra": "m2",
    "custo_unitario_est": 21
  },
  {
    "codigo": "SUB-VIN-AVERY-MPI3000",
    "nome": "Adesivo Vinil Avery Dennison MPI 3000 Branco Digital (1,22/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 11.9
  },
  {
    "codigo": "SUB-VIN-3M-IJ35",
    "nome": "Adesivo Vinil 3M Scotchcal IJ35 Polimérico Branco (1,22/1,52m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 1220,
    "altura_mm": 0,
    "espessura_mm": 0.08,
    "unidade_compra": "m2",
    "custo_unitario_est": 22.5
  },
  {
    "codigo": "SUB-VIN-MANTA-MAG04",
    "nome": "Manta Magnética 0,4mm / 0,8mm (Imã de Geladeira / Carro 0,62m)",
    "categoria": "adesivo_vinil",
    "formato_tipo": "bobina",
    "largura_mm": 620,
    "altura_mm": 0,
    "espessura_mm": 0.4,
    "unidade_compra": "m2",
    "custo_unitario_est": 34
  },
  {
    "codigo": "SUB-LONA-280G",
    "nome": "Lona Frontlit 280g Promocional (Bobina 1,02 / 1,40 / 1,60 / 3,20m)",
    "categoria": "lonas_banners",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 50000,
    "gramatura_g": 280,
    "unidade_compra": "m2",
    "custo_unitario_est": 8.4
  },
  {
    "codigo": "SUB-LONA-340G",
    "nome": "Lona Frontlit 340g Brilho/Fosca (Bobina 1,02 / 1,40 / 1,60 / 2,20 / 3,20m)",
    "categoria": "lonas_banners",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 50000,
    "gramatura_g": 340,
    "unidade_compra": "m2",
    "custo_unitario_est": 9.8
  },
  {
    "codigo": "SUB-LONA-440G",
    "nome": "Lona Frontlit 440g Brilho/Fosca (Bobina 1,02 / 1,40 / 1,60 / 2,20 / 2,50 / 3,20m)",
    "categoria": "lonas_banners",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 50000,
    "gramatura_g": 440,
    "unidade_compra": "m2",
    "custo_unitario_est": 11.5
  },
  {
    "codigo": "SUB-LONA-BACKLIGHT440",
    "nome": "Lona Backlight Translúcida 440g / 510g Luminosos (1,60 / 3,20m)",
    "categoria": "lona",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 0,
    "gramatura_g": 440,
    "unidade_compra": "m2",
    "custo_unitario_est": 16.9
  },
  {
    "codigo": "SUB-LONA-DUPLAFACE",
    "nome": "Lona Blockout Dupla Face 440g (Bobina 1,60m)",
    "categoria": "lona",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 0,
    "gramatura_g": 440,
    "unidade_compra": "m2",
    "custo_unitario_est": 19.5
  },
  {
    "codigo": "SUB-LONA-MESH",
    "nome": "Lona Perfurada Mesh / Ortofone 350g Fachadas c/ Vento (1,60 / 3,20m)",
    "categoria": "lona",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 0,
    "gramatura_g": 350,
    "unidade_compra": "m2",
    "custo_unitario_est": 18.2
  },
  {
    "codigo": "SUB-BOB-DTF-TEXTIL",
    "nome": "Filme PET DTF Têxtil 60cm (Bobina 100m)",
    "categoria": "bobina_especial",
    "formato_tipo": "bobina",
    "largura_mm": 600,
    "altura_mm": 0,
    "espessura_mm": 0.075,
    "unidade_compra": "m2",
    "custo_unitario_est": 6.8
  },
  {
    "codigo": "SUB-BOB-DTF-UV-A",
    "nome": "Filme DTF UV Filme A 60cm (Bobina 100m)",
    "categoria": "bobina_especial",
    "formato_tipo": "bobina",
    "largura_mm": 600,
    "altura_mm": 0,
    "espessura_mm": 0.1,
    "unidade_compra": "m2",
    "custo_unitario_est": 8.9
  },
  {
    "codigo": "SUB-BOB-BACKLIGHTPET",
    "nome": "Filme Backlight PET Translúcido (Duratrans 1,27m)",
    "categoria": "bobina_especial",
    "formato_tipo": "bobina",
    "largura_mm": 1270,
    "altura_mm": 0,
    "espessura_mm": 0.18,
    "unidade_compra": "m2",
    "custo_unitario_est": 24
  },
  {
    "codigo": "SUB-TEC-OXFORD",
    "nome": "Tecido Oxford / Microfibra Poliéster 1,50m (Sublimação / Bandeiras)",
    "categoria": "tecido",
    "formato_tipo": "bobina",
    "largura_mm": 1500,
    "altura_mm": 0,
    "gramatura_g": 160,
    "unidade_compra": "m2",
    "custo_unitario_est": 12.5
  },
  {
    "codigo": "SUB-TEC-HELANCA",
    "nome": "Tecido Malha Helanca Tensionada 1,60m (Backdrops / Windbanner)",
    "categoria": "tecido",
    "formato_tipo": "bobina",
    "largura_mm": 1600,
    "altura_mm": 0,
    "gramatura_g": 135,
    "unidade_compra": "m2",
    "custo_unitario_est": 15.8
  },
  {
    "codigo": "SUB-TEC-CANVAS",
    "nome": "Tecido Canvas Algodão / Poliéster 380g (Quadros 1,52m)",
    "categoria": "tecidos_sublimacao",
    "formato_tipo": "bobina",
    "largura_mm": 1520,
    "altura_mm": 50000,
    "gramatura_g": 380,
    "unidade_compra": "m2",
    "custo_unitario_est": 29.9
  },
  {
    "codigo": "SUB-TIN-ECOSOLV-1L",
    "nome": "Tinta Eco-Solvente CMYK (Frasco 1 Litro — DX5/DX7/XP600/i3200)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "litro",
    "unidade_consumo": "ml",
    "fator_conversao": 1000,
    "custo_unitario_est": 145,
    "regras_calculo_json": {
      "tecnologia_tinta": "Eco-Solvente",
      "cor_tinta": "CMYK",
      "volume_embalagem": 1000,
      "unidade_embalagem": "mL",
      "rendimento_m2_litro": 70
    }
  },
  {
    "codigo": "SUB-TIN-UVLED-1L",
    "nome": "Tinta UV LED Flexível/Rígida CMYK (Frasco 1 Litro)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "litro",
    "unidade_consumo": "ml",
    "fator_conversao": 1000,
    "custo_unitario_est": 290,
    "regras_calculo_json": {
      "tecnologia_tinta": "UV LED",
      "cor_tinta": "CMYK",
      "volume_embalagem": 1000,
      "unidade_embalagem": "mL",
      "rendimento_m2_litro": 65
    }
  },
  {
    "codigo": "SUB-TIN-UVBRANCO-1L",
    "nome": "Tinta UV LED Branca (White) Alta Cobertura (Frasco 1 Litro)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "litro",
    "unidade_consumo": "ml",
    "fator_conversao": 1000,
    "custo_unitario_est": 340,
    "regras_calculo_json": {
      "tecnologia_tinta": "UV LED",
      "cor_tinta": "Branco (W)",
      "volume_embalagem": 1000,
      "unidade_embalagem": "mL",
      "rendimento_m2_litro": 45
    }
  },
  {
    "codigo": "SUB-TIN-SUBLIM-1L",
    "nome": "Tinta Sublimática Alta Densidade (Frasco 1 Litro)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "litro",
    "unidade_consumo": "ml",
    "fator_conversao": 1000,
    "custo_unitario_est": 115,
    "regras_calculo_json": {
      "tecnologia_tinta": "Sublimática",
      "cor_tinta": "CMYK",
      "volume_embalagem": 1000,
      "unidade_embalagem": "mL",
      "rendimento_m2_litro": 85
    }
  },
  {
    "codigo": "SUB-TIN-FLUSH-1L",
    "nome": "Solvente de Limpeza (Flush) p/ Cabeças Eco-Solvente / UV (1 Litro)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "litro",
    "unidade_consumo": "ml",
    "fator_conversao": 1000,
    "custo_unitario_est": 78,
    "regras_calculo_json": {
      "tecnologia_tinta": "Solvente Limpeza",
      "cor_tinta": "Incolor",
      "volume_embalagem": 1000,
      "unidade_embalagem": "mL",
      "rendimento_m2_litro": 0
    }
  },
  {
    "codigo": "SUB-TIN-TONER-LASER",
    "nome": "Toner Laser Produção Digital CMYK (Cartucho Alta Capacidade)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "cartucho",
    "unidade_consumo": "unidade",
    "fator_conversao": 1,
    "custo_unitario_est": 320,
    "regras_calculo_json": {
      "tecnologia_tinta": "Toner Laser",
      "cor_tinta": "CMYK",
      "volume_embalagem": 1,
      "unidade_embalagem": "un",
      "rendimento_paginas_un": 25000
    }
  },
  {
    "codigo": "SUB-TIN-OFFSET-1KG",
    "nome": "Tinta Offset Escala Europa CMYK (Lata 1 kg)",
    "categoria": "tintas_quimicos",
    "formato_tipo": "liquido",
    "largura_mm": 0,
    "altura_mm": 0,
    "peso_kg": 1,
    "unidade_compra": "kg",
    "unidade_consumo": "kg",
    "fator_conversao": 1,
    "custo_unitario_est": 68,
    "regras_calculo_json": {
      "tecnologia_tinta": "Offset",
      "cor_tinta": "CMYK",
      "volume_embalagem": 1,
      "unidade_embalagem": "kg",
      "rendimento_m2_litro": 120
    }
  },
  {
    "codigo": "SUB-LED-MODULO-IP67",
    "nome": "Módulo LED Injetado IP67 3 Lentes 12V 1,5W Branco Frio 6500K",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "unidade",
    "unidade_consumo": "unidade",
    "fator_conversao": 1,
    "custo_unitario_est": 2.9,
    "regras_calculo_json": {
      "subtipo_acessorio": "Módulo LED IP67",
      "especificacao_tecnica": "12V • 1,5W • 3 Lentes • 6500K"
    }
  },
  {
    "codigo": "SUB-LED-FONTE-12V20A",
    "nome": "Fonte Chaveada Colmeia / Slim IP67 12V 20A (240W)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "unidade",
    "unidade_consumo": "unidade",
    "fator_conversao": 1,
    "custo_unitario_est": 89,
    "regras_calculo_json": {
      "subtipo_acessorio": "Fonte Chaveada 12V",
      "especificacao_tecnica": "12V • 20A • 240W • IP67"
    }
  },
  {
    "codigo": "SUB-ACE-FITA-VHB19",
    "nome": "Fita Dupla Face Acrílica Estrutural VHB 19mm x 20m (Rolo)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "rolo",
    "unidade_consumo": "metro_linear",
    "fator_conversao": 20,
    "custo_unitario_est": 56,
    "regras_calculo_json": {
      "subtipo_acessorio": "Fita Dupla Face VHB",
      "especificacao_tecnica": "19mm × 20m • Massa Acrílica"
    }
  },
  {
    "codigo": "SUB-ACE-SILICONE-PU40",
    "nome": "Selante / Cola PU 40 Estrutural p/ ACM e Fachadas (Tubo 400g)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "tubo",
    "unidade_consumo": "unidade",
    "fator_conversao": 1,
    "custo_unitario_est": 26,
    "regras_calculo_json": {
      "subtipo_acessorio": "Silicone / Cola PU",
      "especificacao_tecnica": "Tubo 400g • Preto / Cinza / Branco"
    }
  },
  {
    "codigo": "SUB-ACE-ILHOS-N0-MIL",
    "nome": "Ilhós Latonado / Niquelado nº 0 para Lona (Milheiro = 1.000 un)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "milheiro",
    "unidade_consumo": "unidade",
    "fator_conversao": 1000,
    "custo_unitario_est": 82,
    "regras_calculo_json": {
      "subtipo_acessorio": "Ilhós",
      "especificacao_tecnica": "Nº 0 • 10mm • Caixa c/ 1.000 un"
    }
  },
  {
    "codigo": "SUB-ACE-KIT-BASTAO-BANNER",
    "nome": "Kit Acabamento Banner (Bastão Madeira + Ponteiras + Cordão)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "unidade",
    "unidade_consumo": "unidade",
    "fator_conversao": 1,
    "custo_unitario_est": 4.2,
    "regras_calculo_json": {
      "subtipo_acessorio": "Bastão / Ponteira / Cordão",
      "especificacao_tecnica": "Kit por banner (topo + base)"
    }
  },
  {
    "codigo": "SUB-ACE-REBITE-POP412",
    "nome": "Rebite Pop Alumínio 4,0x12mm p/ ACM / Metalon (Cento = 100 un)",
    "categoria": "led_acessorios",
    "formato_tipo": "unidade",
    "largura_mm": 0,
    "altura_mm": 0,
    "unidade_compra": "cento",
    "unidade_consumo": "unidade",
    "fator_conversao": 100,
    "custo_unitario_est": 18,
    "regras_calculo_json": {
      "subtipo_acessorio": "Rebite / Parafuso / Fixação",
      "especificacao_tecnica": "4,0×12mm • Pacote c/ 100 un"
    }
  }
];

export const MG_PRESETS_ACABAMENTOS: MgAcabamentoPreset[] = [
  {
    "codigo": "ACB-BOPP-BRILHO",
    "nome": "Laminação BOPP Brilho 25 micras",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 10,
    "custo_insumo_unitario_est": 1.65,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-BOPP-FOSCO",
    "nome": "Laminação BOPP Fosco Matte 25 micras",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 10,
    "custo_insumo_unitario_est": 1.8,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-BOPP-SOFTTOUCH",
    "nome": "Laminação BOPP Soft Touch / Veludo 30 micras",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 12,
    "custo_insumo_unitario_est": 6.8,
    "velocidade_hora": 150,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-BOPP-HOLO-CONFETE",
    "nome": "Laminação BOPP Holográfico Confete / Dots",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 10,
    "custo_insumo_unitario_est": 4.6,
    "velocidade_hora": 160,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-BOPP-HOLO-CAQUINHOS",
    "nome": "Laminação BOPP Holográfico Caquinhos / Pedras 3D",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 10,
    "custo_insumo_unitario_est": 4.75,
    "velocidade_hora": 160,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-BOPP-HOLO-ESTRELAS",
    "nome": "Laminação BOPP Holográfico Estrelas / Arco-Íris / Gliter",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 10,
    "custo_insumo_unitario_est": 4.9,
    "velocidade_hora": 160,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-PLAST-POLASEAL",
    "nome": "Plastificação Polaseal 0,05 / 0,07mm (Cardápios / Crachás)",
    "categoria": "bopp",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "unidade",
    "setup_min": 5,
    "custo_insumo_unitario_est": 1.45,
    "velocidade_hora": 90,
    "custo_hora_rkw_est": 26
  },
  {
    "codigo": "ACB-LAM-FRIO-VINIL",
    "nome": "Laminação a Frio Vinil Transparente Brilho/Fosco (Proteção UV CV)",
    "categoria": "laminacao_cv",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 8,
    "custo_insumo_unitario_est": 7.9,
    "velocidade_hora": 35,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-LAM-PISO-ANTIDERRAP",
    "nome": "Laminação de Piso Antiderrapante Texturizada (CV)",
    "categoria": "laminacao_cv",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 8,
    "custo_insumo_unitario_est": 18.5,
    "velocidade_hora": 30,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-VERNIZ-UV-TOTAL",
    "nome": "Verniz UV Total Brilho / Fosco (Grande Tiragem)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "m2",
    "setup_min": 20,
    "custo_insumo_unitario_est": 1.15,
    "velocidade_hora": 600,
    "custo_hora_rkw_est": 68
  },
  {
    "codigo": "ACB-VERNIZ-UV-LOCAL",
    "nome": "Verniz UV Localizado / Reserva (Serigrafia / Cilíndrica)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "m2",
    "setup_min": 35,
    "custo_insumo_unitario_est": 2.4,
    "velocidade_hora": 350,
    "custo_hora_rkw_est": 68
  },
  {
    "codigo": "ACB-VERNIZ-UV-3D-DIG",
    "nome": "Verniz UV Localizado Digital 3D / Alto Relevo (Pequena Tiragem)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "folha",
    "setup_min": 10,
    "custo_insumo_unitario_est": 1.85,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 65
  },
  {
    "codigo": "ACB-VERNIZ-BASEAGUA",
    "nome": "Verniz Base Água Protetor em Linha (Offset Grande Tiragem)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0.45,
    "velocidade_hora": 1200,
    "custo_hora_rkw_est": 45
  },
  {
    "codigo": "ACB-FOIL-OURO",
    "nome": "Hot Stamping Foil Ouro Brilho / Fosco",
    "categoria": "foil_hotstamping",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 10.8,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-FOIL-PRATA",
    "nome": "Hot Stamping Foil Prata Brilho / Fosco",
    "categoria": "foil_hotstamping",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 10.5,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-FOIL-ROSEGOLD",
    "nome": "Hot Stamping Foil Rose Gold / Cobre",
    "categoria": "foil_hotstamping",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 11.9,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-FOIL-COLORIDO",
    "nome": "Hot Stamping Foil Colorido (Vermelho, Azul, Verde, Pink, Roxo)",
    "categoria": "foil_hotstamping",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 12.2,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-FOIL-HOLOGRAFICO",
    "nome": "Hot Stamping Foil Holográfico Arco-Íris",
    "categoria": "foil_hotstamping",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 15,
    "custo_insumo_unitario_est": 13.5,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-RELEVO-SECO",
    "nome": "Relevo Seco (Alto / Baixo Relevo c/ Clichê)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "folha",
    "setup_min": 30,
    "custo_insumo_unitario_est": 0.12,
    "velocidade_hora": 700,
    "custo_hora_rkw_est": 45
  },
  {
    "codigo": "ACB-RELEVO-AMERICANO",
    "nome": "Relevo Americano / Termografia (Cartões / Convites)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "folha",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0.45,
    "velocidade_hora": 250,
    "custo_hora_rkw_est": 35
  },
  {
    "codigo": "ACB-EMPASTAMENTO",
    "nome": "Empastamento / Acoplamento (Papel + Holler / Cartão Duplo)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 20,
    "custo_insumo_unitario_est": 3.8,
    "velocidade_hora": 60,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-PINTURA-BORDA",
    "nome": "Pintura de Borda / Lateral (Cartões Luxo / Livros)",
    "categoria": "verniz_enobrecimento",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "unidade",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0.18,
    "velocidade_hora": 400,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-REFILE-GUILHOTINA",
    "nome": "Refile Reto em Guilhotina (4 lados)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "folha",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0.005,
    "velocidade_hora": 3500,
    "custo_hora_rkw_est": 36
  },
  {
    "codigo": "ACB-DOBRA-SIMPLES",
    "nome": "Dobra Simples (1 Dobra — Manual ou Dobradeira)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 10,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 4000,
    "custo_hora_rkw_est": 42
  },
  {
    "codigo": "ACB-DOBRA-MULTIPLA",
    "nome": "Dobra Dupla / Sanfona / Carteira / Janela (2+ Dobras)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 3000,
    "custo_hora_rkw_est": 46
  },
  {
    "codigo": "ACB-VINCO-AUTO",
    "nome": "Vinco Reto (Vincadeira Automática — Evita Quebra de Toner/Tinta)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 1800,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-CV-DIGITAL",
    "nome": "Corte e Vinco Digital sem Faca (Caixas / Pastas / Tags — Pequena Tiragem)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "folha",
    "setup_min": 8,
    "custo_insumo_unitario_est": 0.08,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 36
  },
  {
    "codigo": "ACB-CV-FACA",
    "nome": "Corte e Vinco Tradicional com Faca (Batida/Cilíndrica — Grande Tiragem)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "folha",
    "setup_min": 25,
    "custo_insumo_unitario_est": 0.02,
    "velocidade_hora": 1200,
    "custo_hora_rkw_est": 55
  },
  {
    "codigo": "ACB-MEIO-CORTE",
    "nome": "Meio-Corte / Kiss-Cut (Cartelas de Adesivos / Rótulos)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "ambos",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 6,
    "custo_insumo_unitario_est": 0.15,
    "velocidade_hora": 16,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-SERRILHA-PICOTE",
    "nome": "Serrilha / Picote (Talões, Ingressos, Rifas, Cupons)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "folha",
    "setup_min": 6,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 1800,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-CANTO-ARREDONDADO",
    "nome": "Canto Arredondado (4 Cantos — Cartões / Cardápios / Tags)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 2500,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-FURO-REDONDO",
    "nome": "Furo Redondo (Tags, Calendários, Folhinhas)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 3000,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-FURO-OVOIDE",
    "nome": "Furo Ovóide / Jacaré (Crachás / Credenciais)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0,
    "velocidade_hora": 1200,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-NUMERACAO",
    "nome": "Numeração Sequencial / Dado Variável (Ingressos, Rifas, Talões)",
    "categoria": "corte_dobra_vinco",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 10,
    "custo_insumo_unitario_est": 0.01,
    "velocidade_hora": 3000,
    "custo_hora_rkw_est": 32
  },
  {
    "codigo": "ACB-COLAGEM-CAIXA",
    "nome": "Colagem Lateral / Fundo Automático (Caixas, Cartuchos, Envelopes)",
    "categoria": "embalagem_montagem",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 20,
    "custo_insumo_unitario_est": 0.04,
    "velocidade_hora": 1200,
    "custo_hora_rkw_est": 45
  },
  {
    "codigo": "ACB-BOLSA-PASTA",
    "nome": "Colagem de Bolsa Interna (Pastas Comerciais)",
    "categoria": "embalagem_montagem",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 10,
    "custo_insumo_unitario_est": 0.12,
    "velocidade_hora": 250,
    "custo_hora_rkw_est": 26
  },
  {
    "codigo": "ACB-JANELA-ACETATO",
    "nome": "Aplicação de Janela de Acetato / PVC Transparente (Embalagens)",
    "categoria": "embalagem_montagem",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0.28,
    "velocidade_hora": 220,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-GRAMPO-CANOA",
    "nome": "Dobra + Grampo Canoa (2 Grampos — Revistas / Catálogos)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 12,
    "custo_insumo_unitario_est": 0.05,
    "velocidade_hora": 1000,
    "custo_hora_rkw_est": 42
  },
  {
    "codigo": "ACB-BLOCAGEM-COLA",
    "nome": "Blocagem / Colagem Simples com Capa/Contracapa (Talões / Blocos)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 10,
    "custo_insumo_unitario_est": 0.18,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 26
  },
  {
    "codigo": "ACB-LOMBADA-HOTMELT",
    "nome": "Encadernação Lombada Quadrada Hotmelt EVA (Livros / Catálogos)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 15,
    "custo_insumo_unitario_est": 0.45,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 38
  },
  {
    "codigo": "ACB-LOMBADA-PUR",
    "nome": "Encadernação Lombada Quadrada Cola PUR (Alta Resistência)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 25,
    "custo_insumo_unitario_est": 0.75,
    "velocidade_hora": 450,
    "custo_hora_rkw_est": 68
  },
  {
    "codigo": "ACB-COSTURA-LOMBADA",
    "nome": "Costura de Cadernos + Lombada Quadrada (Livros Grande Tiragem)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "grande",
    "unidade_calculo": "unidade",
    "setup_min": 40,
    "custo_insumo_unitario_est": 1.35,
    "velocidade_hora": 600,
    "custo_hora_rkw_est": 85
  },
  {
    "codigo": "ACB-CAPA-DURA",
    "nome": "Encadernação Capa Dura (Papelão Holler + Revestimento + Guarda)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 25,
    "custo_insumo_unitario_est": 4.9,
    "velocidade_hora": 45,
    "custo_hora_rkw_est": 42
  },
  {
    "codigo": "ACB-ESPIRAL",
    "nome": "Encadernação Espiral Plástico (Apostilas / Cadernos)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "unidade",
    "setup_min": 5,
    "custo_insumo_unitario_est": 1.2,
    "velocidade_hora": 55,
    "custo_hora_rkw_est": 26
  },
  {
    "codigo": "ACB-WIREO",
    "nome": "Encadernação Wire-o Metálico Duplo Anel (Agendas / Calendários)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 8,
    "custo_insumo_unitario_est": 2.15,
    "velocidade_hora": 50,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-ELASTICO-CADERNO",
    "nome": "Aplicação de Elástico Chato + Ilhós (Cadernos / Agendas / Pastas)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0.65,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-PARAFUSO-CARDAPIO",
    "nome": "Parafuso / Pino Metálico de Encadernação (Cardápios / Catálogos)",
    "categoria": "encadernacao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "pequena",
    "unidade_calculo": "unidade",
    "setup_min": 5,
    "custo_insumo_unitario_est": 1.4,
    "velocidade_hora": 100,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-ILHOS-LONA-FERRO",
    "nome": "Ilhós Ferro Niquelado / Latonado nº 0 (Lona 10mm)",
    "categoria": "ilhos",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.045,
    "velocidade_hora": 400,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-ILHOS-LONA-ALUM",
    "nome": "Ilhós Alumínio Antiferrugem nº 0 / nº 51 (Lona Externa)",
    "categoria": "ilhos",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.075,
    "velocidade_hora": 400,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-ILHOS-PAPEL-54",
    "nome": "Ilhós Alumínio Papel nº 54 (Tags, Pastas, Calendários 4,5mm)",
    "categoria": "ilhos",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.035,
    "velocidade_hora": 500,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-PONTEIRA-PLAST",
    "nome": "Ponteira Plástica Acetato / Colorida para Cordão de Sacola",
    "categoria": "ponteira",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.04,
    "velocidade_hora": 600,
    "custo_hora_rkw_est": 22
  },
  {
    "codigo": "ACB-CORDAO-NYLON4",
    "nome": "Cordão Poliéster/Nylon Roliço 4mm (Alça de Sacola)",
    "categoria": "cordao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.38,
    "velocidade_hora": 300,
    "custo_hora_rkw_est": 22
  },
  {
    "codigo": "ACB-CORDAO-PRONTO-PAR",
    "nome": "Par de Cordão Pronto c/ Ponteira 40cm (Sacola)",
    "categoria": "cordao",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "par",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.42,
    "velocidade_hora": 250,
    "custo_hora_rkw_est": 22
  },
  {
    "codigo": "ACB-CV-BAINHA-SOLDA",
    "nome": "Bainha / Dobra de Borda com Solda Eletrônica ou Cola (Lonas/Faixas)",
    "categoria": "acabamento_lona",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0.45,
    "velocidade_hora": 45,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-CV-REFORCO-CORDA",
    "nome": "Reforço de Borda com Corda Interna (Lonas Grandes / Fachadas)",
    "categoria": "acabamento_lona",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 5,
    "custo_insumo_unitario_est": 1.1,
    "velocidade_hora": 35,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-CV-BASTAO-BANNER",
    "nome": "Acabamento Banner (Bastão Madeira/Alumínio + Ponteiras + Cordão)",
    "categoria": "acabamento_lona",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 4,
    "custo_insumo_unitario_est": 4.8,
    "velocidade_hora": 30,
    "custo_hora_rkw_est": 26
  },
  {
    "codigo": "ACB-CV-BOLSA-TUBO",
    "nome": "Bolsa / Passador de Tubo para Backdrop / Faixa",
    "categoria": "acabamento_lona",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0.6,
    "velocidade_hora": 40,
    "custo_hora_rkw_est": 30
  },
  {
    "codigo": "ACB-CV-DEPILACAO-MASCARA",
    "nome": "Depilação de Vinil Recortado + Aplicação de Máscara de Transferência",
    "categoria": "acabamento_adesivo",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 5,
    "custo_insumo_unitario_est": 6.5,
    "velocidade_hora": 8,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-CV-ADESIVACAO-CHAPA",
    "nome": "Aplicação / Adesivação de Vinil em Chapa (PVC, PS, ACM, Acrílico)",
    "categoria": "acabamento_adesivo",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 5,
    "custo_insumo_unitario_est": 0.5,
    "velocidade_hora": 12,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-CV-ENVELOPAMENTO",
    "nome": "Aplicação / Envelopamento em Campo (Vitrine, Parede, Veículo)",
    "categoria": "instalacao_cv",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 30,
    "custo_insumo_unitario_est": 2.5,
    "velocidade_hora": 5,
    "custo_hora_rkw_est": 65
  },
  {
    "codigo": "ACB-CV-USINAGEM-ACM",
    "nome": "Usinagem, Dobra e Montagem de Bandeja ACM (Fachadas / Totens)",
    "categoria": "fachada_letra",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 20,
    "custo_insumo_unitario_est": 14,
    "velocidade_hora": 4,
    "custo_hora_rkw_est": 62
  },
  {
    "codigo": "ACB-CV-SERRALHERIA",
    "nome": "Estrutura Metálica Metalon (Corte, Solda, Esmeril e Primer)",
    "categoria": "fachada_letra",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 20,
    "custo_insumo_unitario_est": 4.5,
    "velocidade_hora": 8,
    "custo_hora_rkw_est": 68
  },
  {
    "codigo": "ACB-CV-LETRA-CAIXA",
    "nome": "Montagem de Letra-Caixa (Acrílico / PVC / Galvanizado / Inox)",
    "categoria": "fachada_letra",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 15,
    "custo_insumo_unitario_est": 12,
    "velocidade_hora": 3,
    "custo_hora_rkw_est": 58
  },
  {
    "codigo": "ACB-CV-LED-LUMINOSO",
    "nome": "Instalação Elétrica Módulos LED 12V + Fonte Blindada (Luminosos)",
    "categoria": "fachada_letra",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "m2",
    "setup_min": 20,
    "custo_insumo_unitario_est": 68,
    "velocidade_hora": 2.5,
    "custo_hora_rkw_est": 58
  },
  {
    "codigo": "ACB-CV-DOBRA-ACRILICO",
    "nome": "Dobra Térmica / Polimento / Colagem de Acrílico (Displays / Urnas)",
    "categoria": "fachada_letra",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 10,
    "custo_insumo_unitario_est": 2.2,
    "velocidade_hora": 18,
    "custo_hora_rkw_est": 36
  },
  {
    "codigo": "ACB-CV-INSTALACAO-CAMPO",
    "nome": "Instalação em Campo / Altura (Equipe + Deslocamento + Fixação)",
    "categoria": "instalacao_cv",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "hora",
    "setup_min": 30,
    "custo_insumo_unitario_est": 15,
    "velocidade_hora": 1,
    "custo_hora_rkw_est": 145
  },
  {
    "codigo": "ACB-FITA-DF-PAPEL12",
    "nome": "Fita Dupla Face Papel Fina 12mm (Envelopes / Pastas / Caixas)",
    "categoria": "fita_dupla_face",
    "tipo_aplicacao": "grafico",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 3,
    "custo_insumo_unitario_est": 0.22,
    "velocidade_hora": 250,
    "custo_hora_rkw_est": 22
  },
  {
    "codigo": "ACB-FITA-DF-ESPUMA19",
    "nome": "Fita Dupla Face Espuma 19mm (Comunicação Visual Placas Leves)",
    "categoria": "fita_dupla_face",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 3,
    "custo_insumo_unitario_est": 1.15,
    "velocidade_hora": 200,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-FITA-DF-VHB19",
    "nome": "Fita Dupla Face Massa Acrílica VHB 19mm (ACM / Acrílico / Letras)",
    "categoria": "fita_dupla_face",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "metro_linear",
    "setup_min": 3,
    "custo_insumo_unitario_est": 3.6,
    "velocidade_hora": 180,
    "custo_hora_rkw_est": 24
  },
  {
    "codigo": "ACB-PARAF-AUTOBROC",
    "nome": "Parafuso Autobrocante Cabeça Lentilha 4,2x13mm",
    "categoria": "parafuso",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 2,
    "custo_insumo_unitario_est": 0.14,
    "velocidade_hora": 300,
    "custo_hora_rkw_est": 28
  },
  {
    "codigo": "ACB-PARAF-BUCHAS6",
    "nome": "Conjunto Parafuso Philips + Bucha S6/S8 Instalação",
    "categoria": "parafuso",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 2,
    "custo_insumo_unitario_est": 0.35,
    "velocidade_hora": 120,
    "custo_hora_rkw_est": 35
  },
  {
    "codigo": "ACB-PROLONG-INOX",
    "nome": "Prolongador / Espaçador Aço Inox 19x25mm (Placas Acrílico/Vidro)",
    "categoria": "parafuso",
    "tipo_aplicacao": "comunicacao_visual",
    "escala_tiragem": "ambas",
    "unidade_calculo": "unidade",
    "setup_min": 3,
    "custo_insumo_unitario_est": 4.8,
    "velocidade_hora": 100,
    "custo_hora_rkw_est": 35
  }
];

export const MG_PRESETS_PRODUTOS: MgProdutoPreset[] = [
  {
    "codigo": "PRD-001",
    "categoria": "grafico",
    "nome": "Panfleto / Folder Comercial",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": true,
    "margem_padrao_pct": 35,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Formato A4 / A5 (Couchê 150g–170g)",
        "aplicacao": "grafico",
        "largura_mm": 210,
        "altura_mm": 297,
        "cores": "4x4",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PAP-COUCHE170-6696",
        "substrato_nome": "Papel Couché Brilho/Fosco 170g Nacional (66x96 cm)",
        "observacoes": "Respeitar sentido da fibra quando houver 1 ou 2 dobras."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-REFILE-GUILHOTINA",
        "nome": "Refile Reto em Guilhotina (4 lados)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-VINCO-AUTO",
        "nome": "Vinco Reto (Vincadeira Automática — Evita Quebra de Toner/Tinta)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-BOPP-FOSCO",
        "nome": "Laminação BOPP Fosco Matte 25 micras",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-002",
    "categoria": "grafico",
    "nome": "Cartão de Visita Premium",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 42,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "90 × 50 mm (Couchê 300g)",
        "aplicacao": "grafico",
        "largura_mm": 90,
        "altura_mm": 50,
        "cores": "4x4",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PAP-COUCHE300-6696",
        "substrato_nome": "Papel Couché Brilho/Fosco 300g Nacional (66x96 cm)",
        "observacoes": "Alta margem em pequenas/médias tiragens com BOPP e UV localizado."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-BOPP-FOSCO",
        "nome": "Laminação BOPP Fosco Matte 25 micras",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-VERNIZ-UV-LOCAL",
        "nome": "Verniz UV Localizado / Reserva (Serigrafia / Cilíndrica)",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-REFILE-GUILHOTINA",
        "nome": "Refile Reto em Guilhotina (4 lados)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-003",
    "categoria": "editorial",
    "nome": "Catálogo / Revista Grampeada",
    "sangria_padrao_mm": 4,
    "exige_paginas": true,
    "exige_vias": false,
    "trava_fibra": true,
    "margem_padrao_pct": 32,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Capa Couchê 250g + Miolo Couchê 150g",
        "aplicacao": "editorial",
        "largura_mm": 210,
        "altura_mm": 297,
        "cores": "4x4",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PAP-COUCHE150-6696",
        "substrato_nome": "Papel Couché Brilho/Fosco 150g Nacional (66x96 cm)",
        "observacoes": "Multiplanos no orçamento: Capa separada do Miolo (múltiplo de 4 páginas)."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-BOPP-BRILHO",
        "nome": "Laminação BOPP Brilho 25 micras",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-GRAMPO-CANOA",
        "nome": "Dobra + Grampo Canoa (2 Grampos — Revistas / Catálogos)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-REFILE-GUILHOTINA",
        "nome": "Refile Reto em Guilhotina (4 lados)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-004",
    "categoria": "grafico",
    "nome": "Talão / Bloco Pedido Autocopiativo",
    "sangria_padrao_mm": 2,
    "exige_paginas": false,
    "exige_vias": true,
    "trava_fibra": true,
    "margem_padrao_pct": 35,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Bloco 148 × 210 mm (2 ou 3 vias)",
        "aplicacao": "grafico",
        "largura_mm": 148,
        "altura_mm": 210,
        "cores": "1x0",
        "familia_maquina": "offset",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-OFF-GTO52",
        "maquina_nome": "Heidelberg GTO 52 (Offset 1/4 Folha)",
        "substrato_codigo": "SUB-PAP-OFFSET75-6696",
        "substrato_nome": "Papel Offset Alta Alvura 75g Nacional (66x96 cm)",
        "observacoes": "Calcular folhas por número de vias e jogos por bloco."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-NUMERACAO",
        "nome": "Numeração Sequencial / Dado Variável (Ingressos, Rifas, Talões)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-SERRILHA-PICOTE",
        "nome": "Serrilha / Picote (Talões, Ingressos, Rifas, Cupons)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-REFILE-GUILHOTINA",
        "nome": "Refile Reto em Guilhotina (4 lados)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-005",
    "categoria": "comunicacao_visual",
    "nome": "Banner / Faixa em Lona 440g",
    "sangria_padrao_mm": 50,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 40,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Plotagem Eco-Solvente / UV Rolo",
        "aplicacao": "comunicacao_visual",
        "largura_mm": 1000,
        "altura_mm": 1500,
        "cores": "4x0",
        "familia_maquina": "grande_formato",
        "familia_substrato": "bobinas_vinis",
        "maquina_codigo": "MAQ-PLT-MIMAKICJV150",
        "maquina_nome": "Mimaki CJV150-160 / JV100-160 (Plotter Eco-Solvente 1,60m)",
        "substrato_codigo": "SUB-LONA-440G",
        "substrato_nome": "Lona Frontlit 440g Brilho/Fosca (Bobina 1,60 / 3,20m)",
        "observacoes": "Sangria/sobra técnica de 20 mm para solda e bainha reforçada."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-BAINHA-SOLDA",
        "nome": "Bainha / Dobra de Borda com Solda Eletrônica ou Cola (Lonas/Faixas)",
        "unidade_calculo": "metro_linear",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-ILHOS-LONA-ALUM",
        "nome": "Ilhós Alumínio Antiferrugem nº 0 / nº 51 (Lona Externa)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-006",
    "categoria": "comunicacao_visual",
    "nome": "Adesivo Vinil Print & Cut",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 45,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Vinil Brilho / Fosco c/ Recorte Eletrônico",
        "aplicacao": "comunicacao_visual",
        "largura_mm": 100,
        "altura_mm": 100,
        "cores": "4x0",
        "familia_maquina": "grande_formato",
        "familia_substrato": "bobinas_vinis",
        "maquina_codigo": "MAQ-PLT-MIMAKICJV150",
        "maquina_nome": "Mimaki CJV150-160 / JV100-160 (Plotter Eco-Solvente 1,60m)",
        "substrato_codigo": "SUB-VIN-IMPRIMAX-DIGI",
        "substrato_nome": "Adesivo Vinil Imprimax DigiMax Branco Brilho/Fosco 0,08mm (1,22/1,52m)",
        "observacoes": "Nesting por largura útil da boca da plotter menos margem de roletes."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-MEIO-CORTE",
        "nome": "Meio-Corte / Kiss-Cut (Cartelas de Adesivos / Rótulos)",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-BOPP-FOSCO",
        "nome": "Laminação BOPP Fosco Matte 25 micras",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-007",
    "categoria": "comunicacao_visual",
    "nome": "Placa Sinalização PVC / PS Rígido",
    "sangria_padrao_mm": 5,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 40,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Adesivada + Corte CNC / Estilete",
        "aplicacao": "comunicacao_visual",
        "largura_mm": 600,
        "altura_mm": 400,
        "cores": "4x0",
        "familia_maquina": "router_cnc",
        "familia_substrato": "chapas_rigidas",
        "maquina_codigo": "MAQ-CNC-ROUTER1325",
        "maquina_nome": "Router CNC 1325 (Mesa Usinagem 1,30 x 2,50 m)",
        "substrato_codigo": "SUB-CHP-PVC3-244122",
        "substrato_nome": "Chapa PVC Expandido Branco 3mm (2,44 x 1,22 m)",
        "observacoes": "Considera kerf de fresa e aproveitamento com banco de retalhos."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-ADESIVACAO-CHAPA",
        "nome": "Aplicação / Adesivação de Vinil em Chapa (PVC, PS, ACM, Acrílico)",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-FITA-DF-VHB19",
        "nome": "Fita Dupla Face Massa Acrílica VHB 19mm (ACM / Acrílico / Letras)",
        "unidade_calculo": "metro_linear",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-INSTALACAO-CAMPO",
        "nome": "Instalação em Campo / Altura (Equipe + Deslocamento + Fixação)",
        "unidade_calculo": "hora",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ativo": true
  },
  {
    "codigo": "PRD-008",
    "categoria": "fachada",
    "nome": "Fachada em ACM c/ Letra-Caixa",
    "sangria_padrao_mm": 40,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 38,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Estrutura Metalon + Bandeja ACM + Acrílico/LED",
        "aplicacao": "fachada",
        "largura_mm": 4000,
        "altura_mm": 1200,
        "cores": "sem_impressao",
        "familia_maquina": "router_cnc",
        "familia_substrato": "fachadas_metalon",
        "maquina_codigo": "MAQ-CNC-ROUTER1325",
        "maquina_nome": "Router CNC 1325 (Mesa Usinagem 1,30 x 2,50 m)",
        "substrato_codigo": "SUB-CHP-ACM3-500122",
        "substrato_nome": "Chapa ACM 3mm Lâmina 0,21mm (5,00 x 1,22 m)",
        "observacoes": "Sangria 40 mm para dobra de aba bandeja ACM V-Groove e cálculo linear de metalon."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-USINAGEM-ACM",
        "nome": "Usinagem, Dobra e Montagem de Bandeja ACM (Fachadas / Totens)",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-LETRA-CAIXA",
        "nome": "Montagem de Letra-Caixa (Acrílico / PVC / Galvanizado / Inox)",
        "unidade_calculo": "metro_linear",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-INSTALACAO-CAMPO",
        "nome": "Instalação em Campo / Altura (Equipe + Deslocamento + Fixação)",
        "unidade_calculo": "hora",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "76109000",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-009",
    "categoria": "grafico",
    "nome": "Cartão de Visita Padrão (4×0 / 4×4 Couchê 300g)",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 42,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "90 × 50 mm (Couchê 300g Econômico)",
        "aplicacao": "grafico",
        "largura_mm": 90,
        "altura_mm": 50,
        "cores": "4x4",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PAP-COUCHE300-6696",
        "substrato_nome": "Papel Couché Brilho/Fosco 300g Nacional (66x96 cm)",
        "observacoes": "Cartão tradicional com refile reto de 4 lados sem laminação."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-REFILE-GUILHOTINA",
        "nome": "Refile Reto em Guilhotina (4 lados)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "49111090",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-010",
    "categoria": "grafico",
    "nome": "Adesivo Papel / Etiqueta Cortada (SRA3 Meio-Corte)",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 45,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Adesivo Couchê 180g c/ Meio-Corte",
        "aplicacao": "grafico",
        "largura_mm": 50,
        "altura_mm": 50,
        "cores": "4x0",
        "familia_maquina": "digital_folha",
        "familia_substrato": "adesivos",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PAP-ADESIVO-6696",
        "substrato_nome": "Papel Adesivo Couché Brilho/Fosco 180g (66x96 cm)",
        "observacoes": "Rótulos e etiquetas promocionais em cartela com meio-corte."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-MEIO-CORTE",
        "nome": "Meio-Corte / Kiss-Cut (Cartelas de Adesivos / Rótulos)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "48211000",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-011",
    "categoria": "grafico",
    "nome": "Crachá PVC + Cordão Personalizado",
    "sangria_padrao_mm": 3,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 48,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Crachá PVC 0,30mm (54 × 86 mm)",
        "aplicacao": "grafico",
        "largura_mm": 54,
        "altura_mm": 86,
        "cores": "4x4",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-VERSANT180",
        "maquina_nome": "Xerox Versant 180 / 280 Press (Digital Produção)",
        "substrato_codigo": "SUB-PLS-PVCRIG030-6696",
        "substrato_nome": "Plástico PVC Rígido Cristal / Branco 0,30mm Folha (66x96 cm)",
        "observacoes": "Identificação funcional com furo ovóide para jacaré/cordão."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CANTO-ARREDONDADO",
        "nome": "Canto Arredondado (4 Cantos — Cartões / Cardápios / Tags)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-FURO-OVOIDE",
        "nome": "Furo Ovóide / Jacaré (Crachás / Credenciais)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "39269090",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-012",
    "categoria": "grafico",
    "nome": "Envelope Comercial / Saco A4 Personalizado",
    "sangria_padrao_mm": 5,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": true,
    "margem_padrao_pct": 36,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Planificação Envelope Saco (Offset 90g)",
        "aplicacao": "grafico",
        "largura_mm": 240,
        "altura_mm": 340,
        "cores": "4x0",
        "familia_maquina": "offset_plana",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-OFF-GTO52",
        "maquina_nome": "Heidelberg GTO 52 (Offset 1/4 Folha)",
        "substrato_codigo": "SUB-PAP-OFFSET90-6696",
        "substrato_nome": "Papel Offset Alta Alvura 90g Nacional (66x96 cm)",
        "observacoes": "Envelope com faca/vinco e colagem lateral."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-FACA",
        "nome": "Corte e Vinco Tradicional com Faca (Batida/Cilíndrica — Grande Tiragem)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-COLAGEM-CAIXA",
        "nome": "Colagem Lateral / Fundo Automático (Caixas, Cartuchos, Envelopes)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "48171000",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-013",
    "categoria": "grafico",
    "nome": "Sacola Personalizada Couchê / Kraft c/ Alça",
    "sangria_padrao_mm": 5,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": true,
    "margem_padrao_pct": 40,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Sacola Papel Kraft / Couchê 200g (Média)",
        "aplicacao": "grafico",
        "largura_mm": 320,
        "altura_mm": 420,
        "cores": "4x0",
        "familia_maquina": "offset_plana",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-OFF-SM74",
        "maquina_nome": "Heidelberg Speedmaster SM 74 (Offset Meia-Folha)",
        "substrato_codigo": "SUB-PAP-KRAFT200-6696",
        "substrato_nome": "Papel Kraft Natural Pardo 200g (66x96 cm)",
        "observacoes": "Sacola montada com fundo colado, ilhós e cordão nylon."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-FACA",
        "nome": "Corte e Vinco Tradicional com Faca (Batida/Cilíndrica — Grande Tiragem)",
        "unidade_calculo": "folha",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-COLAGEM-CAIXA",
        "nome": "Colagem Lateral / Fundo Automático (Caixas, Cartuchos, Envelopes)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CORDAO-PRONTO-PAR",
        "nome": "Par de Cordão Pronto c/ Ponteira 40cm (Sacola)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "48194000",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-014",
    "categoria": "fachada",
    "nome": "Cavalete / Totem Promoção (Metalon + Lona/PVC)",
    "sangria_padrao_mm": 40,
    "exige_paginas": false,
    "exige_vias": false,
    "trava_fibra": false,
    "margem_padrao_pct": 42,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Cavalete Dupla Face (70 × 100 cm) c/ Metalon",
        "aplicacao": "fachada",
        "largura_mm": 700,
        "altura_mm": 1000,
        "cores": "4x0",
        "familia_maquina": "plotter_solvente",
        "familia_substrato": "lonas",
        "maquina_codigo": "MAQ-SOLV-CJV150",
        "maquina_nome": "Mimaki CJV150-160 / JV100-160 (Plotter Eco-Solvente 1,60m)",
        "substrato_codigo": "SUB-LONA-440G",
        "substrato_nome": "Lona Frontlit 440g Brilho/Fosca (Bobina 1,60 / 3,20m)",
        "observacoes": "Estrutura soldada Metalon + lona tensionada frente/verso."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-SERRALHERIA",
        "nome": "Estrutura Metálica Metalon (Corte, Solda, Esmeril e Primer)",
        "unidade_calculo": "metro_linear",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-CV-BAINHA-SOLDA",
        "nome": "Bainha / Dobra de Borda com Solda Eletrônica ou Cola (Lonas/Faixas)",
        "unidade_calculo": "metro_linear",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "94032000",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  },
  {
    "codigo": "PRD-015",
    "categoria": "grafico",
    "nome": "Apostila / Caderno Espiral Wire-o",
    "sangria_padrao_mm": 3,
    "exige_paginas": true,
    "exige_vias": false,
    "trava_fibra": true,
    "margem_padrao_pct": 38,
    "impostos_padrao_pct": null,
    "planos_padrao_json": [
      {
        "nome": "Miolo Offset 75g + Capa Couchê 300g",
        "aplicacao": "grafico",
        "largura_mm": 210,
        "altura_mm": 297,
        "cores": "1x1",
        "familia_maquina": "digital_folha",
        "familia_substrato": "papeis",
        "maquina_codigo": "MAQ-DIG-KONICA6120PB",
        "maquina_nome": "Konica Minolta AccurioPress 6120 / 6136 (Monocromática P&B Livros/Apostilas)",
        "substrato_codigo": "SUB-PAP-OFFSET75-6696",
        "substrato_nome": "Papel Offset Alta Alvura 75g Nacional (66x96 cm)",
        "observacoes": "Apostila/caderno paginado furação espiral ou Wire-o."
      }
    ],
    "acabamentos_comuns_json": [
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-WIREO",
        "nome": "Encadernação Wire-o Metálico Duplo Anel (Agendas / Calendários)",
        "unidade_calculo": "unidade",
        "custo_manual": 0,
        "fornecedor_obs": ""
      },
      {
        "tipo": "cadastrado",
        "acabamento_codigo": "ACB-BOPP-FOSCO",
        "nome": "Laminação BOPP Fosco Matte 25 micras",
        "unidade_calculo": "m2",
        "custo_manual": 0,
        "fornecedor_obs": ""
      }
    ],
    "ncm_padrao": "49019900",
    "cfop_padrao": "5101",
    "codigo_servico_municipal": "13.05",
    "ativo": true
  }
];


export const MG_CATALOGO_PRESETS_ROWS: MgCatalogoPresetRow[] = [
  ...MG_PRESETS_MAQUINAS.map((m) => ({
    codigo: m.codigo,
    entidade: "maquina" as const,
    categoria: m.categoria,
    nome: m.nome,
    tags_busca: [m.codigo, m.categoria, m.nome, m.tipo_alimentacao].join(" ").toLowerCase(),
    payload_json: { ...m },
  })),
  ...MG_PRESETS_SUBSTRATOS.map((s) => ({
    codigo: s.codigo,
    entidade: "substrato" as const,
    categoria: s.categoria,
    nome: s.nome,
    tags_busca: [s.codigo, s.categoria, s.nome, s.formato_tipo].join(" ").toLowerCase(),
    payload_json: { ...s },
  })),
  ...MG_PRESETS_ACABAMENTOS.map((a) => ({
    codigo: a.codigo,
    entidade: "acabamento" as const,
    categoria: a.categoria,
    nome: a.nome,
    tags_busca: [a.codigo, a.categoria, a.nome, a.tipo_aplicacao].join(" ").toLowerCase(),
    payload_json: { ...a },
  })),
  ...MG_PRESETS_PRODUTOS.map((p) => ({
    codigo: p.codigo,
    entidade: "produto" as const,
    categoria: p.categoria,
    nome: p.nome,
    tags_busca: [p.codigo, p.categoria, p.nome, ...(p.planos_padrao_json.map((pl) => pl.familia_maquina))].join(" ").toLowerCase(),
    payload_json: { ...p },
  })),
];
