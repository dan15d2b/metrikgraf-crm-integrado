import { createHmac, timingSafeEqual } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSecret(): string {
  return (
    process.env.ORC_PUBLIC_TOKEN_SECRET ||
    process.env.OS_PUBLIC_TOKEN_SECRET ||
    process.env.INTERNAL_CRON_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "metrikgraf-orc-public-approval-v1"
  );
}

function assinarOrcamentoId(orcamentoId: string): string {
  return createHmac("sha256", getSecret())
    .update(`orc-public-v1:${orcamentoId.toLowerCase()}`)
    .digest("hex")
    .slice(0, 20);
}

/**
 * Gera token HMAC sem estado para aprovação pública de orçamento (`/orcamento/<token>`).
 * Usa `_` como separador para compatibilidade total com `PUBLIC_PATHS` (`[A-Za-z0-9_-]+`).
 */
export function gerarTokenPublicoOrcamento(orcamentoId: string): string {
  const cleanId = orcamentoId.trim().toLowerCase();
  return `${cleanId}_${assinarOrcamentoId(cleanId)}`;
}

/**
 * Valida token público de orçamento e devolve o UUID se autêntico, ou `null`.
 */
export function validarTokenPublicoOrcamento(token: string): string | null {
  const idx = token.lastIndexOf("_");
  if (idx <= 0) return null;
  const orcamentoId = token.slice(0, idx).trim().toLowerCase();
  const sig = token.slice(idx + 1).trim().toLowerCase();
  if (!UUID_RE.test(orcamentoId) || !/^[0-9a-f]{20}$/.test(sig)) return null;

  const expected = assinarOrcamentoId(orcamentoId);
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return null;
    return timingSafeEqual(a, b) ? orcamentoId : null;
  } catch {
    return null;
  }
}

export function montarUrlPublicaOrcamento(
  orcamentoId: string,
  baseUrl?: string | null,
): string {
  const token = gerarTokenPublicoOrcamento(orcamentoId);
  const origin = (
    baseUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    ""
  ).replace(/\/$/, "");
  return origin ? `${origin}/orcamento/${token}` : `/orcamento/${token}`;
}
