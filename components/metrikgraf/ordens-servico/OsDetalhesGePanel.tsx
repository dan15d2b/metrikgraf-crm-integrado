"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Layers, Package, Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import { formatBRL } from "@/lib/metrikgraf/format";

interface OsEtapa {
  id: string;
  ordem: number;
  nome_etapa: string;
  setor: string;
  maquina_nome: string;
  operador_nome: string;
  tempo_previsto_min: number;
  tempo_realizado_min: number;
  status: "pendente" | "em_execucao" | "concluida" | "pausada";
}

interface OsMaterial {
  id: string;
  descricao: string;
  unidade: string;
  qtd_prevista: number;
  qtd_consumida: number;
  custo_unitario: number;
  custo_total: number;
  baixado: boolean;
}

interface OsEntrega {
  id: string;
  quantidade_entregue: number;
  data_entrega: string;
  recebedor_nome: string;
  documento_protocolo: string;
  observacoes: string;
}

export function OsDetalhesGePanel({
  osId,
  quantidadeTotal,
  unidadeComercial,
  canSeeCosts = false,
  etapaAtual,
  onMarcarEntregue,
}: {
  osId: string;
  quantidadeTotal: number;
  unidadeComercial: string;
  canSeeCosts?: boolean;
  etapaAtual?: string;
  onMarcarEntregue?: () => void;
}) {
  const [tab, setTab] = useState<"etapas" | "materiais" | "entregas">("etapas");
  const [etapas, setEtapas] = useState<OsEtapa[]>([]);
  const [materiais, setMateriais] = useState<OsMaterial[]>([]);
  const [entregas, setEntregas] = useState<OsEntrega[]>([]);
  const [serverCanSeeCosts, setServerCanSeeCosts] = useState<boolean>(canSeeCosts);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [novaEtapa, setNovaEtapa] = useState({
    nome_etapa: "",
    setor: "Impressão",
    tempo_previsto_min: 15,
  });
  const [novoMat, setNovoMat] = useState({
    descricao: "",
    unidade: "fl",
    qtd_prevista: 10,
    custo_unitario: 0,
  });
  const [novaEntrega, setNovaEntrega] = useState({
    quantidade_entregue: quantidadeTotal,
    recebedor_nome: "",
    documento_protocolo: "",
  });

  const showCosts = canSeeCosts && serverCanSeeCosts;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{
        data: {
          etapas: OsEtapa[];
          materiais: OsMaterial[];
          entregas: OsEntrega[];
          podeVerCustos?: boolean;
        };
      }>(`/api/v1/mg/ordens-servico/${osId}/detalhes`);
      const nextEtapas = res.data?.etapas ?? [];
      const nextMat = res.data?.materiais ?? [];
      const nextEnt = res.data?.entregas ?? [];
      setEtapas(nextEtapas);
      setMateriais(nextMat);
      setEntregas(nextEnt);
      if (typeof res.data?.podeVerCustos === "boolean") {
        setServerCanSeeCosts(res.data.podeVerCustos);
      }
      const delivered = nextEnt.reduce((s, e) => s + Number(e.quantidade_entregue || 0), 0);
      const restante = Math.max(1, quantidadeTotal - delivered);
      setNovaEntrega((prev) =>
        prev.recebedor_nome ? prev : { ...prev, quantidade_entregue: restante },
      );
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao carregar etapas, materiais e entregas da O.S."));
    } finally {
      setLoading(false);
    }
  }, [osId, quantidadeTotal]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const totalEntregue = entregas.reduce((s, e) => s + Number(e.quantidade_entregue || 0), 0);

  const addEtapa = async () => {
    if (!novaEtapa.nome_etapa.trim()) {
      toast.error("Informe o nome da etapa.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post(`/api/v1/mg/ordens-servico/${osId}/detalhes`, {
        action: "add_etapa",
        ...novaEtapa,
      });
      setNovaEtapa({ nome_etapa: "", setor: "Impressão", tempo_previsto_min: 15 });
      toast.success("Etapa adicionada à O.S.");
      await load();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao adicionar etapa na O.S."));
    } finally {
      setSaving(false);
    }
  };

  const cycleEtapa = async (et: OsEtapa) => {
    const next =
      et.status === "pendente"
        ? "em_execucao"
        : et.status === "em_execucao"
          ? "concluida"
          : "pendente";
    try {
      await apiClient.post(`/api/v1/mg/ordens-servico/${osId}/detalhes`, {
        action: "update_etapa",
        etapa_id: et.id,
        status: next,
        tempo_realizado_min:
          next === "concluida"
            ? Math.max(et.tempo_realizado_min, et.tempo_previsto_min)
            : et.tempo_realizado_min,
      });
      await load();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao atualizar status da etapa."));
    }
  };

  const addMaterial = async () => {
    if (!novoMat.descricao.trim()) {
      toast.error("Informe a descrição do material.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post(`/api/v1/mg/ordens-servico/${osId}/detalhes`, {
        action: "add_material",
        ...novoMat,
        custo_unitario: showCosts ? novoMat.custo_unitario : 0,
      });
      setNovoMat({ descricao: "", unidade: "fl", qtd_prevista: 10, custo_unitario: 0 });
      toast.success("Material empenhado na O.S.");
      await load();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao empenhar material na O.S."));
    } finally {
      setSaving(false);
    }
  };

  const toggleMat = async (m: OsMaterial) => {
    try {
      await apiClient.post(`/api/v1/mg/ordens-servico/${osId}/detalhes`, {
        action: "toggle_material_baixado",
        material_id: m.id,
        baixado: !m.baixado,
        qtd_consumida: !m.baixado ? m.qtd_prevista : 0,
      });
      await load();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao atualizar baixa do material."));
    }
  };

  const addEntrega = async () => {
    if (!novaEntrega.recebedor_nome.trim() || novaEntrega.quantidade_entregue <= 0) {
      toast.error("Informe quantidade e nome de quem recebeu.");
      return;
    }
    setSaving(true);
    try {
      const novoTotalEntregue = totalEntregue + novaEntrega.quantidade_entregue;
      await apiClient.post(`/api/v1/mg/ordens-servico/${osId}/detalhes`, {
        action: "add_entrega",
        ...novaEntrega,
      });
      setNovaEntrega({
        quantidade_entregue: Math.max(1, quantidadeTotal - novoTotalEntregue),
        recebedor_nome: "",
        documento_protocolo: "",
      });
      toast.success("Baixa/Entrega registrada!");
      await load();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao registrar entrega da O.S."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("etapas")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold ${
              tab === "etapas"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "text-[var(--crm-text-muted)]"
            }`}
          >
            <Layers className="h-3 w-3" />
            Etapas ({etapas.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("materiais")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold ${
              tab === "materiais"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "text-[var(--crm-text-muted)]"
            }`}
          >
            <Package className="h-3 w-3" />
            Materiais ({materiais.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("entregas")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold ${
              tab === "entregas"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "text-[var(--crm-text-muted)]"
            }`}
          >
            <Truck className="h-3 w-3" />
            Entregas ({totalEntregue}/{quantidadeTotal} {unidadeComercial})
          </button>
        </div>
      </div>

      <div className="space-y-2.5 p-3 text-xs">
        {loading && etapas.length === 0 && materiais.length === 0 && entregas.length === 0 && (
          <div className="py-2 text-center text-[11px] text-[var(--crm-text-subtle)]">
            Carregando detalhes da produção...
          </div>
        )}

        {tab === "etapas" && (
          <>
            {!loading && etapas.length === 0 && (
              <div className="rounded-lg border border-dashed border-[var(--crm-border)] px-3 py-2 text-[11px] text-[var(--crm-text-subtle)]">
                Nenhuma etapa registrada ainda. Adicione abaixo.
              </div>
            )}
            {etapas.map((et) => (
              <div
                key={et.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--crm-border)] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <span className="mr-1.5 font-mono text-[10px] text-[var(--crm-text-muted)]">
                    #{et.ordem}
                  </span>
                  <span className="font-semibold text-[var(--crm-text)]">{et.nome_etapa}</span>
                  <span className="ml-2 text-[11px] text-[var(--crm-text-muted)]">
                    {et.setor} • Prev: {et.tempo_previsto_min}min / Real: {et.tempo_realizado_min}
                    min
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void cycleEtapa(et)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--crm-border)] px-2 py-0.5 text-[10px] font-bold uppercase"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {et.status}
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <input
                type="text"
                placeholder="Nova etapa (ex: Impressão, Guilhotina...)"
                value={novaEtapa.nome_etapa}
                onChange={(e) => setNovaEtapa((p) => ({ ...p, nome_etapa: e.target.value }))}
                className="h-8 min-w-[160px] flex-1 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 text-xs text-[var(--crm-text)]"
              />
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={novaEtapa.tempo_previsto_min}
                onChange={(e) =>
                  setNovaEtapa((p) => ({
                    ...p,
                    tempo_previsto_min: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="h-8 w-20 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 font-mono text-xs text-[var(--crm-text)]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void addEtapa()}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--crm-accent)] px-2.5 text-[11px] font-bold text-[var(--crm-accent-fg)]"
              >
                <Plus className="h-3 w-3" /> Etapa
              </button>
            </div>
          </>
        )}

        {tab === "materiais" && (
          <>
            {!loading && materiais.length === 0 && (
              <div className="rounded-lg border border-dashed border-[var(--crm-border)] px-3 py-2 text-[11px] text-[var(--crm-text-subtle)]">
                Nenhum material empenhado ainda.
              </div>
            )}
            {materiais.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--crm-border)] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--crm-text)]">{m.descricao}</span>
                  <span className="ml-2 font-mono text-[11px] text-[var(--crm-text-muted)]">
                    {m.qtd_prevista} {m.unidade}
                    {showCosts && m.custo_total > 0 ? ` • ${formatBRL(m.custo_total)}` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleMat(m)}
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                    m.baixado
                      ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                      : "border border-[var(--crm-border)] text-[var(--crm-text-muted)]"
                  }`}
                >
                  {m.baixado ? "Baixado" : "Empenhado"}
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <input
                type="text"
                placeholder="Material (ex: Couché 115g 66x96)"
                value={novoMat.descricao}
                onChange={(e) => setNovoMat((p) => ({ ...p, descricao: e.target.value }))}
                className="h-8 min-w-[150px] flex-1 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 text-xs text-[var(--crm-text)]"
              />
              <input
                type="number"
                min={0}
                placeholder="Qtd"
                value={novoMat.qtd_prevista}
                onChange={(e) =>
                  setNovoMat((p) => ({
                    ...p,
                    qtd_prevista: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="h-8 w-20 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 font-mono text-xs text-[var(--crm-text)]"
              />
              {showCosts && (
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="R$/un"
                  value={novoMat.custo_unitario}
                  onChange={(e) =>
                    setNovoMat((p) => ({
                      ...p,
                      custo_unitario: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="h-8 w-24 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 font-mono text-xs text-[var(--crm-text)]"
                />
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void addMaterial()}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--crm-accent)] px-2.5 text-[11px] font-bold text-[var(--crm-accent-fg)]"
              >
                <Plus className="h-3 w-3" /> Material
              </button>
            </div>
          </>
        )}

        {tab === "entregas" && (
          <>
            {totalEntregue >= quantidadeTotal &&
              quantidadeTotal > 0 &&
              etapaAtual !== "entregue" &&
              onMarcarEntregue && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px]"
                  style={{
                    backgroundColor: "var(--crm-accent-soft)",
                    borderColor: "var(--crm-accent)",
                    color: "var(--crm-text)",
                  }}
                >
                  <span className="font-semibold">
                    100% da tiragem entregue ({totalEntregue}/{quantidadeTotal} {unidadeComercial}).
                  </span>
                  <button
                    type="button"
                    onClick={onMarcarEntregue}
                    className="rounded-md px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--crm-accent)",
                      color: "var(--crm-accent-fg)",
                    }}
                  >
                    Concluir O.S. (Entregue)
                  </button>
                </div>
              )}

            {entregas.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--crm-border)] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-[var(--crm-text)]">
                    {e.quantidade_entregue} {unidadeComercial}
                  </span>
                  <span className="ml-2 text-[var(--crm-text)]">
                    Recebido por: {e.recebedor_nome}
                  </span>
                  {e.documento_protocolo && (
                    <span className="ml-2 text-[10px] text-[var(--crm-text-muted)]">
                      ({e.documento_protocolo})
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[var(--crm-text-muted)]">
                  {new Date(e.data_entrega).toLocaleDateString("pt-BR")}
                </span>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <input
                type="number"
                min={1}
                placeholder="Qtd entregue"
                value={novaEntrega.quantidade_entregue}
                onChange={(e) =>
                  setNovaEntrega((p) => ({
                    ...p,
                    quantidade_entregue: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="h-8 w-24 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 font-mono text-xs text-[var(--crm-text)]"
              />
              <input
                type="text"
                placeholder="Nome de quem recebeu"
                value={novaEntrega.recebedor_nome}
                onChange={(e) =>
                  setNovaEntrega((p) => ({ ...p, recebedor_nome: e.target.value }))
                }
                className="h-8 min-w-[140px] flex-1 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 text-xs text-[var(--crm-text)]"
              />
              <input
                type="text"
                placeholder="Protocolo / RG"
                value={novaEntrega.documento_protocolo}
                onChange={(e) =>
                  setNovaEntrega((p) => ({ ...p, documento_protocolo: e.target.value }))
                }
                className="h-8 w-28 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] px-2 text-xs text-[var(--crm-text)]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void addEntrega()}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--crm-accent)] px-2.5 text-[11px] font-bold text-[var(--crm-accent-fg)]"
              >
                <Plus className="h-3 w-3" /> Baixa
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
