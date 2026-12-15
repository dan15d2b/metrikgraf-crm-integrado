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
  if (!raw || raw === "0x0" || raw === "0×0" || raw === "sem_impressao" || raw === "sem impressao") {
    return "Sem impressão";
  }
  return (cores ?? "").trim();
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
