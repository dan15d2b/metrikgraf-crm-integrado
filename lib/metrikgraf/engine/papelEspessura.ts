import { round } from "./math";

/**
 * Bulk padrão (volume específico em cm³/g) por família/nome de papel.
 * Fórmula oficial da indústria gráfica:
 *   Espessura (mm) = (Gramatura g/m² × Bulk cm³/g) / 1.000
 */
export const BULK_PADRAO_FAMILIA = [
  { id: "couche", label: "Couché (Brilho / Fosco)", bulk: 0.85 },
  { id: "offset", label: "Offset / Alta Alvura / Sulfite", bulk: 1.25 },
  { id: "polen_reciclato", label: "Pólen / Reciclato / Kraft", bulk: 1.45 },
  { id: "cartao", label: "Cartão Supremo / Triplex / Duplex", bulk: 1.35 },
  { id: "adesivo", label: "Papel / Vinil Adesivo", bulk: 1.1 },
  { id: "padrao", label: "Papel Padrão", bulk: 1.15 },
] as const;

export function inferDefaultBulkPapel(
  nome?: string | null,
  categoria?: string | null,
): { bulk: number; familiaLabel: string } {
  const txt = `${nome ?? ""} ${categoria ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (txt.includes("couche") || txt.includes("coche") || txt.includes("l2") || txt.includes("gloss")) {
    return { bulk: 0.85, familiaLabel: "Couché" };
  }
  if (
    txt.includes("polen") ||
    txt.includes("reciclat") ||
    txt.includes("kraft") ||
    txt.includes("verge") ||
    txt.includes("markatto")
  ) {
    return { bulk: 1.45, familiaLabel: "Pólen / Reciclato / Kraft" };
  }
  if (
    txt.includes("supremo") ||
    txt.includes("triplex") ||
    txt.includes("duplex") ||
    txt.includes("ningbo") ||
    txt.includes("cartao")
  ) {
    return { bulk: 1.35, familiaLabel: "Cartão Supremo / Triplex" };
  }
  if (
    txt.includes("offset") ||
    txt.includes("alta alvura") ||
    txt.includes("sulfite") ||
    txt.includes("bond") ||
    txt.includes("ap ") ||
    txt.startsWith("ap")
  ) {
    return { bulk: 1.25, familiaLabel: "Offset / Alta Alvura" };
  }
  if (txt.includes("adesiv") || txt.includes("vinil") || txt.includes("bopp")) {
    return { bulk: 1.1, familiaLabel: "Adesivo" };
  }
  return { bulk: 1.15, familiaLabel: "Papel Padrão" };
}

export interface CalculoEspessuraFolhaResult {
  espessuraMm: number;
  micras: number;
  bulkUsado: number;
  familiaLabel: string;
  origem: "manual" | "bulk";
}

/**
 * Calcula a espessura de uma única folha de papel em mm e micras (µm):
 * Espessura (mm) = (Gramatura × Bulk) / 1.000
 */
export function calcularEspessuraFolhaMm(params: {
  gramaturaG?: number | null;
  bulk?: number | null;
  espessuraMmManual?: number | null;
  nome?: string | null;
  categoria?: string | null;
}): CalculoEspessuraFolhaResult {
  const inf = inferDefaultBulkPapel(params.nome, params.categoria);
  const manual = Number(params.espessuraMmManual ?? 0);
  const gram = Math.max(0, Number(params.gramaturaG ?? 0));
  const bulkUsado =
    params.bulk && Number.isFinite(params.bulk) && params.bulk > 0.2 && params.bulk <= 4
      ? round(params.bulk, 2)
      : inf.bulk;

  if (Number.isFinite(manual) && manual > 0) {
    return {
      espessuraMm: round(manual, 4),
      micras: Math.round(manual * 1000),
      bulkUsado: gram > 0 ? round((manual * 1000) / gram, 2) : bulkUsado,
      familiaLabel: inf.familiaLabel,
      origem: "manual",
    };
  }

  if (gram > 0) {
    const esp = round((gram * bulkUsado) / 1000, 4);
    return {
      espessuraMm: esp,
      micras: Math.round(esp * 1000),
      bulkUsado,
      familiaLabel: inf.familiaLabel,
      origem: "bulk",
    };
  }

  return {
    espessuraMm: 0,
    micras: 0,
    bulkUsado,
    familiaLabel: inf.familiaLabel,
    origem: "bulk",
  };
}

/** Tabela padrão comercial de bitolas de Wire-o (capacidade máxima em mm de miolo+capa). */
const WIREO_BITOLAS: Array<{ bitola: string; maxMm: number }> = [
  { bitola: '1/4" (6,4mm)', maxMm: 4.5 },
  { bitola: '5/16" (7,9mm)', maxMm: 6.0 },
  { bitola: '3/8" (9,5mm)', maxMm: 7.5 },
  { bitola: '7/16" (11,1mm)', maxMm: 9.0 },
  { bitola: '1/2" (12,7mm)', maxMm: 10.5 },
  { bitola: '9/16" (14,3mm)', maxMm: 12.0 },
  { bitola: '5/8" (15,9mm)', maxMm: 13.5 },
  { bitola: '3/4" (19,0mm)', maxMm: 16.5 },
  { bitola: '7/8" (22,2mm)', maxMm: 19.5 },
  { bitola: '1" (25,4mm)', maxMm: 22.5 },
  { bitola: '1 1/8" (28,6mm)', maxMm: 25.5 },
  { bitola: '1 1/4" (31,8mm)', maxMm: 29.0 },
];

export function sugerirBitolaWireo(espessuraTotalMm: number): string | null {
  if (!Number.isFinite(espessuraTotalMm) || espessuraTotalMm <= 0.5) return null;
  for (const row of WIREO_BITOLAS) {
    if (espessuraTotalMm <= row.maxMm) return row.bitola;
  }
  return '1 1/4" (31,8mm) — Acima do limite padrão';
}

export interface LombadaPlanoInput {
  nome?: string | null;
  paginasOuVias: number;
  ehPaginado?: boolean;
  espessuraFolhaMm: number;
}

export interface ResultadoLombadaEditorial {
  lombadaMm: number;
  folhasTotais: number;
  wireoBitolaSugerida: string | null;
}

/**
 * Calcula a lombada editorial (em mm) a partir de todos os planos do item:
 * - Planos paginados (ex.: Miolo 200 págs = 100 folhas) somam ceil(páginas / 2) × espessuraFolhaMm;
 * - Capa (quando há plano de miolo paginado) soma 2 folhas de capa (frente + verso / capa + contracapa).
 */
export function calcularLombadaEditorial(planos: LombadaPlanoInput[]): ResultadoLombadaEditorial {
  const temPaginado = planos.some((p) => p.paginasOuVias > 2 || p.ehPaginado);
  if (!temPaginado) {
    return { lombadaMm: 0, folhasTotais: 0, wireoBitolaSugerida: null };
  }

  let lombada = 0;
  let folhasTotais = 0;
  for (const p of planos) {
    const esp = Math.max(0, Number(p.espessuraFolhaMm) || 0);
    if (esp <= 0) continue;
    const isCapa =
      (p.nome ?? "").toLowerCase().includes("capa") && p.paginasOuVias <= 4;
    const folhas = isCapa
      ? 2
      : Math.max(1, Math.ceil(Math.max(1, p.paginasOuVias) / 2));
    folhasTotais += folhas;
    lombada += folhas * esp;
  }

  const lombadaMm = round(lombada, 2);
  return {
    lombadaMm,
    folhasTotais,
    wireoBitolaSugerida: sugerirBitolaWireo(lombadaMm),
  };
}
