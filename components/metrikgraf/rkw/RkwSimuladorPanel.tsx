"use client";

import React, { useMemo, useState } from "react";
import { Check, FlaskConical, RotateCcw, Scale } from "lucide-react";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type {
  RkwCentroRecord,
  RkwDespesaRecord,
  RkwMaquinaRecord,
} from "@/lib/metrikgraf/rkw/defaults";
import {
  calcularPesosRateioMultiCriterio,
  DEFAULT_RKW_SIMULACAO_PARAMS,
  simularMapaRkw,
  type RkwSimulacaoParams,
} from "@/lib/metrikgraf/rkw/simulador";

interface RkwSimuladorPanelProps {
  centros: RkwCentroRecord[];
  despesas: RkwDespesaRecord[];
  maquinas: RkwMaquinaRecord[];
  applying?: boolean;
  onApplyCentros?: (centrosAlterados: RkwCentroRecord[]) => Promise<void>;
}

export function RkwSimuladorPanel({
  centros,
  despesas,
  maquinas,
  applying = false,
  onApplyCentros,
}: RkwSimuladorPanelProps) {
  const [params, setParams] = useState<RkwSimulacaoParams>(DEFAULT_RKW_SIMULACAO_PARAMS);

  const sim = useMemo(
    () => simularMapaRkw(centros, despesas, maquinas, params),
    [centros, despesas, maquinas, params],
  );

  const pesos = useMemo(
    () => calcularPesosRateioMultiCriterio(centros, despesas, maquinas),
    [centros, despesas, maquinas],
  );

  const prodCentros = useMemo(
    () => centros.filter((c) => c.ativo && c.tipo_centro === "produtivo"),
    [centros],
  );

  const simCentroById = useMemo(
    () => new Map(sim.centrosSimulados.map((c) => [c.id, c])),
    [sim.centrosSimulados],
  );

  const centrosComMudanca = useMemo(() => {
    return sim.centrosSimulados.filter((sc) => {
      const orig = centros.find((c) => c.id === sc.id);
      if (!orig) return false;
      return (
        Math.abs(orig.horas_disponiveis_mes - sc.horas_disponiveis_mes) > 0.05 ||
        Math.abs(orig.eficiencia_operacional_pct - sc.eficiencia_operacional_pct) > 0.05
      );
    });
  }, [centros, sim.centrosSimulados]);

  const setCentroOverride = (
    ccId: string,
    patch: Partial<NonNullable<RkwSimulacaoParams["overridesPorCentro"][string]>>,
  ) => {
    setParams((prev) => ({
      ...prev,
      overridesPorCentro: {
        ...prev.overridesPorCentro,
        [ccId]: {
          ...prev.overridesPorCentro[ccId],
          ...patch,
        },
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* SIMULADOR DE MAPA RKW (RKW-CCSim) */}
      <section
        className="rounded-2xl border p-5 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <FlaskConical className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              Simulador de Mapa RKW (Teste de Turnos, Eficiência e Custos — Sem Alterar o Oficial)
            </h2>
            <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
              Simule impacto no R$/hora antes de aplicar ao parque de máquinas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setParams(DEFAULT_RKW_SIMULACAO_PARAMS)}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text)",
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resetar
            </button>
            {onApplyCentros && centrosComMudanca.length > 0 && (
              <button
                type="button"
                disabled={applying}
                onClick={() => void onApplyCentros(centrosComMudanca)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
              >
                <Check className="h-3.5 w-3.5" />
                {applying
                  ? "Aplicando..."
                  : `Aplicar Horas/Eficiência (${centrosComMudanca.length} CCs) ao RKW Oficial`}
              </button>
            )}
          </div>
        </div>

        {/* Controles Globais de Simulação */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              Turnos (Multiplicador de Horas)
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 1.5, 2].map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, multiplicadorTurnos: mult }))}
                  className="rounded-md border px-2 py-1 font-mono text-[11px] font-bold"
                  style={{
                    backgroundColor:
                      params.multiplicadorTurnos === mult ? "var(--crm-accent)" : "var(--crm-surface)",
                    borderColor:
                      params.multiplicadorTurnos === mult ? "var(--crm-accent)" : "var(--crm-border)",
                    color:
                      params.multiplicadorTurnos === mult ? "var(--crm-accent-fg)" : "var(--crm-text)",
                  }}
                >
                  {mult}×
                </button>
              ))}
              <input
                type="number"
                step="0.1"
                min={0.25}
                max={4}
                value={params.multiplicadorTurnos}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v) && v >= 0.25) {
                    setParams((p) => ({ ...p, multiplicadorTurnos: v }));
                  }
                }}
                className="h-7 w-16 rounded-md border px-1.5 text-right font-mono text-xs font-bold outline-hidden"
                style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
              />
            </div>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              Ajuste Eficiência Global (p.p.)
            </label>
            <input
              type="number"
              step="1"
              min={-50}
              max={50}
              value={params.deltaEficienciaPct}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setParams((p) => ({ ...p, deltaEficienciaPct: Number.isFinite(v) ? v : 0 }));
              }}
              className="h-8 w-full rounded-md border px-2 font-mono text-xs font-bold outline-hidden"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            />
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              Reajuste Global Despesas (%)
            </label>
            <input
              type="number"
              step="1"
              min={-80}
              max={200}
              value={params.variacaoDespesasGlobalPct}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setParams((p) => ({
                  ...p,
                  variacaoDespesasGlobalPct: Number.isFinite(v) ? v : 0,
                }));
              }}
              className="h-8 w-full rounded-md border px-2 font-mono text-xs font-bold outline-hidden"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            />
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              Despesa Extra / Economia (R$/mês)
            </label>
            <input
              type="number"
              step="100"
              value={params.despesaExtraGlobalMensal}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setParams((p) => ({
                  ...p,
                  despesaExtraGlobalMensal: Number.isFinite(v) ? v : 0,
                }));
              }}
              className="h-8 w-full rounded-md border px-2 font-mono text-xs font-bold outline-hidden"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            />
          </div>
        </div>

        {/* KPIs Comparativos Atual × Simulado */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <div className="text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              Despesa Mensal Total
            </div>
            <div className="mt-0.5 flex items-baseline justify-between font-mono">
              <span className="text-muted-foreground">{formatBRL(sim.totalDespesasAtual)}</span>
              <span className="text-sm font-extrabold">{formatBRL(sim.totalDespesasSimulado)}</span>
            </div>
          </div>
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <div className="text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              Horas Produtivas / Mês
            </div>
            <div className="mt-0.5 flex items-baseline justify-between font-mono">
              <span className="text-muted-foreground">{formatNumberBR(sim.totalHorasAtual, 0, 1)} h</span>
              <span className="text-sm font-extrabold">{formatNumberBR(sim.totalHorasSimulado, 0, 1)} h</span>
            </div>
          </div>
          <div
            className="rounded-xl border px-3.5 py-2.5 text-xs"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          >
            <div className="text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              Custo-Hora Médio do Parque
            </div>
            <div className="mt-0.5 flex items-baseline justify-between font-mono">
              <span className="text-muted-foreground">{formatBRL(sim.custoMedioAtual)}/h</span>
              <span className="text-sm font-extrabold text-info-fg">{formatBRL(sim.custoMedioSimulado)}/h</span>
            </div>
          </div>
        </div>

        {/* Grade Atual × Simulado por CC */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="border-b text-[10px] font-bold uppercase tracking-wider"
                style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
              >
                <th className="py-2 pr-2">Centro de Custo</th>
                <th className="w-24 px-2 py-2 text-right">H. Disp. Sim.</th>
                <th className="w-20 px-2 py-2 text-right">Efic. %</th>
                <th className="w-28 px-2 py-2 text-right">Extra CC (R$)</th>
                <th className="px-2 py-2 text-right">R$/h Atual</th>
                <th className="px-2 py-2 text-right">R$/h Simulado</th>
                <th className="py-2 pl-2 text-right">Variação</th>
              </tr>
            </thead>
            <tbody>
              {sim.rows.map((row) => {
                const sc = simCentroById.get(row.centroId);
                const orig = prodCentros.find((c) => c.id === row.centroId);
                const ov = params.overridesPorCentro[row.centroId];
                const isCheaper = row.diferencaReais < -0.01;
                const isExpensive = row.diferencaReais > 0.01;
                return (
                  <tr
                    key={row.centroId}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--crm-border)" }}
                  >
                    <td className="py-2 pr-2 font-semibold">
                      <span className="font-mono">{row.codigo}</span> • {row.nome}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        min={1}
                        value={ov?.horasDisponiveisMes ?? sc?.horas_disponiveis_mes ?? orig?.horas_disponiveis_mes ?? 176}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setCentroOverride(row.centroId, {
                            horasDisponiveisMes: Number.isFinite(v) && v >= 1 ? v : undefined,
                          });
                        }}
                        className="h-7 w-20 rounded-md border px-1.5 text-right font-mono text-xs outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        step="1"
                        min={10}
                        max={100}
                        value={ov?.eficienciaOperacionalPct ?? sc?.eficiencia_operacional_pct ?? orig?.eficiencia_operacional_pct ?? 80}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setCentroOverride(row.centroId, {
                            eficienciaOperacionalPct: Number.isFinite(v) ? v : undefined,
                          });
                        }}
                        className="h-7 w-16 rounded-md border px-1.5 text-right font-mono text-xs outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        step="50"
                        value={ov?.despesaExtraMensal ?? 0}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          setCentroOverride(row.centroId, {
                            despesaExtraMensal: Number.isFinite(v) ? v : 0,
                          });
                        }}
                        className="h-7 w-24 rounded-md border px-1.5 text-right font-mono text-xs outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono text-muted-foreground">
                      {formatBRL(row.custoHoraAtual)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-extrabold">
                      {formatBRL(row.custoHoraSimulado)}
                    </td>
                    <td
                      className={`py-2 pl-2 text-right font-mono font-bold ${
                        isCheaper ? "text-success-fg" : isExpensive ? "text-error-fg" : "text-text-subtle"
                      }`}
                    >
                      {row.diferencaReais >= 0 ? "+" : ""}
                      {formatBRL(row.diferencaReais)} ({row.variacaoPct >= 0 ? "+" : ""}
                      {formatNumberBR(row.variacaoPct, 1, 1)}%)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* MATRIZ DE RATEIO MULTI-CRITÉRIO POR CC */}
      <section
        className="rounded-2xl border p-5 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="mb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Scale className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            Matriz de Critérios de Rateio Multi-Critério por Centro de Custo
          </h2>
          <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
            Participação percentual de cada setor produtivo nos 5 critérios de absorção das despesas indiretas.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="border-b text-[10px] font-bold uppercase tracking-wider"
                style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
              >
                <th className="py-2 pr-2">Setor Produtivo</th>
                <th className="px-2 py-2 text-right">Área m² (%)</th>
                <th className="px-2 py-2 text-right">Energia kWh (%)</th>
                <th className="px-2 py-2 text-right">Func. (%)</th>
                <th className="px-2 py-2 text-right">Horas Prod. (%)</th>
                <th className="px-2 py-2 text-right">Peso Dir. (%)</th>
                <th className="px-2 py-2 text-right">Direto (R$)</th>
                <th className="px-2 py-2 text-right">Indireto (R$)</th>
                <th className="py-2 pl-2 text-right">R$/h Real</th>
              </tr>
            </thead>
            <tbody>
              {pesos.map((p) => (
                <tr
                  key={p.centroId}
                  className="border-b last:border-b-0"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  <td className="py-2 pr-2 font-semibold">
                    <span className="font-mono">{p.codigo}</span> • {p.nome}
                  </td>
                  <td className="px-2 py-2 text-right font-mono">
                    {formatNumberBR(p.areaM2, 0, 1)} <span className="text-text-subtle">({p.areaPct}%)</span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">
                    {formatNumberBR(p.kwh, 0, 1)} <span className="text-text-subtle">({p.kwhPct}%)</span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">
                    {p.funcionarios} <span className="text-text-subtle">({p.funcionariosPct}%)</span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">
                    {formatNumberBR(p.horasProdutivas, 0, 1)}h{" "}
                    <span className="text-text-subtle">({p.horasPct}%)</span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">
                    {formatNumberBR(p.pesoIndireto, 0, 1)} <span className="text-text-subtle">({p.pesoPct}%)</span>
                  </td>
                  <td className="px-2 py-2 text-right font-mono">{formatBRL(p.custoDiretoMensal)}</td>
                  <td className="px-2 py-2 text-right font-mono">{formatBRL(p.custoIndiretoRateado)}</td>
                  <td className="py-2 pl-2 text-right font-mono font-extrabold">
                    {formatBRL(p.custoHoraReal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
