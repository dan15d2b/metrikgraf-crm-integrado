import { round } from "./math";

/**
 * Motor de Fórmulas Programáveis compatível com o GE4 (ContCorte).
 *
 * Avalia expressões determinísticas no formato do GE4 sem usar `eval` ou `Function`:
 *   - Variáveis padrão: QT, QTP, L1 (mm), L2 (mm), LMA (mm), MONT, PQ (quebra %),
 *     ACERTO (h), PROD (un/h ou m²/h ou m/h), PED (folhas), LOMB (mm), NCH,
 *     PAR1, PAR2, PAR3, CEM1, CEM2, CEM3, RENDIMENTO
 *   - Saídas padrão: RESULT (horas ou qtd), PRCUSTO (custo direto unitário/total),
 *     MAT1 (qtd material auxiliar), PRMAT1 (preço unitário do material auxiliar)
 */

export interface Ge4FormulaContext {
  /** Quantidade comercial do item (ex.: 1000 panfletos) */
  QT: number;
  /** Quantidade de peças/planos (normalmente = QT * paginasOuVias) */
  QTP: number;
  /** Largura da peça em mm */
  L1: number;
  /** Altura da peça em mm */
  L2: number;
  /** Lado maior da peça em mm */
  LMA?: number;
  /** Peças por folha (montagem) */
  MONT: number;
  /** Folhas brutas de máquina (pedidos/folhas) */
  PED: number;
  /** Percentual de quebra (%) */
  PQ?: number;
  /** Lombada em mm */
  LOMB?: number;
  /** Número de chapas */
  NCH?: number;
  /** Tempo de acerto em horas (ex.: 10 min = 0.1667 h) */
  ACERTO: number;
  /** Produtividade nominal (un/h, m/h ou m²/h) */
  PROD: number;
  /** Rendimento do material (ex.: un/kg) */
  RENDIMENTO?: number;
  /** Parâmetros manuais opcionais do operador (F7) */
  PAR1?: number;
  PAR2?: number;
  PAR3?: number;
  /** Dificuldade / flags booleanas (1=V, 0=F): Fácil, Médio, Difícil */
  CEM1?: number;
  CEM2?: number;
  CEM3?: number;
  /** Custo-hora RKW do centro de custo da máquina/acabamento */
  custoHoraRkw: number;
  /** Preço padrão do insumo auxiliar (MAT1) caso a fórmula não sobrescreva PRMAT1 */
  precoMaterialPadrao?: number;
}

export interface Ge4FormulaResult {
  sigla: string;
  nome: string;
  horas: number;
  custoHora: number;
  quantidadeMaterial: number;
  custoMaterial: number;
  custoDireto: number;
  custoTotal: number;
  variaveis: Record<string, number>;
  erro: string | null;
}

export interface Ge4FormulaPreset {
  codigoGe: string;
  sigla: string;
  nome: string;
  categoria: string;
  centroCustoCodigo: string;
  unidadeResultado: "h" | "un" | "m2" | "m";
  acertoMinPadrao: number;
  produtividadePadrao: number;
  precoMaterialPadrao: number;
  par1Label?: string;
  par1Default?: number;
  par2Label?: string;
  par2Default?: number;
  par3Label?: string;
  par3Default?: number;
  /** Linhas da fórmula no padrão GE4 */
  formula: string;
}

/**
 * Top 25 fórmulas programáveis mais usadas pela ContCorte nos 1.125 orçamentos reais do GE4.
 */
export const GE4_FORMULAS_CATALOGO: Ge4FormulaPreset[] = [
  {
    codigoGe: "372",
    sigla: "GUILHOT",
    nome: "Guilhotina (Corte + Refile)",
    categoria: "corte",
    centroCustoCodigo: "403",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 180,
    precoMaterialPadrao: 0,
    formula: "GOLPES=MAX(4, 4+SQRT(MONT)*2); LOTES=MAX(1, PED/300); RESULT=ACERTO+(GOLPES*LOTES/PROD)",
  },
  {
    codigoGe: "321",
    sigla: "REFILAR",
    nome: "Refilar (Perímetro)",
    categoria: "corte",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 5,
    produtividadePadrao: 120,
    precoMaterialPadrao: 0,
    formula: "PERIMETRO=((L1/1000*2)+(L2/1000*2)); RESULT=ACERTO+(QTP*PERIMETRO/PROD)",
  },
  {
    codigoGe: "401",
    sigla: "MEIOCORT",
    nome: "Corte e Vinco Digital (Meio-Corte)",
    categoria: "corte",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 15,
    precoMaterialPadrao: 0,
    par1Label: "Dificuldade (1=Fácil, 2=Médio, 3=Difícil)",
    par1Default: 2,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); FATOR=SE(PAR1=1, 1.5, SE(PAR1=3, 0.5, 1)); RESULT=ACERTO+(AREA/(PROD*FATOR))",
  },
  {
    codigoGe: "307",
    sigla: "RECPLOT",
    nome: "Recorte Plotter (Eletrônico)",
    categoria: "corte",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 12,
    precoMaterialPadrao: 0,
    par1Label: "Dificuldade (1=Fácil, 2=Médio, 3=Difícil)",
    par1Default: 2,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); FATOR=SE(PAR1=1, 1.5, SE(PAR1=3, 0.5, 1)); RESULT=ACERTO+(AREA/(PROD*FATOR))",
  },
  {
    codigoGe: "309",
    sigla: "RECROUTE",
    nome: "Recorte Router CNC",
    categoria: "corte",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 30,
    produtividadePadrao: 4,
    precoMaterialPadrao: 0,
    par1Label: "Dificuldade (1=Fácil 6m²/h, 2=Médio 4m²/h, 3=Difícil 1m²/h)",
    par1Default: 2,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); VEL=SE(PAR1=1, 6, SE(PAR1=3, 1, 4)); RESULT=ACERTO+(AREA/VEL)",
  },
  {
    codigoGe: "392",
    sigla: "BOPPFOIN",
    nome: "Laminação BOPP Fosca",
    categoria: "laminacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 40,
    precoMaterialPadrao: 0.6,
    par1Label: "Nº Lados (1=Frente, 2=Frente e Verso)",
    par1Default: 1,
    formula: "NLADOS=SE(PAR1>1, 2, 1); AREA=QTP*(L1/1000)*(L2/1000)*NLADOS*(1+PQ/100); MAT1=AREA; RESULT=ACERTO+(AREA/PROD)",
  },
  {
    codigoGe: "391",
    sigla: "BOPPBRIN",
    nome: "Laminação BOPP Brilho",
    categoria: "laminacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 40,
    precoMaterialPadrao: 0.6,
    par1Label: "Nº Lados (1=Frente, 2=Frente e Verso)",
    par1Default: 1,
    formula: "NLADOS=SE(PAR1>1, 2, 1); AREA=QTP*(L1/1000)*(L2/1000)*NLADOS*(1+PQ/100); MAT1=AREA; RESULT=ACERTO+(AREA/PROD)",
  },
  {
    codigoGe: "326",
    sigla: "COLBAST",
    nome: "Colocar Bastão de Madeira",
    categoria: "banner",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 5,
    produtividadePadrao: 30,
    precoMaterialPadrao: 1.5,
    par1Label: "Qt. Bastões por Un (padrão 2)",
    par1Default: 2,
    formula: "QTD=SE(PAR1>0, QT*PAR1, QT*2); METROS=QTD*(L1/1000); MAT1=METROS; RESULT=ACERTO+(QTD/PROD)",
  },
  {
    codigoGe: "325",
    sigla: "COLCORD",
    nome: "Colocar Cordão",
    categoria: "banner",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 3,
    produtividadePadrao: 60,
    precoMaterialPadrao: 0.4,
    par1Label: "Tamanho cordão (cm, 0=auto largura)",
    par1Default: 0,
    formula: "METROS=SE(PAR1>0, QT*PAR1/100, QTP*(LMA/1000)); MAT1=METROS; RESULT=ACERTO+(QT/PROD)",
  },
  {
    codigoGe: "324",
    sigla: "COLPONT",
    nome: "Colocar Ponteira",
    categoria: "banner",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 2,
    produtividadePadrao: 120,
    precoMaterialPadrao: 0.8,
    par1Label: "Pares de ponteira por Un (padrão 2)",
    par1Default: 2,
    formula: "QTD=SE(PAR1>0, QT*PAR1, QT*2); MAT1=QTD; RESULT=ACERTO+(QTD/PROD)",
  },
  {
    codigoGe: "305",
    sigla: "COLILHOS",
    nome: "Colocar Ilhós",
    categoria: "banner",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 5,
    produtividadePadrao: 200,
    precoMaterialPadrao: 1.1,
    par1Label: "Espaçamento entre ilhoses (cm)",
    par1Default: 30,
    formula: "ESP=SE(PAR1>0, PAR1/100, 0.30); PERIM=((L1/1000)*2+(L2/1000)*2); QTD=MAX(4, ROUND(PERIM/ESP))*QT; MAT1=QTD; RESULT=ACERTO+(QTD/PROD)",
  },
  {
    codigoGe: "340",
    sigla: "SVCTERC",
    nome: "Serviço / Item de Terceiros",
    categoria: "terceirizacao",
    centroCustoCodigo: "101",
    unidadeResultado: "un",
    acertoMinPadrao: 0,
    produtividadePadrao: 1,
    precoMaterialPadrao: 0,
    par1Label: "Custo Total Terceirizado (R$)",
    par1Default: 0,
    formula: "RESULT=0; PRCUSTO=PAR1",
  },
  {
    codigoGe: "332",
    sigla: "INSTALAC",
    nome: "Instalação Interna (Equipe)",
    categoria: "instalacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 0,
    produtividadePadrao: 1,
    precoMaterialPadrao: 0,
    par1Label: "Tempo Total (horas)",
    par1Default: 2,
    par2Label: "Nº Pessoas",
    par2Default: 2,
    par3Label: "Custos Extras / Deslocamento (R$)",
    par3Default: 0,
    formula: "NPESSOAS=SE(PAR2>0, PAR2, 1); RESULT=PAR1*NPESSOAS; PRCUSTO=PAR3",
  },
  {
    codigoGe: "390",
    sigla: "INST3OSM",
    nome: "Instalação Terceirizada por m²",
    categoria: "instalacao",
    centroCustoCodigo: "401",
    unidadeResultado: "m2",
    acertoMinPadrao: 0,
    produtividadePadrao: 1,
    precoMaterialPadrao: 0,
    par1Label: "Custo por m² (R$)",
    par1Default: 35,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); RESULT=0; PRCUSTO=AREA*PAR1",
  },
  {
    codigoGe: "312",
    sigla: "ADRIGIDO",
    nome: "Adesivação em Rígidos (PVC/PS/Acrílico)",
    categoria: "acabamento",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 6,
    precoMaterialPadrao: 0,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); RESULT=ACERTO+(AREA/PROD)",
  },
  {
    codigoGe: "315",
    sigla: "DEPILARA",
    nome: "Depilar Adesivo",
    categoria: "acabamento",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 5,
    produtividadePadrao: 4,
    precoMaterialPadrao: 0,
    formula: "AREA=QTP*(L1/1000)*(L2/1000); RESULT=ACERTO+(AREA/PROD)",
  },
  {
    codigoGe: "358",
    sigla: "WIREOG",
    nome: "Aplicar Wire-o / Espiral",
    categoria: "encadernacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 40,
    precoMaterialPadrao: 0.12,
    par1Label: "Qt. Anéis por Un (padrão 20)",
    par1Default: 20,
    formula: "ANEIS=SE(PAR1>0, PAR1, 20); MAT1=QT*ANEIS; RESULT=ACERTO+(QT/PROD)",
  },
  {
    codigoGe: "341",
    sigla: "EMBPAC",
    nome: "Embalar em Pacotes",
    categoria: "embalagem",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 3,
    produtividadePadrao: 60,
    precoMaterialPadrao: 0.5,
    par1Label: "Qtd por Pacote (padrão 100)",
    par1Default: 100,
    formula: "PACOTES=MAX(1, QT/SE(PAR1>0, PAR1, 100)); MAT1=PACOTES; RESULT=ACERTO+(PACOTES/PROD)",
  },
  {
    codigoGe: "361",
    sigla: "COLADE",
    nome: "Cola Hotmelt / Lombada",
    categoria: "encadernacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 15,
    produtividadePadrao: 100,
    precoMaterialPadrao: 40.0,
    formula: "REND=SE(RENDIMENTO>0, RENDIMENTO, 100); MAT1=QT/REND; RESULT=ACERTO+(QT/PROD)",
  },
  {
    codigoGe: "048",
    sigla: "COLBOLSO",
    nome: "Colar Bolso em Pasta",
    categoria: "acabamento",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 120,
    precoMaterialPadrao: 0.15,
    par1Label: "Qt. Bolsos por Pasta (padrão 1)",
    par1Default: 1,
    formula: "QTD=QT*SE(PAR1>0, PAR1, 1); MAT1=QTD; RESULT=ACERTO+(QTD/PROD)",
  },
  {
    codigoGe: "021",
    sigla: "GRAMPO",
    nome: "Grampear (Canoa / Lateral)",
    categoria: "encadernacao",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 250,
    precoMaterialPadrao: 0.02,
    par1Label: "Qt. Grampos por Un (padrão 2)",
    par1Default: 2,
    formula: "GRAMPOS=QT*SE(PAR1>0, PAR1, 2); MAT1=GRAMPOS; RESULT=ACERTO+(GRAMPOS/PROD)",
  },
  {
    codigoGe: "054",
    sigla: "FURAR",
    nome: "Furar (Broca / Ovoide)",
    categoria: "acabamento",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 10,
    produtividadePadrao: 300,
    precoMaterialPadrao: 0,
    formula: "RESULT=ACERTO+(PED/PROD)",
  },
  {
    codigoGe: "085",
    sigla: "FITADF",
    nome: "Aplicar Fita Dupla Face",
    categoria: "acabamento",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 5,
    produtividadePadrao: 80,
    precoMaterialPadrao: 1.8,
    par1Label: "Nº Pontos/Tiras por Un (padrão 4)",
    par1Default: 4,
    par2Label: "Tamanho de cada tira (cm, padrão 10)",
    par2Default: 10,
    formula: "NPONTOS=SE(PAR1>0, PAR1, 4); TAM=SE(PAR2>0, PAR2, 10); METROS=QT*NPONTOS*(TAM/100); MAT1=METROS; RESULT=ACERTO+(QT*NPONTOS/PROD)",
  },
  {
    codigoGe: "102",
    sigla: "FACA",
    nome: "Faca Especial (Corte e Vinco)",
    categoria: "matriz",
    centroCustoCodigo: "101",
    unidadeResultado: "un",
    acertoMinPadrao: 0,
    produtividadePadrao: 1,
    precoMaterialPadrao: 0,
    par1Label: "Valor da Faca (R$)",
    par1Default: 250,
    formula: "RESULT=0; PRCUSTO=PAR1",
  },
  {
    codigoGe: "033",
    sigla: "CVINT",
    nome: "Corte e Vinco Interno",
    categoria: "corte",
    centroCustoCodigo: "401",
    unidadeResultado: "h",
    acertoMinPadrao: 20,
    produtividadePadrao: 400,
    precoMaterialPadrao: 0,
    par1Label: "Nº Imagens na Faca (0=Montagem)",
    par1Default: 0,
    formula: "NIMG=SE(PAR1>0, PAR1, MAX(1, MONT)); BATIDAS=QT/NIMG; RESULT=ACERTO+(BATIDAS/PROD)",
  },
];

// ============================================================================
// PARSER SEGURO DE EXPRESSÕES MATEMÁTICAS + CONDICIONAIS (SEM eval / Function)
// ============================================================================

type Token =
  | { kind: "num"; value: number }
  | { kind: "id"; value: string }
  | { kind: "op"; value: string }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "comma" };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen" });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma" });
      i++;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (two === ">=" || two === "<=" || two === "<>" || two === "!=" || two === "==") {
      tokens.push({ kind: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/><=".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j]!)) j++;
      tokens.push({ kind: "num", value: Number(expr.slice(i, j)) || 0 });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j]!)) j++;
      tokens.push({ kind: "id", value: expr.slice(i, j).toUpperCase() });
      i = j;
      continue;
    }
    i++;
  }
  return tokens;
}

function evalExpr(expr: string, env: Record<string, number>): number {
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseComparison(): number {
    let left = parseAddSub();
    while (peek()?.kind === "op" && [">", "<", ">=", "<=", "=", "==", "<>", "!="].includes((peek() as { value: string }).value)) {
      const op = (consume() as { value: string }).value;
      const right = parseAddSub();
      if (op === ">") left = left > right ? 1 : 0;
      else if (op === "<") left = left < right ? 1 : 0;
      else if (op === ">=") left = left >= right ? 1 : 0;
      else if (op === "<=") left = left <= right ? 1 : 0;
      else if (op === "=" || op === "==") left = Math.abs(left - right) < 1e-9 ? 1 : 0;
      else left = Math.abs(left - right) >= 1e-9 ? 1 : 0;
    }
    return left;
  }

  function parseAddSub(): number {
    let left = parseMulDiv();
    while (peek()?.kind === "op" && ((peek() as { value: string }).value === "+" || (peek() as { value: string }).value === "-")) {
      const op = (consume() as { value: string }).value;
      const right = parseMulDiv();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv(): number {
    let left = parseUnary();
    while (peek()?.kind === "op" && ((peek() as { value: string }).value === "*" || (peek() as { value: string }).value === "/")) {
      const op = (consume() as { value: string }).value;
      const right = parseUnary();
      left = op === "*" ? left * right : right === 0 ? 0 : left / right;
    }
    return left;
  }

  function parseUnary(): number {
    if (peek()?.kind === "op" && (peek() as { value: string }).value === "-") {
      consume();
      return -parseUnary();
    }
    if (peek()?.kind === "op" && (peek() as { value: string }).value === "+") {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const t = peek();
    if (!t) return 0;
    if (t.kind === "num") {
      consume();
      return t.value;
    }
    if (t.kind === "lparen") {
      consume();
      const val = parseComparison();
      if (peek()?.kind === "rparen") consume();
      return val;
    }
    if (t.kind === "id") {
      consume();
      const name = t.value;
      if (peek()?.kind === "lparen") {
        consume();
        const args: number[] = [];
        while (peek() && peek()?.kind !== "rparen") {
          args.push(parseComparison());
          if (peek()?.kind === "comma") consume();
        }
        if (peek()?.kind === "rparen") consume();
        if (name === "SE" || name === "IF") return (args[0] ?? 0) !== 0 ? (args[1] ?? 0) : (args[2] ?? 0);
        if (name === "MAX") return args.length ? Math.max(...args) : 0;
        if (name === "MIN") return args.length ? Math.min(...args) : 0;
        if (name === "ROUND") return Math.round(args[0] ?? 0);
        if (name === "TRUNC") return Math.trunc(args[0] ?? 0);
        if (name === "CEIL") return Math.ceil(args[0] ?? 0);
        if (name === "SQRT") return Math.sqrt(Math.max(0, args[0] ?? 0));
        if (name === "ABS") return Math.abs(args[0] ?? 0);
        return 0;
      }
      return env[name] ?? 0;
    }
    consume();
    return 0;
  }

  const res = parseComparison();
  return Number.isFinite(res) ? res : 0;
}

/**
 * Avalia uma fórmula GE4 completa (múltiplas atribuições separadas por `;` ou `\n`).
 */
export function avaliarFormulaGe4(
  formulaTexto: string,
  ctx: Ge4FormulaContext,
  meta: { sigla?: string; nome?: string } = {}
): Ge4FormulaResult {
  const env: Record<string, number> = {
    QT: Math.max(0, ctx.QT),
    QTP: Math.max(0, ctx.QTP),
    L1: Math.max(0, ctx.L1),
    L2: Math.max(0, ctx.L2),
    LMA: ctx.LMA ?? Math.max(ctx.L1, ctx.L2),
    MONT: Math.max(1, ctx.MONT),
    PED: Math.max(0, ctx.PED),
    PQ: ctx.PQ ?? 0,
    LOMB: ctx.LOMB ?? 0,
    NCH: ctx.NCH ?? 0,
    ACERTO: Math.max(0, ctx.ACERTO),
    PROD: Math.max(0.0001, ctx.PROD),
    RENDIMENTO: ctx.RENDIMENTO ?? 100,
    PAR1: ctx.PAR1 ?? 0,
    PAR2: ctx.PAR2 ?? 0,
    PAR3: ctx.PAR3 ?? 0,
    CEM1: ctx.CEM1 ?? 0,
    CEM2: ctx.CEM2 ?? 0,
    CEM3: ctx.CEM3 ?? 0,
    RESULT: 0,
    MAT1: 0,
    PRMAT1: ctx.precoMaterialPadrao ?? 0,
    PRCUSTO: 0,
  };

  try {
    const statements = formulaTexto
      .split(/[;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      // Suporta sintaxe GE4 clássica: SE cond ENTAO var=expr SENAO var=expr
      const seMatch = /^SE\s+(.+?)\s+ENTAO\s+(.+?)(?:\s+SENAO\s+(.+))?$/i.exec(stmt);
      if (seMatch) {
        const cond = evalExpr(seMatch[1]!, env);
        const branch = cond !== 0 ? seMatch[2]! : (seMatch[3] ?? "");
        const eqIdx = branch.indexOf("=");
        if (eqIdx > 0) {
          const lhs = branch.slice(0, eqIdx).trim().toUpperCase();
          const rhs = branch.slice(eqIdx + 1).trim();
          env[lhs] = evalExpr(rhs, env);
        }
        continue;
      }

      const eqIdx = stmt.indexOf("=");
      if (eqIdx > 0) {
        const lhs = stmt.slice(0, eqIdx).trim().toUpperCase();
        const rhs = stmt.slice(eqIdx + 1).trim();
        env[lhs] = evalExpr(rhs, env);
      }
    }

    const horas = round(Math.max(0, env.RESULT ?? 0), 4);
    const custoHora = round(horas * Math.max(0, ctx.custoHoraRkw), 2);
    const quantidadeMaterial = round(Math.max(0, env.MAT1 ?? 0), 3);
    const precoMat = Math.max(0, env.PRMAT1 ?? ctx.precoMaterialPadrao ?? 0);
    const custoMaterial = round(quantidadeMaterial * precoMat, 2);
    const custoDireto = round(Math.max(0, env.PRCUSTO ?? 0), 2);
    const custoTotal = round(custoHora + custoMaterial + custoDireto, 2);

    return {
      sigla: meta.sigla ?? "FORMULA",
      nome: meta.nome ?? "Fórmula GE4",
      horas,
      custoHora,
      quantidadeMaterial,
      custoMaterial,
      custoDireto,
      custoTotal,
      variaveis: env,
      erro: null,
    };
  } catch (err) {
    return {
      sigla: meta.sigla ?? "FORMULA",
      nome: meta.nome ?? "Fórmula GE4",
      horas: 0,
      custoHora: 0,
      quantidadeMaterial: 0,
      custoMaterial: 0,
      custoDireto: 0,
      custoTotal: 0,
      variaveis: env,
      erro: err instanceof Error ? err.message : "Erro ao avaliar fórmula GE4",
    };
  }
}

/**
 * Calcula automaticamente o tempo e custo da Guilhotina (Corte de Entrada + Refile Final)
 * no padrão exato do GE4 (`GUILHOT` — código 372).
 */
export function calcularGuilhotinaAutomaticaGe4(params: {
  incluirCorteEntrada: boolean;
  incluirRefileFinal: boolean;
  folhasMae: number;
  folhasMaquina: number;
  formatoCorteN: number;
  colunas: number;
  linhas: number;
  custoHoraGuilhotinaRkw: number;
  tempoAcertoMin?: number;
}): { horas: number; tempoMin: number; golpes: number; custo: number } {
  if (!params.incluirCorteEntrada && !params.incluirRefileFinal) {
    return { horas: 0, tempoMin: 0, golpes: 0, custo: 0 };
  }
  const lotesEntrada = Math.max(1, Math.ceil(params.folhasMae / 250));
  const lotesRefile = Math.max(1, Math.ceil(params.folhasMaquina / 250));

  // Golpes de corte de entrada (FM -> FC): esquadro + divisões do formato
  const golpesEntrada = params.incluirCorteEntrada
    ? (2 + Math.max(1, Math.ceil(Math.sqrt(Math.max(1, params.formatoCorteN))) * 2)) * lotesEntrada
    : 0;

  // Golpes de refile final (montagem cols x rows): 4 lados + cortes internos
  const golpesRefile = params.incluirRefileFinal
    ? (4 + Math.max(0, params.colunas - 1) + Math.max(0, params.linhas - 1) + 4) * lotesRefile
    : 0;

  const golpes = golpesEntrada + golpesRefile;
  // Tempo padrão GE4: acerto ~10 min + ~0.45 min por golpe de guilhotina (em 001125.: 10 + 18*0.5 = 19 min = 0.32h = R$ 8,49!)
  const acertoMin = params.tempoAcertoMin ?? 10;
  const tempoMin = round(acertoMin + golpes * 0.45, 2);
  const horas = round(tempoMin / 60, 4);
  const custo = round(horas * Math.max(0, params.custoHoraGuilhotinaRkw), 2);
  return { horas, tempoMin, golpes, custo };
}
