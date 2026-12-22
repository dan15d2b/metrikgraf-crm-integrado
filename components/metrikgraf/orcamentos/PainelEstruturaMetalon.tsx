"use client";

import React from "react";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import type { ResultadoEstruturaMetalon } from "@/lib/metrikgraf/engine";
import { formatBRL } from "@/lib/metrikgraf/format";
import {
  computarEstruturaMetalon,
  type EstruturaMetalonUiConfig,
} from "@/lib/metrikgraf/orcamentos/telemetria";

export { computarEstruturaMetalon, type EstruturaMetalonUiConfig };

interface PainelEstruturaMetalonProps {
  larguraCm: number;
  alturaCm: number;
  quantidade: number;
  config: EstruturaMetalonUiConfig;
  onChangeConfig: (patch: Partial<EstruturaMetalonUiConfig>) => void;
  resultado: ResultadoEstruturaMetalon;
  podeVerCustos?: boolean;
}

const PERFIS_METALON = [
  { label: "Metalon 20×20 mm (Chapa 18)", w: 20, h: 20, custo: 54, peso: 1.03 },
  { label: "Metalon 25×25 mm (Chapa 18)", w: 25, h: 25, custo: 64, peso: 1.32 },
  { label: "Metalon 30×20 mm (Chapa 18)", w: 20, h: 30, custo: 68, peso: 1.38 },
  { label: "Metalon 40×40 mm (Chapa 16)", w: 40, h: 40, custo: 108, peso: 2.38 },
];

export function PainelEstruturaMetalon({
  config,
  onChangeConfig,
  resultado,
  podeVerCustos = true,
}: PainelEstruturaMetalonProps) {
  const t = useT();

  const maxBoxW = 396;
  const maxBoxH = 152;
  const baseW = resultado.recuoPerimetralCm > 0 ? resultado.larguraPlacaCm : resultado.larguraCm;
  const baseH = resultado.recuoPerimetralCm > 0 ? resultado.alturaPlacaCm : resultado.alturaCm;
  const scale = Math.min(maxBoxW / baseW, maxBoxH / baseH);
  const placaW = Math.max(44, baseW * scale);
  const placaH = Math.max(32, baseH * scale);
  const px = 48 + (maxBoxW - placaW) / 2;
  const py = 30 + (maxBoxH - placaH) / 2;

  const visualPad =
    resultado.recuoPerimetralCm > 0
      ? Math.min(8, Math.max(3.5, resultado.recuoPerimetralCm * scale * 1.6))
      : 0;
  const sx = px + visualPad;
  const sy = py + visualPad;
  const sw = Math.max(34, placaW - visualPad * 2);
  const sh = Math.max(24, placaH - visualPad * 2);
  const barPx = Math.max(3.5, Math.min(10, (config.perfilAlturaMm / 10) * scale * 1.4, sh / 5));
  const barInnerH = Math.max(0, sh - barPx * 2);
  const vaosPx = sw / Math.max(1, resultado.posicoesVerticaisCm.length - 1);

  const currentPerfilValue = `${config.perfilLarguraMm}x${config.perfilAlturaMm}`;

  return (
    <div className="space-y-3">
      <div
        className="grid grid-cols-1 gap-2 rounded-xl border p-2.5 text-xs sm:grid-cols-4"
        style={{
          backgroundColor: "var(--crm-surface-muted)",
          borderColor: "var(--crm-border)",
        }}
      >
        <div>
          <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Perfil do Metalon")}
          </label>
          <select
            value={currentPerfilValue}
            onChange={(e) => {
              const found = PERFIS_METALON.find((p) => `${p.w}x${p.h}` === e.target.value);
              if (found) {
                onChangeConfig({
                  perfilLarguraMm: found.w,
                  perfilAlturaMm: found.h,
                  custoPorBarra: found.custo,
                  pesoPorMetroKg: found.peso,
                });
              }
            }}
            className="w-full rounded-lg border px-2 py-1 text-[11px] font-semibold outline-hidden"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
          >
            {PERFIS_METALON.map((p) => (
              <option key={p.label} value={`${p.w}x${p.h}`}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Reforços Verticais (Montantes)")}
          </label>
          <select
            value={
              config.montantesOverride !== null
                ? `manual_${config.montantesOverride}`
                : `auto_${config.espacamentoVerticalMaxCm}`
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith("manual_")) {
                onChangeConfig({ montantesOverride: Number(v.replace("manual_", "")) });
              } else {
                onChangeConfig({
                  montantesOverride: null,
                  espacamentoVerticalMaxCm: Number(v.replace("auto_", "")) || 100,
                });
              }
            }}
            className="w-full rounded-lg border px-2 py-1 text-[11px] font-semibold outline-hidden"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
          >
            <option value="auto_100">{t("A cada 1,00 m (Automático)")}</option>
            <option value="auto_150">{t("A cada 1,50 m (3 barras em 3m)")}</option>
            <option value="manual_2">{t("Sem reforço interno (2 pontas)")}</option>
            <option value="manual_3">{t("3 montantes (2 pontas + 1 central)")}</option>
            <option value="manual_4">{t("4 montantes (2 pontas + 2 internos)")}</option>
            <option value="manual_5">{t("5 montantes (2 pontas + 3 internos)")}</option>
          </select>
        </div>

        <div>
          <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Profundidade 3D (cm)")}
          </label>
          <NumericInput
            min={0}
            max={120}
            step={5}
            value={config.profundidadeCm}
            onValueChange={(val) => onChangeConfig({ profundidadeCm: val })}
            className="w-full rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums outline-hidden"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
          />
        </div>

        <div>
          <label
            className="mb-0.5 block text-[10px] font-semibold"
            style={{ color: "var(--crm-text-subtle)" }}
            title={t("Padrão 0 cm por segurança (use 0,3 cm para chapa ACM 3mm ou 0,4 cm para 4mm)")}
          >
            {t("Recuo Encaixe (cm/lado)")}
          </label>
          <NumericInput
            min={0}
            max={10}
            step={0.1}
            value={config.recuoPerimetralCm ?? resultado.recuoPerimetralCm}
            onValueChange={(val) => onChangeConfig({ recuoPerimetralCm: val })}
            placeholder={t("0 (0,3 p/ 3mm)")}
            className="w-full rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums outline-hidden"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
          />
        </div>
      </div>

      <div
        className="overflow-hidden rounded-xl border p-2"
        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
      >
        <svg viewBox="0 0 480 230" className="block h-auto w-full">
          <line x1={sx} y1={18} x2={sx + sw} y2={18} stroke="#64748B" strokeWidth="1" />
          <text x={sx + sw / 2} y={12} textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#64748B">
            {resultado.recuoPerimetralCm > 0
              ? `${t("Quadro")} ${resultado.larguraCm}×${resultado.alturaCm} cm (${t("dentro da placa")} ${resultado.larguraPlacaCm}×${resultado.alturaPlacaCm} • ${t("Recuo")} ${resultado.recuoPerimetralCm}cm)`
              : `${resultado.larguraCm} cm • 2 ${t("Longarinas de")} ${resultado.larguraCm} cm (${resultado.perfilLabel})`}
          </text>

          <line x1={px - 14} y1={sy} x2={px - 14} y2={sy + sh} stroke="#64748B" strokeWidth="1" />
          <text
            x={px - 24}
            y={sy + sh / 2}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#64748B"
            transform={`rotate(-90 ${px - 24} ${sy + sh / 2})`}
          >
            {resultado.alturaCm} cm
          </text>

          {resultado.recuoPerimetralCm > 0 && (
            <rect
              x={px}
              y={py}
              width={placaW}
              height={placaH}
              fill="rgba(99, 68, 245, 0.04)"
              stroke="#94A3B8"
              strokeWidth="1.1"
              strokeDasharray="4,3"
            />
          )}

          <rect
            x={sx}
            y={sy}
            width={sw}
            height={sh}
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeDasharray="3,2"
          />

          {resultado.posicoesVerticaisCm.map((posCm, idx) => {
            const cx = sx + (posCm / resultado.larguraCm) * sw;
            const bx = Math.max(sx, Math.min(sx + sw - barPx, cx - barPx / 2));
            const showBarText = barInnerH >= 42 && (vaosPx >= 26 || idx === 0);
            const labelFont = Math.min(8.2, Math.max(5.5, (barInnerH - 10) / 5.5));
            return (
              <g key={`v_${idx}`}>
                <rect
                  x={bx}
                  y={sy + barPx}
                  width={barPx}
                  height={Math.max(4, barInnerH)}
                  fill="var(--crm-accent-soft)"
                  stroke="var(--crm-accent)"
                  strokeWidth="1.1"
                />
                {showBarText && (
                  <text
                    x={bx + barPx / 2}
                    y={sy + sh / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={labelFont}
                    fontWeight="800"
                    fill="var(--crm-accent)"
                    transform={`rotate(-90 ${bx + barPx / 2} ${sy + sh / 2})`}
                  >
                    {resultado.comprimentoMontanteCm}cm
                  </text>
                )}
              </g>
            );
          })}

          {resultado.posicoesHorizontaisCm.slice(1, -1).map((posCm, idx) => {
            const cy = sy + (posCm / resultado.alturaCm) * sh - barPx / 2;
            return (
              <rect
                key={`rh_${idx}`}
                x={sx + barPx}
                y={cy}
                width={Math.max(8, sw - barPx * 2)}
                height={barPx}
                fill="var(--crm-amber-soft)"
                stroke="var(--crm-amber)"
                strokeWidth="1"
              />
            );
          })}

          <rect
            x={sx}
            y={sy}
            width={sw}
            height={barPx}
            fill="var(--crm-accent)"
            stroke="#1E1B4B"
            strokeWidth="0.8"
          />
          <rect
            x={sx}
            y={sy + sh - barPx}
            width={sw}
            height={barPx}
            fill="var(--crm-accent)"
            stroke="#1E1B4B"
            strokeWidth="0.8"
          />

          <text x="240" y="210" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">
            {resultado.totalMontantesVerticaisPorQuadro} {t("barras verticais de")} {resultado.comprimentoMontanteCm} cm ({t("desconto")} {resultado.perfilEspessuraCm * 2} cm) • {t("Vão livre")}: ~{resultado.vaoVerticalCm} cm
          </text>
          <text x="240" y="223" textAnchor="middle" fontSize="9" fontWeight="600" fill="#64748B">
            {resultado.profundidadeCm > 0
              ? `${t("Estrutura 3D Dupla Face")} (${resultado.profundidadeCm} cm) • Total ${resultado.metrosLinearesTotais} m`
              : `${t("Quadro Plano")} • Total ${resultado.metrosLinearesTotais} m • ${t("Peso est.")}: ${resultado.pesoTotalKg} kg`}
          </text>
        </svg>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span>
            {t("Plano de Corte")} — {resultado.totalBarrasEstoque} {t("barra(s) de 6,00 m")}
          </span>
          <span className="tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
            {t("Aproveitamento")}: {resultado.aproveitamentoBarrasPct}%
            {podeVerCustos ? ` • ${formatBRL(resultado.custoMaterialMetalon)}` : ""}
          </span>
        </div>

        <div className="space-y-1.5">
          {resultado.barrasPlanoCorte.map((barra) => (
            <div
              key={barra.barraIndice}
              className="rounded-lg border p-2 text-[11px]"
              style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold">
                  {t("Barra")} #{barra.barraIndice} (600 cm)
                </span>
                <span className="tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Uso")}: {barra.comprimentoUsadoCm} cm ({barra.aproveitamentoPct}%) • {t("Sobra")}:{" "}
                  {barra.sobraRetalhoCm} cm
                </span>
              </div>
              <div className="flex h-4 w-full overflow-hidden rounded-md bg-surface/80">
                {barra.cortes.map((c, idx) => {
                  const pct = (c.comprimentoCm / barra.comprimentoBarraCm) * 100;
                  return (
                    <div
                      key={idx}
                      title={c.label}
                      className="flex items-center justify-center truncate border-r border-white/60 px-1 text-[9px] font-bold text-white"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: idx % 2 === 0 ? "var(--crm-accent)" : "#64748B",
                      }}
                    >
                      {c.comprimentoCm}
                    </div>
                  );
                })}
                {barra.sobraRetalhoCm > 0 && (
                  <div
                    className="flex items-center justify-center truncate text-[9px] font-semibold"
                    style={{
                      width: `${(barra.sobraRetalhoCm / barra.comprimentoBarraCm) * 100}%`,
                      backgroundColor: "#E2E8F0",
                      color: "#475569",
                    }}
                  >
                    {barra.sobraRetalhoCm > 20 ? `${barra.sobraRetalhoCm}` : ""}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
