/**
 * Helpers canônicos de parsing numérico PT-BR e multiplicador de unidade comercial
 * para o Módulo de Orçamentos.
 *
 * Motivação:
 * - No padrão brasileiro, inteiros são exibidos com ponto de milhar ("1.500", "2.500").
 *   Tratar "." como separador decimal quando não há vírgula fazia "1.500" virar 1,5 (→ 2 un).
 * - Campos decimais também precisam aceitar "." do teclado numérico ("29.7", "0.125"),
 *   mantendo "1.500" (3 dígitos exatos após o ponto com parte inteira >= 1) como 1500
 *   em campos monetários/percentuais de até 2 casas.
 */

export interface ParseLocaleNumberOptions {
  /**
   * Quando true (Quantidade, Velocidade fl/h, Cliques, Perdas, Páginas, Vias, Modelos),
   * pontos são sempre removidos como separadores de milhar (ex.: "1.500" -> 1500, "1.00" -> 100).
   */
  integerOnly?: boolean;
  /**
   * Quando true (padrão), padrões como "1.500" ou "12.000" (parte inteira não-zero de 1-3 dígitos
   * seguida de exatamente 3 dígitos) sem vírgula são interpretados como separador de milhar PT-BR.
   * Defina como false apenas em campos de 3 casas decimais onde "1.250" possa vir do teclado numérico
   * significando 1,25 (ex.: Preço Unitário em R$ 0,000).
   */
  allowThousandDot?: boolean;
}

export function parseLocaleNumber(
  raw: string,
  options: ParseLocaleNumberOptions = {},
): number | null {
  const { integerOnly = false, allowThousandDot = true } = options;
  const cleaned = raw
    .trim()
    .replace(/\u00A0/g, "")
    .replace(/^R\$\s*/i, "")
    .replace(/%$/g, "")
    .replace(/\s+/g, "");

  if (!cleaned) return null;

  // Caso 1: contém vírgula — padrão brasileiro inequívoco (pontos são milhar, vírgula é decimal)
  if (cleaned.includes(",")) {
    // Rejeita múltiplas vírgulas
    if (cleaned.indexOf(",") !== cleaned.lastIndexOf(",")) return null;
    const normalized = cleaned.replace(/\./g, "").replace(",", ".");
    const num = Number(normalized);
    if (!Number.isFinite(num)) return null;
    return integerOnly ? Math.round(num) : num;
  }

  // Caso 2: campo estritamente inteiro (Quantidade, Velocidade fl/h, Cliques, Perda, Páginas...)
  // Pontos são sempre separadores de milhar (inclusive ao apagar um zero de "1.000" -> "1.00" = 100).
  if (integerOnly) {
    const withoutDots = cleaned.replace(/\./g, "");
    if (!/^[+-]?\d+$/.test(withoutDots)) return null;
    const num = Number(withoutDots);
    return Number.isFinite(num) ? Math.round(num) : null;
  }

  // Caso 3: múltiplos pontos sem vírgula (ex.: "1.000.000") -> todos são milhar
  const dotMatches = cleaned.match(/\./g);
  const dotCount = dotMatches ? dotMatches.length : 0;
  if (dotCount > 1) {
    if (!/^[+-]?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      const stripped = cleaned.replace(/\./g, "");
      const fallback = Number(stripped);
      return Number.isFinite(fallback) ? fallback : null;
    }
    const num = Number(cleaned.replace(/\./g, ""));
    return Number.isFinite(num) ? num : null;
  }

  // Caso 4: um único ponto sem vírgula (ex.: "1.500" vs "29.7" vs "0.125")
  if (dotCount === 1) {
    // Padrão inequívoco de milhar PT-BR: "1.500", "12.000", "250.000" (não começa com 0.)
    if (allowThousandDot && /^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(cleaned)) {
      const num = Number(cleaned.replace(/\./g, ""));
      return Number.isFinite(num) ? num : null;
    }
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }

  // Caso 5: somente dígitos (e sinal opcional)
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Detecta se o usuário ainda está no meio da digitação de um número/expressão
 * para evitar disparos precoces durante o debounce ao vivo.
 */
export function isIncompleteNumericInput(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s === "-" || s === "+") return true;
  // Terminando em separador decimal/milhar ou operador de dimensão/cor ("12,", "1.", "10x", "4x")
  if (/[.,xX×*=/+-]$/.test(s)) return true;
  return false;
}

/**
 * Multiplicador físico da unidade comercial para produção:
 * - Un / Conj / M² -> 1
 * - Ct (Cento) -> 100 peças
 * - Ml (Milheiro) -> 1.000 peças
 */
export function getFatorUnidadeComercial(unidade?: string | null): number {
  const norm = (unidade ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (norm === "ct" || norm === "cento" || norm === "centos") return 100;
  if (norm === "ml" || norm === "mil" || norm === "milheiro" || norm === "milheiros") return 1000;
  return 1;
}

/**
 * Converte quantidade comercial (ex.: 5 Ml) na quantidade física de peças produzidas (5.000).
 */
export function resolveQuantidadeProducao(
  quantidade: number,
  unidadeComercial?: string | null,
): number {
  const base = Number(quantidade);
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Math.max(0, Math.round(base * getFatorUnidadeComercial(unidadeComercial)));
}

/**
 * Rótulo curto para o preço unitário conforme a unidade comercial do item.
 */
export function formatUnidadeComercialLabel(unidade?: string | null): string {
  const fator = getFatorUnidadeComercial(unidade);
  if (fator === 1000) return "Preço / Ml";
  if (fator === 100) return "Preço / Ct";
  const clean = (unidade ?? "").trim();
  if (/^m[²2]$/i.test(clean)) return "Preço / m²";
  if (/^conj$/i.test(clean)) return "Preço / Conj";
  return "Preço Unitário";
}
