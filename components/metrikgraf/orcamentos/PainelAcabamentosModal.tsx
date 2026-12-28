"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import type { FinishRecord, MachineRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { GE4_FORMULAS_CATALOGO } from "@/lib/metrikgraf/engine";
import { createFinishDraftFromCadastro } from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  OrcamentoAcabamentoDraft,
  OrcamentoPlanoDraft,
} from "@/lib/metrikgraf/validators/orcamentos";

const CATEGORIAS_PAINEL: Array<{ id: string; label: string; aliases: string[] }> = [
  { id: "todos", label: "Todos", aliases: [] },
  {
    id: "corte_guilhotina",
    label: "Corte / Guilhotina",
    aliases: ["corte_guilhotina", "corte_dobra_vinco", "corte", "guilhotina", "refile"],
  },
  {
    id: "laminacao_bopp",
    label: "Laminação / BOPP",
    aliases: ["laminacao_bopp", "bopp", "laminacao", "laminacao_cv", "verniz", "plastificacao"],
  },
  {
    id: "dobra_vinco_encadernacao",
    label: "Dobra / Vinco / Encad.",
    aliases: [
      "dobra_vinco_encadernacao",
      "corte_dobra_vinco",
      "encadernacao",
      "dobra",
      "vinco",
      "blocagem",
    ],
  },
  {
    id: "plotter_router_laser",
    label: "Plotter / Router / Laser",
    aliases: ["plotter_router_laser", "plotter", "router", "router_cnc", "laser", "recorte"],
  },
  {
    id: "comunicacao_visual",
    label: "Comunicação Visual",
    aliases: [
      "comunicacao_visual",
      "ilhos",
      "acabamento_lona",
      "lona",
      "banner",
      "fachada",
      "cv",
    ],
  },
  {
    id: "instalacao_terceiros",
    label: "Instalação / Terceiros",
    aliases: ["instalacao_terceiros", "instalacao", "terceirizado", "terceiros", "externo"],
  },
];

export function matchesFinishCategory(finish: FinishRecord, selectedCatId: string): boolean {
  if (selectedCatId === "todos") return true;
  const catDef = CATEGORIAS_PAINEL.find((c) => c.id === selectedCatId);
  const finCat = (finish.categoria ?? "").trim().toLowerCase();
  if (!catDef) return finCat === selectedCatId;
  if (catDef.aliases.includes(finCat)) return true;
  // Também casa por subcadeia coerente (ex.: "acabamento_lona" / "laminacao_brilho")
  return catDef.aliases.some((alias) => alias.length >= 4 && finCat.includes(alias));
}

interface PainelAcabamentosModalProps {
  open: boolean;
  onClose: () => void;
  finishes: FinishRecord[];
  machines: MachineRecord[];
  planos: OrcamentoPlanoDraft[];
  initialSearch?: string;
  activePlanoId?: string | null;
  onInclude: (acabamento: OrcamentoAcabamentoDraft) => void;
  onOpenNewFinish?: (initialName?: string) => void;
}

function getFinishParamMeta(finish: FinishRecord): {
  sigla: string;
  cc: string;
  par1Label?: string;
  par1Default?: number;
  par2Label?: string;
  par2Default?: number;
  par3Label?: string;
  par3Default?: number;
  dificuldades?: string[];
} {
  const params = (finish.parametros_json ?? {}) as Record<string, unknown>;
  const cod = (finish.preset_origem_codigo ?? "").toUpperCase();
  const preset = GE4_FORMULAS_CATALOGO.find(
    (p) => cod === `GE-${p.codigoGe}-${p.sigla}` || cod === p.sigla || cod === p.codigoGe,
  );
  return {
    sigla: String(params.sigla ?? preset?.sigla ?? cod.replace(/^GE-\d+-/, "") ?? "ACAB"),
    cc: String(params.cc ?? preset?.centroCustoCodigo ?? ""),
    par1Label: (params.par1_label as string | undefined) ?? preset?.par1Label,
    par1Default: preset?.par1Default,
    par2Label: (params.par2_label as string | undefined) ?? preset?.par2Label,
    par2Default: preset?.par2Default,
    par3Label: (params.par3_label as string | undefined) ?? preset?.par3Label,
    par3Default: preset?.par3Default,
    dificuldades: Array.isArray(params.dificuldades)
      ? (params.dificuldades as string[])
      : undefined,
  };
}

export function PainelAcabamentosModal(props: PainelAcabamentosModalProps) {
  if (!props.open) return null;
  return (
    <PainelAcabamentosModalContent
      key={`${props.activePlanoId ?? ""}|${props.initialSearch ?? ""}`}
      {...props}
    />
  );
}

function PainelAcabamentosModalContent({
  onClose,
  finishes,
  machines,
  planos,
  initialSearch = "",
  activePlanoId = null,
  onInclude,
  onOpenNewFinish,
}: PainelAcabamentosModalProps) {
  const [search, setSearch] = useState(initialSearch);
  const [categoria, setCategoria] = useState("todos");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [planoId, setPlanoId] = useState<string>(activePlanoId ?? "");
  const [par1, setPar1] = useState<string>("");
  const [par2, setPar2] = useState<string>("");
  const [par3, setPar3] = useState<string>("");
  const [dificuldade, setDificuldade] = useState<"facil" | "media" | "dificil">("media");
  const [custoManual, setCustoManual] = useState<string>("");

  const activeFinishes = useMemo(
    () => finishes.filter((f) => f.ativo !== false),
    [finishes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeFinishes.filter((f) => {
      if (!matchesFinishCategory(f, categoria)) return false;
      if (!q) return true;
      const meta = getFinishParamMeta(f);
      return (
        f.nome.toLowerCase().includes(q) ||
        (f.preset_origem_codigo ?? "").toLowerCase().includes(q) ||
        meta.sigla.toLowerCase().includes(q) ||
        f.categoria.toLowerCase().includes(q)
      );
    });
  }, [activeFinishes, categoria, search]);

  const selectedFinish = useMemo(() => {
    if (selectedId) {
      const found = activeFinishes.find((f) => f.id === selectedId);
      if (found) return found;
    }
    return filtered[0] ?? null;
  }, [activeFinishes, filtered, selectedId]);

  const selectedMeta = useMemo(
    () => (selectedFinish ? getFinishParamMeta(selectedFinish) : null),
    [selectedFinish],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSelectRow = (f: FinishRecord) => {
    setSelectedId(f.id);
    const meta = getFinishParamMeta(f);
    setPar1(meta.par1Default !== undefined ? String(meta.par1Default) : "");
    setPar2(meta.par2Default !== undefined ? String(meta.par2Default) : "");
    setPar3(meta.par3Default !== undefined ? String(meta.par3Default) : "");
    setDificuldade("media");
    setCustoManual("");
  };

  const handleConfirm = (finish: FinishRecord, useFinishDefaults = false) => {
    const base = createFinishDraftFromCadastro(finish, machines);
    const meta = getFinishParamMeta(finish);
    const shouldUseDefaults = useFinishDefaults || selectedFinish?.id !== finish.id;
    const parsedPar1 = shouldUseDefaults
      ? (meta.par1Default ?? null)
      : par1.trim() !== ""
        ? Number(par1.replace(",", "."))
        : null;
    const parsedPar2 = shouldUseDefaults
      ? (meta.par2Default ?? null)
      : par2.trim() !== ""
        ? Number(par2.replace(",", "."))
        : null;
    const parsedPar3 = shouldUseDefaults
      ? (meta.par3Default ?? null)
      : par3.trim() !== ""
        ? Number(par3.replace(",", "."))
        : null;
    const parsedManual = shouldUseDefaults
      ? null
      : custoManual.trim() !== ""
        ? Number(custoManual.replace(",", "."))
        : null;

    onInclude({
      ...base,
      planoId: planoId || null,
      par1: parsedPar1 !== null && Number.isFinite(parsedPar1) ? parsedPar1 : null,
      par2: parsedPar2 !== null && Number.isFinite(parsedPar2) ? parsedPar2 : null,
      par3: parsedPar3 !== null && Number.isFinite(parsedPar3) ? parsedPar3 : null,
      dificuldade: meta.dificuldades ? (shouldUseDefaults ? "media" : dificuldade) : null,
      custoManualOverride:
        parsedManual !== null && Number.isFinite(parsedManual) && parsedManual >= 0
          ? parsedManual
          : null,
      incluirCorteEntrada: true,
      incluirRefileFinal: true,
    });
    setCustoManual("");
    onClose();
  };

  return (
    <div
      className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="crm-modal-panel flex h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Topo */}
        <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-4 py-2.5 text-foreground">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">
              Painel Completo de Acabamentos &amp; Processos
            </span>
            <span className="rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {filtered.length} de {activeFinishes.length} cadastrados
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Busca + Categorias */}
        <div className="border-b border-border bg-surface-elevated px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[260px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-subtle" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome ou código (ex.: BOPP, Ilhós, Wire-o, Plotter, Router, Metalon, Instalação...)"
                className="h-8 w-full rounded-md border border-border-strong bg-surface pl-8 pr-3 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-semibold text-muted-foreground">Aplicar no Plano:</label>
              <select
                value={planoId}
                onChange={(e) => setPlanoId(e.target.value)}
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs text-foreground outline-hidden focus:border-primary"
              >
                <option value="">Todos os planos</option>
                {planos.map((pl, idx) => (
                  <option key={pl.id} value={pl.id}>
                    {String(idx + 1).padStart(2, "0")} — {pl.nome}
                  </option>
                ))}
              </select>
            </div>

            {onOpenNewFinish && (
              <button
                type="button"
                onClick={() => {
                  const q = search.trim();
                  onClose();
                  onOpenNewFinish(q);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary bg-primary px-3 text-xs font-bold text-primary-foreground transition hover:bg-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo acabamento
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-1">
            {CATEGORIAS_PAINEL.map((cat) => {
              const active = categoria === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoria(cat.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border-strong bg-surface text-muted-foreground hover:bg-surface-elevated"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Corpo em 2 colunas: Lista Completa | Parâmetros do Processo Selecionado */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1.55fr_1fr]">
          {/* Lista */}
          <div className="overflow-y-auto border-r border-border">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-surface-elevated text-[10.5px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="border-b border-border-strong px-2.5 py-1.5 text-left">Código</th>
                  <th className="border-b border-border-strong px-2.5 py-1.5 text-left">
                    Acabamento / Processo
                  </th>
                  <th className="border-b border-border-strong px-2.5 py-1.5 text-right">RKW/h</th>
                  <th className="border-b border-border-strong px-2.5 py-1.5 text-right">Insumo</th>
                  <th className="w-16 border-b border-border-strong px-2 py-1.5 text-center">Ação</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => {
                  const meta = getFinishParamMeta(f);
                  const isSel = selectedFinish?.id === f.id;
                  return (
                    <tr
                      key={f.id}
                      onClick={() => handleSelectRow(f)}
                      onDoubleClick={() => handleConfirm(f)}
                      className={`cursor-pointer border-b border-border ${
                        isSel ? "bg-info-bg font-semibold text-foreground" : "hover:bg-surface-elevated"
                      }`}
                    >
                      <td className="px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                        {meta.sigla}
                      </td>
                      <td className="px-2.5 py-1.5 text-foreground">{f.nome}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-foreground">
                        {f.custo_hora_rkw > 0 ? `R$ ${f.custo_hora_rkw.toFixed(2)}` : "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono text-[11px] text-foreground">
                        {f.custo_insumo_unitario > 0
                          ? `R$ ${f.custo_insumo_unitario.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="px-2 py-1 text-center">
                        <button
                          type="button"
                          title={`Incluir ${f.nome}`}
                          aria-label={`Incluir ${f.nome}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            // Usa os padrões limpos do acabamento clicado (evita herdar estado velho do item anterior — Bug B4a)
                            handleConfirm(f, selectedFinish?.id !== f.id);
                          }}
                          className="inline-flex h-6 items-center gap-0.5 rounded-md border border-sky-700 bg-sky-600 px-2 text-[11px] font-semibold text-white hover:bg-sky-700"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      Nenhum acabamento encontrado para &ldquo;{search}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Detalhes e Parâmetros do Acabamento Selecionado */}
          <div className="flex flex-col justify-between bg-surface-elevated p-4">
            {selectedFinish && selectedMeta ? (
              <div className="space-y-3">
                <div className="border-b border-border pb-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-info-bg px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-info-fg">
                      {selectedMeta.sigla}
                    </span>
                    {selectedMeta.cc && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        CC {selectedMeta.cc}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1.5 text-sm font-bold text-foreground">{selectedFinish.nome}</h4>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    Unidade: {selectedFinish.unidade_calculo} • Setup:{" "}
                    {selectedFinish.tempo_setup_min} min • Prod.: {selectedFinish.velocidade_hora}/h
                  </p>
                </div>

                {selectedMeta.dificuldades && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-foreground">
                      Dificuldade do Recorte / Processo
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["facil", "media", "dificil"] as const).map((dif) => (
                        <button
                          key={dif}
                          type="button"
                          onClick={() => setDificuldade(dif)}
                          className={`h-7 rounded-md border text-xs font-semibold ${
                            dificuldade === dif
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                          }`}
                        >
                          {dif === "facil" ? "Fácil" : dif === "media" ? "Média" : "Difícil"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedMeta.par1Label && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-foreground">
                      {selectedMeta.par1Label}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={par1}
                      onChange={(e) => setPar1(e.target.value)}
                      placeholder={
                        selectedMeta.par1Default !== undefined
                          ? String(selectedMeta.par1Default)
                          : "0"
                      }
                      className="h-8 w-full rounded-md border border-border-strong bg-surface px-2.5 font-mono text-xs text-foreground outline-hidden focus:border-primary"
                    />
                  </div>
                )}

                {selectedMeta.par2Label && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-foreground">
                      {selectedMeta.par2Label}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={par2}
                      onChange={(e) => setPar2(e.target.value)}
                      placeholder={
                        selectedMeta.par2Default !== undefined
                          ? String(selectedMeta.par2Default)
                          : "0"
                      }
                      className="h-8 w-full rounded-md border border-border-strong bg-surface px-2.5 font-mono text-xs text-foreground outline-hidden focus:border-primary"
                    />
                  </div>
                )}

                {selectedMeta.par3Label && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-foreground">
                      {selectedMeta.par3Label}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={par3}
                      onChange={(e) => setPar3(e.target.value)}
                      placeholder={
                        selectedMeta.par3Default !== undefined
                          ? String(selectedMeta.par3Default)
                          : "0"
                      }
                      className="h-8 w-full rounded-md border border-border-strong bg-surface px-2.5 font-mono text-xs text-foreground outline-hidden focus:border-primary"
                    />
                  </div>
                )}

                <div className="space-y-1 border-t border-border pt-2">
                  <label className="block text-[11px] font-semibold text-foreground">
                    Custo Manual Opcional (deixe vazio para automático)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={custoManual}
                    onChange={(e) => setCustoManual(e.target.value)}
                    placeholder="Automático (fórmula / RKW)"
                    className="h-8 w-full rounded-md border border-border-strong bg-surface px-2.5 font-mono text-xs text-foreground outline-hidden focus:border-primary"
                  />
                </div>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                Selecione um acabamento na lista ao lado.
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={onClose}
                className="h-8 rounded-md border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-elevated"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!selectedFinish}
                onClick={() => selectedFinish && handleConfirm(selectedFinish)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-sky-800 bg-sky-700 px-3.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Incluir no Orçamento
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
