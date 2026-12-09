"use client";

import React, { useState } from "react";
import type { MachineRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { parseGe4MontagemInput } from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import type { CalculatedPlanoResult } from "@/lib/metrikgraf/orcamentos/calculator";
import type { MachineDensityMode } from "@/lib/metrikgraf/validators/cadastros";
import type { OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";

function parsePtNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/** Input numérico seguro com estado local em string (evita bug de Backspace / concatenação). */
function SafeGe4Input({
  value,
  onCommit,
  placeholder,
  title,
  className = "",
  align = "left",
}: {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
  title?: string;
  className?: string;
  align?: "left" | "right";
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const commit = () => {
    setEditing(false);
    if (draft !== value) {
      onCommit(draft);
    }
  };

  return (
    <input
      type="text"
      value={editing ? draft : value}
      placeholder={placeholder}
      title={title}
      onFocus={() => {
        setDraft(value);
        setEditing(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
          e.currentTarget.blur();
        }
      }}
      className={`h-5 w-full bg-transparent px-1 font-mono text-[11px] leading-none text-slate-900 outline-none focus:bg-amber-50 focus:ring-1 focus:ring-sky-500 ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    />
  );
}

export interface Ge4PlanoTechGridProps {
  plano: OrcamentoPlanoDraft;
  planoCalc: CalculatedPlanoResult | undefined;
  sangriaMm: number;
  matrizAtiva: boolean;
  compatiblePrinters: MachineRecord[];
  activeDensityModes: MachineDensityMode[];
  onChangePlano: (updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft) => void;
  onChangeSangriaMm: (nextMm: number) => void;
  onChangeMachine: (machineCodeOrId: string) => void;
  onChangeDensity: (densId: string) => void;
}

export function Ge4PlanoTechGrid({
  plano,
  planoCalc,
  sangriaMm,
  matrizAtiva,
  compatiblePrinters,
  activeDensityModes,
  onChangePlano,
  onChangeSangriaMm,
  onChangeMachine,
  onChangeDensity,
}: Ge4PlanoTechGridProps) {
  const isBobina = planoCalc?.substratoTipo === "bobina";
  const isChapa = planoCalc?.substratoTipo === "chapa";

  const fmW = planoCalc?.folhaMaeWCm ?? 66;
  const fmH = planoCalc?.folhaMaeHCm ?? 96;
  const fcW = planoCalc?.corteMaqWCm ?? plano.manualCutWCm ?? 33;
  const fcH = planoCalc?.corteMaqHCm ?? plano.manualCutHCm ?? 32;
  const fcN = Math.max(1, planoCalc?.formatoCorteN ?? plano.manualCutParts ?? 1);
  const cols = Math.max(1, planoCalc?.colunas ?? 1);
  const rows = Math.max(1, planoCalc?.linhas ?? 1);
  const pecasPorFolha = Math.max(1, planoCalc?.pecasPorFolha ?? 1);
  const ffTotal = Math.max(1, planoCalc?.pecasPorFolhaMae ?? pecasPorFolha * fcN);

  const subName =
    planoCalc?.substrate?.nome ?? plano.substratoNome ?? "Selecione o material";
  const precoUnitSub = planoCalc?.custoUnitarioSubstratoAplicado ?? 0;
  const precoKg = planoCalc?.precoKgSubstrato ?? 0;
  const unitLabel = isBobina ? "m²" : isChapa ? "ch" : "fl";
  const pmDisplay =
    precoKg > 0 && !isBobina && !isChapa
      ? `${formatNumberBR(precoKg, 2)}/kg = ${formatNumberBR(precoUnitSub, 2)}/${unitLabel}`
      : `${formatNumberBR(precoUnitSub, 2)}/${unitLabel}`;

  const fmDisplay = isBobina
    ? `Bob ${formatNumberBR(fmW, 0)}cm`
    : `${formatNumberBR(fmW, 0)}×${formatNumberBR(fmH, 0)}cm`;

  const ffDisplay = `${formatNumberBR(plano.larguraCm, plano.larguraCm % 1 === 0 ? 0 : 1)}×${formatNumberBR(plano.alturaCm, plano.alturaCm % 1 === 0 ? 0 : 1)} = ${ffTotal}`;

  const moDisplay =
    plano.montagemTexto && plano.montagemTexto.trim()
      ? `${cols} × ${rows} = ${pecasPorFolha} (${plano.montagemTexto})`
      : `${cols} × ${rows} = ${pecasPorFolha}`;

  const fcDisplay = isBobina
    ? `${formatNumberBR(fmW, 0)}cm (rolo)`
    : `${formatNumberBR(fcW, fcW % 1 === 0 ? 0 : 1)}×${formatNumberBR(fcH, fcH % 1 === 0 ? 0 : 1)} = ${fcN}`;

  const sangriaEfetiva = plano.aberturaSangriaMm ?? sangriaMm;
  const abDisplay = `${formatNumberBR(sangriaEfetiva, 0)} × ${formatNumberBR(sangriaEfetiva, 0)} mm`;
  const liReVal = plano.linhasRefileMm ?? 0;
  const liReDisplay = `${formatNumberBR(liReVal, 0)} / ${formatNumberBR(liReVal, 0)} mm`;

  const selectedDens = activeDensityModes.find(
    (m) => m.id === (planoCalc?.densidadeModoId ?? plano.densidadeModoId),
  );
  const densSigla = selectedDens?.ge4_sigla || selectedDens?.label || plano.densidade;
  const maqNomeCurto = planoCalc?.machine?.nome ?? plano.maquinaNome ?? "Máquina";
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
    hAcerto + hImpr > 0
      ? hAcerto + hImpr
      : (planoCalc?.tempoMinAplicado ?? 0) / 60;
  const qtdMat = isBobina
    ? `${formatNumberBR(planoCalc?.metrosQuadradosTotais ?? 0, 2)} m²`
    : `${formatNumberBR(planoCalc?.folhasInteirasEstoque ?? 0, 0)} ${unitLabel}`;
  const pesoMat = `${formatNumberBR(planoCalc?.pesoEstimadoKg ?? 0, 2)} kg`;
  const cliquesTotal = planoCalc?.cliquesTotal ?? 0;
  const clickUnit = planoCalc?.clickPrecoUnitario ?? 0;
  const clickFaixa = planoCalc?.clickFaixaLabel ?? null;

  const corLabel = plano.cores.toUpperCase();
  const isDuplex = corLabel.includes("X4") || corLabel.includes("X1") || corLabel.includes("X2");
  const qualLabel = selectedDens
    ? selectedDens.id.includes("hq")
      ? "HQ"
      : selectedDens.id.includes("leve")
        ? "Leve"
        : "Média"
    : plano.densidade;

  const handleCommitPm = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: null }));
      return;
    }
    // Se digitou algo contendo "=", pega o valor após "=" (preço por folha)
    const part = cleaned.includes("=") ? cleaned.split("=").pop() ?? cleaned : cleaned;
    const numStr = part.replace(/\/.*$/, "").replace(/[^\d.,]/g, "");
    const n = parsePtNumber(numStr);
    if (n !== null && n >= 0) {
      onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: n }));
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
    // Também aceita "3x6" ou "3*6"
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
    const cleaned = raw.trim();
    if (!cleaned || cleaned.toLowerCase() === "auto") {
      onChangePlano((pl) => ({ ...pl, cutMode: "auto" }));
      return;
    }
    // Aceita "33x32", "33×32 = 6", "32x48"
    const m = /^(\d+(?:[.,]\d+)?)\s*[xX×]\s*(\d+(?:[.,]\d+)?)(?:\s*=\s*(\d+))?/.exec(cleaned);
    if (!m) return;
    const wRaw = parsePtNumber(m[1]!);
    const hRaw = parsePtNumber(m[2]!);
    if (!wRaw || !hRaw || wRaw < 5 || hRaw < 5) return;

    // Clamping físico imediato contra a folha mãe
    const maxW = Math.max(fmW, fmH);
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

  const handleCommitAb = (raw: string) => {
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

  const handleCommitLiRe = (raw: string) => {
    const m = /^(\d+(?:[.,]\d+)?)/.exec(raw.trim());
    const n = m ? parsePtNumber(m[1]!) : 0;
    if (n !== null && n >= 0 && n <= 100) {
      onChangePlano((pl) => ({ ...pl, linhasRefileMm: n }));
    }
  };

  const handleCommitNm = (raw: string) => {
    const n = parseInt(raw.trim(), 10);
    if (Number.isFinite(n) && n >= 1 && n <= 999) {
      onChangePlano((pl) => ({ ...pl, numeroModelos: n }));
    }
  };

  const lblCls =
    "border-b border-r border-slate-200 bg-[#edf7ea] px-1.5 py-0.5 text-[10.5px] font-medium text-slate-700 whitespace-nowrap select-none";
  const valCls =
    "border-b border-r border-slate-200 bg-white px-1 py-0.5 font-mono text-[11px] text-slate-900 whitespace-nowrap overflow-hidden text-ellipsis";
  const roValCls =
    "border-b border-r border-slate-200 bg-slate-50/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 whitespace-nowrap overflow-hidden text-ellipsis";
  const emptyCls =
    "border-b border-r border-slate-200 bg-slate-200/55 px-1.5 py-0.5 text-[10px] text-slate-400";

  return (
    <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-xs">
      <table className="w-full table-fixed border-collapse text-[11px]">
        <colgroup>
          {/* Col 1: Material..Apara */}
          <col className="w-[54px]" />
          <col className="w-[152px]" />
          {/* Col 2: AF..T3/PO */}
          <col className="w-[46px]" />
          <col className="w-[62px]" />
          {/* Col 3: MI frente..POV */}
          <col className="w-[58px]" />
          <col className="w-[122px]" />
          {/* Col 4: NA..Peso_mat */}
          <col className="w-[60px]" />
          <col className="w-[74px]" />
        </colgroup>
        <tbody>
          {/* Linha 1 */}
          <tr>
            <td className={lblCls}>Material</td>
            <td className={`${valCls} font-sans font-medium`} title={subName}>
              {subName}
            </td>
            <td className={lblCls}>AF</td>
            <td className={emptyCls} />
            <td className={`${lblCls} !text-blue-800 font-semibold`} title="Máquina de Impressão Frente">
              MI frente
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <div className="flex items-center">
                <select
                  aria-label="Máquina de Impressão"
                  value={maqCode}
                  onChange={(e) => onChangeMachine(e.target.value)}
                  className="h-5 min-w-0 flex-1 bg-transparent px-1 font-mono text-[10.5px] font-semibold text-slate-900 outline-none focus:bg-amber-50"
                  title={`${maqNomeCurto} (${densSigla})`}
                >
                  {compatiblePrinters.map((m) => (
                    <option key={m.id} value={m.preset_origem_codigo || m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
                {activeDensityModes.length > 0 && (
                  <select
                    aria-label="Modo / Qualidade GE4"
                    value={planoCalc?.densidadeModoId ?? plano.densidadeModoId ?? activeDensityModes[0]?.id ?? ""}
                    onChange={(e) => onChangeDensity(e.target.value)}
                    className="h-5 w-[72px] shrink-0 border-l border-slate-200 bg-sky-50/70 px-0.5 font-mono text-[10px] font-semibold text-sky-900 outline-none focus:bg-amber-50"
                    title="Qualidade / Densidade de Impressão (GE4)"
                  >
                    {activeDensityModes.map((dm) => (
                      <option key={dm.id} value={dm.id}>
                        {dm.ge4_sigla || dm.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </td>
            <td className={lblCls} title="Número de Acertos">
              NA
            </td>
            <td className={`${roValCls} text-right`}>1</td>
          </tr>

          {/* Linha 2 */}
          <tr>
            <td className={lblCls} title="Preço do Material (editável: digite R$/fl ou limpe para automático)">
              PM
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <div className="flex items-center">
                <SafeGe4Input
                  value={pmDisplay}
                  onCommit={handleCommitPm}
                  title="Preço do Material — digite valor por folha/m² ou deixe vazio para automático"
                />
                {plano.custoUnitarioSubstratoOverride !== null &&
                  plano.custoUnitarioSubstratoOverride !== undefined && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangePlano((pl) => ({ ...pl, custoUnitarioSubstratoOverride: null }))
                      }
                      className="px-1 text-[9px] font-semibold text-sky-700 hover:text-sky-900"
                      title="Restaurar preço automático"
                    >
                      Auto
                    </button>
                  )}
              </div>
            </td>
            <td className={lblCls}>CTP</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Impressão Verso">
              IV verso
            </td>
            <td className={isDuplex ? roValCls : emptyCls}>
              {isDuplex ? (plano.tiroRetiro ? "Tiro-Retiro" : "Verso") : ""}
            </td>
            <td className={lblCls} title="Quantidade de Cliques / Chapas">
              QC
            </td>
            <td className={`${cliquesTotal > 0 ? roValCls : emptyCls} text-right`}>
              {cliquesTotal > 0 ? `${cliquesTotal}` : ""}
            </td>
          </tr>

          {/* Linha 3 */}
          <tr>
            <td className={lblCls} title="Formato da Folha Mãe / Bobina / Chapa">
              FM
            </td>
            <td className={roValCls}>{fmDisplay}</td>
            <td className={lblCls}>PR</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Quebra Consolidada (%)">
              QU
            </td>
            <td className={roValCls}>{`${formatNumberBR(quPct, 2)} %`}</td>
            <td className={lblCls} title="Faixa / Preço unitário do Click">
              TC
            </td>
            <td className={`${clickUnit > 0 ? roValCls : emptyCls} text-right`}>
              {clickUnit > 0
                ? `${clickFaixa ?? ""} ${formatNumberBR(clickUnit, 2)}`
                : ""}
            </td>
          </tr>

          {/* Linha 4 */}
          <tr>
            <td className={lblCls} title="Formato Final e Peças por Folha Mãe">
              FF
            </td>
            <td className={roValCls}>{ffDisplay}</td>
            <td className={lblCls}>P2</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Impressão / Qualidade">
              IM / QI
            </td>
            <td className={roValCls}>{`Polic / ${qualLabel}`}</td>
            <td className={lblCls}>Lâminas</td>
            <td className={`${roValCls} text-right`}>{plano.paginasOuVias || 1}</td>
          </tr>

          {/* Linha 5 */}
          <tr>
            <td className={lblCls} title="Montagem por Folha de Corte (aceita número, 3x6 ou 9TR)">
              MO
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <div className="flex items-center">
                <SafeGe4Input
                  value={moDisplay}
                  onCommit={handleCommitMo}
                  title="Montagem (ex.: 18, 3x6, 9TR ou vazio para Auto)"
                />
                {plano.montagemManualOverride !== null &&
                  plano.montagemManualOverride !== undefined && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangePlano((pl) => ({
                          ...pl,
                          montagemManualOverride: null,
                          montagemTexto: null,
                          tiroRetiro: false,
                        }))
                      }
                      className="px-1 text-[9px] font-semibold text-sky-700 hover:text-sky-900"
                      title="Voltar para montagem automática"
                    >
                      Auto
                    </button>
                  )}
              </div>
            </td>
            <td className={lblCls} title="Número de Modelos">
              NM
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <SafeGe4Input
                value={String(plano.numeroModelos ?? 1)}
                onCommit={handleCommitNm}
                title="Número de modelos diferentes na mesma tiragem"
              />
            </td>
            <td className={lblCls}>NU / PG</td>
            <td className={plano.paginasOuVias > 1 ? roValCls : emptyCls}>
              {plano.paginasOuVias > 1 ? `${plano.paginasOuVias} pág` : ""}
            </td>
            <td className={lblCls} title="Número de Impressões (Passadas líquidas)">
              N°_Impr.
            </td>
            <td className={`${roValCls} text-right`}>{formatNumberBR(impressoes, 0)}</td>
          </tr>

          {/* Linha 6 */}
          <tr>
            <td className={lblCls} title="Formato de Corte na Máquina (editável: ex. 33x32 ou 32x48)">
              FC
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <div className="flex items-center">
                {isBobina ? (
                  <span className="px-1 font-mono text-[11px] text-slate-700">{fcDisplay}</span>
                ) : (
                  <SafeGe4Input
                    value={fcDisplay}
                    onCommit={handleCommitFc}
                    title="Formato de Corte (ex.: 33x32, 32x48 ou vazio para Auto)"
                  />
                )}
                {plano.cutMode === "manual" && !isBobina && (
                  <button
                    type="button"
                    onClick={() => onChangePlano((pl) => ({ ...pl, cutMode: "auto" }))}
                    className="px-1 text-[9px] font-semibold text-sky-700 hover:text-sky-900"
                    title="Voltar para corte automático"
                  >
                    Auto
                  </button>
                )}
              </div>
            </td>
            <td className={lblCls} title="Faca Especial / Matriz">
              FA
            </td>
            <td className={matrizAtiva ? roValCls : emptyCls}>{matrizAtiva ? "Sim" : ""}</td>
            <td className={lblCls}>NB / NS</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Tempo de Acerto da Máquina (h)">
              Acerto
            </td>
            <td className={`${roValCls} text-right`}>{`${formatNumberBR(hAcerto, 2)}h`}</td>
          </tr>

          {/* Linha 7 */}
          <tr>
            <td className={lblCls} title="Linhas / Refile entre peças (mm)">
              LI / RE
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <SafeGe4Input
                value={liReDisplay}
                onCommit={handleCommitLiRe}
                title="Linhas / Refile em mm"
              />
            </td>
            <td className={lblCls} title="Lombada calculada (mm)">
              LO
            </td>
            <td className={planoCalc?.lombadaMm ? roValCls : emptyCls}>
              {planoCalc?.lombadaMm ? `${formatNumberBR(planoCalc.lombadaMm, 1)}` : ""}
            </td>
            <td className={lblCls}>MV</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Tempo de Impressão (h)">
              T.Impr.
            </td>
            <td className={`${roValCls} text-right`}>{`${formatNumberBR(hImpr, 2)}h`}</td>
          </tr>

          {/* Linha 8 */}
          <tr>
            <td className={lblCls} title="Abertura / Sangria entre peças (mm)">
              AB
            </td>
            <td className="border-b border-r border-slate-200 bg-white p-0">
              <SafeGe4Input
                value={abDisplay}
                onCommit={handleCommitAb}
                title="Sangria / Abertura em mm (ex.: 0 ou 3)"
              />
            </td>
            <td className={lblCls}>T1 / PO</td>
            <td className={emptyCls} />
            <td className={lblCls}>LV</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Tempo Total de Impressão + Acerto (h)">
              Total
            </td>
            <td className={`${roValCls} text-right font-semibold text-slate-900`}>
              {`${formatNumberBR(hTotal, 2)}h`}
            </td>
          </tr>

          {/* Linha 9 */}
          <tr>
            <td className={lblCls} title="Sangrado / Lado da Pinça">
              SA / LP
            </td>
            <td className={roValCls}>{`${sangriaEfetiva > 0 ? "Sim" : "Não"} / Maior`}</td>
            <td className={lblCls}>T2 / PO</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Velocidade Nominal da Máquina">
              VE
            </td>
            <td className={roValCls} title={planoCalc?.machineVelocidadeLabel ?? ""}>
              {planoCalc?.velocidadeNominalAplicada
                ? `${formatNumberBR(planoCalc.velocidadeNominalAplicada, 0)} ${isBobina ? "m²/h" : "fl/h"}`
                : ""}
            </td>
            <td className={lblCls} title="Quantidade de Material (folhas inteiras / m²)">
              Qtd_mat
            </td>
            <td className={`${roValCls} text-right font-semibold text-slate-900`}>{qtdMat}</td>
          </tr>

          {/* Linha 10 */}
          <tr>
            <td className={lblCls} title="Percentual de Apara / Perda Geométrica">
              Apara
            </td>
            <td className={roValCls}>{`${formatNumberBR(planoCalc?.aparaPct ?? 0, 1, 1)} %`}</td>
            <td className={lblCls}>T3 / PO</td>
            <td className={emptyCls} />
            <td className={lblCls} title="Perda Fixa / Quebra (folhas)">
              POV
            </td>
            <td className={roValCls}>
              {planoCalc?.folhasPerda ? `${planoCalc.folhasPerda} fl` : ""}
            </td>
            <td className={lblCls} title="Peso Estimado do Material (kg)">
              Peso_mat
            </td>
            <td className={`${roValCls} text-right`}>{pesoMat}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
