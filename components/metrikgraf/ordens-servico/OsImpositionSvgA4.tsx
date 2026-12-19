"use client";

import React from "react";
import { useT } from "@/hooks/i18n/useT";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type { OsEstruturaMetalonSnapshot } from "@/lib/metrikgraf/validators/ordensServico";

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

/**
 * Diagrama Técnico P&B da Estrutura Metálica (Quadro Metalon + Montantes) para A4.
 */
export function OsMetalonSvgA4({ metalon }: { metalon: OsEstruturaMetalonSnapshot }) {
  const t = useT();
  const maxBoxW = 382;
  const maxBoxH = 158;
  const plateW = Math.max(10, metalon.larguraPlacaCm);
  const plateH = Math.max(10, metalon.alturaPlacaCm);
  const scale = Math.min(maxBoxW / plateW, maxBoxH / plateH);

  const pw = r1(plateW * scale);
  const ph = r1(plateH * scale);
  const px = r1(52 + (maxBoxW - pw) / 2);
  const py = r1(34 + (maxBoxH - ph) / 2);

  const fw = r1(Math.max(8, metalon.larguraCm * scale));
  const fh = r1(Math.max(8, metalon.alturaCm * scale));
  const fx = r1(px + Math.max(0, metalon.recuoPerimetralCm * scale));
  const fy = r1(py + Math.max(0, metalon.recuoPerimetralCm * scale));

  const railStroke = Math.max(2.2, Math.min(5, metalon.recuoPerimetralCm > 0 ? 3.2 : 3.6));

  const verts = metalon.posicoesVerticaisCm.map((posCm, idx) => {
    const x = r1(fx + (posCm / Math.max(1, metalon.larguraCm)) * fw);
    return (
      <line
        key={`mv-${idx}`}
        x1={x}
        y1={fy}
        x2={x}
        y2={fy + fh}
        stroke="#0F172A"
        strokeWidth={railStroke}
      />
    );
  });

  const horizs = metalon.posicoesHorizontaisCm.map((posCm, idx) => {
    const y = r1(fy + (posCm / Math.max(1, metalon.alturaCm)) * fh);
    return (
      <line
        key={`mh-${idx}`}
        x1={fx}
        y1={y}
        x2={fx + fw}
        y2={y}
        stroke="#0F172A"
        strokeWidth={railStroke}
      />
    );
  });

  return (
    <svg viewBox="0 0 470 232" className="block h-auto w-full">
      <line x1={fx} y1="20" x2={fx + fw} y2="20" stroke="#475569" strokeWidth="1" />
      <text x={fx + fw / 2} y="14" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1E293B">
        {t("Quadro Soldado:")} {formatNumberBR(metalon.larguraCm, 1, 1)}×{formatNumberBR(metalon.alturaCm, 1, 1)} cm
        {metalon.recuoPerimetralCm > 0
          ? ` (${t("Recuo")} ${formatNumberBR(metalon.recuoPerimetralCm, 1, 1)} ${t("cm/lado")})`
          : ""}
      </text>

      <line x1="28" y1={fy} x2="28" y2={fy + fh} stroke="#475569" strokeWidth="1" />
      <text
        x="17"
        y={fy + fh / 2}
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="700"
        fill="#1E293B"
        transform={`rotate(-90 17 ${fy + fh / 2})`}
      >
        {formatNumberBR(metalon.alturaCm, 1, 1)} cm
      </text>

      <rect
        x={px}
        y={py}
        width={pw}
        height={ph}
        rx="2"
        fill="#F8FAFC"
        stroke="#94A3B8"
        strokeWidth="1.1"
        strokeDasharray="4,3"
      />

      <rect
        x={fx}
        y={fy}
        width={fw}
        height={fh}
        fill="none"
        stroke="#0F172A"
        strokeWidth={railStroke}
      />
      {verts}
      {horizs}

      {metalon.posicoesVerticaisCm.length >= 2 && (() => {
        const x1 = r1(fx + (metalon.posicoesVerticaisCm[0]! / Math.max(1, metalon.larguraCm)) * fw);
        const x2 = r1(fx + (metalon.posicoesVerticaisCm[1]! / Math.max(1, metalon.larguraCm)) * fw);
        const midX = (x1 + x2) / 2;
        const midY = fy + fh / 2;
        return (
          <g>
            <line x1={x1 + 2} y1={midY} x2={x2 - 2} y2={midY} stroke="#B45309" strokeWidth="1" strokeDasharray="2,2" />
            <rect x={midX - 28} y={midY - 8} width="56" height="14" rx="2" fill="#FFFFFF" stroke="#E2E8F0" />
            <text x={midX} y={midY + 2} textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#92400E">
              {t("Vão")} {formatNumberBR(metalon.vaoVerticalCm, 0, 1)}cm
            </text>
          </g>
        );
      })()}

      <text x="235" y="218" textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#475569">
        {metalon.perfilLabel} • {metalon.totalMontantesVerticaisPorQuadro} {t("montantes")} •{" "}
        {metalon.totalBarrasEstoque} {t("barra(s) 6,00 m")} ({formatNumberBR(metalon.pesoTotalKg, 1, 1)} kg)
      </text>
    </svg>
  );
}
