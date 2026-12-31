"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Package,
  Search,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Power,
} from "lucide-react";
import { toast } from "sonner";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import {
  filtrarMaquinasCompativeis,
  filtrarSubstratosCompativeis,
  MOTORES_ORCAMENTO_OPTIONS,
  resolverMotorOrcamento,
  type MotorOrcamentoId,
} from "@/lib/metrikgraf/orcamentos/compatibilidade";
import { getTipoMotorProfile } from "@/lib/metrikgraf/cadastros/tipoOrcamentoProfile";
import { getMachineDensityModes } from "@/lib/metrikgraf/orcamentos/calculator";
import { formatBRL } from "@/lib/metrikgraf/format";
import {
  TipoOrcamentoConfigEspecifica,
  type TipoOrcamentoExtraConfig,
} from "./TipoOrcamentoConfigEspecifica";
import type { MachineRecord, SubstrateRecord, FinishRecord } from "./types";

export interface TipoOrcamentoPlanoConfig {
  nome: string;
  aplicacao: string;
  largura_mm: number;
  altura_mm: number;
  paginas?: number;
  cores: string;
  familia_maquina: string;
  familia_substrato: string;
  maquina_codigo?: string | null;
  maquina_nome?: string | null;
  densidade_modo_id?: string | null;
  substrato_perfil_key?: string | null;
  substrato_especificacao?: string | null;
  substrato_codigo?: string | null;
  substrato_nome?: string | null;
  observacoes?: string;
}

export interface TipoOrcamentoItem {
  id: string;
  codigo?: string | null;
  nome: string;
  descricao?: string | null;
  categoria: string;
  preco_cents?: number | null;
  ativo: boolean;
  config_tecnica_grafica?: {
    tipo_produto?: string;
    motor_calculo?: MotorOrcamentoId;
    largura_padrao_cm?: number;
    altura_padrao_cm?: number;
    sangria_padrao_mm?: number;
    margem_padrao_pct?: number;
    valor_minimo_item?: number;
    unidade_padrao?: string;
    tipo_nota_fiscal?: "nfe" | "nfse" | "ambos";
    ncm_padrao?: string;
    iss_pct?: number;
    icms_pct?: number;
    ipi_pct?: number;
    aba_padrao_cm?: number;
    refile_padrao_mm?: number;
    solda_padrao_cm?: number;
    observacao_padrao_os?: string;
    tabela_precos_qtd?: Array<{ quantidade: number; preco_total: number }>;
    exige_paginas?: boolean;
    exige_vias?: boolean;
    trava_fibra?: boolean;
    processo_impressao?: string;
    num_vias_padrao?: number;
    folhas_por_bloco_padrao?: number;
    paginas_por_caderno?: number;
    materiais_mais_usados_keys?: string[];
    sobra_acabamento_padrao?: TipoOrcamentoExtraConfig["sobra_acabamento_padrao"];
    bobina_nesting_padrao?: TipoOrcamentoExtraConfig["bobina_nesting_padrao"];
    corte_chapa_padrao?: TipoOrcamentoExtraConfig["corte_chapa_padrao"];
    chapa_modo_cobranca_padrao?: TipoOrcamentoExtraConfig["chapa_modo_cobranca_padrao"];
    metalon_config_padrao?: TipoOrcamentoExtraConfig["metalon_config_padrao"];
    bloco_capa_contracapa_padrao?: TipoOrcamentoExtraConfig["bloco_capa_contracapa_padrao"];
    banner_config?: TipoOrcamentoExtraConfig["banner_config"];
    lona_ilhos_config?: TipoOrcamentoExtraConfig["lona_ilhos_config"];
    adesivo_config?: TipoOrcamentoExtraConfig["adesivo_config"];
    fita_dupla_face_config?: TipoOrcamentoExtraConfig["fita_dupla_face_config"];
    editorial_config?: TipoOrcamentoExtraConfig["editorial_config"];
    chapa_config?: TipoOrcamentoExtraConfig["chapa_config"];
    planos_padrao_json?: TipoOrcamentoPlanoConfig[];
    acabamentos_padrao_codigos?: string[];
  };
}

interface TabTiposOrcamentoProps {
  items: TipoOrcamentoItem[];
  machines: MachineRecord[];
  substrates: SubstrateRecord[];
  finishes: FinishRecord[];
  onRefresh: () => void;
}

const CATEGORIAS_PRODUTO = [
  { id: "todas", label: "Todas as Categorias" },
  { id: "comunicacao_visual", label: "Comunicação Visual (Banners, Lonas, Adesivos)" },
  { id: "grafica_rapida", label: "Gráfica Rápida (Panfletos, Cartões, Folders)" },
  { id: "chapas_rigidas", label: "Chapas & Rígidos (PVC, Acrílico, XPS)" },
  { id: "fachadas", label: "Fachadas & Serralheria (ACM, Metalon)" },
  { id: "editorial", label: "Editorial & Encadernação (Apostilas, Revistas)" },
  { id: "embalagem_montagem", label: "Embalagens & Corte e Vinco" },
];

export function TabTiposOrcamento({
  items,
  machines,
  substrates,
  finishes,
  onRefresh,
}: TabTiposOrcamentoProps) {
  const t = useT();
  const nextTempSeqRef = useRef(1);

  const [searchQ, setSearchQ] = useState("");
  const [selectedCat, setSelectedCat] = useState("todas");
  const [showInactive, setShowInactive] = useState(false);
  const [editingItem, setEditingItem] = useState<TipoOrcamentoItem | null>(null);
  const [modalTab, setModalTab] = useState<"basico" | "planos" | "comercial">("basico");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const normalizeDisplayName = (name: string) => name.replace(/\bImpressã\b/gi, "Impressão");

  const openEditor = (item: TipoOrcamentoItem) => {
    setModalTab("basico");
    setEditingItem({ ...item, nome: normalizeDisplayName(item.nome) });
  };

  const handleDuplicateCard = (item: TipoOrcamentoItem) => {
    setModalTab("basico");
    const seq = nextTempSeqRef.current++;
    setEditingItem({
      ...item,
      id: `novo-cp-${seq}`,
      codigo: item.codigo ? `${item.codigo}_CP` : "",
      nome: `${normalizeDisplayName(item.nome)} (Cópia)`,
      ativo: true,
    });
    toast.info(t("Cópia aberta para revisão — clique em Salvar Modelo para criar."));
  };

  const handleToggleAtivoCard = async (item: TipoOrcamentoItem) => {
    setTogglingId(item.id);
    try {
      await apiClient.patch(`/api/v1/products/${item.id}`, {
        ativo: !item.ativo,
      });
      toast.success(
        item.ativo ? t("Tipo de orçamento inativado.") : t("Tipo de orçamento reativado!"),
      );
      onRefresh();
    } catch {
      toast.error(t("Não foi possível alterar o status do modelo."));
    } finally {
      setTogglingId(null);
    }
  };

  const substrateProfileGroups = useMemo(
    () =>
      buildSubstrateProfileGroups(substrates.filter((s) => s.ativo !== false)).sort((a, b) =>
        a.profileName.localeCompare(b.profileName, "pt-BR"),
      ),
    [substrates],
  );

  const activeMachines = useMemo(
    () => machines.filter((m) => m.ativo !== false),
    [machines],
  );

  // Perfil dinâmico do motor ativo no modal (elimina campos genéricos em TODOS os tipos)
  const editingRegraMotor = useMemo(() => {
    if (!editingItem) return null;
    return resolverMotorOrcamento({
      motorExplicito: editingItem.config_tecnica_grafica?.motor_calculo ?? null,
      categoria: editingItem.categoria ?? null,
      nomeProduto: editingItem.nome ?? null,
    });
  }, [editingItem]);

  const editingMotorProfile = useMemo(
    () => getTipoMotorProfile(editingRegraMotor?.motor ?? "impressos"),
    [editingRegraMotor],
  );

  const compatibleSubstrateGroupsForModal = useMemo(() => {
    if (!editingRegraMotor) return substrateProfileGroups;
    const compatSubs = filtrarSubstratosCompativeis(
      substrates.filter((s) => s.ativo !== false),
      editingRegraMotor,
    );
    const groups = buildSubstrateProfileGroups(compatSubs).sort((a, b) =>
      a.profileName.localeCompare(b.profileName, "pt-BR"),
    );
    return groups.length > 0 ? groups : substrateProfileGroups;
  }, [editingRegraMotor, substrates, substrateProfileGroups]);

  const compatibleMachinesForModal = useMemo(() => {
    if (!editingRegraMotor) return activeMachines;
    const base = filtrarMaquinasCompativeis(activeMachines, editingRegraMotor);
    if (!editingMotorProfile.incluirMaquinasCorteCnc) return base;
    const cncLaser = activeMachines.filter((m) => {
      const cat = (m.categoria ?? "").toLowerCase();
      return cat === "router_cnc" || cat === "laser" || m.tipo_alimentacao === "corte_cnc";
    });
    const seen = new Set(base.map((m) => m.id));
    return [...base, ...cncLaser.filter((m) => !seen.has(m.id))];
  }, [editingRegraMotor, editingMotorProfile.incluirMaquinasCorteCnc, activeMachines]);

  const handleMotorChange = (nextMotor: MotorOrcamentoId) => {
    const prof = getTipoMotorProfile(nextMotor);
    setEditingItem((prev) => {
      if (!prev) return prev;
      const prevCfg = prev.config_tecnica_grafica ?? {};
      const prevPlanos = prevCfg.planos_padrao_json ?? [];
      const nextPlanos: TipoOrcamentoPlanoConfig[] =
        prevPlanos.length > 0
          ? prevPlanos.map((pl, idx) => ({
              ...pl,
              nome: pl.nome.trim() ? pl.nome : idx === 0 ? prof.nomePlanoPadrao : `Plano ${idx + 1}`,
              aplicacao: prof.aplicacaoPadrao,
              cores: pl.cores || prof.coresPadrao,
              paginas: prof.mostrarPaginasNoPlano ? (pl.paginas ?? 1) : 1,
            }))
          : [
              {
                nome: prof.nomePlanoPadrao,
                aplicacao: prof.aplicacaoPadrao,
                largura_mm: Math.round(prof.larguraPadraoCm * 10),
                altura_mm: Math.round(prof.alturaPadraoCm * 10),
                paginas: 1,
                cores: prof.coresPadrao,
                familia_maquina: "grande_formato",
                familia_substrato: "bobinas_vinis",
              },
            ];
      return {
        ...prev,
        categoria: prof.categoriaSugerida,
        config_tecnica_grafica: {
          ...prevCfg,
          motor_calculo: nextMotor,
          processo_impressao: prof.processoSugerido,
          exige_paginas: prof.mostrarCheckPaginado,
          exige_vias: prof.mostrarCheckVias,
          trava_fibra: prof.mostrarCheckTravaFibra ? Boolean(prevCfg.trava_fibra) : false,
          planos_padrao_json: nextPlanos,
        },
      };
    });
  };

  const updateCfg = (patch: Partial<NonNullable<TipoOrcamentoItem["config_tecnica_grafica"]>>) => {
    setEditingItem((prev) =>
      prev
        ? {
            ...prev,
            config_tecnica_grafica: {
              ...prev.config_tecnica_grafica,
              ...patch,
            },
          }
        : prev,
    );
  };

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (!showInactive && !it.ativo) return false;
      if (selectedCat !== "todas" && it.categoria !== selectedCat) return false;
      if (!searchQ.trim()) return true;
      const q = searchQ.toLowerCase();
      return (
        normalizeDisplayName(it.nome).toLowerCase().includes(q) ||
        it.nome.toLowerCase().includes(q) ||
        (it.descricao ?? "").toLowerCase().includes(q) ||
        (it.codigo ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, selectedCat, searchQ, showInactive]);

  useEffect(() => {
    if (!editingItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingItem(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingItem]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editingItem.nome.trim()) {
      toast.error(t("Nome do modelo é obrigatório."));
      return;
    }

    setSaving(true);
    try {
      const normalizedPlanos = (editingItem.config_tecnica_grafica?.planos_padrao_json ?? []).map(
        (pl, idx) => ({
          ...pl,
          nome:
            pl.nome.trim() ||
            (idx === 0 ? editingMotorProfile.nomePlanoPadrao : `Plano ${String(idx + 1).padStart(2, "0")}`),
        }),
      );
      const nextCfg = {
        ...editingItem.config_tecnica_grafica,
        motor_calculo: editingRegraMotor?.motor ?? editingItem.config_tecnica_grafica?.motor_calculo,
        planos_padrao_json: normalizedPlanos,
      };
      const basePayload = {
        codigo: editingItem.codigo?.trim() || `PROD-${Date.now().toString(36).toUpperCase()}`,
        nome: editingItem.nome.trim(),
        descricao: editingItem.descricao?.trim() || undefined,
        categoria: editingItem.categoria,
        ativo: editingItem.ativo,
        config_tecnica_grafica: nextCfg,
      };

      if (editingItem.id && !editingItem.id.startsWith("novo-")) {
        await apiClient.patch(`/api/v1/products/${editingItem.id}`, basePayload);
        toast.success(t("Modelo de orçamento atualizado com sucesso!"));
      } else {
        await apiClient.post(`/api/v1/products`, {
          ...basePayload,
          preco_cents: editingItem.preco_cents ?? 0,
        });
        toast.success(t("Novo modelo de orçamento cadastrado!"));
      }

      setEditingItem(null);
      onRefresh();
    } catch (err) {
      console.error(err);
      toast.error(t("Erro ao salvar modelo de orçamento."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtro e Ação */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div
            className="flex h-10 w-full max-w-sm items-center gap-2 rounded-xl border px-3"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
          >
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t("Filtrar modelos (ex: Banner, Cartão, Lona, PVC)...")}
              className="w-full bg-transparent text-xs outline-hidden"
            />
          </div>

          <select
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            className="h-10 rounded-xl border px-3 text-xs font-bold outline-hidden"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
          >
            {CATEGORIAS_PRODUTO.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium" style={{ color: "var(--crm-text-muted)" }}>
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="h-4 w-4 accent-[var(--crm-accent)]"
            />
            {t("Exibir inativos")}
          </label>
        </div>

        <button
          type="button"
          onClick={() =>
            openEditor({
              id: `novo-${Date.now()}`,
              codigo: "",
              nome: "",
              descricao: "",
              categoria: "comunicacao_visual",
              ativo: true,
              config_tecnica_grafica: {
                largura_padrao_cm: 80,
                altura_padrao_cm: 120,
                sangria_padrao_mm: 5,
                margem_padrao_pct: 40,
                planos_padrao_json: [
                  {
                    nome: "Plano Padrão",
                    aplicacao: "comunicacao_visual",
                    largura_mm: 800,
                    altura_mm: 1200,
                    cores: "4x0",
                    familia_maquina: "grande_formato",
                    familia_substrato: "bobinas_vinis",
                  },
                ],
              },
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs transition hover:opacity-90 active:scale-[0.97]"
          style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
        >
          <Plus className="h-4 w-4" />
          {t("Novo Tipo de Orçamento")}
        </button>
      </div>

      {/* Grid de Modelos Cadastrados */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => {
          const cfg = item.config_tecnica_grafica;
          const plano = cfg?.planos_padrao_json?.[0];
          const w = cfg?.largura_padrao_cm ?? (plano ? plano.largura_mm / 10 : 21);
          const h = cfg?.altura_padrao_cm ?? (plano ? plano.altura_mm / 10 : 29.7);
          const displayName = normalizeDisplayName(item.nome);

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition hover:border-[var(--crm-accent)]"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
                opacity: item.ativo ? 1 : 0.65,
              }}
            >
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-bold"
                      style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                    >
                      <Package className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm leading-tight" style={{ color: "var(--crm-text)" }}>
                        {displayName}
                      </h4>
                      <span className="text-[10.5px] font-mono text-muted-foreground">
                        {item.codigo || "PROD-GEN"}
                      </span>
                    </div>
                  </div>

                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: item.ativo ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                      color: item.ativo ? "#10b981" : "#ef4444",
                    }}
                  >
                    {item.ativo ? t("Ativo") : t("Inativo")}
                  </span>
                </div>

                <p className="mb-3 line-clamp-2 text-xs text-muted-foreground">
                  {item.descricao || t("Sem descrição técnica informada.")}
                </p>

                {/* Badges de Configuração Técnica */}
                <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className="rounded-md border px-2 py-0.5 font-bold"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                  >
                    {w} × {h} cm
                  </span>
                  {plano?.cores && (
                    <span
                      className="rounded-md border px-2 py-0.5 font-semibold"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                    >
                      {plano.cores}
                    </span>
                  )}
                  {cfg?.margem_padrao_pct && (
                    <span
                      className="rounded-md border px-2 py-0.5 font-semibold text-[var(--crm-accent)]"
                      style={{ backgroundColor: "var(--crm-accent-soft)", borderColor: "var(--crm-accent-soft)" }}
                    >
                      {cfg.margem_padrao_pct}% {t("margem")}
                    </span>
                  )}
                  {plano?.maquina_nome && (
                    <span
                      className="rounded-md border px-2 py-0.5 font-semibold truncate max-w-[200px]"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                    >
                      {plano.maquina_nome}
                    </span>
                  )}
                </div>
              </div>

              {/* Rodapé do Card */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--crm-border)" }}>
                <span className="text-xs font-bold" style={{ color: "var(--crm-text)" }}>
                  {item.preco_cents ? formatBRL(item.preco_cents / 100) : t("Cálculo Dinâmico")}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDuplicateCard(item)}
                    title={t("Duplicar este modelo")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border text-muted-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] active:scale-[0.95]"
                    style={{ borderColor: "var(--crm-border)" }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={togglingId === item.id}
                    onClick={() => void handleToggleAtivoCard(item)}
                    title={item.ativo ? t("Inativar modelo") : t("Reativar modelo")}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border text-muted-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] active:scale-[0.95] disabled:opacity-50"
                    style={{ borderColor: "var(--crm-border)" }}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor(item)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition hover:bg-[var(--crm-surface-muted)] active:scale-[0.97]"
                    style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-accent)" }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    {t("Editar")}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border p-12 text-center"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <Package className="h-10 w-10 text-muted-foreground mb-2" />
          <h4 className="text-sm font-bold">{t("Nenhum modelo de orçamento encontrado")}</h4>
          <p className="text-xs text-muted-foreground mt-1">
            {t("Tente mudar o termo da busca ou a categoria selecionada.")}
          </p>
        </div>
      )}

      {/* MODAL DE EDIÇÃO DE TIPO DE ORÇAMENTO */}
      {editingItem && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="crm-modal-panel flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl border shadow-2xl"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--crm-border)" }}>
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5" style={{ color: "var(--crm-accent)" }} />
                <h3 className="text-base font-bold" style={{ color: "var(--crm-text)" }}>
                  {editingItem.id.startsWith("novo-")
                    ? t("Novo Tipo de Orçamento (Produto Técnico)")
                    : `${t("Editar:")} ${editingItem.nome}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-[var(--crm-surface-muted)]"
              >
                ✕
              </button>
            </div>

            {/* Barra de 3 abas limpas no Modal */}
            <div className="flex flex-wrap items-center gap-1.5 border-b px-5 py-2.5" style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}>
              {(
                [
                  { id: "basico", label: t("1. Básico & Regras") },
                  {
                    id: "planos",
                    label: `${t("2. Planos & Materiais")} (${editingItem.config_tecnica_grafica?.planos_padrao_json?.length ?? 0})`,
                  },
                  { id: "comercial", label: t("3. Comercial, Fiscal & Tabela") },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModalTab(tab.id)}
                  className="h-8 rounded-lg px-3 text-xs font-semibold transition active:scale-[0.98]"
                  style={{
                    backgroundColor: modalTab === tab.id ? "var(--crm-accent)" : "var(--crm-surface)",
                    color: modalTab === tab.id ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                    border: `1px solid ${modalTab === tab.id ? "var(--crm-accent)" : "var(--crm-border-strong)"}`,
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
              {modalTab === "basico" && (
              <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-xs font-semibold">{t("Nome do Modelo / Produto")} *</label>
                  <input
                    type="text"
                    required
                    value={editingItem.nome}
                    onChange={(e) => setEditingItem({ ...editingItem, nome: e.target.value })}
                    placeholder="Ex: Banner Promocional com Bastão e Cordão"
                    className="h-10 w-full rounded-xl border px-3 text-xs font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold">{t("Código / SKU")}</label>
                  <input
                    type="text"
                    value={editingItem.codigo ?? ""}
                    onChange={(e) => setEditingItem({ ...editingItem, codigo: e.target.value })}
                    placeholder="PROD-CV-01"
                    className="h-10 w-full rounded-xl border px-3 text-xs font-mono outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{t("Descrição Técnica Comercial")}</label>
                <textarea
                  rows={2}
                  value={editingItem.descricao ?? ""}
                  onChange={(e) => setEditingItem({ ...editingItem, descricao: e.target.value })}
                  placeholder="Descreva detalhes como materiais, acabamentos inclusos e orientações..."
                  className="w-full rounded-xl border p-3 text-xs outline-hidden"
                  style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">{t("Motor de Cálculo (define regras, materiais e campos do orçamento)")}</label>
                  <select
                    data-testid="tipo-select-motor"
                    value={editingRegraMotor?.motor ?? "impressos"}
                    onChange={(e) => handleMotorChange(e.target.value as MotorOrcamentoId)}
                    className="h-10 w-full rounded-xl border px-3 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-accent)" }}
                  >
                    {MOTORES_ORCAMENTO_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.grupo} — {m.label}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const descMotor = MOTORES_ORCAMENTO_OPTIONS.find(
                      (m) => m.id === (editingRegraMotor?.motor ?? "impressos"),
                    )?.descricao;
                    return descMotor ? (
                      <p className="mt-1 text-[11px] text-muted-foreground">{descMotor}</p>
                    ) : null;
                  })()}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Processo Principal")}</label>
                  <select
                    data-testid="tipo-select-processo"
                    value={
                      editingMotorProfile.processosDisponiveis.some(
                        (p) => p.value === editingItem.config_tecnica_grafica?.processo_impressao,
                      )
                        ? editingItem.config_tecnica_grafica?.processo_impressao
                        : editingMotorProfile.processoSugerido
                    }
                    onChange={(e) => updateCfg({ processo_impressao: e.target.value })}
                    className="h-10 w-full rounded-xl border px-3 text-sm font-semibold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                  >
                    {editingMotorProfile.processosDisponiveis.map((proc) => (
                      <option key={proc.value} value={proc.value}>
                        {proc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Categoria")}</label>
                  <select
                    value={editingItem.categoria}
                    onChange={(e) => setEditingItem({ ...editingItem, categoria: e.target.value })}
                    className="h-10 w-full rounded-xl border px-3 text-sm font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                  >
                    {CATEGORIAS_PRODUTO.filter((c) => c.id !== "todas").map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Largura Padrão (cm)")}</label>
                  <NumericInput
                    min={0.5}
                    step={0.1}
                    value={editingItem.config_tecnica_grafica?.largura_padrao_cm ?? 80}
                    onValueChange={(val) =>
                      setEditingItem({
                        ...editingItem,
                        config_tecnica_grafica: {
                          ...editingItem.config_tecnica_grafica,
                          largura_padrao_cm: val,
                        },
                      })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs font-bold tabular-nums outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Altura Padrão (cm)")}</label>
                  <NumericInput
                    min={0.5}
                    step={0.1}
                    value={editingItem.config_tecnica_grafica?.altura_padrao_cm ?? 120}
                    onValueChange={(val) =>
                      setEditingItem({
                        ...editingItem,
                        config_tecnica_grafica: {
                          ...editingItem.config_tecnica_grafica,
                          altura_padrao_cm: val,
                        },
                      })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs font-bold tabular-nums outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
              </div>
              </>
              )}

              {modalTab === "comercial" && (
              <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Margem Padrão (%)")}</label>
                  <NumericInput
                    min={0}
                    max={94}
                    value={editingItem.config_tecnica_grafica?.margem_padrao_pct ?? 30}
                    onValueChange={(val) => updateCfg({ margem_padrao_pct: val })}
                    className="h-9 w-full rounded-xl border px-3 text-xs font-bold tabular-nums outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Valor Mínimo Item (R$)")}</label>
                  <NumericInput
                    min={0}
                    step={5}
                    value={editingItem.config_tecnica_grafica?.valor_minimo_item ?? 0}
                    onValueChange={(val) => updateCfg({ valor_minimo_item: val })}
                    className="h-9 w-full rounded-xl border px-3 text-xs font-bold tabular-nums outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Unidade Padrão")}</label>
                  <select
                    value={editingItem.config_tecnica_grafica?.unidade_padrao ?? "Un"}
                    onChange={(e) => updateCfg({ unidade_padrao: e.target.value })}
                    className="h-9 w-full rounded-xl border px-2.5 text-xs font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="Un">Un</option>
                    <option value="Mil">Mil</option>
                    <option value="m²">m²</option>
                    <option value="Kit">Kit</option>
                    <option value="Bloco">Bloco</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t("Sangria Padrão (mm)")}</label>
                  <NumericInput
                    min={0}
                    max={150}
                    value={editingItem.config_tecnica_grafica?.sangria_padrao_mm ?? 3}
                    onValueChange={(val) => updateCfg({ sangria_padrao_mm: val })}
                    className="h-9 w-full rounded-xl border px-3 text-xs font-bold tabular-nums outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
              </div>

              {/* PARÂMETROS TÉCNICOS E FISCAIS DO TIPO */}
              <div
                className="rounded-xl border p-3.5 space-y-3"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t("Regras Técnicas & Fiscais do Tipo")}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {editingMotorProfile.mostrarAbaDobra && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">{t("Aba / Dobra (cm)")}</label>
                      <NumericInput
                        min={0}
                        step={0.5}
                        value={editingItem.config_tecnica_grafica?.aba_padrao_cm ?? 0}
                        onValueChange={(val) => updateCfg({ aba_padrao_cm: val })}
                        className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </div>
                  )}
                  {editingMotorProfile.mostrarRefile && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">{t("Refile Padrão (mm)")}</label>
                      <NumericInput
                        min={0}
                        step={0.5}
                        value={editingItem.config_tecnica_grafica?.refile_padrao_mm ?? 0}
                        onValueChange={(val) => updateCfg({ refile_padrao_mm: val })}
                        className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </div>
                  )}
                  {editingMotorProfile.mostrarSolda && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">{t("Solda Padrão (cm)")}</label>
                      <NumericInput
                        min={0}
                        step={0.5}
                        value={editingItem.config_tecnica_grafica?.solda_padrao_cm ?? 0}
                        onValueChange={(val) => updateCfg({ solda_padrao_cm: val })}
                        className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">{t("Tipo de Nota")}</label>
                    <select
                      value={editingItem.config_tecnica_grafica?.tipo_nota_fiscal ?? "nfse"}
                      onChange={(e) =>
                        updateCfg({
                          tipo_nota_fiscal: e.target.value as "nfe" | "nfse" | "ambos",
                        })
                      }
                      className="h-8 w-full rounded-lg border px-2 text-xs font-semibold outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    >
                      <option value="nfse">NFS-e (Serviço)</option>
                      <option value="nfe">NF-e (Produto)</option>
                      <option value="ambos">Ambos</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">{t("NCM Padrão")}</label>
                    <input
                      type="text"
                      value={editingItem.config_tecnica_grafica?.ncm_padrao ?? ""}
                      onChange={(e) => updateCfg({ ncm_padrao: e.target.value })}
                      placeholder="4911.10.90"
                      className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">ISS (%)</label>
                    <NumericInput
                      min={0}
                      max={50}
                      step={0.1}
                      value={editingItem.config_tecnica_grafica?.iss_pct ?? 0}
                      onValueChange={(val) => updateCfg({ iss_pct: val })}
                      className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">ICMS (%)</label>
                    <NumericInput
                      min={0}
                      max={50}
                      step={0.1}
                      value={editingItem.config_tecnica_grafica?.icms_pct ?? 0}
                      onValueChange={(val) => updateCfg({ icms_pct: val })}
                      className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">IPI (%)</label>
                    <NumericInput
                      min={0}
                      max={50}
                      step={0.1}
                      value={editingItem.config_tecnica_grafica?.ipi_pct ?? 0}
                      onValueChange={(val) => updateCfg({ ipi_pct: val })}
                      className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                </div>
                {(editingMotorProfile.mostrarCheckPaginado ||
                  editingMotorProfile.mostrarCheckVias ||
                  editingMotorProfile.mostrarCheckTravaFibra) && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
                    {editingMotorProfile.mostrarCheckPaginado && (
                      <label className="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editingItem.config_tecnica_grafica?.exige_paginas)}
                          onChange={(e) => updateCfg({ exige_paginas: e.target.checked })}
                          className="h-4 w-4 accent-[var(--crm-accent)]"
                        />
                        <span>{t("Paginado / Cadernos (Revista/Livro)")}</span>
                      </label>
                    )}
                    {editingMotorProfile.mostrarCheckVias && (
                      <label className="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editingItem.config_tecnica_grafica?.exige_vias)}
                          onChange={(e) => updateCfg({ exige_vias: e.target.checked })}
                          className="h-4 w-4 accent-[var(--crm-accent)]"
                        />
                        <span>{t("Vias / Blocagem (Bloco/Talão)")}</span>
                      </label>
                    )}
                    {editingMotorProfile.mostrarCheckTravaFibra && (
                      <label className="flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                        <input
                          type="checkbox"
                          checked={Boolean(editingItem.config_tecnica_grafica?.trava_fibra)}
                          onChange={(e) => updateCfg({ trava_fibra: e.target.checked })}
                          className="h-4 w-4 accent-[var(--crm-accent)]"
                        />
                        <span>{t("Travar sentido da fibra")}</span>
                      </label>
                    )}
                  </div>
                )}
                {((editingMotorProfile.mostrarCheckPaginado &&
                  editingItem.config_tecnica_grafica?.exige_paginas) ||
                  (editingMotorProfile.mostrarCheckVias &&
                    editingItem.config_tecnica_grafica?.exige_vias)) && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {editingItem.config_tecnica_grafica?.exige_paginas && (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold">
                          {t("Págs / Caderno Padrão")}
                        </label>
                        <select
                          value={editingItem.config_tecnica_grafica?.paginas_por_caderno ?? 16}
                          onChange={(e) =>
                            updateCfg({ paginas_por_caderno: parseInt(e.target.value, 10) || 16 })
                          }
                          className="h-8 w-full rounded-lg border px-2 text-xs font-semibold outline-hidden"
                          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                        >
                          <option value={4}>4 págs</option>
                          <option value={8}>8 págs</option>
                          <option value={16}>16 págs</option>
                          <option value={32}>32 págs</option>
                        </select>
                      </div>
                    )}
                    {editingItem.config_tecnica_grafica?.exige_vias && (
                      <>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold">
                            {t("Vias Padrão")}
                          </label>
                          <NumericInput
                            min={1}
                            max={20}
                            value={editingItem.config_tecnica_grafica?.num_vias_padrao ?? 2}
                            onValueChange={(val) => updateCfg({ num_vias_padrao: Math.max(1, val) })}
                            className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold">
                            {t("Folhas / Bloco Padrão")}
                          </label>
                          <NumericInput
                            min={1}
                            max={500}
                            value={editingItem.config_tecnica_grafica?.folhas_por_bloco_padrao ?? 50}
                            onValueChange={(val) =>
                              updateCfg({ folhas_por_bloco_padrao: Math.max(1, val) })
                            }
                            className="h-8 w-full rounded-lg border px-2 text-xs font-mono outline-hidden"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">
                    {t("Observação Padrão de O.S. (copiada automaticamente para produção)")}
                  </label>
                  <input
                    type="text"
                    value={editingItem.config_tecnica_grafica?.observacao_padrao_os ?? ""}
                    onChange={(e) => updateCfg({ observacao_padrao_os: e.target.value })}
                    placeholder="Ex.: Conferir sentido da fibra antes de vincar / entregar em caixas de 500 un."
                    className="h-8 w-full rounded-lg border px-2.5 text-xs outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                  />
                </div>
              </div>
              </>
              )}

              {/* PLANOS PADRÃO + MATERIAIS MAIS USADOS + CONFIGURAÇÕES ESPECÍFICAS DO SERVIÇO */}
              {modalTab === "planos" && (
              <div className="space-y-3">
              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t("Planos Padrão (Estrutura, Material Inicial & Máquina)")}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prev = editingItem.config_tecnica_grafica?.planos_padrao_json ?? [];
                      updateCfg({
                        planos_padrao_json: [
                          ...prev,
                          {
                            nome:
                              prev.length === 0
                                ? editingMotorProfile.nomePlanoPadrao
                                : `Plano ${String(prev.length + 1).padStart(2, "0")}`,
                            aplicacao: editingMotorProfile.aplicacaoPadrao,
                            largura_mm:
                              (editingItem.config_tecnica_grafica?.largura_padrao_cm ??
                                editingMotorProfile.larguraPadraoCm) * 10,
                            altura_mm:
                              (editingItem.config_tecnica_grafica?.altura_padrao_cm ??
                                editingMotorProfile.alturaPadraoCm) * 10,
                            paginas: 1,
                            cores: editingMotorProfile.coresPadrao,
                            familia_maquina: "digital_folha",
                            familia_substrato: "papeis",
                            maquina_codigo: null,
                            maquina_nome: null,
                            densidade_modo_id: null,
                            substrato_perfil_key: null,
                            substrato_especificacao: null,
                            substrato_codigo: null,
                            substrato_nome: null,
                          },
                        ],
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-accent)", color: "var(--crm-accent)" }}
                  >
                    <Plus className="h-3 w-3" />
                    {t("Adicionar Plano")}
                  </button>
                </div>

                {(editingItem.config_tecnica_grafica?.planos_padrao_json ?? []).map((pl, pIdx) => {
                  const planosList = editingItem.config_tecnica_grafica?.planos_padrao_json ?? [];
                  const updatePl = (patch: Partial<TipoOrcamentoPlanoConfig>) => {
                    updateCfg({
                      planos_padrao_json: planosList.map((row, idx) =>
                        idx === pIdx ? { ...row, ...patch } : row,
                      ),
                    });
                  };
                  const matchedSub = findProfileForSubstrateCode(
                    substrateProfileGroups,
                    pl.substrato_codigo,
                  );
                  const activeGroup =
                    (pl.substrato_perfil_key
                      ? substrateProfileGroups.find((g) => g.profileKey === pl.substrato_perfil_key)
                      : undefined) ??
                    matchedSub.group ??
                    null;
                  const favKeysSet = new Set(
                    editingItem.config_tecnica_grafica?.materiais_mais_usados_keys ?? [],
                  );
                  const orderedModalSubGroups = [
                    ...compatibleSubstrateGroupsForModal.filter((g) => favKeysSet.has(g.profileKey)),
                    ...compatibleSubstrateGroupsForModal.filter((g) => !favKeysSet.has(g.profileKey)),
                    ...(activeGroup &&
                    !compatibleSubstrateGroupsForModal.some((g) => g.profileKey === activeGroup.profileKey)
                      ? [activeGroup]
                      : []),
                  ];
                  const activeMaq =
                    activeMachines.find(
                      (m) =>
                        (pl.maquina_codigo &&
                          (m.preset_origem_codigo === pl.maquina_codigo || m.id === pl.maquina_codigo)) ||
                        false,
                    ) ?? null;
                  const modalMachineOptions =
                    activeMaq && !compatibleMachinesForModal.some((m) => m.id === activeMaq.id)
                      ? [activeMaq, ...compatibleMachinesForModal]
                      : compatibleMachinesForModal;
                  const densModes = activeMaq ? getMachineDensityModes(activeMaq) : [];

                  return (
                    <div
                      key={pIdx}
                      className="rounded-lg border p-2.5 space-y-2"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                    >
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                        <div className={editingMotorProfile.mostrarPaginasNoPlano ? "sm:col-span-4" : "sm:col-span-5"}>
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Nome do Plano
                          </label>
                          <input
                            type="text"
                            value={pl.nome}
                            placeholder={editingMotorProfile.nomePlanoPadrao}
                            onChange={(e) => updatePl({ nome: e.target.value })}
                            className="h-8 w-full rounded-md border px-2 text-xs font-semibold outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Larg (cm)
                          </label>
                          <NumericInput
                            min={0.5}
                            step={0.1}
                            value={Math.round((pl.largura_mm / 10) * 100) / 100}
                            onValueChange={(cm) => updatePl({ largura_mm: Math.round(cm * 10) })}
                            className="h-8 w-full rounded-md border px-2 text-xs font-mono outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Alt (cm)
                          </label>
                          <NumericInput
                            min={0.5}
                            step={0.1}
                            value={Math.round((pl.altura_mm / 10) * 100) / 100}
                            onValueChange={(cm) => updatePl({ altura_mm: Math.round(cm * 10) })}
                            className="h-8 w-full rounded-md border px-2 text-xs font-mono outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          />
                        </div>
                        {editingMotorProfile.mostrarPaginasNoPlano && (
                          <div className="sm:col-span-1">
                            <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                              {editingMotorProfile.labelPaginasNoPlano}
                            </label>
                            <NumericInput
                              min={1}
                              value={pl.paginas ?? 1}
                              onValueChange={(v) => updatePl({ paginas: Math.max(1, Math.round(v)) })}
                              className="h-8 w-full rounded-md border px-1.5 text-xs font-mono outline-hidden"
                              style={{ borderColor: "var(--crm-border)" }}
                            />
                          </div>
                        )}
                        <div className="sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Cores
                          </label>
                          <select
                            value={pl.cores}
                            onChange={(e) => updatePl({ cores: e.target.value })}
                            className="h-8 w-full rounded-md border px-1.5 text-xs outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          >
                            <option value="4x0">4×0</option>
                            <option value="4x4">4×4</option>
                            <option value="1x0">1×0</option>
                            <option value="1x1">1×1</option>
                            <option value="sem_impressao">Sem impr.</option>
                          </select>
                        </div>
                        <div className="flex items-end justify-end sm:col-span-1">
                          {planosList.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCfg({
                                  planos_padrao_json: planosList.filter((_, i) => i !== pIdx),
                                })
                              }
                              className="h-8 rounded-md px-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                              title="Remover plano"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                        <div>
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Material Inicial (Substrato)
                          </label>
                          <select
                            value={activeGroup?.profileKey ?? ""}
                            onChange={(e) => {
                              const grp = substrateProfileGroups.find(
                                (g) => g.profileKey === e.target.value,
                              );
                              if (!grp) {
                                updatePl({
                                  substrato_perfil_key: null,
                                  substrato_especificacao: null,
                                  substrato_codigo: null,
                                  substrato_nome: null,
                                });
                                return;
                              }
                              const first = grp.candidates[0];
                              updatePl({
                                substrato_perfil_key: grp.profileKey,
                                substrato_especificacao: first?.especificacao ?? null,
                                substrato_codigo: first?.key ?? null,
                                substrato_nome: first?.substrate.nome ?? grp.profileName,
                                familia_substrato: grp.categoria,
                              });
                            }}
                            className="h-8 w-full rounded-md border px-1.5 text-xs outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          >
                            <option value="">Automático (escolher no orçamento)</option>
                            {orderedModalSubGroups.map((g) => (
                              <option key={g.profileKey} value={g.profileKey}>
                                {favKeysSet.has(g.profileKey) ? `★ ${g.profileName}` : g.profileName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            {editingMotorProfile.labelEspecificacaoSubstrato}
                          </label>
                          <select
                            value={pl.substrato_codigo ?? ""}
                            disabled={!activeGroup}
                            onChange={(e) => {
                              const cand = activeGroup?.candidates.find(
                                (c) => c.key === e.target.value,
                              );
                              if (!cand) return;
                              updatePl({
                                substrato_especificacao: cand.especificacao,
                                substrato_codigo: cand.key,
                                substrato_nome: cand.substrate.nome,
                              });
                            }}
                            className="h-8 w-full rounded-md border px-1.5 text-xs font-mono outline-hidden disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border)" }}
                          >
                            <option value="">Padrão</option>
                            {(activeGroup?.candidates ?? []).map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.especificacao}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Equipamento (Máquina)
                          </label>
                          <select
                            value={pl.maquina_codigo ?? ""}
                            onChange={(e) => {
                              const m = activeMachines.find(
                                (x) => (x.preset_origem_codigo || x.id) === e.target.value,
                              );
                              if (!m) {
                                updatePl({
                                  maquina_codigo: null,
                                  maquina_nome: null,
                                  densidade_modo_id: null,
                                });
                                return;
                              }
                              const dm = getMachineDensityModes(m);
                              updatePl({
                                maquina_codigo: m.preset_origem_codigo || m.id,
                                maquina_nome: m.nome,
                                familia_maquina: m.categoria,
                                densidade_modo_id: dm[0]?.id ?? null,
                              });
                            }}
                            className="h-8 w-full rounded-md border px-1.5 text-xs outline-hidden"
                            style={{ borderColor: "var(--crm-border)" }}
                          >
                            <option value="">Automática (menor custo)</option>
                            {modalMachineOptions.map((m) => (
                              <option key={m.id} value={m.preset_origem_codigo || m.id}>
                                {m.nome}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[10px] font-semibold text-muted-foreground">
                            Modo / Densidade
                          </label>
                          <select
                            value={pl.densidade_modo_id ?? ""}
                            disabled={densModes.length === 0}
                            onChange={(e) =>
                              updatePl({ densidade_modo_id: e.target.value || null })
                            }
                            className="h-8 w-full rounded-md border px-1.5 text-xs outline-hidden disabled:opacity-50"
                            style={{ borderColor: "var(--crm-border)" }}
                          >
                            <option value="">
                              {activeMaq ? "Padrão" : "Escolha a máquina"}
                            </option>
                            {densModes.map((dm) => (
                              <option key={dm.id} value={dm.id}>
                                {dm.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <TipoOrcamentoConfigEspecifica
                profile={editingMotorProfile}
                cfg={editingItem.config_tecnica_grafica ?? {}}
                compatibleSubstrateGroups={compatibleSubstrateGroupsForModal}
                allSubstrateGroups={substrateProfileGroups}
                finishes={finishes}
                onPatchCfg={(patch) => updateCfg(patch)}
              />
              </div>
              )}

              {/* TABELA DE PREÇOS POR QUANTIDADE */}
              {modalTab === "comercial" && (
              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t("Tabela de Preços por Quantidade (Opcional — Sugestão no Orçamento)")}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prev = editingItem.config_tecnica_grafica?.tabela_precos_qtd ?? [];
                      updateCfg({
                        tabela_precos_qtd: [...prev, { quantidade: 100, preco_total: 0 }],
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                  >
                    <Plus className="h-3 w-3" />
                    {t("Adicionar Faixa")}
                  </button>
                </div>

                {(editingItem.config_tecnica_grafica?.tabela_precos_qtd ?? []).length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(editingItem.config_tecnica_grafica?.tabela_precos_qtd ?? []).map((tier, tIdx) => {
                      const tiers = editingItem.config_tecnica_grafica?.tabela_precos_qtd ?? [];
                      const unit = tier.quantidade > 0 ? tier.preco_total / tier.quantidade : 0;
                      return (
                        <div
                          key={tIdx}
                          className="flex items-center gap-2 rounded-lg border p-2 text-xs"
                          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                        >
                          <div className="w-24">
                            <span className="block text-[10px] text-muted-foreground">Qtd.</span>
                            <NumericInput
                              min={1}
                              value={tier.quantidade}
                              onValueChange={(v) =>
                                updateCfg({
                                  tabela_precos_qtd: tiers.map((r, i) =>
                                    i === tIdx ? { ...r, quantidade: Math.max(1, Math.round(v)) } : r,
                                  ),
                                })
                              }
                              className="h-7 w-full rounded-md border px-1.5 font-mono text-xs"
                              style={{ borderColor: "var(--crm-border)" }}
                            />
                          </div>
                          <div className="flex-1">
                            <span className="block text-[10px] text-muted-foreground">Preço Total (R$)</span>
                            <NumericInput
                              min={0}
                              step={1}
                              value={tier.preco_total}
                              onValueChange={(v) =>
                                updateCfg({
                                  tabela_precos_qtd: tiers.map((r, i) =>
                                    i === tIdx ? { ...r, preco_total: Math.max(0, v) } : r,
                                  ),
                                })
                              }
                              className="h-7 w-full rounded-md border px-1.5 font-mono text-xs font-bold"
                              style={{ borderColor: "var(--crm-border)" }}
                            />
                          </div>
                          <div className="w-20 text-right font-mono text-[10.5px] text-muted-foreground">
                            {formatBRL(unit)}/un
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateCfg({
                                tabela_precos_qtd: tiers.filter((_, i) => i !== tIdx),
                              })
                            }
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              <div className="flex items-center gap-3 border-t pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={editingItem.ativo}
                    onChange={(e) => setEditingItem({ ...editingItem, ativo: e.target.checked })}
                    className="accent-[var(--crm-accent)]"
                  />
                  {t("Modelo Ativo no Catálogo de Orçamentos")}
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t pt-4" style={{ borderColor: "var(--crm-border)" }}>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border px-4 py-2 text-xs font-bold transition hover:bg-[var(--crm-surface-muted)]"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  {t("Cancelar")}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl px-5 py-2 text-xs font-bold shadow-xs transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                >
                  {saving ? t("Salvando...") : t("Salvar Modelo")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
