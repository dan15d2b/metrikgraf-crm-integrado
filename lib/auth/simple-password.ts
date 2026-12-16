/**
 * Helpers para autenticação interna simplificada da gráfica:
 * - Aceita senhas curtas/numéricas (4 a 5 caracteres, ex.: "1234") normalizando
 *   de forma transparente para o requisito interno do GoTrue (>= 6 chars),
 *   mantendo 100% de compatibilidade com senhas de 6+ caracteres já existentes.
 * - Permite login tanto por e-mail completo quanto por nome de usuário (ex.: "Daniel").
 */

const PIN_PREFIX = "mgpin::";

/**
 * Normaliza senhas curtas (4–5 chars) para compatibilidade com GoTrue sem exigir
 * alterar senhas longas já cadastradas.
 */
export function normalizeAuthPassword(raw: string): string {
  if (raw.length >= 4 && raw.length < 6) {
    return `${PIN_PREFIX}${raw}`;
  }
  return raw;
}

/** Normaliza nome de usuário / nome completo para comparação case-insensitive e sem acentos. */
export function normalizeLoginKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/** Gera slug de nome de usuário (ex.: "Daniel Brito" -> "daniel.brito", "Daniel" -> "daniel"). */
export function slugifyUsername(raw: string): string {
  return normalizeLoginKey(raw)
    .replace(/[^a-z0-9._-]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.{2,}/g, ".");
}

/**
 * Resolve o campo "Usuário ou e-mail" no cadastro direto de usuário:
 * - Se tiver "@", usa como e-mail real e deriva `username` do prefixo (ou do informado).
 * - Se não tiver "@", gera um e-mail interno `<username>@contcorte.local` e salva `username`.
 */
export function resolveDirectUserLogin(
  identifierRaw: string,
  fullName?: string,
): { email: string; username: string } {
  const trimmed = identifierRaw.trim();
  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    const prefix = email.split("@")[0] || slugifyUsername(fullName || "usuario");
    return { email, username: slugifyUsername(prefix) || "usuario" };
  }
  const username = slugifyUsername(trimmed || fullName || "usuario") || "usuario";
  return {
    email: `${username}@contcorte.local`,
    username,
  };
}

export interface LookupUserCandidate {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * Resolve um identificador de login (ex.: "Daniel", "daniel", "daniel@contcorte.local")
 * para o e-mail real cadastrado no GoTrue.
 */
export function matchUserEmailByIdentifier(
  identifierRaw: string,
  users: LookupUserCandidate[],
): string | null {
  const trimmed = identifierRaw.trim();
  if (!trimmed) return null;
  if (trimmed.includes("@")) return trimmed.toLowerCase();

  const key = normalizeLoginKey(trimmed);
  const slug = slugifyUsername(trimmed);

  // 1. Match exato por user_metadata.username
  for (const u of users) {
    if (!u.email) continue;
    const uname = typeof u.user_metadata?.username === "string"
      ? slugifyUsername(u.user_metadata.username)
      : "";
    if (uname && (uname === slug || uname === key)) {
      return u.email.toLowerCase();
    }
  }

  // 2. Match exato por e-mail interno <slug>@contcorte.local
  const localEmail = `${slug}@contcorte.local`;
  for (const u of users) {
    if (u.email && u.email.toLowerCase() === localEmail) {
      return u.email.toLowerCase();
    }
  }

  // 3. Match exato por full_name (case-insensitive sem acento)
  for (const u of users) {
    if (!u.email) continue;
    const full = typeof u.user_metadata?.full_name === "string"
      ? normalizeLoginKey(u.user_metadata.full_name)
      : "";
    if (full && full === key) {
      return u.email.toLowerCase();
    }
  }

  // 4. Match único por primeiro nome ou prefixo do e-mail
  const partialMatches = users.filter((u) => {
    if (!u.email) return false;
    const full = typeof u.user_metadata?.full_name === "string"
      ? normalizeLoginKey(u.user_metadata.full_name)
      : "";
    const firstWord = full.split(" ")[0] || "";
    const emailPrefix = slugifyUsername(u.email.split("@")[0] || "");
    return firstWord === key || emailPrefix === slug;
  });
  if (partialMatches.length === 1 && partialMatches[0]?.email) {
    return partialMatches[0].email.toLowerCase();
  }

  return null;
}
