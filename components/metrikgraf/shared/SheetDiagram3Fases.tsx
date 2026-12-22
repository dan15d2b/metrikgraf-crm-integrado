"use client";

import React from "react";
import { Maximize2 } from "lucide-react";
import { useT } from "@/hooks/i18n/useT";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type { CalculatedPlanoResult } from "@/lib/metrikgraf/orcamentos/calculator";
import type { OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";
import type { OsPlanoSnapshot } from "@/lib/metrikgraf/validators/ordensServico";

export interface SheetDiagram3FasesData {
  keyId: string;
  substratoTipo: "folha" | "chapa" | "bobina";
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

  return {
    keyId: plano.id,
    substratoTipo: calc?.substratoTipo ?? "folha",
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
    rotated: false,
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
    maquinaNome: calc?.machine?.nome ?? undefined,
  };
}

export function buildSheetDiagramDataFromOsPlano(
  plano: OsPlanoSnapshot,
): SheetDiagram3FasesData {
  // Em alguns snapshots antigos, `feedWCm` vinha como a largura da folha mãe inteira
  // mesmo quando `cutWCm` já tinha o corte da máquina (ou vice-versa). Preferimos a
  // dimensão coerente com `cutParts` para os 3 quadros exibirem exatamente a mesma geometria.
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

  return {
    keyId: plano.planoId,
    substratoTipo: plano.substratoTipo,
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
    metrosLinearesBobina: plano.metrosLinearesBobina,
    metrosQuadradosTotais: plano.metrosQuadradosTotais,
    maquinaNome: plano.maquinaNome,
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
};

function Fase1FolhaMaeSvg({ data, pal }: { data: SheetDiagram3FasesData; pal: DiagramPalette }) {
  const t = useT();
  const maxBoxW = 246;
  const maxBoxH = 124;
  const hatchId = `f1_hatch_${data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  if (data.substratoTipo === "bobina") {
    const mediaW = Math.max(20, data.folhaMaeWCm);
    const drawLengthCm = Math.max(40, Math.min(mediaW * 2, data.prodHCm * 2 + 24));
    const scale = Math.min(maxBoxW / drawLengthCm, maxBoxH / mediaW);
    const sw = r1(drawLengthCm * scale);
    const sh = r1(mediaW * scale);
    const sx = r1(34 + (maxBoxW - sw) / 2);
    const sy = r1(24 + (maxBoxH - sh) / 2);

    return (
      <svg viewBox="0 0 300 176" className="block h-auto w-full">
        <line x1={sx} y1="15" x2={sx + sw} y2="15" stroke={pal.subtle} strokeWidth="1" />
        <text x={sx + sw / 2} y="11" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={pal.ink}>
          {t("Comprimento:")} {formatNumberBR(data.metrosLinearesBobina ?? 0, 2, 2)} m
        </text>
        <text
          x="14"
          y={sy + sh / 2}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fill={pal.ink}
          transform={`rotate(-90 14 ${sy + sh / 2})`}
        >
          {t("Boca")} {formatNumberBR(mediaW, 0, 1)}cm
        </text>
        <rect x={sx} y={sy} width={sw} height={sh} rx="2" fill={pal.sheetFill} stroke={pal.ink} strokeWidth="1.5" />
        {Array.from({ length: Math.max(0, data.cols - 1) }).map((_, idx) => {
          const ly = r1(sy + ((idx + 1) * sh) / data.cols);
          return (
            <line
              key={idx}
              x1={sx}
              y1={ly}
              x2={sx + sw}
              y2={ly}
              stroke={pal.subtle}
              strokeWidth="1"
              strokeDasharray="4,2.5"
            />
          );
        })}
        <text x={sx + sw / 2} y={sy + sh / 2 + 3} textAnchor="middle" fontSize="10" fontWeight="800" fill={pal.ink}>
          {data.cols} {t("faixa(s)")} • {formatNumberBR(data.metrosQuadradosTotais ?? 0, 2, 2)} m²
        </text>
        <text x="150" y="168" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={pal.muted}>
          {t("Bobina Estoque:")} {formatNumberBR(mediaW, 0, 1)}cm • {formatNumberBR(data.metrosLinearesBobina ?? 0, 2, 2)} m
        </text>
      </svg>
    );
  }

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
        {data.substratoTipo === "chapa" ? t("Chapa:") : t("Guilhotina:")}{" "}
        {data.folhasInteirasEstoque} {t("fl(s)")} → {data.formatoCorteN}×{" "}
        {formatNumberBR(grid.partW, 0, 1)}×{formatNumberBR(grid.partH, 0, 1)} cm
      </text>
    </svg>
  );
}

function Fase2FolhaMaquinaSvg({ data, pal }: { data: SheetDiagram3FasesData; pal: DiagramPalette }) {
  const t = useT();
  const maxBoxW = 246;
  const maxBoxH = 124;
  const hatchId = `f2_pinca_${data.keyId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  if (data.substratoTipo === "bobina") {
    const mediaW = Math.max(20, data.folhaMaeWCm);
    const pieceDrawW = data.rotated ? data.prodHCm : data.prodWCm;
    const pieceDrawH = data.rotated ? data.prodWCm : data.prodHCm;
    const cols = Math.max(1, data.cols);
    const drawLen = Math.max(30, pieceDrawH * 2 + 12);
    const scale = Math.min(maxBoxW / drawLen, maxBoxH / mediaW);
    const sw = r1(drawLen * scale);
    const sh = r1(mediaW * scale);
    const sx = r1(34 + (maxBoxW - sw) / 2);
    const sy = r1(24 + (maxBoxH - sh) / 2);
    const pw = Math.max(14, r1(pieceDrawH * scale));
    const ph = Math.max(12, Math.min(r1(pieceDrawW * scale), (sh - 6) / cols));

    const cells: React.ReactNode[] = [];
    let num = 1;
    for (let c = 0; c < Math.min(2, Math.floor(sw / Math.max(12, pw + 2))); c++) {
      for (let r = 0; r < Math.min(8, cols); r++) {
        const px = r1(sx + 4 + c * (pw + 3));
        const py = r1(sy + 3 + r * (ph + 2));
        if (px + pw > sx + sw - 2 || py + ph > sy + sh - 2) continue;
        cells.push(
          <rect
            key={num}
            x={px}
            y={py}
            width={pw}
            height={ph}
            rx="1.5"
            fill={pal.pieceFill}
            stroke={pal.ink}
            strokeWidth="1.1"
          />,
        );
        num++;
      }
    }

    return (
      <svg viewBox="0 0 300 176" className="block h-auto w-full">
        <text x="150" y="12" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={pal.ink}>
          {t("Impressão na Bobina")} ({cols} {t("por largura")})
        </text>
        <rect x={sx} y={sy} width={sw} height={sh} rx="2" fill={pal.sheetFill} stroke={pal.ink} strokeWidth="1.5" />
        {cells}
        <text x="150" y="168" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={pal.muted}>
          {cols} {t("faixa(s)")} ({data.rotated ? t("Rot. 90°") : "0°"}) • {t("Sangria")} {data.sangriaMm}mm
        </text>
      </svg>
    );
  }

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
  const sy = r1(24 + (maxBoxH - sh) / 2);

  const gripperCm = data.substratoTipo === "folha" ? Math.max(0.6, data.gripperMm / 10) : 0;
  const pincaPx =
    data.substratoTipo === "folha" ? Math.min(22, Math.max(11, r1(gripperCm * scale))) : 0;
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

      <line x1={sx} y1="15" x2={sx + sw} y2="15" stroke={pal.subtle} strokeWidth="1" />
      <text x={sx + sw / 2} y="11" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={pal.ink}>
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

      <text x="150" y="168" textAnchor="middle" fontSize="8.8" fontWeight="700" fill={pal.muted}>
        {data.pecasPorFolha} {t("pçs/lado")} ({cols}×{rows} •{" "}
        {data.rotated ? t("Rot. 90°") : "0°"}) • {data.folhasBrutasMaquina} {t("fls máq.")}
      </text>
    </svg>
  );
}

function Fase3PecaFinalSvg({ data, pal }: { data: SheetDiagram3FasesData; pal: DiagramPalette }) {
  const t = useT();
  const maxBoxW = 196;
  const maxBoxH = 104;
  const wCm = Math.max(0.5, data.prodWCm);
  const hCm = Math.max(0.5, data.prodHCm);
  const scale = Math.min(maxBoxW / wCm, maxBoxH / hCm);
  const ow = Math.max(54, r1(wCm * scale));
  const oh = Math.max(40, r1(hCm * scale));
  const ox = r1(48 + (maxBoxW - ow) / 2);
  const oy = r1(30 + (maxBoxH - oh) / 2);

  const hasBleed = data.sangriaMm > 0;
  const padPx = hasBleed ? 7 : 0;
  const iw = Math.max(36, ow - padPx * 2);
  const ih = Math.max(26, oh - padPx * 2);
  const ix = ox + padPx;
  const iy = oy + padPx;

  const coresLabel =
    data.cores === "sem_impressao"
      ? t("Sem Imp.")
      : data.cores.replace("x", "×");

  return (
    <svg viewBox="0 0 300 176" className="block h-auto w-full">
      {/* Cota largura final */}
      <line x1={ix} y1="16" x2={ix + iw} y2="16" stroke={pal.accentStroke} strokeWidth="1.2" />
      <text x={ix + iw / 2} y="12" textAnchor="middle" fontSize="9.8" fontWeight="800" fill={pal.accentText}>
        {t("Final:")} {formatNumberBR(data.comercialWCm, 1, 1)}×{formatNumberBR(data.comercialHCm, 1, 1)} cm
      </text>

      {/* Cota altura final */}
      <line x1={Math.max(22, ox - 10)} y1={iy} x2={Math.max(22, ox - 10)} y2={iy + ih} stroke={pal.accentStroke} strokeWidth="1.2" />
      <text
        x={Math.max(13, ox - 19)}
        y={iy + ih / 2}
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        fill={pal.accentText}
        transform={`rotate(-90 ${Math.max(13, ox - 19)} ${iy + ih / 2})`}
      >
        {formatNumberBR(data.comercialHCm, 1, 1)} cm
      </text>

      {/* Área bruta c/ sangria */}
      {hasBleed && (
        <rect
          x={ox}
          y={oy}
          width={ow}
          height={oh}
          rx="2.5"
          fill={pal.warnFill}
          stroke={pal.warnStroke}
          strokeWidth="1.15"
          strokeDasharray="4,2.5"
        />
      )}

      {/* Área útil / formato comercial */}
      <rect
        x={ix}
        y={iy}
        width={iw}
        height={ih}
        rx="2"
        fill={pal.sheetFill}
        stroke={pal.ink}
        strokeWidth="1.6"
      />

      <text
        x={ix + iw / 2}
        y={iy + ih / 2 - 4}
        textAnchor="middle"
        fontSize="11"
        fontWeight="800"
        fill={pal.ink}
      >
        {formatNumberBR(data.comercialWCm, 1, 1)}×{formatNumberBR(data.comercialHCm, 1, 1)} cm
      </text>
      <text
        x={ix + iw / 2}
        y={iy + ih / 2 + 10}
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="700"
        fill={pal.subtle}
      >
        {coresLabel}
        {data.tiroRetiro ? " • TR" : ""}
        {data.paginasOuVias > 1 ? ` • ${data.paginasOuVias} p/v` : ""}
      </text>

      <text x="150" y="154" textAnchor="middle" fontSize="8.2" fontWeight="700" fill={pal.warnText}>
        {hasBleed
          ? `${t("Bruto c/ sangria:")} ${formatNumberBR(data.prodWCm, 1, 1)}×${formatNumberBR(data.prodHCm, 1, 1)} cm (${data.sangriaMm}mm)`
          : t("Corte seco (sem sangria)")}
      </text>
      <text x="150" y="168" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={pal.muted}>
        {typeof data.aparaPct === "number"
          ? `${t("Apara:")} ${formatNumberBR(data.aparaPct, 1, 1)}% • ${data.formatoCorteLabel}`
          : data.formatoCorteLabel}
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
  return (
    <div
      className={
        printMode
          ? "grid grid-cols-1 gap-2 sm:grid-cols-3 print:grid-cols-3"
          : "grid grid-cols-1 gap-2.5 md:grid-cols-3"
      }
    >
      <div className={cardCls}>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1 px-0.5">
          <span className={titleCls}>
            1. {t("Folha Mãe / Corte")}
          </span>
          {multiPlano && (
            <span className="rounded-md bg-info-bg px-1.5 py-0.5 text-[9.5px] font-bold text-info-fg">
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
        </div>
        <Fase2FolhaMaquinaSvg data={data} pal={pal} />
      </div>

      <div className={cardCls}>
        <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
          <span className={titleCls}>
            3. {t("Formato Final / Peça")}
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
        <Fase3PecaFinalSvg data={data} pal={pal} />
      </div>
    </div>
  );
}
