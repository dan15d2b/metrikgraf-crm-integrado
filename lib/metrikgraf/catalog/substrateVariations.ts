import type { SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { SubstrateFormatTipo } from "@/lib/metrikgraf/catalog/categories";

export interface SubstrateVariationItem {
  id: string;
  especificacao: string;
  formatoLabel: string;
  larguraMm: number;
  alturaMm: number;
  gramaturaG: number;
  espessuraMm: number;
  custoUnitario: number;
  unidadeCompra: string;
  unidadeConsumo: string;
  fatorConversao: number;
  estoqueAtual: number;
  ativo: boolean;
}

export interface SubstrateVariationCandidate {
  key: string;
  profileKey: string;
  profileName: string;
  especificacao: string;
  formatoLabel: string;
  sourceSubstrateId: string;
  variationId: string | null;
  substrate: SubstrateRecord;
}

export interface SubstrateProfileGroup {
  profileKey: string;
  profileName: string;
  categoria: string;
  formatoTipo: SubstrateFormatTipo;
  especificacoes: string[];
  candidates: SubstrateVariationCandidate[];
}

function slugify(val: string): string {
  return val
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDimensionsLabel(s: {
  formatoTipo: SubstrateFormatTipo;
  larguraMm: number;
  alturaMm: number;
  secaoLarguraMm?: number;
  secaoAlturaMm?: number;
}): string {
  if (s.formatoTipo === "barra") {
    const compM = (Math.max(s.larguraMm, s.alturaMm, 1000) / 1000)
      .toFixed(2)
      .replace(".", ",");
    if (s.secaoLarguraMm && s.secaoAlturaMm) {
      return `${Math.round(s.secaoLarguraMm)}×${Math.round(s.secaoAlturaMm)}mm • Barra ${compM} m`;
    }
    return `Barra ${compM} m`;
  }
  if (s.formatoTipo === "liquido") {
    return "Frasco / Litro / Kg";
  }
  if (s.formatoTipo === "unidade") {
    return "Unidade / Peça";
  }
  const wCm = Number((s.larguraMm / 10).toFixed(1)).toString().replace(".", ",");
  const hCm = Number((s.alturaMm / 10).toFixed(1)).toString().replace(".", ",");
  if (s.formatoTipo === "bobina") {
    const wM = (s.larguraMm / 1000).toFixed(2).replace(".", ",");
    return `Bobina ${wM} m`;
  }
  return `${wCm}×${hCm} cm`;
}

export function inferSubstrateProfileName(s: SubstrateRecord): string {
  const regras = (s.regras_calculo_json ?? {}) as Record<string, unknown>;
  if (typeof regras.perfil_nome === "string" && regras.perfil_nome.trim().length > 1) {
    return regras.perfil_nome.trim();
  }

  const lower = s.nome.toLowerCase();
  if (lower.includes("adesivo couch")) return "Papel Adesivo Couché";
  if (lower.includes("adesivo offset")) return "Papel Adesivo Offset";
  if (lower.includes("couch")) return "Papel Couché";
  if (lower.includes("offset alta alvura") || lower.includes("papel offset")) return "Papel Offset";
  if (lower.includes("supremo")) return "Cartão Supremo (C1S)";
  if (lower.includes("triplex")) return "Cartão Triplex (C2S)";
  if (lower.includes("duplex")) return "Cartão Duplex (C1S)";
  if (lower.includes("kraft")) return "Papel Kraft Natural";
  if (lower.includes("reciclato")) return "Papel Reciclato";
  if (lower.includes("pólen") || lower.includes("polen")) return "Papel Pólen";
  if (lower.includes("color plus")) return "Papel Color Plus";
  if (lower.includes("holler") || lower.includes("paraná")) return "Papelão Paraná / Holler";
  if (lower.includes("lona frontlit")) return "Lona Frontlit";
  if (lower.includes("lona backlight")) return "Lona Backlight";
  if (lower.includes("lona blockout") || lower.includes("dupla face")) return "Lona Blockout";
  if (lower.includes("lona perfurada") || lower.includes("mesh")) return "Lona Mesh / Perfurada";
  if (lower.includes("chapa acm")) return "Chapa ACM";
  if (lower.includes("metalon")) return "Perfil Metalon";
  if (lower.includes("cantoneira")) return "Cantoneira Metálica";
  if (lower.includes("pvc expandido")) return "Chapa PVC Expandido";
  if (lower.includes("poliestireno") || lower.includes("chapa ps")) return "Chapa PS (Poliestireno)";
  if (lower.includes("acrílico") || lower.includes("acrilico")) return "Chapa Acrílico";
  if (lower.includes("mdf")) return "Chapa MDF";
  if (lower.includes("imprimax") && lower.includes("digimax")) return "Adesivo Vinil DigiMax";
  if (lower.includes("vinil jateado")) return "Adesivo Vinil Jateado";
  if (lower.includes("vinil blackout")) return "Adesivo Vinil Blackout";
  if (lower.includes("one way") || lower.includes("perfurado")) return "Adesivo Vinil Perfurado";

  return s.nome
    .replace(/\([^)]*\)/g, "")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:g|gr|mm)\b/gi, "")
    .replace(/\b(?:Nacional|Importado|Formato BB)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim() || s.nome;
}

export function inferSubstrateSpec(s: SubstrateRecord): string {
  const regras = (s.regras_calculo_json ?? {}) as Record<string, unknown>;
  if (typeof regras.variacao_especificacao === "string" && regras.variacao_especificacao.trim()) {
    return regras.variacao_especificacao.trim();
  }
  if (s.formato_tipo === "barra") {
    const secW = Number(regras.secao_largura_mm ?? 0);
    const secH = Number(regras.secao_altura_mm ?? 0);
    const chapa = typeof regras.parede_chapa === "string" ? regras.parede_chapa : "";
    if (secW > 0 && secH > 0) {
      return `${Math.round(secW)}×${Math.round(secH)}mm${chapa ? ` ${chapa.split(" ")[0]}` : ""}`;
    }
  }
  if (s.formato_tipo === "liquido") {
    const cor = typeof regras.cor_tinta === "string" ? regras.cor_tinta.trim() : "";
    const vol = Number(regras.volume_embalagem ?? 0);
    const un = typeof regras.unidade_embalagem === "string" ? regras.unidade_embalagem : "mL";
    if (cor && vol > 0) return `${cor} • ${vol}${un}`;
    if (cor) return cor;
  }
  if (s.formato_tipo === "unidade") {
    const spec =
      typeof regras.especificacao_tecnica === "string" ? regras.especificacao_tecnica.trim() : "";
    if (spec) return spec;
  }
  if (s.gramatura_g > 0 && s.formato_tipo !== "chapa") {
    return `${Math.round(s.gramatura_g)}g`;
  }
  if (s.espessura_mm > 0 && (s.formato_tipo === "chapa" || s.gramatura_g === 0)) {
    const esp = Number(s.espessura_mm.toFixed(2)).toString().replace(".", ",");
    return `${esp}mm`;
  }
  if (s.gramatura_g > 0) {
    return `${Math.round(s.gramatura_g)}g`;
  }
  return "Padrão";
}

export function readExtraVariationsFromSubstrate(s: SubstrateRecord): SubstrateVariationItem[] {
  const regras = (s.regras_calculo_json ?? {}) as Record<string, unknown>;
  const raw = regras.variacoes_extras;
  if (!Array.isArray(raw)) return [];
  const out: SubstrateVariationItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const larguraMm = Number(rec.larguraMm ?? rec.largura_mm ?? s.largura_mm);
    const alturaMm = Number(rec.alturaMm ?? rec.altura_mm ?? s.altura_mm);
    const custoUnitario = Number(rec.custoUnitario ?? rec.custo_unitario ?? s.custo_unitario);
    if (!Number.isFinite(larguraMm) || larguraMm <= 0) continue;
    out.push({
      id: String(rec.id ?? `var-${out.length + 1}`),
      especificacao: String(rec.especificacao ?? inferSubstrateSpec(s)),
      formatoLabel:
        String(rec.formatoLabel ?? "") ||
        formatDimensionsLabel({
          formatoTipo: s.formato_tipo,
          larguraMm,
          alturaMm,
        }),
      larguraMm,
      alturaMm: Number.isFinite(alturaMm) ? alturaMm : 0,
      gramaturaG: Number(rec.gramaturaG ?? rec.gramatura_g ?? s.gramatura_g) || 0,
      espessuraMm: Number(rec.espessuraMm ?? rec.espessura_mm ?? s.espessura_mm) || 0,
      custoUnitario: Number.isFinite(custoUnitario) ? custoUnitario : s.custo_unitario,
      unidadeCompra: String(rec.unidadeCompra ?? s.unidade_compra),
      unidadeConsumo: String(rec.unidadeConsumo ?? s.unidade_consumo),
      fatorConversao: Number(rec.fatorConversao ?? s.fator_conversao) || 1,
      estoqueAtual: Number(rec.estoqueAtual ?? 0) || 0,
      ativo: rec.ativo !== false,
    });
  }
  return out;
}

function inferBobinaAlternateWidthsMm(s: SubstrateRecord): number[] {
  if (s.formato_tipo !== "bobina") return [];
  const matches = [...s.nome.matchAll(/(\d[.,]\d{2})\s*(?:\/\s*|\s*m\b)/gi)];
  const widths = new Set<number>([s.largura_mm]);
  for (const m of matches) {
    const val = Number(m[1]!.replace(",", "."));
    if (Number.isFinite(val) && val >= 0.4 && val <= 5.5) {
      widths.add(Math.round(val * 1000));
    }
  }
  return Array.from(widths).filter((w) => w !== s.largura_mm);
}

export function buildSubstrateProfileGroups(
  substrates: SubstrateRecord[]
): SubstrateProfileGroup[] {
  const groupsMap = new Map<string, SubstrateProfileGroup>();

  for (const s of substrates) {
    if (!s.ativo) continue;
    const profileName = inferSubstrateProfileName(s);
    const profileKey = slugify(profileName) || s.id;
    const spec = inferSubstrateSpec(s);
    const fmtLabel = formatDimensionsLabel({
      formatoTipo: s.formato_tipo,
      larguraMm: s.largura_mm,
      alturaMm: s.altura_mm,
    });

    if (!groupsMap.has(profileKey)) {
      groupsMap.set(profileKey, {
        profileKey,
        profileName,
        categoria: s.categoria,
        formatoTipo: s.formato_tipo,
        especificacoes: [],
        candidates: [],
      });
    }
    const group = groupsMap.get(profileKey)!;
    const baseCode = s.preset_origem_codigo || s.id;

    group.candidates.push({
      key: baseCode,
      profileKey,
      profileName,
      especificacao: spec,
      formatoLabel: fmtLabel,
      sourceSubstrateId: s.id,
      variationId: null,
      substrate: s,
    });
    if (!group.especificacoes.includes(spec)) {
      group.especificacoes.push(spec);
    }

    const extras = readExtraVariationsFromSubstrate(s);
    for (const v of extras) {
      if (!v.ativo) continue;
      const vSub: SubstrateRecord = {
        ...s,
        id: `${s.id}::${v.id}`,
        preset_origem_codigo: `${baseCode}::${v.id}`,
        nome: `${profileName} ${v.especificacao} (${v.formatoLabel})`,
        largura_mm: v.larguraMm,
        altura_mm: v.alturaMm,
        gramatura_g: v.gramaturaG,
        espessura_mm: v.espessuraMm,
        custo_unitario: v.custoUnitario,
        unidade_compra: v.unidadeCompra,
        unidade_consumo: v.unidadeConsumo,
        fator_conversao: v.fatorConversao,
      };
      group.candidates.push({
        key: vSub.preset_origem_codigo!,
        profileKey,
        profileName,
        especificacao: v.especificacao,
        formatoLabel: v.formatoLabel,
        sourceSubstrateId: s.id,
        variationId: v.id,
        substrate: vSub,
      });
      if (!group.especificacoes.includes(v.especificacao)) {
        group.especificacoes.push(v.especificacao);
      }
    }

    const existingWidths = new Set(
      group.candidates
        .filter((c) => c.especificacao === spec)
        .map((c) => c.substrate.largura_mm)
    );
    for (const altW of inferBobinaAlternateWidthsMm(s)) {
      if (existingWidths.has(altW)) continue;
      const altLabel = formatDimensionsLabel({
        formatoTipo: "bobina",
        larguraMm: altW,
        alturaMm: s.altura_mm,
      });
      const altKey = `${baseCode}::boca-${altW}`;
      group.candidates.push({
        key: altKey,
        profileKey,
        profileName,
        especificacao: spec,
        formatoLabel: altLabel,
        sourceSubstrateId: s.id,
        variationId: `boca-${altW}`,
        substrate: {
          ...s,
          id: `${s.id}::boca-${altW}`,
          preset_origem_codigo: altKey,
          nome: `${profileName} ${spec} (${altLabel})`,
          largura_mm: altW,
        },
      });
    }
  }

  return Array.from(groupsMap.values());
}

export function findProfileForSubstrateCode(
  groups: SubstrateProfileGroup[],
  codigoOrId: string | null | undefined
): {
  group: SubstrateProfileGroup | null;
  candidate: SubstrateVariationCandidate | null;
} {
  if (!codigoOrId) return { group: null, candidate: null };
  for (const g of groups) {
    const match = g.candidates.find(
      (c) =>
        c.key === codigoOrId ||
        c.sourceSubstrateId === codigoOrId ||
        c.substrate.preset_origem_codigo === codigoOrId ||
        c.substrate.id === codigoOrId
    );
    if (match) return { group: g, candidate: match };
  }
  return { group: null, candidate: null };
}
