import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import {
  formatCpfCnpj,
  formatTelefoneBR,
  isValidCnpjDigits,
  onlyDigits,
} from "@/lib/metrikgraf/validators/comercial";

export const dynamic = "force-dynamic";

interface CnpjLookupResult {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string | null;
  telefone: string | null;
  email: string | null;
  inscricao_estadual: string | null;
  endereco_completo: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
  cidade: string | null;
  uf: string | null;
  situacao: string | null;
  fonte: "brasilapi" | "cnpjws" | "receitaws";
}

function cleanStr(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 ? t : null;
}

function formatAddress(parts: {
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  uf?: string | null;
  cep?: string | null;
}): string | null {
  const rua = [parts.logradouro, parts.numero, parts.complemento].filter(Boolean).join(", ");
  const cidadeUf =
    parts.municipio && parts.uf
      ? `${parts.municipio}/${parts.uf}`
      : (parts.municipio ?? parts.uf ?? null);
  const cepFmt = parts.cep ? `CEP ${onlyDigits(parts.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : null;
  const full = [rua || null, parts.bairro || null, cidadeUf, cepFmt].filter(Boolean).join(" — ");
  return full || null;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "MetrikGraf-CRM/1.0",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as unknown;
    return json && typeof json === "object" && !Array.isArray(json)
      ? (json as Record<string, unknown>)
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryBrasilApi(digits: string): Promise<CnpjLookupResult | null> {
  const d = await fetchJsonWithTimeout(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
  if (!d) return null;
  const razao = cleanStr(d.razao_social);
  if (!razao) return null;

  const tipoLogr = cleanStr(d.descricao_tipo_de_logradouro);
  const logr = cleanStr(d.logradouro);
  const logradouro = [tipoLogr, logr].filter(Boolean).join(" ") || null;
  const telRaw = cleanStr(d.ddd_telefone_1) || cleanStr(d.ddd_telefone_2);
  const tel = telRaw && onlyDigits(telRaw).length >= 8 ? formatTelefoneBR(telRaw) : null;

  return {
    cnpj: formatCpfCnpj(digits),
    razao_social: razao,
    nome_fantasia: cleanStr(d.nome_fantasia),
    telefone: tel,
    email: cleanStr(d.email)?.toLowerCase() ?? null,
    inscricao_estadual: null,
    endereco_completo: formatAddress({
      logradouro,
      numero: cleanStr(d.numero),
      complemento: cleanStr(d.complemento),
      bairro: cleanStr(d.bairro),
      municipio: cleanStr(d.municipio),
      uf: cleanStr(d.uf),
      cep: cleanStr(d.cep),
    }),
    logradouro,
    numero: cleanStr(d.numero),
    complemento: cleanStr(d.complemento),
    bairro: cleanStr(d.bairro),
    cep: cleanStr(d.cep),
    cidade: cleanStr(d.municipio),
    uf: cleanStr(d.uf),
    situacao: cleanStr(d.descricao_situacao_cadastral),
    fonte: "brasilapi",
  };
}

async function queryCnpjWs(digits: string): Promise<CnpjLookupResult | null> {
  const d = await fetchJsonWithTimeout(`https://publica.cnpj.ws/cnpj/${digits}`);
  if (!d) return null;
  const razao = cleanStr(d.razao_social);
  if (!razao) return null;

  const est =
    d.estabelecimento && typeof d.estabelecimento === "object"
      ? (d.estabelecimento as Record<string, unknown>)
      : {};
  const cidadeObj =
    est.cidade && typeof est.cidade === "object" ? (est.cidade as Record<string, unknown>) : {};
  const estadoObj =
    est.estado && typeof est.estado === "object" ? (est.estado as Record<string, unknown>) : {};
  const ies = Array.isArray(est.inscricoes_estaduais)
    ? (est.inscricoes_estaduais as Array<Record<string, unknown>>)
    : [];
  const activeIe = ies.find((x) => x && x.ativo === true && typeof x.inscricao_estadual === "string") ?? ies[0];

  const ddd1 = cleanStr(est.ddd1);
  const tel1 = cleanStr(est.telefone1);
  const telCombined = ddd1 && tel1 ? `${ddd1}${tel1}` : tel1;
  const tel = telCombined && onlyDigits(telCombined).length >= 8 ? formatTelefoneBR(telCombined) : null;

  const logradouro = [cleanStr(est.tipo_logradouro), cleanStr(est.logradouro)]
    .filter(Boolean)
    .join(" ") || null;

  return {
    cnpj: formatCpfCnpj(digits),
    razao_social: razao,
    nome_fantasia: cleanStr(est.nome_fantasia),
    telefone: tel,
    email: cleanStr(est.email)?.toLowerCase() ?? null,
    inscricao_estadual: activeIe ? cleanStr(activeIe.inscricao_estadual) : null,
    endereco_completo: formatAddress({
      logradouro,
      numero: cleanStr(est.numero),
      complemento: cleanStr(est.complemento),
      bairro: cleanStr(est.bairro),
      municipio: cleanStr(cidadeObj.nome),
      uf: cleanStr(estadoObj.sigla),
      cep: cleanStr(est.cep),
    }),
    logradouro,
    numero: cleanStr(est.numero),
    complemento: cleanStr(est.complemento),
    bairro: cleanStr(est.bairro),
    cep: cleanStr(est.cep),
    cidade: cleanStr(cidadeObj.nome),
    uf: cleanStr(estadoObj.sigla),
    situacao: cleanStr(est.situacao_cadastral),
    fonte: "cnpjws",
  };
}

async function queryReceitaWs(digits: string): Promise<CnpjLookupResult | null> {
  const d = await fetchJsonWithTimeout(`https://www.receitaws.com.br/v1/cnpj/${digits}`);
  if (!d || d.status === "ERROR") return null;
  const razao = cleanStr(d.nome);
  if (!razao) return null;

  const telRaw = cleanStr(d.telefone)?.split("/")[0]?.trim() ?? null;
  const tel = telRaw && onlyDigits(telRaw).length >= 8 ? formatTelefoneBR(telRaw) : null;

  return {
    cnpj: formatCpfCnpj(digits),
    razao_social: razao,
    nome_fantasia: cleanStr(d.fantasia),
    telefone: tel,
    email: cleanStr(d.email)?.toLowerCase() ?? null,
    inscricao_estadual: null,
    endereco_completo: formatAddress({
      logradouro: cleanStr(d.logradouro),
      numero: cleanStr(d.numero),
      complemento: cleanStr(d.complemento),
      bairro: cleanStr(d.bairro),
      municipio: cleanStr(d.municipio),
      uf: cleanStr(d.uf),
      cep: cleanStr(d.cep),
    }),
    logradouro: cleanStr(d.logradouro),
    numero: cleanStr(d.numero),
    complemento: cleanStr(d.complemento),
    bairro: cleanStr(d.bairro),
    cep: cleanStr(d.cep),
    cidade: cleanStr(d.municipio),
    uf: cleanStr(d.uf),
    situacao: cleanStr(d.situacao),
    fonte: "receitaws",
  };
}

type RouteCtx = { params: Promise<{ cnpj: string }> };

export async function GET(_req: NextRequest, ctx: RouteCtx): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "mg_orcamentos" });
  if (!authz.ok) return authz.response;

  const { cnpj } = await ctx.params;
  const digits = onlyDigits(cnpj);

  if (digits.length !== 14 || !isValidCnpjDigits(digits)) {
    return fail("validation_failed", "CNPJ inválido. Confira os 14 dígitos informados.", 422, {
      requestId,
    });
  }

  // Tenta CNPJ.ws (traz Inscrição Estadual!), BrasilAPI e ReceitaWS em cascata
  const result =
    (await queryBrasilApi(digits)) ??
    (await queryCnpjWs(digits)) ??
    (await queryReceitaWs(digits));

  if (!result) {
    return fail(
      "upstream_unavailable",
      "Não foi possível consultar este CNPJ na Receita Federal no momento. Tente novamente em instantes.",
      502,
      { requestId },
    );
  }

  return ok(result, { requestId });
}
