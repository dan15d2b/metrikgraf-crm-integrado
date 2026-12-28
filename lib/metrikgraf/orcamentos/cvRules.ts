/**
 * Regras centralizadas de visibilidade e classificação para Comunicação Visual:
 * - Separação clara entre Estrutura Metálica (Metalon) e Bandeja ACM;
 * - Detecção de Terceirização (sem nunca expor o termo ao cliente).
 */

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface CvEligibilityInput {
  tipoNome?: string | null;
  tipoCategoria?: string | null;
  tipoSigla?: string | null;
  tituloServico?: string | null;
  substratoNome?: string | null;
  substratoCategoria?: string | null;
  substratoFormatoTipo?: string | null;
  permiteBandejaAcmSubstrato?: boolean | null;
}

export interface CvEligibilityResult {
  /** Exibe o módulo/seção de Comunicação Visual (Estrutura Metálica e/ou Bandeja ACM). */
  mostrarCvPainel: boolean;
  /** Permite configurar Estrutura Metálica (Metalon) — Lona, Painel, Totem, Placa, Fachada, Backdrop, CV (exceto adesivos). */
  permiteEstruturaMetalica: boolean;
  /** Permite configurar Bandeja ACM — SOMENTE Fachada, Totem, Painel, Projeto Especial, Moldura e ACM. */
  permiteBandejaAcm: boolean;
  /** Identifica se o tipo de orçamento é de Terceirização (apenas medida + custo). */
  ehTipoTerceirizacao: boolean;
}

const ADESIVO_TERMS = [
  "adesivo",
  "etiqueta",
  "rotulo",
  "vinil",
  "perfurado",
  "envelopamento",
  "recorte eletronico",
  "plotagem",
  "sticker",
];

const ESTRUTURA_CV_TERMS = [
  "lona",
  "painel",
  "totem",
  "placa",
  "fachada",
  "backdrop",
  "comunicacao visual",
  "letra caixa",
  "luminoso",
  "backlit",
  "frontlight",
  "outdoor",
  "estrutura",
  "metalon",
  "cavalete",
  "podium",
  "projeto especial",
  "moldura",
  "acm",
];

const BANDEJA_ACM_TERMS = [
  "fachada",
  "totem",
  "painel",
  "projeto especial",
  "moldura",
  "acm",
  "revestimento",
  "marquise",
  "portico",
  "luminoso",
];

export function isTipoTerceirizacao(input: {
  tipoNome?: string | null;
  tipoCategoria?: string | null;
  tipoSigla?: string | null;
  motorCalculo?: string | null;
}): boolean {
  if (normalizeText(input.motorCalculo) === "terceirizado") return true;
  const txt = normalizeText(`${input.tipoNome ?? ""} ${input.tipoCategoria ?? ""} ${input.tipoSigla ?? ""}`);
  return txt.includes("terceiriz") || txt.includes("terceiro");
}

export const MAQUINA_IMPRESSAO_TERCEIROS_CODIGO = "__IMPRESSAO_TERCEIROS__";

export function isImpressaoTerceiros(maquinaCodigo?: string | null): boolean {
  if (!maquinaCodigo) return false;
  const norm = maquinaCodigo.trim().toUpperCase();
  return norm === MAQUINA_IMPRESSAO_TERCEIROS_CODIGO || norm === "IMPRESSAO-TERCEIROS";
}

export type SobraAcabamentoModo =
  | "cima_baixo"
  | "laterais"
  | "menor_2"
  | "maior_2"
  | "todos_4"
  | "um_lado"
  | "personalizado";

export interface SobraAcabamentoInput {
  enabled?: boolean;
  modo?: SobraAcabamentoModo;
  valorCm?: number;
  ladoUnico?: "cima" | "baixo" | "esquerda" | "direita";
  cimaCm?: number;
  baixoCm?: number;
  esquerdaCm?: number;
  direitaCm?: number;
}

export interface SobraAcabamentoCalculada {
  enabled: boolean;
  cimaCm: number;
  baixoCm: number;
  esquerdaCm: number;
  direitaCm: number;
  larguraComSobraCm: number;
  alturaComSobraCm: number;
  resumo: string;
}

/**
 * Calcula a sobra unificada para acabamento / bolsa / revestimento em Comunicação Visual.
 * - "menor_2": aplica valorCm nos 2 lados menores (ex.: banner 100×130 → topo/base +12cm → 100×154 cm)
 * - "maior_2": aplica valorCm nos 2 lados maiores
 * - "todos_4": aplica valorCm nos 4 lados (revestimento/dobra completa)
 * - "um_lado": aplica valorCm apenas em cima, baixo, esquerda ou direita
 * - "personalizado": usa cimaCm, baixoCm, esquerdaCm e direitaCm individualmente
 */
export function calcularSobrasAcabamentoCm(
  larguraCm: number,
  alturaCm: number,
  cfg?: SobraAcabamentoInput | null,
): SobraAcabamentoCalculada {
  const w = Math.max(0, Number(larguraCm) || 0);
  const h = Math.max(0, Number(alturaCm) || 0);
  if (!cfg?.enabled) {
    return {
      enabled: false,
      cimaCm: 0,
      baixoCm: 0,
      esquerdaCm: 0,
      direitaCm: 0,
      larguraComSobraCm: w,
      alturaComSobraCm: h,
      resumo: "",
    };
  }

  const v = Math.max(0, Number(cfg.valorCm ?? 0) || 0);
  const modo = cfg.modo ?? "cima_baixo";
  let cimaCm = 0;
  let baixoCm = 0;
  let esquerdaCm = 0;
  let direitaCm = 0;

  if (modo === "cima_baixo") {
    cimaCm = v;
    baixoCm = v;
  } else if (modo === "laterais") {
    esquerdaCm = v;
    direitaCm = v;
  } else if (modo === "menor_2") {
    // Se largura <= altura, os lados menores são topo e base (somam na altura)
    if (w <= h) {
      cimaCm = v;
      baixoCm = v;
    } else {
      esquerdaCm = v;
      direitaCm = v;
    }
  } else if (modo === "maior_2") {
    if (w <= h) {
      esquerdaCm = v;
      direitaCm = v;
    } else {
      cimaCm = v;
      baixoCm = v;
    }
  } else if (modo === "todos_4") {
    cimaCm = v;
    baixoCm = v;
    esquerdaCm = v;
    direitaCm = v;
  } else if (modo === "um_lado") {
    const lado = cfg.ladoUnico ?? "cima";
    if (lado === "cima") cimaCm = v;
    else if (lado === "baixo") baixoCm = v;
    else if (lado === "esquerda") esquerdaCm = v;
    else direitaCm = v;
  } else {
    cimaCm = Math.max(0, Number(cfg.cimaCm ?? 0) || 0);
    baixoCm = Math.max(0, Number(cfg.baixoCm ?? 0) || 0);
    esquerdaCm = Math.max(0, Number(cfg.esquerdaCm ?? 0) || 0);
    direitaCm = Math.max(0, Number(cfg.direitaCm ?? 0) || 0);
  }

  const larguraComSobraCm = Math.round((w + esquerdaCm + direitaCm) * 100) / 100;
  const alturaComSobraCm = Math.round((h + cimaCm + baixoCm) * 100) / 100;
  const parts: string[] = [];
  if (cimaCm > 0 && cimaCm === baixoCm && esquerdaCm === 0 && direitaCm === 0) {
    parts.push(`+${cimaCm}cm cima/baixo`);
  } else if (esquerdaCm > 0 && esquerdaCm === direitaCm && cimaCm === 0 && baixoCm === 0) {
    parts.push(`+${esquerdaCm}cm laterais`);
  } else if (cimaCm > 0 && cimaCm === baixoCm && cimaCm === esquerdaCm && cimaCm === direitaCm) {
    parts.push(`+${cimaCm}cm nos 4 lados`);
  } else {
    if (cimaCm > 0) parts.push(`cima +${cimaCm}cm`);
    if (baixoCm > 0) parts.push(`baixo +${baixoCm}cm`);
    if (esquerdaCm > 0) parts.push(`esq. +${esquerdaCm}cm`);
    if (direitaCm > 0) parts.push(`dir. +${direitaCm}cm`);
  }

  return {
    enabled: true,
    cimaCm,
    baixoCm,
    esquerdaCm,
    direitaCm,
    larguraComSobraCm,
    alturaComSobraCm,
    resumo: parts.join(", "),
  };
}

export function avaliarElegibilidadeCv(input: CvEligibilityInput): CvEligibilityResult {
  const tipoTxt = normalizeText(`${input.tipoNome ?? ""} ${input.tipoCategoria ?? ""} ${input.tipoSigla ?? ""}`);
  const tituloTxt = normalizeText(input.tituloServico);
  const subTxt = normalizeText(`${input.substratoNome ?? ""} ${input.substratoCategoria ?? ""}`);
  const combined = `${tipoTxt} ${tituloTxt}`.trim();

  const ehTipoTerceirizacao = isTipoTerceirizacao({
    tipoNome: input.tipoNome,
    tipoCategoria: input.tipoCategoria,
    tipoSigla: input.tipoSigla,
  });

  if (ehTipoTerceirizacao) {
    return {
      mostrarCvPainel: false,
      permiteEstruturaMetalica: false,
      permiteBandejaAcm: false,
      ehTipoTerceirizacao: true,
    };
  }

  // Exceção explícita: adesivos/etiquetas/rótulos (sem placa/fachada/painel/totem) NÃO mostram CV/Metalon
  const temTermoAdesivo = ADESIVO_TERMS.some((k) => tipoTxt.includes(k));
  const temTermoCvForte = ESTRUTURA_CV_TERMS.some(
    (k) => k !== "comunicacao visual" && (tipoTxt.includes(k) || tituloTxt.includes(k)),
  );
  const ehApenasAdesivo = temTermoAdesivo && !temTermoCvForte;

  const ehCategoriaCv =
    tipoTxt.includes("comunicacao visual") ||
    tipoTxt.includes("comunicacao_visual") ||
    tipoTxt.includes("fachadas_metalon") ||
    tipoTxt.includes("fachadas_acm") ||
    tipoTxt.includes("perfis_metalon") ||
    tipoTxt.includes("lonas_banners") ||
    tipoTxt.includes("grandes_formatos");

  const permiteEstruturaMetalica =
    !ehApenasAdesivo &&
    (temTermoCvForte ||
      ehCategoriaCv ||
      subTxt.includes("lona") ||
      subTxt.includes("acm") ||
      subTxt.includes("metalon"));

  const permiteBandejaAcm =
    !ehApenasAdesivo &&
    (BANDEJA_ACM_TERMS.some((k) => combined.includes(k)) ||
      subTxt.includes("acm") ||
      Boolean(input.permiteBandejaAcmSubstrato));

  return {
    mostrarCvPainel: permiteEstruturaMetalica || permiteBandejaAcm,
    permiteEstruturaMetalica,
    permiteBandejaAcm,
    ehTipoTerceirizacao: false,
  };
}

/**
 * Calcula o recuo perimetral (cm por lado) que a estrutura metálica interna deve ter
 * para encaixar corretamente por dentro de uma Bandeja ACM.
 * Exemplo: ACM 3mm + 2mm folga = 5mm por lado = 0,5 cm por lado (1,0 cm total na largura e na altura).
 */
export function calcularCompensacaoAcmCmPorLado(params: {
  espessuraAcmMm?: number | null;
  folgaEncaixeMm?: number | null;
}): number {
  const espMm = Math.max(1, Number(params.espessuraAcmMm ?? 3) || 3);
  const folgaMm = Math.max(0, Number(params.folgaEncaixeMm ?? 2) || 0);
  return Math.round(((espMm + folgaMm) / 10) * 100) / 100;
}

/**
 * Normaliza rótulo de cores para exibição humana em tela, PDF, WhatsApp e O.S.
 * Troca "0x0" e "sem_impressao" por "Sem impressão".
 */
export function formatCoresLabel(cores: string | null | undefined): string {
  const raw = (cores ?? "").trim().toLowerCase();
  if (!raw) return "";
  if (raw === "0x0" || raw === "0×0" || raw === "sem_impressao" || raw === "sem impressao") {
    return "Sem impressão";
  }
  return (cores ?? "").trim();
}

export function normalizeCoresInput(input: string): string {
  const raw = input.trim().toLowerCase();
  if (!raw) return "";
  if (raw.startsWith("sem") || raw === "0x0" || raw === "0/0" || raw === "0×0" || raw === "0") {
    return "sem_impressao";
  }
  const pair = /^(\d)\s*[x×/]\s*(\d)$/.exec(raw);
  if (pair) return `${pair[1]}x${pair[2]}`;
  const twoDigits = /^([14])([014])$/.exec(raw);
  if (twoDigits) return `${twoDigits[1]}x${twoDigits[2]}`;
  return input.trim();
}

export function isSemImpressao(cores: string | null | undefined): boolean {
  const raw = (cores ?? "").trim().toLowerCase();
  return raw === "0x0" || raw === "0×0" || raw === "sem_impressao" || raw === "sem impressao";
}

/**
 * Remove qualquer menção interna a "Terceirização" de textos destinados ao cliente ou à O.S.
 */
export function sanitizeTextoSemTerceirizacao(texto: string | null | undefined, fallback = "Serviço Gráfico"): string {
  const raw = (texto ?? "").trim();
  if (!raw) return fallback;
  const norm = normalizeText(raw);
  if (norm === "terceirizacao" || norm === "terceirizado" || norm === "servico terceirizado") {
    return fallback;
  }
  const cleaned = raw
    .replace(/\b(servi[çc]o\s+de\s+)?terceiriza[çc][ãa]o\b/gi, "")
    .replace(/\bterceirizad[oa]s?\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-—•:]+|[\s\-—•:]+$/g, "")
    .trim();
  return cleaned || fallback;
}
