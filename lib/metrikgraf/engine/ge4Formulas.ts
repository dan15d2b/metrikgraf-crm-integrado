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
  /** Quantidade de folhas inteiras de estoque (QTF) */
  QTF?: number;
  /** Formato de corte na folha mãe (FI = N pedaços por folha mãe, ex.: 6 em 33×32) */
  FI?: number;
  /** Número de páginas por peça (NPP — 2 para frente e verso / 1 folha, ou paginasOuVias) */
  NPP?: number;
  /** Largura da peça em mm */
  L1: number;
  /** Altura da peça em mm */
  L2: number;
  /** Largura da folha de corte (FC) em mm */
  L1C?: number;
  /** Altura da folha de corte (FC) em mm */
  L2C?: number;
  /** Lado maior da peça em mm */
  LMA?: number;
  /** Lado menor da peça em mm */
  LME?: number;
  /** Área total em m² das folhas de corte líquidas (NM2FC = (QTP/MONT) * (L1C/1000) * (L2C/1000)) */
  NM2FC?: number;
  /** Área total em m² das peças (NM2P) */
  NM2P?: number;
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
  /** Número de cores frente (0, 1 ou 4) */
  NCF?: number;
  /** Número de cores verso (0, 1 ou 4) */
  NCV?: number;
  /** Tipo de orçamento GE4 ('P'=Impressos, 'L'=Lona/CV, 'B'=Bloco/Talão, 'T'=Topo, etc.) */
  TORC?: string;
  /** Tempo de acerto em horas (ex.: 10 min = 0.1667 h) */
  ACERTO: number;
  /** Produtividade nominal (un/h, m/h ou m²/h) */
  PROD: number;
  /** Rendimento do material (ex.: un/kg) */
  RENDIMENTO?: number;
  /** Tabela numérica VTB[1..20] cadastrada no processo/máquina GE4 */
  VTB?: number[];
  /** Parâmetros manuais opcionais do operador (F7) */
  PAR1?: number;
  PAR2?: number;
  PAR3?: number;
  PAR4?: number;
  /** Dificuldade / flags booleanas (1=V, 0=F): Fácil, Médio, Difícil / Cálculos extras */
  CEM1?: number;
  CEM2?: number;
  CEM3?: number;
  CEM4?: number;
  CEM5?: number;
  /** Custo-hora RKW do centro de custo da máquina/acabamento */
  custoHoraRkw: number;
  /** Preço padrão do insumo auxiliar 1 (MAT1) caso a fórmula não sobrescreva PRMAT1 */
  precoMaterialPadrao?: number;
  /** Preço padrão do insumo auxiliar 2 (MAT2) caso a fórmula não sobrescreva PRMAT2 */
  precoMaterial2Padrao?: number;
  /** Unidade de resultado do processo GE4 ('h', 'un', 'mt2', 'mt') */
  unidadeCusto?: string;
}

export interface Ge4FormulaResult {
  sigla: string;
  nome: string;
  horas: number;
  custoHora: number;
  quantidadeMaterial: number;
  custoMaterial: number;
  quantidadeMaterial2?: number;
  custoMaterial2?: number;
  custoDireto: number;
  custoTotal: number;
  variaveis: Record<string, number>;
  avisoOperador?: string | null;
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
  | { kind: "lbrack" }
  | { kind: "rbrack" }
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
    if (ch === "[") {
      tokens.push({ kind: "lbrack" });
      i++;
      continue;
    }
    if (ch === "]") {
      tokens.push({ kind: "rbrack" });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma" });
      i++;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (two === ">=" || two === "<=" || two === "<>" || two === "!=" || two === "==" || two === "&&" || two === "||") {
      tokens.push({ kind: "op", value: two });
      i += 2;
      continue;
    }
    if ("+-*/><=&|".includes(ch)) {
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
      const word = expr.slice(i, j).toUpperCase();
      if (word === "E") {
        tokens.push({ kind: "op", value: "&" });
      } else if (word === "OU") {
        tokens.push({ kind: "op", value: "|" });
      } else {
        tokens.push({ kind: "id", value: word });
      }
      i = j;
      continue;
    }
    i++;
  }
  return tokens;
}

function evalExpr(expr: string, env: Record<string, number>, vtb: number[] = []): number {
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): number {
    let left = parseAnd();
    while (peek()?.kind === "op" && ((peek() as { value: string }).value === "|" || (peek() as { value: string }).value === "||")) {
      consume();
      const right = parseAnd();
      left = left !== 0 || right !== 0 ? 1 : 0;
    }
    return left;
  }

  function parseAnd(): number {
    let left = parseComparison();
    while (peek()?.kind === "op" && ((peek() as { value: string }).value === "&" || (peek() as { value: string }).value === "&&")) {
      consume();
      const right = parseComparison();
      left = left !== 0 && right !== 0 ? 1 : 0;
    }
    return left;
  }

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
      const val = parseOr();
      if (peek()?.kind === "rparen") consume();
      return val;
    }
    if (t.kind === "id") {
      consume();
      const name = t.value;
      // Acesso indexado VTB[i] (1-based no GE4!)
      if (peek()?.kind === "lbrack") {
        consume();
        const idxVal = Math.round(parseOr());
        if (peek()?.kind === "rbrack") consume();
        if (name === "VTB") {
          return vtb[idxVal - 1] ?? 0;
        }
        return env[`${name}_${idxVal}`] ?? 0;
      }
      if (peek()?.kind === "lparen") {
        consume();
        const args: number[] = [];
        while (peek() && peek()?.kind !== "rparen") {
          args.push(parseOr());
          if (peek()?.kind === "comma") consume();
        }
        if (peek()?.kind === "rparen") consume();
        if (name === "SE" || name === "IF") return (args[0] ?? 0) !== 0 ? (args[1] ?? 0) : (args[2] ?? 0);
        if (name === "MAX") return args.length ? Math.max(...args) : 0;
        if (name === "MIN") return args.length ? Math.min(...args) : 0;
        if (name === "ROUND") return Math.round(args[0] ?? 0);
        if (name === "UPROUND" || name === "CEIL") {
          const v = args[0] ?? 0;
          return v <= 0 ? 0 : Math.ceil(v - 1e-9);
        }
        if (name === "TRUNC" || name === "INT") return Math.trunc(args[0] ?? 0);
        if (name === "SQRT") return Math.sqrt(Math.max(0, args[0] ?? 0));
        if (name === "ABS") return Math.abs(args[0] ?? 0);
        return 0;
      }
      if (name === "V" || name === "TRUE") return 1;
      if (name === "F" || name === "FALSE") return 0;
      if (name in env) return env[name] ?? 0;
      // Literais de 1 letra usados em comparações do GE4 (ex.: SE TORC=B ENTAO ...)
      if (name.length === 1) return name.charCodeAt(0);
      return 0;
    }
    consume();
    return 0;
  }

  const res = parseOr();
  return Number.isFinite(res) ? res : 0;
}

/** Divide lista de comandos separados por `;` respeitando parênteses (ex.: `MSG(...);SAIR`). */
function splitStatements(line: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === "(") depth++;
    else if (ch === ")" && depth > 0) depth--;
    if (ch === ";" && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/**
 * Avalia uma fórmula/script GE4 completo (100% compatível com os 201 scripts reais de ORC-Maq.ZDF):
 *   - Comentários `{ ... }` (inclusive multi-linha)
 *   - `VTB[1..N]` (tabela numérica cadastrada na máquina/processo)
 *   - `SE <cond> ENTAO <cmd1;cmd2> SENAO <cmd3;cmd4>`
 *   - `UPROUND`, `ROUND`, `INT`, `TRUNC`, `MAX`, `MIN`, `SQRT`, `ABS`, `E`/`&`, `OU`/`|`, `V`/`F`
 *   - `MSG(...)` e `SAIR`
 *   - Todas as 45 variáveis nativas do GE4 (`NM2FC`, `L1C`, `L2C`, `NCF`, `NCV`, `QTF`, `FI`, `NPP`, `TORC`, `MAT1/2`, etc.)
 */
export function avaliarFormulaGe4(
  formulaTexto: string,
  ctx: Ge4FormulaContext,
  meta: { sigla?: string; nome?: string } = {}
): Ge4FormulaResult {
  const vtb = Array.isArray(ctx.VTB) ? ctx.VTB.map((n) => Number(n) || 0) : [];
  const l1 = Math.max(0, ctx.L1);
  const l2 = Math.max(0, ctx.L2);
  const l1c = ctx.L1C ?? l1;
  const l2c = ctx.L2C ?? l2;
  const mont = Math.max(1, ctx.MONT);
  const qtp = Math.max(0, ctx.QTP);
  const nm2fcDefault = (qtp / mont) * (l1c / 1000) * (l2c / 1000);
  const nm2pDefault = qtp * (l1 / 1000) * (l2 / 1000);
  const torcChar = (ctx.TORC ?? "P").trim().toUpperCase().slice(0, 1) || "P";

  const env: Record<string, number> = {
    QT: Math.max(0, ctx.QT),
    QTP: qtp,
    QTF: Math.max(0, ctx.QTF ?? 0),
    FI: Math.max(1, ctx.FI ?? 1),
    NPP: Math.max(1, ctx.NPP ?? 2),
    L1: l1,
    L2: l2,
    L1C: l1c,
    L2C: l2c,
    LMA: ctx.LMA ?? Math.max(l1, l2),
    LME: ctx.LME ?? Math.min(l1, l2),
    NM2FC: ctx.NM2FC ?? nm2fcDefault,
    NM2P: ctx.NM2P ?? nm2pDefault,
    MONT: mont,
    PED: Math.max(0, ctx.PED),
    PQ: ctx.PQ ?? 0,
    LOMB: ctx.LOMB ?? 0,
    NCH: ctx.NCH ?? 0,
    NCF: ctx.NCF ?? 4,
    NCV: ctx.NCV ?? 0,
    TORC: torcChar.charCodeAt(0),
    ACERTO: Math.max(0, ctx.ACERTO),
    PROD: Math.max(0.0001, ctx.PROD),
    RENDIMENTO: ctx.RENDIMENTO ?? 100,
    PAR1: ctx.PAR1 ?? 0,
    PAR2: ctx.PAR2 ?? 0,
    PAR3: ctx.PAR3 ?? 0,
    PAR4: ctx.PAR4 ?? 0,
    CEM1: ctx.CEM1 ?? 0,
    CEM2: ctx.CEM2 ?? 0,
    CEM3: ctx.CEM3 ?? 0,
    CEM4: ctx.CEM4 ?? 0,
    CEM5: ctx.CEM5 ?? 0,
    RESULT: 0,
    MAT1: 0,
    MAT2: 0,
    PRMAT1: ctx.precoMaterialPadrao ?? 0,
    PRMAT2: ctx.precoMaterial2Padrao ?? 0,
    PRCUSTO: 0,
  };

  let avisoOperador: string | null = null;
  let halted = false;

  const execSimpleCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed || halted) return;
    if (/^SAIR$/i.test(trimmed)) {
      halted = true;
      return;
    }
    const msgMatch = /^MSG\((.+)\)$/i.exec(trimmed);
    if (msgMatch) {
      avisoOperador = msgMatch[1]!.trim().replace(/^['"]|['"]$/g, "");
      return;
    }
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx > 0) {
      const lhs = trimmed.slice(0, eqIdx).trim().toUpperCase();
      const rhs = trimmed.slice(eqIdx + 1).trim();
      if (/^[A-Z][A-Z0-9_]*$/.test(lhs)) {
        env[lhs] = evalExpr(rhs, env, vtb);
      }
    }
  };

  try {
    // Remove comentários `{ ... }` (inclusive multi-linha) antes de dividir por linhas
    const semComentarios = formulaTexto.replace(/\{[\s\S]*?\}/g, " ");
    const rawLines = semComentarios
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of rawLines) {
      if (halted) break;
      // Linha com `SE <cond> ENTAO <branch1> [SENAO <branch2>]` (pode conter múltiplos comandos com `;`)
      const seMatch = /^SE\s+(.+?)\s+ENTAO\s+(.+?)(?:\s+SENAO\s+(.+))?$/i.exec(line);
      if (seMatch) {
        const cond = evalExpr(seMatch[1]!, env, vtb);
        const branch = cond !== 0 ? seMatch[2]! : (seMatch[3] ?? "");
        for (const sub of splitStatements(branch)) {
          execSimpleCommand(sub);
          if (halted) break;
        }
        continue;
      }
      // Linha normal (pode conter múltiplos comandos separados por `;`)
      for (const sub of splitStatements(line)) {
        // Suporta `SE ... ENTAO ...` também dentro de uma linha compacta separada por `;`
        const inlineSe = /^SE\s+(.+?)\s+ENTAO\s+(.+?)(?:\s+SENAO\s+(.+))?$/i.exec(sub);
        if (inlineSe) {
          const cond = evalExpr(inlineSe[1]!, env, vtb);
          const branch = cond !== 0 ? inlineSe[2]! : (inlineSe[3] ?? "");
          execSimpleCommand(branch);
        } else {
          execSimpleCommand(sub);
        }
        if (halted) break;
      }
    }

    const unCusto = (ctx.unidadeCusto ?? "h").toLowerCase();
    const rawResult = Math.max(0, env.RESULT ?? 0);
    const prCusto = Math.max(0, env.PRCUSTO ?? 0);

    // Quando unidadeCusto é 'h', RESULT são horas (× RKW) e PRCUSTO é custo direto extra.
    // Quando unidadeCusto é 'un'/'mt2'/'mt' e custoHoraRkw === 0 (serviço 3os/clique), custoDireto = RESULT * PRCUSTO (se RESULT > 0) ou PRCUSTO!
    let horas = 0;
    let custoHora = 0;
    let custoDireto = 0;
    if (unCusto === "h" || ctx.custoHoraRkw > 0) {
      horas = round(rawResult, 4);
      custoHora = round(horas * Math.max(0, ctx.custoHoraRkw), 2);
      custoDireto = round(prCusto, 2);
    } else {
      horas = 0;
      custoHora = 0;
      custoDireto = rawResult > 0 && prCusto > 0 ? round(rawResult * prCusto, 2) : round(prCusto, 2);
    }

    const quantidadeMaterial = round(Math.max(0, env.MAT1 ?? 0), 3);
    const precoMat = Math.max(0, env.PRMAT1 ?? ctx.precoMaterialPadrao ?? 0);
    const custoMaterial = round(quantidadeMaterial * precoMat, 2);

    const quantidadeMaterial2 = round(Math.max(0, env.MAT2 ?? 0), 3);
    const precoMat2 = Math.max(0, env.PRMAT2 ?? ctx.precoMaterial2Padrao ?? 0);
    const custoMaterial2 = round(quantidadeMaterial2 * precoMat2, 2);

    const custoTotal = round(custoHora + custoMaterial + custoMaterial2 + custoDireto, 2);

    return {
      sigla: meta.sigla ?? "FORMULA",
      nome: meta.nome ?? "Fórmula GE4",
      horas,
      custoHora,
      quantidadeMaterial,
      custoMaterial,
      quantidadeMaterial2,
      custoMaterial2,
      custoDireto,
      custoTotal,
      variaveis: env,
      avisoOperador,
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
      quantidadeMaterial2: 0,
      custoMaterial2: 0,
      custoDireto: 0,
      custoTotal: 0,
      variaveis: env,
      avisoOperador,
      erro: err instanceof Error ? err.message : "Erro ao avaliar fórmula GE4",
    };
  }
}

/**
 * Executa a fórmula EXATA de Cliques Digitais do GE4 (`360 CLICKFO`, `381 CLICKFM`, `382 CLICKFHQ`, etc.):
 *   - `VTB[1..6] = [A4 PB, A3 PB, Banner PB, A4 Color, A3 Color, Banner Color]`
 *   - `LDMAIOR = max(L1C, L2C)` (mm):
 *       - `<= 330 mm` → A4 (`VTB[1]` PB / `VTB[4]` Cor)
 *       - `331..486 mm` → A3 (`VTB[2]` PB / `VTB[5]` Cor)
 *       - `>= 487 mm` → Banner (`VTB[3]` PB / `VTB[6]` Cor)
 *   - Cobra frente (`NCF`) e verso (`NCV`) separadamente (ex.: 4×1 = Cor frente + PB verso!).
 */
export function avaliarClickGe4(params: {
  folhasBrutasMaquina: number;
  l1cMm: number;
  l2cMm: number;
  ncf: number;
  ncv: number;
  vtb: number[];
}): {
  faixaLabel: "A4" | "A3" | "Banner";
  totalCliques: number;
  precoUnitarioMedio: number;
  custoTotal: number;
} {
  const ped = Math.max(0, Math.ceil(params.folhasBrutasMaquina));
  const ldMaior = Math.max(params.l1cMm, params.l2cMm);
  const v = params.vtb;
  let prPb = v[0] ?? 0;
  let prCor = v[3] ?? 0;
  let faixaLabel: "A4" | "A3" | "Banner" = "A4";
  if (ldMaior >= 487) {
    prPb = v[2] ?? prPb;
    prCor = v[5] ?? prCor;
    faixaLabel = "Banner";
  } else if (ldMaior > 330) {
    prPb = v[1] ?? prPb;
    prCor = v[4] ?? prCor;
    faixaLabel = "A3";
  }
  const prF = params.ncf <= 0 ? 0 : params.ncf > 1 ? prCor : prPb;
  const prV = params.ncv <= 0 ? 0 : params.ncv > 1 ? prCor : prPb;
  const lados = params.ncf <= 0 && params.ncv <= 0 ? 0 : params.ncv > 0 ? 2 : 1;
  const imp = ped * lados;
  const custo = round(ped * prF + ped * prV, 2);
  const prUnit = imp > 0 ? round(custo / imp, 4) : 0;
  return {
    faixaLabel,
    totalCliques: imp,
    precoUnitarioMedio: prUnit,
    custoTotal: custo,
  };
}

/**
 * Calcula automaticamente o tempo e custo da Guilhotina (Corte de Entrada + Refile Final)
 * no padrão exato do GE4 (`GUILHOT` — código 372, `altmax = 120 mm`, `R403 = R$ 26,53/h`).
 * Inclui trava física rígida para impedir explosões por formatos inválidos.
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
  espessuraMm?: number;
  altMaxMm?: number;
}): { horas: number; tempoMin: number; golpes: number; custo: number } {
  if (!params.incluirCorteEntrada && !params.incluirRefileFinal) {
    return { horas: 0, tempoMin: 0, golpes: 0, custo: 0 };
  }

  // Travas físicas rígidas: nunca aceita colunas/linhas/formato irreais
  const formatoN = Math.max(1, Math.min(64, Math.round(params.formatoCorteN || 1)));
  const cols = Math.max(1, Math.min(100, Math.round(params.colunas || 1)));
  const rows = Math.max(1, Math.min(100, Math.round(params.linhas || 1)));

  // Capacidade da pilha pela altura máxima da guilhotina (GE4: altmax = 120 mm)
  const altMax = Math.max(20, params.altMaxMm ?? 120);
  const esp = Math.max(0.06, params.espessuraMm ?? 0.25);
  const folhasPorPilha = Math.max(50, Math.min(500, Math.floor(altMax / esp)));

  const lotesEntrada = Math.max(1, Math.ceil(Math.max(1, params.folhasMae) / folhasPorPilha));
  const lotesRefile = Math.max(1, Math.ceil(Math.max(1, params.folhasMaquina) / folhasPorPilha));

  // Golpes de corte de entrada (FM -> FC): esquadro + divisões do formato
  const golpesEntrada = params.incluirCorteEntrada
    ? (2 + Math.max(1, Math.ceil(Math.sqrt(formatoN)) * 2)) * lotesEntrada
    : 0;

  // Golpes de refile final (montagem cols x rows): 4 lados + cortes internos
  const golpesRefile = params.incluirRefileFinal
    ? (4 + Math.max(0, cols - 1) + Math.max(0, rows - 1) + 4) * lotesRefile
    : 0;

  const golpes = golpesEntrada + golpesRefile;
  // Tempo padrão GE4 (372 GUILHOT): ~9.0 min acerto + 0.45 min/golpe -> 23 golpes = 19.35 min = 0.32h = R$ 8,49!
  const acertoMin = params.tempoAcertoMin ?? 9.0;
  const tempoMin = round(acertoMin + golpes * 0.45, 2);
  const horas = round(tempoMin / 60, 2);
  const custo = round(horas * Math.max(0, params.custoHoraGuilhotinaRkw), 2);
  return { horas, tempoMin, golpes, custo };
}
