export type MachineFamilyId =
  | "offset"
  | "digital_folha"
  | "grande_formato"
  | "plotter_recorte"
  | "laminadora"
  | "guilhotina_dobradeira"
  | "router_cnc"
  | "laser"
  | "acabamento_equip";

export type SubstrateFamilyId =
  | "papeis"
  | "vinis_adesivos"
  | "lonas_banners"
  | "chapas_rigidas"
  | "fachadas_acm"
  | "perfis_metalon"
  | "madeiras"
  | "tecidos_sublimacao"
  | "tintas_quimicos"
  | "led_acessorios";

export type SubstrateFormatTipo =
  | "folha"
  | "bobina"
  | "chapa"
  | "barra"
  | "liquido"
  | "unidade";

export const SUBSTRATE_FORMAT_OPTIONS: ReadonlyArray<{
  value: SubstrateFormatTipo;
  label: string;
  shortLabel: string;
}> = [
  { value: "folha", label: "Folha Plana (Papel / Cartão)", shortLabel: "Folha" },
  { value: "bobina", label: "Bobina / Rolo Contínuo (Vinil / Lona / Tecido)", shortLabel: "Bobina" },
  { value: "chapa", label: "Chapa Rígida (ACM / PVC / PS / Acrílico / MDF)", shortLabel: "Chapa" },
  { value: "barra", label: "Barra / Perfil Linear (Metalon / Alumínio 6m)", shortLabel: "Barra" },
  { value: "liquido", label: "Líquido / Tinta / Frasco / Kg", shortLabel: "Líquido/Tinta" },
  { value: "unidade", label: "Unidade / Peça / Kit (LED / Fonte / Ilhós)", shortLabel: "Unidade" },
];

export function toImpositionFormatTipo(
  formato: string | null | undefined,
): "folha" | "chapa" | "bobina" {
  if (formato === "bobina") return "bobina";
  if (formato === "chapa") return "chapa";
  return "folha";
}

export interface FamilyMeta<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
}

export const MACHINE_FAMILIES: ReadonlyArray<FamilyMeta<MachineFamilyId>> = [
  {
    id: "offset",
    label: "Offset & Flexografia",
    shortLabel: "Offset",
    description: "Plana 1/4, meia-folha, folha inteira; chapas, tinta kg, pinça e lavagem.",
  },
  {
    id: "digital_folha",
    label: "Digital Folha",
    shortLabel: "Digital Folha",
    description: "Produção laser/inkjet, cliques P&B e cor, formato banner e duplex.",
  },
  {
    id: "grande_formato",
    label: "Grande Formato (Plotter / UV / DTF)",
    shortLabel: "Grande Formato",
    description: "Plotters rolo, flatbed UV híbrida, sublimação e DTF; tinta/m² e branco.",
  },
  {
    id: "plotter_recorte",
    label: "Plotter de Recorte",
    shortLabel: "Plotter Recorte",
    description: "Boca de corte, margem de roletes, sensor óptico ARMS e lâmina.",
  },
  {
    id: "laminadora",
    label: "Laminadora",
    shortLabel: "Laminadora",
    description: "BOPP quente, laminação fria CV, aquecimento e consumo linear.",
  },
  {
    id: "guilhotina_dobradeira",
    label: "Guilhotina & Dobradeira",
    shortLabel: "Guilhotina/Dobra",
    description: "Boca de corte, altura máxima de pilha (mm), bolsas e programação.",
  },
  {
    id: "router_cnc",
    label: "Router CNC",
    shortLabel: "Router CNC",
    description: "Mesa X×Y, curso Z, diâmetro de fresa (kerf), espessura e spindle/h.",
  },
  {
    id: "laser",
    label: "Laser CO2 / Fibra",
    shortLabel: "Laser CO2/Fibra",
    description: "Área útil, potência W, kerf do feixe, corte vs gravação.",
  },
  {
    id: "acabamento_equip",
    label: "Equipamentos de Acabamento & Corte/Vinco",
    shortLabel: "Acabamento / CV",
    description: "Corte e vinco (batida/digital), encadernação, solda lona, prensa e UV.",
  },
];

export const SUBSTRATE_FAMILIES: ReadonlyArray<FamilyMeta<SubstrateFamilyId>> = [
  {
    id: "papeis",
    label: "1. Papéis & Cartões (Offset / Digital)",
    shortLabel: "Papéis",
    description: "Couché, Offset, Supremo, Triplex, Kraft, Adesivos em folha e cartões.",
  },
  {
    id: "vinis_adesivos",
    label: "2. Vinis Adesivos, Filmes & Laminações",
    shortLabel: "Vinis / Filmes",
    description: "Vinil monomérico, polimérico, cast, perfurado, jateado, BOPP e filmes DTF.",
  },
  {
    id: "lonas_banners",
    label: "3. Lonas, Banners & Telas",
    shortLabel: "Lonas / Banners",
    description: "Lonas Frontlight 280g–510g, Backlight, Blockout dupla face e Mesh perfurada.",
  },
  {
    id: "chapas_rigidas",
    label: "4. Chapas Rígidas (PVC, PS, Acrílico, Policarbonato)",
    shortLabel: "Chapas Rígidas",
    description: "PVC Expandido, PS, Acrílico Cast/Extrusado e Policarbonato para CNC/Laser/UV.",
  },
  {
    id: "fachadas_acm",
    label: "5. Fachadas & Revestimentos (ACM & Chapas Metálicas)",
    shortLabel: "Fachadas / ACM",
    description: "Chapas ACM 3–4mm (0,21/0,30mm), Chapa Galvanizada #24/#26, Inox e Alumínio.",
  },
  {
    id: "perfis_metalon",
    label: "6. Perfis & Estruturas Metálicas (Metalon, Aço & Alumínio)",
    shortLabel: "Metalon / Perfis",
    description: "Barras de 6m de Metalon (15×15 a 50×50), chapas #14–#20, cantoneiras e perfis.",
  },
  {
    id: "madeiras",
    label: "7. Madeiras & Derivados (MDF, Compensado, Pinus)",
    shortLabel: "Madeiras / MDF",
    description: "MDF cru ou revestido, compensado naval e pinus para Router CNC e Laser CO2.",
  },
  {
    id: "tecidos_sublimacao",
    label: "8. Tecidos, Canvas & Sublimação",
    shortLabel: "Tecidos / Canvas",
    description: "Oxford, Helanca, Microfibra, Flag, Canvas e tecidos blackout em rolo.",
  },
  {
    id: "tintas_quimicos",
    label: "9. Tintas, Toners & Químicos de Impressão",
    shortLabel: "Tintas / Químicos",
    description: "Tintas Eco-Solvente, UV, Sublimática, Offset, Toners Laser, Flush e Vernizes.",
  },
  {
    id: "led_acessorios",
    label: "10. LED, Elétrica, Fixação & Acessórios",
    shortLabel: "LED / Acessórios",
    description: "Módulos LED IP67, Fontes 12V, Fita VHB, Silicone PU, Ilhós, Rebites e Bastões.",
  },
];

const RAW_TO_MACHINE_FAMILY: Record<string, MachineFamilyId> = {
  offset_plana: "offset",
  flexografica: "offset",
  offset: "offset",
  digital_producao: "digital_folha",
  digital_office_prod: "digital_folha",
  digital_folha: "digital_folha",
  plotter_ecosolvente: "grande_formato",
  plotter_latex: "grande_formato",
  plotter_uv_rolo: "grande_formato",
  plotter_solvente: "grande_formato",
  flatbed_uv: "grande_formato",
  dtf_textil: "grande_formato",
  dtf_uv: "grande_formato",
  plotter_sublimatica: "grande_formato",
  grande_formato: "grande_formato",
  plotter_recorte: "plotter_recorte",
  laminadora: "laminadora",
  guilhotina_dobradeira: "guilhotina_dobradeira",
  router_cnc: "router_cnc",
  router_laser: "laser",
  laser: "laser",
  corte_vinco_digital: "acabamento_equip",
  corte_vinco_batida: "acabamento_equip",
  acabamento_editorial: "acabamento_equip",
  acabamento_enobrecimento: "acabamento_equip",
  acabamento_embalagem: "acabamento_equip",
  acabamento_cv: "acabamento_equip",
  acabamento_textil: "acabamento_equip",
  acabamento_equip: "acabamento_equip",
};

const RAW_TO_SUBSTRATE_FAMILY: Record<string, SubstrateFamilyId> = {
  papel_nacional: "papeis",
  papel_importado: "papeis",
  plastico_rigido: "papeis",
  papeis: "papeis",
  adesivo_vinil: "vinis_adesivos",
  bobina_especial: "vinis_adesivos",
  bobinas_vinis: "vinis_adesivos",
  vinis_adesivos: "vinis_adesivos",
  lona: "lonas_banners",
  lonas_banners: "lonas_banners",
  chapa_pvc: "chapas_rigidas",
  chapa_ps: "chapas_rigidas",
  chapa_acrilico: "chapas_rigidas",
  chapas_rigidas: "chapas_rigidas",
  chapa_acm: "fachadas_acm",
  fachada_metal: "fachadas_acm",
  fachadas_metalon: "fachadas_acm",
  fachadas_acm: "fachadas_acm",
  perfis_metalon: "perfis_metalon",
  metalon: "perfis_metalon",
  chapa_mdf: "madeiras",
  madeiras: "madeiras",
  tecido: "tecidos_sublimacao",
  tecidos_outros: "tecidos_sublimacao",
  tecidos_sublimacao: "tecidos_sublimacao",
  tintas_quimicos: "tintas_quimicos",
  tinta: "tintas_quimicos",
  led_acessorios: "led_acessorios",
  acessorios: "led_acessorios",
};

export const FINISH_CATEGORY_LABELS: Record<string, string> = {
  corte_guilhotina: "Corte / Guilhotina",
  laminacao_bopp: "Laminação / BOPP",
  dobra_vinco_encadernacao: "Dobra / Vinco / Encadernação",
  plotter_router_laser: "Plotter / Router / Laser",
  comunicacao_visual: "Comunicação Visual",
  instalacao_terceiros: "Instalação / Embalagem / Terceiros",
  bopp: "Laminação BOPP / Prolan",
  laminacao_cv: "Laminação Fria CV",
  verniz_enobrecimento: "Verniz Total / Localizado",
  foil_hotstamping: "Hot Stamping / Relevo",
  corte_dobra_vinco: "Corte, Vinco, Refile & Dobra",
  embalagem_montagem: "Colagem & Montagem Embalagem",
  encadernacao: "Encadernação & Grampo",
  ilhos: "Ilhós",
  ponteira: "Ponteiras",
  cordao: "Cordão / Alça",
  acabamento_lona: "Bainha, Solda & Reforço Lona",
  acabamento_adesivo: "Depilação & Máscara Vinil",
  instalacao_cv: "Instalação em Campo",
  fachada_letra: "Fachada ACM & Letras-Caixa",
  fita_dupla_face: "Fita Dupla Face",
  parafuso: "Fixação & Parafusos",
  terceirizado: "Serviços Terceirizados (Externos)",
  personalizado: "Processo Personalizado",
};

export function resolveMachineFamily(rawCategoria: string): MachineFamilyId {
  return RAW_TO_MACHINE_FAMILY[rawCategoria] ?? "acabamento_equip";
}

export function inferMachineGroup(categoria: string): "impressao" | "acabamento" | "corte_cnc" {
  const fam = resolveMachineFamily(categoria);
  if (fam === "laminadora" || fam === "guilhotina_dobradeira" || fam === "acabamento_equip") {
    return "acabamento";
  }
  if (fam === "router_cnc" || fam === "laser") {
    return "corte_cnc";
  }
  return "impressao";
}

export function inferDefaultMediaTypes(tipoAlimentacao: string, categoria: string): string[] {
  const fam = resolveMachineFamily(categoria);
  if (tipoAlimentacao === "bobina_rolo") return ["bobina"];
  if (tipoAlimentacao === "mesa_rigida" || tipoAlimentacao === "corte_cnc") {
    return fam === "grande_formato" ? ["chapa", "bobina"] : ["chapa"];
  }
  return ["folha"];
}

export function buildDefaultSpeedProfiles(params: {
  familia: MachineFamilyId;
  velocidadeNominal: number;
  unidadeVelocidade: string;
}) {
  const v = Math.max(1, params.velocidadeNominal || 1);
  if (params.familia === "grande_formato") {
    return [
      {
        id: "rapido_720",
        label: "720 DPI • Rápido (4 passadas)",
        velocidade_nominal: v,
        unidade_velocidade: params.unidadeVelocidade,
        padrao: true,
      },
      {
        id: "qualidade_1080",
        label: "1080 DPI • Alta Qualidade (6–8 passadas)",
        velocidade_nominal: Math.max(1, Math.round(v * 0.65 * 10) / 10),
        unidade_velocidade: params.unidadeVelocidade,
        padrao: false,
      },
    ];
  }
  if (params.familia === "digital_folha") {
    return [
      {
        id: "padrao_leve",
        label: "Papel Leve / Normal (até 170g)",
        velocidade_nominal: v,
        unidade_velocidade: params.unidadeVelocidade,
        padrao: true,
      },
      {
        id: "grosso_fusao",
        label: "Papel Grosso / Alta Gramatura (+200g)",
        velocidade_nominal: Math.max(1, Math.round(v * 0.65)),
        unidade_velocidade: params.unidadeVelocidade,
        padrao: false,
      },
    ];
  }
  return [];
}

export function resolveSubstrateFamily(
  rawCategoria: string,
  nomeOpcional?: string,
  formatoTipoOpcional?: string,
): SubstrateFamilyId {
  const raw = (rawCategoria || "").trim();
  const nome = (nomeOpcional || "").toLowerCase();
  const fmt = (formatoTipoOpcional || "").toLowerCase();

  if (
    raw === "perfis_metalon" ||
    fmt === "barra" ||
    ((raw === "fachada_metal" || raw === "fachadas_metalon" || raw === "fachadas_acm") &&
      /\b(metalon|tubo|perfil|cantoneira|barra)\b/i.test(nome))
  ) {
    return "perfis_metalon";
  }

  if (
    raw === "lonas_banners" ||
    raw === "lona" ||
    (raw === "bobinas_vinis" && /\b(lona|banner|mesh|ortofone|frontlit|frontlight|backlight|blockout)\b/i.test(nome))
  ) {
    return "lonas_banners";
  }

  if (
    raw === "tintas_quimicos" ||
    fmt === "liquido" ||
    (raw === "tecidos_outros" && /\b(tinta|toner|solvente|flush|verniz|primer)\b/i.test(nome))
  ) {
    return "tintas_quimicos";
  }

  if (
    raw === "led_acessorios" ||
    fmt === "unidade" ||
    (raw === "tecidos_outros" && /\b(led|fonte|ilhos|ilhós|rebite|parafuso|bastao|bastão|ponteira|vhb|silicone|cola)\b/i.test(nome))
  ) {
    return "led_acessorios";
  }

  return RAW_TO_SUBSTRATE_FAMILY[raw] ?? "tecidos_sublimacao";
}

export function getMachineFamilyMeta(categoria: string): FamilyMeta<MachineFamilyId> {
  const id = resolveMachineFamily(categoria);
  return MACHINE_FAMILIES.find((f) => f.id === id) ?? MACHINE_FAMILIES[MACHINE_FAMILIES.length - 1]!;
}

export function getSubstrateFamilyMeta(
  categoria: string,
  nomeOpcional?: string,
  formatoTipoOpcional?: string,
): FamilyMeta<SubstrateFamilyId> {
  const id = resolveSubstrateFamily(categoria, nomeOpcional, formatoTipoOpcional);
  return SUBSTRATE_FAMILIES.find((f) => f.id === id) ?? SUBSTRATE_FAMILIES[SUBSTRATE_FAMILIES.length - 1]!;
}

export function getFinishCategoryLabel(categoria: string): string {
  return FINISH_CATEGORY_LABELS[categoria] ?? categoria;
}

export function calcularDepreciacaoHora(
  valorEquipamento: number,
  valorResidual: number,
  vidaUtilMeses: number,
  horasMesReferencia: number
): number {
  const denom = Math.max(1, vidaUtilMeses) * Math.max(1, horasMesReferencia);
  const depreciavel = Math.max(0, valorEquipamento - valorResidual);
  return Math.round((depreciavel / denom) * 100) / 100;
}

export function mapPresetToMachinePayload(raw: Record<string, unknown>) {
  const fmtMax = Array.isArray(raw.formato_max_mm) ? raw.formato_max_mm : [330, 488];
  const fmtMin = Array.isArray(raw.formato_min_mm) ? raw.formato_min_mm : [0, 0];
  const familia = resolveMachineFamily(String(raw.categoria ?? ""));
  const feedRaw = String(raw.tipo_alimentacao ?? "folha_plana");
  const tipoAlimentacao: "folha_plana" | "bobina_rolo" | "mesa_rigida" | "corte_cnc" =
    feedRaw === "bobina_rolo" || feedRaw === "mesa_rigida" || feedRaw === "corte_cnc"
      ? feedRaw
      : feedRaw === "hibrida_rolo_chapa"
        ? "mesa_rigida"
        : "folha_plana";

  const rawCat = String(raw.categoria ?? "");
  const rawNameLower = String(raw.nome ?? "").toLowerCase();
  const coresRaw = Array.isArray(raw.cores) ? raw.cores.map((c) => String(c).toLowerCase()) : [];
  const modosRaw = Array.isArray(raw.modos_impressao) ? raw.modos_impressao.map((m) => String(m).toLowerCase()) : [];
  const insRaw = (typeof raw.custo_insumo_est === "object" && raw.custo_insumo_est !== null
    ? (raw.custo_insumo_est as Record<string, unknown>)
    : {});
  const onlyPbPreset =
    insRaw.somente_pb === true ||
    (coresRaw.length > 0 && !coresRaw.some((c) => c.includes("4") || c.includes("2") || c.includes("5") || c.includes("6") || c.includes("cmyk")));
  const paramsSpec: Record<string, unknown> = {
    categoria_original: rawCat || familia,
    capacidade_cor: onlyPbPreset ? "somente_pb" : familia === "offset" && coresRaw.some((c) => c.includes("5") || c.includes("6")) ? "multicor" : "cmyk",
  };
  if (Array.isArray(raw.formato_banner_mm)) {
    paramsSpec.formato_banner_mm = raw.formato_banner_mm;
    paramsSpec.aceita_banner = true;
    paramsSpec.banner_gramatura_max_g = Number(raw.banner_gramatura_max_g ?? 210);
  }
  if (raw.gramatura_min_g !== undefined) {
    paramsSpec.gramatura_min_g = raw.gramatura_min_g;
    paramsSpec.grmin = raw.gramatura_min_g;
  }
  if (raw.gramatura_max_g !== undefined) {
    paramsSpec.gramatura_max_g = raw.gramatura_max_g;
    paramsSpec.grmax = raw.gramatura_max_g;
  }
  if (familia === "digital_folha") {
    const hasDuplexAuto = modosRaw.includes("duplex_auto");
    paramsSpec.duplex_auto = hasDuplexAuto;
    paramsSpec.duplex_modo = hasDuplexAuto ? "auto_ate_gramatura" : "manual_2_passadas";
    if (hasDuplexAuto) {
      paramsSpec.duplex_gramatura_max_g = Number(raw.duplex_gramatura_max_g ?? 250);
    }
  }
  if (raw.espessura_max_mm !== undefined) paramsSpec.espessura_max_mm = raw.espessura_max_mm;
  if (raw.altura_pilha_mm !== undefined) paramsSpec.altura_pilha_mm = raw.altura_pilha_mm;
  if (raw.sensor_optico !== undefined) paramsSpec.sensor_optico = raw.sensor_optico;
  if (raw.exige_matriz_faca !== undefined) paramsSpec.exige_matriz_faca = raw.exige_matriz_faca;

  if (familia === "grande_formato") {
    if (rawCat === "flatbed_uv" || rawCat === "plotter_uv_rolo") paramsSpec.tipo_tinta = "UV LED";
    else if (rawCat === "plotter_latex") paramsSpec.tipo_tinta = "Látex Base Água";
    else if (rawCat === "plotter_solvente") paramsSpec.tipo_tinta = "Solvente Pesado";
    else if (rawCat === "plotter_sublimatica") paramsSpec.tipo_tinta = "Sublimação";
    else if (rawCat === "dtf_textil") paramsSpec.tipo_tinta = "DTF Têxtil";
    else if (rawCat === "dtf_uv") paramsSpec.tipo_tinta = "DTF UV";
    else paramsSpec.tipo_tinta = "Eco-Solvente";
    paramsSpec.recorte_integrado = rawNameLower.includes("cjv") || rawNameLower.includes("print") || rawNameLower.includes("recorte");
  } else if (familia === "laser") {
    paramsSpec.tipo_laser = rawNameLower.includes("fibra") ? "Fibra" : rawNameLower.includes("galvo") ? "UV Galvo" : "CO2";
  } else if (familia === "acabamento_equip") {
    const subtipoMap: Record<string, string> = {
      corte_vinco_digital: "Corte e Vinco Digital",
      corte_vinco_batida: "Corte e Vinco Batida (Faca)",
      acabamento_editorial: "Acabamento Editorial",
      acabamento_enobrecimento: "Enobrecimento / Verniz",
      acabamento_embalagem: "Embalagem / Coladeira",
      acabamento_cv: "Acabamento CV / Solda / Ilhós",
      acabamento_textil: "Prensa / Acabamento Têxtil",
    };
    paramsSpec.subtipo_equipamento = subtipoMap[rawCat] ?? "Acabamento";
  }

  const rkwEst = Number(raw.custo_hora_rkw_est ?? 80);
  const depEst = Number(raw.depreciacao_hora_est ?? 0);
  const velocidadeNominal = Number(raw.velocidade_nominal ?? 1000);
  const unidadeVelocidade = String(raw.unidade_velocidade ?? "fls/h");
  const grupoMaquina = inferMachineGroup(familia);
  const tiposMidia = inferDefaultMediaTypes(tipoAlimentacao, familia);
  const perfisVelocidade = buildDefaultSpeedProfiles({
    familia,
    velocidadeNominal,
    unidadeVelocidade,
  });

  return {
    preset_origem_codigo: typeof raw.codigo === "string" ? raw.codigo : null,
    rkw_centro_custo_id: null as string | null,
    nome: String(raw.nome ?? "Nova Máquina"),
    fabricante: "",
    modelo: "",
    categoria: familia,
    grupo_maquina: grupoMaquina,
    tipos_midia_json: tiposMidia,
    perfis_velocidade_json: perfisVelocidade,
    operador_tempo_integral: true,
    tipo_alimentacao: tipoAlimentacao,
    formato_max_w_mm: Number(fmtMax[0] ?? 0),
    formato_max_h_mm: Number(fmtMax[1] ?? 0),
    formato_min_w_mm: Number(fmtMin[0] ?? 0),
    formato_min_h_mm: Number(fmtMin[1] ?? 0),
    pinca_mm: Number(raw.pinca_mm ?? 0),
    contrapinca_mm: Number(raw.contrapinca_mm ?? 0),
    margem_lateral_mm: Number(raw.margem_lateral_mm ?? 0),
    kerf_mm: Number(raw.kerf_mm ?? 0),
    cores_suportadas_json: Array.isArray(raw.cores) ? raw.cores.map(String) : [],
    modos_impressao_json: Array.isArray(raw.modos_impressao) ? raw.modos_impressao.map(String) : [],
    tempo_acerto_min: Number(raw.tempo_acerto_min ?? 10),
    perda_acerto_fixa: Number(raw.perda_acerto_fixa ?? 0),
    perda_variavel_pct: Number(raw.perda_variavel_pct ?? 2),
    velocidade_nominal: Number(raw.velocidade_nominal ?? 1000),
    unidade_velocidade: String(raw.unidade_velocidade ?? "fls/h"),
    fator_eficiencia: 0.85,
    consumo_kwh: Number(raw.consumo_kwh ?? 2.2),
    valor_equipamento: Math.round(depEst * 60 * 160 * 1.1),
    valor_residual: Math.round(depEst * 60 * 160 * 0.1),
    vida_util_meses: 60,
    horas_mes_referencia: 160,
    depreciacao_hora: depEst,
    custo_hora_rkw_manual: rkwEst,
    custo_hora_rkw_efetivo: rkwEst,
    custo_insumo_json:
      typeof raw.custo_insumo_est === "object" && raw.custo_insumo_est !== null
        ? (raw.custo_insumo_est as Record<string, unknown>)
        : {},
    parametros_especificos_json: paramsSpec,
    ativo: true,
  };
}

export function mapPresetToSubstratePayload(raw: Record<string, unknown>) {
  const nome = String(raw.nome ?? "Novo Substrato");
  const fmtTipoRaw = String(raw.formato_tipo ?? "folha").toLowerCase();
  const formatoTipo: SubstrateFormatTipo =
    fmtTipoRaw === "chapa" ||
    fmtTipoRaw === "bobina" ||
    fmtTipoRaw === "barra" ||
    fmtTipoRaw === "liquido" ||
    fmtTipoRaw === "unidade"
      ? fmtTipoRaw
      : "folha";
  const familia = resolveSubstrateFamily(String(raw.categoria ?? ""), nome, formatoTipo);

  const defaultCompra =
    formatoTipo === "bobina"
      ? "rolo"
      : formatoTipo === "chapa"
        ? "chapa"
        : formatoTipo === "barra"
          ? "barra"
          : formatoTipo === "liquido"
            ? "litro"
            : formatoTipo === "unidade"
              ? "unidade"
              : "folha";

  const unidadeCompra = String(raw.unidade_compra ?? defaultCompra);
  const unidadeConsumo = String(
    raw.unidade_consumo ??
      (formatoTipo === "bobina"
        ? "m2"
        : formatoTipo === "chapa"
          ? "chapa"
          : formatoTipo === "barra"
            ? "metro_linear"
            : formatoTipo === "liquido"
              ? unidadeCompra === "kg"
                ? "kg"
                : unidadeCompra === "cartucho" || unidadeCompra === "unidade"
                  ? "unidade"
                  : "ml"
              : formatoTipo === "unidade"
                ? "unidade"
                : "folha"),
  );

  let wMm = Number(raw.largura_mm ?? (formatoTipo === "liquido" || formatoTipo === "unidade" ? 0 : 660));
  let hMm = Number(raw.altura_mm ?? 0);
  const regrasExtras: Record<string, unknown> =
    typeof raw.regras_calculo_json === "object" && raw.regras_calculo_json !== null
      ? { ...(raw.regras_calculo_json as Record<string, unknown>) }
      : {};

  // Normaliza barras de Metalon/Perfis: garante seção (A × B mm) e comprimento da barra (padrão 6000 mm)
  if (formatoTipo === "barra") {
    const compMm = Math.max(wMm, hMm, Number(regrasExtras.comprimento_barra_mm ?? 0)) || 6000;
    const matchSecao = /(\d{2,3})\s*[xX×]\s*(\d{2,3})/.exec(nome);
    const secW =
      Number(regrasExtras.secao_largura_mm ?? 0) ||
      (matchSecao ? Number(matchSecao[1]) : Math.min(wMm, hMm) || 20);
    const secH =
      Number(regrasExtras.secao_altura_mm ?? 0) ||
      (matchSecao ? Number(matchSecao[2]) : secW);
    wMm = secW;
    hMm = compMm;
    regrasExtras.secao_largura_mm = secW;
    regrasExtras.secao_altura_mm = secH;
    regrasExtras.comprimento_barra_mm = compMm;
  }

  let fatorConversao = Number(raw.fator_conversao ?? 0);
  if (!Number.isFinite(fatorConversao) || fatorConversao <= 0) {
    if (formatoTipo === "bobina" && unidadeCompra === "rolo" && wMm > 0 && hMm > 0) {
      fatorConversao = Math.round((wMm / 1000) * (hMm / 1000) * 100) / 100 || 1;
    } else if (formatoTipo === "barra" && unidadeCompra === "barra" && unidadeConsumo === "metro_linear") {
      fatorConversao = Math.round((hMm / 1000) * 100) / 100 || 6;
    } else if (formatoTipo === "liquido" && unidadeCompra === "litro" && unidadeConsumo === "ml") {
      fatorConversao = 1000;
    } else if (unidadeCompra === "milheiro") {
      fatorConversao = 1000;
    } else if (unidadeCompra === "cento") {
      fatorConversao = 100;
    } else if (unidadeCompra === "resma") {
      fatorConversao = 500;
    } else {
      fatorConversao = 1;
    }
  }

  return {
    preset_origem_codigo: typeof raw.codigo === "string" ? raw.codigo : null,
    nome,
    categoria: familia,
    origem: String(raw.categoria ?? "").includes("importado") ? "Importado" : "Nacional",
    formato_tipo: formatoTipo,
    largura_mm: wMm,
    altura_mm: hMm,
    gramatura_g: Number(raw.gramatura_g ?? 0),
    espessura_mm: Number(raw.espessura_mm ?? 0),
    peso_kg: Number(raw.peso_kg ?? 0),
    sentido_fibra: (formatoTipo === "folha" ? "longa" : "livre") as "longa" | "curta" | "livre",
    unidade_compra: unidadeCompra,
    unidade_consumo: unidadeConsumo,
    fator_conversao: fatorConversao,
    custo_unitario: Number(raw.custo_unitario_est ?? 0),
    perda_tecnica_pct:
      formatoTipo === "bobina"
        ? 5
        : formatoTipo === "barra"
          ? 8
          : formatoTipo === "liquido" || formatoTipo === "unidade"
            ? 0
            : 2,
    estoque_atual: 0,
    estoque_minimo: 0,
    aceita_retalho_util: formatoTipo === "folha" || formatoTipo === "chapa" || formatoTipo === "barra",
    retalho_min_w_mm: formatoTipo === "chapa" ? 300 : formatoTipo === "barra" ? 500 : 150,
    retalho_min_h_mm: formatoTipo === "chapa" ? 300 : formatoTipo === "barra" ? 0 : 210,
    regras_calculo_json: {
      categoria_original: raw.categoria ?? familia,
      permite_bandeja_acm:
        String(raw.categoria ?? "") === "chapa_acm" || familia === "fachadas_acm",
      ...regrasExtras,
    },
    ativo: true,
  };
}

export function mapPresetToFinishPayload(raw: Record<string, unknown>) {
  const tipoApp = String(raw.tipo_aplicacao ?? "grafico");
  const escalaRaw = String(raw.escala_tiragem ?? "ambas");
  const escalaTiragem: "pequena" | "grande" | "ambas" =
    escalaRaw === "pequena" || escalaRaw === "grande" ? escalaRaw : "ambas";
  return {
    preset_origem_codigo: typeof raw.codigo === "string" ? raw.codigo : null,
    maquina_id: null as string | null,
    formula_id: null as string | null,
    nome: String(raw.nome ?? "Novo Acabamento"),
    categoria: String(raw.categoria ?? "personalizado"),
    tipo_aplicacao: tipoApp === "comunicacao_visual" ? "comunicacao_visual" : "grafico",
    escala_tiragem: escalaTiragem,
    unidade_calculo: String(raw.unidade_calculo ?? "m2"),
    custo_insumo_unitario: Number(raw.custo_insumo_unitario_est ?? 0),
    tempo_setup_min: Number(raw.setup_min ?? 10),
    velocidade_hora: Number(raw.velocidade_hora ?? 500),
    custo_hora_rkw: Number(raw.custo_hora_rkw_est ?? 45),
    exige_operador: String(raw.categoria ?? "") !== "terceirizado",
    quebra_variavel_pct: 2,
    parametros_json: {},
    ativo: true,
  };
}
