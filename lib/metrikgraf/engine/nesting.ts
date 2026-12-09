import { round } from "./math";

/** Estratégias de orientação das peças dentro da mancha útil da máquina. */
export type OrientacaoPeca = "Retrato0" | "Paisagem90" | "MistoGuilhotinado";

/** Coordenadas exatas (em mm) de uma peça posicionada para renderização no SVG. */
export interface PecaPosicionadaMm {
  indice: number;
  xMm: number;
  yMm: number;
  larguraMm: number;
  alturaMm: number;
  rotacionada90: boolean;
}

/** Opção de corte da folha-mãe de estoque para entrada em máquina (Formato N). */
export interface CorteFolhaMae {
  nomeFormato: string;
  formatoN: number;
  ehIrregular: boolean;
  larguraMaquinaMm: number;
  alturaMaquinaMm: number;
  aproveitamentoFolhaMaePct: number;
  geraRetalhoUtil: boolean;
  retalhoLarguraMm: number | null;
  retalhoAlturaMm: number | null;
}

/** Resultado completo de um cenário de Nesting 2D em milímetros. */
export interface ResultadoNesting {
  corteMae: CorteFolhaMae;
  papelLarguraMm: number;
  papelAlturaMm: number;
  manchaUtilLarguraMm: number;
  manchaUtilAlturaMm: number;
  pincaMm: number;
  contrapincaMm: number;
  margemLateralMm: number;
  orientacao: OrientacaoPeca;
  pecasPorFace: number;
  colunas: number;
  linhas: number;
  aproveitamentoManchaPct: number;
  pecasSvg: PecaPosicionadaMm[];
}

/** Parâmetros geométricos de uma máquina de impressão ou corte. */
export interface MaquinaGeometriaInput {
  nome: string;
  tipoAlimentacao: "folha_plana" | "bobina_rolo" | "mesa_rigida" | "corte_cnc" | string;
  formatoMaxWMm: number;
  formatoMaxHMm: number;
  formatoMinWMm: number;
  formatoMinHMm: number;
  pincaMm: number;
  contrapincaMm: number;
  margemLateralMm: number;
  kerfMm: number;
}

/** Parâmetros geométricos de um substrato (folha, chapa ou bobina). */
export interface SubstratoGeometriaInput {
  nome: string;
  formatoTipo: "folha" | "chapa" | "bobina" | string;
  larguraMm: number;
  alturaMm: number;
  sentidoFibra: "longa" | "curta" | "livre" | string;
  aceitaRetalhoUtil: boolean;
  retalhoMinWMm: number;
  retalhoMinHMm: number;
}

/** Parâmetros geométricos da peça solicitada no orçamento. */
export interface PecaGeometriaInput {
  larguraFinalMm: number;
  alturaFinalMm: number;
  sangriaMm: number;
  calhaEntrePecasMm: number;
  /** Quando true (ex.: capa/folder/embalagem com vinco), bloqueia rotação de 90°. */
  travaFibra: boolean;
  /** Quando false (padrão GE4 para grades ortogonais / Tiro-Retiro), desativa grade mista 0°+90°. */
  permitirMisto?: boolean;
}

function fmtCm(mm: number): string {
  return Number((mm / 10).toFixed(2)).toString();
}

function cabeNaMaquina(w: number, h: number, maq: MaquinaGeometriaInput): boolean {
  return (
    w >= maq.formatoMinWMm &&
    h >= maq.formatoMinHMm &&
    w <= maq.formatoMaxWMm &&
    h <= maq.formatoMaxHMm
  );
}

function validarEAdicionarCandidato(
  lista: CorteFolhaMae[],
  chaves: Set<string>,
  sub: SubstratoGeometriaInput,
  maq: MaquinaGeometriaInput,
  nome: string,
  n: number,
  irregular: boolean,
  wCut: number,
  hCut: number,
  areaMae: number
): void {
  const cabeNormal = cabeNaMaquina(wCut, hCut, maq);
  const cabeGirado = cabeNaMaquina(hCut, wCut, maq);
  if (!cabeNormal && !cabeGirado) return;

  const wFinal = cabeNormal ? wCut : hCut;
  const hFinal = cabeNormal ? hCut : wCut;

  const chave = `${n}_${wFinal.toFixed(2)}_${hFinal.toFixed(2)}`;
  if (chaves.has(chave)) return;
  chaves.add(chave);

  const areaAproveitada = Math.min(areaMae, n * wFinal * hFinal);
  const aprovPct = round((areaAproveitada / areaMae) * 100, 2);

  const sobraW = sub.larguraMm - wFinal;
  const sobraH = sub.alturaMm - hFinal;
  const geraRetalho =
    sub.aceitaRetalhoUtil &&
    ((sobraW >= sub.retalhoMinWMm && sub.alturaMm >= sub.retalhoMinHMm) ||
      (sobraH >= sub.retalhoMinHMm && sub.larguraMm >= sub.retalhoMinWMm));

  lista.push({
    nomeFormato: nome,
    formatoN: n,
    ehIrregular: irregular,
    larguraMaquinaMm: wFinal,
    alturaMaquinaMm: hFinal,
    aproveitamentoFolhaMaePct: aprovPct,
    geraRetalhoUtil: geraRetalho,
    retalhoLarguraMm: geraRetalho ? Math.max(sobraW, sub.larguraMm) : null,
    retalhoAlturaMm: geraRetalho ? Math.max(sobraH, sub.alturaMm) : null,
  });
}

/**
 * Gera os formatos válidos de corte da folha-mãe compatíveis com a máquina
 * (grades regulares Formato N, cortes irregulares em 2 estágios e bobina contínua).
 */
export function gerarCortesFolhaMae(
  substrato: SubstratoGeometriaInput,
  maquina: MaquinaGeometriaInput
): CorteFolhaMae[] {
  const candidatos: CorteFolhaMae[] = [];

  if (substrato.formatoTipo === "bobina" || maquina.tipoAlimentacao === "bobina_rolo") {
    const bocaW = Math.min(substrato.larguraMm, maquina.formatoMaxWMm);
    if (bocaW <= 0) return candidatos;
    candidatos.push({
      nomeFormato: `Bobina ${fmtCm(bocaW)} cm`,
      formatoN: 1,
      ehIrregular: false,
      larguraMaquinaMm: bocaW,
      alturaMaquinaMm: maquina.formatoMaxHMm > 0 ? maquina.formatoMaxHMm : 50000,
      aproveitamentoFolhaMaePct: 100,
      geraRetalhoUtil: false,
      retalhoLarguraMm: null,
      retalhoAlturaMm: null,
    });
    return candidatos;
  }

  const wMae = substrato.larguraMm;
  const hMae = substrato.alturaMm;
  if (wMae <= 0 || hMae <= 0) return candidatos;
  const areaMae = Math.max(1, wMae * hMae);

  const divisores = [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 16];
  const jaAdicionados = new Set<string>();

  for (const cols of divisores) {
    for (const rows of divisores) {
      const n = cols * rows;
      if (n > 32) continue;

      const wCut = round(wMae / cols, 2);
      const hCut = round(hMae / rows, 2);

      validarEAdicionarCandidato(
        candidatos,
        jaAdicionados,
        substrato,
        maquina,
        `Formato ${n} (${fmtCm(wCut)} x ${fmtCm(hCut)} cm)`,
        n,
        false,
        wCut,
        hCut,
        areaMae
      );
    }
  }

  const alvosMaq = [maquina.formatoMaxWMm, maquina.formatoMaxHMm];
  for (const alvo of alvosMaq) {
    if (alvo <= 0 || alvo >= wMae) continue;
    const qtdFaixa1 = Math.floor(wMae / alvo);
    if (qtdFaixa1 < 1) continue;

    const wCut = alvo;
    const hCut = hMae;
    const sobraW = wMae - qtdFaixa1 * alvo;
    const divisaoH = Math.max(1, Math.floor(hMae / alvo));
    const extraGirado =
      sobraW >= hCut ? 0 : Math.floor(hMae / alvo) * Math.floor(sobraW / (hMae / divisaoH));
    const totalN = qtdFaixa1 + Math.max(0, extraGirado);

    if (totalN >= 2) {
      validarEAdicionarCandidato(
        candidatos,
        jaAdicionados,
        substrato,
        maquina,
        `Formato ${totalN} Irregular (${fmtCm(wCut)} x ${fmtCm(hCut)} cm)`,
        totalN,
        true,
        wCut,
        hCut,
        areaMae
      );
    }
  }

  return candidatos;
}

function montarGradeSimples(
  corte: CorteFolhaMae,
  maq: MaquinaGeometriaInput,
  manchaW: number,
  manchaH: number,
  wPeca: number,
  hPeca: number,
  calha: number,
  orientacao: OrientacaoPeca,
  rotacionada: boolean
): ResultadoNesting | null {
  if (wPeca <= 0 || hPeca <= 0) return null;
  const cols = Math.floor((manchaW + calha) / (wPeca + calha));
  const rows = Math.floor((manchaH + calha) / (hPeca + calha));

  if (cols <= 0 || rows <= 0) return null;

  const larguraOcupada = cols * wPeca + (cols - 1) * calha;
  const alturaOcupada = rows * hPeca + (rows - 1) * calha;

  const offsetX = maq.margemLateralMm + (manchaW - larguraOcupada) / 2;
  const offsetY = maq.pincaMm + (manchaH - alturaOcupada) / 2;

  const pecas: PecaPosicionadaMm[] = [];
  let idx = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      pecas.push({
        indice: idx++,
        xMm: round(offsetX + c * (wPeca + calha), 2),
        yMm: round(offsetY + r * (hPeca + calha), 2),
        larguraMm: wPeca,
        alturaMm: hPeca,
        rotacionada90: rotacionada,
      });
    }
  }

  const aprovMancha = round(((cols * rows * wPeca * hPeca) / (manchaW * manchaH)) * 100, 2);

  return {
    corteMae: corte,
    papelLarguraMm: corte.larguraMaquinaMm,
    papelAlturaMm: corte.alturaMaquinaMm,
    manchaUtilLarguraMm: manchaW,
    manchaUtilAlturaMm: manchaH,
    pincaMm: maq.pincaMm,
    contrapincaMm: maq.contrapincaMm,
    margemLateralMm: maq.margemLateralMm,
    orientacao,
    pecasPorFace: cols * rows,
    colunas: cols,
    linhas: rows,
    aproveitamentoManchaPct: aprovMancha,
    pecasSvg: pecas,
  };
}

function montarGradeMista(
  corte: CorteFolhaMae,
  maq: MaquinaGeometriaInput,
  manchaW: number,
  manchaH: number,
  wPeca: number,
  hPeca: number,
  calha: number
): ResultadoNesting | null {
  if (wPeca <= 0 || hPeca <= 0) return null;
  const cols0 = Math.floor((manchaW + calha) / (wPeca + calha));
  const rows0 = Math.floor((manchaH + calha) / (hPeca + calha));
  if (cols0 <= 0 || rows0 <= 0) return null;

  const wBloco0 = cols0 * wPeca + (cols0 - 1) * calha;
  const sobraLateralW = manchaW - wBloco0 - calha;

  const cols90 = Math.floor((sobraLateralW + calha) / (hPeca + calha));
  const rows90 = Math.floor((manchaH + calha) / (wPeca + calha));
  if (cols90 <= 0 || rows90 <= 0) return null;

  const pecas: PecaPosicionadaMm[] = [];
  let idx = 1;
  const startX = maq.margemLateralMm;
  const startY = maq.pincaMm;

  for (let r = 0; r < rows0; r++) {
    for (let c = 0; c < cols0; c++) {
      pecas.push({
        indice: idx++,
        xMm: round(startX + c * (wPeca + calha), 2),
        yMm: round(startY + r * (hPeca + calha), 2),
        larguraMm: wPeca,
        alturaMm: hPeca,
        rotacionada90: false,
      });
    }
  }

  const startX90 = startX + wBloco0 + calha;
  for (let r = 0; r < rows90; r++) {
    for (let c = 0; c < cols90; c++) {
      pecas.push({
        indice: idx++,
        xMm: round(startX90 + c * (hPeca + calha), 2),
        yMm: round(startY + r * (wPeca + calha), 2),
        larguraMm: hPeca,
        alturaMm: wPeca,
        rotacionada90: true,
      });
    }
  }

  const totalPecas = pecas.length;
  const aprovMancha = round(((totalPecas * wPeca * hPeca) / (manchaW * manchaH)) * 100, 2);

  return {
    corteMae: corte,
    papelLarguraMm: corte.larguraMaquinaMm,
    papelAlturaMm: corte.alturaMaquinaMm,
    manchaUtilLarguraMm: manchaW,
    manchaUtilAlturaMm: manchaH,
    pincaMm: maq.pincaMm,
    contrapincaMm: maq.contrapincaMm,
    margemLateralMm: maq.margemLateralMm,
    orientacao: "MistoGuilhotinado",
    pecasPorFace: totalPecas,
    colunas: cols0 + cols90,
    linhas: Math.max(rows0, rows90),
    aproveitamentoManchaPct: aprovMancha,
    pecasSvg: pecas,
  };
}

/**
 * Calcula todos os cenários válidos de Nesting 2D ordenados por maior aproveitamento
 * da folha-mãe (`pecasPorFace * formatoN`) e aproveitamento da mancha útil.
 */
export function calcularOpcoesNesting(
  substrato: SubstratoGeometriaInput,
  maquina: MaquinaGeometriaInput,
  peca: PecaGeometriaInput
): ResultadoNesting[] {
  const cortesMae = gerarCortesFolhaMae(substrato, maquina);
  const resultados: ResultadoNesting[] = [];

  const calhaEfetiva = Math.max(peca.calhaEntrePecasMm, maquina.kerfMm);
  const wPecaBruta = peca.larguraFinalMm + 2 * peca.sangriaMm;
  const hPecaBruta = peca.alturaFinalMm + 2 * peca.sangriaMm;

  for (const corte of cortesMae) {
    const manchaW = corte.larguraMaquinaMm - 2 * maquina.margemLateralMm;
    const manchaH = corte.alturaMaquinaMm - (maquina.pincaMm + maquina.contrapincaMm);
    if (manchaW <= 0 || manchaH <= 0) continue;

    const opt0 = montarGradeSimples(
      corte,
      maquina,
      manchaW,
      manchaH,
      wPecaBruta,
      hPecaBruta,
      calhaEfetiva,
      "Retrato0",
      false
    );
    if (opt0 && opt0.pecasPorFace > 0) {
      resultados.push(opt0);
    }

    if (!peca.travaFibra) {
      const opt90 = montarGradeSimples(
        corte,
        maquina,
        manchaW,
        manchaH,
        hPecaBruta,
        wPecaBruta,
        calhaEfetiva,
        "Paisagem90",
        true
      );
      if (opt90 && opt90.pecasPorFace > 0) {
        resultados.push(opt90);
      }

      if (peca.permitirMisto !== false) {
        const optMisto = montarGradeMista(
          corte,
          maquina,
          manchaW,
          manchaH,
          wPecaBruta,
          hPecaBruta,
          calhaEfetiva
        );
        if (
          optMisto &&
          optMisto.pecasPorFace > (opt0?.pecasPorFace ?? 0) &&
          optMisto.pecasPorFace > (opt90?.pecasPorFace ?? 0)
        ) {
          resultados.push(optMisto);
        }
      }
    }
  }

  return resultados.sort((a, b) => {
    // Em máquinas de folha plana com bandeja banner (> 488 mm, ex.: Xerox Versant 330x660),
    // nunca priorizar corte em tira banner (ex.: 64x22 cm) quando existir corte padrão (<= 488 mm, ex.: 32x44 / 33x48).
    if (maquina.tipoAlimentacao === "folha_plana") {
      const bannerA = Math.max(a.papelLarguraMm, a.papelAlturaMm) > 488 ? 1 : 0;
      const bannerB = Math.max(b.papelLarguraMm, b.papelAlturaMm) > 488 ? 1 : 0;
      if (bannerA !== bannerB) return bannerA - bannerB;
    }

    const prodA = a.pecasPorFace * a.corteMae.formatoN;
    const prodB = b.pecasPorFace * b.corteMae.formatoN;
    if (prodB !== prodA) return prodB - prodA;

    // Desempate por menor razão de aspecto (prefere 32x44 em vez de tira 64x22)
    const ratioA =
      Math.max(a.papelLarguraMm, a.papelAlturaMm) /
      Math.max(1, Math.min(a.papelLarguraMm, a.papelAlturaMm));
    const ratioB =
      Math.max(b.papelLarguraMm, b.papelAlturaMm) /
      Math.max(1, Math.min(b.papelLarguraMm, b.papelAlturaMm));
    if (Math.abs(ratioA - ratioB) > 0.25) return ratioA - ratioB;

    return b.aproveitamentoManchaPct - a.aproveitamentoManchaPct;
  });
}
