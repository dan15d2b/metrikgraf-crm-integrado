import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const systemUpdateSettingsSchema = z.object({
  auto_update_enabled: z.boolean().default(false),
  frequencia: z.enum(["15m", "1h", "6h", "diaria_03h"]).default("1h"),
  repo_slug: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, "Informe no formato usuario/repositorio")
    .default("dan15d2b/metrikgraf-crm-integrado"),
  branch: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[A-Za-z0-9_./-]+$/)
    .default("main"),
  webhook_url: z.string().trim().max(500).default(""),
  github_token: z.string().trim().max(300).optional(),
  last_checked_at: z.string().nullable().default(null),
  last_triggered_at: z.string().nullable().default(null),
  pending_update_requested_at: z.string().nullable().default(null),
});

export type SystemUpdateSettings = z.infer<typeof systemUpdateSettingsSchema>;

/** Versão segura enviada à UI — nunca devolve o token GitHub em texto puro. */
export type PublicSystemUpdateSettings = Omit<SystemUpdateSettings, "github_token"> & {
  has_github_token: boolean;
};

export const DEFAULT_SYSTEM_UPDATE_SETTINGS: SystemUpdateSettings =
  systemUpdateSettingsSchema.parse({});

export function lerConfigSystemUpdate(
  settings: Record<string, unknown> | null | undefined,
): SystemUpdateSettings {
  const raw = settings && typeof settings === "object" ? settings.system_update : undefined;
  return systemUpdateSettingsSchema.catch(DEFAULT_SYSTEM_UPDATE_SETTINGS).parse(raw ?? {});
}

export function sanitizarConfigSystemUpdate(
  config: SystemUpdateSettings,
): PublicSystemUpdateSettings {
  const { github_token, ...rest } = config;
  return {
    ...rest,
    has_github_token: Boolean(github_token?.trim() || process.env.GITHUB_TOKEN?.trim()),
  };
}

export interface LocalVersionInfo {
  version: string;
  sha: string;
  full_sha: string;
  commit_date: string | null;
  commit_message: string | null;
}

let cachedLocal: LocalVersionInfo | null = null;

function readPackageVersion(): string {
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const raw = fs.readFileSync(pkgPath, "utf8");
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version?.trim() || "1.0.0";
  } catch {
    return "1.0.0";
  }
}

function readBuildInfoFile(): {
  sha?: string;
  commit_date?: string;
  commit_message?: string;
} | null {
  try {
    const infoPath = path.join(process.cwd(), ".build-info.json");
    if (!fs.existsSync(infoPath)) return null;
    const raw = fs.readFileSync(infoPath, "utf8");
    return JSON.parse(raw) as {
      sha?: string;
      commit_date?: string;
      commit_message?: string;
    };
  } catch {
    return null;
  }
}

export function lerVersaoLocal(forceRefresh = false): LocalVersionInfo {
  if (cachedLocal && !forceRefresh) return cachedLocal;

  const envVer =
    process.env.NEXT_PUBLIC_APP_VERSION?.trim() || process.env.APP_VERSION?.trim() || "";
  const pkgVersion =
    envVer && envVer.toLowerCase() !== "dev" ? envVer : readPackageVersion();

  const buildInfo = readBuildInfoFile();
  let fullSha =
    process.env.GIT_COMMIT_SHA?.trim() ||
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    buildInfo?.sha?.trim() ||
    "";
  let commitDate: string | null = buildInfo?.commit_date?.trim() || null;
  let commitMessage: string | null = buildInfo?.commit_message?.trim() || null;

  if (!fullSha) {
    try {
      const out = execSync("git log -1 --format=%H%n%cI%n%s", {
        cwd: process.cwd(),
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString("utf8")
        .trim();
      const [h, d, m] = out.split("\n");
      if (h) fullSha = h.trim();
      if (d) commitDate = d.trim();
      if (m) commitMessage = m.trim();
    } catch {
      // Sem git no container — usa versão do package.json + .build-info.json
    }
  }

  const sha = fullSha ? fullSha.slice(0, 7) : "";
  cachedLocal = {
    version: pkgVersion.replace(/^v/i, ""),
    sha,
    full_sha: fullSha,
    commit_date: commitDate,
    commit_message: commitMessage,
  };
  return cachedLocal;
}

export interface RemoteCheckResult {
  checked: boolean;
  latest_sha: string | null;
  latest_full_sha: string | null;
  latest_commit_date: string | null;
  latest_commit_message: string | null;
  update_available: boolean;
  error?: string | null;
}

const remoteCache = new Map<string, { at: number; data: RemoteCheckResult }>();
const REMOTE_CACHE_TTL_MS = 3 * 60 * 1000;

function tryLocalGitLsRemote(branch: string): string | null {
  if (!/^[A-Za-z0-9_./-]+$/.test(branch)) return null;
  try {
    const out = execSync(`git ls-remote origin refs/heads/${branch}`, {
      cwd: process.cwd(),
      timeout: 4000,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString("utf8")
      .trim();
    const firstSha = out.split(/\s+/)[0]?.trim() ?? "";
    return /^[0-9a-f]{40}$/i.test(firstSha) ? firstSha : null;
  } catch {
    return null;
  }
}

function isDifferentSha(localFullSha: string, latestFullSha: string | null): boolean {
  if (!latestFullSha || !localFullSha) return false;
  return !latestFullSha.startsWith(localFullSha) && !localFullSha.startsWith(latestFullSha);
}

export async function verificarAtualizacaoRemota(params: {
  repoSlug: string;
  branch: string;
  localFullSha: string;
  githubToken?: string | null;
  force?: boolean;
}): Promise<RemoteCheckResult> {
  const token = params.githubToken?.trim() || process.env.GITHUB_TOKEN?.trim() || "";
  const key = `${params.repoSlug}@${params.branch}:${token ? "auth" : "pub"}`;
  const now = Date.now();
  const hit = remoteCache.get(key);
  if (!params.force && hit && now - hit.at < REMOTE_CACHE_TTL_MS) {
    return {
      ...hit.data,
      update_available: isDifferentSha(params.localFullSha, hit.data.latest_full_sha),
    };
  }

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "sistema-crm-update-checker",
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(
      `https://api.github.com/repos/${params.repoSlug}/commits/${encodeURIComponent(params.branch)}`,
      {
        headers,
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      },
    );

    if (!res.ok) {
      // Fallback via git ls-remote quando o repositório é privado e o servidor já possui credencial git
      const gitSha = tryLocalGitLsRemote(params.branch);
      if (gitSha) {
        const data: RemoteCheckResult = {
          checked: true,
          latest_sha: gitSha.slice(0, 7),
          latest_full_sha: gitSha,
          latest_commit_date: null,
          latest_commit_message: null,
          update_available: isDifferentSha(params.localFullSha, gitSha),
          error: null,
        };
        remoteCache.set(key, { at: now, data });
        return data;
      }

      const errorMsg =
        res.status === 404
          ? "Repositório não encontrado ou privado no GitHub (HTTP 404). Se o repositório for privado, informe um Token do GitHub (somente leitura) abaixo."
          : res.status === 401 || res.status === 403
            ? `Acesso negado ou limite atingido na API do GitHub (HTTP ${res.status}). Verifique o Token do GitHub abaixo.`
            : `GitHub respondeu HTTP ${res.status}.`;

      return {
        checked: false,
        latest_sha: null,
        latest_full_sha: null,
        latest_commit_date: null,
        latest_commit_message: null,
        update_available: false,
        error: errorMsg,
      };
    }

    const json = (await res.json()) as {
      sha?: string;
      commit?: {
        message?: string;
        committer?: { date?: string };
      };
    };

    const latestFullSha = typeof json.sha === "string" ? json.sha.trim() : null;
    const latestSha = latestFullSha ? latestFullSha.slice(0, 7) : null;
    const latestDate = json.commit?.committer?.date ?? null;
    const latestMsg = json.commit?.message?.split("\n")[0]?.trim() ?? null;

    const data: RemoteCheckResult = {
      checked: true,
      latest_sha: latestSha,
      latest_full_sha: latestFullSha,
      latest_commit_date: latestDate,
      latest_commit_message: latestMsg,
      update_available: isDifferentSha(params.localFullSha, latestFullSha),
      error: null,
    };
    remoteCache.set(key, { at: now, data });
    return data;
  } catch (err) {
    const gitSha = tryLocalGitLsRemote(params.branch);
    if (gitSha) {
      const data: RemoteCheckResult = {
        checked: true,
        latest_sha: gitSha.slice(0, 7),
        latest_full_sha: gitSha,
        latest_commit_date: null,
        latest_commit_message: null,
        update_available: isDifferentSha(params.localFullSha, gitSha),
        error: null,
      };
      remoteCache.set(key, { at: now, data });
      return data;
    }
    return {
      checked: false,
      latest_sha: null,
      latest_full_sha: null,
      latest_commit_date: null,
      latest_commit_message: null,
      update_available: false,
      error: err instanceof Error ? err.message.slice(0, 120) : "Falha de rede ao consultar o GitHub.",
    };
  }
}
