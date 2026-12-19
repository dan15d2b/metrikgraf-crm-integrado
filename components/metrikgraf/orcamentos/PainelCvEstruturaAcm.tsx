"use client";

import React, { useState } from "react";
import { Layers, Maximize2, Wrench } from "lucide-react";
import {
  PainelEstruturaMetalon,
  computarEstruturaMetalon,
  type EstruturaMetalonUiConfig,
} from "@/components/metrikgraf/orcamentos/PainelEstruturaMetalon";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import { calcularCompensacaoAcmCmPorLado } from "@/lib/metrikgraf/orcamentos/cvRules";
import type { OrcamentoPlanoDraft } from "@/lib/metrikgraf/validators/orcamentos";

interface PainelCvEstruturaAcmProps {
  plano: OrcamentoPlanoDraft;
  quantidade: number;
  permiteEstruturaMetalica: boolean;
  permiteBandejaAcm: boolean;
  espessuraSubstratoMm?: number;
  podeVerCustos: boolean;
  onUpdatePlano: (updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft) => void;
  onExpandVisual: () => void;
}

export function PainelCvEstruturaAcm({
  plano,
  quantidade,
  permiteEstruturaMetalica,
  permiteBandejaAcm,
  espessuraSubstratoMm,
  podeVerCustos,
  onUpdatePlano,
  onExpandVisual,
}: PainelCvEstruturaAcmProps) {
  const defaultTab: "metalon" | "acm" =
    permiteBandejaAcm &&
    (plano.chapaConfig?.tipoServico === "bandeja_acm" ||
      plano.chapaConfig?.tipoServico === "totem_3d")
      ? "acm"
      : permiteEstruturaMetalica
        ? "metalon"
        : "acm";

  const [tab, setTab] = useState<"metalon" | "acm">(defaultTab);
  const activeTab: "metalon" | "acm" =
    tab === "acm" && !permiteBandejaAcm
      ? "metalon"
      : tab === "metalon" && !permiteEstruturaMetalica
        ? "acm"
        : tab;

  const chapaCfg = plano.chapaConfig ?? {
    tipoServico: "chapa_plana" as const,
    fatiamentoModo: "automatico" as const,
    colunasManuais: 1,
    linhasManuais: 1,
    dobraUniforme: true,
    dobraSuperiorCm: 3.5,
    dobraInferiorCm: 3.5,
    dobraEsquerdaCm: 3.5,
    dobraDireitaCm: 3.5,
    retornoDobraCm: 0,
    juntaDilatacaoCm: 1,
    profundidadeTotemCm: 25,
    facesTotem: 2 as const,
    diametroFresaMm: 6,
    distanciaEntrePecasMm: 10,
    margemBordaChapaMm: 15,
    espessuraAcmMm: espessuraSubstratoMm && espessuraSubstratoMm >= 1 ? espessuraSubstratoMm : 3,
    folgaEncaixeMm: 2,
  };

  const isBandejaAtiva =
    permiteBandejaAcm &&
    (chapaCfg.tipoServico === "bandeja_acm" || chapaCfg.tipoServico === "totem_3d");
  const espessuraAcmMm = chapaCfg.espessuraAcmMm ?? (espessuraSubstratoMm && espessuraSubstratoMm >= 1 ? espessuraSubstratoMm : 3);
  const folgaEncaixeMm = chapaCfg.folgaEncaixeMm ?? 2;
  const compensacaoAcmCm = isBandejaAtiva
    ? calcularCompensacaoAcmCmPorLado({ espessuraAcmMm, folgaEncaixeMm })
    : 0;

  const defaultMetalon: EstruturaMetalonUiConfig = {
    enabled: false,
    perfilLarguraMm: 25,
    perfilAlturaMm: 25,
    profundidadeCm: 0,
    espacamentoVerticalMaxCm: 100,
    montantesOverride: null,
    custoPorBarra: 64,
    pesoPorMetroKg: 1.32,
    recuoPerimetralCm: compensacaoAcmCm,
  };

  const mCfg: EstruturaMetalonUiConfig = {
    ...defaultMetalon,
    ...(plano.metalonConfig ?? {}),
    recuoPerimetralCm:
      plano.metalonConfig?.recuoPerimetralCm && plano.metalonConfig.recuoPerimetralCm > 0
        ? plano.metalonConfig.recuoPerimetralCm
        : compensacaoAcmCm,
  };

  const mRes = computarEstruturaMetalon(plano.larguraCm, plano.alturaCm, quantidade, mCfg);

  const updateChapa = (patch: Partial<typeof chapaCfg>) => {
    const nextChapa = { ...chapaCfg, ...patch };
    const nextBandeja =
      nextChapa.tipoServico === "bandeja_acm" || nextChapa.tipoServico === "totem_3d";
    const nextComp = nextBandeja
      ? calcularCompensacaoAcmCmPorLado({
          espessuraAcmMm: nextChapa.espessuraAcmMm ?? 3,
          folgaEncaixeMm: nextChapa.folgaEncaixeMm ?? 2,
        })
      : 0;
    onUpdatePlano((pl) => ({
      ...pl,
      chapaConfig: nextChapa,
      metalonConfig: pl.metalonConfig
        ? { ...pl.metalonConfig, recuoPerimetralCm: nextComp }
        : pl.metalonConfig,
    }));
  };

  const [expanded, setExpanded] = useState(Boolean(mCfg.enabled || isBandejaAtiva));
  const isPanelActive = Boolean(mCfg.enabled || isBandejaAtiva || expanded);

  if (!isPanelActive) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 shadow-2xs">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Wrench className="h-3.5 w-3.5 text-slate-500" />
          <span className="font-semibold text-slate-700">
            Estrutura Metálica / Bandeja ACM
          </span>
          <span className="text-slate-500">(desativada)</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {permiteEstruturaMetalica && (
            <button
              type="button"
              onClick={() => {
                setTab("metalon");
                setExpanded(true);
                onUpdatePlano((pl) => ({
                  ...pl,
                  metalonConfig: {
                    ...mCfg,
                    enabled: true,
                    recuoPerimetralCm: mCfg.recuoPerimetralCm ?? compensacaoAcmCm,
                  },
                }));
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
            >
              <Wrench className="h-3.5 w-3.5" />
              Ativar Estrutura Metálica
            </button>
          )}
          {permiteBandejaAcm && (
            <button
              type="button"
              onClick={() => {
                setTab("acm");
                setExpanded(true);
                updateChapa({ tipoServico: "bandeja_acm" });
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
            >
              <Layers className="h-3.5 w-3.5" />
              Ativar Bandeja ACM
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-300 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Comunicação Visual — Estrutura & Bandeja
          </span>
          <div className="flex items-center gap-1">
            {permiteEstruturaMetalica && (
              <button
                type="button"
                onClick={() => setTab("metalon")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "metalon"
                    ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-2xs"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                Estrutura Metálica (Metalon)
              </button>
            )}
            {permiteBandejaAcm && (
              <button
                type="button"
                onClick={() => setTab("acm")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "acm"
                    ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-2xs"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Bandeja ACM / V-Groove
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExpandVisual}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Abrir Raio-X / Corte Ampliado
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              onUpdatePlano((pl) => ({
                ...pl,
                metalonConfig: pl.metalonConfig ? { ...pl.metalonConfig, enabled: false } : pl.metalonConfig,
                chapaConfig: pl.chapaConfig ? { ...pl.chapaConfig, tipoServico: "chapa_plana" } : pl.chapaConfig,
              }));
            }}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Desativar
          </button>
        </div>
      </div>

      <div className="p-4">
        {activeTab === "metalon" && permiteEstruturaMetalica && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={mCfg.enabled}
                  onChange={(e) => {
                    const nextEnabled = e.target.checked;
                    if (!nextEnabled) setExpanded(false);
                    onUpdatePlano((pl) => ({
                      ...pl,
                      metalonConfig: {
                        ...mCfg,
                        enabled: nextEnabled,
                        recuoPerimetralCm: mCfg.recuoPerimetralCm ?? compensacaoAcmCm,
                      },
                    }));
                  }}
                  className="h-4 w-4 accent-[var(--crm-accent)]"
                />
                Incluir cálculo e desenho de Estrutura Metálica neste plano
              </label>

              {compensacaoAcmCm > 0 && (
                <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-900">
                  Compensação ACM ({formatNumberBR(espessuraAcmMm, 0, 1)}mm + {formatNumberBR(folgaEncaixeMm, 0, 1)}mm folga): estrutura reduzida em{" "}
                  <strong className="font-mono">-{formatNumberBR(compensacaoAcmCm, 2)} cm/lado</strong> (
                  {formatNumberBR(mRes.larguraCm, 1)}×{formatNumberBR(mRes.alturaCm, 1)} cm)
                </span>
              )}
            </div>

            <PainelEstruturaMetalon
              larguraCm={plano.larguraCm}
              alturaCm={plano.alturaCm}
              quantidade={quantidade}
              config={mCfg}
              resultado={mRes}
              podeVerCustos={podeVerCustos}
              onChangeConfig={(patch) =>
                onUpdatePlano((pl) => ({
                  ...pl,
                  metalonConfig: {
                    ...mCfg,
                    ...patch,
                    enabled: patch.enabled ?? true,
                    recuoPerimetralCm:
                      patch.recuoPerimetralCm ?? mCfg.recuoPerimetralCm ?? compensacaoAcmCm,
                  },
                }))
              }
            />
          </div>
        )}

        {activeTab === "acm" && permiteBandejaAcm && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex flex-col gap-1">
                <label className="block text-xs font-semibold text-slate-700">Tipo de Montagem ACM</label>
                <select
                  value={chapaCfg.tipoServico}
                  onChange={(e) =>
                    updateChapa({
                      tipoServico: e.target.value as "chapa_plana" | "bandeja_acm" | "totem_3d",
                    })
                  }
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 outline-hidden focus:border-indigo-500"
                >
                  <option value="chapa_plana">Chapa Plana (sem dobra)</option>
                  <option value="bandeja_acm">Bandeja ACM (Dobra V-Groove)</option>
                  <option value="totem_3d">Totem 3D / Caixa ACM</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Espessura do ACM (mm)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  step={0.5}
                  value={espessuraAcmMm}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v >= 1) updateChapa({ espessuraAcmMm: v });
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs font-bold text-slate-900 outline-hidden focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Folga de Encaixe (mm/lado)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={folgaEncaixeMm}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v >= 0) updateChapa({ folgaEncaixeMm: v });
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs font-bold text-slate-900 outline-hidden focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Aba de Dobra (cm)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={chapaCfg.dobraSuperiorCm}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      updateChapa({
                        dobraUniforme: true,
                        dobraSuperiorCm: v,
                        dobraInferiorCm: v,
                        dobraEsquerdaCm: v,
                        dobraDireitaCm: v,
                      });
                    }
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs font-bold text-slate-900 outline-hidden focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">Retorno Interno (cm)</label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  step={0.5}
                  value={chapaCfg.retornoDobraCm}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v) && v >= 0) updateChapa({ retornoDobraCm: v });
                  }}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs font-bold text-slate-900 outline-hidden focus:border-indigo-500"
                />
              </div>
            </div>

            {isBandejaAtiva && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                    Medida Externa da Bandeja ACM
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-indigo-950">
                    {formatNumberBR(plano.larguraCm, 1)} × {formatNumberBR(plano.alturaCm, 1)} cm
                  </div>
                  <div className="mt-0.5 text-[11px] text-indigo-800">
                    Planificada (com abas):{" "}
                    <strong className="font-mono">
                      {formatNumberBR(
                        plano.larguraCm +
                          chapaCfg.dobraEsquerdaCm +
                          chapaCfg.dobraDireitaCm +
                          chapaCfg.retornoDobraCm * 2,
                        1,
                      )}{" "}
                      ×{" "}
                      {formatNumberBR(
                        plano.alturaCm +
                          chapaCfg.dobraSuperiorCm +
                          chapaCfg.dobraInferiorCm +
                          chapaCfg.retornoDobraCm * 2,
                        1,
                      )}{" "}
                      cm
                    </strong>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                    Compensação de Espessura ({formatNumberBR(espessuraAcmMm, 0, 1)}mm)
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-indigo-950">
                    -{formatNumberBR(compensacaoAcmCm, 2)} cm por lado (-
                    {formatNumberBR(compensacaoAcmCm * 2, 2)} cm total)
                  </div>
                  <div className="mt-0.5 text-[11px] text-indigo-800">
                    ACM {formatNumberBR(espessuraAcmMm, 0, 1)} mm + folga{" "}
                    {formatNumberBR(folgaEncaixeMm, 0, 1)} mm aplicada automaticamente no Metalon.
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                    Medida Interna da Estrutura Metalon
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-extrabold text-emerald-800">
                    {formatNumberBR(Math.max(10, plano.larguraCm - compensacaoAcmCm * 2), 2)} ×{" "}
                    {formatNumberBR(Math.max(10, plano.alturaCm - compensacaoAcmCm * 2), 2)} cm
                  </div>
                  <div className="mt-0.5 text-[11px] text-indigo-800">
                    Encaixe preciso por dentro da bandeja dobrada.
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
