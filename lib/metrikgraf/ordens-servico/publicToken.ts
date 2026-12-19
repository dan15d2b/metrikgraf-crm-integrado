import { createHmac, timingSafeEqual } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSecret(): string {
  return (
    process.env.OS_PUBLIC_TOKEN_SECRET ||
    process.env.INTERNAL_CRON_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "metrikgraf-os-public-status-v1"
  );
}

function assinarOsId(osId: string): string {
  return createHmac("sha256", getSecret())
    .update(`os-public-v1:${osId.toLowerCase()}`)
    .digest("hex")
    .slice(0, 20);
}

/**
 * Gera token HMAC sem estado para acompanhamento público de O.S. (`/pedido/<token>`).
 * Usa `_` como separador para compatibilidade total com `PUBLIC_PATHS` (`[A-Za-z0-9_-]+`).
 */
export function gerarTokenPublicoOs(osId: string): string {
  const cleanId = osId.trim().toLowerCase();
  return `${cleanId}_${assinarOsId(cleanId)}`;
}

/**
 * Valida token público e devolve o `osId` (UUID) se autêntico, ou `null`.
 */
export function validarTokenPublicoOs(token: string): string | null {
  const idx = token.lastIndexOf("_");
  if (idx <= 0) return null;
  const osId = token.slice(0, idx).trim().toLowerCase();
  const sig = token.slice(idx + 1).trim().toLowerCase();
  if (!UUID_RE.test(osId) || !/^[0-9a-f]{20}$/.test(sig)) return null;

  const expected = assinarOsId(osId);
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return null;
    return timingSafeEqual(a, b) ? osId : null;
  } catch {
    return null;
  }
}

export function montarUrlAcompanhamentoOs(osId: string, baseUrl?: string | null): string {
  const token = gerarTokenPublicoOs(osId);
  const origin = (
    baseUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    ""
  ).replace(/\/$/, "");
  return origin ? `${origin}/pedido/${token}` : `/pedido/${token}`;
}
