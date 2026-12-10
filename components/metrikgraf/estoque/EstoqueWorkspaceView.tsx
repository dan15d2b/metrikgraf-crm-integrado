"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  History,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  Scissors,
  Search,
} from "lucide-react";
import { toast } from "sonner";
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
import type { SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type {
  EstoqueMovimentacaoRecord,
  InsumoEstoqueRecord,
  RetalhoEstoqueRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

type EstoqueTab = "substratos" | "insumos" | "retalhos" | "movimentacoes";

interface EstoqueApiPayload {
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  retalhos: RetalhoEstoqueRecord[];
  movimentacoes: EstoqueMovimentacaoRecord[];
  ordensResumo: Array<{ id: string; codigoExibicao: string }>;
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
  const [retalhos, setRetalhos] = useState<RetalhoEstoqueRecord[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<EstoqueMovimentacaoRecord[]>([]);
  const [ordensResumo, setOrdensResumo] = useState<
    Array<{ id: string; codigoExibicao: string }>
  >([]);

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

  const [showNewRetalho, setShowNewRetalho] = useState(false);
  const [novoRetalho, setNovoRetalho] = useState({
    codigo_etiqueta: "RET-001",
    nome_material: "",
    substrato_id: "",
    formato_tipo: "chapa" as RetalhoEstoqueRecord["formato_tipo"],
    largura_cm: 100,
    altura_cm: 80,
    quantidade: 1,
    localizacao_fisica: "Rack B-1",
    os_origem_id: "",
  });

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: EstoqueApiPayload }>(
        "/api/v1/mg/estoque",
      );
      setSubstrates(Array.isArray(data.substrates) ? data.substrates : []);
      setInsumos(Array.isArray(data.insumos) ? data.insumos : []);
      setRetalhos(Array.isArray(data.retalhos) ? data.retalhos : []);
      setMovimentacoes(Array.isArray(data.movimentacoes) ? data.movimentacoes : []);
      setOrdensResumo(Array.isArray(data.ordensResumo) ? data.ordensResumo : []);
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
      toast.success(`${itemNome}: ${t("saldo atualizado.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao ajustar saldo de estoque.")));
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

  const handleCreateRetalho = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoRetalho.nome_material.trim()) return;
    setSaving(true);
    try {
      const areaM2 =
        Math.round(
          ((novoRetalho.largura_cm * novoRetalho.altura_cm) / 10000) *
            novoRetalho.quantidade *
            10000,
        ) / 10000;

      const { data: created } = await apiClient.post<{ data: RetalhoEstoqueRecord }>(
        "/api/v1/mg/estoque",
        {
          action: "create_retalho",
          data: {
            substrato_id: novoRetalho.substrato_id || null,
            os_origem_id: novoRetalho.os_origem_id || null,
            codigo_etiqueta:
              novoRetalho.codigo_etiqueta.trim() || `RET-${String(Date.now()).slice(-4)}`,
            nome_material: novoRetalho.nome_material.trim(),
            formato_tipo: novoRetalho.formato_tipo,
            largura_cm: novoRetalho.largura_cm,
            altura_cm: novoRetalho.altura_cm,
            comprimento_cm: 0,
            area_m2: areaM2,
            quantidade: novoRetalho.quantidade,
            localizacao_fisica: novoRetalho.localizacao_fisica.trim() || null,
          },
        },
      );
      setRetalhos((prev) => [created, ...prev]);
      setShowNewRetalho(false);
      setNovoRetalho({
        codigo_etiqueta: `RET-${String(retalhos.length + 2).padStart(3, "0")}`,
        nome_material: "",
        substrato_id: "",
        formato_tipo: "chapa",
        largura_cm: 100,
        altura_cm: 80,
        quantidade: 1,
        localizacao_fisica: "Rack B-1",
        os_origem_id: "",
      });
      toast.success(t("Retalho cadastrado no Banco de Sobras."));
      void hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao registrar retalho de sobra.")));
    } finally {
      setSaving(false);
    }
  };

  const handleUseRetalho = async (ret: RetalhoEstoqueRecord) => {
    setSaving(true);
    try {
      const { data: updated } = await apiClient.post<{ data: RetalhoEstoqueRecord }>(
        "/api/v1/mg/estoque",
        {
          action: "use_retalho",
          data: { id: ret.id },
        },
      );
      setRetalhos((prev) => prev.map((r) => (r.id === ret.id ? updated : r)));
      toast.success(`${ret.codigo_etiqueta}: ${t("retalho baixado como reaproveitado.")}`);
      void hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao baixar retalho.")));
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

  const retalhosDisponiveis = useMemo(
    () => retalhos.filter((r) => r.status === "disponivel"),
    [retalhos],
  );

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
  const filteredRetalhos = useMemo(
    () =>
      retalhos.filter(
        (r) =>
          !q ||
          r.nome_material.toLowerCase().includes(q) ||
          r.codigo_etiqueta.toLowerCase().includes(q),
      ),
    [retalhos, q],
  );

  return (
    <div className="space-y-4">
      <div className="crm-stagger-grid grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard className="rounded-2xl border p-4">
          <div className="text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Substratos Cadastrados")}
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">
            <CountUp value={substrates.length} decimals={0} />
          </div>
          <div className="mt-1 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Papéis, chapas rígidas e bobinas")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-2xl border p-4">
          <div className="text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Insumos & Ferragens (F8)")}
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">
            <CountUp value={insumos.length} decimals={0} />
          </div>
          <div className="mt-1 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Barras Metalon, ilhós, fitas, caixas")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-2xl border p-4">
          <div className="text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Banco de Retalhos Disponíveis")}
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">
            <CountUp value={retalhosDisponiveis.length} decimals={0} />
          </div>
          <div className="mt-1 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
            {formatNumberBR(
              retalhosDisponiveis.reduce((s, r) => s + r.area_m2, 0),
              2,
              2,
            )}{" "}
            {t("m² reaproveitáveis")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-2xl border p-4">
          <div className="text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Alertas de Estoque Mínimo / Negativo")}
          </div>
          <div
            className="mt-1 text-2xl font-extrabold tabular-nums"
            style={{
              color: criticosCount > 0 ? "var(--crm-coral-fg)" : "var(--crm-text)",
            }}
          >
            <CountUp value={criticosCount} decimals={0} />
          </div>
          <div className="mt-1 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Baixa automática ativa ao entrar em Impressão/Corte")}
          </div>
        </SpotlightCard>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PillNav
          ariaLabel={t("Abas de estoque e retalhos")}
          value={tab}
          onChange={(v) => setTab(v as EstoqueTab)}
          items={[
            { id: "substratos", label: `${t("Substratos")} (${substrates.length})` },
            { id: "insumos", label: `${t("Insumos / F8")} (${insumos.length})` },
            {
              id: "retalhos",
              label: `${t("Banco de Retalhos")} (${retalhosDisponiveis.length})`,
            },
            {
              id: "movimentacoes",
              label: `${t("Movimentações")} (${movimentacoes.length})`,
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-lg border px-3 py-1.5"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <Search className="h-3.5 w-3.5" style={{ color: "var(--crm-text-subtle)" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Buscar material, código ou etiqueta...")}
              className="w-52 bg-transparent text-xs outline-none"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void hydrate()}
            aria-label={t("Atualizar estoque")}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("insumos");
              setShowNewInsumo((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <Plus className="h-3.5 w-3.5" /> {t("Novo Insumo")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("retalhos");
              setShowNewRetalho((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
            style={{
              backgroundColor: "var(--crm-accent)",
              color: "var(--crm-accent-fg)",
            }}
          >
            <Scissors className="h-3.5 w-3.5" /> {t("Registrar Retalho")}
          </button>
        </div>
      </div>

      {showNewInsumo && tab === "insumos" && (
        <form
          onSubmit={(e) => void handleCreateInsumo(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border p-4 sm:grid-cols-6"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-accent)",
          }}
        >
          <label className="text-[11px] font-semibold">
            {t("Código")}
            <input
              value={novoInsumo.codigo}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, codigo: e.target.value })
              }
              placeholder="MET-2525"
              className="mt-1 h-8 w-full rounded border px-2 text-xs font-mono"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold sm:col-span-2">
            {t("Descrição do Insumo / Ferragem")}
            <input
              required
              value={novoInsumo.nome}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, nome: e.target.value })
              }
              placeholder={t("Ex.: Barra Metalon 30x20 6m")}
              className="mt-1 h-8 w-full rounded border px-2 text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold">
            {t("Unidade")}
            <input
              value={novoInsumo.unidade}
              onChange={(e) =>
                setNovoInsumo({ ...novoInsumo, unidade: e.target.value })
              }
              className="mt-1 h-8 w-full rounded border px-2 text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold">
            {t("Saldo Inicial")}
            <NumericInput
              value={novoInsumo.estoque_atual}
              onValueChange={(v) =>
                setNovoInsumo({ ...novoInsumo, estoque_atual: v })
              }
              className="mt-1 h-8 w-full rounded border px-2 text-xs font-mono"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          {podeVerCustos && (
            <label className="text-[11px] font-semibold">
              {t("Custo Unit. (R$)")}
              <NumericInput
                min={0}
                decimals={2}
                value={novoInsumo.custo_unitario}
                onValueChange={(v) =>
                  setNovoInsumo({ ...novoInsumo, custo_unitario: v })
                }
                className="mt-1 h-8 w-full rounded border px-2 text-xs font-mono"
                style={{ borderColor: "var(--crm-border-strong)" }}
              />
            </label>
          )}
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="h-8 flex-1 rounded-lg px-3 text-xs font-bold disabled:opacity-60"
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

      {showNewRetalho && tab === "retalhos" && (
        <form
          onSubmit={(e) => void handleCreateRetalho(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border p-4 sm:grid-cols-6"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-accent)",
          }}
        >
          <label className="text-[11px] font-semibold">
            {t("Etiqueta")}
            <input
              value={novoRetalho.codigo_etiqueta}
              onChange={(e) =>
                setNovoRetalho({ ...novoRetalho, codigo_etiqueta: e.target.value })
              }
              className="mt-1 h-8 w-full rounded border px-2 font-mono text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold sm:col-span-2">
            {t("Material da Sobra")}
            <input
              required
              value={novoRetalho.nome_material}
              onChange={(e) =>
                setNovoRetalho({ ...novoRetalho, nome_material: e.target.value })
              }
              placeholder={t("Ex.: Chapa ACM 3mm Prata")}
              className="mt-1 h-8 w-full rounded border px-2 text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold">
            {t("Largura (cm)")}
            <NumericInput
              value={novoRetalho.largura_cm}
              onValueChange={(v) =>
                setNovoRetalho({ ...novoRetalho, largura_cm: v })
              }
              className="mt-1 h-8 w-full rounded border px-2 font-mono text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <label className="text-[11px] font-semibold">
            {t("Altura (cm)")}
            <NumericInput
              value={novoRetalho.altura_cm}
              onValueChange={(v) =>
                setNovoRetalho({ ...novoRetalho, altura_cm: v })
              }
              className="mt-1 h-8 w-full rounded border px-2 font-mono text-xs"
              style={{ borderColor: "var(--crm-border-strong)" }}
            />
          </label>
          <div className="flex items-end gap-2">
            <select
              aria-label={t("O.S. de Origem")}
              value={novoRetalho.os_origem_id}
              onChange={(e) =>
                setNovoRetalho({ ...novoRetalho, os_origem_id: e.target.value })
              }
              className="h-8 w-28 rounded border px-1.5 text-[11px]"
              style={{ borderColor: "var(--crm-border-strong)" }}
            >
              <option value="">{t("O.S. Origem")}</option>
              {ordensResumo.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.codigoExibicao}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="h-8 flex-1 rounded-lg px-3 text-xs font-bold disabled:opacity-60"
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
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {filteredSubstrates.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {loading
                ? t("Carregando substratos do estoque...")
                : t(
                    "Nenhum substrato cadastrado ainda. Adicione em Boas-Vindas, Cadastros ou registre uma Compra.",
                  )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                <tr className="text-[10.5px] uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                  <th className="px-4 py-2.5">{t("Material / Formato")}</th>
                  <th className="px-3 py-2.5">{t("Tipo")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Saldo Atual")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Mínimo")}</th>
                  {podeVerCustos && (
                    <th className="px-3 py-2.5 text-right">{t("Custo Unit.")}</th>
                  )}
                  <th className="px-4 py-2.5 text-right">{t("Ajuste Rápido")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubstrates.map((s) => {
                  const isNeg = s.estoque_atual < 0;
                  const isLow = s.estoque_minimo > 0 && s.estoque_atual <= s.estoque_minimo;
                  return (
                    <tr key={s.id} className="border-t" style={{ borderColor: "var(--crm-border)" }}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2 font-semibold">
                          <Layers
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: "var(--crm-accent)" }}
                          />
                          {s.nome}
                        </div>
                        <div className="text-[10.5px]" style={{ color: "var(--crm-text-subtle)" }}>
                          {s.largura_mm}×{s.altura_mm || t("Bobina")} mm
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10.5px] uppercase">
                        {s.formato_tipo}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-extrabold">
                        <span
                          style={{
                            color: isNeg
                              ? "var(--crm-coral-fg)"
                              : isLow
                                ? "var(--crm-amber-fg)"
                                : "var(--crm-text)",
                          }}
                        >
                          {formatNumberBR(s.estoque_atual, 0, 2)} {s.unidade_consumo}
                        </span>
                        {isNeg && (
                          <span
                            className="ml-1.5 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9.5px]"
                            style={{
                              backgroundColor: "var(--crm-coral-soft)",
                              color: "var(--crm-coral-fg)",
                            }}
                          >
                            <AlertTriangle className="h-2.5 w-2.5" /> {t("Negativo")}
                          </span>
                        )}
                      </td>
                      <td
                        className="px-3 py-2.5 text-right font-mono text-[11px]"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {formatNumberBR(s.estoque_minimo, 0, 2)}
                      </td>
                      {podeVerCustos && (
                        <td className="px-3 py-2.5 text-right font-mono">
                          {formatBRL(s.custo_unitario)}
                        </td>
                      )}
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleAdjustStock("substrato", s.id, s.nome, -10)
                            }
                            className="rounded border px-2 py-1 font-mono text-[10.5px] font-bold hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            <Minus className="inline h-3 w-3" /> 10
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleAdjustStock("substrato", s.id, s.nome, 10)
                            }
                            className="rounded border px-2 py-1 font-mono text-[10.5px] font-bold hover:bg-[var(--crm-surface-muted)] disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            <Plus className="inline h-3 w-3" /> 10
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "insumos" && (
        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {filteredInsumos.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {t("Nenhum insumo F8 / ferragem no estoque ainda.")}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                <tr className="text-[10.5px] uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                  <th className="px-4 py-2.5">{t("Código / Insumo")}</th>
                  <th className="px-3 py-2.5">{t("Categoria")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Saldo")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Mínimo")}</th>
                  {podeVerCustos && (
                    <th className="px-3 py-2.5 text-right">{t("Custo Unit.")}</th>
                  )}
                  <th className="px-4 py-2.5 text-right">{t("Ajuste")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredInsumos.map((ins) => (
                  <tr key={ins.id} className="border-t" style={{ borderColor: "var(--crm-border)" }}>
                    <td className="px-4 py-2.5">
                      <span
                        className="mr-2 font-mono text-[10.5px]"
                        style={{ color: "var(--crm-text-subtle)" }}
                      >
                        {ins.codigo}
                      </span>
                      <span className="font-semibold">{ins.nome}</span>
                    </td>
                    <td className="px-3 py-2.5">{ins.categoria}</td>
                    <td
                      className="px-3 py-2.5 text-right font-mono font-extrabold"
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
                    <td className="px-3 py-2.5 text-right font-mono">
                      {ins.estoque_minimo}
                    </td>
                    {podeVerCustos && (
                      <td className="px-3 py-2.5 text-right font-mono">
                        {formatBRL(ins.custo_unitario)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void handleAdjustStock("insumo", ins.id, ins.nome, -1)
                          }
                          className="rounded border px-2 py-1 font-mono text-[10.5px] font-bold disabled:opacity-50"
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
                          className="rounded border px-2 py-1 font-mono text-[10.5px] font-bold disabled:opacity-50"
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
          )}
        </div>
      )}

      {tab === "retalhos" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredRetalhos.length === 0 ? (
            <div
              className="col-span-full rounded-2xl border p-8 text-center text-xs"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border)",
                color: "var(--crm-text-muted)",
              }}
            >
              {t("Nenhum retalho cadastrado no momento.")}
            </div>
          ) : (
            filteredRetalhos.map((ret) => (
              <div
                key={ret.id}
                className="flex flex-col justify-between rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor:
                    ret.status === "disponivel"
                      ? "var(--crm-accent)"
                      : "var(--crm-border)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-xs font-extrabold"
                      style={{ color: "var(--crm-accent)" }}
                    >
                      {ret.codigo_etiqueta}
                    </span>
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor:
                          ret.status === "disponivel"
                            ? "var(--crm-accent-soft)"
                            : "var(--crm-surface-muted)",
                        color:
                          ret.status === "disponivel"
                            ? "var(--crm-accent)"
                            : "var(--crm-text-muted)",
                      }}
                    >
                      {ret.status}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold">{ret.nome_material}</div>
                  <div
                    className="mt-1 font-mono text-xs"
                    style={{ color: "var(--crm-text-muted)" }}
                  >
                    {ret.largura_cm}×{ret.altura_cm} cm • {t("Qtd")}: {ret.quantidade} •{" "}
                    {formatNumberBR(ret.area_m2, 2, 2)} m²
                  </div>
                  {ret.localizacao_fisica && (
                    <div
                      className="mt-1 flex items-center gap-1 text-[11px]"
                      style={{ color: "var(--crm-text-subtle)" }}
                    >
                      <Boxes className="h-3 w-3" /> {t("Local:")} {ret.localizacao_fisica}
                    </div>
                  )}
                </div>

                {ret.status === "disponivel" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleUseRetalho(ret)}
                    className="mt-3 w-full rounded-lg border py-1.5 text-xs font-bold hover:opacity-90 disabled:opacity-50"
                    style={{
                      borderColor: "var(--crm-accent)",
                      color: "var(--crm-accent)",
                      backgroundColor: "var(--crm-accent-soft)",
                    }}
                  >
                    {t("Reaproveitar / Baixar Retalho")}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "movimentacoes" && (
        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {movimentacoes.length === 0 ? (
            <div className="p-8 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {t(
                "Nenhuma movimentação registrada ainda. Mova uma O.S. para Impressão/Corte ou lance uma Compra.",
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                <tr className="text-[10.5px] uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                  <th className="px-4 py-2.5">{t("Data / Hora")}</th>
                  <th className="px-3 py-2.5">{t("Tipo")}</th>
                  <th className="px-3 py-2.5">{t("Item")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Qtd")}</th>
                  <th className="px-4 py-2.5">{t("Observação")}</th>
                </tr>
              </thead>
              <tbody>
                {movimentacoes.map((m) => (
                  <tr key={m.id} className="border-t" style={{ borderColor: "var(--crm-border)" }}>
                    <td className="px-4 py-2 font-mono text-[11px]">
                      <History className="mr-1 inline h-3 w-3 opacity-60" />
                      {new Date(m.criado_em).toLocaleString(locale)}
                    </td>
                    <td className="px-3 py-2 font-mono text-[10.5px] font-bold uppercase">
                      {m.tipo}
                    </td>
                    <td className="px-3 py-2 font-semibold">{m.item_nome}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">
                      {formatNumberBR(m.quantidade, 0, 2)}
                    </td>
                    <td className="px-4 py-2 text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                      {m.observacao ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
