"use client";

import React, { useMemo } from "react";
import { Plus } from "lucide-react";
import { SafeLiveInput } from "@/components/metrikgraf/orcamentos/SafeNumericInput";
import { SearchableSelect, type SearchableSelectOption } from "@/components/metrikgraf/ui/SearchableSelect";
import type { MachineRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { parseGe4MontagemInput } from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type { CalculatedPlanoResult } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  calcularCapaContracapaBloco,
  calcularPerimetroRealPlanoM,
  FATOR_CORTE_PERIMETRO_PRESETS,
  TINTA_BRANCA_UV_PRESETS,
} from "@/lib/metrikgraf/orcamentos/extrasTecnicos";
import { parseLocaleNumber } from "@/lib/metrikgraf/orcamentos/numberFormat";
import type { MachineDensityMode } from "@/lib/metrikgraf/validators/cadastros";
import type {
  BobinaNestingConfig,
  CorteChapaConfig,
  CorteChapaModo,
  OrcamentoPlanoDraft,
} from "@/lib/metrikgraf/validators/orcamentos";
import {
  defaultCorteChapaConfig,
  DIAMETROS_FRESA_MM,
  FRESA_ROUTER_OPCOES,
  inferirModoCorteChapa,
  isPvcMaterialName,
  resolveCorteChapaSpacingMm,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";

function parsePtNumber(raw: string, integerOnly = false): number | null {
  return parseLocaleNumber(raw, { integerOnly });
}

/** Input numérico seguro com recálculo ao vivo (wrapper fino sobre SafeLiveInput). */
function SafeTechInput({
  value,
  onCommit,
  placeholder,
  title,
  className = "",
  align = "left",
  disabled = false,
  liveCommitEmpty = false,
}: {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
  title?: string;
  className?: string;
  align?: "left" | "right" | "center";
  disabled?: boolean;
  liveCommitEmpty?: boolean;
}) {
  return (
    <SafeLiveInput
      value={value}
      onCommit={onCommit}
      placeholder={placeholder}
      title={title}
      align={align}
      disabled={disabled}
      liveCommitEmpty={liveCommitEmpty}
      className={`h-8 w-full bg-transparent px-2 font-mono text-[13.5px] leading-none text-foreground outline-hidden placeholder:text-text-subtle focus:bg-warning-bg focus:ring-1 focus:ring-sky-500 disabled:cursor-not-allowed disabled:text-text-subtle ${className}`}
    />
  );
}

function AutoBadge({
  visible,
  onClick,
  title = "Voltar para automático",
}: {
  visible: boolean;
  onClick: () => void;
  title?: string;
}) {
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="mr-1 shrink-0 rounded-md bg-info-bg px-1.5 py-0.5 text-[10px] font-semibold text-info-fg transition hover:bg-info-bg"
    >
      Auto
    </button>
  );
}

export interface Ge4PlanoTechGridProps {
  plano: OrcamentoPlanoDraft;
  planoCalc: CalculatedPlanoResult | undefined;
  sangriaMm: number;
  matrizAtiva: boolean;
  compatiblePrinters: MachineRecord[];
  activeDensityModes: MachineDensityMode[];
  motor?: string | null;
  exigeVias?: boolean;
  exigePaginas?: boolean;
  quantidadeItem?: number;
  onChangePlano: (updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft) => void;
  onChangeSangriaMm: (nextMm: number) => void;
  onChangeMachine: (machineCodeOrId: string) => void;
  onChangeDensity: (densId: string) => void;
  onToggleMatriz?: () => void;
  onOpenNewMachine?: (initialName?: string) => void;
}

import {
  calcularSobrasAcabamentoCm,
  formatCoresLabel,
  isImpressaoTerceiros,
  isSemImpressao,
  MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
  normalizeCoresInput,
} from "@/lib/metrikgraf/orcamentos/cvRules";


export function Ge4PlanoTechGrid({
  plano,
  planoCalc,
  sangriaMm,
  matrizAtiva,
  compatiblePrinters,
  activeDensityModes,
  motor,
  exigeVias = false,
  exigePaginas = false,
  quantidadeItem = 0,
  onChangePlano,
  onChangeSangriaMm,
  onChangeMachine,
  onChangeDensity,
  onToggleMatriz,
  onOpenNewMachine,
}: Ge4PlanoTechGridProps) {
  const isBobina = planoCalc?.substratoTipo === "bobina";
  const isChapa = planoCalc?.substratoTipo === "chapa";

  const motorLower = (motor ?? "").toLowerCase();
  const isBloco = exigeVias || motorLower === "blocos";
  const isEditorial =
    exigePaginas ||
    motorLower === "revistas" ||
    motorLower === "livros" ||
    motorLower === "apostila" ||
    Boolean(plano.ehPaginado) ||
    (plano.paginasOuVias ?? 1) > 4;

  const hasSubstrato = Boolean(planoCalc?.substrate || plano.substratoCodigo || plano.substratoPerfilKey);
  const hasDimensoes = (plano.larguraCm ?? 0) > 0 && (plano.alturaCm ?? 0) > 0;

  const fmW = planoCalc?.folhaMaeWCm ?? plano.folhaMaeLarguraCmOverride ?? 66;
  const fmH = planoCalc?.folhaMaeHCm ?? plano.folhaMaeAlturaCmOverride ?? 96;
  const fcW = planoCalc?.corteMaqWCm ?? plano.manualCutWCm ?? 33;
  const fcH = planoCalc?.corteMaqHCm ?? plano.manualCutHCm ?? 32;
  const fcN = Math.max(1, planoCalc?.formatoCorteN ?? plano.manualCutParts ?? 1);
  const cols = Math.max(1, planoCalc?.colunas ?? 1);
  const rows = Math.max(1, planoCalc?.linhas ?? 1);
  const pecasPorFolha = Math.max(1, planoCalc?.pecasPorFolha ?? 1);
  const ffTotal = Math.max(1, planoCalc?.pecasPorFolhaMae ?? pecasPorFolha * fcN);

  const subName =
    planoCalc?.substrate?.nome ?? plano.substratoNome ?? "Nenhum material selecionado";
  const precoUnitSub = planoCalc?.custoUnitarioSubstratoAplicado ?? 0;
  const precoKg = planoCalc?.precoKgSubstrato ?? 0;

  const calculaFracaoChapa =
    isChapa &&
    (plano.chapaModoCobranca === "fracao_m2" ||
      (plano.chapaModoCobranca !== "chapa_inteira" &&
        Boolean(planoCalc?.substrate?.regras_calculo_json?.calcula_fracao_digital)));

  const unitLabel = isBobina ? "m²" : isChapa ? (calculaFracaoChapa ? "m²" : "ch") : "fl";

  const pmDisplay = !hasSubstrato
    ? ""
    : precoKg > 0 && !isBobina && !isChapa
      ? `${formatNumberBR(precoKg, 2)}/kg = ${formatNumberBR(precoUnitSub, 2)}/${unitLabel}`
      : `${formatNumberBR(precoUnitSub, 2)}/${unitLabel}`;

  const fmDisplay = !hasSubstrato
    ? ""
    : isBobina
      ? `${formatNumberBR(fmW, 0)} cm`
      : `${formatNumberBR(fmW, 0)}×${formatNumberBR(fmH, 0)} cm`;

  const ffDisplay = !hasDimensoes
    ? ""
    : `${formatNumberBR(plano.larguraCm, plano.larguraCm % 1 === 0 ? 0 : 1)}×${formatNumberBR(
        plano.alturaCm,
        plano.alturaCm % 1 === 0 ? 0 : 1,
      )} (${ffTotal} pçs/fl)`;

  const moDisplay = !hasDimensoes
    ? ""
    : plano.montagemTexto && plano.montagemTexto.trim()
      ? `${cols}×${rows} = ${pecasPorFolha} (${plano.montagemTexto})`
      : `${cols}×${rows} = ${pecasPorFolha} pçs`;

  const fcDisplay = !hasSubstrato
    ? ""
    : isBobina
      ? `${formatNumberBR(fmW, 0)} cm (rolo)`
      : `${formatNumberBR(fcW, fcW % 1 === 0 ? 0 : 1)}×${formatNumberBR(fcH, fcH % 1 === 0 ? 0 : 1)} (${fcN})`;

  const sangriaEfetiva = plano.aberturaSangriaMm ?? sangriaMm;
  const liReVal = plano.linhasRefileMm ?? 0;

  const maqCode =
    planoCalc?.machine?.preset_origem_codigo ||
    planoCalc?.machine?.id ||
    plano.maquinaCodigo ||
    "";

  const quPct = planoCalc?.quebraConsolidadaPct ?? 0;
  const impressoes = planoCalc?.impressoesLiquidas ?? planoCalc?.folhasLiquidasMaquina ?? 0;
  const hAcerto = planoCalc?.horasAcertoMaquina ?? 0;
  const hImpr = planoCalc?.horasImpressaoMaquina ?? 0;
  const hTotal =
    plano.horasMaquinaOverride !== null && plano.horasMaquinaOverride !== undefined
      ? plano.horasMaquinaOverride
      : hAcerto + hImpr > 0
        ? hAcerto + hImpr
        : (planoCalc?.tempoMinAplicado ?? 0) / 60;

  const qtdMat = !hasSubstrato
    ? "—"
    : isBobina || (isChapa && calculaFracaoChapa)
      ? `${formatNumberBR(planoCalc?.metrosQuadradosTotais ?? 0, 2)} m²`
      : `${formatNumberBR(planoCalc?.folhasInteirasEstoque ?? 0, 0)} ${isChapa ? "ch" : "fl"}`;

  const pesoMat = hasSubstrato ? `${formatNumberBR(planoCalc?.pesoEstimadoKg ?? 0, 2)} kg` : "—";
  const cliquesTotal = plano.cliquesTotalOverride ?? planoCalc?.cliquesTotal ?? 0;
  const clickUnit = plano.clickPrecoUnitarioOverride ?? planoCalc?.clickPrecoUnitario ?? 0;
  const clickFaixa = planoCalc?.clickFaixaLabel ?? null;
  const numeroAcertos = plano.numeroAcertosOverride ?? planoCalc?.numeroAcertos ?? 1;
  const folhasPerda = plano.perdaFolhasOverride ?? planoCalc?.folhasPerda ?? 0;
  const velocidadeAtual = plano.velocidadeNominalOverride ?? planoCalc?.velocidadeNominalAplicada ?? 0;
  const acertoMinAtual =
    plano.tempoAcertoMinOverride !== null && plano.tempoAcertoMinOverride !== undefined
      ? plano.tempoAcertoMinOverride
      : hAcerto * 60;

  const machineOptions = useMemo<SearchableSelectOption[]>(() => {
    const opts: SearchableSelectOption[] = [
      {
        value: "__auto__",
        label: planoCalc?.machine?.nome && !maqCode
          ? `Automática — ${planoCalc.machine.nome} (menor custo)`
          : "Automática (menor custo compatível)",
        group: "Seleção Inteligente",
        subtitle: "Escolhe automaticamente a máquina mais barata para o substrato",
        searchText: "automatica menor custo mais barata auto",
      },
      {
        value: MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
        label: "Impressão de Terceiros (Custo Manual)",
        group: "Terceirização de Impressão",
        subtitle: "Calcula papel/substrato normalmente e permite informar o custo manual da impressão",
        searchText: "impressao terceiros terceirizada externa manual fora",
      },
    ];
    if (isChapa || isSemImpressao(plano.cores)) {
      opts.push({
        value: "__none__",
        label: "Sem máquina de impressão (somente substrato)",
        group: "Sem Impressão",
        subtitle: "Sem custo de impressão direta",
        searchText: "sem impressao direta chapa router recorte",
      });
    }
    for (const m of compatiblePrinters) {
      const val = m.preset_origem_codigo || m.id;
      const velUnit = m.unidade_velocidade || (m.tipo_alimentacao === "bobina_rolo" ? "m²/h" : "fl/h");
      opts.push({
        value: val,
        label: m.nome,
        group: m.categoria || "Máquinas",
        subtitle: m.velocidade_nominal
          ? `${formatNumberBR(m.velocidade_nominal, 0)} ${velUnit}`
          : undefined,
        rightText: m.custo_hora_rkw_efetivo
          ? `R$ ${formatNumberBR(m.custo_hora_rkw_efetivo, 0)}/h`
          : undefined,
        searchText: `${m.nome} ${m.categoria ?? ""} ${m.preset_origem_codigo ?? ""}`,
      });
    }
    return opts;
  }, [compatiblePrinters, isChapa, maqCode, plano.cores, planoCalc?.machine?.nome]);

  const densityOptions = useMemo<SearchableSelectOption[]>(() => {
    const ldMaiorMm = Math.max(
      (planoCalc?.corteMaqWCm ?? 0) * 10,
      (planoCalc?.corteMaqHCm ?? 0) * 10,
    );
    const faixaAtual: "A4" | "A3" | "Banner" =
      ldMaiorMm >= 487 ? "Banner" : ldMaiorMm > 330 ? "A3" : "A4";
    const isPb = (plano.cores || "4x0").startsWith("1");

    return activeDensityModes.map((dm) => {
      if (Array.isArray(dm.vtb) && dm.vtb.length >= 6) {
        const idxBase = faixaAtual === "Banner" ? 2 : faixaAtual === "A3" ? 1 : 0;
        const precoFaixa = isPb ? (dm.vtb[idxBase] ?? 0) : (dm.vtb[idxBase + 3] ?? 0);
        return {
          value: dm.id,
          label: dm.label,
          subtitle: `A4 ${formatNumberBR(isPb ? dm.vtb[0]! : dm.vtb[3]!, 2)} • A3 ${formatNumberBR(isPb ? dm.vtb[1]! : dm.vtb[4]!, 2)} • Banner ${formatNumberBR(isPb ? dm.vtb[2]! : dm.vtb[5]!, 2)}`,
          rightText: `${faixaAtual} • R$ ${formatNumberBR(precoFaixa, 2)}/clq`,
          searchText: `${dm.label} ${dm.id} ${faixaAtual}`,
        };
      }
      return {
        value: dm.id,
        label: dm.label,
        rightText:
          dm.custo_unitario > 0
            ? `R$ ${formatNumberBR(dm.custo_unitario, 2)}/${dm.unidade || "un"}`
            : undefined,
        searchText: `${dm.label} ${dm.id}`,
      };
    });
  }, [activeDensityModes, planoCalc?.corteMaqWCm, planoCalc?.corteMaqHCm, plano.cores]);

  // Handlers de edição
  const handleCommitPm = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || cleaned.toLowerCase() === "auto") {
      onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: null }));
      return;
    }
    const part = cleaned.includes("=") ? (cleaned.split("=").pop() ?? cleaned) : cleaned;
    const numStr = part.replace(/\/.*$/, "").replace(/[^\d.,]/g, "");
    const n = parsePtNumber(numStr);
    if (n !== null && n >= 0) {
      onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: n }));
    }
  };

  const handleCommitFm = (raw: string) => {
    const cleaned = raw.trim().replace(/\s*cm$/i, "");
    if (!cleaned || cleaned.toLowerCase() === "auto") {
      onChangePlano((pl) => ({
        ...pl,
        folhaMaeLarguraCmOverride: null,
        folhaMaeAlturaCmOverride: null,
      }));
      return;
    }
    const m = /^(\d+(?:[.,]\d+)?)\s*[xX×]\s*(\d+(?:[.,]\d+)?)$/.exec(cleaned);
    if (m) {
      const w = parsePtNumber(m[1]!);
      const h = parsePtNumber(m[2]!);
      if (w && h && w >= 5 && h >= 5) {
        onChangePlano((pl) => ({
          ...pl,
          folhaMaeLarguraCmOverride: w,
          folhaMaeAlturaCmOverride: h,
        }));
      }
      return;
    }
    const single = parsePtNumber(cleaned);
    if (single && single >= 5 && isBobina) {
      onChangePlano((pl) => ({
        ...pl,
        folhaMaeLarguraCmOverride: single,
        folhaMaeAlturaCmOverride: null,
      }));
    }
  };

  const handleCommitFf = (raw: string) => {
    const cleaned = raw.trim().replace(/\(.*$/, "").replace(/\s*cm$/i, "");
    const m = /^(\d+(?:[.,]\d+)?)\s*[xX×]\s*(\d+(?:[.,]\d+)?)$/.exec(cleaned);
    if (!m) return;
    const w = parsePtNumber(m[1]!);
    const h = parsePtNumber(m[2]!);
    if (w && h && w > 0 && h > 0) {
      onChangePlano((pl) => ({ ...pl, larguraCm: w, alturaCm: h }));
    }
  };

  const handleCommitMo = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || cleaned.toLowerCase() === "auto") {
      onChangePlano((pl) => ({
        ...pl,
        montagemManualOverride: null,
        montagemTexto: null,
        tiroRetiro: false,
      }));
      return;
    }
    const parsed = parseGe4MontagemInput(cleaned);
    if (parsed.montagemTotal && parsed.montagemTotal >= 1) {
      onChangePlano((pl) => ({
        ...pl,
        montagemManualOverride: parsed.montagemTotal,
        montagemTexto: parsed.textoNormalizado,
        tiroRetiro: parsed.tiroRetiro,
      }));
      return;
    }
    const mGrid = /^(\d+)\s*[xX×*]\s*(\d+)$/.exec(cleaned);
    if (mGrid) {
      const total = Math.max(1, parseInt(mGrid[1]!, 10) * parseInt(mGrid[2]!, 10));
      onChangePlano((pl) => ({
        ...pl,
        montagemManualOverride: total,
        montagemTexto: String(total),
        tiroRetiro: false,
      }));
    }
  };

  const handleCommitFc = (raw: string) => {
    const cleaned = raw.trim().replace(/\(.*$/, "").replace(/\s*cm$/i, "");
    if (!cleaned || cleaned.toLowerCase() === "auto") {
      onChangePlano((pl) => ({ ...pl, cutMode: "auto" }));
      return;
    }
    const m = /^(\d+(?:[.,]\d+)?)\s*[xX×]\s*(\d+(?:[.,]\d+)?)(?:\s*=\s*(\d+))?/.exec(cleaned);
    if (!m) return;
    const wRaw = parsePtNumber(m[1]!);
    const hRaw = parsePtNumber(m[2]!);
    if (!wRaw || !hRaw || wRaw < 5 || hRaw < 5) return;

    const maxW = Math.max(fmW, fmH, 350);
    const w = Math.min(wRaw, maxW);
    const h = Math.min(hRaw, maxW);
    const partsExplicit = m[3] ? parseInt(m[3], 10) : null;
    const calcParts =
      partsExplicit && partsExplicit >= 1
        ? partsExplicit
        : Math.max(
            1,
            Math.max(
              Math.floor(fmW / w) * Math.floor(fmH / h),
              Math.floor(fmW / h) * Math.floor(fmH / w),
            ),
          );

    onChangePlano((pl) => ({
      ...pl,
      cutMode: "manual",
      manualCutWCm: w,
      manualCutHCm: h,
      manualCutParts: calcParts,
    }));
  };

  const handleCommitSangria = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      onChangeSangriaMm(0);
      onChangePlano((pl) => ({ ...pl, aberturaSangriaMm: 0 }));
      return;
    }
    const m = /^(\d+(?:[.,]\d+)?)/.exec(cleaned);
    const n = m ? parsePtNumber(m[1]!) : null;
    if (n !== null && n >= 0 && n <= 50) {
      onChangeSangriaMm(n);
      onChangePlano((pl) => ({ ...pl, aberturaSangriaMm: n }));
    }
  };

  const handleCommitRefile = (raw: string) => {
    const m = /^(\d+(?:[.,]\d+)?)/.exec(raw.trim());
    const n = m ? parsePtNumber(m[1]!) : 0;
    if (n !== null && n >= 0 && n <= 50) {
      onChangePlano((pl) => ({ ...pl, linhasRefileMm: n }));
    }
  };

  const cellRowCls =
    "grid grid-cols-[minmax(112px,42%)_1fr] items-center border-b border-border last:border-b-0";
  const labelCellCls =
    "flex h-full items-center border-r border-border bg-surface-elevated px-2 py-1 text-[11.5px] font-medium text-muted-foreground select-none";
  const valueCellCls = "flex min-w-0 items-center bg-surface px-0.5";
  const readOnlyCellCls =
    "flex h-7 min-w-0 items-center justify-between bg-surface-elevated px-2 font-mono text-[12px] text-foreground";

  const paginasTotais = Math.max(1, plano.paginasOuVias ?? 1);
  const pagsPorCaderno = Math.max(4, plano.paginasPorCaderno ?? 16);
  const qtdCadernosCalc =
    planoCalc?.numeroCadernos ?? Math.max(1, Math.ceil(paginasTotais / pagsPorCaderno));
  const numVias = Math.max(1, plano.numVias ?? 1);
  const folhasPorBloco = Math.max(1, plano.folhasPorBloco ?? 50);

  return (
    <div className="scroll-mb-28 space-y-3 rounded-xl border border-border-strong bg-surface p-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Máquina, Impressão &amp; Ficha Técnica
        </span>
        <span className="text-[10.5px] text-text-subtle">
          Valores automáticos podem ser ajustados clicando sobre eles
        </span>
      </div>
      {/* BARRA SUPERIOR DO PLANO: Máquina + Qualidade + Verso/Cores */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-elevated/70 p-3 md:grid-cols-[minmax(240px,1.5fr)_minmax(160px,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-foreground">
              {isSemImpressao(plano.cores) ? "Máquina / Equipamento" : "Máquina de Impressão"}
            </span>
            <div className="flex items-center gap-1.5">
              {!maqCode && planoCalc?.machine?.nome && (
                <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                  Auto: menor custo
                </span>
              )}
              {onOpenNewMachine && (
                <button
                  type="button"
                  onClick={() => onOpenNewMachine("")}
                  title="Cadastrar nova máquina / impressora"
                  className="inline-flex h-5 items-center gap-0.5 rounded-md border border-border-strong bg-surface px-1.5 text-[10.5px] font-semibold text-foreground transition hover:border-border-strong hover:bg-surface-elevated hover:text-foreground"
                >
                  <Plus className="h-3 w-3" />
                  Nova
                </button>
              )}
            </div>
          </div>
          <SearchableSelect
            value={maqCode || "__auto__"}
            onChange={(val) => onChangeMachine(val === "__auto__" || val === "__none__" ? "" : val)}
            options={machineOptions}
            placeholder="Automática (mais barata)..."
            searchPlaceholder="Digite o nome da máquina..."
            hideIcon
            minMenuWidth={320}
            ariaLabel="Máquina de Impressão"
            footerAction={
              onOpenNewMachine
                ? {
                    label: "Nova máquina",
                    onClick: (typed) => onOpenNewMachine(typed),
                  }
                : undefined
            }
            triggerClassName="flex h-9 w-full items-center justify-between gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 text-left text-[13.5px] font-semibold text-foreground outline-hidden transition hover:border-border-strong focus:border-primary"
            triggerStyle={{}}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          {isImpressaoTerceiros(maqCode) ? (
            <>
              <span className="text-xs font-semibold text-foreground">
                Custo Impressão Terceiros (R$)
              </span>
              <div className="flex h-9 items-center rounded-lg border border-border-strong bg-surface px-2.5">
                <span className="mr-1.5 text-xs font-semibold text-muted-foreground">R$</span>
                <SafeTechInput
                  value={
                    plano.custoImpressaoTerceiros && plano.custoImpressaoTerceiros > 0
                      ? formatNumberBR(plano.custoImpressaoTerceiros, 2)
                      : ""
                  }
                  placeholder="0,00 (ou lance em Acabamentos)"
                  align="right"
                  title="Valor cobrado pelo terceiro para imprimir este plano (deixe vazio se lançar nos acabamentos)"
                  onCommit={(raw) => {
                    const n = parsePtNumber(raw);
                    onChangePlano((pl) => ({
                      ...pl,
                      custoImpressaoTerceiros: n !== null && n >= 0 ? n : null,
                    }));
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-foreground">Qualidade / Densidade</span>
                {planoCalc?.clickFaixaLabel && (planoCalc?.clickPrecoUnitario ?? 0) > 0 && (
                  <span
                    className="rounded-md bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-bold text-foreground"
                    title="Faixa de clique calculada automaticamente pelo maior lado da folha de corte (A4 ≤33cm, A3 ≤48,6cm, Banner ≥48,7cm)"
                  >
                    {planoCalc.clickFaixaLabel} • R$ {formatNumberBR(planoCalc.clickPrecoUnitario ?? 0, 2)}/clq
                  </span>
                )}
              </div>
              {activeDensityModes.length > 0 ? (
                <SearchableSelect
                  value={
                    planoCalc?.densidadeModoId ??
                    plano.densidadeModoId ??
                    activeDensityModes[0]?.id ??
                    ""
                  }
                  onChange={onChangeDensity}
                  options={densityOptions}
                  placeholder="Selecionar modo..."
                  searchPlaceholder="Buscar modo..."
                  hideIcon
                  minMenuWidth={240}
                  ariaLabel="Modo e Qualidade de Impressão"
                  triggerClassName="flex h-9 w-full items-center justify-between gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 text-left text-[13.5px] font-semibold text-foreground outline-hidden transition hover:border-border-strong"
                  triggerStyle={{}}
                />
              ) : (
                <div className="flex h-9 items-center rounded-lg border border-border bg-surface-elevated px-2.5 text-[13.5px] text-muted-foreground">
                  Padrão ({plano.densidade || "Média"})
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-end gap-1.5">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-foreground">Cores (F/V)</span>
            <div className="relative">
              <input
                type="text"
                list="mg-cores-presets"
                aria-label="Cores Frente e Verso"
                value={plano.cores ? formatCoresLabel(plano.cores) : ""}
                placeholder="Ex: 4x0, 4x4..."
                onChange={(e) =>
                  onChangePlano((pl) => ({ ...pl, cores: normalizeCoresInput(e.target.value) }))
                }
                className="h-9 w-40 rounded-lg border border-border-strong bg-surface px-2.5 font-mono text-[13.5px] font-semibold text-foreground outline-hidden placeholder:font-normal placeholder:text-text-subtle focus:border-primary"
              />
              <datalist id="mg-cores-presets">
                <option value="4x0">4x0 (Só Frente)</option>
                <option value="4x4">4x4 (Frente e Verso)</option>
                <option value="4x1">4x1 (Cor / PB)</option>
                <option value="1x0">1x0 (PB Frente)</option>
                <option value="1x1">1x1 (PB F/V)</option>
                <option value="Sem impressão">Sem impressão</option>
              </datalist>
            </div>
          </div>
        </div>
      </div>

      {planoCalc?.alertasTecnicos && planoCalc.alertasTecnicos.length > 0 && (
        <div
          role="status"
          className="rounded-lg border px-3 py-2 text-xs font-medium"
          style={{
            borderColor: "var(--crm-amber)",
            backgroundColor: "var(--crm-amber-soft)",
            color: "var(--crm-amber-fg)",
          }}
        >
          {planoCalc.alertasTecnicos.join(" • ")}
        </div>
      )}

      {/* BOLSA / BAINHA (SOMENTE QUANDO MARCADO) & PARÂMETROS DE BOBINA / PLOTTER */}
      {(isBobina || isChapa) && (() => {
        const sobraCfg = plano.sobraAcabamentoConfig ?? {
          enabled: false,
          tipoSobra: undefined,
          modo: "cima_baixo" as const,
          valorCm: 12,
          ladoUnico: "cima" as const,
          cimaCm: 12,
          baixoCm: 12,
          esquerdaCm: 0,
          direitaCm: 0,
        };
        const sobraRes = calcularSobrasAcabamentoCm(plano.larguraCm, plano.alturaCm, sobraCfg);
        const rotModo = plano.bobinaRotacaoModo ?? (plano.rotatedManual ? "90" : "auto");
        const updateSobra = (patch: Partial<typeof sobraCfg>) =>
          onChangePlano((pl) => ({
            ...pl,
            sobraAcabamentoConfig: { ...sobraCfg, ...patch },
          }));

        const tipoAtivo: "bolsa" | "bainha" | null = !sobraCfg.enabled
          ? null
          : sobraCfg.tipoSobra ?? (sobraCfg.modo === "todos_4" ? "bainha" : "bolsa");
        const isBolsaChecked = tipoAtivo === "bolsa";
        const isBainhaChecked = tipoAtivo === "bainha";

        const defaultRoletesCm =
          Math.round(((planoCalc?.machine?.margem_lateral_mm ?? 10) / 10) * 10) / 10;
        const defaultAcertoCm =
          planoCalc?.bobinaDiagnostico?.acertoMaquinaCm ??
          (planoCalc?.machine?.perda_acerto_fixa && planoCalc.machine.perda_acerto_fixa > 0
            ? Math.round(planoCalc.machine.perda_acerto_fixa * 100)
            : 40);
        const bobCfg: BobinaNestingConfig = {
          margemRoletesCm: plano.bobinaNestingConfig?.margemRoletesCm ?? defaultRoletesCm,
          espacamentoPecasMm: plano.bobinaNestingConfig?.espacamentoPecasMm ?? 0,
          acertoMaquinaCm: plano.bobinaNestingConfig?.acertoMaquinaCm ?? defaultAcertoCm,
          sobreposicaoEmendaCm: plano.bobinaNestingConfig?.sobreposicaoEmendaCm ?? 1,
          ajustarNaBocaUtil: plano.bobinaNestingConfig?.ajustarNaBocaUtil,
          confirmarEmenda: plano.bobinaNestingConfig?.confirmarEmenda,
        };
        const updateBobCfg = (patch: Partial<BobinaNestingConfig>) =>
          onChangePlano((pl) => ({
            ...pl,
            bobinaNestingConfig: { ...bobCfg, ...patch },
          }));
        const bobDiag = planoCalc?.bobinaDiagnostico ?? null;

        return (
          <div className="space-y-2 rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold text-foreground">Acabamento de borda:</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground select-none">
                  <input
                    type="checkbox"
                    data-testid="toggle-sobra-bolsa"
                    checked={isBolsaChecked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        updateSobra({
                          enabled: true,
                          tipoSobra: "bolsa",
                          modo:
                            sobraCfg.enabled && sobraCfg.tipoSobra === "bolsa"
                              ? sobraCfg.modo
                              : "cima_baixo",
                          valorCm:
                            sobraCfg.enabled && sobraCfg.tipoSobra === "bolsa"
                              ? sobraCfg.valorCm
                              : 12,
                          cimaCm: 12,
                          baixoCm: 12,
                          esquerdaCm: 0,
                          direitaCm: 0,
                        });
                      } else {
                        updateSobra({ enabled: false, tipoSobra: undefined });
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  <span>Bolsa</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground select-none">
                  <input
                    type="checkbox"
                    data-testid="toggle-sobra-bainha"
                    checked={isBainhaChecked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        updateSobra({
                          enabled: true,
                          tipoSobra: "bainha",
                          modo:
                            sobraCfg.enabled && sobraCfg.tipoSobra === "bainha"
                              ? sobraCfg.modo
                              : "todos_4",
                          valorCm:
                            sobraCfg.enabled && sobraCfg.tipoSobra === "bainha"
                              ? sobraCfg.valorCm
                              : 5,
                          cimaCm: 5,
                          baixoCm: 5,
                          esquerdaCm: 5,
                          direitaCm: 5,
                        });
                      } else {
                        updateSobra({ enabled: false, tipoSobra: undefined });
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  <span>Bainha</span>
                </label>
              </div>

              {isBobina && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Bobina {planoCalc?.folhaMaeWCm ? `${formatNumberBR(planoCalc.folhaMaeWCm / 100, 2)}m` : ""}
                    {plano.substratoFormatoModo !== "especifico" ? " (Auto)" : ""}:
                  </span>
                  <div className="inline-flex rounded-md border border-border-strong bg-surface p-0.5 text-xs">
                    {(
                      [
                        { id: "auto", label: "Auto" },
                        { id: "0", label: "0°" },
                        { id: "90", label: "Girar 90°" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onChangePlano((pl) => ({
                            ...pl,
                            bobinaRotacaoModo: opt.id,
                            rotatedManual: opt.id === "90",
                          }))
                        }
                        className={`rounded-md px-2 py-0.5 font-semibold transition ${
                          rotModo === opt.id
                            ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                            : "text-foreground hover:bg-surface-elevated"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <label
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
                    title="Margem lateral reservada para os roletes do plotter em cada borda (cm)"
                  >
                    <span>Roletes:</span>
                    <div className="flex h-7 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(bobCfg.margemRoletesCm, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 20) updateBobCfg({ margemRoletesCm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">cm</span>
                    </div>
                  </label>

                  <label
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
                    title="Espaçamento entre peças na bobina do plotter (mm)"
                  >
                    <span>Espaço pçs:</span>
                    <div className="flex h-7 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(bobCfg.espacamentoPecasMm, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 200)
                            updateBobCfg({ espacamentoPecasMm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">mm</span>
                    </div>
                  </label>

                  <label
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
                    title="Perda inicial / acerto de máquina no início do rolo (padrão 40 cm, editável)"
                  >
                    <span>Acerto:</span>
                    <div className="flex h-7 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(bobCfg.acertoMaquinaCm ?? 40, 0, 0)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 500) updateBobCfg({ acertoMaquinaCm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">cm</span>
                    </div>
                  </label>
                </div>
              )}
            </div>

            {/* AVISO DE BOCA ÚTIL (EX.: 98 CM ÚTEIS EM BOBINA 100 CM) OU EMENDA SOMENTE COM CONFIRMAÇÃO */}
            {isBobina && bobDiag && bobDiag.limiteMotivo === "roletes_boca_util" && (
              <div
                role="status"
                data-testid="bobina-aviso-boca-util"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs"
                style={{
                  borderColor: bobDiag.ajusteBocaUtilConfirmado ? "var(--crm-accent)" : "var(--crm-amber)",
                  backgroundColor: bobDiag.ajusteBocaUtilConfirmado
                    ? "var(--crm-accent-soft)"
                    : "var(--crm-amber-soft)",
                  color: bobDiag.ajusteBocaUtilConfirmado
                    ? "var(--crm-accent)"
                    : "var(--crm-amber-fg)",
                }}
              >
                <span className="font-semibold">
                  {bobDiag.ajusteBocaUtilConfirmado ? (
                    <>
                      Confirmado na mídia de {formatNumberBR(bobDiag.bocaBobinaCm, 0, 0)} cm: impressão
                      inteira em{" "}
                      <strong>
                        {formatNumberBR(bobDiag.larguraImpressaUtilCm, 0, 1)}×
                        {formatNumberBR(bobDiag.alturaImpressaUtilCm, 0, 1)} cm úteis
                      </strong>{" "}
                      (sem emenda).
                    </>
                  ) : (
                    <>
                      Atenção: a bobina de {formatNumberBR(bobDiag.bocaBobinaCm, 0, 0)} cm tem apenas{" "}
                      <strong>{formatNumberBR(bobDiag.bocaUtilCm, 0, 1)} cm úteis</strong> (roletes). Se
                      mantiver nesta mídia, a impressão ficará em{" "}
                      <strong>
                        {formatNumberBR(bobDiag.larguraImpressaUtilCm, 0, 1)}×
                        {formatNumberBR(bobDiag.alturaImpressaUtilCm, 0, 1)} cm
                      </strong>{" "}
                      (sem emenda).
                    </>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!bobDiag.ajusteBocaUtilConfirmado && (
                    <button
                      type="button"
                      data-testid="btn-confirmar-boca-util"
                      onClick={() =>
                        updateBobCfg({ ajustarNaBocaUtil: true, confirmarEmenda: false })
                      }
                      className="rounded-md px-2.5 py-1 text-[11px] font-bold transition hover:opacity-90"
                      style={{
                        backgroundColor: "var(--crm-accent)",
                        color: "var(--crm-accent-fg)",
                      }}
                    >
                      Confirmar {formatNumberBR(bobDiag.bocaUtilCm, 0, 0)} cm úteis
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="btn-forcar-emenda-bobina"
                    onClick={() =>
                      updateBobCfg({ ajustarNaBocaUtil: false, confirmarEmenda: true })
                    }
                    className="rounded-md border border-border-strong bg-surface px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-surface-elevated"
                  >
                    Emendar (sobrep. {formatNumberBR(bobCfg.sobreposicaoEmendaCm ?? 1, 0, 1)}cm)
                  </button>
                </div>
              </div>
            )}

            {isBobina && bobDiag && bobDiag.precisaEmenda && (
              <div
                role="alert"
                data-testid="bobina-aviso-emenda"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs"
                style={{
                  borderColor: bobDiag.emendaConfirmada ? "var(--crm-accent)" : "var(--crm-coral)",
                  backgroundColor: bobDiag.emendaConfirmada
                    ? "var(--crm-accent-soft)"
                    : "var(--crm-coral-soft)",
                  color: bobDiag.emendaConfirmada ? "var(--crm-accent)" : "var(--crm-coral-fg)",
                }}
              >
                <span className="font-semibold">
                  {bobDiag.emendaConfirmada ? (
                    <>
                      Emenda confirmada: <strong>{bobDiag.numeroFaixas} faixas</strong> na bobina{" "}
                      {formatNumberBR(bobDiag.bocaBobinaCm, 0, 0)} cm (sobreposição{" "}
                      {formatNumberBR(bobDiag.sobreposicaoEmendaCm, 0, 1)} cm RIP).
                    </>
                  ) : (
                    <>
                      Atenção: o tamanho excede a largura útil da{" "}
                      {bobDiag.limiteMotivo === "excede_maquina" ? "máquina" : "mídia"} (
                      {formatNumberBR(bobDiag.bocaUtilCm, 0, 1)} cm) — calculado com{" "}
                      <strong>emenda em {bobDiag.numeroFaixas} faixas</strong> (sobreposição{" "}
                      {formatNumberBR(bobDiag.sobreposicaoEmendaCm, 0, 1)} cm). Confirme a emenda ou
                      troque para uma mídia maior.
                    </>
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold">
                    <span>Sobrep.:</span>
                    <div className="flex h-6 w-14 items-center rounded border border-border-strong bg-surface px-1 text-foreground">
                      <SafeTechInput
                        value={formatNumberBR(bobCfg.sobreposicaoEmendaCm ?? 1, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 20)
                            updateBobCfg({ sobreposicaoEmendaCm: n });
                        }}
                      />
                      <span className="text-[10px] text-muted-foreground">cm</span>
                    </div>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 py-1 text-[11px] font-bold text-foreground">
                    <input
                      type="checkbox"
                      data-testid="toggle-confirmar-emenda-bobina"
                      checked={Boolean(bobDiag.emendaConfirmada)}
                      onChange={(e) =>
                        updateBobCfg({
                          confirmarEmenda: e.target.checked,
                          ...(e.target.checked ? { ajustarNaBocaUtil: false } : {}),
                        })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    <span>Confirmar emenda</span>
                  </label>
                </div>
              </div>
            )}

            {sobraCfg.enabled && (
              <div className="flex flex-wrap items-end justify-between gap-2.5 border-t border-border pt-2">
                <div className="flex flex-wrap items-end gap-2.5">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Posição da {isBainhaChecked ? "bainha" : "bolsa"}
                    </span>
                    <select
                      value={sobraCfg.modo}
                      onChange={(e) => {
                        const nextModo = e.target.value as
                          | "cima_baixo"
                          | "laterais"
                          | "menor_2"
                          | "maior_2"
                          | "todos_4"
                          | "um_lado"
                          | "personalizado";
                        updateSobra({ modo: nextModo });
                      }}
                      className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                    >
                      {isBainhaChecked ? (
                        <>
                          <option value="todos_4">4 lados — Todos os lados (Lona c/ Ilhós)</option>
                          <option value="cima_baixo">2 lados — Cima e Baixo</option>
                          <option value="laterais">2 lados — Laterais Esq./Dir.</option>
                          <option value="um_lado">Apenas 1 lado</option>
                          <option value="personalizado">Personalizado (Cima / Baixo / Esq / Dir)</option>
                        </>
                      ) : (
                        <>
                          <option value="cima_baixo">2 lados — Cima e Baixo (Banner)</option>
                          <option value="laterais">2 lados — Laterais Esq./Dir. (Banner)</option>
                          <option value="todos_4">4 lados — Todos os lados</option>
                          <option value="menor_2">2 lados menores (automático)</option>
                          <option value="maior_2">2 lados maiores (automático)</option>
                          <option value="um_lado">Apenas 1 lado</option>
                          <option value="personalizado">Personalizado (Cima / Baixo / Esq / Dir)</option>
                        </>
                      )}
                    </select>
                  </label>

                  {sobraCfg.modo === "um_lado" && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold text-muted-foreground">Qual lado</span>
                      <select
                        value={sobraCfg.ladoUnico ?? "cima"}
                        onChange={(e) =>
                          updateSobra({
                            ladoUnico: e.target.value as "cima" | "baixo" | "esquerda" | "direita",
                          })
                        }
                        className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                      >
                        <option value="cima">Cima</option>
                        <option value="baixo">Baixo</option>
                        <option value="esquerda">Esquerdo</option>
                        <option value="direita">Direito</option>
                      </select>
                    </label>
                  )}

                  {sobraCfg.modo !== "personalizado" ? (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Tamanho da {isBainhaChecked ? "bainha" : "bolsa"} (cm)
                      </span>
                      <div className="flex h-8 w-24 items-center rounded-md border border-border-strong bg-surface px-1.5">
                        <SafeTechInput
                          value={formatNumberBR(sobraCfg.valorCm, 0, 1)}
                          align="right"
                          title="Digite a medida por lado em centímetros"
                          onCommit={(raw) => {
                            const n = parsePtNumber(raw);
                            if (n !== null && n >= 0 && n <= 200) updateSobra({ valorCm: n });
                          }}
                        />
                        <span className="text-xs text-muted-foreground">cm</span>
                      </div>
                    </label>
                  ) : (
                    <div className="flex flex-wrap items-end gap-2">
                      {(
                        [
                          { key: "cimaCm", label: "Cima (cm)" },
                          { key: "baixoCm", label: "Baixo (cm)" },
                          { key: "esquerdaCm", label: "Esq. (cm)" },
                          { key: "direitaCm", label: "Dir. (cm)" },
                        ] as const
                      ).map((f) => (
                        <label key={f.key} className="flex flex-col gap-0.5">
                          <span className="text-xs font-semibold text-muted-foreground">{f.label}</span>
                          <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                            <SafeTechInput
                              value={formatNumberBR(sobraCfg[f.key], 0, 1)}
                              align="right"
                              onCommit={(raw) => {
                                const n = parsePtNumber(raw);
                                if (n !== null && n >= 0 && n <= 200) updateSobra({ [f.key]: n });
                              }}
                            />
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {sobraRes.enabled && sobraRes.resumo && (
                  <span
                    data-testid="bolsa-sobra-resumo"
                    className="rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground"
                  >
                    Final {formatNumberBR(plano.larguraCm, 0, 1)}×{formatNumberBR(plano.alturaCm, 0, 1)} cm → c/{" "}
                    {isBainhaChecked ? "bainha" : "bolsa"}{" "}
                    <strong>
                      {formatNumberBR(sobraRes.larguraComSobraCm, 0, 1)}×
                      {formatNumberBR(sobraRes.alturaComSobraCm, 0, 1)} cm
                    </strong>{" "}
                    ({sobraRes.resumo})
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* CONFIGURAÇÃO DINÂMICA DE CORTE DE CHAPA RÍGIDA (SERRA / ROUTER CNC / LASER) */}
      {isChapa && (() => {
        const inferredModo = inferirModoCorteChapa(planoCalc?.machine);
        const corteCfg: CorteChapaConfig =
          plano.corteChapaConfig ?? defaultCorteChapaConfig(inferredModo);
        const sp = resolveCorteChapaSpacingMm(corteCfg);
        const showPvcLaserWarn = corteCfg.modoCorte === "laser" && isPvcMaterialName(subName);

        const updateCorte = (patch: Partial<CorteChapaConfig>) =>
          onChangePlano((pl) => ({
            ...pl,
            corteChapaConfig: { ...corteCfg, ...patch },
          }));

        const selectModoCorte = (nextModo: CorteChapaModo) => {
          const base = defaultCorteChapaConfig(nextModo);
          onChangePlano((pl) => ({
            ...pl,
            corteChapaConfig: {
              ...base,
              ...(pl.corteChapaConfig ?? {}),
              modoCorte: nextModo,
              margemBordaMm:
                pl.corteChapaConfig?.modoCorte === nextModo
                  ? pl.corteChapaConfig.margemBordaMm
                  : base.margemBordaMm,
            },
          }));
        };

        return (
          <div
            data-testid="corte-chapa-config-bar"
            className="space-y-2 rounded-lg border border-border bg-surface-elevated px-3 py-2.5 text-[12.5px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-foreground">
                  Máquina de Corte / Nesting da Chapa:
                </span>
                <div className="inline-flex flex-wrap rounded-md border border-border-strong bg-surface p-0.5 text-xs">
                  {(
                    [
                      { id: "padrao_serra", label: "Padrão / Serra" },
                      { id: "router_cnc", label: "Router CNC" },
                      { id: "laser", label: "Corte a Laser" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`corte-chapa-modo-${opt.id}`}
                      onClick={() => selectModoCorte(opt.id)}
                      className={`rounded-md px-2.5 py-0.5 font-semibold transition ${
                        corteCfg.modoCorte === opt.id
                          ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                          : "text-foreground hover:bg-surface-elevated"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="rounded-md border border-border-strong bg-surface px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                Espaçamento real: {formatNumberBR(sp.totalMm, 0, 1)} mm • Borda:{" "}
                {formatNumberBR(sp.bordaMm, 0, 1)} mm
              </span>
            </div>

            {corteCfg.modoCorte === "padrao_serra" && (
              <div className="flex flex-wrap items-end gap-3 border-t border-border pt-2">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Espaçamento entre cortes (mm)
                  </span>
                  <div className="flex h-8 w-24 items-center rounded-md border border-border-strong bg-surface px-1.5">
                    <SafeTechInput
                      value={formatNumberBR(corteCfg.espacamentoPadraoMm, 0, 1)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0 && n <= 50)
                          updateCorte({ espacamentoPadraoMm: n });
                      }}
                    />
                    <span className="text-[11px] text-muted-foreground">mm</span>
                  </div>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Margem borda chapa (mm)
                  </span>
                  <div className="flex h-8 w-24 items-center rounded-md border border-border-strong bg-surface px-1.5">
                    <SafeTechInput
                      value={formatNumberBR(corteCfg.margemBordaMm, 0, 1)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0 && n <= 100) updateCorte({ margemBordaMm: n });
                      }}
                    />
                    <span className="text-[11px] text-muted-foreground">mm</span>
                  </div>
                </label>
              </div>
            )}

            {corteCfg.modoCorte === "router_cnc" && (
              <div className="flex flex-wrap items-end gap-2.5 border-t border-border pt-2">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Fresa</span>
                  <select
                    value={corteCfg.tipoFresa}
                    onChange={(e) => updateCorte({ tipoFresa: e.target.value })}
                    className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                  >
                    {FRESA_ROUTER_OPCOES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Ø Fresa (mm)</span>
                  <div className="flex items-center gap-1">
                    <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.diametroFresaMm, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0.5 && n <= 30)
                            updateCorte({ diametroFresaMm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">mm</span>
                    </div>
                    <div className="hidden items-center gap-0.5 sm:inline-flex">
                      {DIAMETROS_FRESA_MM.slice(0, 5).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => updateCorte({ diametroFresaMm: d })}
                          className={`h-7 rounded border px-1.5 font-mono text-[11px] font-bold transition ${
                            corteCfg.diametroFresaMm === d
                              ? "border-[var(--crm-accent)] bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                              : "border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Folga seg. (mm)</span>
                  <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={formatNumberBR(corteCfg.folgaSegurancaMm, 0, 1)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0 && n <= 50) updateCorte({ folgaSegurancaMm: n });
                      }}
                    />
                    <span className="text-[10.5px] text-muted-foreground">mm</span>
                  </div>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Borda chapa (mm)</span>
                  <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={formatNumberBR(corteCfg.margemBordaMm, 0, 1)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0 && n <= 100) updateCorte({ margemBordaMm: n });
                      }}
                    />
                    <span className="text-[10.5px] text-muted-foreground">mm</span>
                  </div>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Passes Z</span>
                  <div className="flex h-8 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={String(corteCfg.passesZ)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw, true);
                        if (n !== null && n >= 1 && n <= 20) updateCorte({ passesZ: n });
                      }}
                    />
                  </div>
                </label>

                <span className="mb-1 rounded-md bg-info-bg px-2 py-1 font-mono text-[11px] font-bold text-info-fg">
                  Ø{formatNumberBR(corteCfg.diametroFresaMm, 0, 1)} +{" "}
                  {formatNumberBR(corteCfg.folgaSegurancaMm, 0, 1)} ={" "}
                  {formatNumberBR(sp.totalMm, 0, 1)} mm
                </span>
              </div>
            )}

            {corteCfg.modoCorte === "laser" && (
              <div className="space-y-2 border-t border-border pt-2">
                <div className="flex flex-wrap items-end gap-2.5">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Operação</span>
                    <select
                      value={corteCfg.operacaoLaser}
                      onChange={(e) =>
                        updateCorte({
                          operacaoLaser: e.target.value as "corte" | "gravacao" | "corte_gravacao",
                        })
                      }
                      className="h-8 rounded-md border border-border-strong bg-surface px-2 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                    >
                      <option value="corte">Corte</option>
                      <option value="gravacao">Gravação</option>
                      <option value="corte_gravacao">Corte + Gravação</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Potência (%)</span>
                    <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.potenciaPct, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 1 && n <= 100) updateCorte({ potenciaPct: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">%</span>
                    </div>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Velocidade (mm/s)
                    </span>
                    <div className="flex h-8 w-24 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.velocidadeMmS, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 1 && n <= 1000) updateCorte({ velocidadeMmS: n });
                        }}
                      />
                      <span className="text-[10px] text-muted-foreground">mm/s</span>
                    </div>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Passes</span>
                    <div className="flex h-8 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={String(corteCfg.passesLaser)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw, true);
                          if (n !== null && n >= 1 && n <= 20) updateCorte({ passesLaser: n });
                        }}
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Kerf (mm)</span>
                    <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.kerfMm, 1, 2)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 5) updateCorte({ kerfMm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">mm</span>
                    </div>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Folga (mm)</span>
                    <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.folgaLaserMm, 1, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 30) updateCorte({ folgaLaserMm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">mm</span>
                    </div>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Borda (mm)</span>
                    <div className="flex h-8 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={formatNumberBR(corteCfg.margemBordaMm, 0, 1)}
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          if (n !== null && n >= 0 && n <= 100) updateCorte({ margemBordaMm: n });
                        }}
                      />
                      <span className="text-[10.5px] text-muted-foreground">mm</span>
                    </div>
                  </label>
                </div>

                {showPvcLaserWarn && (
                  <div
                    role="alert"
                    className="rounded-md border px-2.5 py-1.5 text-xs font-semibold"
                    style={{
                      borderColor: "var(--crm-coral)",
                      backgroundColor: "var(--crm-coral-soft)",
                      color: "var(--crm-coral-fg)",
                    }}
                  >
                    Atenção: substrato com PVC não deve ser cortado a Laser CO2 (libera gás cloro
                    tóxico/corrosivo). Recomendado alternar para Router CNC ou Corte Padrão.
                  </div>
                )}
              </div>
            )}

            {/* AVISO DE CHAPA EXCEDENDO ÁREA ÚTIL (FATIAMENTO SEM SOBREPOSIÇÃO AUTOMÁTICA) */}
            {planoCalc?.chapaDiagnostico &&
              (planoCalc.chapaDiagnostico.fatiada || planoCalc.chapaDiagnostico.ajustadoNaAreaUtil) && (() => {
                const cd = planoCalc.chapaDiagnostico!;
                return (
                  <div
                    role="status"
                    data-testid="chapa-aviso-fatiamento"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs"
                    style={{
                      borderColor:
                        cd.fatiamentoConfirmado || cd.ajustadoNaAreaUtil
                          ? "var(--crm-accent)"
                          : "var(--crm-amber)",
                      backgroundColor:
                        cd.fatiamentoConfirmado || cd.ajustadoNaAreaUtil
                          ? "var(--crm-accent-soft)"
                          : "var(--crm-amber-soft)",
                      color:
                        cd.fatiamentoConfirmado || cd.ajustadoNaAreaUtil
                          ? "var(--crm-accent)"
                          : "var(--crm-amber-fg)",
                    }}
                  >
                    <span className="font-semibold">
                      {cd.ajustadoNaAreaUtil ? (
                        <>
                          Peça ajustada à área útil da chapa (
                          <strong>
                            {formatNumberBR(cd.chapaUtilWCm, 0, 1)}×
                            {formatNumberBR(cd.chapaUtilHCm, 0, 1)} cm
                          </strong>
                          ) sem fatiar.
                        </>
                      ) : (
                        <>
                          A peça excede a área útil da chapa (
                          {formatNumberBR(cd.chapaUtilWCm, 0, 1)}×
                          {formatNumberBR(cd.chapaUtilHCm, 0, 1)} cm) — dividida em{" "}
                          <strong>
                            {cd.colsFatiamento}×{cd.rowsFatiamento} partes
                          </strong>{" "}
                          lado a lado (sem sobreposição).
                        </>
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cd.cabeNaChapaFisica && !cd.ajustadoNaAreaUtil && (
                        <button
                          type="button"
                          onClick={() =>
                            updateCorte({ ajustarNaAreaUtil: true, confirmarFatiamento: false })
                          }
                          className="rounded-md px-2.5 py-1 text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--crm-accent)",
                            color: "var(--crm-accent-fg)",
                          }}
                        >
                          Ajustar à área útil (sem fatiar)
                        </button>
                      )}
                      {cd.fatiada && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 py-1 text-[11px] font-bold text-foreground">
                          <input
                            type="checkbox"
                            checked={cd.fatiamentoConfirmado}
                            onChange={(e) =>
                              updateCorte({
                                confirmarFatiamento: e.target.checked,
                                ...(e.target.checked ? { ajustarNaAreaUtil: false } : {}),
                              })
                            }
                            className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                          />
                          <span>Confirmar fatiamento</span>
                        </label>
                      )}
                    </div>
                  </div>
                );
              })()}
          </div>
        );
      })()}

      {/* ESPECIALIZAÇÃO CONTEXTUAL: CHAPA RETALHO | BLOCOS VIAS | REVISTA CADERNOS */}
      {(isChapa || isBloco || isEditorial) && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-info/30 bg-info-bg px-2.5 py-2 text-[12px]">
          {isChapa && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-info-fg">Cobrança da Chapa:</span>
              <select
                aria-label="Modo de cobrança da chapa"
                value={plano.chapaModoCobranca ?? "auto"}
                onChange={(e) =>
                  onChangePlano((pl) => ({
                    ...pl,
                    chapaModoCobranca: e.target.value as "auto" | "fracao_m2" | "chapa_inteira",
                  }))
                }
                className="h-7 rounded-md border border-info/35 bg-surface px-2 text-[12px] font-medium text-foreground outline-hidden focus:border-primary"
              >
                <option value="auto">
                  Padrão do material (
                  {planoCalc?.substrate?.regras_calculo_json?.calcula_fracao_digital
                    ? "Fração por m² / Retalho"
                    : "Chapa inteira"}
                  )
                </option>
                <option value="fracao_m2">Fração proporcional por m² (usar pedaço / retalho)</option>
                <option value="chapa_inteira">Chapa inteira (consumo total da placa)</option>
              </select>
              <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-info-fg ring-1 ring-sky-200">
                {calculaFracaoChapa ? "Cobrando m² utilizado" : "Cobrando chapa inteira"}
              </span>
            </div>
          )}

          {isBloco && (() => {
            const capaCfg = plano.blocoCapaContracapaConfig ?? {
              incluirCapa: false,
              descricaoCapa: "Capa Offset/Kraft 180g",
              custoUnitarioCapa: 0.45,
              incluirContracapa: false,
              descricaoContracapa: "Contracapa Cartão Duplex/Paraná",
              custoUnitarioContracapa: 0.65,
            };
            const capaCalc = calcularCapaContracapaBloco(plano, quantidadeItem);
            const updateCapaCfg = (patch: Partial<typeof capaCfg>) =>
              onChangePlano((pl) => ({
                ...pl,
                blocoCapaContracapaConfig: { ...capaCfg, ...patch },
              }));
            return (
            <div className="flex w-full flex-wrap items-center gap-3">
              <span className="rounded-md bg-warning-bg px-2 py-0.5 text-[11px] font-bold text-warning-fg">
                Configuração de Bloco / Talão
              </span>
              <label className="flex items-center gap-1.5 font-medium text-foreground">
                <span>Vias:</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={numVias}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(20, parseInt(e.target.value || "1", 10) || 1));
                    onChangePlano((pl) => ({ ...pl, numVias: v }));
                  }}
                  className="h-7 w-16 rounded-md border border-border-strong bg-surface px-2 text-center font-mono text-[12px] font-bold text-foreground outline-hidden focus:border-primary"
                />
              </label>
              <label className="flex items-center gap-1.5 font-medium text-foreground">
                <span>Folhas / Jogos por bloco:</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={folhasPorBloco}
                  onChange={(e) => {
                    const f = Math.max(1, Math.min(500, parseInt(e.target.value || "50", 10) || 1));
                    onChangePlano((pl) => ({ ...pl, folhasPorBloco: f }));
                  }}
                  className="h-7 w-20 rounded-md border border-border-strong bg-surface px-2 text-center font-mono text-[12px] font-bold text-foreground outline-hidden focus:border-primary"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2 border-l border-border pl-2.5">
                <label className="flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
                  <input
                    type="checkbox"
                    data-testid="toggle-bloco-capa"
                    checked={capaCfg.incluirCapa}
                    onChange={(e) => updateCapaCfg({ incluirCapa: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  <span>Capa</span>
                </label>
                {capaCfg.incluirCapa && (
                  <div className="flex h-7 w-24 items-center rounded-md border border-border-strong bg-surface px-1.5">
                    <span className="text-[10.5px] text-muted-foreground">R$</span>
                    <SafeTechInput
                      value={formatNumberBR(capaCfg.custoUnitarioCapa, 2)}
                      align="right"
                      title="Custo unitário da capa por bloco"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0) updateCapaCfg({ custoUnitarioCapa: n });
                      }}
                    />
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
                  <input
                    type="checkbox"
                    data-testid="toggle-bloco-contracapa"
                    checked={capaCfg.incluirContracapa}
                    onChange={(e) => updateCapaCfg({ incluirContracapa: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  <span>Contracapa</span>
                </label>
                {capaCfg.incluirContracapa && (
                  <div className="flex h-7 w-24 items-center rounded-md border border-border-strong bg-surface px-1.5">
                    <span className="text-[10.5px] text-muted-foreground">R$</span>
                    <SafeTechInput
                      value={formatNumberBR(capaCfg.custoUnitarioContracapa, 2)}
                      align="right"
                      title="Custo unitário da contracapa rígida por bloco"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0) updateCapaCfg({ custoUnitarioContracapa: n });
                      }}
                    />
                  </div>
                )}
              </div>
              {quantidadeItem > 0 && (
                <span className="font-mono text-[11.5px] font-semibold text-muted-foreground">
                  Total: {formatNumberBR(quantidadeItem * numVias * folhasPorBloco, 0)} folhas ({numVias}v ×{" "}
                  {folhasPorBloco}f)
                  {capaCalc.custoTotal > 0
                    ? ` • +R$ ${formatNumberBR(capaCalc.custoTotal, 2)} capa/contracapa`
                    : ""}
                </span>
              )}
            </div>
            );
          })()}

          {isEditorial && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-md bg-info-bg px-2 py-0.5 text-[11px] font-bold text-info-fg">
                Cadernos & Editorial
              </span>
              <label className="flex items-center gap-1.5 font-medium text-foreground">
                <span>Págs / Caderno:</span>
                <select
                  value={pagsPorCaderno}
                  onChange={(e) => {
                    const p = Math.max(4, parseInt(e.target.value, 10) || 16);
                    onChangePlano((pl) => ({ ...pl, paginasPorCaderno: p, ehPaginado: true }));
                  }}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 font-mono text-[12px] font-semibold text-foreground outline-hidden focus:border-primary"
                >
                  <option value={4}>4 págs (1 dobra)</option>
                  <option value={8}>8 págs (2 dobras)</option>
                  <option value={16}>16 págs (padrão Offset)</option>
                  <option value={32}>32 págs (alta pag.)</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 font-medium text-foreground">
                <span>Formato Caderno:</span>
                <select
                  value={plano.papelCaderno ?? "folha_grande"}
                  onChange={(e) =>
                    onChangePlano((pl) => ({
                      ...pl,
                      papelCaderno: e.target.value as "folha_grande" | "a3_digital",
                      ehPaginado: true,
                    }))
                  }
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-[12px] font-medium text-foreground outline-hidden focus:border-primary"
                >
                  <option value="folha_grande">Folha Grande (Offset)</option>
                  <option value="a3_digital">Folha A3 / Digital</option>
                </select>
              </label>
              <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-[11.5px] font-semibold text-info-fg ring-1 ring-indigo-200">
                {qtdCadernosCalc} {qtdCadernosCalc === 1 ? "caderno" : "cadernos"}
                {planoCalc?.chapasOffsetTotal ? ` · ${planoCalc.chapasOffsetTotal} chapas` : ""}
              </span>
            </div>
          )}
        </div>
      )}

      {/* EXTRAS TÉCNICOS DO PLANO: TINTA BRANCA UV + PERÍMETRO REAL DE CORTE */}
      {(() => {
        const uvCfg = plano.tintaBrancaUvConfig ?? {
          enabled: false,
          modo: "calco_total" as const,
          custoM2: 18,
          fatorVelocidade: 1.5,
        };
        const perimCfg = plano.cortePerimetroConfig ?? {
          enabled: false,
          tipoCorte: "reto" as const,
          fatorComplexidade: 1,
          perimetroManualPorPecaM: null,
          custoMetroLinear: 0,
        };
        const perimLive = calcularPerimetroRealPlanoM(plano, Math.max(0, quantidadeItem));

        const updateUv = (patch: Partial<typeof uvCfg>) =>
          onChangePlano((pl) => ({
            ...pl,
            tintaBrancaUvConfig: { ...uvCfg, ...patch },
          }));

        const updatePerim = (patch: Partial<typeof perimCfg>) =>
          onChangePlano((pl) => ({
            ...pl,
            cortePerimetroConfig: { ...perimCfg, ...patch },
          }));

        return (
          <div
            data-testid="extras-tecnicos-plano-bar"
            className="flex flex-col gap-2 rounded-md border border-border bg-surface-elevated px-2.5 py-2 text-xs"
          >
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-foreground">
                <input
                  type="checkbox"
                  data-testid="toggle-tinta-branca-uv"
                  checked={uvCfg.enabled}
                  onChange={(e) => updateUv({ enabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                <span>Tinta Branca / Calço UV</span>
              </label>

              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-foreground">
                <input
                  type="checkbox"
                  data-testid="toggle-corte-perimetro"
                  checked={perimCfg.enabled}
                  onChange={(e) => updatePerim({ enabled: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                <span>Perímetro de Corte (Plotter / Router / Laser)</span>
              </label>

              {(planoCalc?.custoTintaBrancaUv ?? 0) > 0 && (
                <span
                  data-testid="badge-custo-tinta-branca"
                  className="rounded-md bg-info-bg px-2 py-0.5 font-mono text-[11px] font-bold text-info-fg"
                >
                  +R$ {formatNumberBR(planoCalc?.custoTintaBrancaUv ?? 0, 2)} tinta branca
                </span>
              )}
              {perimCfg.enabled && (
                <span
                  data-testid="badge-perimetro-real"
                  className="rounded-md bg-warning-bg px-2 py-0.5 font-mono text-[11px] font-bold text-warning-fg"
                >
                  Perímetro real: {formatNumberBR(perimLive.perimetroTotalM, 2)} m
                </span>
              )}
            </div>

            {uvCfg.enabled && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                <span className="text-[11px] font-semibold text-muted-foreground">Modo UV:</span>
                {(["calco_total", "seletivo", "sanduiche_2x"] as const).map((modoKey) => {
                  const preset = TINTA_BRANCA_UV_PRESETS[modoKey];
                  const active = uvCfg.modo === modoKey;
                  return (
                    <button
                      key={modoKey}
                      type="button"
                      onClick={() =>
                        updateUv({ modo: modoKey, fatorVelocidade: preset.fatorVel })
                      }
                      className={`h-7 rounded-md border px-2 text-[11px] font-semibold transition ${
                        active
                          ? "border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-accent)]"
                          : "border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <label className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <span>Custo R$/m²:</span>
                  <div className="flex h-7 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={formatNumberBR(uvCfg.custoM2, 2)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0) updateUv({ custoM2: n });
                      }}
                    />
                  </div>
                </label>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <span>Passada (×):</span>
                  <div className="flex h-7 w-16 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={formatNumberBR(uvCfg.fatorVelocidade, 1)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 1 && n <= 4) updateUv({ fatorVelocidade: n });
                      }}
                    />
                  </div>
                </label>
              </div>
            )}

            {perimCfg.enabled && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                <span className="text-[11px] font-semibold text-muted-foreground">Tipo corte:</span>
                <select
                  aria-label="Tipo de corte por perímetro"
                  value={perimCfg.tipoCorte}
                  onChange={(e) => {
                    const nextTipo = e.target.value as keyof typeof FATOR_CORTE_PERIMETRO_PRESETS;
                    const preset = FATOR_CORTE_PERIMETRO_PRESETS[nextTipo];
                    updatePerim({
                      tipoCorte: nextTipo,
                      fatorComplexidade: preset.fator,
                    });
                  }}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-[11.5px] font-semibold text-foreground outline-hidden focus:border-primary"
                >
                  {(
                    Object.keys(FATOR_CORTE_PERIMETRO_PRESETS) as Array<
                      keyof typeof FATOR_CORTE_PERIMETRO_PRESETS
                    >
                  ).map((k) => (
                    <option key={k} value={k}>
                      {FATOR_CORTE_PERIMETRO_PRESETS[k].label}
                    </option>
                  ))}
                </select>

                {perimCfg.tipoCorte === "manual" && (
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                    <span>m / peça:</span>
                    <div className="flex h-7 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                      <SafeTechInput
                        value={
                          perimCfg.perimetroManualPorPecaM
                            ? formatNumberBR(perimCfg.perimetroManualPorPecaM, 2)
                            : ""
                        }
                        placeholder="Ex: 1,80"
                        align="right"
                        onCommit={(raw) => {
                          const n = parsePtNumber(raw);
                          updatePerim({
                            perimetroManualPorPecaM: n !== null && n >= 0 ? n : null,
                          });
                        }}
                      />
                    </div>
                  </label>
                )}

                <label className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <span>Taxa direta R$/m (opc.):</span>
                  <div className="flex h-7 w-20 items-center rounded-md border border-border-strong bg-surface px-1">
                    <SafeTechInput
                      value={formatNumberBR(perimCfg.custoMetroLinear ?? 0, 2)}
                      align="right"
                      onCommit={(raw) => {
                        const n = parsePtNumber(raw);
                        if (n !== null && n >= 0) updatePerim({ custoMetroLinear: n });
                      }}
                    />
                  </div>
                </label>
              </div>
            )}
          </div>
        );
      })()}

      {/* GRADE TÉCNICA PRINCIPAL EM 3 BLOCOS RESPONSIVOS (todos os campos editáveis + labels claros) */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        {/* BLOCO 1: MATERIAL E FORMATOS */}
        <div className="overflow-hidden rounded-md border border-border">
          <div className="border-b border-border bg-surface-elevated px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Material & Formatos
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls}>Material</div>
            <div className={`${readOnlyCellCls} truncate font-sans font-semibold`} title={subName}>
              <span className="truncate">{subName}</span>
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Preço do Material (R$/fl, R$/chapa ou R$/m²)">
              Preço Mat.
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={pmDisplay}
                placeholder="Automático"
                onCommit={handleCommitPm}
                title="Digite o custo por folha/m² ou deixe vazio para usar o cadastro"
              />
              <AutoBadge
                visible={
                  plano.custoUnitarioSubstratoOverride !== null &&
                  plano.custoUnitarioSubstratoOverride !== undefined
                }
                onClick={() =>
                  onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: null }))
                }
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Formato da Folha Mãe / Chapa / Largura da Bobina">
              Form. Mat.
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={fmDisplay}
                placeholder="Ex: 66x96"
                onCommit={handleCommitFm}
                title="Formato da Folha/Chapa (ex: 66x96) ou largura da bobina em cm"
              />
              <AutoBadge
                visible={Boolean(plano.folhaMaeLarguraCmOverride || plano.folhaMaeAlturaCmOverride)}
                onClick={() =>
                  onChangePlano((pl) => ({
                    ...pl,
                    folhaMaeLarguraCmOverride: null,
                    folhaMaeAlturaCmOverride: null,
                  }))
                }
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Formato Final do produto (Largura x Altura em cm)">
              Form. Final
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={ffDisplay}
                placeholder="Ex: 9x5"
                onCommit={handleCommitFf}
                title="Digite Largura x Altura em cm (ex: 21x29,7)"
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Quantidade de peças por folha de impressão (aceita 18, 3x6 ou 9TR)">
              Montagem
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={moDisplay}
                placeholder="Auto"
                onCommit={handleCommitMo}
                title="Montagem (ex: 18, 3x6, 9TR ou vazio para automático)"
              />
              <AutoBadge
                visible={
                  plano.montagemManualOverride !== null &&
                  plano.montagemManualOverride !== undefined
                }
                onClick={() =>
                  onChangePlano((pl) => ({
                    ...pl,
                    montagemManualOverride: null,
                    montagemTexto: null,
                    tiroRetiro: false,
                  }))
                }
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Formato de Corte para entrada na máquina (ex: 33x48)">
              Form. Máq.
            </div>
            <div className={valueCellCls}>
              {isBobina ? (
                <div className={`${readOnlyCellCls} w-full`}>{fcDisplay || "Rolo"}</div>
              ) : (
                <>
                  <SafeTechInput
                    value={fcDisplay}
                    placeholder="Auto"
                    onCommit={handleCommitFc}
                    title="Formato de corte na máquina (ex: 33x48) ou vazio para automático"
                  />
                  <AutoBadge
                    visible={plano.cutMode === "manual"}
                    onClick={() => onChangePlano((pl) => ({ ...pl, cutMode: "auto" }))}
                  />
                </>
              )}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Espaço de refile / medianiz entre peças (mm)">
              Refile (mm)
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={formatNumberBR(liReVal, 0)}
                align="right"
                onCommit={handleCommitRefile}
                title="Linhas / refile entre peças em mm"
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Margem de sangria ao redor de cada peça (mm)">
              Sangria (mm)
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={formatNumberBR(sangriaEfetiva, 0)}
                align="right"
                onCommit={handleCommitSangria}
                title="Sangria em mm (ex: 0 ou 3)"
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Percentual de apara geométrica e aproveitamento">
              Apara / Pinça
            </div>
            <div className={readOnlyCellCls}>
              <span>{`${formatNumberBR(planoCalc?.aparaPct ?? 0, 1)}%`}</span>
              <span className="text-[11px] text-muted-foreground">
                {sangriaEfetiva > 0 ? "Sangrado" : "Sem sangra"}
              </span>
            </div>
          </div>
        </div>

        {/* BLOCO 2: PRODUÇÃO, ACERTOS E PERDAS */}
        <div className="overflow-hidden rounded-md border border-border">
          <div className="border-b border-border bg-surface-elevated px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Produção & Perdas
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Quantidade de modelos/artes diferentes na tiragem">
              Modelos
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={String(plano.numeroModelos ?? 1)}
                align="right"
                onCommit={(raw) => {
                  const n = parsePtNumber(raw, true);
                  if (n !== null && n >= 1 && n <= 500) {
                    onChangePlano((pl) => ({ ...pl, numeroModelos: n }));
                  }
                }}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Páginas ou lâminas do plano">
              Páginas / Lâm.
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={String(plano.paginasOuVias || 1)}
                align="right"
                onCommit={(raw) => {
                  const n = parsePtNumber(raw, true);
                  if (n !== null && n >= 1 && n <= 1000) {
                    onChangePlano((pl) => ({
                      ...pl,
                      paginasOuVias: n,
                      ehPaginado: n > 1,
                    }));
                  }
                }}
              />
              <button
                type="button"
                onClick={() =>
                  onChangePlano((pl) => ({ ...pl, ehPaginado: !pl.ehPaginado }))
                }
                title="Alternar se este plano é paginado (revista/livro)"
                className={`mr-1 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                  plano.ehPaginado
                    ? "bg-info-bg text-info-fg"
                    : "bg-surface-elevated text-muted-foreground hover:bg-surface-elevated"
                }`}
              >
                {plano.ehPaginado ? "Paginado" : "Simples"}
              </button>
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Faca especial de corte & vinco ou matriz CNC">
              Faca / Matriz
            </div>
            <div className={readOnlyCellCls}>
              <span className={matrizAtiva ? "font-semibold text-warning-fg" : "text-muted-foreground"}>
                {matrizAtiva ? "Ativa" : "Não usa"}
              </span>
              {onToggleMatriz && (
                <button
                  type="button"
                  onClick={onToggleMatriz}
                  className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-foreground ring-1 ring-slate-300 hover:bg-surface-elevated"
                >
                  {matrizAtiva ? "Desativar" : "Ativar"}
                </button>
              )}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Quantidade de acertos / trocas de chapa ou modelo">
              Acertos
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={String(numeroAcertos)}
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim();
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, numeroAcertosOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned, true);
                  if (n !== null && n >= 0 && n <= 500) {
                    onChangePlano((pl) => ({ ...pl, numeroAcertosOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.numeroAcertosOverride !== null &&
                  plano.numeroAcertosOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, numeroAcertosOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Quantidade total de cliques digitais ou chapas">
              Cliques
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={cliquesTotal > 0 ? String(cliquesTotal) : ""}
                placeholder="0"
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim();
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, cliquesTotalOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned, true);
                  if (n !== null && n >= 0) {
                    onChangePlano((pl) => ({ ...pl, cliquesTotalOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.cliquesTotalOverride !== null &&
                  plano.cliquesTotalOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, cliquesTotalOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Valor unitário do clique / cópia na máquina">
              R$ / Click
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={
                  clickUnit > 0
                    ? `${clickFaixa ? `${clickFaixa} ` : ""}${formatNumberBR(clickUnit, 2)}`
                    : ""
                }
                placeholder="0,00"
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim();
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, clickPrecoUnitarioOverride: null }));
                    return;
                  }
                  const numOnly = cleaned.replace(/[^\d.,]/g, "");
                  const n = parsePtNumber(numOnly);
                  if (n !== null && n >= 0) {
                    onChangePlano((pl) => ({ ...pl, clickPrecoUnitarioOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.clickPrecoUnitarioOverride !== null &&
                  plano.clickPrecoUnitarioOverride !== undefined
                }
                onClick={() =>
                  onChangePlano((pl) => ({ ...pl, clickPrecoUnitarioOverride: null }))
                }
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Percentual de quebra / margem técnica de perda (%)">
              Quebra (%)
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={`${formatNumberBR(quPct, 2)}%`}
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim().replace("%", "");
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, quebraPctOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned);
                  if (n !== null && n >= 0 && n <= 100) {
                    onChangePlano((pl) => ({ ...pl, quebraPctOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.quebraPctOverride !== null && plano.quebraPctOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, quebraPctOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Folhas extras de perda / setup">
              Perda (fls)
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={folhasPerda > 0 ? `${formatNumberBR(folhasPerda, 0)} fl` : "0"}
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim().replace(/\s*fl$/i, "");
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, perdaFolhasOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned, true);
                  if (n !== null && n >= 0) {
                    onChangePlano((pl) => ({ ...pl, perdaFolhasOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.perdaFolhasOverride !== null && plano.perdaFolhasOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, perdaFolhasOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Passadas / impressões líquidas na máquina">
              Impressões
            </div>
            <div className={`${readOnlyCellCls} justify-end font-semibold text-foreground`}>
              {formatNumberBR(impressoes, 0)}
            </div>
          </div>
        </div>

        {/* BLOCO 3: VELOCIDADE, TEMPOS E CONSUMO */}
        <div className="overflow-hidden rounded-md border border-border">
          <div className="border-b border-border bg-surface-elevated px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Tempos & Consumo
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Velocidade nominal de produção da máquina">
              Velocidade
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={
                  velocidadeAtual > 0
                    ? `${formatNumberBR(velocidadeAtual, 0)} ${isBobina ? "m²/h" : "fl/h"}`
                    : ""
                }
                placeholder="Auto"
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim().replace(/\s*(fl\/h|m²\/h|m2\/h)$/i, "");
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, velocidadeNominalOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned, !isBobina);
                  if (n !== null && n > 0) {
                    onChangePlano((pl) => ({ ...pl, velocidadeNominalOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.velocidadeNominalOverride !== null &&
                  plano.velocidadeNominalOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, velocidadeNominalOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Tempo de acerto / preparação (em minutos, ou digite ex: 0,5h)">
              T. Acerto
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={`${formatNumberBR(acertoMinAtual, 0)} min`}
                align="right"
                title="Digite em minutos (ex: 15) ou horas com 'h' (ex: 0,25h)"
                onCommit={(raw) => {
                  const cleaned = raw.trim().toLowerCase();
                  if (!cleaned || cleaned === "auto") {
                    onChangePlano((pl) => ({ ...pl, tempoAcertoMinOverride: null }));
                    return;
                  }
                  if (cleaned.endsWith("h")) {
                    const hrs = parsePtNumber(cleaned.slice(0, -1));
                    if (hrs !== null && hrs >= 0) {
                      onChangePlano((pl) => ({
                        ...pl,
                        tempoAcertoMinOverride: Math.round(hrs * 60),
                      }));
                    }
                    return;
                  }
                  const mins = parsePtNumber(cleaned.replace(/\s*min$/, ""));
                  if (mins !== null && mins >= 0) {
                    onChangePlano((pl) => ({ ...pl, tempoAcertoMinOverride: mins }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.tempoAcertoMinOverride !== null &&
                  plano.tempoAcertoMinOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, tempoAcertoMinOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Tempo líquido de impressão (horas)">
              T. Impr.
            </div>
            <div className={`${readOnlyCellCls} justify-end`}>
              {`${formatNumberBR(hImpr, 2)} h`}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Tempo total de máquina (horas — editável)">
              T. Total Máq.
            </div>
            <div className={valueCellCls}>
              <SafeTechInput
                value={`${formatNumberBR(hTotal, 2)} h`}
                align="right"
                onCommit={(raw) => {
                  const cleaned = raw.trim().replace(/\s*h$/i, "");
                  if (!cleaned || cleaned.toLowerCase() === "auto") {
                    onChangePlano((pl) => ({ ...pl, horasMaquinaOverride: null }));
                    return;
                  }
                  const n = parsePtNumber(cleaned);
                  if (n !== null && n > 0 && n <= 1000) {
                    onChangePlano((pl) => ({ ...pl, horasMaquinaOverride: n }));
                  }
                }}
              />
              <AutoBadge
                visible={
                  plano.horasMaquinaOverride !== null &&
                  plano.horasMaquinaOverride !== undefined
                }
                onClick={() => onChangePlano((pl) => ({ ...pl, horasMaquinaOverride: null }))}
              />
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Consumo total de material para produzir este plano">
              Qtd. Material
            </div>
            <div className={`${readOnlyCellCls} justify-end font-bold text-foreground`}>
              {qtdMat}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Peso total estimado do material (kg)">
              Peso Total
            </div>
            <div className={`${readOnlyCellCls} justify-end`}>{pesoMat}</div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Lombada calculada pela espessura e nº de páginas">
              Lombada
            </div>
            <div className={`${readOnlyCellCls} justify-end`}>
              {planoCalc?.lombadaMm ? `${formatNumberBR(planoCalc.lombadaMm, 1)} mm` : "—"}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Custo direto de impressão / cliques na máquina">
              Impressão R$
            </div>
            <div className={`${readOnlyCellCls} justify-end`}>
              {planoCalc ? `R$ ${formatNumberBR(planoCalc.custoImpressaoInsumos, 2)}` : "—"}
            </div>
          </div>

          <div className={cellRowCls}>
            <div className={labelCellCls} title="Custo total de matéria-prima neste plano">
              Material R$
            </div>
            <div className={`${readOnlyCellCls} justify-end font-semibold text-foreground`}>
              {planoCalc ? `R$ ${formatNumberBR(planoCalc.custoSubstrato, 2)}` : "—"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
