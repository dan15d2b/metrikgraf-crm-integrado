"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Calculator,
  Check,
  Droplets,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Wrench,
  Zap,
} from "lucide-react";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import { resolveMachineFamily } from "@/lib/metrikgraf/catalog/categories";
import {
  applyCalculatedCostToMachine,
  calculateLaserMachineCost,
  calculatePlotterMachineCost,
  inferCostInputFromMachine,
  MACHINE_COST_PRESETS,
  type LaserCostInput,
  type LaserWearPart,
  type MachineCostCalculatorInput,
  type MachineCostKind,
  type PlotterCostInput,
  type PlotterWearPart,
} from "@/lib/metrikgraf/cadastros/machineCostCalculator";
import type { MachineRecord } from "./types";

interface CalculadoraCustoMaquinaProps {
  /** Lista de máquinas cadastradas (usada no modo aba independente) */
  machines?: MachineRecord[];
  /** Quando aberta de dentro da FichaMaquina, já vem vinculada à máquina ativa */
  boundMachine?: MachineRecord | null;
  saving?: boolean;
  /** Callback ao aplicar na máquina vinculada (FichaMaquina) ou salvar no servidor (aba) */
  onApplyToMachine: (updatedMachine: MachineRecord) => Promise<void> | void;
}

function numVal(v: string): number {
  const cleaned = v.replace(",", ".").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function CalculadoraCustoMaquina({
  machines = [],
  boundMachine = null,
  saving = false,
  onApplyToMachine,
}: CalculadoraCustoMaquinaProps) {
  const [selectedMachineId, setSelectedMachineId] = useState<string>(boundMachine?.id ?? "");
  const [input, setInput] = useState<MachineCostCalculatorInput>(() =>
    inferCostInputFromMachine(boundMachine),
  );
  const [appliedFlash, setAppliedFlash] = useState(false);

  const printableMachines = useMemo(
    () =>
      machines.filter((m) => {
        const fam = resolveMachineFamily(m.categoria);
        return m.ativo !== false && (fam === "digital_folha" || fam === "grande_formato");
      }),
    [machines],
  );

  const targetMachine = useMemo(
    () =>
      boundMachine ??
      printableMachines.find((m) => m.id === selectedMachineId) ??
      null,
    [boundMachine, printableMachines, selectedMachineId],
  );

  const handleSelectMachine = (machId: string) => {
    setSelectedMachineId(machId);
    const m = printableMachines.find((item) => item.id === machId) ?? null;
    if (m) {
      setInput(inferCostInputFromMachine(m));
    }
  };

  const handleSwitchKind = (kind: MachineCostKind) => {
    if (kind === input.kind) return;
    const preset = MACHINE_COST_PRESETS.find((p) => p.kind === kind);
    if (preset) {
      setInput(structuredClone(preset.input));
    }
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = MACHINE_COST_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setInput(structuredClone(preset.input));
    }
  };

  const laserResult = useMemo(
    () => (input.kind === "laser_digital" ? calculateLaserMachineCost(input) : null),
    [input],
  );
  const plotterResult = useMemo(
    () => (input.kind === "plotter_grande_formato" ? calculatePlotterMachineCost(input) : null),
    [input],
  );

  const presetsForKind = useMemo(
    () => MACHINE_COST_PRESETS.filter((p) => p.kind === input.kind),
    [input.kind],
  );

  const handleApply = async () => {
    if (!targetMachine) return;
    const updated = applyCalculatedCostToMachine(targetMachine, input);
    await onApplyToMachine(updated);
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 2200);
  };

  const labelCls = "mb-1 block text-xs font-semibold text-foreground";
  const inputCls =
    "h-9 w-full rounded-lg border border-border-strong bg-surface px-2.5 font-mono text-xs font-semibold text-foreground outline-hidden focus:border-primary focus:ring-1 focus:ring-sky-500";
  const cardCls = "rounded-xl border border-border bg-surface p-4 shadow-2xs space-y-3";

  return (
    <div className="space-y-4 text-foreground">
      {/* CABEÇALHO E SELEÇÃO DE MODO / MÁQUINA */}
      <div className="rounded-xl border border-border bg-gradient-to-r from-slate-50 to-sky-50/60 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-white">
                <Calculator className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Calculadora Real de Custo Operacional (Clique / m²)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Soma tinta ou toner por cobertura real + peças de troca periódica + limpeza + energia para achar o custo verdadeiro da máquina.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface p-1">
            <button
              type="button"
              onClick={() => handleSwitchKind("plotter_grande_formato")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                input.kind === "plotter_grande_formato"
                  ? "bg-sky-700 text-white shadow-2xs"
                  : "text-muted-foreground hover:bg-surface-elevated"
              }`}
            >
              <Droplets className="h-3.5 w-3.5" />
              Plotter Grande Formato (R$/m²)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchKind("laser_digital")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                input.kind === "laser_digital"
                  ? "bg-sky-700 text-white shadow-2xs"
                  : "text-muted-foreground hover:bg-surface-elevated"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              Impressora Laser / Digital (R$/Clique)
            </button>
          </div>
        </div>

        {/* Linha de Vínculo com Máquina + Benchmark de Mercado */}
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-border pt-3 md:grid-cols-2">
          {!boundMachine && (
            <div>
              <label className={labelCls}>Vincular a uma máquina cadastrada (opcional)</label>
              <SearchableSelect
                value={selectedMachineId}
                onChange={handleSelectMachine}
                allowClear
                clearLabel="Simulação livre (sem vínculo)"
                placeholder="Escolha a máquina para aplicar os custos..."
                searchPlaceholder="Digite o nome da impressora ou plotter..."
                options={printableMachines.map((m) => ({
                  value: m.id,
                  label: m.nome,
                  group: resolveMachineFamily(m.categoria) === "digital_folha" ? "Laser / Digital" : "Plotter / Grande Formato",
                  rightText: `${m.velocidade_nominal} ${m.unidade_velocidade}`,
                  searchText: `${m.nome} ${m.fabricante ?? ""} ${m.modelo ?? ""}`,
                }))}
                triggerClassName="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-3 text-left text-xs font-semibold text-foreground outline-hidden hover:border-sky-500"
                triggerStyle={{}}
              />
            </div>
          )}

          <div className={boundMachine ? "md:col-span-2" : ""}>
            <label className={labelCls}>
              Carregar Referência de Mercado (valores aproximados editáveis)
            </label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SearchableSelect
                  value={input.presetId ?? ""}
                  onChange={handleLoadPreset}
                  placeholder="Selecionar modelo de referência..."
                  searchPlaceholder="Ex: Konica, Xerox, Mimaki, i3200, UV..."
                  options={presetsForKind.map((p) => ({
                    value: p.id,
                    label: p.nome,
                    subtitle: p.subtitulo,
                    searchText: `${p.nome} ${p.subtitulo}`,
                  }))}
                  triggerClassName="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-3 text-left text-xs font-semibold text-foreground outline-hidden hover:border-sky-500"
                  triggerStyle={{}}
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  setInput(
                    boundMachine
                      ? inferCostInputFromMachine(boundMachine)
                      : structuredClone(presetsForKind[0]!.input),
                  )
                }
                title="Restaurar referência inicial"
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground hover:bg-surface-elevated"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resetar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CORPO PRINCIPAL: FORMULÁRIOS À ESQUERDA + RESULTADO AO VIVO À DIREITA */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
        {/* COLUNA ESQUERDA: INPUTS */}
        <div className="space-y-4">
          {input.kind === "laser_digital" ? (
            <LaserInputsSection
              input={input}
              onChange={setInput}
              cardCls={cardCls}
              labelCls={labelCls}
              inputCls={inputCls}
            />
          ) : (
            <PlotterInputsSection
              input={input}
              onChange={setInput}
              cardCls={cardCls}
              labelCls={labelCls}
              inputCls={inputCls}
            />
          )}
        </div>

        {/* COLUNA DIREITA: RESULTADOS E APLICAÇÃO */}
        <div className="space-y-4">
          <div className="sticky top-4 space-y-4">
            {laserResult && input.kind === "laser_digital" && (
              <div className="rounded-xl border border-info/30 bg-surface p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Custo Real por Clique</h3>
                    <p className="text-xs text-muted-foreground">
                      Toner ({input.perdaSetupCalibracaoPct}% setup) + Peças (
                      {formatBRL(laserResult.pecasCorPorA4Brl).replace("R$", "R$ ")} / A4) + Energia
                    </p>
                  </div>
                  <span className="rounded-full bg-info-bg px-2.5 py-1 font-mono text-xs font-bold text-info-fg">
                    Deprec: {formatBRL(laserResult.depreciacaoHoraBrl)}/h
                  </span>
                </div>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-border bg-surface-elevated text-[11px] font-bold text-foreground">
                        <th className="px-2.5 py-2 text-left">Cobertura / Modo</th>
                        <th className="px-2 py-2 text-right">Toner</th>
                        <th className="px-2 py-2 text-right">Peças+En.</th>
                        <th className="px-2.5 py-2 text-right text-info-fg">Real A4</th>
                        <th className="px-2.5 py-2 text-right text-success-fg">Real SRA3/A3</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border font-mono">
                      {laserResult.faixas.map((f) => (
                        <tr key={f.id} className={f.id === "cor_media" ? "bg-info-bg font-semibold" : ""}>
                          <td className="px-2.5 py-2 font-sans text-xs text-foreground">
                            {f.label} <span className="text-text-subtle">({f.coberturaPct}%)</span>
                          </td>
                          <td className="px-2 py-2 text-right text-foreground">
                            {formatNumberBR(f.tonerA4Brl, 3)}
                          </td>
                          <td className="px-2 py-2 text-right text-foreground">
                            {formatNumberBR(f.pecasA4Brl + f.energiaA4Brl, 3)}
                          </td>
                          <td className="px-2.5 py-2 text-right font-bold text-info-fg">
                            R$ {formatNumberBR(f.totalA4Brl, 2)}
                          </td>
                          <td className="px-2.5 py-2 text-right font-bold text-success-fg">
                            R$ {formatNumberBR(f.totalA3Brl, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-surface-elevated p-2.5 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={input.incluirDepreciacaoNoClique}
                    onChange={(e) =>
                      setInput({ ...input, incluirDepreciacaoNoClique: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-sky-700"
                  />
                  <span>
                    <strong>Incluir depreciação no valor do clique</strong>{" "}
                    <span className="text-muted-foreground">
                      (+R$ {formatNumberBR(laserResult.depreciacaoPorA4Brl, 3)}/A4). Deixe desmarcado se você já soma depreciação no Custo-Hora RKW.
                    </span>
                    {input.incluirDepreciacaoNoClique && (
                      <span className="mt-1 block font-medium text-amber-700 dark:text-amber-300">
                        Trava anti-duplicidade ativa: ao aplicar na máquina, a depreciação/hora no RKW será zerada automaticamente para não cobrar em dobro.
                      </span>
                    )}
                  </span>
                </label>
              </div>
            )}

            {plotterResult && input.kind === "plotter_grande_formato" && (
              <div className="rounded-xl border border-info/30 bg-surface p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Custo Real por m² ({input.tecnologiaTinta})</h3>
                    <p className="text-xs text-muted-foreground">
                      Cabeça + Peças: <strong>R$ {formatNumberBR(plotterResult.cabecasEPecasM2Brl, 2)}/m²</strong> · Limpeza: R$ {formatNumberBR(plotterResult.limpezaM2Brl, 2)}/m²
                    </p>
                  </div>
                  <span className="rounded-full bg-info-bg px-2.5 py-1 font-mono text-xs font-bold text-info-fg">
                    Deprec: {formatBRL(plotterResult.depreciacaoHoraBrl)}/h
                  </span>
                </div>

                {/* Cards principais por passada */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {plotterResult.modos.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg border p-3 ${
                        m.id === "6p"
                          ? "border-sky-400 bg-info-bg ring-1 ring-sky-200"
                          : "border-border bg-surface-elevated"
                      }`}
                    >
                      <div className="text-[11px] font-bold uppercase text-muted-foreground">{m.label}</div>
                      <div className="mt-1 font-mono text-xl font-extrabold text-foreground">
                        R$ {formatNumberBR(m.totalM2Brl, 2)}
                        <span className="text-xs font-normal text-muted-foreground">/m²</span>
                      </div>
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-muted-foreground">
                        <div className="flex justify-between">
                          <span>Tinta ({formatNumberBR(m.mlPorM2ComPurga, 1)} ml):</span>
                          <span className="font-mono font-semibold">R$ {formatNumberBR(m.tintaM2Brl, 2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Cabeça + Peças:</span>
                          <span className="font-mono font-semibold">R$ {formatNumberBR(m.cabecasEPecasM2Brl, 2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Limpeza + Energ.:</span>
                          <span className="font-mono font-semibold">
                            R$ {formatNumberBR(m.limpezaM2Brl + m.energiaM2Brl, 2)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-border pt-1 text-muted-foreground">
                          <span>Rend. real:</span>
                          <span className="font-mono">{formatNumberBR(m.rendimentoEfetivoM2PorLitro, 0)} m²/L</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {input.usaTintaBranca && (
                  <div className="flex items-center justify-between rounded-lg border border-warning/30 bg-warning-bg px-3 py-2 text-xs text-warning-fg">
                    <span>Adicional de Tinta Branca ({input.mlBrancoPorM2} ml/m² + purga):</span>
                    <span className="font-mono font-bold">
                      + R$ {formatNumberBR(plotterResult.adicionalBrancoM2Brl, 2)} / m²
                    </span>
                  </div>
                )}

                {/* Detalhe por peça amortizada */}
                <div className="rounded-lg border border-border bg-surface-elevated p-2.5">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Amortização das Peças Periódicas (base {formatNumberBR(input.metrosQuadradosMes, 0)} m²/mês)
                  </div>
                  <div className="space-y-1 text-xs">
                    {plotterResult.detalhePecas.map((d) => (
                      <div key={d.id} className="flex items-center justify-between text-foreground">
                        <span className="truncate pr-2">{d.nome}</span>
                        <span className="shrink-0 font-mono text-[11.5px] font-semibold">
                          R$ {formatNumberBR(d.custoPorM2Brl, 2)}/m²{" "}
                          <span className="font-normal text-text-subtle">
                            ({formatBRL(d.custoTotalTrocaBrl)} / {formatNumberBR(d.vidaUtilM2Equivalente, 0)}m²)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-border bg-surface-elevated p-2.5 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={input.incluirDepreciacaoNoM2}
                    onChange={(e) =>
                      setInput({ ...input, incluirDepreciacaoNoM2: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-sky-700"
                  />
                  <span>
                    <strong>Incluir depreciação no R$/m²</strong>{" "}
                    <span className="text-muted-foreground">
                      (+R$ {formatNumberBR(plotterResult.depreciacaoM2Brl, 2)}/m²). Desmarcado por padrão para não duplicar com o Custo-Hora RKW.
                    </span>
                    {input.incluirDepreciacaoNoM2 && (
                      <span className="mt-1 block font-medium text-amber-700 dark:text-amber-300">
                        Trava anti-duplicidade ativa: ao aplicar na máquina, a depreciação/hora no RKW será zerada automaticamente para não cobrar em dobro.
                      </span>
                    )}
                  </span>
                </label>
              </div>
            )}

            {/* BOX DE APLICAÇÃO NA MÁQUINA */}
            <div className="rounded-xl border border-success/30 bg-emerald-50/60 p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-emerald-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-success-fg" />
                <span>
                  Valores são estimativas operacionais. Ao aplicar, atualizamos os custos por clique/m², densidades e histórico desta máquina para usar nos orçamentos.
                </span>
              </div>

              {targetMachine ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleApply()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {appliedFlash ? <Check className="h-4 w-4" /> : <Calculator className="h-4 w-4" />}
                  {saving
                    ? "Salvando na máquina..."
                    : appliedFlash
                      ? `Aplicado em ${targetMachine.nome}!`
                      : boundMachine
                        ? `Aplicar Custo Real em "${targetMachine.nome}"`
                        : `Aplicar e Salvar em "${targetMachine.nome}"`}
                </button>
              ) : (
                <div className="rounded-lg border border-warning/40 bg-warning-bg px-3 py-2 text-xs font-medium text-warning-fg">
                  Selecione uma máquina cadastrada acima para gravar estes custos reais nela.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LaserInputsSection({
  input,
  onChange,
  cardCls,
  labelCls,
  inputCls,
}: {
  input: LaserCostInput;
  onChange: (next: LaserCostInput) => void;
  cardCls: string;
  labelCls: string;
  inputCls: string;
}) {
  const updatePart = (idx: number, patch: Partial<LaserWearPart>) => {
    const next = input.pecas.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ ...input, pecas: next });
  };

  return (
    <>
      <div className={cardCls}>
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Printer className="h-4 w-4 text-info-fg" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
            1. Toner & Rendimento por Cobertura Real
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Toner Preto K (R$)</label>
            <input
              type="number"
              step="10"
              value={input.precoTonerPretoBrl}
              onChange={(e) => onChange({ ...input, precoTonerPretoBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Rend. K a 5% (págs A4)</label>
            <input
              type="number"
              step="1000"
              value={input.rendimentoTonerPreto5Pct}
              onChange={(e) => onChange({ ...input, rendimentoTonerPreto5Pct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Perda Setup/Calib. (%)</label>
            <input
              type="number"
              step="1"
              value={input.perdaSetupCalibracaoPct}
              onChange={(e) => onChange({ ...input, perdaSetupCalibracaoPct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Kit Toner CMY (R$ 3 cores)</label>
            <input
              type="number"
              step="50"
              value={input.precoKitTonerCmyBrl}
              onChange={(e) => onChange({ ...input, precoKitTonerCmyBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Rend. Médio CMY a 5%</label>
            <input
              type="number"
              step="1000"
              value={input.rendimentoTonerCmy5Pct}
              onChange={(e) => onChange({ ...input, rendimentoTonerCmy5Pct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Fator A3/SRA3 (Peças)</label>
            <input
              type="number"
              step="0.05"
              value={input.fatorA3SobreA4Pecas}
              onChange={(e) => onChange({ ...input, fatorA3SobreA4Pecas: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-border pt-2 sm:grid-cols-5">
          <div>
            <label className={labelCls}>Cob. P&B (%)</label>
            <input
              type="number"
              value={input.coberturaPbPct}
              onChange={(e) => onChange({ ...input, coberturaPbPct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Cob. Leve (%)</label>
            <input
              type="number"
              value={input.coberturaCorLevePct}
              onChange={(e) => onChange({ ...input, coberturaCorLevePct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Cob. Média (%)</label>
            <input
              type="number"
              value={input.coberturaCorMediaPct}
              onChange={(e) => onChange({ ...input, coberturaCorMediaPct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Cob. Pesada (%)</label>
            <input
              type="number"
              value={input.coberturaCorPesadaPct}
              onChange={(e) => onChange({ ...input, coberturaCorPesadaPct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Cob. Chapado (%)</label>
            <input
              type="number"
              value={input.coberturaCorChapadoPct}
              onChange={(e) => onChange({ ...input, coberturaCorChapadoPct: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-warning-fg" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              2. Peças de Troca Periódica (Cilindros, Revelador, Fusor, Belt)
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...input,
                pecas: [
                  ...input.pecas,
                  {
                    id: `peca_${Date.now()}`,
                    nome: "Nova peça de desgaste",
                    custoBrl: 500,
                    vidaUtilPaginasA4: 100000,
                    aplicaPb: true,
                    aplicaColor: true,
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-info/35 bg-info-bg px-2.5 py-1 text-xs font-semibold text-info-fg hover:bg-info-bg"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar Peça
          </button>
        </div>
        <div className="space-y-2">
          {input.pecas.map((p, idx) => (
            <div
              key={p.id}
              className="grid grid-cols-12 items-center gap-2 rounded-lg border border-border bg-surface-elevated p-2"
            >
              <div className="col-span-12 sm:col-span-5">
                <input
                  type="text"
                  value={p.nome}
                  onChange={(e) => updatePart(idx, { nome: e.target.value })}
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-xs font-medium outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-5 sm:col-span-2">
                <input
                  type="number"
                  step="50"
                  title="Custo da peça/kit (R$)"
                  value={p.custoBrl}
                  onChange={(e) => updatePart(idx, { custoBrl: numVal(e.target.value) })}
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-right font-mono text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-5 sm:col-span-3">
                <input
                  type="number"
                  step="5000"
                  title="Vida útil estimada (páginas A4)"
                  value={p.vidaUtilPaginasA4}
                  onChange={(e) =>
                    updatePart(idx, { vidaUtilPaginasA4: Math.max(100, numVal(e.target.value)) })
                  }
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-right font-mono text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1">
                <label className="text-[10.5px] font-semibold text-muted-foreground" title="Entra no P&B?">
                  <input
                    type="checkbox"
                    checked={p.aplicaPb}
                    onChange={(e) => updatePart(idx, { aplicaPb: e.target.checked })}
                    className="mr-0.5 align-middle"
                  />
                  P&B
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...input, pecas: input.pecas.filter((_, i) => i !== idx) })
                  }
                  className="rounded-md p-1 text-text-subtle hover:bg-error-bg hover:text-error-fg"
                  title="Remover peça"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Zap className="h-4 w-4 text-success-fg" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
            3. Operação, Energia & Depreciação
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Volume Mensal (págs A4)</label>
            <input
              type="number"
              step="1000"
              value={input.paginasA4Mes}
              onChange={(e) => onChange({ ...input, paginasA4Mes: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Velocidade (A4 / hora)</label>
            <input
              type="number"
              step="100"
              value={input.velocidadeA4Hora}
              onChange={(e) => onChange({ ...input, velocidadeA4Hora: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Preventiva / Mês (R$)</label>
            <input
              type="number"
              step="50"
              value={input.manutencaoPreventivaMesBrl}
              onChange={(e) =>
                onChange({ ...input, manutencaoPreventivaMesBrl: numVal(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Consumo (kW)</label>
            <input
              type="number"
              step="0.1"
              value={input.consumoKwOperacao}
              onChange={(e) => onChange({ ...input, consumoKwOperacao: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tarifa Energia (R$/kWh)</label>
            <input
              type="number"
              step="0.05"
              value={input.tarifaKwhBrl}
              onChange={(e) => onChange({ ...input, tarifaKwhBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Valor Equipamento (R$)</label>
            <input
              type="number"
              step="5000"
              value={input.valorEquipamentoBrl}
              onChange={(e) => onChange({ ...input, valorEquipamentoBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function PlotterInputsSection({
  input,
  onChange,
  cardCls,
  labelCls,
  inputCls,
}: {
  input: PlotterCostInput;
  onChange: (next: PlotterCostInput) => void;
  cardCls: string;
  labelCls: string;
  inputCls: string;
}) {
  const updatePart = (idx: number, patch: Partial<PlotterWearPart>) => {
    const next = input.pecas.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    onChange({ ...input, pecas: next });
  };

  return (
    <>
      <div className={cardCls}>
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Droplets className="h-4 w-4 text-info-fg" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
            1. Tinta, Consumo por Passada & Purga / Limpeza
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Tinta CMYK (R$ / Litro)</label>
            <input
              type="number"
              step="10"
              value={input.precoTintaCmykLitroBrl}
              onChange={(e) =>
                onChange({ ...input, precoTintaCmykLitroBrl: numVal(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Perda Purga / Head Clean (%)</label>
            <input
              type="number"
              step="1"
              value={input.perdaPurgaLimpezaPct}
              onChange={(e) =>
                onChange({ ...input, perdaPurgaLimpezaPct: numVal(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Flush / Limpeza (R$/mês)</label>
            <input
              type="number"
              step="10"
              value={input.solucaoLimpezaMesBrl}
              onChange={(e) =>
                onChange({ ...input, solucaoLimpezaMesBrl: numVal(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>4 Passadas (ml/m²)</label>
            <input
              type="number"
              step="0.5"
              value={input.mlPorM2Producao}
              onChange={(e) => onChange({ ...input, mlPorM2Producao: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>6 Passadas (ml/m²)</label>
            <input
              type="number"
              step="0.5"
              value={input.mlPorM2Qualidade}
              onChange={(e) => onChange({ ...input, mlPorM2Qualidade: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>8 Passadas (ml/m²)</label>
            <input
              type="number"
              step="0.5"
              value={input.mlPorM2Alta}
              onChange={(e) => onChange({ ...input, mlPorM2Alta: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Vel. 4p (m²/h)</label>
            <input
              type="number"
              step="1"
              value={input.velocidadeM2hProducao}
              onChange={(e) =>
                onChange({ ...input, velocidadeM2hProducao: Math.max(1, numVal(e.target.value)) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Vel. 6p (m²/h)</label>
            <input
              type="number"
              step="1"
              value={input.velocidadeM2hQualidade}
              onChange={(e) =>
                onChange({ ...input, velocidadeM2hQualidade: Math.max(1, numVal(e.target.value)) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Vel. 8p (m²/h)</label>
            <input
              type="number"
              step="1"
              value={input.velocidadeM2hAlta}
              onChange={(e) =>
                onChange({ ...input, velocidadeM2hAlta: Math.max(1, numVal(e.target.value)) })
              }
              className={inputCls}
            />
          </div>
        </div>

        <div className="border-t border-border pt-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={input.usaTintaBranca}
              onChange={(e) => onChange({ ...input, usaTintaBranca: e.target.checked })}
              className="h-4 w-4 accent-sky-700"
            />
            Equipamento possui Tinta Branca / Verniz (UV ou DTF)
          </label>
          {input.usaTintaBranca && (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tinta Branca (R$ / Litro)</label>
                <input
                  type="number"
                  step="10"
                  value={input.precoTintaBrancaLitroBrl}
                  onChange={(e) =>
                    onChange({ ...input, precoTintaBrancaLitroBrl: numVal(e.target.value) })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Consumo Branco (ml / m²)</label>
                <input
                  type="number"
                  step="0.5"
                  value={input.mlBrancoPorM2}
                  onChange={(e) => onChange({ ...input, mlBrancoPorM2: numVal(e.target.value) })}
                  className={inputCls}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-warning-fg" />
            <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
              2. Cabeça(s) de Impressão & Peças Periódicas (Damper, Cap, Wiper)
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...input,
                pecas: [
                  ...input.pecas,
                  {
                    id: `peca_${Date.now()}`,
                    nome: "Nova peça preventiva",
                    quantidade: 1,
                    custoUnitarioBrl: 150,
                    modoVidaUtil: "meses",
                    vidaUtilValor: 6,
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-info/35 bg-info-bg px-2.5 py-1 text-xs font-semibold text-info-fg hover:bg-info-bg"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar Peça
          </button>
        </div>

        <div className="space-y-2">
          {input.pecas.map((p, idx) => (
            <div
              key={p.id}
              className="grid grid-cols-12 items-center gap-2 rounded-lg border border-border bg-surface-elevated p-2"
            >
              <div className="col-span-12 sm:col-span-4">
                <input
                  type="text"
                  value={p.nome}
                  onChange={(e) => updatePart(idx, { nome: e.target.value })}
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-xs font-medium outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <input
                  type="number"
                  min={1}
                  title="Quantidade"
                  value={p.quantidade}
                  onChange={(e) =>
                    updatePart(idx, { quantidade: Math.max(1, Math.round(numVal(e.target.value))) })
                  }
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-1 text-center font-mono text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <input
                  type="number"
                  step="10"
                  title="Valor unitário (R$)"
                  value={p.custoUnitarioBrl}
                  onChange={(e) => updatePart(idx, { custoUnitarioBrl: numVal(e.target.value) })}
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-right font-mono text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <input
                  type="number"
                  step={p.modoVidaUtil === "m2" ? "500" : "1"}
                  title="Vida útil"
                  value={p.vidaUtilValor}
                  onChange={(e) =>
                    updatePart(idx, { vidaUtilValor: Math.max(1, numVal(e.target.value)) })
                  }
                  className="h-8 w-full rounded-md border border-border-strong bg-surface px-2 text-right font-mono text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="col-span-2 flex items-center justify-end gap-1">
                <select
                  value={p.modoVidaUtil}
                  onChange={(e) =>
                    updatePart(idx, { modoVidaUtil: e.target.value as "m2" | "meses" })
                  }
                  className="h-8 rounded-md border border-border-strong bg-surface px-1 text-[11px] font-semibold outline-hidden"
                >
                  <option value="m2">m²</option>
                  <option value="meses">meses</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...input, pecas: input.pecas.filter((_, i) => i !== idx) })
                  }
                  className="rounded-md p-1 text-text-subtle hover:bg-error-bg hover:text-error-fg"
                  title="Remover peça"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Zap className="h-4 w-4 text-success-fg" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
            3. Volume Mensal, Energia & Depreciação
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Produção Média (m² / mês)</label>
            <input
              type="number"
              step="50"
              value={input.metrosQuadradosMes}
              onChange={(e) =>
                onChange({ ...input, metrosQuadradosMes: Math.max(10, numVal(e.target.value)) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Preventiva / Mês (R$)</label>
            <input
              type="number"
              step="50"
              value={input.manutencaoPreventivaMesBrl}
              onChange={(e) =>
                onChange({ ...input, manutencaoPreventivaMesBrl: numVal(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Consumo Elétrico (kW)</label>
            <input
              type="number"
              step="0.1"
              value={input.consumoKwOperacao}
              onChange={(e) => onChange({ ...input, consumoKwOperacao: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tarifa Energia (R$/kWh)</label>
            <input
              type="number"
              step="0.05"
              value={input.tarifaKwhBrl}
              onChange={(e) => onChange({ ...input, tarifaKwhBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Valor Equipamento (R$)</label>
            <input
              type="number"
              step="5000"
              value={input.valorEquipamentoBrl}
              onChange={(e) => onChange({ ...input, valorEquipamentoBrl: numVal(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Vida Útil (meses)</label>
            <input
              type="number"
              step="6"
              value={input.vidaUtilMeses}
              onChange={(e) =>
                onChange({ ...input, vidaUtilMeses: Math.max(1, numVal(e.target.value)) })
              }
              className={inputCls}
            />
          </div>
        </div>
      </div>
    </>
  );
}
