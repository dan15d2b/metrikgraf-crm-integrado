"use client";

import React from "react";
import type { CalculatedPlanoResult, PlanoComparadorMaquinaRow } from "@/lib/metrikgraf/orcamentos/calculator";
import { formatBRL } from "@/lib/metrikgraf/format";

interface PainelTelemetriaGeProps {
  plano: CalculatedPlanoResult;
  cores: string;
  densidade: string;
  sangriaMm: number;
  margemRealPct: number;
  margemAlvoPct: number;
  impostosPct: number;
  taxaPagamentoPct: number;
  comparadorRows: PlanoComparadorMaquinaRow[];
  onSelectMachine: (maquinaCodigo: string) => void;
}

function densidadeLabelGe(densidade: string): string {
  switch (densidade) {
    case "Traco":
      return "Leve";
    case "Media":
      return "Média";
    case "Pesada":
      return "HQ / Pesada";
    case "Chapado":
      return "HQ+ Chapado";
    default:
      return densidade;
  }
}

export function PainelTelemetriaGe({
  plano,
  cores,
  densidade,
  sangriaMm,
  margemRealPct,
  margemAlvoPct,
  impostosPct,
  taxaPagamentoPct,
  comparadorRows,
  onSelectMachine,
}: PainelTelemetriaGeProps) {
  const sub = plano.substrate;
  const fmLabel =
    sub && sub.formato_tipo !== "bobina"
      ? `${Math.round(sub.largura_mm / 10)}×${Math.round(sub.altura_mm / 10)} cm`
      : sub
        ? `Bobina ${Math.round(sub.largura_mm / 10)} cm`
        : "—";

  const pmUnit = sub?.unidade_consumo === "m2" ? "/m²" : plano.substratoTipo === "chapa" ? "/ch" : "/fl";
  const pmValor = `${formatBRL(plano.custoUnitarioSubstratoAplicado)}${pmUnit}`;
  const folhasPerda = Math.max(0, plano.folhasBrutasMaquina - plano.folhasLiquidasMaquina);
  const pi = plano.painelInput;
  const areaUtilM2 =
    pi && pi.comercialWidthCm > 0 && pi.comercialHeightCm > 0
      ? (pi.comercialWidthCm / 100) * (pi.comercialHeightCm / 100) * Math.max(1, pi.tiragem) * Math.max(1, pi.paginasOuVias)
      : 0;
  const aparaPct =
    plano.metrosQuadradosTotais > 0 && areaUtilM2 > 0
      ? Math.max(0, Math.min(99, Math.round((1 - areaUtilM2 / plano.metrosQuadradosTotais) * 10000) / 100))
      : 0;
  const quebraPct =
    plano.folhasLiquidasMaquina > 0
      ? Math.round((folhasPerda / plano.folhasLiquidasMaquina) * 10000) / 100
      : 0;
  const acertoMin = plano.tempoAcertoMinAplicado ?? 0;
  const tempoAcertoH = (acertoMin / 60).toFixed(2).replace(".", ",");
  const tempoTotalH = (plano.tempoMinAplicado / 60).toFixed(2).replace(".", ",");
  const tempoImprH = Math.max(0, (plano.tempoMinAplicado - acertoMin) / 60)
    .toFixed(2)
    .replace(".", ",");

  const pesoKg =
    sub && sub.gramatura_g > 0 && plano.metrosQuadradosTotais > 0
      ? ((plano.metrosQuadradosTotais * sub.gramatura_g) / 1000).toFixed(2).replace(".", ",")
      : "—";

  const qtdMatLabel =
    plano.substratoTipo === "bobina"
      ? `${plano.metrosQuadradosTotais.toFixed(2).replace(".", ",")} m²`
      : `${plano.folhasInteirasEstoque} ${plano.substratoTipo === "chapa" ? "ch" : "fl"}`;

  const bestCost = comparadorRows.length > 0 ? comparadorRows[0]!.planCost : plano.custoTotalPlano;

  return (
    <div className="rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)] overflow-hidden">
      {/* Barra superior compacta com atalhos */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/60 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--crm-text)]">
            Resumo Técnico do Plano ({plano.planoNome})
          </span>
          <span className="rounded bg-[var(--crm-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--crm-accent)]">
            {cores === "sem_impressao" || cores === "0x0" ? "Sem Impressão" : `${cores} • ${densidadeLabelGe(densidade)}`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--crm-text-muted)]">
          <span className="rounded border border-[var(--crm-border)] bg-[var(--crm-surface)] px-1.5 py-0.5">
            F2 Gravar
          </span>
          <span className="rounded border border-[var(--crm-border)] bg-[var(--crm-surface)] px-1.5 py-0.5">
            F5 Cálculos
          </span>
          <span className="rounded border border-[var(--crm-border)] bg-[var(--crm-surface)] px-1.5 py-0.5">
            F7 Acabamentos
          </span>
          <span className="rounded border border-[var(--crm-border)] bg-[var(--crm-surface)] px-1.5 py-0.5">
            F8 Outros Mat.
          </span>
        </div>
      </div>

      {/* Grade técnica 4 colunas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--crm-border)] text-xs">
        {/* Coluna 1: Substrato & Corte */}
        <div className="p-3 space-y-1.5">
          <RowGe label="Material" value={sub?.nome ?? "—"} highlight />
          <RowGe label="Preço Mat." value={pmValor} mono />
          <RowGe label="Form. Mat." value={fmLabel} mono />
          <RowGe label="Form. Máq." value={plano.formatoCorteLabel} mono />
          <RowGe label="Montagem" value={`${plano.pecasPorFolha} pçs/fl`} mono highlight />
          <RowGe label="Sangria / Apara" value={`${sangriaMm}mm • ${aparaPct.toFixed(1).replace(".", ",")}%`} mono />
        </div>

        {/* Coluna 2: Máquina & Impressão */}
        <div className="p-3 space-y-1.5">
          <RowGe label="Máquina" value={plano.machine?.nome ?? "Sem impressão direta"} highlight />
          <RowGe label="Cores / Qualid." value={`${cores} / ${densidadeLabelGe(densidade)}`} />
          <RowGe label="Quebra" value={`${quebraPct.toFixed(2).replace(".", ",")}% (${folhasPerda} fl)`} mono />
          <RowGe label="Impressões" value={`${plano.folhasBrutasMaquina} fls`} mono highlight />
          <RowGe label="Insumo" value={formatBRL(plano.custoImpressaoInsumos)} mono />
          <RowGe label="Substrato" value={formatBRL(plano.custoSubstrato)} mono />
        </div>

        {/* Coluna 3: Tempos & Peso */}
        <div className="p-3 space-y-1.5">
          <RowGe label="T. Acerto" value={`${tempoAcertoH} h`} mono />
          <RowGe label="T. Impr." value={`${tempoImprH} h`} mono />
          <RowGe label="Total Máq." value={`${tempoTotalH} h`} mono highlight />
          <RowGe label="Custo/h" value={formatBRL(plano.custoHoraRkwAplicado)} mono />
          <RowGe label="Qtd. Material" value={qtdMatLabel} mono highlight />
          <RowGe label="Peso Total" value={pesoKg === "—" ? "—" : `${pesoKg} kg`} mono />
        </div>

        {/* Coluna 4: Margens & Taxas */}
        <div className="p-3 space-y-1.5 bg-[var(--crm-surface-muted)]/30">
          <RowGe label="Impostos" value={`${impostosPct.toFixed(1).replace(".", ",")}%`} mono />
          <RowGe label="Taxa Pag." value={`${taxaPagamentoPct.toFixed(1).replace(".", ",")}%`} mono />
          <RowGe label="Margem Alvo" value={`${margemAlvoPct.toFixed(1).replace(".", ",")}%`} mono />
          <RowGe label="Margem Real" value={`${margemRealPct.toFixed(2).replace(".", ",")}%`} mono highlight />
          <RowGe label="Custo Plano" value={formatBRL(plano.custoTotalPlano)} mono highlight />
        </div>
      </div>

      {/* Comparador rápido de máquinas */}
      {comparadorRows.length > 1 && (
        <div className="border-t border-[var(--crm-border)] px-3.5 py-2.5 bg-[var(--crm-surface-muted)]/20">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--crm-text-muted)]">
              Comparador de Máquinas (clique para trocar)
            </span>
            <span className="text-[11px] text-[var(--crm-text-muted)]">
              {comparadorRows.length} compatíveis
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--crm-border)] text-[11px] uppercase text-[var(--crm-text-muted)]">
                  <th className="py-1 pr-2 font-semibold">Máquina</th>
                  <th className="py-1 px-2 font-semibold">Form. Corte</th>
                  <th className="py-1 px-2 font-semibold">Montagem</th>
                  <th className="py-1 px-2 text-right font-semibold">Custo</th>
                  <th className="py-1 pl-2 text-right font-semibold">Dif. Custo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--crm-border)]/50">
                {comparadorRows.slice(0, 5).map((row) => {
                  const diff = Math.max(0, row.planCost - bestCost);
                  return (
                    <tr
                      key={row.maquinaCodigo}
                      onClick={() => onSelectMachine(row.maquinaCodigo)}
                      className={`cursor-pointer transition-colors ${
                        row.selected
                          ? "bg-[var(--crm-accent-soft)]/70 font-semibold text-[var(--crm-text)]"
                          : "hover:bg-[var(--crm-surface-muted)]/60 text-[var(--crm-text-muted)]"
                      }`}
                    >
                      <td className="py-1.5 pr-2">
                        <span className="inline-flex items-center gap-1.5">
                          {row.selected && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--crm-accent)]" />
                          )}
                          {row.machineName}
                          {row.badge === "Menor Custo" && (
                            <span className="rounded bg-[var(--crm-accent)] px-1 py-0.2 text-[9px] font-bold text-[var(--crm-accent-fg)]">
                              Melhor
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-1.5 px-2 font-mono text-[10px]">{row.formatLabel}</td>
                      <td className="py-1.5 px-2 font-mono text-[10px]">{row.nestingText}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{formatBRL(row.planCost)}</td>
                      <td className="py-1.5 pl-2 text-right font-mono">
                        {diff < 0.01 ? "—" : `+${formatBRL(diff)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function RowGe({
  label,
  value,
  mono,
  highlight,
}: {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[var(--crm-text-muted)]">
        {label}
      </span>
      <span
        className={`truncate text-right ${mono ? "font-mono" : ""} ${
          highlight ? "font-bold text-[var(--crm-text)]" : "text-[var(--crm-text)]/90"
        }`}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}
