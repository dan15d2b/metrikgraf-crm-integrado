import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { MachinePayload, SubstratePayload } from "@/lib/metrikgraf/validators/cadastros";

export type ZeniteImportDestino =
  | "substrato_folha"
  | "substrato_chapa"
  | "substrato_bobina"
  | "insumo_estoque"
  | "acabamento_extra";

export interface ImportedMachineCandidate {
  id: string;
  selecionado: boolean;
  secaoOrigem: string;
  nome: string;
  categoria: MachinePayload["categoria"];
  tipoAlimentacao: MachinePayload["tipo_alimentacao"];
  custoHora: number;
  unidadeVelocidade: string;
  velocidadeNominal: number;
  formatoMinWmm: number;
  formatoMinHmm: number;
  formatoMaxWmm: number;
  formatoMaxHmm: number;
  manchaWmm: number;
  manchaHmm: number;
  matchedPresetCodigo: string | null;
  matchedPresetNome: string | null;
  machinePayload: MachinePayload;
}

export interface ImportedSubstrateCandidate {
  id: string;
  selecionado: boolean;
  codigo: string;
  nome: string;
  descricaoComercial: string;
  secaoOrigem: string;
  unidadeOriginal: string;
  destinoClassificado: ZeniteImportDestino;
  formatoTipo: "folha" | "chapa" | "bobina";
  larguraMm: number;
  alturaMm: number;
  gramaturaG: number;
  espessuraMm: number;
  custoUnitario: number | null;
  custoUnitarioSugerido: number | null;
  semValorOriginal: boolean;
  matchedPresetCodigo: string | null;
  matchedPresetNome: string | null;
}

export function decodeLegacyCsvBuffer(input: ArrayBuffer | Uint8Array): string {
  const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(u8);
    if (text.includes("\uFFFD")) {
      throw new Error("invalid-utf8");
    }
  } catch {
    text = new TextDecoder("windows-1252").decode(u8);
  }
  return text.replace(/^\uFEFF/, "").trim();
}

function stripAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function parsePtNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/R\$/gi, "").replace(/\s+/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseDimensionsMm(raw: string | undefined): { w: number; h: number } {
  if (!raw) return { w: 0, h: 0 };
  const s = raw.trim().toLowerCase();
  const multi = s.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/);
  if (multi) {
    return {
      w: Math.round(Number(multi[1]!.replace(",", "."))),
      h: Math.round(Number(multi[2]!.replace(",", "."))),
    };
  }
  const single = s.match(/(\d+(?:[.,]\d+)?)/);
  if (single) {
    return { w: Math.round(Number(single[1]!.replace(",", "."))), h: 0 };
  }
  return { w: 0, h: 0 };
}

function extractSpecsFromName(name: string): {
  wMm: number;
  hMm: number;
  gramaturaG: number;
  espessuraMm: number;
} {
  const norm = stripAccents(name);
  let wMm = 0;
  let hMm = 0;
  let gramaturaG = 0;
  let espessuraMm = 0;

  const dimCm = norm.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(cm|m|mm)?/);
  if (dimCm) {
    const n1 = Number(dimCm[1]!.replace(",", "."));
    const n2 = Number(dimCm[2]!.replace(",", "."));
    const unit = dimCm[3] ?? (n1 <= 10 && n2 <= 10 ? "m" : "cm");
    const mult = unit === "m" ? 1000 : unit === "mm" ? 1 : 10;
    wMm = Math.round(n1 * mult);
    hMm = Math.round(n2 * mult);
  } else {
    const dimM = norm.match(/(\d+(?:[.,]\d+)?)\s*(?:m|mt|mts)\b/);
    if (dimM && Number(dimM[1]!.replace(",", ".")) <= 5) {
      wMm = Math.round(Number(dimM[1]!.replace(",", ".")) * 1000);
    }
  }

  const mmMatch = norm.match(/\b0?(\d+(?:[.,]\d+)?)\s*mm\b/);
  if (mmMatch) {
    espessuraMm = Number(mmMatch[1]!.replace(",", "."));
  }

  const gMatch = norm.match(/\b(\d{2,3})\s*g(?:r|s)?\b/);
  if (gMatch) {
    gramaturaG = Number(gMatch[1]!);
  }

  return { wMm, hMm, gramaturaG, espessuraMm };
}

function matchCatalogByName<T extends { nome: string; preset_origem_codigo?: string | null }>(
  rawName: string,
  catalog: T[]
): T | null {
  const tokens = stripAccents(rawName)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !["chapa", "papel", "adesivo", "imprimax", "press"].includes(t));
  if (tokens.length === 0) return null;

  let best: T | null = null;
  let bestScore = 0;

  for (const item of catalog) {
    const hay = stripAccents(item.nome);
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += tk.length >= 4 ? 2 : 1;
    }
    if (score >= 2 && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

export function parseZeniteImpressorasCsv(
  rawText: string,
  catalogMachines: MachineRecord[] = []
): ImportedMachineCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  let currentSection = "Geral";
  const result: ImportedMachineCandidate[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (stripAccents(line).startsWith("descricao interna") || stripAccents(line).startsWith("descri")) {
      if (line.includes(";")) continue;
    }
    if (!line.includes(";")) {
      const secMatch = line.match(/tipo\s+m[aá]q[^:]*:\s*(.+)$/i);
      if (secMatch) currentSection = secMatch[1]!.trim();
      continue;
    }

    const cols = line.split(";").map((c) => c.trim());
    const nome = cols[0] ?? "";
    if (!nome || stripAccents(nome).startsWith("descricao interna")) continue;

    const custoHora = parsePtNumber(cols[1]);
    const minDim = parseDimensionsMm(cols[3]);
    const maxDim = parseDimensionsMm(cols[4]);
    const manchaDim = parseDimensionsMm(cols[5]);

    const normNome = stripAccents(nome);
    const normSec = stripAccents(currentSection);

    const isRollOnly =
      (maxDim.w > 0 && maxDim.h === 0) ||
      normNome.includes("mimaki") ||
      normNome.includes("roland") ||
      normNome.includes("plotter") ||
      normNome.includes("swj") ||
      (normSec.includes("digital") && !normNome.includes("xerox") && !normNome.includes("konica") && !normNome.includes("ricoh"));

    const isSemImpressao = normNome.includes("sem impressao") || normNome.includes("cnc") || normNome.includes("router");
    const isOffset = normSec.includes("offset") || normNome.includes("heidelberg") || normNome.includes("ryobi") || normNome.includes("offset");

    const matched = matchCatalogByName(nome, catalogMachines);

    const categoria: MachinePayload["categoria"] = isSemImpressao
      ? "router_cnc"
      : isRollOnly
        ? "plotter_solvente"
        : isOffset
          ? "offset_plana"
          : matched?.categoria ?? "digital_toner";

    const tipoAlimentacao: MachinePayload["tipo_alimentacao"] = isSemImpressao
      ? "corte_cnc"
      : isRollOnly
        ? "bobina_rolo"
        : "folha_plana";

    const wMax = maxDim.w > 0 ? Math.min(maxDim.w, 50000) : matched?.formato_max_w_mm ?? (isRollOnly ? 1600 : 330);
    const hMax = maxDim.h > 0 ? Math.min(maxDim.h, 50000) : isRollOnly ? 0 : matched?.formato_max_h_mm ?? 480;
    const pinca = isRollOnly || isSemImpressao
      ? 0
      : matched?.pinca_mm ?? (manchaDim.h > 0 && maxDim.h > manchaDim.h ? Math.max(5, Math.round((maxDim.h - manchaDim.h) / 2)) : 5);

    const unidadeVelocidade = isRollOnly ? "m2/h" : isSemImpressao ? "mm/min" : matched?.unidade_velocidade ?? "fls/h";
    const velocidadeNominal = matched?.velocidade_nominal ?? (isRollOnly ? 14 : isSemImpressao ? 4500 : isOffset ? 6000 : 2200);
    const custoManualVal = custoHora > 0 ? custoHora : matched?.custo_hora_rkw_efetivo ?? 0;

    const machinePayload: MachinePayload = {
      preset_origem_codigo: matched?.preset_origem_codigo ?? null,
      rkw_centro_custo_id: null,
      nome,
      fabricante: matched?.fabricante ?? "",
      modelo: matched?.modelo ?? "",
      categoria,
      grupo_maquina: isSemImpressao ? "acabamento" : tipoAlimentacao === "corte_cnc" ? "corte_cnc" : "impressao",
      tipo_alimentacao: tipoAlimentacao,
      tipos_midia_json: tipoAlimentacao === "bobina_rolo" ? ["bobina"] : tipoAlimentacao === "corte_cnc" ? ["chapa", "bobina"] : ["folha"],
      perfis_velocidade_json: matched?.perfis_velocidade_json ?? [
        {
          id: "padrao",
          label: "Padrão",
          velocidade_nominal: velocidadeNominal,
          unidade_velocidade: unidadeVelocidade,
          padrao: true,
        },
      ],
      operador_tempo_integral: matched?.operador_tempo_integral ?? true,
      formato_max_w_mm: wMax,
      formato_max_h_mm: hMax,
      formato_min_w_mm: minDim.w,
      formato_min_h_mm: minDim.h,
      pinca_mm: pinca,
      contrapinca_mm: pinca,
      margem_lateral_mm: isRollOnly ? 10 : 5,
      kerf_mm: matched?.kerf_mm ?? 0,
      cores_suportadas_json: matched?.cores_suportadas_json ?? (isSemImpressao ? ["sem_impressao"] : ["4x0", "4x4"]),
      modos_impressao_json: matched?.modos_impressao_json ?? ["Padrao"],
      tempo_acerto_min: matched?.tempo_acerto_min ?? (isOffset ? 35 : isRollOnly ? 8 : 5),
      perda_acerto_fixa: matched?.perda_acerto_fixa ?? (isOffset ? 30 : 2),
      perda_variavel_pct: matched?.perda_variavel_pct ?? (isOffset ? 3 : 1),
      velocidade_nominal: velocidadeNominal,
      unidade_velocidade: unidadeVelocidade,
      fator_eficiencia: matched?.fator_eficiencia ?? 0.8,
      consumo_kwh: matched?.consumo_kwh ?? 0,
      valor_equipamento: matched?.valor_equipamento ?? 0,
      valor_residual: matched?.valor_residual ?? 0,
      vida_util_meses: 60,
      horas_mes_referencia: 160,
      depreciacao_hora: matched?.depreciacao_hora ?? 0,
      custo_hora_rkw_manual: custoManualVal,
      custo_hora_rkw_efetivo: custoManualVal,
      custo_insumo_json: matched?.custo_insumo_json ?? (
        tipoAlimentacao === "folha_plana" && !isOffset
          ? { tipo: "clique_digital", cor_media: 0.28, pb: 0.06 }
          : tipoAlimentacao === "bobina_rolo"
            ? { tipo: "tinta_m2", tinta_m2: 4.8 }
            : { tipo: "hora_ferramenta", custo_hora_ferramenta: 0 }
      ),
      parametros_especificos_json: {
        ...(matched?.parametros_especificos_json ?? {}),
        base_clique: matched?.parametros_especificos_json?.base_clique ?? "folha_maquina",
        origem_importacao: "zenite_csv",
        secao_origem: currentSection,
      },
      ativo: true,
    };

    result.push({
      id: `imp-maq-${i}`,
      selecionado: true,
      secaoOrigem: currentSection,
      nome,
      categoria,
      tipoAlimentacao,
      custoHora,
      unidadeVelocidade,
      velocidadeNominal,
      formatoMinWmm: minDim.w,
      formatoMinHmm: minDim.h,
      formatoMaxWmm: wMax,
      formatoMaxHmm: hMax,
      manchaWmm: manchaDim.w,
      manchaHmm: manchaDim.h,
      matchedPresetCodigo: matched?.preset_origem_codigo ?? null,
      matchedPresetNome: matched?.nome ?? null,
      machinePayload,
    });
  }

  return result;
}

export function classifyZeniteSubstrateRow(params: {
  nome: string;
  secaoOrigem: string;
  unidade: string;
}): ZeniteImportDestino {
  const n = stripAccents(params.nome);
  const sec = stripAccents(params.secaoOrigem);

  if (
    n.includes("custos extras") ||
    n.includes("custo entrada") ||
    n.includes("cliche") ||
    n.includes("aluguel de box")
  ) {
    return "acabamento_extra";
  }

  const isInsumo =
    n.includes("abracadeira") ||
    n.includes("barra de aluminio") ||
    n.includes("bastao") ||
    n.startsWith("caixa ") ||
    n.includes("canudo") ||
    n.includes("capa pp") ||
    n.includes("cola") ||
    n.includes("cordao") ||
    n.includes("fita ") ||
    n.includes("velcro") ||
    n.includes("envelope") ||
    n.includes("sacola") ||
    n.includes("ilhos") ||
    n.includes("ponteira") ||
    n.includes("parafuso") ||
    n.includes("metalon") ||
    n.includes("chapa terceiros");
  if (isInsumo) {
    return "insumo_estoque";
  }

  const isChapa =
    n.includes("acrilico") ||
    n.startsWith("chapa ") ||
    n.includes("pvc expandido") ||
    n.includes("chapa ps") ||
    n.includes("acm") ||
    n.includes("mdf") ||
    n.includes("foam") ||
    n.includes("policarbonato");
  if (isChapa) {
    return "substrato_chapa";
  }

  const isBobina =
    sec.includes("bobina") ||
    n.includes("lona") ||
    n.includes("vinil") ||
    n.includes("bopp") ||
    n.includes("dtf") ||
    n.includes("manta magnetica") ||
    n.includes("mascara de transf") ||
    n.includes("plastificacao") ||
    (n.includes("adesivo") && (params.unidade === "mts" || params.unidade === "mt2"));
  if (isBobina) {
    return "substrato_bobina";
  }

  return "substrato_folha";
}

export function parseZeniteSubstratosCsv(
  rawText: string,
  catalogSubstrates: SubstrateRecord[] = []
): ImportedSubstrateCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  let currentSection = "Folha";
  const result: ImportedSubstrateCandidate[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.includes(";")) {
      const secMatch = line.match(/tipo\s+de\s+substrato\s*:\s*(.+)$/i);
      if (secMatch) currentSection = secMatch[1]!.trim();
      continue;
    }

    const cols = line.split(";").map((c) => c.trim());
    const codigo = cols[0] ?? "";
    const nome = cols[1] ?? "";
    if (!codigo || !nome || stripAccents(codigo).startsWith("cod")) continue;

    const descricaoComercial = cols[2] || nome;
    const secaoRow = cols[3] || currentSection;
    const unidade = (cols[6] || "un").toLowerCase();
    const valorExtra = cols[8] ? parsePtNumber(cols[8]) : 0;

    const destinoClassificado = classifyZeniteSubstrateRow({
      nome,
      secaoOrigem: secaoRow,
      unidade,
    });

    const formatoTipo: "folha" | "chapa" | "bobina" =
      destinoClassificado === "substrato_chapa"
        ? "chapa"
        : destinoClassificado === "substrato_bobina"
          ? "bobina"
          : "folha";

    const specs = extractSpecsFromName(nome);
    const matched = matchCatalogByName(nome, catalogSubstrates);

    const larguraMm =
      specs.wMm > 0
        ? specs.wMm
        : matched?.largura_mm ??
          (formatoTipo === "chapa" ? 2000 : formatoTipo === "bobina" ? 1520 : 660);
    const alturaMm =
      specs.hMm > 0
        ? specs.hMm
        : formatoTipo === "bobina"
          ? 0
          : matched?.altura_mm ?? (formatoTipo === "chapa" ? 1000 : 960);

    const custoSugerido = matched?.custo_unitario ?? null;
    const custoUnitario = valorExtra > 0 ? valorExtra : custoSugerido;

    result.push({
      id: `imp-sub-${i}-${codigo}`,
      selecionado: destinoClassificado !== "acabamento_extra",
      codigo,
      nome,
      descricaoComercial,
      secaoOrigem: secaoRow,
      unidadeOriginal: unidade,
      destinoClassificado,
      formatoTipo,
      larguraMm,
      alturaMm,
      gramaturaG: specs.gramaturaG > 0 ? specs.gramaturaG : matched?.gramatura_g ?? 0,
      espessuraMm: specs.espessuraMm > 0 ? specs.espessuraMm : matched?.espessura_mm ?? 0,
      custoUnitario,
      custoUnitarioSugerido: custoSugerido,
      semValorOriginal: valorExtra <= 0,
      matchedPresetCodigo: matched?.preset_origem_codigo ?? null,
      matchedPresetNome: matched?.nome ?? null,
    });
  }

  return result;
}

export function buildSubstratePayloadFromImport(
  item: ImportedSubstrateCandidate
): SubstratePayload {
  const isChapa = item.destinoClassificado === "substrato_chapa";
  const isBobina = item.destinoClassificado === "substrato_bobina";
  return {
    preset_origem_codigo: item.matchedPresetCodigo,
    nome: item.nome,
    categoria: isChapa ? "chapas_rigidas" : isBobina ? "bobinas_vinis" : "papeis",
    origem: "Nacional",
    formato_tipo: item.formatoTipo,
    largura_mm: Math.max(100, item.larguraMm),
    altura_mm: isBobina ? 0 : Math.max(100, item.alturaMm),
    gramatura_g: item.gramaturaG,
    espessura_mm: item.espessuraMm,
    peso_kg: 0,
    sentido_fibra: "livre",
    unidade_compra: isChapa ? "chapa" : isBobina ? "m2" : "folha",
    unidade_consumo: isChapa ? "chapa" : isBobina ? "m2" : "folha",
    fator_conversao: 1,
    custo_unitario: Math.max(0.01, item.custoUnitario ?? 0),
    perda_tecnica_pct: isChapa ? 3 : 2,
    estoque_atual: 0,
    estoque_minimo: isChapa ? 2 : isBobina ? 10 : 50,
    aceita_retalho_util: true,
    retalho_min_w_mm: 150,
    retalho_min_h_mm: 210,
    regras_calculo_json: {
      perfil_base: item.nome.split(/\s+/).slice(0, 3).join(" "),
      origem_importacao: "zenite_csv",
      codigo_legado: item.codigo,
    },
    ativo: true,
  };
}

/** Aliases públicos para a suíte integrada (Fase 3+). */
export const parseZeniteMachinesCsv = parseZeniteImpressorasCsv;
export const parseZeniteSubstratesCsv = parseZeniteSubstratosCsv;
