"use client";

import React, { useDeferredValue, useMemo, useState } from "react";
import { AlertTriangle, Maximize2, RotateCw, Wrench, X } from "lucide-react";
import { PillNav, type PillNavItem } from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import { round } from "@/lib/metrikgraf/engine";
import {
  calcularTelemetriaPainelVisual,
  computarEstruturaMetalon,
  type EstruturaMetalonUiConfig,
  type PainelVisualTelemetry,
} from "@/lib/metrikgraf/orcamentos/telemetria";
import type {
  ChapaAcmUiConfig,
  PainelVisualInput,
} from "@/lib/metrikgraf/orcamentos/calculator";
import { PainelEstruturaMetalon } from "./PainelEstruturaMetalon";

export {
  calcularTelemetriaPainelVisual,
  type ChapaAcmUiConfig,
  type PainelVisualInput,
  type PainelVisualTelemetry,
};

export type VisualPanelMode = "estoque" | "maquina" | "raiox" | "metalon";

export interface VisualPanelLayers {
  cotas: boolean;
  sangria: boolean;
  pinca: boolean;
  refugo: boolean;
}

interface PainelVisualInterativoProps {
  input: PainelVisualInput;
  cutMode: "auto" | "manual";
  manualCutParts: number;
  manualCutWCm: number;
  manualCutHCm: number;
  rotatedManual: boolean;
  onCutModeChange: (mode: "auto" | "manual") => void;
  onManualCutChange: (next: { parts?: number; wCm?: number; hCm?: number }) => void;
  onToggleRotate90: () => void;
  chapaConfig?: ChapaAcmUiConfig;
  onChapaConfigChange?: (patch: Partial<ChapaAcmUiConfig>) => void;
  metalonConfig?: EstruturaMetalonUiConfig;
  onMetalonConfigChange?: (patch: Partial<EstruturaMetalonUiConfig>) => void;
  hoverMachineName?: string | null;
  compact?: boolean;
  podeVerCustos?: boolean;
}

function fmtNum(v: number, d = 1): string {
  return Number(v || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function PainelVisualInterativo({
  input,
  cutMode,
  manualCutParts,
  manualCutWCm,
  manualCutHCm,
  rotatedManual,
  onCutModeChange,
  onManualCutChange,
  onToggleRotate90,
  chapaConfig,
  onChapaConfigChange,
  metalonConfig,
  onMetalonConfigChange,
  hoverMachineName,
  compact = false,
  podeVerCustos = true,
}: PainelVisualInterativoProps) {
  const t = useT();
  const [visualMode, setVisualMode] = useState<VisualPanelMode>("maquina");
  const [activeChapaIdx, setActiveChapaIdx] = useState<number>(1);
  const [layers, setLayers] = useState<VisualPanelLayers>({
    cotas: true,
    sangria: true,
    pinca: true,
    refugo: true,
  });
  const [fullscreen, setFullscreen] = useState(false);

  const hasMetalon = Boolean(metalonConfig?.enabled);
  const activeMode: VisualPanelMode = !hasMetalon && visualMode === "metalon" ? "maquina" : visualMode;
  const isMultiPlano = Boolean(input.multiPlanoChapa && input.multiPlanoChapa.length > 1);

  const deferredInput = useDeferredValue(input);
  const deferredCutMode = useDeferredValue(cutMode);
  const deferredManualCutParts = useDeferredValue(manualCutParts);
  const deferredManualCutWCm = useDeferredValue(manualCutWCm);
  const deferredManualCutHCm = useDeferredValue(manualCutHCm);
  const deferredRotatedManual = useDeferredValue(rotatedManual);
  const deferredChapaConfig = useDeferredValue(chapaConfig);
  const deferredMetalonConfig = useDeferredValue(metalonConfig);

  const tel = useMemo(
    () =>
      calcularTelemetriaPainelVisual(
        deferredInput,
        deferredCutMode,
        deferredManualCutParts,
        deferredManualCutWCm,
        deferredManualCutHCm,
        deferredRotatedManual,
        deferredChapaConfig,
      ),
    [
      deferredInput,
      deferredCutMode,
      deferredManualCutParts,
      deferredManualCutWCm,
      deferredManualCutHCm,
      deferredRotatedManual,
      deferredChapaConfig,
    ],
  );

  const defaultRecuoAcmCm = 0;

  const metalonRes = useMemo(
    () =>
      computarEstruturaMetalon(
        deferredInput.comercialWidthCm,
        deferredInput.comercialHeightCm,
        deferredInput.tiragem,
        deferredMetalonConfig ?? {
          enabled: false,
          perfilLarguraMm: 20,
          perfilAlturaMm: 20,
          profundidadeCm: 0,
          espacamentoVerticalMaxCm: 100,
          montantesOverride: null,
          custoPorBarra: 54,
          pesoPorMetroKg: 1.03,
        },
        defaultRecuoAcmCm,
      ),
    [
      deferredInput.comercialWidthCm,
      deferredInput.comercialHeightCm,
      deferredInput.tiragem,
      deferredMetalonConfig,
      defaultRecuoAcmCm,
    ],
  );

  const minDobraAlertaMm = useMemo(() => {
    if (
      !hasMetalon ||
      !metalonConfig ||
      input.substratoTipo !== "chapa" ||
      !chapaConfig ||
      chapaConfig.tipoServico === "chapa_plana" ||
      isMultiPlano
    ) {
      return null;
    }
    const vals = chapaConfig.dobraUniforme
      ? [chapaConfig.dobraSuperiorCm]
      : [
          chapaConfig.dobraSuperiorCm,
          chapaConfig.dobraInferiorCm,
          chapaConfig.dobraEsquerdaCm,
          chapaConfig.dobraDireitaCm,
        ].filter((v) => v > 0);
    if (vals.length === 0) return null;
    const minDobraCm = Math.min(...vals);
    const minDobraMm = round(minDobraCm * 10, 1);
    if (minDobraMm < metalonConfig.perfilAlturaMm) {
      return { minDobraCm, minDobraMm, perfilMm: metalonConfig.perfilAlturaMm };
    }
    return null;
  }, [hasMetalon, metalonConfig, input.substratoTipo, chapaConfig, isMultiPlano]);

  const toggleLayer = (key: keyof VisualPanelLayers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedChapaNumber = Math.min(
    Math.max(1, activeChapaIdx),
    Math.max(1, tel.chapaRes?.chapasInteirasNecessarias ?? 1),
  );

  const renderSvg = (large = false) => {
    const pieceFill = "var(--crm-accent-soft)";
    const pieceStroke = "var(--crm-accent)";
    const pieceText = "var(--crm-accent)";
    const pincaFill = "var(--crm-amber-soft)";
    const pincaStroke = "var(--crm-amber)";
    const bleedStroke = "#D946EF";
    const retalhoFill = "rgba(59, 130, 246, 0.10)";
    const rulerText = "#64748B";
    const sheetStroke = "#334155";
    const hatchId = large ? "scrapHatchLarge" : "scrapHatchPanel";

    if (activeMode === "raiox") {
      const ehBandeja =
        input.substratoTipo === "chapa" &&
        chapaConfig &&
        chapaConfig.tipoServico !== "chapa_plana" &&
        !isMultiPlano;

      if (ehBandeja && tel.chapaRes?.bandejas[0]) {
        const b = tel.chapaRes.bandejas[0];
        const bx = 92;
        const by = 50;
        const bw = 296;
        const bh = 152;
        const maxD = Math.max(b.dobraSupCm, b.dobraInfCm, b.dobraEsqCm, b.dobraDirCm, 1);
        const padSup = b.dobraSupCm > 0 ? Math.max(14, (b.dobraSupCm / maxD) * 26) : 0;
        const padInf = b.dobraInfCm > 0 ? Math.max(14, (b.dobraInfCm / maxD) * 26) : 0;
        const padEsq = b.dobraEsqCm > 0 ? Math.max(16, (b.dobraEsqCm / maxD) * 30) : 0;
        const padDir = b.dobraDirCm > 0 ? Math.max(16, (b.dobraDirCm / maxD) * 30) : 0;

        return (
          <svg viewBox="0 0 480 250" className="block h-auto w-full">
            <text x="240" y="18" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={pieceStroke}>
              {t("RAIO-X BANDEJA ACM ABERTA — FACE ÚTIL vs. DOBRAS V-GROOVE")}
            </text>
            {layers.cotas && (
              <text x="240" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill={bleedStroke}>
                {t("CORTE ROUTER CNC")}: {b.larguraPlanificadaCm} × {b.alturaPlanificadaCm} cm
                {b.retornoCm > 0 ? ` (${t("Retorno")} ${b.retornoCm} cm)` : ""}
              </text>
            )}

            <rect x={bx} y={by} width={bw} height={bh} rx="2" fill={pincaFill} stroke={pieceStroke} strokeWidth="1.6" />

            {padEsq > 0 && padSup > 0 && (
              <rect x={bx} y={by} width={padEsq} height={padSup} fill="#FFFFFF" stroke={rulerText} strokeWidth="0.8" strokeDasharray="2,2" />
            )}
            {padDir > 0 && padSup > 0 && (
              <rect x={bx + bw - padDir} y={by} width={padDir} height={padSup} fill="#FFFFFF" stroke={rulerText} strokeWidth="0.8" strokeDasharray="2,2" />
            )}
            {padEsq > 0 && padInf > 0 && (
              <rect x={bx} y={by + bh - padInf} width={padEsq} height={padInf} fill="#FFFFFF" stroke={rulerText} strokeWidth="0.8" strokeDasharray="2,2" />
            )}
            {padDir > 0 && padInf > 0 && (
              <rect x={bx + bw - padDir} y={by + bh - padInf} width={padDir} height={padInf} fill="#FFFFFF" stroke={rulerText} strokeWidth="0.8" strokeDasharray="2,2" />
            )}

            <rect
              x={bx + padEsq}
              y={by + padSup}
              width={bw - padEsq - padDir}
              height={bh - padSup - padInf}
              fill={pieceFill}
              stroke={bleedStroke}
              strokeWidth="1.6"
              strokeDasharray="5,3"
            />
            <text
              x={bx + padEsq + (bw - padEsq - padDir) / 2}
              y={by + padSup + (bh - padSup - padInf) / 2 - 4}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="800"
              fill={pieceText}
            >
              {t("FACE ÚTIL")}: {b.larguraFaceCm} × {b.alturaFaceCm} cm
            </text>
            <text
              x={bx + padEsq + (bw - padEsq - padDir) / 2}
              y={by + padSup + (bh - padSup - padInf) / 2 + 12}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="600"
              fill={rulerText}
            >
              {t("Cantos brancos = recorte de alívio p/ dobra 90°")}
            </text>

            {padSup > 0 && (
              <text x="240" y={by + padSup / 2 + 3} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="var(--crm-amber-fg)">
                Sup: {b.dobraSupCm} cm
              </text>
            )}
            {padInf > 0 && (
              <text x="240" y={by + bh - padInf / 2 + 3} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="var(--crm-amber-fg)">
                Inf: {b.dobraInfCm} cm
              </text>
            )}
            {padEsq > 0 && (
              <text
                x={bx + padEsq / 2}
                y={by + bh / 2}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill="var(--crm-amber-fg)"
                transform={`rotate(-90 ${bx + padEsq / 2} ${by + bh / 2})`}
              >
                Esq: {b.dobraEsqCm} cm
              </text>
            )}
            {padDir > 0 && (
              <text
                x={bx + bw - padDir / 2}
                y={by + bh / 2}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill="var(--crm-amber-fg)"
                transform={`rotate(-90 ${bx + bw - padDir / 2} ${by + bh / 2})`}
              >
                Dir: {b.dobraDirCm} cm
              </text>
            )}

            <text x="240" y="226" textAnchor="middle" fontSize="9" fontWeight="600" fill={rulerText}>
              {t("Fresagem V-Groove")} • {chapaConfig.diametroFresaMm}mm / {chapaConfig.distanciaEntrePecasMm}mm / {chapaConfig.margemBordaChapaMm}mm
            </text>
          </svg>
        );
      }

      return (
        <svg viewBox="0 0 480 250" className="block h-auto w-full">
          <text x="240" y="22" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={pieceStroke}>
            {t("RAIO-X DA PEÇA — MEDIDA COMERCIAL vs. PRODUÇÃO COM SANGRIA")}
          </text>
          {layers.cotas && (
            <text x="240" y="38" textAnchor="middle" fontSize="10" fontWeight="700" fill={bleedStroke}>
              {t("PRODUÇÃO O.S.")}: {tel.grossWCm} × {tel.grossHCm} cm ({t("Sangria")} {input.bleedMm} mm)
            </text>
          )}
          <rect
            x="95"
            y="48"
            width="290"
            height="154"
            rx="4"
            fill={pincaFill}
            stroke={layers.sangria ? bleedStroke : "transparent"}
            strokeWidth="2"
            strokeDasharray="6,4"
          />
          <rect x="122" y="70" width="236" height="110" rx="2" fill={pieceFill} stroke={pieceStroke} strokeWidth="2" />
          <text x="240" y="120" textAnchor="middle" fontSize="13" fontWeight="800" fill={pieceText}>
            {t("COMERCIAL")}: {input.comercialWidthCm} × {input.comercialHeightCm} cm
          </text>
          <text x="240" y="138" textAnchor="middle" fontSize="10.5" fontWeight="600" fill={rulerText}>
            {t("Exibido na Proposta Comercial (PDF)")}
          </text>
        </svg>
      );
    }

    if (input.substratoTipo === "bobina" && tel.bobinaRes) {
      const bob = tel.bobinaRes;
      const sx = 46;
      const sy = 36;
      const sw = 404;
      const sh = 172;
      const bocaCm = bob.bocaBobinaCm;
      const marginPx = round1((1 / bocaCm) * sw);

      return (
        <svg viewBox="0 0 480 250" className="block h-auto w-full">
          <defs>
            <pattern id={hatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#CBD5E1" strokeWidth="2" />
            </pattern>
          </defs>
          {layers.cotas && (
            <g>
              <line x1={sx} y1="22" x2={sx + sw} y2="22" stroke={rulerText} strokeWidth="1" />
              <text x={sx + sw / 2} y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText}>
                {t("Boca da Bobina")}: {bocaCm} cm ({t("Útil")} {bob.bocaUtilCm} cm) •{" "}
                {bob.precisaEmenda ? `${bob.numeroFaixas} ${t("Faixas")}` : `${bob.colunasPorBoca} ${t("Coluna(s)")}`}
              </text>
              <text x="18" y={sy + sh / 2} textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText} transform={`rotate(-90 18 ${sy + sh / 2})`}>
                {bob.metrosLinearesBrutos} m
              </text>
            </g>
          )}
          <rect x={sx} y={sy} width={sw} height={sh} rx="3" fill="#FFFFFF" stroke={sheetStroke} strokeWidth="1.8" />
          {layers.pinca && (
            <>
              <rect x={sx + 1} y={sy + 1} width={Math.max(4, marginPx)} height={sh - 2} fill={pincaFill} />
              <rect x={sx + sw - Math.max(4, marginPx) - 1} y={sy + 1} width={Math.max(4, marginPx)} height={sh - 2} fill={pincaFill} />
            </>
          )}
          {(() => {
            const innerX = sx + Math.max(4, marginPx) + 2;
            const innerW = sw - (Math.max(4, marginPx) + 2) * 2;
            const totalW = bob.faixas.reduce((s, f) => s + f.larguraNaBocaCm, 0);
            const pxPerCm = innerW / Math.max(bob.bocaUtilCm, totalW);
            let curX = innerX;

            if (bob.precisaEmenda) {
              return bob.faixas.map((f, i) => {
                const fw = Math.max(24, round1(f.larguraNaBocaCm * pxPerCm) - 2);
                const x = curX;
                curX += fw + 3;
                return (
                  <g key={i}>
                    <rect x={x} y={sy + 8} width={fw} height={sh - 16} rx="2" fill={pieceFill} stroke={pieceStroke} strokeWidth="1.6" />
                    {layers.sangria && i < bob.faixas.length - 1 && (
                      <line x1={x + fw - 4} y1={sy + 8} x2={x + fw - 4} y2={sy + sh - 8} stroke={bleedStroke} strokeWidth="1.4" strokeDasharray="4,2" />
                    )}
                    <text x={x + fw / 2} y={sy + sh / 2 - 4} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={pieceText}>
                      {t("Faixa")} #{f.indice}
                    </text>
                    <text x={x + fw / 2} y={sy + sh / 2 + 10} textAnchor="middle" fontSize="8.5" fontWeight="600" fill={rulerText}>
                      {f.larguraNaBocaCm}cm × {f.comprimentoMetro}m
                    </text>
                  </g>
                );
              });
            }

            return (() => {
              const qtyTotal = Math.max(1, input.tiragem * Math.max(1, input.paginasOuVias));
              const colsReais = Math.max(1, Math.min(qtyTotal, bob.colunasPorBoca));
              const rowsReais = Math.max(1, Math.ceil(qtyTotal / Math.max(1, bob.colunasPorBoca)));
              const maxColsVis = Math.min(colsReais, 12);
              const maxRowsVis = Math.min(rowsReais, 6);

              const pecaLargCm = bob.rotacionada90 ? tel.grossHCm : tel.grossWCm;
              const pecaAltCm = bob.rotacionada90 ? tel.grossWCm : tel.grossHCm;
              const larguraOcupadaCm = Math.min(bob.bocaUtilCm, colsReais * pecaLargCm);
              const larguraOcupadaPx = Math.max(24, round1((larguraOcupadaCm / Math.max(1, bob.bocaUtilCm)) * innerW));

              const gapX = maxColsVis > 8 ? 1.5 : 3;
              const gapY = maxRowsVis > 4 ? 1.5 : 3;
              const cellW = Math.max(6, round1((larguraOcupadaPx - gapX * (maxColsVis - 1)) / maxColsVis));
              const innerH = sh - 18;
              const propH = round1((pecaAltCm / Math.max(1, pecaLargCm)) * cellW);
              const maxCellH = Math.max(8, round1((innerH - gapY * (maxRowsVis - 1)) / maxRowsVis));
              const cellH = Math.max(10, Math.min(maxCellH, Math.max(14, propH)));

              const cells: React.ReactNode[] = [];
              let seq = 1;
              for (let r = 0; r < maxRowsVis; r++) {
                for (let c = 0; c < maxColsVis; c++) {
                  if (seq > qtyTotal) break;
                  const x = round1(innerX + c * (cellW + gapX));
                  const y = round1(sy + 9 + r * (cellH + gapY));
                  cells.push(
                    <g key={`${r}-${c}`}>
                      <rect
                        x={x}
                        y={y}
                        width={cellW}
                        height={cellH}
                        rx="2"
                        fill={pieceFill}
                        stroke={pieceStroke}
                        strokeWidth={maxColsVis > 8 ? "1" : "1.5"}
                      />
                      {layers.sangria && cellW > 18 && cellH > 18 && (
                        <rect
                          x={x + 3}
                          y={y + 3}
                          width={cellW - 6}
                          height={cellH - 6}
                          fill="none"
                          stroke={bleedStroke}
                          strokeWidth="0.9"
                          strokeDasharray="3,2"
                        />
                      )}
                      {cellW >= 24 && cellH >= 16 && (
                        <text
                          x={x + cellW / 2}
                          y={y + cellH / 2 + (cellW >= 48 && cellH >= 30 ? -3 : 3)}
                          textAnchor="middle"
                          fontSize={cellW >= 44 ? "9.5" : "7.5"}
                          fontWeight="800"
                          fill={pieceText}
                        >
                          #{seq}
                        </text>
                      )}
                      {cellW >= 48 && cellH >= 30 && (
                        <text
                          x={x + cellW / 2}
                          y={y + cellH / 2 + 9}
                          textAnchor="middle"
                          fontSize="7.5"
                          fontWeight="600"
                          fill={rulerText}
                        >
                          {pecaLargCm}×{pecaAltCm}cm
                        </text>
                      )}
                    </g>,
                  );
                  seq++;
                }
              }

              const truncated = colsReais > maxColsVis || rowsReais > maxRowsVis;
              return (
                <>
                  {cells}
                  {truncated && (
                    <text
                      x={innerX + larguraOcupadaPx / 2}
                      y={sy + sh - 5}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="700"
                      fill={pieceText}
                    >
                      {t("Grade real")}: {colsReais} col. × {rowsReais} lin. ({qtyTotal} un.)
                    </text>
                  )}
                </>
              );
            })();
          })()}

          {layers.refugo && bob.retalhoLateralCm > 4 && (
            <text x={sx + sw - 26} y={sy + sh / 2} textAnchor="middle" fontSize="8" fontWeight="700" fill={rulerText} transform={`rotate(-90 ${sx + sw - 26} ${sy + sh / 2})`}>
              {t("Sobra")} {bob.retalhoLateralCm}cm
            </text>
          )}
          <text x="240" y="236" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={rulerText}>
            {bob.precisaEmenda
              ? `${t("Painel fatiado")}: ${bob.numeroFaixas} ${t("faixa(s)")} • ${bob.metrosLinearesBrutos} m (${bob.metrosQuadradosTotais} m²)`
              : `${t("Bobina contínua")} • ${bob.colunasPorBoca} ${t("col.")} • ${bob.metrosLinearesBrutos} m (${bob.metrosQuadradosTotais} m²)`}
          </text>
        </svg>
      );
    }

    if (input.substratoTipo === "chapa" && tel.chapaRes) {
      const ch = tel.chapaRes;
      const maxBoxW = 404;
      const maxBoxH = 180;
      const scale = Math.min(maxBoxW / ch.chapaLarguraCm, maxBoxH / ch.chapaAlturaCm);
      const sw = round1(ch.chapaLarguraCm * scale);
      const sh = round1(ch.chapaAlturaCm * scale);
      const sx = round1(48 + (maxBoxW - sw) / 2);
      const sy = round1(34 + (maxBoxH - sh) / 2);
      const marginPx = round1(ch.margemBordaCm * scale);
      const chapaAtualPecas = ch.bandejas.filter((b) => b.chapaIndice === selectedChapaNumber);
      const chapaDetalhe = ch.chapas[selectedChapaNumber - 1];

      const planoIdsUnicos =
        input.multiPlanoChapa && input.multiPlanoChapa.length > 0
          ? input.multiPlanoChapa.map((p) => p.planoId)
          : Array.from(new Set(ch.bandejas.map((b) => b.planoId)));

      return (
        <svg viewBox="0 0 480 250" className="block h-auto w-full">
          <defs>
            <pattern id={hatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#CBD5E1" strokeWidth="2" />
            </pattern>
            {chapaAtualPecas.map((b, idx) => {
              const drawW = (b.rotacionada90 ? b.alturaPlanificadaCm : b.larguraPlanificadaCm) * scale;
              const drawH = (b.rotacionada90 ? b.larguraPlanificadaCm : b.alturaPlanificadaCm) * scale;
              const bx = sx + b.xCm * scale;
              const by = sy + b.yCm * scale;
              return (
                <clipPath key={`cp_${b.id}_${idx}`} id={`${hatchId}_clip_${idx}`}>
                  <rect
                    x={bx + 2}
                    y={by + 1}
                    width={Math.max(4, drawW - 4)}
                    height={Math.max(4, drawH - 2)}
                    rx="1"
                  />
                </clipPath>
              );
            })}
          </defs>
          {layers.cotas && (
            <g>
              <line x1={sx} y1="22" x2={sx + sw} y2="22" stroke={rulerText} strokeWidth="1" />
              <text x={sx + sw / 2} y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText}>
                {t("Chapa")} {ch.chapaLarguraCm} × {ch.chapaAlturaCm} cm • #{selectedChapaNumber}/{ch.chapasInteirasNecessarias} ({chapaDetalhe?.aproveitamentoPct ?? ch.aproveitamentoMedioPct}%)
              </text>
              <line x1={sx - 12} y1={sy} x2={sx - 12} y2={sy + sh} stroke={rulerText} strokeWidth="1" />
              <text x={sx - 22} y={sy + sh / 2} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={rulerText} transform={`rotate(-90 ${sx - 22} ${sy + sh / 2})`}>
                {ch.chapaAlturaCm} cm
              </text>
            </g>
          )}
          <rect
            x={sx}
            y={sy}
            width={sw}
            height={sh}
            rx="3"
            fill={layers.refugo ? `url(#${hatchId})` : "#FFFFFF"}
            stroke={sheetStroke}
            strokeWidth="1.8"
          />

          {layers.pinca && marginPx > 1 && (
            <rect
              x={sx + marginPx}
              y={sy + marginPx}
              width={Math.max(4, sw - marginPx * 2)}
              height={Math.max(4, sh - marginPx * 2)}
              fill="#FFFFFF"
              fillOpacity={0.78}
              stroke={pincaStroke}
              strokeWidth="0.9"
              strokeDasharray="3,2"
            />
          )}

          {chapaAtualPecas.map((b, idx) => {
            const drawW = (b.rotacionada90 ? b.alturaPlanificadaCm : b.larguraPlanificadaCm) * scale;
            const drawH = (b.rotacionada90 ? b.larguraPlanificadaCm : b.alturaPlanificadaCm) * scale;
            const bx = sx + b.xCm * scale;
            const by = sy + b.yCm * scale;

            const dL = (b.rotacionada90 ? b.dobraInfCm : b.dobraEsqCm) * scale;
            const dR = (b.rotacionada90 ? b.dobraSupCm : b.dobraDirCm) * scale;
            const dT = (b.rotacionada90 ? b.dobraEsqCm : b.dobraSupCm) * scale;
            const dB = (b.rotacionada90 ? b.dobraDirCm : b.dobraInfCm) * scale;

            const planoIdx = Math.max(0, planoIdsUnicos.indexOf(b.planoId));
            const fillAtual = planoIdx % 2 === 1 ? "rgba(37, 99, 235, 0.14)" : pieceFill;
            const strokeAtual = planoIdx % 2 === 1 ? "#2563EB" : pieceStroke;
            const textAtual = planoIdx % 2 === 1 ? "#1D4ED8" : pieceText;

            const hasVGroove = dL > 0 || dR > 0 || dT > 0 || dB > 0;
            const innerW = Math.max(4, drawW - dL - dR);
            const innerH = Math.max(4, drawH - dT - dB);

            const fontSizeLabel = drawW > 95 ? 8.2 : drawW > 55 ? 7.2 : 6.4;
            const maxChars = Math.max(5, Math.floor((drawW - 8) / (fontSizeLabel * 0.56)));
            const suffixMatch = b.titulo.match(/#\d+$/);
            let displayTitle = b.titulo;
            if (displayTitle.length > maxChars) {
              if (planoIdsUnicos.length > 1 && suffixMatch) {
                const prefixCompact = `P${planoIdx + 1} ${suffixMatch[0]}`;
                displayTitle =
                  prefixCompact.length <= maxChars
                    ? prefixCompact
                    : prefixCompact.slice(0, maxChars);
              } else {
                displayTitle = `${displayTitle.slice(0, Math.max(3, maxChars - 1))}…`;
              }
            }
            const dimLabel = `${b.larguraPlanificadaCm}×${b.alturaPlanificadaCm}cm`;
            const showDim = drawH > 26 && dimLabel.length * 4.2 <= drawW - 6;

            return (
              <g key={b.id} aria-label={`${b.titulo} — ${b.larguraPlanificadaCm}×${b.alturaPlanificadaCm} cm`}>
                <rect x={bx} y={by} width={Math.max(8, drawW)} height={Math.max(8, drawH)} rx="1.5" fill={fillAtual} stroke={strokeAtual} strokeWidth="1.5" />

                {layers.sangria && dL > 1.5 && dT > 1.5 && (
                  <rect x={bx} y={by} width={dL} height={dT} fill="#FFFFFF" stroke={strokeAtual} strokeWidth="0.6" />
                )}
                {layers.sangria && dR > 1.5 && dT > 1.5 && (
                  <rect x={bx + drawW - dR} y={by} width={dR} height={dT} fill="#FFFFFF" stroke={strokeAtual} strokeWidth="0.6" />
                )}
                {layers.sangria && dL > 1.5 && dB > 1.5 && (
                  <rect x={bx} y={by + drawH - dB} width={dL} height={dB} fill="#FFFFFF" stroke={strokeAtual} strokeWidth="0.6" />
                )}
                {layers.sangria && dR > 1.5 && dB > 1.5 && (
                  <rect x={bx + drawW - dR} y={by + drawH - dB} width={dR} height={dB} fill="#FFFFFF" stroke={strokeAtual} strokeWidth="0.6" />
                )}

                {layers.sangria && hasVGroove && innerW > 4 && innerH > 4 && (
                  <rect x={bx + dL} y={by + dT} width={innerW} height={innerH} fill="none" stroke={bleedStroke} strokeWidth="0.9" strokeDasharray="3,2" />
                )}

                {drawW > 24 && drawH > 16 && (
                  <g clipPath={`url(#${hatchId}_clip_${idx})`}>
                    <text
                      x={bx + drawW / 2}
                      y={by + drawH / 2 - (showDim ? 2 : -3)}
                      textAnchor="middle"
                      fontSize={fontSizeLabel}
                      fontWeight="800"
                      fill={textAtual}
                    >
                      {displayTitle}
                    </text>
                    {showDim && (
                      <text
                        x={bx + drawW / 2}
                        y={by + drawH / 2 + 8.5}
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="600"
                        fill={rulerText}
                      >
                        {dimLabel}
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          <text x="240" y="236" textAnchor="middle" fontSize="9.3" fontWeight="600" fill={rulerText}>
            CNC: {t("Borda")} {ch.margemBordaCm} cm • {t("Fresa")} {ch.espacamentoCorteCm} cm • {t("Retalho")}: {chapaDetalhe?.retalhoLivreWCm ?? 0}×{chapaDetalhe?.retalhoLivreHCm ?? 0} cm
          </text>
        </svg>
      );
    }

    if (activeMode === "estoque") {
      const parts = tel.cutParts;
      const cutDimText = `${tel.cutWCm} × ${tel.cutHCm} cm`;
      const gridCols =
        parts === 1 ? 1 : parts === 2 ? 2 : parts === 4 ? 2 : parts === 6 ? 3 : parts === 8 ? 4 : parts === 9 ? 3 : Math.ceil(Math.sqrt(parts));
      const gridRows = Math.ceil(parts / gridCols);
      const sx = 46;
      const sy = 34;
      const sw = 404;
      const sh = 180;
      const cellW = (sw - 8 - (gridCols - 1) * 4) / gridCols;
      const cellH = (sh - 8 - (gridRows - 1) * 4) / gridRows;
      const cells: React.ReactNode[] = [];
      let count = 0;
      for (let r = 0; r < gridRows; r++) {
        for (let c = 0; c < gridCols; c++) {
          if (count >= parts) break;
          const cx = sx + 4 + c * (cellW + 4);
          const cy = sy + 4 + r * (cellH + 4);
          cells.push(
            <g key={count}>
              <rect x={cx} y={cy} width={cellW} height={cellH} rx="2" fill={count === 0 ? pieceFill : retalhoFill} stroke={pieceStroke} strokeWidth="1.5" strokeDasharray={count === 0 ? undefined : "5,3"} />
              <text x={cx + cellW / 2} y={cy + cellH / 2 - 3} textAnchor="middle" fontSize={parts > 6 ? 9.5 : 11} fontWeight="800" fill={pieceText}>
                {tel.cutLabel}
              </text>
              <text x={cx + cellW / 2} y={cy + cellH / 2 + 11} textAnchor="middle" fontSize={parts > 6 ? 8.5 : 9.5} fill={rulerText}>
                {cutDimText}
              </text>
            </g>,
          );
          count++;
        }
      }
      const stockLong = Math.max(input.stockWidthCm, input.stockHeightCm);
      const stockShort = Math.min(input.stockWidthCm, input.stockHeightCm);

      return (
        <svg viewBox="0 0 480 250" className="block h-auto w-full">
          {layers.cotas && (
            <g>
              <line x1={sx} y1="22" x2={sx + sw} y2="22" stroke={rulerText} strokeWidth="1" />
              <text x={sx + sw / 2} y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText}>
                {stockLong} cm ({t("Folha Inteira de Estoque")} — {tel.cutLabel} ({cutDimText}))
              </text>
              <text x="18" y={sy + sh / 2} textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText} transform={`rotate(-90 18 ${sy + sh / 2})`}>
                {stockShort} cm
              </text>
            </g>
          )}
          <rect x={sx} y={sy} width={sw} height={sh} rx="3" fill="#FFFFFF" stroke={sheetStroke} strokeWidth="1.8" />
          {cells}
          <text x={sx + sw / 2} y="234" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={rulerText}>
            {stockShort}×{stockLong} cm → {parts} {t("folha(s) de máquina")} ({tel.cutLabel}) • {input.planoNome || t("Plano")}
          </text>
        </svg>
      );
    }

    const maxBoxW = 404;
    const maxBoxH = 180;
    const scale = Math.min(maxBoxW / tel.feedWCm, maxBoxH / tel.feedHCm);
    const sw = round1(tel.feedWCm * scale);
    const sh = round1(tel.feedHCm * scale);
    const sx = round1(48 + (maxBoxW - sw) / 2);
    const sy = round1(34 + (maxBoxH - sh) / 2);

    const gripperCm = Math.max(0, input.gripperMm) / 10;
    const pincaPx = layers.pinca ? round1(gripperCm * scale) : 0;
    const usableX = sx + pincaPx;

    const piecePxW = round1(tel.pieceDrawWCm * scale);
    const piecePxH = round1(tel.pieceDrawHCm * scale);

    let drawCols = tel.cols;
    let drawRows = tel.rows;
    let drawW = piecePxW;
    let drawH = piecePxH;
    const overrideCount = input.manualNestingOverride ?? 0;

    if (overrideCount > 0 && overrideCount !== tel.cols * tel.rows) {
      drawCols = Math.ceil(Math.sqrt(overrideCount));
      drawRows = Math.ceil(overrideCount / drawCols);
      drawW = Math.max(18, round1((sw - pincaPx - 6) / drawCols - 3));
      drawH = Math.max(18, round1((sh - 6) / drawRows - 3));
    }

    const gap = drawCols > 10 || drawRows > 8 ? 1.2 : 2.5;
    const totalToDraw = overrideCount > 0 ? overrideCount : drawCols * drawRows;
    const availW = Math.max(20, sw - pincaPx - 6);
    const availH = Math.max(20, sh - 6);
    const stepX = Math.min(drawW, availW / Math.max(1, drawCols));
    const stepY = Math.min(drawH, availH / Math.max(1, drawRows));
    const pieces: React.ReactNode[] = [];
    let idx = 1;
    const bleedInset = Math.max(1.5, round1((input.bleedMm / 10) * scale));

    for (let r = 0; r < drawRows; r++) {
      for (let c = 0; c < drawCols; c++) {
        if (idx > totalToDraw) break;
        const px = round1(usableX + 3 + c * stepX);
        const py = round1(sy + 3 + r * stepY);
        const pw = Math.max(3, round1(stepX - gap));
        const ph = Math.max(3, round1(stepY - gap));

        pieces.push(
          <g key={idx}>
            <rect x={px} y={py} width={pw} height={ph} rx="1.5" fill={pieceFill} stroke={pieceStroke} strokeWidth={pw < 16 ? "0.9" : "1.5"} />
            {layers.sangria && pw > bleedInset * 2 + 6 && ph > bleedInset * 2 + 6 && (
              <rect x={px + bleedInset} y={py + bleedInset} width={pw - bleedInset * 2} height={ph - bleedInset * 2} fill="none" stroke={bleedStroke} strokeWidth="0.9" strokeDasharray="3,2" />
            )}
            {pw >= 20 && ph >= 14 && (
              <text x={px + pw / 2} y={py + ph / 2 + (pw > 48 && ph > 36 ? -2 : 3)} textAnchor="middle" fontSize={pw > 36 ? "10" : "7.5"} fontWeight="800" fill={pieceText}>
                #{idx}
              </text>
            )}
            {pw > 48 && ph > 36 && (
              <text x={px + pw / 2} y={py + ph / 2 + 10} textAnchor="middle" fontSize="8.5" fontWeight="600" fill={rulerText}>
                {tel.pieceDrawWCm}×{tel.pieceDrawHCm}cm
              </text>
            )}
          </g>,
        );
        idx++;
      }
    }

    const occupiedRight = usableX + 3 + drawCols * stepX;
    const rightFreeW = Math.max(0, round1(sx + sw - occupiedRight - 3));
    const occupiedBottom = sy + 3 + drawRows * stepY;
    const bottomFreeH = Math.max(0, round1(sy + sh - occupiedBottom - 3));

    return (
      <svg viewBox="0 0 480 250" className="block h-auto w-full">
        <defs>
          <pattern id={hatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#CBD5E1" strokeWidth="2" />
          </pattern>
        </defs>
        {layers.cotas && (
          <g>
            <line x1={sx} y1="22" x2={sx + sw} y2="22" stroke={rulerText} strokeWidth="1" />
            <text x={sx + sw / 2} y="15" textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText}>
              {tel.feedWCm} cm ({tel.cutLabel} • {tel.cutWCm}×{tel.cutHCm} cm)
            </text>
            <line x1={sx - 14} y1={sy} x2={sx - 14} y2={sy + sh} stroke={rulerText} strokeWidth="1" />
            <text x={sx - 24} y={sy + sh / 2} textAnchor="middle" fontSize="10" fontWeight="700" fill={rulerText} transform={`rotate(-90 ${sx - 24} ${sy + sh / 2})`}>
              {tel.feedHCm} cm
            </text>
          </g>
        )}
        <rect x={sx} y={sy} width={sw} height={sh} rx="3" fill="#FFFFFF" stroke={sheetStroke} strokeWidth="1.8" />
        {layers.pinca && pincaPx > 0 && (
          <g>
            <rect x={sx + 1} y={sy + 1} width={Math.max(8, pincaPx)} height={sh - 2} fill={pincaFill} stroke={pincaStroke} strokeWidth="0.9" />
            <text x={sx + Math.max(8, pincaPx) / 2} y={sy + sh / 2} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="var(--crm-amber-fg)" transform={`rotate(-90 ${sx + Math.max(8, pincaPx) / 2} ${sy + sh / 2})`}>
              {t("PINÇA")} {input.gripperMm}mm
            </text>
          </g>
        )}
        {pieces}
        {layers.refugo && rightFreeW > 12 && (
          <g>
            <rect x={occupiedRight} y={sy + 3} width={rightFreeW} height={sh - 6} rx="2" fill={retalhoFill} stroke={rulerText} strokeDasharray="4,3" />
            {rightFreeW > 28 && (
              <text x={occupiedRight + rightFreeW / 2} y={sy + sh / 2} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={rulerText} transform={`rotate(-90 ${occupiedRight + rightFreeW / 2} ${sy + sh / 2})`}>
                {t("Retalho")}
              </text>
            )}
          </g>
        )}
        {layers.refugo && bottomFreeH > 10 && (
          <rect x={usableX + 3} y={occupiedBottom} width={Math.max(10, sw - pincaPx - rightFreeW - 6)} height={bottomFreeH} rx="2" fill={`url(#${hatchId})`} stroke={rulerText} strokeWidth="0.7" />
        )}
        <text x="240" y="236" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={rulerText}>
          {t("Imposição")}: {tel.effectiveUp} ({drawCols} × {drawRows} • {tel.rotated ? "90°" : "0°"}) • {t("Sangria")}: {input.bleedMm}mm • {input.planoNome || t("Plano")}
        </text>
      </svg>
    );
  };

  return (
    <>
      <section
        className={`rounded-2xl border shadow-xs ${compact ? "space-y-2 p-3" : "space-y-3 p-4"}`}
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {!compact && (
            <p className="truncate text-[11px] font-semibold" style={{ color: "var(--crm-accent)" }}>
              {input.planoNome || t("Plano")} • {input.substratoNome}
            </p>
          )}

          <PillNav<VisualPanelMode>
            size="xs"
            ariaLabel={t("Modo de visualização do corte")}
            value={activeMode}
            onChange={setVisualMode}
            items={[
              { id: "estoque", label: t("Estoque") },
              {
                id: "maquina",
                label:
                  input.substratoTipo === "bobina"
                    ? t("Bobina")
                    : input.substratoTipo === "chapa"
                      ? t("Chapa / ACM")
                      : t("Máquina"),
              },
              { id: "raiox", label: compact ? t("Raio-X") : t("Raio-X Peça") },
              ...(hasMetalon
                ? ([
                    {
                      id: "metalon",
                      label: compact ? t("Metalon") : t("Estrutura Metalon"),
                      icon: <Wrench className="h-3 w-3" />,
                    },
                  ] as Array<PillNavItem<VisualPanelMode>>)
                : []),
            ]}
          />

          {compact && (
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title={t("Abrir visualização técnica em tela cheia")}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition hover:opacity-85"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              <Maximize2 className="h-3 w-3" /> {t("Tela Cheia")}
            </button>
          )}
        </div>

        {activeMode === "metalon" && metalonConfig && onMetalonConfigChange ? (
          <PainelEstruturaMetalon
            larguraCm={input.comercialWidthCm}
            alturaCm={input.comercialHeightCm}
            quantidade={input.tiragem}
            config={metalonConfig}
            onChangeConfig={onMetalonConfigChange}
            resultado={metalonRes}
            podeVerCustos={podeVerCustos}
          />
        ) : (
          <>
            {input.substratoTipo === "folha" && (
              <div className={`space-y-1.5 rounded-xl border text-xs ${compact ? "p-2" : "p-2.5"}`} style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[10.5px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
                    {compact ? t("Corte folha:") : t("Corte da Folha Inteira:")}
                  </span>
                  <PillNav<"auto" | "manual">
                    size="xs"
                    ariaLabel={t("Modo de corte da folha inteira")}
                    value={cutMode}
                    onChange={onCutModeChange}
                    items={[
                      { id: "auto", label: compact ? t("Auto") : t("Automático (Motor)") },
                      { id: "manual", label: compact ? t("Manual") : t("Formato Manual / Irregular") },
                    ]}
                  />
                </div>

                {cutMode === "manual" && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Partes / Folha")}</label>
                      <NumericInput integer min={1} max={32} value={manualCutParts} onValueChange={(v) => onManualCutChange({ parts: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Larg. Irregular (cm)")}</label>
                      <NumericInput min={5} step={0.5} value={manualCutWCm} onValueChange={(v) => onManualCutChange({ wCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Alt. Irregular (cm)")}</label>
                      <NumericInput min={5} step={0.5} value={manualCutHCm} onValueChange={(v) => onManualCutChange({ hCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {input.substratoTipo === "chapa" && chapaConfig && onChapaConfigChange && (
              <div className="space-y-2.5 rounded-xl border p-2.5 text-xs" style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}>
                {!isMultiPlano && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Geometria Chapa / ACM:")}
                    </span>
                    <div className="flex items-center rounded-lg border p-0.5 text-[11px] font-semibold" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                      <button
                        type="button"
                        onClick={() => onChapaConfigChange({ tipoServico: "chapa_plana" })}
                        className="rounded-md px-2 py-1 transition"
                        style={{
                          backgroundColor: chapaConfig.tipoServico === "chapa_plana" ? "var(--crm-accent)" : "transparent",
                          color: chapaConfig.tipoServico === "chapa_plana" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                        }}
                      >
                        {t("Chapa Plana")}
                      </button>
                      <button
                        type="button"
                        onClick={() => onChapaConfigChange({ tipoServico: "bandeja_acm" })}
                        className="rounded-md px-2 py-1 transition"
                        style={{
                          backgroundColor: chapaConfig.tipoServico === "bandeja_acm" ? "var(--crm-accent)" : "transparent",
                          color: chapaConfig.tipoServico === "bandeja_acm" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                        }}
                      >
                        {t("Fatia / Bandejas ACM")}
                      </button>
                      <button
                        type="button"
                        onClick={() => onChapaConfigChange({ tipoServico: "totem_3d" })}
                        className="rounded-md px-2 py-1 transition"
                        style={{
                          backgroundColor: chapaConfig.tipoServico === "totem_3d" ? "var(--crm-accent)" : "transparent",
                          color: chapaConfig.tipoServico === "totem_3d" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                        }}
                      >
                        {t("Totem 3D")}
                      </button>
                    </div>
                  </div>
                )}

                {!isMultiPlano && chapaConfig.tipoServico !== "chapa_plana" && (
                  <div className="space-y-2 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
                        {t("Tamanho da Dobra ACM (cm):")}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {[2.5, 3, 3.5, 4, 5, 7].map((val) => {
                          const on = chapaConfig.dobraUniforme && chapaConfig.dobraSuperiorCm === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                onChapaConfigChange({
                                  dobraUniforme: true,
                                  dobraSuperiorCm: val,
                                  dobraInferiorCm: val,
                                  dobraEsquerdaCm: val,
                                  dobraDireitaCm: val,
                                })
                              }
                              className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums transition"
                              style={{
                                backgroundColor: on ? "var(--crm-accent)" : "var(--crm-surface)",
                                borderColor: on ? "var(--crm-accent)" : "var(--crm-border)",
                                color: on ? "var(--crm-accent-fg)" : "var(--crm-text)",
                              }}
                            >
                              {val}cm
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => onChapaConfigChange({ dobraUniforme: !chapaConfig.dobraUniforme })}
                          className="rounded-md border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: !chapaConfig.dobraUniforme ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                            borderColor: !chapaConfig.dobraUniforme ? "var(--crm-accent)" : "var(--crm-border-strong)",
                            color: !chapaConfig.dobraUniforme ? "var(--crm-accent)" : "var(--crm-text-muted)",
                          }}
                        >
                          {chapaConfig.dobraUniforme ? t("4 Lados Iguais") : t("Por Lado (Sup/Inf/Esq/Dir)")}
                        </button>
                      </div>
                    </div>

                    {chapaConfig.dobraUniforme ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Dobra 4 Lados (cm)")}</label>
                          <NumericInput
                            min={0}
                            max={20}
                            step={0.5}
                            value={chapaConfig.dobraSuperiorCm}
                            onValueChange={(v) =>
                              onChapaConfigChange({ dobraSuperiorCm: v, dobraInferiorCm: v, dobraEsquerdaCm: v, dobraDireitaCm: v })
                            }
                            className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Retorno / Orelha (cm)")}</label>
                          <NumericInput
                            min={0}
                            max={10}
                            step={0.5}
                            value={chapaConfig.retornoDobraCm}
                            onValueChange={(v) => onChapaConfigChange({ retornoDobraCm: v })}
                            className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {chapaConfig.tipoServico === "totem_3d" ? t("Profundidade (cm)") : t("Fatiamento")}
                          </label>
                          {chapaConfig.tipoServico === "totem_3d" ? (
                            <NumericInput
                              min={5}
                              max={120}
                              step={5}
                              value={chapaConfig.profundidadeTotemCm}
                              onValueChange={(v) => onChapaConfigChange({ profundidadeTotemCm: v })}
                              className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                            />
                          ) : (
                            <select
                              value={chapaConfig.fatiamentoModo}
                              onChange={(e) => onChapaConfigChange({ fatiamentoModo: e.target.value === "manual" ? "manual" : "automatico" })}
                              className="w-full rounded-lg border px-2 py-1 text-[11px] font-bold outline-hidden"
                              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                            >
                              <option value="automatico">{t("Automático")}</option>
                              <option value="manual">{t("Manual (Col × Lin)")}</option>
                            </select>
                          )}
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {chapaConfig.tipoServico === "totem_3d" ? t("Faces") : t("Junta Dilat. (cm)")}
                          </label>
                          {chapaConfig.tipoServico === "totem_3d" ? (
                            <select
                              value={chapaConfig.facesTotem}
                              onChange={(e) => onChapaConfigChange({ facesTotem: Number(e.target.value) === 1 ? 1 : 2 })}
                              className="w-full rounded-lg border px-2 py-1 text-[11px] font-bold outline-hidden"
                              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                            >
                              <option value={2}>{t("Dupla Face")}</option>
                              <option value={1}>{t("Face Única")}</option>
                            </select>
                          ) : (
                            <NumericInput
                              min={0}
                              max={5}
                              step={0.1}
                              value={chapaConfig.juntaDilatacaoCm}
                              onValueChange={(v) => onChapaConfigChange({ juntaDilatacaoCm: v })}
                              className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                            />
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Sup (cm)")}</label>
                          <NumericInput min={0} max={20} step={0.5} value={chapaConfig.dobraSuperiorCm} onValueChange={(v) => onChapaConfigChange({ dobraSuperiorCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Inf (cm)")}</label>
                          <NumericInput min={0} max={20} step={0.5} value={chapaConfig.dobraInferiorCm} onValueChange={(v) => onChapaConfigChange({ dobraInferiorCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Esq (cm)")}</label>
                          <NumericInput min={0} max={20} step={0.5} value={chapaConfig.dobraEsquerdaCm} onValueChange={(v) => onChapaConfigChange({ dobraEsquerdaCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Dir (cm)")}</label>
                          <NumericInput min={0} max={20} step={0.5} value={chapaConfig.dobraDireitaCm} onValueChange={(v) => onChapaConfigChange({ dobraDireitaCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Retorno (cm)")}</label>
                          <NumericInput min={0} max={20} step={0.5} value={chapaConfig.retornoDobraCm} onValueChange={(v) => onChapaConfigChange({ retornoDobraCm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                        </div>
                      </div>
                    )}

                    {chapaConfig.tipoServico === "bandeja_acm" && chapaConfig.fatiamentoModo === "manual" && (
                      <div className="grid grid-cols-2 gap-2 pt-0.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Colunas (Fatias Horiz.)")}</label>
                          <NumericInput
                            integer
                            min={1}
                            max={20}
                            value={chapaConfig.colunasManuais}
                            onValueChange={(v) => onChapaConfigChange({ colunasManuais: v })}
                            className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Linhas (Fatias Vert.)")}</label>
                          <NumericInput
                            integer
                            min={1}
                            max={20}
                            value={chapaConfig.linhasManuais}
                            onValueChange={(v) => onChapaConfigChange({ linhasManuais: v })}
                            className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
                          />
                        </div>
                        <div className="flex items-end">
                          <div className="w-full rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                            {tel.chapaRes?.bandejas.length ?? 1} {t("bandeja(s)")}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <div>
                    <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Fresa CNC (mm)")}</label>
                    <NumericInput min={0} max={25} step={1} value={chapaConfig.diametroFresaMm} onValueChange={(v) => onChapaConfigChange({ diametroFresaMm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Alívio s/ Sucção (mm)")}</label>
                    <NumericInput min={0} max={100} step={2} value={chapaConfig.distanciaEntrePecasMm} onValueChange={(v) => onChapaConfigChange({ distanciaEntrePecasMm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>{t("Margem Borda (mm)")}</label>
                    <NumericInput min={0} max={100} step={5} value={chapaConfig.margemBordaChapaMm} onValueChange={(v) => onChapaConfigChange({ margemBordaChapaMm: v })} className="w-full rounded-lg border px-2 py-1 text-xs font-bold tabular-nums outline-hidden" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }} />
                  </div>
                </div>
              </div>
            )}

            {minDobraAlertaMm && (
              <div
                className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--crm-amber-soft)",
                  borderColor: "var(--crm-amber)",
                  color: "var(--crm-amber-fg)",
                }}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {t("Atenção: a dobra do ACM é menor que a espessura do perfil de Metalon — o ferro pode ficar visível nas bordas.")}{" "}
                  ({minDobraAlertaMm.minDobraCm} cm / {minDobraAlertaMm.minDobraMm} mm &lt; {minDobraAlertaMm.perfilMm} mm)
                </span>
              </div>
            )}

            <div className={`flex flex-wrap items-center justify-between gap-1.5 ${compact ? "text-[10px]" : "text-[11px]"}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                {input.substratoTipo === "folha" && (
                  <button
                    type="button"
                    onClick={onToggleRotate90}
                    className={`inline-flex items-center gap-1 rounded-lg border font-semibold transition hover:opacity-85 ${compact ? "px-2 py-0.5" : "px-2.5 py-1"}`}
                    style={{
                      backgroundColor: rotatedManual ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                      borderColor: rotatedManual ? "var(--crm-accent)" : "var(--crm-border-strong)",
                      color: rotatedManual ? "var(--crm-accent)" : "var(--crm-text)",
                    }}
                  >
                    <RotateCw className="h-3 w-3" /> {t("Girar 90°")}
                  </button>
                )}
                {!compact && (
                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition hover:opacity-85"
                    style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                  >
                    <Maximize2 className="h-3 w-3" /> {t("Tela Cheia")}
                  </button>
                )}
                {input.substratoTipo === "chapa" &&
                  (tel.chapaRes?.chapasInteirasNecessarias ?? 1) > 1 &&
                  tel.chapaRes?.chapas.map((c) => (
                    <button
                      key={c.indice}
                      type="button"
                      onClick={() => setActiveChapaIdx(c.indice)}
                      className="rounded-lg border px-2 py-1 font-bold transition"
                      style={{
                        backgroundColor:
                          selectedChapaNumber === c.indice ? "var(--crm-accent)" : "var(--crm-surface)",
                        borderColor:
                          selectedChapaNumber === c.indice ? "var(--crm-accent)" : "var(--crm-border-strong)",
                        color:
                          selectedChapaNumber === c.indice ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                      }}
                    >
                      {t("Chapa")} #{c.indice}
                    </button>
                  ))}
              </div>

              <div className={`flex flex-wrap items-center ${compact ? "gap-1.5" : "gap-2.5"}`} style={{ color: "var(--crm-text-muted)" }}>
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input type="checkbox" checked={layers.cotas} onChange={() => toggleLayer("cotas")} style={{ accentColor: "var(--crm-accent)" }} />
                  <span>{t("Cotas")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input type="checkbox" checked={layers.sangria} onChange={() => toggleLayer("sangria")} style={{ accentColor: "var(--crm-accent)" }} />
                  <span>{input.substratoTipo === "chapa" ? t("V-Groove/Abas") : t("Sangria")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input type="checkbox" checked={layers.pinca} onChange={() => toggleLayer("pinca")} style={{ accentColor: "var(--crm-accent)" }} />
                  <span>{input.substratoTipo === "folha" ? t("Pinça") : t("Margens")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1">
                  <input type="checkbox" checked={layers.refugo} onChange={() => toggleLayer("refugo")} style={{ accentColor: "var(--crm-accent)" }} />
                  <span>{t("Refugo")}</span>
                </label>
              </div>
            </div>

            <div
              className={`relative overflow-hidden rounded-xl border ${compact ? "p-1.5" : "p-2"}`}
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
            >
              {hoverMachineName && (
                <div
                  className="absolute top-2 right-2 z-10 rounded-lg px-2.5 py-1 text-[11px] font-bold shadow-xs"
                  style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                >
                  {t("Pré-visualizando")}: {hoverMachineName}
                </div>
              )}
              <div className={compact ? "mx-auto max-w-[300px]" : ""}>
                {renderSvg(false)}
              </div>
            </div>

            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className="tabular-nums">
                  {t("Aproveitamento útil")}: {fmtNum(tel.utilPct)}%
                </span>
                <span className="tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Retalho")}: {fmtNum(tel.retalhoPct)}% • {t("Apara")}: {fmtNum(tel.aparaPct)}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                <div className="h-full transition-[width] duration-200 ease-out" style={{ backgroundColor: "var(--crm-accent)", width: `${tel.utilPct}%` }} />
                <div className="h-full transition-[width] duration-200 ease-out" style={{ backgroundColor: "#93C5FD", width: `${tel.retalhoPct}%` }} />
                <div className="h-full transition-[width] duration-200 ease-out" style={{ backgroundColor: "#CBD5E1", width: `${tel.aparaPct}%` }} />
              </div>

              {compact ? (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[10.5px] font-semibold tabular-nums"
                  style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                >
                  <span>
                    {input.substratoTipo === "bobina"
                      ? `${tel.cols} ${t("col.")} • ${tel.grossMachineSheets} m`
                      : input.substratoTipo === "chapa"
                        ? `${tel.chapaRes?.bandejas.length ?? 1} ${t("pç(s)")} • ${tel.chapaRes?.areaTotalBandejasM2 ?? 0} m²`
                        : `${tel.effectiveUp} ${t("pçs/fl")} • ${t("Máq.")}: ${tel.grossMachineSheets} ${t("fls")}`}
                  </span>
                  <strong style={{ color: "var(--crm-text)" }}>
                    {input.substratoTipo === "bobina"
                      ? `${t("Mídia")}: ${tel.fullStockSheets} m²`
                      : input.substratoTipo === "chapa"
                        ? `${t("Estoque")}: ${tel.fullStockSheets} ${t("chp")}`
                        : `${t("Estoque")}: ${tel.fullStockSheets} ${t("fls")} (${tel.cutLabel})`}
                  </strong>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <div className="rounded-xl p-2" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <span className="block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                      {isMultiPlano
                        ? t("Planos Agrupados")
                        : input.substratoTipo === "chapa"
                          ? t("Face → Planif.")
                          : t("Comercial → O.S.")}
                    </span>
                    <strong className="mt-0.5 block font-bold tabular-nums">
                      {isMultiPlano
                        ? `${input.multiPlanoChapa!.length} ${t("planos")}`
                        : `${input.comercialWidthCm}×${input.comercialHeightCm} → ${tel.grossWCm}×${tel.grossHCm} cm`}
                    </strong>
                  </div>
                  <div className="rounded-xl p-2" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <span className="block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                      {input.substratoTipo === "bobina" ? t("Faixas / Colunas") : input.substratoTipo === "chapa" ? t("Peças / Bandejas") : t("Imposição / Folha")}
                    </span>
                    <strong className="mt-0.5 block font-bold tabular-nums">
                      {input.substratoTipo === "bobina"
                        ? `${tel.cols} ${t("col.")} (${tel.rotated ? "90°" : "0°"})`
                        : input.substratoTipo === "chapa"
                          ? `${tel.chapaRes?.bandejas.length ?? 1} ${t("pç(s)")}`
                          : `${tel.effectiveUp} (${tel.cols}×${tel.rows})`}
                    </strong>
                  </div>
                  <div className="rounded-xl p-2" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <span className="block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                      {input.substratoTipo === "bobina" ? t("Comprimento Linear") : input.substratoTipo === "chapa" ? t("Área Planificada") : t("Folhas Máq.")}
                    </span>
                    <strong className="mt-0.5 block font-bold tabular-nums">
                      {input.substratoTipo === "bobina"
                        ? `${tel.grossMachineSheets} m`
                        : input.substratoTipo === "chapa"
                          ? `${tel.chapaRes?.areaTotalBandejasM2 ?? 0} m²`
                          : `${tel.grossMachineSheets} ${t("fls")}`}
                    </strong>
                  </div>
                  <div className="rounded-xl p-2" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <span className="block text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                      {input.substratoTipo === "bobina" ? t("Total Mídia (m²)") : input.substratoTipo === "chapa" ? t("Chapas Estoque") : t("Folhas Estoque")}
                    </span>
                    <strong className="mt-0.5 block font-bold tabular-nums">
                      {tel.fullStockSheets}{" "}
                      {input.substratoTipo === "bobina"
                        ? "m²"
                        : `${input.stockWidthCm}×${input.stockHeightCm} cm`}
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {fullscreen && (
        <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            className="crm-modal-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
          >
            <div className="flex items-center justify-between border-b p-4" style={{ borderColor: "var(--crm-border)" }}>
              <div>
                <h3 className="text-base font-bold">{t("Visualização Técnica de Corte & Imposição")}</h3>
                <p className="text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  {input.itemLabel} • {input.planoNome} • {input.substratoNome} • {tel.cutLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-6" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
              <div className="w-full max-w-4xl">{renderSvg(true)}</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
