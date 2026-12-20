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
  last_checked_at: z.string().nullable().default(null),
  last_triggered_at: z.string().nullable().default(null),
  pending_update_requested_at: z.string().nullable().default(null),
});

export type SystemUpdateSettings = z.infer<typeof systemUpdateSettingsSchema>;

export const DEFAULT_SYSTEM_UPDATE_SETTINGS: SystemUpdateSettings =
  systemUpdateSettingsSchema.parse({});

export function lerConfigSystemUpdate(
  settings: Record<string, unknown> | null | undefined,
): SystemUpdateSettings {
  const raw = settings && typeof settings === "object" ? settings.system_update : undefined;
  return systemUpdateSettingsSchema.catch(DEFAULT_SYSTEM_UPDATE_SETTINGS).parse(raw ?? {});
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

export function lerVersaoLocal(forceRefresh = false): LocalVersionInfo {
  if (cachedLocal && !forceRefresh) return cachedLocal;

  const pkgVersion =
    process.env.NEXT_PUBLIC_APP_VERSION?.trim() ||
    process.env.APP_VERSION?.trim() ||
    readPackageVersion();

  let fullSha =
    process.env.GIT_COMMIT_SHA?.trim() ||
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    "";
  let commitDate: string | null = null;
  let commitMessage: string | null = null;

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
      // Sem git no container — usa versão do package.json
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

export async function verificarAtualizacaoRemota(params: {
  repoSlug: string;
  branch: string;
  localFullSha: string;
  force?: boolean;
}): Promise<RemoteCheckResult> {
  const key = `${params.repoSlug}@${params.branch}`;
  const now = Date.now();
  const hit = remoteCache.get(key);
  if (!params.force && hit && now - hit.at < REMOTE_CACHE_TTL_MS) {
    const updateAvailable = Boolean(
      hit.data.latest_full_sha &&
        params.localFullSha &&
        !hit.data.latest_full_sha.startsWith(params.localFullSha) &&
        !params.localFullSha.startsWith(hit.data.latest_full_sha),
    );
    return { ...hit.data, update_available: updateAvailable };
  }

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "sistema-crm-update-checker",
    };
    const ghToken = process.env.GITHUB_TOKEN?.trim();
    if (ghToken) headers.Authorization = `Bearer ${ghToken}`;

    const res = await fetch(
      `https://api.github.com/repos/${params.repoSlug}/commits/${encodeURIComponent(params.branch)}`,
      {
        headers,
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      },
    );

    if (!res.ok) {
      return {
        checked: false,
        latest_sha: null,
        latest_full_sha: null,
        latest_commit_date: null,
        latest_commit_message: null,
        update_available: false,
        error: `GitHub respondeu HTTP ${res.status}`,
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

    const updateAvailable = Boolean(
      latestFullSha &&
        params.localFullSha &&
        !latestFullSha.startsWith(params.localFullSha) &&
        !params.localFullSha.startsWith(latestFullSha),
    );

    const data: RemoteCheckResult = {
      checked: true,
      latest_sha: latestSha,
      latest_full_sha: latestFullSha,
      latest_commit_date: latestDate,
      latest_commit_message: latestMsg,
      update_available: updateAvailable,
      error: null,
    };
    remoteCache.set(key, { at: now, data });
    return data;
  } catch (err) {
    return {
      checked: false,
      latest_sha: null,
      latest_full_sha: null,
      latest_commit_date: null,
      latest_commit_message: null,
      update_available: false,
      error: err instanceof Error ? err.message.slice(0, 120) : "Falha de rede",
    };
  }
}
