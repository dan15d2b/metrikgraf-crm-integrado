"use client";

import React from "react";
import { Maximize2 } from "lucide-react";
import { useT } from "@/hooks/i18n/useT";
import { calcularNestingChapaAcm } from "@/lib/metrikgraf/engine";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type {
  CalculatedPlanoResult,
  ChapaNestingPreviewData,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  defaultCorteChapaConfig,
  formatCorteChapaModoLabel,
  formatOperacaoLaserLabel,
  inferirModoCorteChapa,
  isPvcMaterialName,
  resolveCorteChapaSpacingMm,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import { calcularSobrasAcabamentoCm } from "@/lib/metrikgraf/orcamentos/cvRules";
import type {
  BobinaNestingConfig,
  CorteChapaConfig,
  OrcamentoPlanoDraft,
  SobraAcabamentoConfig,
} from "@/lib/metrikgraf/validators/orcamentos";
import type { OsPlanoSnapshot } from "@/lib/metrikgraf/validators/ordensServico";

export interface SheetDiagram3FasesData {
  keyId: string;
  substratoTipo: "folha" | "chapa" | "bobina";
  substratoNome?: string;
  folhaMaeWCm: number;
  folhaMaeHCm: number;
  folhasInteirasEstoque: number;
  folhasBrutasMaquina: number;
  corteWCm: number;
  corteHCm: number;
  formatoCorteN: number;
  formatoCorteLabel: string;
  cols: number;
  rows: number;
  pecasPorFolha: number;
  rotated: boolean;
  gripperMm: number;
  sangriaMm: number;
  comercialWCm: number;
  comercialHCm: number;
  prodWCm: number;
  prodHCm: number;
  cores: string;
  tiroRetiro: boolean;
  paginasOuVias: number;
  aparaPct?: number;
  metrosLinearesBobina?: number;
  metrosQuadradosTotais?: number;
  maquinaNome?: string;
  quantidadePecas?: number;
  machineMargemLateralMm?: number;
  bobinaRotacaoModo?: "auto" | "0" | "90";
  corteChapaConfig?: CorteChapaConfig | null;
  bobinaNestingConfig?: BobinaNestingConfig | null;
  sobraAcabamentoConfig?: SobraAcabamentoConfig | null;
  chapaNestingPreview?: ChapaNestingPreviewData | null;
  bobinaAcertoCm?: number;
  bobinaMetrosLiquidos?: number;
  bobinaEmendaFaixas?: number;
  bobinaSobreposicaoCm?: number;
  bobinaAjustadoNaBocaUtil?: boolean;
  bobinaLarguraImpressaUtilCm?: number;
  bobinaAlturaImpressaUtilCm?: number;
}

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

function resolveGridCuts(
  stockW: number,
  stockH: number,
  cutW: number,
  cutH: number,
  expectedParts: number,
): { partW: number; partH: number; cols: number; rows: number } {
  const safeCutW = Math.max(2, Math.min(stockW, cutW));
  const safeCutH = Math.max(2, Math.min(stockH, cutH));

  const aCols = Math.max(1, Math.floor((stockW + 0.05) / safeCutW));
  const aRows = Math.max(1, Math.floor((stockH + 0.05) / safeCutH));
  const bCols = Math.max(1, Math.floor((stockW + 0.05) / safeCutH));
  const bRows = Math.max(1, Math.floor((stockH + 0.05) / safeCutW));

  if (expectedParts > 1) {
    if (aCols * aRows === expectedParts) {
      return { partW: safeCutW, partH: safeCutH, cols: aCols, rows: aRows };
    }
    if (bCols * bRows === expectedParts) {
      return { partW: safeCutH, partH: safeCutW, cols: bCols, rows: bRows };
    }
  }
  if (aCols * aRows >= bCols * bRows) {
    return { partW: safeCutW, partH: safeCutH, cols: aCols, rows: aRows };
  }
  return { partW: safeCutH, partH: safeCutW, cols: bCols, rows: bRows };
}

export function buildSheetDiagramDataFromPlano(
  plano: OrcamentoPlanoDraft,
  calc: CalculatedPlanoResult | undefined,
  quantidadeItem?: number,
): SheetDiagram3FasesData {
  const sangriaMm = Math.max(0, calc?.painelInput?.bleedMm ?? 3);
  const comercialW = Math.max(0.5, plano.larguraCm || 1);
  const comercialH = Math.max(0.5, plano.alturaCm || 1);
  const prodW = Math.max(
    comercialW,
    Math.round((comercialW + sangriaMm / 5) * 100) / 100,
  );
  const prodH = Math.max(
    comercialH,
    Math.round((comercialH + sangriaMm / 5) * 100) / 100,
  );

  const fmW = Math.max(10, calc?.folhaMaeWCm ?? calc?.painelInput?.stockWidthCm ?? 66);
  const fmH = Math.max(10, calc?.folhaMaeHCm ?? calc?.painelInput?.stockHeightCm ?? 96);
  const corteW = Math.max(2, calc?.corteMaqWCm ?? Math.min(fmW, 33));
  const corteH = Math.max(2, calc?.corteMaqHCm ?? Math.min(fmH, 32));
  const cols = Math.max(1, calc?.colunas ?? 1);
  const rows = Math.max(1, calc?.linhas ?? 1);
  const substratoTipo = calc?.substratoTipo ?? "folha";
  const resolvedCorteChapa =
    substratoTipo === "chapa"
      ? (plano.corteChapaConfig ??
          defaultCorteChapaConfig(inferirModoCorteChapa(calc?.machine)))
      : null;

  return {
    keyId: plano.id,
    substratoTipo,
    substratoNome: calc?.substrate?.nome ?? plano.substratoNome ?? undefined,
    folhaMaeWCm: fmW,
    folhaMaeHCm: fmH,
    folhasInteirasEstoque: calc?.folhasInteirasEstoque ?? 0,
    folhasBrutasMaquina: calc?.folhasBrutasMaquina ?? 0,
    corteWCm: corteW,
    corteHCm: corteH,
    formatoCorteN: Math.max(1, calc?.formatoCorteN ?? 1),
    formatoCorteLabel: calc?.formatoCorteLabel ?? "Automático",
    cols,
    rows,
    pecasPorFolha: Math.max(1, calc?.pecasPorFolha ?? cols * rows),
    rotated:
      substratoTipo === "bobina"
        ? Boolean(calc?.bobinaRotated90 ?? plano.rotatedManual)
        : Boolean(plano.rotatedManual),
    gripperMm: calc?.painelInput?.gripperMm ?? 10,
    sangriaMm,
    comercialWCm: comercialW,
    comercialHCm: comercialH,
    prodWCm: prodW,
    prodHCm: prodH,
    cores: plano.cores,
    tiroRetiro: Boolean(plano.tiroRetiro || calc?.tiroRetiro),
    paginasOuVias: Math.max(1, plano.paginasOuVias || 1),
    aparaPct: calc?.aparaPct,
    metrosLinearesBobina: calc?.metrosLinearesBobina ?? 0,
    metrosQuadradosTotais: calc?.metrosQuadradosTotais ?? 0,
    maquinaNome: calc?.machine?.nome ?? plano.maquinaNome ?? undefined,
    quantidadePecas: Math.max(
      1,
      Math.round(quantidadeItem ?? calc?.painelInput?.tiragem ?? 1),
    ),
    machineMargemLateralMm: calc?.machine?.margem_lateral_mm ?? 10,
    bobinaRotacaoModo: plano.bobinaRotacaoModo ?? (plano.rotatedManual ? "90" : "auto"),
    corteChapaConfig: resolvedCorteChapa,
    bobinaNestingConfig: plano.bobinaNestingConfig ?? null,
    sobraAcabamentoConfig: plano.sobraAcabamentoConfig ?? null,
    chapaNestingPreview: calc?.chapaNestingPreview ?? null,
    bobinaAcertoCm: calc?.bobinaDiagnostico?.acertoMaquinaCm,
    bobinaMetrosLiquidos: calc?.bobinaDiagnostico?.metrosLiquidos,
    bobinaEmendaFaixas: calc?.bobinaDiagnostico?.precisaEmenda
      ? calc.bobinaDiagnostico.numeroFaixas
      : 1,
    bobinaSobreposicaoCm: calc?.bobinaDiagnostico?.sobreposicaoEmendaCm ?? 1,
    bobinaAjustadoNaBocaUtil: Boolean(calc?.bobinaDiagnostico?.ajustadoNaBocaUtil),
    bobinaLarguraImpressaUtilCm: calc?.bobinaDiagnostico?.larguraImpressaUtilCm,
    bobinaAlturaImpressaUtilCm: calc?.bobinaDiagnostico?.alturaImpressaUtilCm,
  };
}

export function buildSheetDiagramDataFromOsPlano(
  plano: OsPlanoSnapshot,
): SheetDiagram3FasesData {
  // Em alguns snapshots antigos, `feedWCm` vinha como a largura da folha mãe inteira
  // mesmo quando `cutWCm` já tinha o corte da máquina (ou vice-versa). Preferimos a
  // dimensão coerente com `cutParts` para os quadros exibirem exatamente a mesma geometria.
  const fmW = Math.max(10, plano.substratoLarguraCm || 66);
  const fmH = Math.max(10, plano.substratoAlturaCm || 96);
  const rawCutW = Math.max(2, plano.cutWCm || plano.feedWCm || fmW);
  const rawCutH = Math.max(2, plano.cutHCm || plano.feedHCm || fmH);
  const areaStock = fmW * fmH;
  const areaCut = rawCutW * rawCutH;
  const expectedCutN = Math.max(1, plano.cutParts || 1);
  const feedW = Math.max(2, plano.feedWCm || rawCutW);
  const feedH = Math.max(2, plano.feedHCm || rawCutH);
  const feedLooksMoreConsistent =
    expectedCutN > 1 &&
    Math.abs(areaStock / Math.max(1, feedW * feedH) - expectedCutN) <
      Math.abs(areaStock / Math.max(1, areaCut) - expectedCutN);

  const corteWCm = feedLooksMoreConsistent ? feedW : rawCutW;
  const corteHCm = feedLooksMoreConsistent ? feedH : rawCutH;

  const resolvedCorteChapa =
    plano.substratoTipo === "chapa"
      ? (plano.corteChapaConfig ??
          defaultCorteChapaConfig(
            inferirModoCorteChapa({
              nome: plano.maquinaNome,
              preset_origem_codigo: plano.maquinaCodigo,
            }),
          ))
      : null;

  return {
    keyId: plano.planoId,
    substratoTipo: plano.substratoTipo,
    substratoNome: plano.substratoNome,
    folhaMaeWCm: fmW,
    folhaMaeHCm: fmH,
    folhasInteirasEstoque: plano.folhasInteirasEstoque,
    folhasBrutasMaquina: plano.folhasBrutasMaquina,
    corteWCm,
    corteHCm,
    formatoCorteN: expectedCutN,
    formatoCorteLabel: plano.formatoCorteLabel,
    cols: Math.max(1, plano.cols),
    rows: Math.max(1, plano.rows),
    pecasPorFolha: Math.max(1, plano.effectiveUp),
    rotated: Boolean(plano.rotated),
    gripperMm: plano.gripperMm,
    sangriaMm: plano.sangriaMm,
    comercialWCm: Math.max(0.5, plano.comercialWCm),
    comercialHCm: Math.max(0.5, plano.comercialHCm),
    prodWCm: Math.max(0.5, plano.prodWCm),
    prodHCm: Math.max(0.5, plano.prodHCm),
    cores: plano.cores,
    tiroRetiro: false,
    paginasOuVias: Math.max(1, plano.paginasOuVias),
    aparaPct: plano.aparaPct ?? undefined,
    metrosLinearesBobina: plano.metrosLinearesBobina,
    metrosQuadradosTotais: plano.metrosQuadradosTotais,
    maquinaNome: plano.maquinaNome,
    quantidadePecas: Math.max(1, Math.round(plano.itemQuantidade ?? 1)),
    corteChapaConfig: resolvedCorteChapa,
    bobinaNestingConfig: plano.bobinaNestingConfig ?? null,
    sobraAcabamentoConfig: plano.sobraAcabamentoConfig ?? null,
    chapaNestingPreview: null,
    bobinaAcertoCm: plano.acertoBobinaCm ?? plano.bobinaNestingConfig?.acertoMaquinaCm ?? 40,
    bobinaEmendaFaixas: plano.emendaFaixas ?? 1,
    bobinaSobreposicaoCm: plano.sobreposicaoEmendaCm ?? plano.bobinaNestingConfig?.sobreposicaoEmendaCm ?? 1,
    bobinaAjustadoNaBocaUtil: Boolean(plano.areaUtilAjustadaLabel || plano.bobinaNestingConfig?.ajustarNaBocaUtil),
  };
}

interface DiagramPalette {
  ink: string;
  muted: string;
  subtle: string;
  sheetFill: string;
  pieceFill: string;
  hatchStroke: string;
  accentFill: string;
  accentStroke: string;
  accentText: string;
  warnFill: string;
  warnStroke: string;
  warnText: string;
  gripperStroke: string;
  gripperText: string;
  dangerFill: string;
  dangerStroke: string;
  dangerText: string;
  rulerBg: string;
  gridLine: string;
}

const PRINT_PALETTE: DiagramPalette = {
  ink: "#0F172A",
  muted: "#334155",
  subtle: "#475569",
  sheetFill: "#FFFFFF",
  pieceFill: "#F1F5F9",
  hatchStroke: "#CBD5E1",
  accentFill: "#DBEAFE",
  accentStroke: "#1D4ED8",
  accentText: "#1E3A8A",
  warnFill: "#FEF3C7",
  warnStroke: "#D97706",
  warnText: "#B45309",
  gripperStroke: "#16A34A",
  gripperText: "#14532D",
  dangerFill: "#FEE2E2",
  dangerStroke: "#DC2626",
  dangerText: "#991B1B",
  rulerBg: "#F8FAFC",
  gridLine: "#E2E8F0",
};

const THEME_PALETTE: DiagramPalette = {
  ink: "var(--color-text)",
  muted: "var(--color-text-muted)",
  subtle: "var(--color-text-muted)",
  sheetFill: "var(--color-surface)",
  pieceFill: "var(--color-surface-elevated)",
  hatchStroke: "var(--color-border-strong)",
  accentFill: "var(--color-info-bg)",
  accentStroke: "var(--color-info)",
  accentText: "var(--color-info-fg)",
  warnFill: "var(--color-warning-bg)",
  warnStroke: "var(--color-warning)",
  warnText: "var(--color-warning-fg)",
  gripperStroke: "var(--color-success)",
  gripperText: "var(--color-success-fg)",
  dangerFill: "var(--crm-coral-soft)",
  dangerStroke: "var(--crm-coral)",
  dangerText: "var(--crm-coral-fg)",
  rulerBg: "var(--color-surface-elevated)",
  gridLine: "var(--color-border)",
};

function Fase1FolhaMaeSvg({ data, pal }: { data: SheetDiagram3FasesData; pal: DiagramPalette }) {
  const t = useT();
  const maxBoxW = 246;
  const maxBoxH = 124;
  const hatchId = `f1_hatch_${data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  // Orienta folha mãe proporcionalmente para aproveitamento visual ótimo
  const fmLong = Math.max(data.folhaMaeWCm, data.folhaMaeHCm);
  const fmShort = Math.min(data.folhaMaeWCm, data.folhaMaeHCm);
  const scale = Math.min(maxBoxW / fmLong, maxBoxH / fmShort);
  const sw = r1(fmLong * scale);
  const sh = r1(fmShort * scale);
  const sx = r1(34 + (maxBoxW - sw) / 2);
  const sy = r1(24 + (maxBoxH - sh) / 2);

  const grid = resolveGridCuts(fmLong, fmShort, data.corteWCm, data.corteHCm, data.formatoCorteN);
  const pw = r1(grid.partW * scale);
  const ph = r1(grid.partH * scale);
  const targetParts = Math.max(1, Math.min(data.formatoCorteN, grid.cols * grid.rows, 24));

  const cuts: React.ReactNode[] = [];
  let n = 1;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (n > targetParts) break;
      const cx = r1(sx + c * pw);
      const cy = r1(sy + r * ph);
      const w = Math.max(8, r1(pw - 1.4));
      const h = Math.max(8, r1(ph - 1.4));
      const isMachineTarget = n === 1;
      cuts.push(
        <g key={n}>
          <rect
            x={cx + 0.7}
            y={cy + 0.7}
            width={w}
            height={h}
            rx="1.5"
            fill={isMachineTarget ? pal.accentFill : pal.sheetFill}
            stroke={isMachineTarget ? pal.accentStroke : pal.subtle}
            strokeWidth={isMachineTarget ? "1.8" : "0.95"}
            strokeDasharray={isMachineTarget ? undefined : "4,2"}
          />
          <text
            x={cx + pw / 2}
            y={cy + ph / 2 - (w > 42 && h > 22 ? 2.5 : -3)}
            textAnchor="middle"
            fontSize={w > 50 ? "9.5" : "8"}
            fontWeight="800"
            fill={isMachineTarget ? pal.accentText : pal.muted}
          >
            {isMachineTarget ? `#${n} MÁQ.` : `#${n}`}
          </text>
          {w > 42 && h > 22 && (
            <text
              x={cx + pw / 2}
              y={cy + ph / 2 + 8}
              textAnchor="middle"
              fontSize="7.4"
              fontWeight="700"
              fill={isMachineTarget ? pal.accentText : pal.subtle}
            >
              {formatNumberBR(grid.partW, 0, 1)}×{formatNumberBR(grid.partH, 0, 1)}
            </text>
          )}
        </g>,
      );
      n++;
    }
  }

  return (
    <svg viewBox="0 0 300 176" className="block h-auto w-full">
      <defs>
        <pattern
          id={hatchId}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke={pal.hatchStroke} strokeWidth="1.5" />
        </pattern>
      </defs>

      <line x1={sx} y1="15" x2={sx + sw} y2="15" stroke={pal.subtle} strokeWidth="1" />
      <text x={sx + sw / 2} y="11" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={pal.ink}>
        {t("Folha Inteira:")} {formatNumberBR(fmLong, 0, 1)}×{formatNumberBR(fmShort, 0, 1)} cm
      </text>

      <line x1="22" y1={sy} x2="22" y2={sy + sh} stroke={pal.subtle} strokeWidth="1" />
      <text
        x="13"
        y={sy + sh / 2}
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        fill={pal.ink}
        transform={`rotate(-90 13 ${sy + sh / 2})`}
      >
        {formatNumberBR(fmShort, 0, 1)} cm
      </text>

      <rect
        x={sx}
        y={sy}
        width={sw}
        height={sh}
        rx="2"
        fill={`url(#${hatchId})`}
        stroke={pal.ink}
        strokeWidth="1.5"
      />
      {cuts}

      <text x="150" y="168" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={pal.muted}>
        {t("Guilhotina:")} {data.folhasInteirasEstoque} {t("fl(s)")} → {data.formatoCorteN}×{" "}
        {formatNumberBR(grid.partW, 0, 1)}×{formatNumberBR(grid.partH, 0, 1)} cm
        {typeof data.aparaPct === "number" ? ` • ${t("Apara:")} ${formatNumberBR(data.aparaPct, 1, 1)}%` : ""}
      </text>
    </svg>
  );
}

function Fase2FolhaMaquinaSvg({ data, pal }: { data: SheetDiagram3FasesData; pal: DiagramPalette }) {
  const t = useT();
  const maxBoxW = 246;
  const maxBoxH = 118;
  const hatchId = `f2_pinca_${data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  // Orienta folha de máquina coerente com colunas × linhas
  const cols = Math.max(1, data.cols);
  const rows = Math.max(1, data.rows);
  const pieceDrawW = data.rotated ? data.prodHCm : data.prodWCm;
  const pieceDrawH = data.rotated ? data.prodWCm : data.prodHCm;

  let sheetW = Math.max(5, data.corteWCm);
  let sheetH = Math.max(5, data.corteHCm);
  const fitsAsIs =
    cols * pieceDrawW <= sheetW + 0.5 && rows * pieceDrawH <= sheetH + 0.5;
  const fitsSwapped =
    cols * pieceDrawW <= sheetH + 0.5 && rows * pieceDrawH <= sheetW + 0.5;
  if (!fitsAsIs && fitsSwapped) {
    [sheetW, sheetH] = [sheetH, sheetW];
  }

  const scale = Math.min(maxBoxW / sheetW, maxBoxH / sheetH);
  const sw = r1(sheetW * scale);
  const sh = r1(sheetH * scale);
  const sx = r1(34 + (maxBoxW - sw) / 2);
  const sy = r1(22 + (maxBoxH - sh) / 2);

  const gripperCm = Math.max(0.6, data.gripperMm / 10);
  const pincaPx = Math.min(22, Math.max(11, r1(gripperCm * scale)));
  const usableX = sx + pincaPx;

  const rawPw = r1(pieceDrawW * scale);
  const rawPh = r1(pieceDrawH * scale);
  const availW = Math.max(18, sw - pincaPx - 6);
  const availH = Math.max(18, sh - 6);
  const gap = 2.5;
  const cellW = Math.min(rawPw, (availW - (cols - 1) * gap) / cols);
  const cellH = Math.min(rawPh, (availH - (rows - 1) * gap) / rows);

  const pieces: React.ReactNode[] = [];
  let idx = 1;
  const totalDraw = Math.min(30, Math.max(1, cols * rows));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (idx > totalDraw) break;
      const px = r1(usableX + 3 + c * (cellW + gap));
      const py = r1(sy + 3 + r * (cellH + gap));
      const pw = Math.max(8, r1(cellW));
      const ph = Math.max(8, r1(cellH));
      pieces.push(
        <g key={idx}>
          <rect
            x={px}
            y={py}
            width={pw}
            height={ph}
            rx="1.5"
            fill={idx === 1 && data.tiroRetiro ? pal.accentFill : pal.pieceFill}
            stroke={pal.ink}
            strokeWidth="1.05"
            strokeDasharray="3,1.8"
          />
          {pw >= 16 && ph >= 12 && (
            <text
              x={px + pw / 2}
              y={py + ph / 2 - (pw > 36 && ph > 24 ? 1.5 : -2.8)}
              textAnchor="middle"
              fontSize={pw > 40 ? "9" : "7.5"}
              fontWeight="800"
              fill={pal.ink}
            >
              {idx === 1 && data.tiroRetiro ? `#${idx} TR` : `#${idx}`}
            </text>
          )}
          {pw > 36 && ph > 24 && (
            <text
              x={px + pw / 2}
              y={py + ph / 2 + 8}
              textAnchor="middle"
              fontSize="7"
              fontWeight="600"
              fill={pal.subtle}
            >
              {formatNumberBR(pieceDrawW, 1, 1)}×{formatNumberBR(pieceDrawH, 1, 1)}
            </text>
          )}
        </g>,
      );
      idx++;
    }
  }

  const coresLabel =
    data.cores === "sem_impressao"
      ? t("Sem Imp.")
      : data.cores.replace("x", "×");

  return (
    <svg viewBox="0 0 300 176" className="block h-auto w-full">
      <defs>
        <pattern
          id={hatchId}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="5" stroke={pal.gripperStroke} strokeWidth="1.4" />
        </pattern>
      </defs>

      <line x1={sx} y1="14" x2={sx + sw} y2="14" stroke={pal.subtle} strokeWidth="1" />
      <text x={sx + sw / 2} y="10.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={pal.ink}>
        {t("Folha Máq.:")} {formatNumberBR(sheetW, 0, 1)}×{formatNumberBR(sheetH, 0, 1)} cm
      </text>

      <line x1="22" y1={sy} x2="22" y2={sy + sh} stroke={pal.subtle} strokeWidth="1" />
      <text
        x="13"
        y={sy + sh / 2}
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        fill={pal.ink}
        transform={`rotate(-90 13 ${sy + sh / 2})`}
      >
        {formatNumberBR(sheetH, 0, 1)} cm
      </text>

      <rect x={sx} y={sy} width={sw} height={sh} rx="2" fill={pal.sheetFill} stroke={pal.ink} strokeWidth="1.5" />

      {pincaPx > 0 && (
        <g>
          <rect
            x={sx}
            y={sy}
            width={pincaPx}
            height={sh}
            fill={`url(#${hatchId})`}
            stroke={pal.gripperStroke}
            strokeWidth="1"
          />
          <text
            x={sx + pincaPx / 2}
            y={sy + sh / 2}
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="800"
            fill={pal.gripperText}
            transform={`rotate(-90 ${sx + pincaPx / 2} ${sy + sh / 2})`}
          >
            {t("PINÇA")} {data.gripperMm}mm
          </text>
        </g>
      )}

      {pieces}

      <text x="150" y="156" textAnchor="middle" fontSize="8.2" fontWeight="700" fill={pal.accentText}>
        {t("Peça:")} {formatNumberBR(data.comercialWCm, 1, 1)}×{formatNumberBR(data.comercialHCm, 1, 1)} cm •{" "}
        {coresLabel}
        {data.tiroRetiro ? " • TR" : ""} • {t("Sangria")} {data.sangriaMm}mm
      </text>
      <text x="150" y="169" textAnchor="middle" fontSize="8.6" fontWeight="700" fill={pal.muted}>
        {data.pecasPorFolha} {t("pçs/lado")} ({cols}×{rows} •{" "}
        {data.rotated ? t("Rot. 90°") : "0°"}) • {data.folhasBrutasMaquina} {t("fls máq.")}
      </text>
    </svg>
  );
}

/**
 * MODO 2 — BOBINA / PLOTTER (Estilo Roland VersaWorks):
 * Mostra a boca útil com faixas laterais de roletes, régua superior em metros lineares,
 * peças encaixadas com borda de Bolsa/Bainha (se marcada), e área de sobra lateral.
 */
function BobinaPlotterVersaWorksSvg({
  data,
  pal,
}: {
  data: SheetDiagram3FasesData;
  pal: DiagramPalette;
}) {
  const t = useT();
  const safeId = data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const roleteHatchId = `bob_rolete_${safeId}`;
  const sobraHatchId = `bob_sobra_${safeId}`;

  const bocaCm = Math.max(30, data.folhaMaeWCm || 150);
  const roleteCm =
    data.bobinaNestingConfig?.margemRoletesCm ??
    Math.round(((data.machineMargemLateralMm ?? 10) / 10) * 10) / 10;
  const gapMm = data.bobinaNestingConfig?.espacamentoPecasMm ?? 0;
  const gapCm = gapMm / 10;
  const bocaUtilCm = Math.max(10, bocaCm - roleteCm * 2);
  const acertoCm = Math.max(0, data.bobinaAcertoCm ?? data.bobinaNestingConfig?.acertoMaquinaCm ?? 40);
  const emendaFaixas = Math.max(1, data.bobinaEmendaFaixas ?? 1);
  const ehEmenda = emendaFaixas > 1;
  const sobrepCm = Math.max(0, data.bobinaSobreposicaoCm ?? data.bobinaNestingConfig?.sobreposicaoEmendaCm ?? 1);

  const sobraRes = calcularSobrasAcabamentoCm(
    data.comercialWCm,
    data.comercialHCm,
    data.sobraAcabamentoConfig,
  );
  const sangriaCm = Math.max(0, data.sangriaMm) / 10;
  const pecaBrutaW = Math.max(1, sobraRes.larguraComSobraCm + sangriaCm * 2);
  const pecaBrutaH = Math.max(1, sobraRes.alturaComSobraCm + sangriaCm * 2);

  const wNaBocaCm = data.bobinaAjustadoNaBocaUtil
    ? bocaUtilCm
    : data.rotated
      ? pecaBrutaH
      : pecaBrutaW;
  const compPecaCm = data.rotated ? pecaBrutaW : pecaBrutaH;
  const colsNaBoca = ehEmenda ? 1 : Math.max(1, data.cols);
  const totalPecas = Math.max(1, (data.quantidadePecas ?? colsNaBoca) * data.paginasOuVias);
  const totalLinhas = ehEmenda
    ? totalPecas * emendaFaixas
    : Math.max(1, Math.ceil(totalPecas / colsNaBoca));

  const metrosLiquidosCalc =
    data.bobinaMetrosLiquidos !== undefined
      ? data.bobinaMetrosLiquidos
      : Math.round(((totalLinhas * compPecaCm + Math.max(0, totalLinhas - 1) * gapCm) / 100) * 1000) /
        1000;
  const metrosLineares = Math.max(
    0.1,
    data.metrosLinearesBobina || metrosLiquidosCalc + acertoCm / 100,
  );
  const maxLinhasDraw = Math.min(totalLinhas, 6);
  const visiblePrintCm =
    maxLinhasDraw === totalLinhas
      ? Math.max(compPecaCm, metrosLiquidosCalc * 100)
      : maxLinhasDraw * (compPecaCm + gapCm);
  const viewLenCm = Math.max(30, acertoCm + visiblePrintCm);

  // Área do rolo dentro do viewBox 640×250 (com folga extra no rodapé para nunca cortar texto)
  const rollX = 56;
  const rollY = 38;
  const rollW = 556;
  const rollH = 148;

  const scaleY = rollH / bocaCm;
  const scaleX = rollW / viewLenCm;
  const roletePx = Math.max(7, Math.min(18, r1(roleteCm * scaleY)));
  const utilTopY = rollY + roletePx;
  const utilH = Math.max(24, rollH - roletePx * 2);
  const acertoPx = acertoCm > 0 ? Math.max(18, Math.min(90, r1(acertoCm * scaleX))) : 0;
  const printStartX = rollX + acertoPx;
  const printAvailW = Math.max(40, rollW - acertoPx - 4);
  const printScaleX = printAvailW / Math.max(10, visiblePrintCm);

  const larguraOcupadaCm = ehEmenda
    ? bocaUtilCm
    : Math.min(
        bocaUtilCm,
        colsNaBoca * wNaBocaCm + Math.max(0, colsNaBoca - 1) * gapCm,
      );
  const sobraLateralCm = Math.max(0, Math.round((bocaUtilCm - larguraOcupadaCm) * 10) / 10);

  const piecePxW = Math.max(18, r1(compPecaCm * printScaleX));
  const piecePxH = ehEmenda
    ? Math.max(16, utilH - 4)
    : Math.max(
        12,
        Math.min(r1(wNaBocaCm * scaleY), (utilH - Math.max(0, colsNaBoca - 1) * 2) / colsNaBoca),
      );
  const gapPxX = Math.max(2, Math.min(10, r1(gapCm * printScaleX)));
  const gapPxY = Math.max(2, Math.min(8, r1(gapCm * scaleY)));

  const hasSobraBorda = Boolean(sobraRes.enabled && sobraRes.resumo);
  const sobraTipoLabel =
    data.sobraAcabamentoConfig?.tipoSobra === "bainha" ||
    (!data.sobraAcabamentoConfig?.tipoSobra && data.sobraAcabamentoConfig?.modo === "todos_4")
      ? t("Bainha")
      : t("Bolsa");

  // Régua superior (6 marcações lineares em metros — batendo com o consumo total visível!)
  const ticksCount = 5;
  const rulerTotalM = maxLinhasDraw === totalLinhas ? metrosLineares : viewLenCm / 100;
  const rulerTicks = Array.from({ length: ticksCount + 1 }, (_, i) => {
    const frac = i / ticksCount;
    const tx = r1(rollX + frac * rollW);
    const metersVal = rulerTotalM * frac;
    return { tx, label: `${formatNumberBR(metersVal, 2, 2)} m` };
  });

  const dispW = data.bobinaAjustadoNaBocaUtil
    ? (data.bobinaLarguraImpressaUtilCm ?? Math.min(data.comercialWCm, bocaUtilCm))
    : data.comercialWCm;
  const dispH = data.bobinaAjustadoNaBocaUtil
    ? (data.bobinaAlturaImpressaUtilCm ?? data.comercialHCm)
    : data.comercialHCm;

  const renderedPieces: React.ReactNode[] = [];
  let pieceNum = 1;
  const totalSlots = ehEmenda ? totalLinhas : totalPecas;
  for (let l = 0; l < maxLinhasDraw; l++) {
    for (let c = 0; c < Math.min(colsNaBoca, 8); c++) {
      if (pieceNum > totalSlots) break;
      const px = r1(printStartX + 2 + l * (piecePxW + (ehEmenda ? 2 : gapPxX)));
      const py = r1(utilTopY + 2 + c * (piecePxH + gapPxY));
      if (px + 10 > rollX + rollW - 2 || py + 8 > utilTopY + utilH) continue;
      const clampedW = Math.min(piecePxW, rollX + rollW - 2 - px);
      const clampedH = Math.min(piecePxH, utilTopY + utilH - 1 - py);
      if (clampedW < 10 || clampedH < 8) continue;

      const innerPad = hasSobraBorda ? Math.min(5, clampedW * 0.14, clampedH * 0.18) : 0;
      const faixaIdx = ((pieceNum - 1) % emendaFaixas) + 1;

      renderedPieces.push(
        <g key={pieceNum}>
          <rect
            x={px}
            y={py}
            width={clampedW}
            height={clampedH}
            rx="2"
            fill={ehEmenda ? pal.dangerFill : hasSobraBorda ? pal.warnFill : pal.accentFill}
            stroke={ehEmenda ? pal.dangerStroke : pal.accentStroke}
            strokeWidth="1.2"
          />
          {hasSobraBorda && !ehEmenda && clampedW > 18 && clampedH > 14 && (
            <rect
              x={r1(px + innerPad)}
              y={r1(py + innerPad)}
              width={r1(clampedW - innerPad * 2)}
              height={r1(clampedH - innerPad * 2)}
              rx="1"
              fill={pal.sheetFill}
              stroke={pal.warnStroke}
              strokeWidth="0.95"
              strokeDasharray="3,2"
            />
          )}
          {ehEmenda && faixaIdx < emendaFaixas && clampedW > 20 && (
            <line
              x1={r1(px + clampedW - 4)}
              y1={py + 1}
              x2={r1(px + clampedW - 4)}
              y2={py + clampedH - 1}
              stroke={pal.dangerStroke}
              strokeWidth="1"
              strokeDasharray="2.5,2"
            />
          )}
          {clampedW >= 24 && clampedH >= 14 && (
            <text
              x={px + clampedW / 2}
              y={py + clampedH / 2 - (clampedW > 66 && clampedH > 28 ? 2 : -3)}
              textAnchor="middle"
              fontSize={clampedW > 75 ? "9.5" : "8"}
              fontWeight="800"
              fill={pal.ink}
            >
              {ehEmenda ? `${t("Faixa")} ${faixaIdx}/${emendaFaixas}` : `#${pieceNum}`}
            </text>
          )}
          {clampedW > 66 && clampedH > 28 && (
            <text
              x={px + clampedW / 2}
              y={py + clampedH / 2 + 9}
              textAnchor="middle"
              fontSize="7.4"
              fontWeight="600"
              fill={pal.subtle}
            >
              {ehEmenda
                ? `${t("Emenda")} (+${formatNumberBR(sobrepCm, 0, 1)}cm)`
                : `${formatNumberBR(dispW, 0, 1)}×${formatNumberBR(dispH, 0, 1)} cm`}
            </text>
          )}
        </g>,
      );
      pieceNum++;
    }
  }

  const usedBottomY = r1(
    utilTopY + 2 + Math.min(colsNaBoca, 8) * piecePxH + Math.max(0, Math.min(colsNaBoca, 8) - 1) * gapPxY,
  );
  const wasteBandH = Math.max(0, r1(utilTopY + utilH - usedBottomY - 1));
  const aproPct =
    typeof data.aparaPct === "number"
      ? Math.max(0, Math.min(100, Math.round((100 - data.aparaPct) * 10) / 10))
      : Math.min(100, Math.round((larguraOcupadaCm / bocaCm) * 1000) / 10);

  return (
    <svg viewBox="0 0 640 248" className="block h-auto w-full">
      <defs>
        <pattern
          id={roleteHatchId}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke={pal.gripperStroke} strokeWidth="1.2" />
        </pattern>
        <pattern
          id={sobraHatchId}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-45)"
        >
          <line x1="0" y1="0" x2="0" y2="7" stroke={pal.hatchStroke} strokeWidth="1.3" />
        </pattern>
      </defs>

      {/* Régua superior de avanço linear */}
      <rect x={rollX} y="14" width={rollW} height="18" rx="2" fill={pal.rulerBg} stroke={pal.gridLine} strokeWidth="1" />
      {rulerTicks.map((tk, idx) => (
        <g key={idx}>
          <line x1={tk.tx} y1="26" x2={tk.tx} y2="32" stroke={pal.subtle} strokeWidth="1" />
          <text
            x={idx === 0 ? tk.tx + 2 : idx === rulerTicks.length - 1 ? tk.tx - 2 : tk.tx}
            y="24"
            textAnchor={idx === 0 ? "start" : idx === rulerTicks.length - 1 ? "end" : "middle"}
            fontSize="8"
            fontWeight="700"
            fill={pal.muted}
          >
            {tk.label}
          </text>
        </g>
      ))}
      <text x={rollX + rollW / 2} y="10.5" textAnchor="middle" fontSize="8.3" fontWeight="800" fill={pal.accentText}>
        {t("Avanço do Rolo →")} ({t("Peça")} {formatNumberBR(metrosLiquidosCalc, 2, 2)} m + {t("Acerto")}{" "}
        {formatNumberBR(acertoCm / 100, 2, 2)} m = {formatNumberBR(metrosLineares, 2, 2)} m)
      </text>

      {/* Régua vertical esquerda (Boca da bobina) */}
      <rect x="28" y={rollY} width="22" height={rollH} rx="2" fill={pal.rulerBg} stroke={pal.gridLine} strokeWidth="1" />
      <text
        x="15"
        y={rollY + rollH / 2}
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="800"
        fill={pal.ink}
        transform={`rotate(-90 15 ${rollY + rollH / 2})`}
      >
        {t("Boca")} {formatNumberBR(bocaCm, 0, 1)} cm
      </text>
      <text x="39" y={rollY + 10} textAnchor="middle" fontSize="7" fontWeight="700" fill={pal.muted}>
        0
      </text>
      <text x="39" y={rollY + rollH / 2 + 3} textAnchor="middle" fontSize="7" fontWeight="700" fill={pal.muted}>
        {formatNumberBR(bocaCm / 2, 0, 0)}
      </text>
      <text x="39" y={rollY + rollH - 4} textAnchor="middle" fontSize="7" fontWeight="700" fill={pal.muted}>
        {formatNumberBR(bocaCm, 0, 0)}
      </text>

      {/* Corpo da bobina */}
      <rect x={rollX} y={rollY} width={rollW} height={rollH} rx="2.5" fill={pal.sheetFill} stroke={pal.ink} strokeWidth="1.5" />

      {/* Faixa de Acerto Inicial da máquina (ex.: 40 cm) */}
      {acertoPx > 0 && (
        <g>
          <rect
            x={rollX + 1}
            y={utilTopY}
            width={Math.max(12, acertoPx - 2)}
            height={utilH}
            fill={`url(#${sobraHatchId})`}
            stroke={pal.subtle}
            strokeWidth="0.9"
            strokeDasharray="3,2"
          />
          <text
            x={rollX + acertoPx / 2}
            y={utilTopY + utilH / 2}
            textAnchor="middle"
            fontSize="7.4"
            fontWeight="800"
            fill={pal.muted}
            transform={`rotate(-90 ${rollX + acertoPx / 2} ${utilTopY + utilH / 2})`}
          >
            {t("Acerto")} {formatNumberBR(acertoCm, 0, 0)}cm
          </text>
        </g>
      )}

      {/* Faixa superior e inferior de roletes (Pinch Rollers) */}
      <rect x={rollX} y={rollY} width={rollW} height={roletePx} fill={`url(#${roleteHatchId})`} stroke={pal.gripperStroke} strokeWidth="0.7" />
      <rect x={rollX} y={rollY + rollH - roletePx} width={rollW} height={roletePx} fill={`url(#${roleteHatchId})`} stroke={pal.gripperStroke} strokeWidth="0.7" />
      <rect x={rollX + rollW - 64} y={rollY + 0.5} width="62" height={Math.max(9, roletePx - 1)} rx="2" fill={pal.sheetFill} opacity="0.92" />
      <text x={rollX + rollW - 33} y={rollY + Math.max(7.5, roletePx - 2)} textAnchor="middle" fontSize="6.8" fontWeight="800" fill={pal.gripperText}>
        {t("Roletes")} {formatNumberBR(roleteCm, 0, 1)}cm
      </text>

      {/* Faixa de sobra lateral */}
      {!ehEmenda && wasteBandH >= 12 && sobraLateralCm >= 2 && (
        <g>
          <rect
            x={printStartX + 1}
            y={usedBottomY + 1}
            width={Math.max(20, rollW - acertoPx - 3)}
            height={wasteBandH}
            fill={`url(#${sobraHatchId})`}
            stroke={pal.hatchStroke}
            strokeWidth="0.7"
            strokeDasharray="3,2"
          />
          <text
            x={printStartX + (rollW - acertoPx) / 2}
            y={usedBottomY + wasteBandH / 2 + 3}
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill={pal.muted}
          >
            {t("Sobra lateral:")} {formatNumberBR(sobraLateralCm, 0, 1)} cm
          </text>
        </g>
      )}

      {/* Peças posicionadas no plotter */}
      {renderedPieces}

      {/* Indicador de continuação do rolo quando houver mais linhas */}
      {totalLinhas > maxLinhasDraw && (
        <g>
          <rect x={rollX + rollW - 92} y={utilTopY + 6} width="84" height="20" rx="4" fill={pal.sheetFill} stroke={pal.accentStroke} strokeWidth="1" />
          <text x={rollX + rollW - 50} y={utilTopY + 19} textAnchor="middle" fontSize="8" fontWeight="800" fill={pal.accentText}>
            +{totalSlots - Math.min(totalSlots, maxLinhasDraw * colsNaBoca)} {ehEmenda ? t("faixas") : t("pçs no rolo")}
          </text>
        </g>
      )}

      {/* Rodapé técnico com espaço confortável (nunca corta!) */}
      <text x="320" y="212" textAnchor="middle" fontSize="8.8" fontWeight="800" fill={ehEmenda ? pal.dangerText : pal.ink}>
        {ehEmenda
          ? `${t("EMENDA:")} ${emendaFaixas} ${t("faixas")} (${t("sobrep.")} ${formatNumberBR(sobrepCm, 0, 1)} cm)`
          : `${colsNaBoca} ${t("por largura")} (${data.rotated ? t("Rot. 90°") : "0°"})`}{" "}
        • {t("Consumo:")} {formatNumberBR(metrosLineares, 2, 2)} m ({formatNumberBR(data.metrosQuadradosTotais ?? 0, 2, 2)} m²) •{" "}
        {t("Aprov.:")} {formatNumberBR(aproPct, 1, 1)}%
      </text>
      <text x="320" y="229" textAnchor="middle" fontSize="8.2" fontWeight="700" fill={hasSobraBorda ? pal.warnText : pal.muted}>
        {data.bobinaAjustadoNaBocaUtil
          ? `${t("Impressão ajustada:")} ${formatNumberBR(dispW, 0, 1)}×${formatNumberBR(dispH, 0, 1)} cm (${t("sem emenda")})`
          : `${t("Peça:")} ${formatNumberBR(data.comercialWCm, 0, 1)}×${formatNumberBR(data.comercialHCm, 0, 1)} cm`}
        {hasSobraBorda ? ` • ${sobraTipoLabel}: ${sobraRes.resumo}` : ""}
        {` • ${t("Acerto:")} ${formatNumberBR(acertoCm, 0, 0)} cm • ${t("Útil:")} ${formatNumberBR(bocaUtilCm, 0, 1)} cm`}
      </text>
    </svg>
  );
}

/**
 * MODO 3 — CHAPA RÍGIDA (Adaptável à Máquina de Corte):
 * - Padrão / Serra: espaçamento padrão configurável (ex.: 8 mm)
 * - Router CNC (estilo Vectric Aspire): halo tracejado da fresa + folga de segurança
 * - Corte a Laser: grade mesa laser + contornos finos (kerf + folga) + setup Potência/Vel./Passes
 */
function ChapaRigidaAdaptativaSvg({
  data,
  pal,
}: {
  data: SheetDiagram3FasesData;
  pal: DiagramPalette;
}) {
  const t = useT();
  const safeId = data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const retalhoHatchId = `chp_retalho_${safeId}`;
  const laserGridId = `chp_lasergrid_${safeId}`;

  const corteCfg: CorteChapaConfig =
    data.corteChapaConfig ?? defaultCorteChapaConfig("padrao_serra");
  const sp = resolveCorteChapaSpacingMm(corteCfg);

  const preview: ChapaNestingPreviewData = React.useMemo(() => {
    if (data.chapaNestingPreview && data.chapaNestingPreview.bandejasChapa1.length > 0) {
      return data.chapaNestingPreview;
    }
    const res = calcularNestingChapaAcm({
      tipoServico: "chapa_plana",
      larguraTotalCm: Math.max(1, data.comercialWCm),
      alturaTotalCm: Math.max(1, data.comercialHCm),
      profundidadeTotemCm: 0,
      facesTotem: 1,
      juntaDilatacaoMm: 0,
      chapaLarguraCm: Math.max(30, data.folhaMaeWCm),
      chapaAlturaCm: Math.max(30, data.folhaMaeHCm),
      diametroFresaMm: sp.fresaOuKerfMm,
      distanciaEntrePecasMm: sp.folgaMm,
      margemBordaChapaMm: sp.bordaMm,
      quantidade: Math.max(1, data.quantidadePecas ?? data.pecasPorFolha ?? 1),
    });
    const b1 = res.bandejas.filter((b) => b.chapaIndice === 1);
    return {
      chapaLarguraCm: res.chapaLarguraCm,
      chapaAlturaCm: res.chapaAlturaCm,
      margemBordaCm: res.margemBordaCm,
      espacamentoCorteCm: res.espacamentoCorteCm,
      chapasNecessarias: res.chapasInteirasNecessarias,
      pecasNaChapa1: res.chapas[0]?.pecasCount ?? b1.length,
      aproveitamentoPct: res.chapas[0]?.aproveitamentoPct ?? res.aproveitamentoMedioPct,
      retalhoLivreWCm: res.chapas[0]?.retalhoLivreWCm ?? 0,
      retalhoLivreHCm: res.chapas[0]?.retalhoLivreHCm ?? 0,
      bandejasChapa1: b1.slice(0, 60).map((b) => ({
        id: b.id,
        titulo: b.titulo,
        xCm: b.xCm,
        yCm: b.yCm,
        wCm: b.rotacionada90 ? b.alturaPlanificadaCm : b.larguraPlanificadaCm,
        hCm: b.rotacionada90 ? b.larguraPlanificadaCm : b.alturaPlanificadaCm,
        rotacionada90: b.rotacionada90,
      })),
    };
  }, [
    data.chapaNestingPreview,
    data.comercialWCm,
    data.comercialHCm,
    data.folhaMaeWCm,
    data.folhaMaeHCm,
    data.quantidadePecas,
    data.pecasPorFolha,
    sp.fresaOuKerfMm,
    sp.folgaMm,
    sp.bordaMm,
  ]);

  const chapaW = Math.max(30, preview.chapaLarguraCm);
  const chapaH = Math.max(30, preview.chapaAlturaCm);
  const maxBoxW = 548;
  const maxBoxH = 158;
  const scale = Math.min(maxBoxW / chapaW, maxBoxH / chapaH);
  const sw = r1(chapaW * scale);
  const sh = r1(chapaH * scale);
  const sx = r1(54 + (maxBoxW - sw) / 2);
  const sy = r1(26 + (maxBoxH - sh) / 2);

  const bordaPx = Math.max(2, r1(preview.margemBordaCm * scale));
  const isRouter = corteCfg.modoCorte === "router_cnc";
  const isLaser = corteCfg.modoCorte === "laser";
  const haloPx = isRouter ? Math.max(1.8, Math.min(5, r1((sp.totalMm / 20) * scale))) : 0;

  const pieceStroke = isLaser
    ? pal.dangerStroke
    : isRouter
      ? pal.accentStroke
      : pal.ink;
  const pieceFill = isLaser
    ? pal.warnFill
    : isRouter
      ? pal.accentFill
      : pal.pieceFill;

  const maxPieceBottomY = preview.bandejasChapa1.reduce(
    (maxY, b) => Math.max(maxY, sy + (b.yCm + b.hCm) * scale),
    sy + bordaPx,
  );
  const retalhoTopY = r1(maxPieceBottomY + 2);
  const retalhoH = Math.max(0, r1(sy + sh - bordaPx - retalhoTopY));

  const footerSetup = isRouter
    ? `Router CNC • Fresa Ø${formatNumberBR(corteCfg.diametroFresaMm, 0, 1)}mm (${corteCfg.tipoFresa}) + Folga ${formatNumberBR(corteCfg.folgaSegurancaMm, 0, 1)}mm = ${formatNumberBR(sp.totalMm, 0, 1)}mm • ${corteCfg.passesZ} passe(s) Z`
    : isLaser
      ? `Laser CO2 (${formatOperacaoLaserLabel(corteCfg.operacaoLaser)}) • Potência ${formatNumberBR(corteCfg.potenciaPct, 0, 1)}% • Vel. ${formatNumberBR(corteCfg.velocidadeMmS, 0, 1)} mm/s • ${corteCfg.passesLaser} passe(s) • Kerf+Folga ${formatNumberBR(sp.totalMm, 1, 1)}mm`
      : `Corte Padrão / Serra • Espaçamento ${formatNumberBR(sp.totalMm, 0, 1)}mm • Margem borda ${formatNumberBR(sp.bordaMm, 0, 1)}mm`;

  return (
    <svg viewBox="0 0 640 232" className="block h-auto w-full">
      <defs>
        <pattern
          id={retalhoHatchId}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="7" stroke={pal.gripperStroke} strokeWidth="1" opacity="0.55" />
        </pattern>
        <pattern id={laserGridId} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke={pal.gridLine} strokeWidth="0.7" />
        </pattern>
      </defs>

      {/* Cota superior */}
      <line x1={sx} y1="16" x2={sx + sw} y2="16" stroke={pal.subtle} strokeWidth="1" />
      <text x={sx + sw / 2} y="12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={pal.ink}>
        {t("Chapa Inteira:")} {formatNumberBR(chapaW, 0, 1)}×{formatNumberBR(chapaH, 0, 1)} cm
      </text>

      {/* Cota esquerda */}
      <line x1={Math.max(24, sx - 12)} y1={sy} x2={Math.max(24, sx - 12)} y2={sy + sh} stroke={pal.subtle} strokeWidth="1" />
      <text
        x={Math.max(13, sx - 22)}
        y={sy + sh / 2}
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="700"
        fill={pal.ink}
        transform={`rotate(-90 ${Math.max(13, sx - 22)} ${sy + sh / 2})`}
      >
        {formatNumberBR(chapaH, 0, 1)} cm
      </text>

      {/* Fundo da chapa */}
      <rect
        x={sx}
        y={sy}
        width={sw}
        height={sh}
        rx="2"
        fill={isLaser ? `url(#${laserGridId})` : pal.sheetFill}
        stroke={pal.ink}
        strokeWidth="1.5"
      />

      {/* Área útil interna (margem de borda / grampos) */}
      <rect
        x={r1(sx + bordaPx)}
        y={r1(sy + bordaPx)}
        width={Math.max(10, r1(sw - bordaPx * 2))}
        height={Math.max(10, r1(sh - bordaPx * 2))}
        fill="none"
        stroke={isRouter ? pal.accentStroke : pal.subtle}
        strokeWidth="0.9"
        strokeDasharray="4,2.5"
        opacity="0.7"
      />

      {/* Retalho aproveitável inferior */}
      {retalhoH >= 15 && preview.retalhoLivreHCm >= 8 && (
        <g>
          <rect
            x={r1(sx + bordaPx + 1)}
            y={retalhoTopY}
            width={Math.max(12, r1(sw - bordaPx * 2 - 2))}
            height={retalhoH}
            rx="1.5"
            fill={`url(#${retalhoHatchId})`}
            stroke={pal.gripperStroke}
            strokeWidth="0.85"
            strokeDasharray="3,2"
          />
          <text
            x={sx + sw / 2}
            y={retalhoTopY + retalhoH / 2 + 3}
            textAnchor="middle"
            fontSize="8"
            fontWeight="800"
            fill={pal.gripperText}
          >
            {t("Retalho aproveitável:")} {formatNumberBR(preview.retalhoLivreWCm, 0, 0)}×
            {formatNumberBR(preview.retalhoLivreHCm, 0, 0)} cm
          </text>
        </g>
      )}

      {/* Peças encaixadas na Chapa #1 */}
      {preview.bandejasChapa1.map((b, idx) => {
        const px = r1(sx + b.xCm * scale);
        const py = r1(sy + b.yCm * scale);
        const pw = Math.max(8, r1(b.wCm * scale));
        const ph = Math.max(8, r1(b.hCm * scale));
        return (
          <g key={b.id || idx}>
            {/* Halo tracejado do caminho da fresa (Vectric Aspire style) */}
            {isRouter && (
              <rect
                x={r1(px - haloPx)}
                y={r1(py - haloPx)}
                width={r1(pw + haloPx * 2)}
                height={r1(ph + haloPx * 2)}
                rx="2"
                fill="none"
                stroke={pal.accentStroke}
                strokeWidth="0.85"
                strokeDasharray="2.5,2"
                opacity="0.7"
              />
            )}
            <rect
              x={px}
              y={py}
              width={pw}
              height={ph}
              rx="1.5"
              fill={pieceFill}
              stroke={pieceStroke}
              strokeWidth={isLaser ? "1.35" : "1.15"}
            />
            {pw >= 18 && ph >= 12 && (
              <text
                x={px + pw / 2}
                y={py + ph / 2 - (pw > 44 && ph > 24 ? 1.5 : -2.8)}
                textAnchor="middle"
                fontSize={pw > 50 ? "9" : "7.5"}
                fontWeight="800"
                fill={pal.ink}
              >
                #{idx + 1}
              </text>
            )}
            {pw > 44 && ph > 24 && (
              <text
                x={px + pw / 2}
                y={py + ph / 2 + 8.5}
                textAnchor="middle"
                fontSize="7"
                fontWeight="600"
                fill={pal.subtle}
              >
                {formatNumberBR(b.wCm, 0, 1)}×{formatNumberBR(b.hCm, 0, 1)}
              </text>
            )}
          </g>
        );
      })}

      {/* Rodapé técnico */}
      <text x="320" y="206" textAnchor="middle" fontSize="8.8" fontWeight="800" fill={pal.ink}>
        {preview.chapasNecessarias} {t("chapa(s)")} • {preview.pecasNaChapa1} {t("pçs na chapa #1")} •{" "}
        {t("Aprov.:")} {formatNumberBR(preview.aproveitamentoPct, 1, 1)}% • {t("Peça:")}{" "}
        {formatNumberBR(data.comercialWCm, 0, 1)}×{formatNumberBR(data.comercialHCm, 0, 1)} cm
      </text>
      <text x="320" y="221" textAnchor="middle" fontSize="8.1" fontWeight="700" fill={isLaser ? pal.dangerText : pal.muted}>
        {footerSetup}
      </text>
    </svg>
  );
}

export function SheetDiagram3Fases({
  data,
  onExpand,
  printMode = false,
  planoIndex,
  totalPlanos,
}: {
  data: SheetDiagram3FasesData;
  onExpand?: () => void;
  printMode?: boolean;
  planoIndex?: number;
  totalPlanos?: number;
}) {
  const t = useT();
  const multiPlano = (totalPlanos ?? 1) > 1;
  const pal = printMode ? PRINT_PALETTE : THEME_PALETTE;
  const cardCls = printMode
    ? "relative flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-2"
    : "relative flex flex-col justify-between rounded-lg border border-border bg-surface-elevated p-2";
  const titleCls = printMode
    ? "text-[10.5px] font-extrabold uppercase tracking-wide text-slate-700"
    : "text-[10.5px] font-extrabold uppercase tracking-wide text-foreground";
  const badgeCls = printMode
    ? "rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-800"
    : "rounded-md bg-info-bg px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-info-fg";

  // MODO 2: BOBINA / PLOTTER (Roland VersaWorks style)
  if (data.substratoTipo === "bobina") {
    const roleteCm =
      data.bobinaNestingConfig?.margemRoletesCm ??
      Math.round(((data.machineMargemLateralMm ?? 10) / 10) * 10) / 10;
    const bocaUtilCm = Math.max(10, (data.folhaMaeWCm || 150) - roleteCm * 2);

    return (
      <div className={cardCls} data-testid="nesting-diagram-bobina">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 px-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={titleCls}>{t("Plotter / Bobina")}</span>
            <span className={badgeCls}>
              {t("Boca")} {formatNumberBR(data.folhaMaeWCm, 0, 1)} cm • {t("Útil")}{" "}
              {formatNumberBR(bocaUtilCm, 0, 1)} cm
            </span>
            {multiPlano && (
              <span className={badgeCls}>
                {t("Plano")} {(planoIndex ?? 0) + 1}/{totalPlanos}
              </span>
            )}
          </div>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t("Expandir esquema de corte interativo")}
              className="rounded-md border border-border bg-surface p-1 text-muted-foreground shadow-2xs transition hover:bg-surface-elevated hover:text-foreground"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <BobinaPlotterVersaWorksSvg data={data} pal={pal} />
      </div>
    );
  }

  // MODO 3: CHAPA RÍGIDA (Adaptável: Serra / Router CNC / Corte a Laser)
  if (data.substratoTipo === "chapa") {
    const corteCfg = data.corteChapaConfig ?? defaultCorteChapaConfig("padrao_serra");
    const sp = resolveCorteChapaSpacingMm(corteCfg);
    const pvcWarn = corteCfg.modoCorte === "laser" && isPvcMaterialName(data.substratoNome);

    return (
      <div className={cardCls} data-testid="nesting-diagram-chapa">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 px-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={titleCls}>
              {t("Chapa Rígida")} — {formatCorteChapaModoLabel(corteCfg.modoCorte)}
            </span>
            <span className={badgeCls}>
              {corteCfg.modoCorte === "router_cnc"
                ? `Ø${formatNumberBR(corteCfg.diametroFresaMm, 0, 1)} + ${formatNumberBR(corteCfg.folgaSegurancaMm, 0, 1)} = ${formatNumberBR(sp.totalMm, 0, 1)} mm`
                : corteCfg.modoCorte === "laser"
                  ? `Pot. ${formatNumberBR(corteCfg.potenciaPct, 0, 1)}% • ${formatNumberBR(corteCfg.velocidadeMmS, 0, 1)} mm/s • ${corteCfg.passesLaser}x`
                  : `${t("Corte")} ${formatNumberBR(sp.totalMm, 0, 1)} mm • ${t("Borda")} ${formatNumberBR(sp.bordaMm, 0, 1)} mm`}
            </span>
            {pvcWarn && (
              <span
                className="rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase"
                style={{
                  backgroundColor: pal.dangerFill,
                  color: pal.dangerText,
                }}
              >
                {t("Alerta PVC no Laser")}
              </span>
            )}
          </div>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t("Expandir esquema de corte interativo")}
              className="rounded-md border border-border bg-surface p-1 text-muted-foreground shadow-2xs transition hover:bg-surface-elevated hover:text-foreground"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <ChapaRigidaAdaptativaSvg data={data} pal={pal} />
      </div>
    );
  }

  // MODO 1: PAPEL (FOLHA PLANA) — SOMENTE 2 QUADROS: 1. Folha Mãe / Corte → 2. Folha na Máquina
  return (
    <div
      data-testid="nesting-diagram-folha"
      className={
        printMode
          ? "grid grid-cols-1 gap-2 sm:grid-cols-2 print:grid-cols-2"
          : "grid grid-cols-1 gap-2.5 md:grid-cols-2"
      }
    >
      <div className={cardCls}>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1 px-0.5">
          <span className={titleCls}>
            1. {t("Folha Mãe / Corte")}
          </span>
          {multiPlano && (
            <span className={badgeCls}>
              {t("Plano")} {(planoIndex ?? 0) + 1}/{totalPlanos}: {formatNumberBR(data.corteWCm, 0, 1)}×{formatNumberBR(data.corteHCm, 0, 1)}cm
            </span>
          )}
        </div>
        <Fase1FolhaMaeSvg data={data} pal={pal} />
      </div>

      <div className={cardCls}>
        <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
          <span className={titleCls}>
            2. {t("Folha na Máquina")}
          </span>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t("Expandir esquema de corte interativo")}
              className="rounded-md border border-border bg-surface p-1 text-muted-foreground shadow-2xs transition hover:bg-surface-elevated hover:text-foreground"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <Fase2FolhaMaquinaSvg data={data} pal={pal} />
      </div>
    </div>
  );
}
