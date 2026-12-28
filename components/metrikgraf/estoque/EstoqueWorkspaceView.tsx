"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  History,
  Layers,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FichaSubstrato } from "@/components/metrikgraf/cadastros/FichaSubstrato";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import {
  CountUp,
  PillNav,
  SpotlightCard,
} from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  createSubstrateDefaultsForFamily,
  type SubstrateRecord,
} from "@/lib/metrikgraf/cadastros/defaults";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import { SubstrateSchema } from "@/lib/metrikgraf/validators/cadastros";
import type {
  EstoqueMovimentacaoRecord,
  InsumoEstoqueRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

type EstoqueTab = "substratos" | "insumos" | "movimentacoes";

interface EstoqueApiPayload {
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  movimentacoes: EstoqueMovimentacaoRecord[];
  podeVerCustos: boolean;
}

export function EstoqueWorkspaceView() {
  const t = useT();
  const locale = useTagDeIdioma();
  const [tab, setTab] = useState<EstoqueTab>("substratos");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [podeVerCustos, setPodeVerCustos] = useState(false);

  const [substrates, setSubstrates] = useState<SubstrateRecord[]>([]);
  const [insumos, setInsumos] = useState<InsumoEstoqueRecord[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<EstoqueMovimentacaoRecord[]>([]);

  const [draftSubstrate, setDraftSubstrate] = useState<SubstrateRecord | null>(null);
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [editingStockValue, setEditingStockValue] = useState<number>(0);

  const [showNewInsumo, setShowNewInsumo] = useState(false);
  const [novoInsumo, setNovoInsumo] = useState({
    codigo: "",
    nome: "",
    categoria: "almoxarifado",
    unidade: "un",
    estoque_atual: 10,
    estoque_minimo: 3,
    custo_unitario: 0,
  });

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: EstoqueApiPayload }>(
        "/api/v1/mg/estoque",
      );
      setSubstrates(Array.isArray(data.substrates) ? data.substrates : []);
      setInsumos(Array.isArray(data.insumos) ? data.insumos : []);
      setMovimentacoes(Array.isArray(data.movimentacoes) ? data.movimentacoes : []);
      setPodeVerCustos(Boolean(data.podeVerCustos));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar dados do estoque.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void hydrate(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrate]);

  const handleAdjustStock = async (
    entidadeTipo: "substrato" | "insumo",
    entidadeId: string,
    itemNome: string,
    delta: number,
  ) => {
    if (Math.abs(delta) < 0.0001) {
      setEditingStockId(null);
      return;
    }
    setSaving(true);
    try {
      const { data } = await apiClient.post<{
        data: {
          entidade_tipo: "substrato" | "insumo";
          entidade_id: string;
          estoque_atual: number;
          movimentacao: EstoqueMovimentacaoRecord;
        };
      }>("/api/v1/mg/estoque", {
        action: "adjust_stock",
        data: {
          entidade_tipo: entidadeTipo,
          entidade_id: entidadeId,
          delta,
        },
      });

      if (entidadeTipo === "substrato") {
        setSubstrates((prev) =>
          prev.map((s) =>
            s.id === entidadeId ? { ...s, estoque_atual: data.estoque_atual } : s,
          ),
        );
      } else {
        setInsumos((prev) =>
          prev.map((i) =>
            i.id === entidadeId ? { ...i, estoque_atual: data.estoque_atual } : i,
          ),
        );
      }
      if (data.movimentacao) {
        setMovimentacoes((prev) => [data.movimentacao, ...prev]);
      }
      setEditingStockId(null);
      toast.success(`${itemNome}: ${t("saldo atualizado.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao ajustar saldo de estoque.")));
    } finally {
      setSaving(false);
    }
  };

  const handleNewSubstrate = () => {
    const base = createSubstrateDefaultsForFamily("papeis");
    setDraftSubstrate({ ...base, id: `new-sub-${Date.now()}`, isNew: true });
  };

  const handleEditSubstrate = (sub: SubstrateRecord) => {
    setDraftSubstrate({ ...sub, isNew: false });
  };

  const handleSaveSubstrate = async () => {
    if (!draftSubstrate) return;
    const parsed = SubstrateSchema.safeParse(draftSubstrate);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos do substrato."));
      return;
    }

    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: SubstrateRecord }>(
        "/api/v1/mg/cadastros",
        {
          action: "save_substrato",
          id: draftSubstrate.isNew ? undefined : draftSubstrate.id,
          payload: parsed.data,
        },
      );
      setDraftSubstrate({ ...saved, isNew: false });
      toast.success(draftSubstrate.isNew ? t("Substrato cadastrado.") : t("Substrato atualizado."));
      await hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar substrato.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateSubstrate = () => {
    if (!draftSubstrate) return;
    setDraftSubstrate({
      ...draftSubstrate,
      id: `new-sub-${Date.now()}`,
      nome: `${draftSubstrate.nome} (${t("Cópia")})`,
      preset_origem_codigo: null,
      isNew: true,
    });
    toast.info(t("Cópia preparada na ficha — revise e clique em Cadastrar Registro."));
  };

  const handleDeleteSubstrate = async () => {
    if (!draftSubstrate || draftSubstrate.isNew) return;
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/cadastros", {
        action: "delete_substrato",
        id: draftSubstrate.id,
      });
      toast.success(t("Substrato inativado com segurança."));
      setDraftSubstrate(null);
      await hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao inativar substrato.")));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoInsumo.nome.trim()) return;
    setSaving(true);
    try {
      const { data: created } = await apiClient.post<{ data: InsumoEstoqueRecord }>(
        "/api/v1/mg/estoque",
        {
          action: "create_insumo",
          data: {
            codigo:
              novoInsumo.codigo.trim() || `INS-${String(Date.now()).slice(-4)}`,
            nome: novoInsumo.nome.trim(),
            categoria: novoInsumo.categoria.trim() || "almoxarifado",
            unidade: novoInsumo.unidade.trim() || "un",
            estoque_atual: novoInsumo.estoque_atual,
            estoque_minimo: novoInsumo.estoque_minimo,
            custo_unitario: podeVerCustos ? novoInsumo.custo_unitario : 0,
          },
        },
      );
      setInsumos((prev) => [created, ...prev]);
      setShowNewInsumo(false);
      setNovoInsumo({
        codigo: "",
        nome: "",
        categoria: "almoxarifado",
        unidade: "un",
        estoque_atual: 10,
        estoque_minimo: 3,
        custo_unitario: 0,
      });
      toast.success(t("Insumo adicionado ao estoque."));
      void hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao cadastrar insumo no estoque.")));
    } finally {
      setSaving(false);
    }
  };

  const criticosCount = useMemo(() => {
    const critSubs = substrates.filter(
      (s) =>
        s.estoque_atual < 0 ||
        (s.estoque_minimo > 0 && s.estoque_atual <= s.estoque_minimo),
    ).length;
    const critIns = insumos.filter(
      (i) =>
        i.estoque_atual < 0 ||
        (i.estoque_minimo > 0 && i.estoque_atual <= i.estoque_minimo),
    ).length;
    return critSubs + critIns;
  }, [substrates, insumos]);

  const q = search.trim().toLowerCase();
  const filteredSubstrates = useMemo(
    () =>
      substrates.filter(
        (s) =>
          !q ||
          s.nome.toLowerCase().includes(q) ||
          s.categoria.toLowerCase().includes(q),
      ),
    [substrates, q],
  );
  const filteredInsumos = useMemo(
    () =>
      insumos.filter(
        (i) =>
          !q ||
          i.nome.toLowerCase().includes(q) ||
          i.codigo.toLowerCase().includes(q),
      ),
    [insumos, q],
  );

  if (draftSubstrate) {
    return (
      <div
        className="space-y-5 rounded-xl border p-5 shadow-xs sm:p-6"
        style={{
          backgroundColor: "var(--crm-surface)",
          borderColor: "var(--crm-border)",
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <button
            type="button"
            onClick={() => setDraftSubstrate(null)}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition hover:opacity-85"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface-muted)",
              color: "var(--crm-text)",
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Voltar para Substratos & Estoque")}
          </button>
          <span className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
            {draftSubstrate.isNew
              ? t("Cadastro de novo substrato")
              : t("Edição completa do substrato")}
          </span>
        </div>

        <FichaSubstrato
          substrate={draftSubstrate}
          presets={[]}
          saving={saving}
          onChange={setDraftSubstrate}
          onSave={() => void handleSaveSubstrate()}
          onDuplicate={handleDuplicateSubstrate}
          onDelete={() => void handleDeleteSubstrate()}
          onImportPreset={() => {}}
          onOpenPresetModal={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5">
      <div className="crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard className="rounded-xl border p-5">
          <div className="text-[13px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Substratos Cadastrados")}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
            <CountUp value={substrates.length} decimals={0} />
          </div>
          <div className="mt-1 text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Papéis, chapas rígidas e bobinas")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-5">
          <div className="text-[13px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Insumos & Ferragens (F8)")}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
            <CountUp value={insumos.length} decimals={0} />
          </div>
          <div className="mt-1 text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Barras Metalon, ilhós, fitas, caixas")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-5">
          <div className="text-[13px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Alertas de Estoque Mínimo / Negativo")}
          </div>
          <div
            className="mt-1.5 text-2xl font-extrabold tabular-nums"
            style={{
              color: criticosCount > 0 ? "var(--crm-coral-fg)" : "var(--crm-text)",
            }}
          >
            <CountUp value={criticosCount} decimals={0} />
          </div>
          <div className="mt-1 text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Baixa automática ativa ao entrar em Impressão/Corte")}
          </div>
        </SpotlightCard>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillNav
          ariaLabel={t("Abas de substratos e estoque")}
          value={tab}
          onChange={(v) => setTab(v as EstoqueTab)}
          items={[
            { id: "substratos", label: `${t("Substratos")} (${substrates.length})` },
            { id: "insumos", label: `${t("Insumos / F8")} (${insumos.length})` },
            {
              id: "movimentacoes",
              label: `${t("Movimentações")} (${movimentacoes.length})`,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex h-10 items-center gap-2 rounded-xl border px-3.5"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Buscar substrato, categoria ou código...")}
              className="w-56 bg-transparent text-sm outline-hidden"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void hydrate()}
            aria-label={t("Atualizar estoque")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("insumos");
              setShowNewInsumo((v) => !v);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <Plus className="h-4 w-4" /> {t("Novo Insumo")}
          </button>

          <button
            type="button"
            onClick={handleNewSubstrate}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-bold shadow-xs transition hover:opacity-90"
            style={{
              backgroundColor: "var(--crm-accent)",
              color: "var(--crm-accent-fg)",
            }}
          >
            <Plus className="h-4 w-4" /> {t("Novo Substrato")}
          </button>
        </div>
      </div>

      {showNewInsumo && tab === "insumos" && (
        <form
          onSubmit={(e) => void handleCreateInsumo(e)}
          className="grid grid-cols-1 gap-4 rounded-xl border p-5 sm:grid-cols-6"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-accent)",
          }}
        >
          <label className="text-[13px] font-semibold">
            {t("Código")}
            <input
              value={novoInsumo.codigo}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, codigo: e.target.value })
              }
              placeholder="MET-2525"
              className="mt-1.5 h-10 w-full rounded-lg border px-3 font-mono text-sm"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[13px] font-semibold sm:col-span-2">
            {t("Descrição do Insumo / Ferragem")}
            <input
              required
              value={novoInsumo.nome}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, nome: e.target.value })
              }
              placeholder={t("Ex.: Barra Metalon 30x20 6m")}
              className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[13px] font-semibold">
            {t("Unidade")}
            <input
              value={novoInsumo.unidade}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, unidade: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-lg border px-3 text-sm"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[13px] font-semibold">
            {t("Saldo Inicial")}
            <NumericInput
              value={novoInsumo.estoque_atual}
              onValueChange={(v) =>
                setNovoInsumo({ ...novoInsumo, estoque_atual: v })
              }
              className="mt-1.5 h-10 w-full rounded-lg border px-3 font-mono text-sm"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          {podeVerCustos && (
            <label className="text-[13px] font-semibold">
              {t("Custo Unit. (R$)")}
              <NumericInput
                min={0}
                decimals={2}
                value={novoInsumo.custo_unitario}
                onValueChange={(v) =>
                  setNovoInsumo({ ...novoInsumo, custo_unitario: v })
                }
                className="mt-1.5 h-10 w-full rounded-lg border px-3 font-mono text-sm"
                style={{ borderColor: "var(--crm-border-strong)" }}
              />
            </label>
          )}
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="h-10 flex-1 rounded-xl px-4 text-sm font-bold disabled:opacity-60"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              {t("Salvar")}
            </button>
          </div>
        </form>
      )}

      {tab === "substratos" && (
        <div
          className="overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {filteredSubstrates.length === 0 ? (
            <div className="space-y-3 p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
              <div>
                {loading
                  ? t("Carregando substratos do estoque...")
                  : t(
                      "Nenhum substrato encontrado. Clique em + Novo Substrato para cadastrar.",
                    )}
              </div>
              {!loading && substrates.length === 0 && (
                <button
                  type="button"
                  onClick={handleNewSubstrate}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold"
                  style={{
                    backgroundColor: "var(--crm-accent)",
                    color: "var(--crm-accent-fg)",
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {t("Novo Substrato")}
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  <tr
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--crm-text-subtle)" }}
                  >
                    <th className="px-4 py-3">{t("Material / Formato")}</th>
                    <th className="px-4 py-3">{t("Tipo")}</th>
                    <th className="px-4 py-3 text-right">{t("Saldo Atual")}</th>
                    <th className="px-4 py-3 text-right">{t("Mínimo")}</th>
                    {podeVerCustos && (
                      <th className="px-4 py-3 text-right">{t("Custo Unit.")}</th>
                    )}
                    <th className="px-4 py-3 text-right">{t("Estoque & Ações")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubstrates.map((s) => {
                    const isNeg = s.estoque_atual < 0;
                    const isLow = s.estoque_minimo > 0 && s.estoque_atual <= s.estoque_minimo;
                    const isEditingStock = editingStockId === s.id;
                    return (
                      <tr
                        key={s.id}
                        className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            <Layers
                              className="h-4 w-4 shrink-0"
                              style={{ color: "var(--crm-accent)" }}
                            />
                            <span>{s.nome}</span>
                          </div>
                          <div className="mt-0.5 text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {s.formato_tipo === "barra"
                              ? `${s.largura_mm}mm • Barra ${formatNumberBR(Math.max(s.largura_mm, s.altura_mm, 6000) / 1000, 1, 2)} m`
                              : s.formato_tipo === "liquido" || s.formato_tipo === "unidade"
                                ? `${s.unidade_compra} → ${s.unidade_consumo}`
                                : `${s.largura_mm}×${s.altura_mm || t("Bobina")} mm`}
                            {s.gramatura_g > 0 ? ` • ${s.gramatura_g}g/m²` : ""}
                            {s.espessura_mm > 0 ? ` • ${formatNumberBR(s.espessura_mm, 2, 4)} mm` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold uppercase">
                          {s.formato_tipo}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditingStock ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <NumericInput
                                value={editingStockValue}
                                onValueChange={setEditingStockValue}
                                className="h-8 w-24 rounded-lg border px-2 text-right font-mono text-sm font-bold"
                                style={{
                                  backgroundColor: "var(--crm-surface)",
                                  borderColor: "var(--crm-accent)",
                                }}
                                aria-label={t("Novo saldo de estoque")}
                              />
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleAdjustStock(
                                    "substrato",
                                    s.id,
                                    s.nome,
                                    editingStockValue - s.estoque_atual,
                                  )
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                                style={{
                                  backgroundColor: "var(--crm-accent)",
                                  color: "var(--crm-accent-fg)",
                                }}
                                title={t("Aplicar saldo")}
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStockId(null)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border"
                                style={{ borderColor: "var(--crm-border-strong)" }}
                                title={t("Cancelar")}
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStockId(s.id);
                                  setEditingStockValue(s.estoque_atual);
                                }}
                                title={t("Clique para editar o saldo diretamente")}
                                className="rounded-lg px-2 py-1 font-mono text-sm font-extrabold tabular-nums transition hover:bg-[var(--crm-surface-muted)]"
                                style={{
                                  color: isNeg
                                    ? "var(--crm-coral-fg)"
                                    : isLow
                                      ? "var(--crm-amber-fg)"
                                      : "var(--crm-text)",
                                }}
                              >
                                {formatNumberBR(s.estoque_atual, 0, 2)} {s.unidade_consumo}
                              </button>
                              {isNeg && (
                                <span
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold"
                                  style={{
                                    backgroundColor: "var(--crm-coral-soft)",
                                    color: "var(--crm-coral-fg)",
                                  }}
                                >
                                  <AlertTriangle className="h-3 w-3" /> {t("Negativo")}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td
                          className="px-4 py-3 text-right font-mono text-[13px] tabular-nums"
                          style={{ color: "var(--crm-text-muted)" }}
                        >
                          {formatNumberBR(s.estoque_minimo, 0, 2)}
                        </td>
                        {podeVerCustos && (
                          <td className="px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums">
                            {formatBRL(s.custo_unitario)}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                void handleAdjustStock("substrato", s.id, s.nome, -10)
                              }
                              className="inline-flex h-8 items-center gap-0.5 rounded-lg border px-2.5 font-mono text-[13px] font-bold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                              style={{ borderColor: "var(--crm-border-strong)" }}
                            >
                              <Minus className="h-3.5 w-3.5" /> 10
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                void handleAdjustStock("substrato", s.id, s.nome, 10)
                              }
                              className="inline-flex h-8 items-center gap-0.5 rounded-lg border px-2.5 font-mono text-[13px] font-bold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                              style={{ borderColor: "var(--crm-border-strong)" }}
                            >
                              <Plus className="h-3.5 w-3.5" /> 10
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditSubstrate(s)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold transition hover:opacity-85"
                              style={{
                                borderColor: "var(--crm-accent)",
                                backgroundColor: "var(--crm-accent-soft)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t("Editar")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "insumos" && (
        <div
          className="overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {filteredInsumos.length === 0 ? (
            <div className="p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
              {t("Nenhum insumo F8 / ferragem no estoque ainda.")}
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  <tr
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--crm-text-subtle)" }}
                  >
                    <th className="px-4 py-3">{t("Código / Insumo")}</th>
                    <th className="px-4 py-3">{t("Categoria")}</th>
                    <th className="px-4 py-3 text-right">{t("Saldo")}</th>
                    <th className="px-4 py-3 text-right">{t("Mínimo")}</th>
                    {podeVerCustos && (
                      <th className="px-4 py-3 text-right">{t("Custo Unit.")}</th>
                    )}
                    <th className="px-4 py-3 text-right">{t("Ajuste")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInsumos.map((ins) => (
                    <tr
                      key={ins.id}
                      className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                      style={{ borderColor: "var(--crm-border)" }}
                    >
                      <td className="px-4 py-3">
                        <span
                          className="mr-2 font-mono text-xs"
                          style={{ color: "var(--crm-text-subtle)" }}
                        >
                          {ins.codigo}
                        </span>
                        <span className="text-sm font-semibold">{ins.nome}</span>
                      </td>
                      <td className="px-4 py-3">{ins.categoria}</td>
                      <td
                        className="px-4 py-3 text-right font-mono text-sm font-extrabold tabular-nums"
                        style={{
                          color:
                            ins.estoque_atual < 0
                              ? "var(--crm-coral-fg)"
                              : ins.estoque_atual <= ins.estoque_minimo
                                ? "var(--crm-amber-fg)"
                                : "var(--crm-text)",
                        }}
                      >
                        {ins.estoque_atual} {ins.unidade}
                      </td>
                      <td
                        className="px-4 py-3 text-right font-mono text-[13px] tabular-nums"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {ins.estoque_minimo}
                      </td>
                      {podeVerCustos && (
                        <td className="px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums">
                          {formatBRL(ins.custo_unitario)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleAdjustStock("insumo", ins.id, ins.nome, -1)
                            }
                            className="h-8 rounded-lg border px-2.5 font-mono text-[13px] font-bold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleAdjustStock("insumo", ins.id, ins.nome, 1)
                            }
                            className="h-8 rounded-lg border px-2.5 font-mono text-[13px] font-bold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            +1
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "movimentacoes" && (
        <div
          className="overflow-hidden rounded-xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {movimentacoes.length === 0 ? (
            <div className="p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
              {t(
                "Nenhuma movimentação registrada ainda. Mova uma O.S. para Impressão/Corte ou lance uma Compra.",
              )}
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  <tr
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--crm-text-subtle)" }}
                  >
                    <th className="px-4 py-3">{t("Data / Hora")}</th>
                    <th className="px-4 py-3">{t("Tipo")}</th>
                    <th className="px-4 py-3">{t("Item")}</th>
                    <th className="px-4 py-3 text-right">{t("Qtd")}</th>
                    <th className="px-4 py-3">{t("Observação")}</th>
                  </tr>
                </thead>
                <tbody>
                  {movimentacoes.map((m) => (
                    <tr
                      key={m.id}
                      className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                      style={{ borderColor: "var(--crm-border)" }}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[13px]">
                        <History className="mr-1.5 inline h-3.5 w-3.5 opacity-60" />
                        {new Date(m.criado_em).toLocaleString(locale)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold uppercase">
                        {m.tipo}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold">{m.item_nome}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums">
                        {formatNumberBR(m.quantidade, 0, 2)}
                      </td>
                      <td className="px-4 py-3 text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
                        {m.observacao ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
