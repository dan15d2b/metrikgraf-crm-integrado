import ge4Raw from "./ge4RealCatalog.json";

export interface Ge4MatInfo {
  num: string;
  cod: string;
  nome: string;
  un: string;
  preco: number;
}

export interface Ge4FinishSpec {
  num: string;
  sigla: string;
  nome: string;
  nomeCarta: string;
  desctp: string;
  codcc: string;
  custoHora: number;
  uncusto: string;
  terc: boolean;
  flsac: number;
  pacrpap: number;
  pacrtp: boolean;
  altmax: number;
  tmin: number;
  fracao: number;
  prmin: number;
  prac: number;
  tcalcprg: string;
  tbrefs: string[];
  tbvals: number[];
  parsdesc: string[];
  parstp: string[];
  parspd: string[];
  calcdesc: string[];
  calcauto: boolean[];
  matscod: string[];
  matsInfo: Record<string, Ge4MatInfo>;
  script: string;
  usos: number;
}

export interface Ge4ClickTable {
  num: string;
  sigla: string;
  nome: string;
  tbrefs: string[];
  tbvals: number[];
  script: string;
}

export interface Ge4QuoteTypeSpec {
  num: string;
  sigla: string;
  nome: string;
  nomeCarta: string;
  tipo: number;
  unqtd: number;
  tnf: string;
  iss: boolean;
  icm: boolean;
  ipi: number;
  ispv: boolean;
  sangr: string;
  sangpd: number;
  plpddes: string[];
  plpdmed: string[];
  plpdcor: string[];
  plpdpar: string[];
  acpdmaq: string[];
  acpdaut: boolean[];
  cmlst: string[];
  usacop: boolean;
  ccp: boolean;
}

interface Ge4CatalogBundle {
  rkwRates: Record<string, number>;
  clickTables: Record<string, Ge4ClickTable>;
  finishes: Record<string, Ge4FinishSpec>;
  quoteTypes: Record<string, Ge4QuoteTypeSpec>;
}

const bundle = ge4Raw as unknown as Ge4CatalogBundle;

const finishBySigla = new Map<string, Ge4FinishSpec>();
for (const f of Object.values(bundle.finishes)) {
  if (f.sigla && !finishBySigla.has(f.sigla.toUpperCase())) {
    finishBySigla.set(f.sigla.toUpperCase(), f);
  }
}

export function getGe4FinishSpec(codeOrSigla?: string | null): Ge4FinishSpec | null {
  if (!codeOrSigla) return null;
  const up = codeOrSigla.trim().toUpperCase();
  // Match "GE-392-BOPPFOIN" -> num="392", sigla="BOPPFOIN"
  const m = /^GE-(\d+)-([A-Z0-9_]+)$/.exec(up);
  if (m) {
    return bundle.finishes[m[1]!] ?? finishBySigla.get(m[2]!) ?? null;
  }
  if (/^\d+$/.test(up)) {
    return bundle.finishes[up] ?? null;
  }
  return finishBySigla.get(up) ?? null;
}

export function getGe4ClickTable(num?: string | null): Ge4ClickTable | null {
  if (!num) return null;
  return bundle.clickTables[num.trim()] ?? null;
}

export function getGe4QuoteTypeSpec(numOrSigla?: string | null): Ge4QuoteTypeSpec | null {
  if (!numOrSigla) return null;
  const up = numOrSigla.trim().toUpperCase();
  if (bundle.quoteTypes[up]) return bundle.quoteTypes[up]!;
  return Object.values(bundle.quoteTypes).find((t) => t.sigla === up) ?? null;
}

export function getGe4RkwRate(ccCode?: string | null): number | null {
  if (!ccCode) return null;
  const v = bundle.rkwRates[ccCode.trim()];
  return typeof v === "number" ? v : null;
}

/** Formata horas decimais (ex.: 0.32) no padrão GE4 "h 0:19". */
export function formatGe4HoursLabel(horas: number): string {
  const totalMin = Math.max(0, Math.round(horas * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `h ${h}:${String(m).padStart(2, "0")}`;
}

/**
 * Converte código de montagem GE4 (ex.: "9TR" -> 18 pçs com Tiro-Retiro, ou "18" -> 18 pçs normal).
 */
export function parseGe4MontagemInput(raw: string): {
  montagemTotal: number | null;
  tiroRetiro: boolean;
  textoNormalizado: string | null;
} {
  const clean = raw.trim().toUpperCase();
  if (!clean) return { montagemTotal: null, tiroRetiro: false, textoNormalizado: null };
  const mTr = /^(\d+)\s*TR$/.exec(clean);
  if (mTr) {
    const base = parseInt(mTr[1]!, 10);
    if (Number.isFinite(base) && base >= 1) {
      return { montagemTotal: base * 2, tiroRetiro: true, textoNormalizado: `${base}TR` };
    }
  }
  const n = parseInt(clean, 10);
  if (Number.isFinite(n) && n >= 1) {
    return { montagemTotal: n, tiroRetiro: false, textoNormalizado: String(n) };
  }
  return { montagemTotal: null, tiroRetiro: false, textoNormalizado: null };
}
