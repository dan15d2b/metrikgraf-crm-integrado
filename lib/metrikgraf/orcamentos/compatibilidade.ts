/**
 * Motor de Compatibilidade Técnica por Tipo de Orçamento.
 *
 * Garante que cada tipo de serviço (Gráfica Folha, Editorial, Comunicação Visual Bobina,
 * Placas / Chapas Rígidas CNC, Fachadas ACM) filtre automaticamente:
 * - Formatos de substrato permitidos (folha / bobina / chapa)
 * - Famílias de máquinas compatíveis
 * - Formatos rápidos de medidas contextuais
 * - Painéis e controles específicos (páginas, metalon, banner, lona, adesivo, editorial, fita)
 */

import { inferMachineGroup, resolveMachineFamily } from "@/lib/metrikgraf/catalog/categories";

export type MotorOrcamentoId =
  | "impressos"
  | "livros"
  | "revistas"
  | "blocos"
  | "caixas"
  | "digital_banner"
  | "digital_lona"
  | "digital_adesivo"
  | "placas_cnc"
  | "fachada_acm"
  | "acabamentos";

export type FormatoSubstratoPermitido = "folha" | "bobina" | "chapa" | "barra";

export type PainelAcabamentoTipo = "banner" | "lona" | "fita" | "adesivo" | "editorial" | null;

export interface FormatoRapidoOption {
  label: string;
  w: number;
  h: number;
}

export interface RegraCompatibilidadeTipo {
  motor: MotorOrcamentoId;
  labelMotor: string;
  segmento: "grafica_folha" | "comunicacao_visual_bobina" | "rigidos_cnc" | "acabamento";
  formatosSubstrato: FormatoSubstratoPermitido[];
  /** Palavras-chave opcionais para priorizar/filtrar substratos (ex.: lona vs vinil) */
  preferenciaSubstrato?: "lona" | "vinil" | "papel" | "chapa" | null;
  familiasMaquina: string[];
  exibirPaginas: boolean;
  exibirMetalon: boolean;
  painelAcabamento: PainelAcabamentoTipo;
  formatosRapidos: FormatoRapidoOption[];
}

export const MOTORES_ORCAMENTO_OPTIONS: ReadonlyArray<{
  id: MotorOrcamentoId;
  label: string;
  grupo: "Gráfica & Editorial" | "Comunicação Visual" | "Serviços";
  descricao: string;
}> = [
  {
    id: "impressos",
    label: "Impressos (Folha Plana)",
    grupo: "Gráfica & Editorial",
    descricao: "Panfletos, cartões de visita, folders, cartazes e papelaria.",
  },
  {
    id: "revistas",
    label: "Revistas & Catálogos",
    grupo: "Gráfica & Editorial",
    descricao: "Publicações paginadas com capa, miolo múltiplo de 4 e grampo/dobra.",
  },
  {
    id: "livros",
    label: "Livros & Apostilas",
    grupo: "Gráfica & Editorial",
    descricao: "Lombada quadrada (mm), orelhas na capa, miolo, hot-melt ou wire-o.",
  },
  {
    id: "blocos",
    label: "Blocos & Talões",
    grupo: "Gráfica & Editorial",
    descricao: "Talões autocopiativos em 2 ou 3 vias, blocagem, picote e numeração.",
  },
  {
    id: "caixas",
    label: "Caixas & Embalagens",
    grupo: "Gráfica & Editorial",
    descricao: "Cartonagem e embalagens com corte e vinco digital ou faca.",
  },
  {
    id: "digital_banner",
    label: "Banner (Digital Bobina)",
    grupo: "Comunicação Visual",
    descricao: "Banner em lona com bolsas (2 lados), bastão, cordão e ponteiras.",
  },
  {
    id: "digital_lona",
    label: "Lona / Faixa com Ilhós",
    grupo: "Comunicação Visual",
    descricao: "Lonas com bainha reforçada, cordão interno perimetral, ilhós e abraçadeiras.",
  },
  {
    id: "digital_adesivo",
    label: "Adesivo Vinil / Recorte",
    grupo: "Comunicação Visual",
    descricao: "Vinil impresso ou recorte eletrônico com laminação, meio-corte e máscara.",
  },
  {
    id: "placas_cnc",
    label: "Placas & Letra-Caixa (CNC)",
    grupo: "Comunicação Visual",
    descricao: "Chapas de PVC, acrílico, PS, MDF e XPS usinados em Router CNC.",
  },
  {
    id: "fachada_acm",
    label: "Fachada ACM & Estruturas",
    grupo: "Comunicação Visual",
    descricao: "Bandejas de ACM dobradas com estrutura metálica em Metalon.",
  },
  {
    id: "acabamentos",
    label: "Acabamentos Avulsos",
    grupo: "Serviços",
    descricao: "Serviços avulsos de laminação, corte, dobra, furação ou instalação.",
  },
];

const REGRAS_POR_MOTOR: Record<MotorOrcamentoId, RegraCompatibilidadeTipo> = {
  impressos: {
    motor: "impressos",
    labelMotor: "Impressos (Folha Plana)",
    segmento: "grafica_folha",
    formatosSubstrato: ["folha"],
    preferenciaSubstrato: "papel",
    familiasMaquina: ["digital_folha", "offset", "acabamento", "corte_vinco", "guilhotina", "dobradeira", "laminacao"],
    exibirPaginas: false,
    exibirMetalon: false,
    painelAcabamento: null,
    formatosRapidos: [
      { label: "9×5 (Cartão)", w: 9, h: 5 },
      { label: "A6 (10×15)", w: 10, h: 15 },
      { label: "A5 (15×21)", w: 15, h: 21 },
      { label: "A4 (21×29,7)", w: 21, h: 29.7 },
      { label: "A3 (30×42)", w: 30, h: 42 },
    ],
  },
  revistas: {
    motor: "revistas",
    labelMotor: "Revistas & Catálogos",
    segmento: "grafica_folha",
    formatosSubstrato: ["folha"],
    preferenciaSubstrato: "papel",
    familiasMaquina: ["digital_folha", "offset", "acabamento", "dobradeira", "guilhotina", "laminacao"],
    exibirPaginas: true,
    exibirMetalon: false,
    painelAcabamento: "editorial",
    formatosRapidos: [
      { label: "A5 (15×21)", w: 15, h: 21 },
      { label: "A4 (21×29,7)", w: 21, h: 29.7 },
      { label: "20×27 (Revista)", w: 20, h: 27 },
      { label: "14×20", w: 14, h: 20 },
    ],
  },
  livros: {
    motor: "livros",
    labelMotor: "Livros & Apostilas",
    segmento: "grafica_folha",
    formatosSubstrato: ["folha"],
    preferenciaSubstrato: "papel",
    familiasMaquina: ["digital_folha", "offset", "acabamento", "dobradeira", "guilhotina", "laminacao"],
    exibirPaginas: true,
    exibirMetalon: false,
    painelAcabamento: "editorial",
    formatosRapidos: [
      { label: "14×21 (Livro)", w: 14, h: 21 },
      { label: "16×23 (Livro)", w: 16, h: 23 },
      { label: "A5 (15×21)", w: 15, h: 21 },
      { label: "A4 (21×29,7)", w: 21, h: 29.7 },
    ],
  },
  blocos: {
    motor: "blocos",
    labelMotor: "Blocos & Talões",
    segmento: "grafica_folha",
    formatosSubstrato: ["folha"],
    preferenciaSubstrato: "papel",
    familiasMaquina: ["digital_folha", "offset", "acabamento", "guilhotina"],
    exibirPaginas: true,
    exibirMetalon: false,
    painelAcabamento: null,
    formatosRapidos: [
      { label: "10×15 (1/4 A4)", w: 10, h: 15 },
      { label: "15×21 (A5)", w: 15, h: 21 },
      { label: "21×29,7 (A4)", w: 21, h: 29.7 },
    ],
  },
  caixas: {
    motor: "caixas",
    labelMotor: "Caixas & Embalagens",
    segmento: "grafica_folha",
    formatosSubstrato: ["folha"],
    preferenciaSubstrato: "papel",
    familiasMaquina: ["digital_folha", "offset", "corte_vinco", "acabamento", "laminacao"],
    exibirPaginas: false,
    exibirMetalon: false,
    painelAcabamento: null,
    formatosRapidos: [
      { label: "20×25", w: 20, h: 25 },
      { label: "25×35", w: 25, h: 35 },
      { label: "30×42 (A3)", w: 30, h: 42 },
      { label: "32×46 (SRA3)", w: 32, h: 46 },
    ],
  },
  digital_banner: {
    motor: "digital_banner",
    labelMotor: "Banner (Digital Bobina)",
    segmento: "comunicacao_visual_bobina",
    formatosSubstrato: ["bobina"],
    preferenciaSubstrato: "lona",
    familiasMaquina: ["grande_formato"],
    exibirPaginas: false,
    exibirMetalon: false,
    painelAcabamento: "banner",
    formatosRapidos: [
      { label: "60×90", w: 60, h: 90 },
      { label: "80×120", w: 80, h: 120 },
      { label: "90×120", w: 90, h: 120 },
      { label: "100×150", w: 100, h: 150 },
      { label: "120×180", w: 120, h: 180 },
    ],
  },
  digital_lona: {
    motor: "digital_lona",
    labelMotor: "Lona / Faixa com Ilhós",
    segmento: "comunicacao_visual_bobina",
    formatosSubstrato: ["bobina"],
    preferenciaSubstrato: "lona",
    familiasMaquina: ["grande_formato"],
    exibirPaginas: false,
    exibirMetalon: true,
    painelAcabamento: "lona",
    formatosRapidos: [
      { label: "200×70 (Faixa)", w: 200, h: 70 },
      { label: "200×100", w: 200, h: 100 },
      { label: "300×100", w: 300, h: 100 },
      { label: "400×150", w: 400, h: 150 },
    ],
  },
  digital_adesivo: {
    motor: "digital_adesivo",
    labelMotor: "Adesivo Vinil / Recorte",
    segmento: "comunicacao_visual_bobina",
    formatosSubstrato: ["bobina"],
    preferenciaSubstrato: "vinil",
    familiasMaquina: ["grande_formato", "plotter_recorte"],
    exibirPaginas: false,
    exibirMetalon: false,
    painelAcabamento: "adesivo",
    formatosRapidos: [
      { label: "5×5 (Etiqueta)", w: 5, h: 5 },
      { label: "10×10", w: 10, h: 10 },
      { label: "30×30", w: 30, h: 30 },
      { label: "50×50", w: 50, h: 50 },
      { label: "100×100 (1m²)", w: 100, h: 100 },
    ],
  },
  placas_cnc: {
    motor: "placas_cnc",
    labelMotor: "Placas & Letra-Caixa (Rígidos)",
    segmento: "rigidos_cnc",
    formatosSubstrato: ["chapa"],
    preferenciaSubstrato: "chapa",
    familiasMaquina: ["uv_flatbed", "grande_formato"],
    exibirPaginas: false,
    exibirMetalon: true,
    painelAcabamento: "fita",
    formatosRapidos: [
      { label: "30×20", w: 30, h: 20 },
      { label: "50×30", w: 50, h: 30 },
      { label: "60×40", w: 60, h: 40 },
      { label: "100×50", w: 100, h: 50 },
      { label: "120×60", w: 120, h: 60 },
    ],
  },
  fachada_acm: {
    motor: "fachada_acm",
    labelMotor: "Fachada ACM & Estruturas",
    segmento: "rigidos_cnc",
    formatosSubstrato: ["chapa"],
    preferenciaSubstrato: "chapa",
    familiasMaquina: ["uv_flatbed", "grande_formato"],
    exibirPaginas: false,
    exibirMetalon: true,
    painelAcabamento: "fita",
    formatosRapidos: [
      { label: "200×100", w: 200, h: 100 },
      { label: "300×100", w: 300, h: 100 },
      { label: "400×120", w: 400, h: 120 },
      { label: "500×120", w: 500, h: 120 },
    ],
  },
  acabamentos: {
    motor: "acabamentos",
    labelMotor: "Acabamentos Avulsos",
    segmento: "acabamento",
    formatosSubstrato: ["folha", "bobina", "chapa"],
    preferenciaSubstrato: null,
    familiasMaquina: [
      "acabamento",
      "corte_vinco",
      "guilhotina",
      "dobradeira",
      "laminacao",
      "plotter_recorte",
      "router_cnc",
    ],
    exibirPaginas: false,
    exibirMetalon: false,
    painelAcabamento: null,
    formatosRapidos: [
      { label: "A4 (21×29,7)", w: 21, h: 29.7 },
      { label: "A3 (30×42)", w: 30, h: 42 },
      { label: "100×100", w: 100, h: 100 },
    ],
  },
};

/**
 * Infere o motor de cálculo a partir do produto selecionado, categoria ou título do serviço.
 */
export function resolverMotorOrcamento(params: {
  motorExplicito?: string | null;
  categoria?: string | null;
  nomeProduto?: string | null;
  tituloServico?: string | null;
}): RegraCompatibilidadeTipo {
  const explicit = (params.motorExplicito ?? "").toLowerCase().trim() as MotorOrcamentoId;
  if (explicit && explicit in REGRAS_POR_MOTOR) {
    return REGRAS_POR_MOTOR[explicit];
  }

  const texto = `${params.nomeProduto ?? ""} ${params.tituloServico ?? ""}`.toLowerCase();
  const cat = (params.categoria ?? "").toLowerCase();

  if (texto.includes("fachada") || texto.includes("acm")) return REGRAS_POR_MOTOR.fachada_acm;
  if (
    texto.includes("placa") ||
    texto.includes("letra-caixa") ||
    texto.includes("letra caixa") ||
    texto.includes("xps") ||
    texto.includes("acrílico") ||
    texto.includes("acrilico") ||
    texto.includes("pvc") ||
    cat === "chapas_rigidas" ||
    cat === "fachadas"
  ) {
    return REGRAS_POR_MOTOR.placas_cnc;
  }
  if (texto.includes("banner")) return REGRAS_POR_MOTOR.digital_banner;
  if (texto.includes("lona") || texto.includes("faixa")) return REGRAS_POR_MOTOR.digital_lona;
  if (texto.includes("adesivo") || texto.includes("vinil") || texto.includes("rótulo") || texto.includes("rotulo") || texto.includes("etiqueta")) {
    return REGRAS_POR_MOTOR.digital_adesivo;
  }
  if (texto.includes("revista") || texto.includes("catálogo") || texto.includes("catalogo")) {
    return REGRAS_POR_MOTOR.revistas;
  }
  if (texto.includes("livro") || texto.includes("apostila") || texto.includes("manual") || texto.includes("wire-o")) {
    return REGRAS_POR_MOTOR.livros;
  }
  if (texto.includes("bloco") || texto.includes("talão") || texto.includes("talao") || texto.includes("autocopiativo")) {
    return REGRAS_POR_MOTOR.blocos;
  }
  if (texto.includes("caixa") || texto.includes("embalagem") || cat === "embalagem_montagem") {
    return REGRAS_POR_MOTOR.caixas;
  }
  if (cat === "comunicacao_visual") return REGRAS_POR_MOTOR.digital_lona;
  if (cat === "editorial") return REGRAS_POR_MOTOR.revistas;

  return REGRAS_POR_MOTOR.impressos;
}

/**
 * Filtra substratos compatíveis com a regra do Tipo de Orçamento.
 * Se o filtro por palavra-chave (ex.: só lonas ou só vinis) retornar vazio,
 * recua para todos os substratos do formato permitido (ex.: todas as bobinas).
 */
export function filtrarSubstratosCompativeis<
  T extends { formato_tipo: string; nome: string; categoria?: string },
>(substrates: T[], regra: RegraCompatibilidadeTipo): T[] {
  const porFormato = substrates.filter((s) =>
    regra.formatosSubstrato.includes(s.formato_tipo as FormatoSubstratoPermitido),
  );
  if (porFormato.length === 0) return substrates;

  if (regra.preferenciaSubstrato === "lona") {
    const lonas = porFormato.filter((s) => s.nome.toLowerCase().includes("lona") || s.nome.toLowerCase().includes("tecido"));
    return lonas.length > 0 ? lonas : porFormato;
  }
  if (regra.preferenciaSubstrato === "vinil") {
    const vinis = porFormato.filter(
      (s) => s.nome.toLowerCase().includes("vinil") || s.nome.toLowerCase().includes("adesivo"),
    );
    return vinis.length > 0 ? vinis : porFormato;
  }
  return porFormato;
}

/**
 * Filtra máquinas de impressão/corte compatíveis com a regra do Tipo de Orçamento e formato do substrato.
 * Equipamentos exclusivos de acabamento/pós-impressão (Coladeira, Corte e Vinco, Wire-o, Guilhotina, etc.)
 * nunca aparecem como máquina de impressão.
 */
export function filtrarMaquinasCompativeis<
  T extends {
    categoria: string;
    tipo_alimentacao?: string;
    nome: string;
    grupo_maquina?: string | null;
    tipos_midia_json?: string[] | null;
  },
>(machines: T[], regra: RegraCompatibilidadeTipo, formatoSubstratoAtivo?: string | null): T[] {
  const nonFinishing = machines.filter((m) => {
    const grupo = m.grupo_maquina || inferMachineGroup(m.categoria);
    const catLower = (m.categoria ?? "").toLowerCase();
    return (
      grupo !== "acabamento" &&
      catLower !== "router_cnc" &&
      catLower !== "laser" &&
      catLower !== "corte_cnc"
    );
  });
  const basePool = nonFinishing.length > 0 ? nonFinishing : machines;

  const match = basePool.filter((m) => {
    const fam: string = resolveMachineFamily(m.categoria);
    const alim = (m.tipo_alimentacao ?? "").toLowerCase();
    const midias = Array.isArray(m.tipos_midia_json) ? m.tipos_midia_json.filter(Boolean) : [];

    if (formatoSubstratoAtivo && midias.length > 0) {
      if (!midias.includes(formatoSubstratoAtivo)) {
        return false;
      }
    }

    if (regra.segmento === "grafica_folha" || formatoSubstratoAtivo === "folha") {
      if (alim.includes("bobina") || fam === "grande_formato" || fam === "plotter_recorte" || fam === "router_cnc" || fam === "laser") {
        return false;
      }
      return fam === "digital_folha" || fam === "offset" || midias.includes("folha");
    }

    if (regra.segmento === "comunicacao_visual_bobina" || formatoSubstratoAtivo === "bobina") {
      return fam === "grande_formato" || fam === "plotter_recorte" || alim.includes("bobina") || midias.includes("bobina");
    }

    if (regra.segmento === "rigidos_cnc" || formatoSubstratoAtivo === "chapa") {
      if (fam === "router_cnc" || fam === "laser" || fam === "corte_cnc" || alim.includes("corte_cnc")) {
        return false;
      }
      return (
        fam === "grande_formato" ||
        fam === "uv_flatbed" ||
        alim.includes("mesa") ||
        midias.includes("chapa")
      );
    }

    return regra.familiasMaquina.includes(fam);
  });

  return match.length > 0 ? match : basePool;
}
