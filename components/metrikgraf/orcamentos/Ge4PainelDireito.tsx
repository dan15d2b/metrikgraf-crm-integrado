"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Box,
  Calculator,
  ClipboardList,
  Maximize2,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import type { FinishRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { Ge4AcChecklistItem, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import {
  getGe4FinishSpec,
  getGe4QuoteTypeSpec,
} from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import type {
  CalculatedAcabamentoResult,
  CalculatedItemResult,
  CalculatedPlanoResult,
  CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  createFinishDraftFromCadastro,
  inferDefaultPlanoForAcabamento,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  OrcamentoAcabamentoDraft,
  OrcamentoItemDraft,
  OrcamentoPlanoDraft,
} from "@/lib/metrikgraf/validators/orcamentos";

export type Ge4RightTabId = "acab" | "out" | "obs" | "mem";

const DEFAULT_GE4_CHECKLIST: Ge4AcChecklistItem[] = [
  { sigla: "GUILHOT", codigo: "GE-372-GUILHOT", auto: true },
  { sigla: "REFILAR", codigo: "GE-385-REFILAR", auto: false },
  { sigla: "MEIOCORT", codigo: "GE-376-MEIOCORT", auto: false },
  { sigla: "RELEVO", codigo: "GE-365-RELEVO", auto: false },
  { sigla: "HOTST3OS", codigo: "GE-367-HOTST3OS", auto: false },
  { sigla: "CVINT", codigo: "GE-368-CVINT", auto: false },
  { sigla: "BOPPBRIN", codigo: "GE-391-BOPPBRIN", auto: false },
  { sigla: "BOPPFOIN", codigo: "GE-392-BOPPFOIN", auto: false },
];

function extractFinishSigla(codeOrName: string | null | undefined): string {
  if (!codeOrName) return "";
  const up = codeOrName.trim().toUpperCase();
  const m = /^GE-\d+-([A-Z0-9_]+)$/.exec(up);
  if (m) return m[1]!;
  return up;
}

function isGuilhotinaCode(ac: OrcamentoAcabamentoDraft): boolean {
  const sig = extractFinishSigla(ac.acabamentoCodigo);
  return sig === "GUILHOT" || ac.nome.toLowerCase().startsWith("guilhotina");
}

function parseLocaleNum(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) ? n : null;
}

/** Input seguro para parâmetros de acabamento (Parâmetros / Valor). */
function SafeParamInput({
  value,
  onCommit,
  placeholder,
}: {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const commit = () => {
    setEditing(false);
    if (draft !== value) onCommit(draft);
  };

  return (
    <input
      type="text"
      value={editing ? draft : value}
      placeholder={placeholder}
      onFocus={() => {
        setDraft(value);
        setEditing(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
          e.currentTarget.blur();
        }
      }}
      className="h-5 w-full bg-transparent px-1.5 font-mono text-[11px] text-slate-900 outline-none focus:bg-amber-50 focus:ring-1 focus:ring-sky-500"
    />
  );
}

/** Desenho SVG da Folha Mãe + Folha de Corte + Grade + Pinça Verde + TR (1:1 GE4). */
function Ge4SheetDiagramSvg({
  plano,
  planoCalc,
  onExpand,
}: {
  plano: OrcamentoPlanoDraft | undefined;
  planoCalc: CalculatedPlanoResult | undefined;
  onExpand: () => void;
}) {
  const isBobina = planoCalc?.substratoTipo === "bobina";
  const fmW = Math.max(10, planoCalc?.folhaMaeWCm ?? 66);
  const fmH = Math.max(10, planoCalc?.folhaMaeHCm ?? 96);
  const fcW = Math.max(5, planoCalc?.corteMaqWCm ?? 33);
  const fcH = Math.max(5, planoCalc?.corteMaqHCm ?? 32);
  const n = Math.max(1, planoCalc?.formatoCorteN ?? 6);
  const cols = Math.max(1, planoCalc?.colunas ?? 3);
  const rows = Math.max(1, planoCalc?.linhas ?? 6);
  const mont = Math.max(1, planoCalc?.pecasPorFolha ?? cols * rows);
  const isTr = Boolean(plano?.tiroRetiro || planoCalc?.tiroRetiro);

  // Orienta visualmente como no GE4: maior lado na horizontal (ex.: 96cm topo, 66cm direita)
  const outerLong = Math.max(fmW, fmH);
  const outerShort = Math.min(fmW, fmH);

  // Calcula quantos cortes cabem em X e Y da folha mãe
  let cutCols = 1;
  let cutRows = 1;
  if (!isBobina) {
    const aCols = Math.max(1, Math.floor((outerLong + 0.01) / fcH));
    const aRows = Math.max(1, Math.floor((outerShort + 0.01) / fcW));
    const bCols = Math.max(1, Math.floor((outerLong + 0.01) / fcW));
    const bRows = Math.max(1, Math.floor((outerShort + 0.01) / fcH));
    if (aCols * aRows === n) {
      cutCols = aCols;
      cutRows = aRows;
    } else if (bCols * bRows === n) {
      cutCols = bCols;
      cutRows = bRows;
    } else if (aCols * aRows >= bCols * bRows) {
      cutCols = aCols;
      cutRows = aRows;
    } else {
      cutCols = bCols;
      cutRows = bRows;
    }
  }

  const sheetX = 8;
  const sheetY = 8;
  const sheetW = 216;
  const sheetH = 138;
  const activeW = sheetW / Math.max(1, cutCols);
  const activeH = sheetH / Math.max(1, cutRows);

  const cellW = Math.max(3, activeW / cols);
  const cellH = Math.max(3, activeH / rows);

  const cells: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (cells.length >= mont) break;
      cells.push({
        x: sheetX + c * cellW,
        y: sheetY + r * cellH,
        w: cellW,
        h: cellH,
      });
    }
  }

  const gripperX = sheetX + activeW + 6;
  const gripperYTop = sheetY;
  const gripperYBot = sheetY + activeH;
  const arrowMidY = sheetY + activeH * 0.5;

  return (
    <div className="relative flex h-full flex-col justify-between rounded border border-slate-300 bg-white p-1.5">
      <button
        type="button"
        onClick={onExpand}
        title="Expandir esquema de corte interativo"
        className="absolute right-1.5 top-1.5 z-10 rounded border border-slate-200 bg-white/90 p-1 text-slate-600 shadow-2xs hover:bg-slate-100 hover:text-slate-900"
      >
        <Maximize2 className="h-3 w-3" />
      </button>

      <svg viewBox="0 0 246 156" className="block h-[152px] w-full">
        {/* Folha mãe inteira */}
        <rect
          x={sheetX}
          y={sheetY}
          width={sheetW}
          height={sheetH}
          fill="#ffffff"
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {/* Linhas tracejadas de corte (FC na Folha Mãe) */}
        {Array.from({ length: Math.max(0, cutCols - 1) }).map((_, i) => (
          <line
            key={`vc-${i}`}
            x1={sheetX + activeW * (i + 1)}
            y1={sheetY}
            x2={sheetX + activeW * (i + 1)}
            y2={sheetY + sheetH}
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="6,4"
          />
        ))}
        {Array.from({ length: Math.max(0, cutRows - 1) }).map((_, i) => (
          <line
            key={`hr-${i}`}
            x1={sheetX}
            y1={sheetY + activeH * (i + 1)}
            x2={sheetX + sheetW}
            y2={sheetY + activeH * (i + 1)}
            stroke="#94a3b8"
            strokeWidth="1"
            strokeDasharray="6,4"
          />
        ))}

        {/* Folha de corte ativa com grade exata */}
        <rect
          x={sheetX}
          y={sheetY}
          width={activeW}
          height={activeH}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="1.2"
        />
        <g stroke="#0f172a" strokeWidth="0.7" fill="#ffffff">
          {cells.map((rc, i) => (
            <rect
              key={i}
              x={rc.x}
              y={rc.y}
              width={rc.w}
              height={rc.h}
              fill={i === 0 && isTr ? "#e0f2fe" : "#ffffff"}
            />
          ))}
        </g>

        {/* Badge TR quando Tiro-Retiro */}
        {isTr && cells[0] && (
          <text
            x={cells[0].x + Math.min(cells[0].w / 2, 11)}
            y={cells[0].y + Math.min(cells[0].h * 0.72, 10)}
            fontSize="8.5"
            fontWeight="700"
            fontFamily="Consolas, monospace"
            fill="#0f172a"
            textAnchor="middle"
          >
            TR
          </text>
        )}

        {/* Linha verde de pinça + seta de alimentação (igual GE4) */}
        {!isBobina && (
          <g>
            <line
              x1={gripperX}
              y1={gripperYTop}
              x2={gripperX}
              y2={gripperYBot}
              stroke="#22c55e"
              strokeWidth="2.5"
            />
            <polygon
              points={`${gripperX + 4},${arrowMidY - 2.5} ${gripperX + 9},${arrowMidY - 2.5} ${gripperX + 9},${arrowMidY - 5} ${gripperX + 14},${arrowMidY} ${gripperX + 9},${arrowMidY + 5} ${gripperX + 9},${arrowMidY + 2.5} ${gripperX + 4},${arrowMidY + 2.5}`}
              fill="#ffffff"
              stroke="#334155"
              strokeWidth="0.9"
            />
          </g>
        )}

        {/* Cota horizontal (ex.: 96cm) — posicionada à direita da pinça verde sem sobrepor */}
        <text
          x={
            isBobina
              ? sheetX + sheetW * 0.5
              : Math.min(sheetX + sheetW - 26, Math.max(gripperX + 34, sheetX + sheetW * 0.72))
          }
          y={sheetY + 14}
          fontSize="11"
          fontFamily="Segoe UI, sans-serif"
          fill="#1e293b"
          textAnchor="middle"
        >
          {isBobina ? `Bobina ${formatNumberBR(fmW, 0)}cm` : `${formatNumberBR(outerLong, 0)}cm`}
        </text>

        {/* Cota vertical direita (ex.: 66cm) */}
        <text
          x={sheetX + sheetW + 13}
          y={sheetY + sheetH * 0.55}
          fontSize="11"
          fontFamily="Segoe UI, sans-serif"
          fill="#1e293b"
          textAnchor="middle"
          transform={`rotate(-90 ${sheetX + sheetW + 13} ${sheetY + sheetH * 0.55})`}
        >
          {isBobina ? `${formatNumberBR(fmH / 100, 1)}m` : `${formatNumberBR(outerShort, 0)}cm`}
        </text>
      </svg>
    </div>
  );
}

export interface Ge4PainelDireitoProps {
  rightTab: Ge4RightTabId;
  onChangeRightTab: (tab: Ge4RightTabId) => void;
  draft: OrcamentoRecord;
  activeItem: OrcamentoItemDraft;
  activePlano: OrcamentoPlanoDraft | undefined;
  activeItemCalc: CalculatedItemResult | undefined;
  activePlanoCalc: CalculatedPlanoResult | undefined;
  activeTipo: ProdutoTemplateRecord | undefined;
  catalog: CatalogoCalculo;
  podeVerCustos: boolean;
  saving: boolean;
  onSave: (asNewRevision?: boolean) => void;
  onUpdateItem: (updater: (it: OrcamentoItemDraft) => OrcamentoItemDraft) => void;
  onUpdatePlano: (updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft) => void;
  onUpdateDraft: (next: OrcamentoRecord) => void;
  onOpenAcabPanel: () => void;
  onExpandNesting: () => void;
  onOpenMemoria: () => void;
}

export function Ge4PainelDireito({
  rightTab,
  onChangeRightTab,
  draft,
  activeItem,
  activePlano,
  activeItemCalc,
  activePlanoCalc,
  activeTipo,
  catalog,
  podeVerCustos,
  saving,
  onSave,
  onUpdateItem,
  onUpdatePlano: _onUpdatePlano,
  onUpdateDraft,
  onOpenAcabPanel,
  onExpandNesting,
  onOpenMemoria,
}: Ge4PainelDireitoProps) {
  void _onUpdatePlano;
  const [selectedAcabId, setSelectedAcabId] = useState<string | null>(
    activeItem.acabamentos[0]?.id ?? null,
  );

  // Mantém seleção sincronizada quando acabamentos mudam
  const selectedAcab: OrcamentoAcabamentoDraft | null = useMemo(() => {
    if (!activeItem.acabamentos.length) return null;
    return (
      activeItem.acabamentos.find((a) => a.id === selectedAcabId) ??
      activeItem.acabamentos[0] ??
      null
    );
  }, [activeItem.acabamentos, selectedAcabId]);

  const selectedAcabCalc: CalculatedAcabamentoResult | undefined = useMemo(() => {
    if (!selectedAcab) return undefined;
    return activeItemCalc?.acabamentos.find((a) => a.id === selectedAcab.id);
  }, [activeItemCalc?.acabamentos, selectedAcab]);

  const selectedFinishRecord: FinishRecord | undefined = useMemo(() => {
    if (!selectedAcab) return undefined;
    return catalog.finishes.find(
      (f) =>
        (selectedAcab.acabamentoCodigo &&
          (f.preset_origem_codigo === selectedAcab.acabamentoCodigo ||
            f.id === selectedAcab.acabamentoCodigo)) ||
        f.nome.toLowerCase() === selectedAcab.nome.toLowerCase(),
    );
  }, [catalog.finishes, selectedAcab]);

  const selectedGe4Spec = useMemo(() => {
    if (!selectedAcab) return null;
    return (
      getGe4FinishSpec(selectedAcab.acabamentoCodigo) ??
      getGe4FinishSpec(selectedFinishRecord?.preset_origem_codigo)
    );
  }, [selectedAcab, selectedFinishRecord?.preset_origem_codigo]);

  // Checklist rápido à direita (igual GE4: GUILHOT, REFILAR, MEIOCORT, ..., BOPPFOIN, Mais...)
  const checklistItems: Ge4AcChecklistItem[] = useMemo(() => {
    if (activeTipo?.ge4_ac_checklist && activeTipo.ge4_ac_checklist.length > 0) {
      return activeTipo.ge4_ac_checklist;
    }
    const spec =
      getGe4QuoteTypeSpec(activeTipo?.ge4_sigla) ??
      getGe4QuoteTypeSpec(activeTipo?.ge4_codigo) ??
      (activeTipo?.nome?.toLowerCase().includes("cartão de visita") ||
      activeTipo?.nome?.toLowerCase().includes("cartao de visita")
        ? getGe4QuoteTypeSpec("CARTAOVISI")
        : null);
    if (spec && spec.acpdmaq.length > 0) {
      return spec.acpdmaq.map((sigla, idx) => {
        const fSpec = getGe4FinishSpec(sigla);
        return {
          sigla,
          codigo: fSpec ? `GE-${fSpec.num}-${fSpec.sigla}` : sigla,
          auto: Boolean(spec.acpdaut[idx]),
        };
      });
    }
    return DEFAULT_GE4_CHECKLIST;
  }, [activeTipo]);

  const findAddedFinishByChecklist = (item: Ge4AcChecklistItem) => {
    const targetSig = item.sigla.toUpperCase();
    return activeItem.acabamentos.find((ac) => {
      const sig = extractFinishSigla(ac.acabamentoCodigo);
      return sig === targetSig || (ac.acabamentoCodigo ?? "").toUpperCase() === item.codigo.toUpperCase();
    });
  };

  const handleToggleChecklistFinish = (item: Ge4AcChecklistItem) => {
    const existing = findAddedFinishByChecklist(item);
    if (existing) {
      onUpdateItem((it) => ({
        ...it,
        acabamentos: it.acabamentos.filter((a) => a.id !== existing.id),
      }));
      if (selectedAcabId === existing.id) {
        const remaining = activeItem.acabamentos.filter((a) => a.id !== existing.id);
        setSelectedAcabId(remaining[0]?.id ?? null);
      }
      return;
    }

    const targetSig = item.sigla.toUpperCase();
    const finishRec = catalog.finishes.find((f) => {
      const code = (f.preset_origem_codigo || f.id).toUpperCase();
      return code === item.codigo.toUpperCase() || extractFinishSigla(code) === targetSig;
    });

    const novo: OrcamentoAcabamentoDraft = finishRec
      ? createFinishDraftFromCadastro(finishRec, catalog.machines)
      : (() => {
          const fSpec = getGe4FinishSpec(item.codigo) ?? getGe4FinishSpec(item.sigla);
          const parsePar = (idx: number): number | undefined => {
            const raw = fSpec?.parspd?.[idx];
            if (!raw) return undefined;
            const n = Number(String(raw).replace(",", "."));
            return Number.isFinite(n) ? n : undefined;
          };
          return {
            id: `acb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            acabamentoCodigo: item.codigo,
            nome: fSpec?.nome ?? item.sigla,
            categoria: fSpec?.terc ? "terceirizado" : "acabamento",
            unidadeCalculo: fSpec?.uncusto === "mt2" ? "m2" : "unidade",
            checked: true,
            custoInsumoAuto: 0,
            custoHoraRkwAuto: fSpec?.custoHora ?? 0,
            tempoSetupMinAuto: 0,
            velocidadeHoraAuto: 100,
            exigeOperador: true,
            tempoSetupMinOverride: null,
            velocidadeHoraOverride: null,
            custoManualOverride: null,
            fornecedorObs: "",
            par1: parsePar(0),
            par2: parsePar(1),
            par3: parsePar(2),
            par4: parsePar(3),
            incluirCorteEntrada: targetSig === "GUILHOT" ? true : undefined,
            incluirRefileFinal: targetSig === "GUILHOT" ? true : undefined,
          };
        })();

    const inferredPlano = inferDefaultPlanoForAcabamento(novo, activeItem.planos);
    const novoComPlano: OrcamentoAcabamentoDraft = inferredPlano.planoId
      ? { ...novo, ...inferredPlano }
      : novo;

    onUpdateItem((it) => ({
      ...it,
      acabamentos: [...it.acabamentos, novoComPlano],
    }));
    setSelectedAcabId(novoComPlano.id);
  };

  const updateSelectedAcab = (updater: (ac: OrcamentoAcabamentoDraft) => OrcamentoAcabamentoDraft) => {
    if (!selectedAcab) return;
    onUpdateItem((it) => ({
      ...it,
      acabamentos: it.acabamentos.map((a) => (a.id === selectedAcab.id ? updater(a) : a)),
    }));
  };

  // Parâmetros dinâmicos (Parâmetros / Valor) do acabamento selecionado
  const paramDefs: Array<{ label: string; key: "par1" | "par2" | "par3" | "par4"; defaultVal: string }> =
    useMemo(() => {
      if (!selectedAcab) return [];
      const pj = (selectedFinishRecord?.parametros_json ?? {}) as Record<string, unknown>;
      const descs = Array.isArray(pj.ge4_parsdesc)
        ? (pj.ge4_parsdesc as unknown[]).map(String).filter((s) => s.trim().length > 0)
        : (selectedGe4Spec?.parsdesc ?? []).filter((s) => s.trim().length > 0);
      const defs = Array.isArray(pj.ge4_parspd)
        ? (pj.ge4_parspd as unknown[]).map(String)
        : (selectedGe4Spec?.parspd ?? []);
      const keys: Array<"par1" | "par2" | "par3" | "par4"> = ["par1", "par2", "par3", "par4"];
      return descs.slice(0, 4).map((label, idx) => ({
        label,
        key: keys[idx]!,
        defaultVal: defs[idx] ?? "",
      }));
    }, [selectedAcab, selectedFinishRecord?.parametros_json, selectedGe4Spec]);

  // Cálculos extras dinâmicos (Corte / Refile para GUILHOT, ou ge4_calcdesc)
  const calcExtrasDefs: Array<{
    label: string;
    checked: boolean;
    onToggle: (next: boolean) => void;
  }> = useMemo(() => {
    if (!selectedAcab) return [];
    if (isGuilhotinaCode(selectedAcab)) {
      return [
        {
          label: "Corte",
          checked: selectedAcab.incluirCorteEntrada ?? true,
          onToggle: (next) => updateSelectedAcab((a) => ({ ...a, incluirCorteEntrada: next })),
        },
        {
          label: "Refile",
          checked: selectedAcab.incluirRefileFinal ?? true,
          onToggle: (next) => updateSelectedAcab((a) => ({ ...a, incluirRefileFinal: next })),
        },
      ];
    }
    const pj = (selectedFinishRecord?.parametros_json ?? {}) as Record<string, unknown>;
    const calcs = Array.isArray(pj.ge4_calcdesc)
      ? (pj.ge4_calcdesc as unknown[]).map(String).filter((s) => s.trim().length > 0)
      : (selectedGe4Spec?.calcdesc ?? []).filter((s) => s.trim().length > 0);
    const cemKeys: Array<"cem1" | "cem2" | "cem3"> = ["cem1", "cem2", "cem3"];
    return calcs.slice(0, 3).map((label, idx) => {
      const k = cemKeys[idx]!;
      return {
        label,
        checked: Boolean(selectedAcab[k]),
        onToggle: (next) => updateSelectedAcab((a) => ({ ...a, [k]: next })),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAcab, selectedFinishRecord?.parametros_json, selectedGe4Spec]);

  const metalonSubstrates = useMemo(
    () =>
      catalog.substrates.filter(
        (s) =>
          s.ativo !== false &&
          ((s.formato_tipo as string) === "barra" ||
            s.categoria === "fachadas_metalon" ||
            s.nome.toLowerCase().includes("metalon")),
      ),
    [catalog.substrates],
  );

  const isSelectedMetalon = Boolean(
    selectedAcab &&
      ((selectedAcab.acabamentoCodigo ?? "").toUpperCase().includes("METALON") ||
        selectedAcab.nome.toLowerCase().includes("metalon")),
  );

  const pendenciasAcabCount = activeItemCalc?.acabamentosComPendencia?.length ?? 0;

  const f5Linhas = activeItemCalc?.f5Linhas ?? [];
  const f5Resumo = activeItemCalc?.f5Resumo;

  const tabBtnCls = (active: boolean) =>
    `no-press flex items-center gap-1.5 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs font-semibold transition-[background-color,border-color,color] duration-[150ms] ease-[var(--ease-out)] ${
      active
        ? "border-orange-500 bg-[#e85d22] text-white shadow-2xs"
        : "border-slate-300 bg-slate-100 text-slate-700 hover:bg-white hover:text-slate-950"
    }`;

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Barra de Abas do Painel Direito */}
      <div className="flex flex-wrap items-end justify-between gap-1 border-b border-slate-300">
        <div className="flex flex-wrap items-end gap-1">
          <button
            type="button"
            onClick={() => onChangeRightTab("acab")}
            className={tabBtnCls(rightTab === "acab")}
            title="Acabamentos e Mão de Obra"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Acabamentos</span>
            {pendenciasAcabCount > 0 && (
              <span
                className="ml-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-amber-950"
                title="Há acabamentos que precisam ser configurados para calcular"
              >
                <AlertTriangle className="h-2.5 w-2.5" />
                {pendenciasAcabCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onChangeRightTab("out")}
            className={tabBtnCls(rightTab === "out")}
            title="Outros Materiais / Insumos / Facas"
          >
            <Box className="h-3.5 w-3.5" />
            <span>Outros Mat.</span>
            {activeItem.insumosAvulsos.length > 0 && (
              <span className="ml-0.5 rounded bg-slate-900/15 px-1 text-[9.5px]">
                {activeItem.insumosAvulsos.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onChangeRightTab("obs")}
            className={tabBtnCls(rightTab === "obs")}
            title="Observações / O.S. / Instalação"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Observações</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeRightTab("mem")}
            className={tabBtnCls(rightTab === "mem")}
            title="Planilha de Cálculos Completa"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Cálculos</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-[background-color,color,opacity] duration-[150ms] ease-[var(--ease-out)] hover:bg-emerald-600 hover:text-white disabled:opacity-50"
            title="Salvar Orçamento"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Salvando..." : "Salvar"}</span>
          </button>
        </div>
      </div>

      {/* CONTEÚDO DA ABA ATIVA */}
      {rightTab === "acab" && (() => {
        // Sugestões rápidas do tipo de orçamento que ainda não estão na lista de acabamentos do item
        const pendingChecklist = checklistItems.filter((item) => !findAddedFinishByChecklist(item));
        const totalRows = Math.max(8, activeItem.acabamentos.length + pendingChecklist.length);
        const emptyRowCount = Math.max(
          0,
          totalRows - activeItem.acabamentos.length - pendingChecklist.length,
        );

        const getTargetPlanoIds = (ac: OrcamentoAcabamentoDraft): string[] => {
          const validIds = new Set(activeItem.planos.map((p) => p.id));
          if (Array.isArray(ac.planoIds) && ac.planoIds.length > 0) {
            return ac.planoIds.filter((id) => validIds.has(id));
          }
          if (ac.planoId && validIds.has(ac.planoId)) {
            return [ac.planoId];
          }
          return [];
        };

        const setAcabTargetPlanos = (acabId: string, nextIds: string[]) => {
          const allSelected =
            nextIds.length === 0 || nextIds.length >= activeItem.planos.length;
          onUpdateItem((it) => ({
            ...it,
            acabamentos: it.acabamentos.map((a) =>
              a.id === acabId
                ? {
                    ...a,
                    planoId: allSelected ? null : (nextIds[0] ?? null),
                    planoIds: allSelected ? undefined : nextIds,
                  }
                : a,
            ),
          }));
        };

        return (
          <div className="grid min-h-[222px] grid-cols-1 gap-1.5 lg:grid-cols-[1.35fr_1fr]">
            {/* 1. Tabela Unificada AC=Acabamentos (com quadrado de seleção + seletor de plano Pl.) */}
            <div className="flex flex-col overflow-hidden rounded border border-slate-300 bg-white">
              <div className="grid grid-cols-[26px_1fr_52px_66px_20px] border-b border-slate-300 bg-[#dce6f2] px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-800">
                <span className="text-center">✓</span>
                <span>Acabamentos</span>
                <span className="text-center" title="Plano(s) onde o acabamento é aplicado">Pl.</span>
                <span className="text-right">Custo</span>
                <span />
              </div>

              <div className="max-h-[192px] flex-1 overflow-y-auto divide-y divide-slate-200">
                {/* Acabamentos adicionados ao orçamento (com checkbox direto) */}
                {activeItem.acabamentos.map((ac) => {
                  const acCalc = activeItemCalc?.acabamentos.find((r) => r.id === ac.id);
                  const isSelected = selectedAcab?.id === ac.id;
                  const isChecked = ac.checked !== false;
                  const sig = extractFinishSigla(ac.acabamentoCodigo);
                  const label = sig ? `${ac.nome} (${sig})` : ac.nome;
                  const targetIds = getTargetPlanoIds(ac);
                  const multiLabel =
                    targetIds.length > 1
                      ? targetIds
                          .map((pid) => activeItem.planos.findIndex((p) => p.id === pid) + 1)
                          .filter((n) => n > 0)
                          .sort((a, b) => a - b)
                          .join(",")
                      : "";
                  const selectVal =
                    targetIds.length === 0
                      ? "__ALL__"
                      : targetIds.length === 1
                        ? targetIds[0]!
                        : "__MULTI__";

                  return (
                    <div
                      key={ac.id}
                      onClick={() => setSelectedAcabId(ac.id)}
                      className={`grid h-[24px] cursor-pointer grid-cols-[26px_1fr_52px_66px_20px] items-center px-1.5 text-[11px] ${
                        isSelected
                          ? "bg-gradient-to-b from-slate-200 to-slate-300 font-semibold text-slate-950"
                          : isChecked
                            ? "bg-white text-slate-900 hover:bg-sky-50"
                            : "bg-slate-50/70 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <span
                        className="flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const nextChecked = e.target.checked;
                            onUpdateItem((it) => ({
                              ...it,
                              acabamentos: it.acabamentos.map((a) =>
                                a.id === ac.id ? { ...a, checked: nextChecked } : a,
                              ),
                            }));
                            setSelectedAcabId(ac.id);
                          }}
                          title={isChecked ? "Desmarcar acabamento" : "Ativar acabamento"}
                          className="h-3.5 w-3.5 cursor-pointer accent-[#e85d22]"
                        />
                      </span>
                      <span
                        className={`flex items-center gap-1 truncate pr-1 ${!isChecked ? "line-through opacity-65" : ""}`}
                        title={acCalc?.avisoOperador ? `${label} — ${acCalc.avisoOperador}` : label}
                      >
                        {isChecked && !acCalc?.hasManualOverride && acCalc?.avisoOperador && (
                          <AlertTriangle
                            className="h-3.5 w-3.5 shrink-0 text-amber-600"
                            aria-label="Configuração obrigatória"
                          />
                        )}
                        <span className="truncate">{label}</span>
                      </span>
                      <span
                        className="flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isChecked ? (
                          <span className="font-mono text-[10px] text-slate-400">—</span>
                        ) : activeItem.planos.length <= 1 ? (
                          <span className="font-mono text-[10px] tabular-nums text-slate-500">01</span>
                        ) : (
                          <select
                            aria-label={`Plano do acabamento ${ac.nome}`}
                            value={selectVal}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "__ALL__") {
                                setAcabTargetPlanos(ac.id, []);
                              } else if (val !== "__MULTI__") {
                                setAcabTargetPlanos(ac.id, [val]);
                              }
                              setSelectedAcabId(ac.id);
                            }}
                            title={
                              targetIds.length === 0
                                ? "Aplicado em todos os planos — clique para escolher um plano específico"
                                : `Aplicado em: ${targetIds
                                    .map((pid) => {
                                      const i = activeItem.planos.findIndex((p) => p.id === pid);
                                      return i >= 0
                                        ? `${String(i + 1).padStart(2, "0")} (${activeItem.planos[i]!.nome})`
                                        : "";
                                    })
                                    .filter(Boolean)
                                    .join(", ")}`
                            }
                            className={`h-[19px] w-full cursor-pointer rounded-sm border px-0.5 text-center font-mono text-[10px] font-semibold outline-none ${
                              targetIds.length > 0
                                ? "border-sky-400 bg-sky-50 text-sky-900"
                                : "border-slate-300 bg-white text-slate-600"
                            }`}
                          >
                            <option value="__ALL__">Todos</option>
                            {activeItem.planos.map((pl, pIdx) => (
                              <option key={pl.id} value={pl.id}>
                                {String(pIdx + 1).padStart(2, "0")} {pl.nome.slice(0, 12)}
                              </option>
                            ))}
                            {selectVal === "__MULTI__" && (
                              <option value="__MULTI__">Pl.{multiLabel}</option>
                            )}
                          </select>
                        )}
                      </span>
                      <span className="text-right font-mono text-[10.5px] tabular-nums text-slate-800">
                        {isChecked && podeVerCustos && acCalc
                          ? formatNumberBR(acCalc.custoAplicado, 2)
                          : ""}
                      </span>
                      <span className="flex justify-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateItem((it) => ({
                              ...it,
                              acabamentos: it.acabamentos.filter((a) => a.id !== ac.id),
                            }));
                          }}
                          className="text-slate-400 hover:text-rose-600"
                          title="Remover acabamento da lista"
                        >
                          ×
                        </button>
                      </span>
                    </div>
                  );
                })}

                {/* Sugestões rápidas do Tipo de Orçamento (quadrado desmarcado pronto para 1 clique) */}
                {pendingChecklist.map((item) => {
                  const targetSig = item.sigla.toUpperCase();
                  const finishRec = catalog.finishes.find((f) => {
                    const code = (f.preset_origem_codigo || f.id).toUpperCase();
                    return code === item.codigo.toUpperCase() || extractFinishSigla(code) === targetSig;
                  });
                  const fSpec = getGe4FinishSpec(item.codigo) ?? getGe4FinishSpec(item.sigla);
                  const displayName = finishRec?.nome ?? fSpec?.nome ?? item.sigla;
                  const fullLabel = `${displayName} (${item.sigla})`;

                  return (
                    <div
                      key={`sug-${item.codigo}`}
                      onClick={() => handleToggleChecklistFinish(item)}
                      className="grid h-[23px] cursor-pointer grid-cols-[26px_1fr_52px_66px_20px] items-center bg-slate-50/40 px-1.5 text-[11px] text-slate-600 hover:bg-orange-50/70 hover:text-slate-900"
                      title={`Clique para ativar ${fullLabel}`}
                    >
                      <span className="flex items-center justify-center">
                        <input
                          type="checkbox"
                          checked={false}
                          onChange={() => {}}
                          readOnly
                          className="pointer-events-none h-3.5 w-3.5 accent-[#e85d22]"
                        />
                      </span>
                      <span className="truncate pr-1">{fullLabel}</span>
                      <span />
                      <span />
                      <span />
                    </div>
                  );
                })}

                {Array.from({ length: emptyRowCount }).map((_, idx) => (
                  <div key={`empty-ac-${idx}`} className="h-[22px] bg-white" />
                ))}
              </div>

              {/* Busca rápida de Acabamento + botão + Mais acabamentos */}
              <div className="flex flex-col gap-1 border-t border-slate-200 bg-slate-50 px-1.5 py-1.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <SearchableSelect
                    value=""
                    resetOnSelect
                    placeholder="Buscar acabamento pelo nome..."
                    searchPlaceholder="Digite o acabamento (ex: Router, Ilhós, BOPP, Bloco...)"
                    minMenuWidth={300}
                    options={catalog.finishes
                      .filter((f) => f.ativo !== false)
                      .map((f) => ({
                        value: f.id,
                        label: f.nome,
                        group: f.categoria.replace(/_/g, " "),
                        rightText: f.unidade_calculo,
                        searchText: `${f.nome} ${f.categoria} ${f.unidade_calculo}`,
                      }))}
                    onChange={(finishId) => {
                      const fin = catalog.finishes.find((f) => f.id === finishId);
                      if (!fin) return;
                      const draftBase = createFinishDraftFromCadastro(fin, catalog.machines);
                      const inferred = inferDefaultPlanoForAcabamento(draftBase, activeItem.planos);
                      const draft: OrcamentoAcabamentoDraft = inferred.planoId
                        ? { ...draftBase, ...inferred }
                        : draftBase;
                      onUpdateItem((it) => ({
                        ...it,
                        acabamentos: [...it.acabamentos, draft],
                      }));
                      setSelectedAcabId(draft.id);
                    }}
                    triggerClassName="flex h-7 w-full items-center justify-between gap-1 rounded border border-slate-300 bg-white px-2 text-left text-[11.5px] font-medium text-slate-700 outline-none hover:border-sky-400"
                    triggerStyle={{}}
                  />
                </div>
                <button
                  type="button"
                  onClick={onOpenAcabPanel}
                  className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded border border-sky-300 bg-white px-2 text-[11.5px] font-semibold text-sky-800 transition-colors hover:bg-sky-50 hover:text-sky-950"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>Lista ({catalog.finishes.length})</span>
                </button>
              </div>
            </div>

            {/* 2. Coluna direita: Parâmetros / Valor + Cálculos extras */}
            <div className="flex flex-col gap-1.5">
              {/* Parâmetros | Valor */}
              <div className="flex flex-1 flex-col overflow-hidden rounded border border-slate-300 bg-white">
                <div className="grid grid-cols-[1fr_76px] border-b border-slate-300 bg-[#dce6f2] px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-800">
                  <span>Parâmetros</span>
                  <span className="border-l border-slate-300 pl-1.5">Valor</span>
                </div>
                <div className="divide-y divide-slate-200">
                  {selectedAcab ? (
                    <>
                      {activeItem.planos.length > 1 && (() => {
                        const selPlanIds = getTargetPlanoIds(selectedAcab);
                        const isAll = selPlanIds.length === 0;
                        return (
                          <div className="flex flex-wrap items-center gap-1 bg-sky-50/60 px-1.5 py-1 text-[10.5px]">
                            <span className="mr-0.5 font-semibold text-slate-700">Plano(s):</span>
                            <button
                              type="button"
                              onClick={() => setAcabTargetPlanos(selectedAcab.id, [])}
                              className={`rounded px-1.5 py-0.5 font-semibold transition-colors ${
                                isAll
                                  ? "bg-slate-800 text-white"
                                  : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              Todos
                            </button>
                            {activeItem.planos.map((pl, idx) => {
                              const activePl = selPlanIds.includes(pl.id);
                              return (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    if (isAll) {
                                      setAcabTargetPlanos(selectedAcab.id, [pl.id]);
                                    } else if (activePl) {
                                      const rest = selPlanIds.filter((x) => x !== pl.id);
                                      setAcabTargetPlanos(selectedAcab.id, rest);
                                    } else {
                                      setAcabTargetPlanos(selectedAcab.id, [...selPlanIds, pl.id]);
                                    }
                                  }}
                                  className={`rounded px-1.5 py-0.5 font-semibold transition-colors ${
                                    activePl
                                      ? "bg-sky-600 text-white"
                                      : "border border-slate-300 bg-white text-slate-700 hover:bg-sky-50"
                                  }`}
                                >
                                  {String(idx + 1).padStart(2, "0")} {pl.nome}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                      {isSelectedMetalon ? (
                        <div className="space-y-2 bg-white p-2 text-xs">
                          <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Perfil / Espessura do Metalon
                            </label>
                            <select
                              aria-label="Perfil do Metalon"
                              value={
                                selectedAcab.metalonSubstratoCodigo ??
                                metalonSubstrates[0]?.preset_origem_codigo ??
                                metalonSubstrates[0]?.id ??
                                ""
                              }
                              onChange={(e) =>
                                updateSelectedAcab((a) => ({
                                  ...a,
                                  metalonSubstratoCodigo: e.target.value || null,
                                }))
                              }
                              className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
                            >
                              {metalonSubstrates.length > 0 ? (
                                metalonSubstrates.map((sub) => {
                                  const key = sub.preset_origem_codigo || sub.id;
                                  return (
                                    <option key={sub.id} value={key}>
                                      {sub.nome} (R$ {formatNumberBR(sub.custo_unitario, 2)}/barra)
                                    </option>
                                  );
                                })
                              ) : (
                                <option value="">Metalon 20×20 padrão (cadastre em Substratos)</option>
                              )}
                            </select>
                          </div>

                          <div className="grid h-7 grid-cols-[1fr_84px] items-center rounded border border-slate-200 bg-slate-50/70 text-xs">
                            <span className="truncate px-2 font-medium text-slate-700">
                              Tempo serralheria (min)
                            </span>
                            <div className="border-l border-slate-200 bg-white">
                              <SafeParamInput
                                value={
                                  selectedAcab.tempoSetupMinOverride !== null &&
                                  selectedAcab.tempoSetupMinOverride !== undefined
                                    ? String(selectedAcab.tempoSetupMinOverride)
                                    : ""
                                }
                                placeholder="0"
                                onCommit={(raw) => {
                                  const n = parseLocaleNum(raw);
                                  updateSelectedAcab((a) => ({
                                    ...a,
                                    tempoSetupMinOverride: n !== null && n >= 0 ? n : null,
                                  }));
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          {paramDefs.map((p) => {
                            const curVal = selectedAcab[p.key];
                            const displayVal =
                              curVal !== undefined && curVal !== null ? String(curVal) : p.defaultVal;
                            return (
                              <div
                                key={p.key}
                                className="grid h-[26px] grid-cols-[1fr_76px] items-center bg-white text-xs"
                              >
                                <span
                                  className="truncate bg-slate-100 px-2 py-0.5 font-medium text-slate-800"
                                  title={p.label}
                                >
                                  {p.label}
                                </span>
                                <div className="border-l border-slate-200">
                                  <SafeParamInput
                                    value={displayVal}
                                    placeholder={p.defaultVal || "0"}
                                    onCommit={(raw) => {
                                      const n = parseLocaleNum(raw);
                                      updateSelectedAcab((a) => ({
                                        ...a,
                                        [p.key]: n ?? undefined,
                                      }));
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                          {paramDefs.length === 0 && (
                            <div className="grid h-[26px] grid-cols-[1fr_76px] items-center bg-white text-xs">
                              <span className="truncate bg-slate-100 px-2 py-0.5 font-medium text-slate-800">
                                Tempo (min)
                              </span>
                              <div className="border-l border-slate-200">
                                <SafeParamInput
                                  value={
                                    selectedAcab.tempoSetupMinOverride !== null &&
                                    selectedAcab.tempoSetupMinOverride !== undefined
                                      ? String(selectedAcab.tempoSetupMinOverride)
                                      : ""
                                  }
                                  placeholder="Auto"
                                  onCommit={(raw) => {
                                    const n = parseLocaleNum(raw);
                                    updateSelectedAcab((a) => ({
                                      ...a,
                                      tempoSetupMinOverride: n !== null && n >= 0 ? n : null,
                                    }));
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </>
                      )}
                      {/* Linha extra de override manual de custo */}
                      <div className="grid h-[26px] grid-cols-[1fr_76px] items-center bg-white text-xs">
                        <span className="truncate px-2 text-slate-600">Custo manual (R$)</span>
                        <div className="border-l border-slate-200">
                          <SafeParamInput
                            value={
                              selectedAcab.custoManualOverride !== null &&
                              selectedAcab.custoManualOverride !== undefined
                                ? formatNumberBR(selectedAcab.custoManualOverride, 2)
                                : ""
                            }
                            placeholder="Auto"
                            onCommit={(raw) => {
                              const n = parseLocaleNum(raw);
                              updateSelectedAcab((a) => ({
                                ...a,
                                custoManualOverride: n !== null && n >= 0 ? n : null,
                              }));
                            }}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="px-2 py-4 text-center text-xs text-slate-400">
                      Selecione um acabamento à esquerda
                    </div>
                  )}
                </div>
              </div>

              {/* Cálculos extras / Espaçamento de Reforços do Metalon */}
              <div className="flex flex-1 flex-col overflow-hidden rounded border border-slate-300 bg-white">
                <div className="border-b border-slate-300 bg-[#dce6f2] px-2 py-1 text-[11px] font-semibold text-slate-800">
                  {isSelectedMetalon ? "Reforços / Barras de Meio" : "Cálculos extras"}
                </div>
                <div className="flex-1 divide-y divide-slate-200">
                  {isSelectedMetalon && selectedAcab ? (
                    <div className="space-y-1 p-2 text-xs">
                      {(
                        [
                          { id: "100", label: "A cada 1,00 m" },
                          { id: "120", label: "A cada 1,20 m" },
                          { id: "150", label: "A cada 1,50 m" },
                          { id: "custom", label: "Outro espaçamento (m)" },
                        ] as const
                      ).map((opt) => {
                        const activeModo = selectedAcab.metalonEspacamentoModo ?? "100";
                        return (
                          <label
                            key={opt.id}
                            className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1 hover:bg-sky-50"
                          >
                            <span className="font-medium text-slate-800">{opt.label}</span>
                            <input
                              type="checkbox"
                              checked={activeModo === opt.id}
                              onChange={() =>
                                updateSelectedAcab((a) => ({
                                  ...a,
                                  metalonEspacamentoModo: opt.id,
                                }))
                              }
                              className="h-3.5 w-3.5 accent-orange-600"
                            />
                          </label>
                        );
                      })}
                      {(selectedAcab.metalonEspacamentoModo ?? "100") === "custom" && (
                        <div className="mt-1 flex items-center justify-between gap-2 rounded border border-sky-200 bg-sky-50/70 px-2 py-1">
                          <span className="text-[11px] font-semibold text-sky-900">
                            Medida (m):
                          </span>
                          <div className="w-20 rounded border border-slate-300 bg-white">
                            <SafeParamInput
                              value={
                                selectedAcab.metalonEspacamentoCustomM
                                  ? String(selectedAcab.metalonEspacamentoCustomM)
                                  : ""
                              }
                              placeholder="0,80"
                              onCommit={(raw) => {
                                const n = parseLocaleNum(raw);
                                updateSelectedAcab((a) => ({
                                  ...a,
                                  metalonEspacamentoCustomM: n !== null && n >= 0.2 ? n : null,
                                }));
                              }}
                            />
                          </div>
                        </div>
                      )}
                      {selectedAcabCalc?.detalhe && (
                        <div className="mt-1.5 rounded bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700">
                          {selectedAcabCalc.detalhe}
                        </div>
                      )}
                    </div>
                  ) : calcExtrasDefs.length > 0 ? (
                    calcExtrasDefs.map((ce) => (
                      <label
                        key={ce.label}
                        className="flex h-[26px] cursor-pointer items-center justify-between px-2 text-xs text-slate-800 hover:bg-sky-50"
                      >
                        <span className="truncate font-medium">{ce.label}</span>
                        <input
                          type="checkbox"
                          checked={ce.checked}
                          onChange={(e) => ce.onToggle(e.target.checked)}
                          className="h-3.5 w-3.5 accent-orange-600"
                        />
                      </label>
                    ))
                  ) : (
                    <div className="px-2 py-2 text-[11px] text-slate-500">
                      {selectedAcabCalc?.detalhe ? (
                        <span className="font-mono text-[11px] text-slate-700">
                          {selectedAcabCalc.detalhe}
                        </span>
                      ) : (
                        "Sem opções extras para este processo"
                      )}
                    </div>
                  )}
                </div>
                {selectedAcabCalc?.avisoOperador && !selectedAcabCalc.hasManualOverride && (
                  <div className="flex items-start gap-1.5 border-t border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-950">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{selectedAcabCalc.avisoOperador}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ABA F5-CÁLCULOS (1:1 com print #4 do GE4) */}
      {rightTab === "mem" && (
        <div className="flex flex-col overflow-hidden rounded border border-slate-300 bg-white">
          <div className="max-h-[260px] overflow-auto">
            <table className="w-full border-collapse text-[11px]">
              <thead className="sticky top-0 z-10 bg-[#dce6f2] text-slate-800">
                <tr>
                  <th className="w-7 border-b border-r border-slate-300 px-1 py-1 text-left font-semibold">
                    #
                  </th>
                  <th className="w-7 border-b border-r border-slate-300 px-1 py-1 text-center font-semibold">
                    Pl
                  </th>
                  <th className="border-b border-r border-slate-300 px-1.5 py-1 text-left font-semibold">
                    Processos calculados
                  </th>
                  <th className="w-16 border-b border-r border-slate-300 px-1.5 py-1 text-right font-semibold">
                    Quantidade
                  </th>
                  <th className="w-14 border-b border-r border-slate-300 px-1 py-1 text-left font-semibold">
                    Unid
                  </th>
                  <th className="w-16 border-b border-r border-slate-300 px-1.5 py-1 text-right font-semibold">
                    Pr.Unit.
                  </th>
                  <th className="w-20 border-b border-r border-slate-300 px-1.5 py-1 text-right font-semibold">
                    Custo+CM
                  </th>
                  <th className="w-12 border-b border-slate-300 px-1 py-1 text-center font-semibold">
                    Tipo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-[11px] tabular-nums">
                {podeVerCustos ? (
                  Array.from({ length: Math.max(10, f5Linhas.length) }).map((_, idx) => {
                    const row = f5Linhas[idx];
                    const prDecimals =
                      row && row.precoUnitario > 0 && row.precoUnitario < 1 ? 4 : 2;
                    return (
                      <tr
                        key={idx}
                        className={
                          row
                            ? idx === 0
                              ? "bg-sky-50/70 text-slate-900"
                              : "bg-white text-slate-900 hover:bg-slate-50"
                            : "bg-white text-slate-300"
                        }
                      >
                        <td className="border-r border-slate-200 px-1 py-0.5 text-[10px] text-slate-500">
                          {String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="border-r border-slate-200 px-1 py-0.5 text-center">
                          {row?.planoNumero ?? ""}
                        </td>
                        <td className="border-r border-slate-200 px-1.5 py-0.5 font-sans">
                          {row?.descricao ?? ""}
                        </td>
                        <td className="border-r border-slate-200 px-1.5 py-0.5 text-right">
                          {row ? formatNumberBR(row.quantidade, 2) : ""}
                        </td>
                        <td className="border-r border-slate-200 px-1 py-0.5 text-slate-700">
                          {row?.unidade ?? ""}
                        </td>
                        <td className="border-r border-slate-200 px-1.5 py-0.5 text-right">
                          {row ? formatNumberBR(row.precoUnitario, prDecimals, prDecimals) : ""}
                        </td>
                        <td className="border-r border-slate-200 px-1.5 py-0.5 text-right font-semibold">
                          {row ? formatNumberBR(row.custoTotal, 2) : ""}
                        </td>
                        <td className="px-1 py-0.5 text-center font-sans text-[10px]">
                          {row ? (
                            <span
                              className={`inline-block rounded px-1 py-[1px] font-semibold ${
                                row.tipo === "Prod"
                                  ? "bg-blue-100 text-blue-800"
                                  : row.tipo === "3os"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {row.tipo}
                            </span>
                          ) : (
                            ""
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center font-sans text-slate-500">
                      Perfil comercial sem permissão para visualização de custos internos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 7 Caixas de Rodapé F5-Cálculos */}
          {podeVerCustos && f5Resumo && (
            <div className="grid grid-cols-2 gap-1.5 border-t border-slate-300 bg-[#edf2f8] p-2 sm:grid-cols-4 lg:grid-cols-7">
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">Matéria prima</span>
                <div className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right font-mono text-[11.5px] font-semibold tabular-nums text-slate-900">
                  {formatNumberBR(f5Resumo.materiaPrima, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">Serviços 3os</span>
                <div className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right font-mono text-[11.5px] font-semibold tabular-nums text-slate-900">
                  {formatNumberBR(f5Resumo.servicos3os, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">Produção</span>
                <div className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right font-mono text-[11.5px] font-semibold tabular-nums text-slate-900">
                  {formatNumberBR(f5Resumo.producao, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">Custo total</span>
                <div className="rounded border border-slate-400 bg-slate-50 px-1.5 py-0.5 text-right font-mono text-[11.5px] font-bold tabular-nums text-slate-950">
                  {formatNumberBR(f5Resumo.custoTotal, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">Comissões</span>
                <div className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800">
                  {formatNumberBR(f5Resumo.comissoes, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-medium text-slate-600">
                  C.Marginal {formatNumberBR(f5Resumo.contribuicaoMarginalPct, 1)}%
                </span>
                <div className="rounded border border-emerald-300 bg-emerald-50/70 px-1.5 py-0.5 text-right font-mono text-[11.5px] font-semibold tabular-nums text-emerald-900">
                  {formatNumberBR(f5Resumo.contribuicaoMarginalValor, 2)}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                  <span>CF ating. {formatNumberBR(f5Resumo.cfAtingidoPct, 1)}%</span>
                  <button
                    type="button"
                    onClick={onOpenMemoria}
                    className="text-[10.5px] font-semibold text-sky-700 underline hover:text-sky-900"
                  >
                    Detalhar
                  </button>
                </span>
                <div className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800">
                  {formatNumberBR(f5Resumo.cfAtingidoValor, 2)}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ABA F8-O.Mat (Outros Materiais / Insumos / Faca Especial) */}
      {rightTab === "out" && (
        <div className="flex flex-col gap-2 rounded border border-slate-300 bg-white p-2 text-[11px]">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1">
            <span className="font-semibold text-slate-800">
              Outros Materiais / Insumos Avulsos
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateItem((it) => ({
                  ...it,
                  insumosAvulsos: [
                    ...it.insumosAvulsos,
                    {
                      id: `ins-${Date.now()}`,
                      nome: "Insumo / Material Auxiliar",
                      unidade: "un",
                      quantidade: 1,
                      custoUnitario: 0,
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 rounded border border-sky-300 bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-800 hover:bg-sky-100"
            >
              <Plus className="h-3 w-3" /> Adicionar material
            </button>
          </div>
          {activeItem.insumosAvulsos.length === 0 ? (
            <p className="py-2 text-center text-slate-400">
              Nenhum material avulso adicionado (envelopes, ilhós avulsos, embalagem, etc.).
            </p>
          ) : (
            <div className="space-y-1">
              {activeItem.insumosAvulsos.map((ins) => (
                <div
                  key={ins.id}
                  className="grid grid-cols-[1fr_54px_48px_72px_22px] items-center gap-1"
                >
                  <input
                    type="text"
                    value={ins.nome}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        insumosAvulsos: it.insumosAvulsos.map((x) =>
                          x.id === ins.id ? { ...x, nome: e.target.value } : x,
                        ),
                      }))
                    }
                    className="h-6 rounded border border-slate-300 px-1.5 text-[11px]"
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ins.quantidade}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        insumosAvulsos: it.insumosAvulsos.map((x) =>
                          x.id === ins.id
                            ? { ...x, quantidade: Math.max(0, Number(e.target.value) || 0) }
                            : x,
                        ),
                      }))
                    }
                    className="h-6 rounded border border-slate-300 px-1 text-right font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    value={ins.unidade}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        insumosAvulsos: it.insumosAvulsos.map((x) =>
                          x.id === ins.id ? { ...x, unidade: e.target.value } : x,
                        ),
                      }))
                    }
                    className="h-6 rounded border border-slate-300 px-1 text-center text-[10.5px]"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={ins.custoUnitario}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        insumosAvulsos: it.insumosAvulsos.map((x) =>
                          x.id === ins.id
                            ? { ...x, custoUnitario: Math.max(0, Number(e.target.value) || 0) }
                            : x,
                        ),
                      }))
                    }
                    className="h-6 rounded border border-slate-300 px-1 text-right font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateItem((it) => ({
                        ...it,
                        insumosAvulsos: it.insumosAvulsos.filter((x) => x.id !== ins.id),
                      }))
                    }
                    className="flex h-6 w-5 items-center justify-center text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Faca Especial / Matriz */}
          <div className="mt-1 rounded border border-slate-200 bg-slate-50 p-2">
            <label className="flex items-center gap-2 font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={activeItem.matriz.ativo}
                onChange={(e) =>
                  onUpdateItem((it) => ({
                    ...it,
                    matriz: { ...it.matriz, ativo: e.target.checked },
                  }))
                }
                className="accent-orange-600"
              />
              <span>Incluir Faca Especial / Clichê / Matriz</span>
            </label>
            {activeItem.matriz.ativo && (
              <div className="mt-1.5 grid grid-cols-[1fr_110px] gap-1.5">
                <input
                  type="text"
                  value={activeItem.matriz.descricao}
                  onChange={(e) =>
                    onUpdateItem((it) => ({
                      ...it,
                      matriz: { ...it.matriz, descricao: e.target.value },
                    }))
                  }
                  className="h-6 rounded border border-slate-300 bg-white px-1.5 text-[11px]"
                  placeholder="Descrição da faca / clichê"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={activeItem.matriz.custoConfeccao}
                  onChange={(e) =>
                    onUpdateItem((it) => ({
                      ...it,
                      matriz: {
                        ...it.matriz,
                        custoConfeccao: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="h-6 rounded border border-slate-300 bg-white px-1.5 text-right font-mono text-[11px]"
                  placeholder="R$ Custo"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA F9-OA/Obs (Observações Comerciais / O.S. / Instalação) */}
      {rightTab === "obs" && (
        <div className="grid grid-cols-1 gap-2 rounded border border-slate-300 bg-white p-2 text-[11px] sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-slate-700">
              Observações Comerciais (vai na Proposta PDF)
            </label>
            <textarea
              rows={4}
              value={draft.observacoesComerciais}
              onChange={(e) =>
                onUpdateDraft({ ...draft, observacoesComerciais: e.target.value })
              }
              className="rounded border border-slate-300 p-1.5 text-[11px] outline-none focus:border-sky-500"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-slate-700">
              Instruções Técnicas Internas (vai na O.S.)
            </label>
            <textarea
              rows={4}
              value={activeItem.instrucoesTecnicasInternas}
              onChange={(e) =>
                onUpdateItem((it) => ({
                  ...it,
                  instrucoesTecnicasInternas: e.target.value,
                }))
              }
              className="rounded border border-slate-300 p-1.5 text-[11px] outline-none focus:border-sky-500"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50 px-2 py-1.5">
            <label className="flex items-center gap-1.5 font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={activeItem.instalacao.ativo}
                onChange={(e) =>
                  onUpdateItem((it) => ({
                    ...it,
                    instalacao: { ...it.instalacao, ativo: e.target.checked },
                  }))
                }
                className="accent-orange-600"
              />
              <span>Instalação em Campo</span>
            </label>
            {activeItem.instalacao.ativo && (
              <>
                <label className="flex items-center gap-1">
                  <span>Horas:</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={activeItem.instalacao.horasCampo}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        instalacao: {
                          ...it.instalacao,
                          horasCampo: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="h-6 w-14 rounded border border-slate-300 bg-white px-1 text-right font-mono"
                  />
                </label>
                <label className="flex items-center gap-1">
                  <span>R$/h:</span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={activeItem.instalacao.valorHoraEquipe}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        instalacao: {
                          ...it.instalacao,
                          valorHoraEquipe: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="h-6 w-16 rounded border border-slate-300 bg-white px-1 text-right font-mono"
                  />
                </label>
                <label className="flex items-center gap-1">
                  <span>KM:</span>
                  <input
                    type="number"
                    min={0}
                    value={activeItem.instalacao.deslocamentoKm}
                    onChange={(e) =>
                      onUpdateItem((it) => ({
                        ...it,
                        instalacao: {
                          ...it.instalacao,
                          deslocamentoKm: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="h-6 w-14 rounded border border-slate-300 bg-white px-1 text-right font-mono"
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}

      {/* BLOCO INFERIOR DIREITO: Folha Mãe / Nesting Visual (limpo, sem comparador de máquinas) */}
      {rightTab !== "mem" && activePlano && (
        <div className="rounded-xl border border-slate-300 bg-white p-2 shadow-2xs">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-700">
              Aproveitamento da Folha / Substrato
            </span>
            <button
              type="button"
              onClick={onExpandNesting}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800"
            >
              <Maximize2 className="h-3 w-3" />
              Ampliar esquema
            </button>
          </div>
          <Ge4SheetDiagramSvg
            plano={activePlano}
            planoCalc={activePlanoCalc}
            onExpand={onExpandNesting}
          />
        </div>
      )}
    </div>
  );
}
