"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Calculator,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  FunctionSquare,
  Layers,
  Package,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Settings2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { RkwFuncionariosImobilizadoPanel } from "@/components/metrikgraf/rkw/RkwFuncionariosImobilizadoPanel";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  FINISH_CATEGORY_LABELS,
  getFinishCategoryLabel,
  MACHINE_FAMILIES,
  resolveMachineFamily,
  resolveSubstrateFamily,
  SUBSTRATE_FAMILIES,
  SUBSTRATE_FORMAT_OPTIONS,
} from "@/lib/metrikgraf/catalog/categories";
import { resolveMachineColorCapability } from "@/lib/metrikgraf/orcamentos/machineRules";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  FinishSchema,
  FormulaSchema,
  MachineSchema,
  SubstrateSchema,
} from "@/lib/metrikgraf/validators/cadastros";
import { CalculadoraCustoMaquina } from "./CalculadoraCustoMaquina";
import { FichaAcabamento } from "./FichaAcabamento";
import { FichaMaquina } from "./FichaMaquina";
import { FichaSubstrato } from "./FichaSubstrato";
import { PresetPickerModal } from "./PresetPickerModal";
import { TabConfiguracoesGerais } from "./TabConfiguracoesGerais";
import { TabFormulas } from "./TabFormulas";
import { TabTiposOrcamento, type TipoOrcamentoItem } from "./TabTiposOrcamento";
import {
  createBlankFormula,
  createFinishDefaults,
  createMachineDefaultsForFamily,
  createSubstrateDefaultsForFamily,
  FAMILY_COLORS,
  FORMULA_DEFAULT_SEED,
  type CentroCustoRkwOption,
  type FinishRecord,
  type FormulaRecord,
  type MachineRecord,
  type PresetCatalogItem,
  type SubstrateRecord,
  type TabId,
} from "./types";

type WorkspaceTabId =
  | TabId
  | "tipos_orcamento"
  | "funcionarios"
  | "calculadora_custo"
  | "config_geral";

interface CadastrosApiData {
  maquinas: MachineRecord[];
  substratos: SubstrateRecord[];
  acabamentos: FinishRecord[];
  formulas: FormulaRecord[];
  centrosCustoRkw: CentroCustoRkwOption[];
  fornecedores?: Array<{ id: string; nome: string }>;
  presets: PresetCatalogItem[];
  tiposOrcamento?: TipoOrcamentoItem[];
}

function GroupedListTable<T extends { id: string; ativo: boolean }>({
  items,
  groups,
  getGroupId,
  columns,
  selectedId,
  onSelect,
  onOpen,
  emptyTitle,
  emptyAction,
}: {
  items: T[];
  groups: Array<{ id: string; shortLabel: string }>;
  getGroupId: (item: T) => string;
  columns: Array<{
    key: string;
    label: string;
    align?: "left" | "right";
    render: (item: T) => React.ReactNode;
  }>;
  selectedId: string | null;
  onSelect: (item: T) => void;
  onOpen?: (item: T) => void;
  emptyTitle: string;
  emptyAction?: React.ReactNode;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const grouped = useMemo(() => {
    const map = new Map<string, T[]>();
    for (const g of groups) map.set(g.id, []);
    for (const item of items) {
      const gid = getGroupId(item);
      if (!map.has(gid)) map.set(gid, []);
      map.get(gid)!.push(item);
    }
    return map;
  }, [items, groups, getGroupId]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <Layers className="h-8 w-8" style={{ color: "var(--crm-text-subtle)" }} />
        <p className="max-w-sm text-sm" style={{ color: "var(--crm-text-muted)" }}>
          {emptyTitle}
        </p>
        {emptyAction}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const gItems = grouped.get(group.id) ?? [];
        if (gItems.length === 0) return null;
        const isExpanded = expanded[group.id] ?? true;

        return (
          <div
            key={group.id}
            className="overflow-hidden rounded-xl border"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <button
              type="button"
              onClick={() => setExpanded((prev) => ({ ...prev, [group.id]: !(prev[group.id] ?? true) }))}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold uppercase tracking-wider transition-opacity duration-[140ms] ease-[var(--ease-out)] hover:opacity-85"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text-muted)",
              }}
            >
              <span className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0" />
                )}
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: FAMILY_COLORS[group.id] ?? "var(--crm-accent)" }}
                />
                <span>{t(group.shortLabel)}</span>
              </span>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-semibold"
                style={{ backgroundColor: "var(--crm-surface)", color: "var(--crm-text-subtle)" }}
              >
                {gItems.length}
              </span>
            </button>

            {isExpanded && (
              <div className="max-h-[calc(100dvh-290px)] min-h-[240px] overflow-auto">
                <table className="w-full table-auto text-[13px]">
                  <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <tr className="border-b" style={{ borderColor: "var(--crm-border)" }}>
                      {columns.map((col, idx) => (
                        <th
                          key={col.key}
                          style={{
                            color: "var(--crm-text-subtle)",
                            textAlign: col.align ?? "left",
                          }}
                          className={`whitespace-nowrap px-3 py-2.5 text-xs font-semibold uppercase tracking-wider ${
                            idx === 0 ? "min-w-[170px]" : ""
                          }`}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {gItems.map((item) => {
                      const active = selectedId === item.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => (onOpen ? onOpen(item) : onSelect(item))}
                          onDoubleClick={() => (onOpen ? onOpen(item) : onSelect(item))}
                          title={t("Clique para editar as configurações completas")}
                          className="crm-row-hover cursor-pointer border-b text-sm last:border-b-0"
                          style={{
                            borderColor: "var(--crm-border)",
                            backgroundColor: active ? "var(--crm-accent-soft)" : "transparent",
                            opacity: item.ativo ? 1 : 0.6,
                          }}
                        >
                          {columns.map((col, idx) => (
                            <td
                              key={col.key}
                              style={{ textAlign: col.align ?? "left" }}
                              className={`px-3 py-2.5 align-middle ${idx === 0 ? "min-w-[170px] max-w-[300px]" : "whitespace-nowrap"}`}
                            >
                              {col.render(item)}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

async function fetchCadastrosSnapshot(withInactive: boolean): Promise<CadastrosApiData> {
  const qFlag = withInactive ? "?includeInactive=true" : "";
  const { data } = await apiClient.get<{ data: CadastrosApiData }>(
    `/api/v1/mg/cadastros${qFlag}`,
  );
  return data;
}

function CadastrosWorkspaceInner() {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as WorkspaceTabId | null;
  const activeTab: WorkspaceTabId =
    tabParam === "maquinas" ||
    tabParam === "substratos" ||
    tabParam === "acabamentos" ||
    tabParam === "formulas" ||
    tabParam === "tipos_orcamento" ||
    tabParam === "funcionarios" ||
    tabParam === "calculadora_custo" ||
    tabParam === "config_geral"
      ? tabParam
      : "maquinas";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [importingBatch, setImportingBatch] = useState(false);

  const [searchQ, setSearchQ] = useState("");
  const [filterFamily, setFilterFamily] = useState("all");
  const [filterExtra, setFilterExtra] = useState("all");
  const [showInactive, setShowInactive] = useState(false);
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [machineTypePickerOpen, setMachineTypePickerOpen] = useState(false);
  const [fichaOpen, setFichaOpen] = useState(false);

  const [machines, setMachines] = useState<MachineRecord[]>([]);
  const [substrates, setSubstrates] = useState<SubstrateRecord[]>([]);
  const [finishes, setFinishes] = useState<FinishRecord[]>([]);
  const [formulas, setFormulas] = useState<FormulaRecord[]>(FORMULA_DEFAULT_SEED);
  const [tiposOrcamento, setTiposOrcamento] = useState<TipoOrcamentoItem[]>([]);
  const [centrosRkw, setCentrosRkw] = useState<CentroCustoRkwOption[]>([]);
  const [fornecedores, setFornecedores] = useState<Array<{ id: string; nome: string }>>([]);
  const [presets, setPresets] = useState<{
    maquina: PresetCatalogItem[];
    substrato: PresetCatalogItem[];
    acabamento: PresetCatalogItem[];
  }>({ maquina: [], substrato: [], acabamento: [] });

  const [draftMachine, setDraftMachine] = useState<MachineRecord | null>(null);
  const [draftSubstrate, setDraftSubstrate] = useState<SubstrateRecord | null>(null);
  const [draftFinish, setDraftFinish] = useState<FinishRecord | null>(null);
  const [selectedFormulaId, setSelectedFormulaId] = useState<string | null>(
    FORMULA_DEFAULT_SEED[0]?.id ?? null
  );

  const applyServerSnapshot = useCallback((data: CadastrosApiData) => {
    setLoadError(null);
    const preData = data.presets ?? [];
    setPresets({
      maquina: preData.filter((p) => p.entidade === "maquina"),
      substrato: preData.filter((p) => p.entidade === "substrato"),
      acabamento: preData.filter((p) => p.entidade === "acabamento"),
    });

    const mList = data.maquinas ?? [];
    const sList = data.substratos ?? [];
    const aList = data.acabamentos ?? [];
    const fList = data.formulas && data.formulas.length > 0 ? data.formulas : FORMULA_DEFAULT_SEED;

    setCentrosRkw(data.centrosCustoRkw ?? []);
    setFornecedores(data.fornecedores ?? []);
    setMachines(mList);
    setSubstrates(sList);
    setFinishes(aList);
    setFormulas(fList);
    setTiposOrcamento(data.tiposOrcamento ?? []);

    setDraftMachine((prev) => mList.find((m) => m.id === prev?.id) ?? mList[0] ?? null);
    setDraftSubstrate((prev) => sList.find((s) => s.id === prev?.id) ?? sList[0] ?? null);
    setDraftFinish((prev) => aList.find((a) => a.id === prev?.id) ?? aList[0] ?? null);
    setSelectedFormulaId((prev) => fList.find((f) => f.id === prev)?.id ?? fList[0]?.id ?? null);
  }, []);

  const loadAll = useCallback(
    async (withInactive = showInactive) => {
      setLoading(true);
      setLoadError(null);
      try {
        applyServerSnapshot(await fetchCadastrosSnapshot(withInactive));
      } catch (err) {
        const msg = extractMgApiError(err, t("Erro ao carregar cadastros técnicos."));
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [showInactive, applyServerSnapshot, t]
  );

  useEffect(() => {
    let active = true;
    fetchCadastrosSnapshot(false)
      .then((data) => {
        if (active) applyServerSnapshot(data);
      })
      .catch((err) => {
        if (!active) return;
        const msg = extractMgApiError(err, t("Falha de rede ao consultar cadastros técnicos."));
        setLoadError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyServerSnapshot, t]);

  const setTab = (tab: WorkspaceTabId) => {
    setFichaOpen(false);
    setFilterFamily("all");
    setFilterExtra("all");
    router.push(`/app/cadastros-tecnicos?tab=${tab}`);
  };

  /* ─── MÁQUINAS ─── */
  useEffect(() => {
    if (!machineTypePickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMachineTypePickerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [machineTypePickerOpen]);

  const handleNewMachine = () => {
    setMachineTypePickerOpen(true);
  };

  const handleCreateMachineOfFamily = (familyId: (typeof MACHINE_FAMILIES)[number]["id"]) => {
    const base = createMachineDefaultsForFamily(familyId);
    setDraftMachine({ ...base, id: `new-maq-${machines.length + 1}`, isNew: true });
    setMachineTypePickerOpen(false);
    setFichaOpen(true);
  };

  const handleSaveMachine = async () => {
    if (!draftMachine) return;
    const parsed = MachineSchema.safeParse(draftMachine);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos da máquina."));
      return;
    }

    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: MachineRecord }>("/api/v1/mg/cadastros", {
        action: "save_maquina",
        id: draftMachine.isNew ? undefined : draftMachine.id,
        payload: parsed.data,
      });
      setMachines((prev) =>
        draftMachine.isNew ? [saved, ...prev] : prev.map((m) => (m.id === saved.id ? saved : m))
      );
      setDraftMachine(saved);
      toast.success(draftMachine.isNew ? t("Máquina cadastrada.") : t("Alterações salvas."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar máquina.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateMachine = () => {
    if (!draftMachine) return;
    setDraftMachine({
      ...draftMachine,
      id: `new-maq-${Date.now()}`,
      nome: `${draftMachine.nome} (${t("Cópia")})`,
      preset_origem_codigo: null,
      isNew: true,
    });
    toast.info(t("Cópia preparada na ficha — revise e clique em Cadastrar Registro."));
  };

  const handleDeleteMachine = async () => {
    if (!draftMachine || draftMachine.isNew) return;
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/cadastros", {
        action: "delete_maquina",
        id: draftMachine.id,
      });
      toast.success(t("Máquina inativada com segurança."));
      await loadAll(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao inativar máquina.")));
    } finally {
      setSaving(false);
    }
  };

  /* ─── SUBSTRATOS ─── */
  const handleNewSubstrate = () => {
    const base = createSubstrateDefaultsForFamily("chapas_rigidas");
    setDraftSubstrate({ ...base, id: `new-sub-${Date.now()}`, isNew: true });
    setFichaOpen(true);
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
      setSubstrates((prev) =>
        draftSubstrate.isNew ? [saved, ...prev] : prev.map((s) => (s.id === saved.id ? saved : s))
      );
      setDraftSubstrate(saved);
      toast.success(draftSubstrate.isNew ? t("Substrato cadastrado.") : t("Substrato atualizado."));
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
      await loadAll(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao inativar substrato.")));
    } finally {
      setSaving(false);
    }
  };

  /* ─── ACABAMENTOS ─── */
  const handleNewFinish = () => {
    const base = createFinishDefaults("corte_dobra_vinco");
    setDraftFinish({ ...base, id: `new-acab-${Date.now()}`, isNew: true });
    setFichaOpen(true);
  };

  const handleSaveFinish = async () => {
    if (!draftFinish) return;
    const parsed = FinishSchema.safeParse(draftFinish);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos do acabamento."));
      return;
    }

    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: FinishRecord }>("/api/v1/mg/cadastros", {
        action: "save_acabamento",
        id: draftFinish.isNew ? undefined : draftFinish.id,
        payload: parsed.data,
      });
      setFinishes((prev) =>
        draftFinish.isNew ? [saved, ...prev] : prev.map((a) => (a.id === saved.id ? saved : a))
      );
      setDraftFinish(saved);
      toast.success(draftFinish.isNew ? t("Acabamento cadastrado.") : t("Acabamento atualizado."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar acabamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateFinish = () => {
    if (!draftFinish) return;
    setDraftFinish({
      ...draftFinish,
      id: `new-acab-${Date.now()}`,
      nome: `${draftFinish.nome} (${t("Cópia")})`,
      preset_origem_codigo: null,
      isNew: true,
    });
    toast.info(t("Cópia preparada na ficha — revise e clique em Cadastrar Registro."));
  };

  const handleDeleteFinish = async () => {
    if (!draftFinish || draftFinish.isNew) return;
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/cadastros", {
        action: "delete_acabamento",
        id: draftFinish.id,
      });
      toast.success(t("Acabamento inativado com segurança."));
      await loadAll(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao inativar acabamento.")));
    } finally {
      setSaving(false);
    }
  };

  /* ─── FÓRMULAS ─── */
  const currentFormula = formulas.find((f) => f.id === selectedFormulaId) ?? formulas[0] ?? null;

  const handleNewFormula = () => {
    const id = `new-frm-${Date.now()}`;
    const novo: FormulaRecord = {
      ...createBlankFormula(),
      id,
      codigo: `FRM-CUSTOM-${formulas.length + 1}`,
      isNew: true,
    };
    setFormulas((prev) => [novo, ...prev]);
    setSelectedFormulaId(id);
  };

  const handleChangeFormula = (next: FormulaRecord) => {
    setFormulas((prev) => prev.map((f) => (f.id === next.id ? next : f)));
  };

  const handleSaveFormula = async () => {
    if (!currentFormula) return;
    const parsed = FormulaSchema.safeParse(currentFormula);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Fórmula inválida pela verificação AST."));
      return;
    }

    const isLocalSeed = !currentFormula.isNew && currentFormula.id.startsWith("local-");
    setSaving(true);
    try {
      const { data: saved } = await apiClient.post<{ data: FormulaRecord }>("/api/v1/mg/cadastros", {
        action: "save_formula",
        id: currentFormula.isNew || isLocalSeed ? undefined : currentFormula.id,
        payload: parsed.data,
      });
      setFormulas((prev) => prev.map((f) => (f.id === currentFormula.id ? saved : f)));
      setSelectedFormulaId(saved.id);
      toast.success(`${t("Fórmula salva:")} ${saved.codigo} (v${saved.versao}).`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar fórmula.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateFormula = () => {
    if (!currentFormula) return;
    const id = `new-frm-${Date.now()}`;
    const copy: FormulaRecord = {
      ...currentFormula,
      id,
      codigo: `${currentFormula.codigo}_COPIA`,
      nome: `${currentFormula.nome} (${t("Cópia")})`,
      versao: 1,
      isNew: true,
    };
    setFormulas((prev) => [copy, ...prev]);
    setSelectedFormulaId(id);
    toast.info(t("Cópia da fórmula criada para edição."));
  };

  const handleDeleteFormula = async () => {
    if (!currentFormula) return;
    if (currentFormula.isNew || currentFormula.id.startsWith("local-")) {
      const next = formulas.filter((f) => f.id !== currentFormula.id);
      setFormulas(next);
      setSelectedFormulaId(next[0]?.id ?? null);
      return;
    }
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/cadastros", {
        action: "delete_formula",
        id: currentFormula.id,
      });
      toast.success(t("Fórmula inativada com segurança."));
      await loadAll(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao inativar fórmula.")));
    } finally {
      setSaving(false);
    }
  };

  /* ─── PRESETS ─── */
  const handleImportSinglePreset = (item: PresetCatalogItem) => {
    if (item.entidade === "maquina") {
      const p = item.payload as Omit<MachineRecord, "id">;
      setDraftMachine((prev) => ({
        ...p,
        id: prev?.id ?? `new-maq-${Date.now()}`,
        isNew: prev ? prev.isNew : true,
      }));
    } else if (item.entidade === "substrato") {
      const p = item.payload as Omit<SubstrateRecord, "id">;
      setDraftSubstrate((prev) => ({
        ...p,
        id: prev?.id ?? `new-sub-${Date.now()}`,
        isNew: prev ? prev.isNew : true,
      }));
    } else {
      const p = item.payload as Omit<FinishRecord, "id">;
      setDraftFinish((prev) => ({
        ...p,
        id: prev?.id ?? `new-acab-${Date.now()}`,
        isNew: prev ? prev.isNew : true,
      }));
    }
    toast.success(`${t("Preset carregado na ficha:")} ${item.nome}`);
  };

  const handleBatchImportToDb = async (entidade: "maquina" | "substrato" | "acabamento") => {
    setImportingBatch(true);
    try {
      const { data } = await apiClient.post<{ data: { insertedCount: number } }>(
        "/api/v1/mg/cadastros",
        { action: "importar_presets", entidade },
      );
      toast.success(`${data.insertedCount ?? 0} ${t("registros importados do Catálogo Mestre!")}`);
      await loadAll(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao importar presets para o banco.")));
    } finally {
      setImportingBatch(false);
    }
  };

  const q = searchQ.trim().toLowerCase();
  const filteredMachines = useMemo(() => {
    return machines.filter((m) => {
      if (!showInactive && !m.ativo) return false;
      if (filterFamily !== "all" && resolveMachineFamily(m.categoria) !== filterFamily) return false;
      if (filterExtra === "colorida" && resolveMachineColorCapability(m) === "somente_pb") return false;
      if (filterExtra === "pb" && resolveMachineColorCapability(m) !== "somente_pb") return false;
      if (!q) return true;
      return (
        m.nome.toLowerCase().includes(q) ||
        m.categoria.toLowerCase().includes(q) ||
        (m.fabricante ?? "").toLowerCase().includes(q)
      );
    });
  }, [machines, q, showInactive, filterFamily, filterExtra]);

  const filteredSubstrates = useMemo(() => {
    return substrates.filter((s) => {
      if (!showInactive && !s.ativo) return false;
      if (filterFamily !== "all" && resolveSubstrateFamily(s.categoria, s.nome, s.formato_tipo) !== filterFamily) {
        return false;
      }
      if (filterExtra !== "all" && s.formato_tipo !== filterExtra) return false;
      if (!q) return true;
      return s.nome.toLowerCase().includes(q) || s.categoria.toLowerCase().includes(q);
    });
  }, [substrates, q, showInactive, filterFamily, filterExtra]);

  const filteredFinishes = useMemo(() => {
    return finishes.filter((f) => {
      if (!showInactive && !f.ativo) return false;
      if (filterFamily !== "all" && f.categoria !== filterFamily) return false;
      if (!q) return true;
      return (
        f.nome.toLowerCase().includes(q) ||
        getFinishCategoryLabel(f.categoria).toLowerCase().includes(q)
      );
    });
  }, [finishes, q, showInactive, filterFamily]);

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5">
      <div className="flex flex-col gap-4">
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3.5 text-sm"
          style={{
            backgroundColor: loadError ? "var(--crm-coral-soft)" : "var(--crm-surface)",
            borderColor: loadError ? "var(--crm-coral)" : "var(--crm-border)",
            color: loadError ? "var(--crm-coral-fg)" : "var(--crm-text-muted)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <Database
              className="h-4 w-4 shrink-0"
              style={{ color: loadError ? "var(--crm-coral)" : "var(--crm-accent)" }}
            />
            {loading ? (
              <span>{t("Carregando Cadastros Técnicos...")}</span>
            ) : loadError ? (
              <span>{loadError}</span>
            ) : (
              <span>
                <strong style={{ color: "var(--crm-text)" }}>{t("Cadastros Técnicos")}</strong>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadAll(showInactive)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[13px] font-semibold transition hover:opacity-85"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>
        </div>

        <PillNav<WorkspaceTabId>
          variant="underline"
          ariaLabel={t("Abas de cadastros técnicos")}
          value={activeTab}
          onChange={setTab}
          items={[
            {
              id: "tipos_orcamento",
              label: t("Tipos de Orçamento"),
              shortLabel: t("Tipos de Orçamento"),
              icon: <Package className="h-4 w-4 shrink-0" />,
              badge: (
                <span
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTab === "tipos_orcamento" ? "var(--crm-surface)" : "rgba(0,0,0,0.05)",
                    color: activeTab === "tipos_orcamento" ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                  }}
                >
                  ({tiposOrcamento.length})
                </span>
              ),
            },
            {
              id: "maquinas",
              label: t("Máquinas"),
              shortLabel: t("Máquinas"),
              icon: <Activity className="h-4 w-4 shrink-0" />,
              badge: (
                <span
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTab === "maquinas" ? "var(--crm-surface)" : "rgba(0,0,0,0.05)",
                    color: activeTab === "maquinas" ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                  }}
                >
                  ({machines.length})
                </span>
              ),
            },
            {
              id: "substratos",
              label: t("Substratos & Chapas"),
              shortLabel: t("Substratos"),
              icon: <Layers className="h-4 w-4 shrink-0" />,
              badge: (
                <span
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTab === "substratos" ? "var(--crm-surface)" : "rgba(0,0,0,0.05)",
                    color: activeTab === "substratos" ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                  }}
                >
                  ({substrates.length})
                </span>
              ),
            },
            {
              id: "acabamentos",
              label: t("Acabamentos & Processos"),
              shortLabel: t("Acabamentos"),
              icon: <Scissors className="h-4 w-4 shrink-0" />,
              badge: (
                <span
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTab === "acabamentos" ? "var(--crm-surface)" : "rgba(0,0,0,0.05)",
                    color: activeTab === "acabamentos" ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                  }}
                >
                  ({finishes.length})
                </span>
              ),
            },
            {
              id: "funcionarios",
              label: t("Funcionários & Patrimônio"),
              shortLabel: t("Funcionários"),
              icon: <Users className="h-4 w-4 shrink-0" />,
            },
            {
              id: "formulas",
              label: t("Fórmulas Técnicas"),
              shortLabel: t("Fórmulas"),
              icon: <FunctionSquare className="h-4 w-4 shrink-0" />,
              badge: (
                <span
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTab === "formulas" ? "var(--crm-surface)" : "rgba(0,0,0,0.05)",
                    color: activeTab === "formulas" ? "var(--crm-accent)" : "var(--crm-text-subtle)",
                  }}
                >
                  ({formulas.length})
                </span>
              ),
            },
            {
              id: "calculadora_custo",
              label: t("Calculadora de Máquinas"),
              shortLabel: t("Calc. Custo Real"),
              icon: <Calculator className="h-4 w-4 shrink-0" />,
            },
            {
              id: "config_geral",
              label: t("Configurações Gerais"),
              shortLabel: t("Config. Gerais"),
              icon: <Settings2 className="h-4 w-4 shrink-0" />,
            },
          ]}
        />
      </div>

      {activeTab === "config_geral" ? (
        <TabConfiguracoesGerais />
      ) : activeTab === "funcionarios" ? (
        <RkwFuncionariosImobilizadoPanel
          centros={centrosRkw}
          maquinas={machines}
        />
      ) : activeTab === "tipos_orcamento" ? (
        <TabTiposOrcamento
          items={tiposOrcamento}
          machines={machines}
          substrates={substrates}
          finishes={finishes}
          onRefresh={() => {
            void loadAll(showInactive);
          }}
        />
      ) : activeTab === "calculadora_custo" ? (
        <CalculadoraCustoMaquina
          machines={machines}
          saving={saving}
          onApplyToMachine={async (updated) => {
            const parsed = MachineSchema.safeParse(updated);
            if (!parsed.success) {
              toast.error(parsed.error.issues[0]?.message ?? t("Erro ao validar dados da máquina."));
              return;
            }
            setSaving(true);
            try {
              const { data: saved } = await apiClient.post<{ data: MachineRecord }>(
                "/api/v1/mg/cadastros",
                {
                  action: "save_maquina",
                  id: updated.id,
                  payload: parsed.data,
                },
              );
              setMachines((prev) => prev.map((m) => (m.id === saved.id ? saved : m)));
              if (draftMachine?.id === saved.id) setDraftMachine(saved);
              toast.success(t("Custos reais aplicados e salvos na máquina!"));
            } catch (err) {
              toast.error(extractMgApiError(err, t("Erro ao salvar custos na máquina.")));
            } finally {
              setSaving(false);
            }
          }}
        />
      ) : activeTab === "formulas" ? (
        <TabFormulas
          formulas={formulas}
          selectedId={currentFormula?.id ?? null}
          saving={saving}
          onSelect={setSelectedFormulaId}
          onNew={handleNewFormula}
          onChange={handleChangeFormula}
          onSave={() => void handleSaveFormula()}
          onDuplicate={handleDuplicateFormula}
          onDelete={() => void handleDeleteFormula()}
        />
      ) : !fichaOpen ? (
        <div
          className="flex flex-col rounded-xl border p-5 shadow-xs sm:p-6"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold" style={{ color: "var(--crm-text)" }}>
                {activeTab === "maquinas"
                  ? t("Parque de Máquinas")
                  : activeTab === "substratos"
                    ? t("Substratos, Chapas & Materiais")
                    : t("Acabamentos & Processos")}
              </h3>
              <p className="mt-0.5 text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
                {t("Clique em qualquer item ou no botão Editar para abrir todas as configurações.")}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={
                  activeTab === "maquinas"
                    ? handleNewMachine
                    : activeTab === "substratos"
                      ? handleNewSubstrate
                      : handleNewFinish
                }
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-bold shadow-xs transition hover:opacity-90"
                style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
              >
                <Plus className="h-4 w-4" />
                {activeTab === "maquinas"
                  ? t("Nova Máquina")
                  : activeTab === "substratos"
                    ? t("Novo Substrato")
                    : t("Novo Processo")}
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <div
              className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-xl border px-3.5"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
              }}
            >
              <Search className="h-4 w-4 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={t("Filtrar por nome ou categoria...")}
                className="w-full bg-transparent text-sm outline-hidden"
                style={{ color: "var(--crm-text)" }}
              />
            </div>

            {/* Filtro rápido por Família / Categoria */}
            {activeTab === "maquinas" && (
              <>
                <select
                  value={filterFamily}
                  onChange={(e) => setFilterFamily(e.target.value)}
                  className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="all">{t("Todas as famílias")}</option>
                  {MACHINE_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {t(f.shortLabel)}
                    </option>
                  ))}
                </select>
                <select
                  value={filterExtra}
                  onChange={(e) => setFilterExtra(e.target.value)}
                  className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="all">{t("Todas as cores")}</option>
                  <option value="colorida">{t("Colorida (4×0 / 4×4)")}</option>
                  <option value="pb">{t("Somente P&B (1×0 / 1×1)")}</option>
                </select>
              </>
            )}

            {activeTab === "substratos" && (
              <>
                <select
                  value={filterFamily}
                  onChange={(e) => setFilterFamily(e.target.value)}
                  className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="all">{t("Todas as famílias")}</option>
                  {SUBSTRATE_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {t(f.shortLabel)}
                    </option>
                  ))}
                </select>
                <select
                  value={filterExtra}
                  onChange={(e) => setFilterExtra(e.target.value)}
                  className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="all">{t("Todos os formatos")}</option>
                  {SUBSTRATE_FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            {activeTab === "acabamentos" && (
              <select
                value={filterFamily}
                onChange={(e) => setFilterFamily(e.target.value)}
                className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
                style={{
                  borderColor: "var(--crm-border-strong)",
                  backgroundColor: "var(--crm-surface)",
                  color: "var(--crm-text)",
                }}
              >
                <option value="all">{t("Todas as categorias")}</option>
                {Object.entries(FINISH_CATEGORY_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {t(label)}
                  </option>
                ))}
              </select>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => {
                  const next = e.target.checked;
                  setShowInactive(next);
                  void loadAll(next);
                }}
                className="h-4 w-4 accent-[var(--crm-accent)]"
              />
              {t("Exibir inativos")}
            </label>
          </div>

          <div className="mt-5">
            {activeTab === "maquinas" && (
              <GroupedListTable
                items={filteredMachines}
                groups={MACHINE_FAMILIES.map((f) => ({ id: f.id, shortLabel: f.shortLabel }))}
                getGroupId={(m) => resolveMachineFamily(m.categoria)}
                selectedId={draftMachine?.id ?? null}
                onSelect={(m) => setDraftMachine({ ...m, isNew: false })}
                onOpen={(m) => {
                  setDraftMachine({ ...m, isNew: false });
                  setFichaOpen(true);
                }}
                  emptyTitle={t("Nenhuma máquina encontrada com este filtro (ou catálogo ainda vazio).")}
                  emptyAction={
                    machines.length === 0 ? (
                      <button
                        type="button"
                        disabled={importingBatch}
                        onClick={() => void handleBatchImportToDb("maquina")}
                        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold"
                        style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                      >
                        <Download className="h-4 w-4" />
                        {t("Importar 58 Máquinas do Catálogo Mestre")}
                      </button>
                    ) : undefined
                  }
                  columns={[
                    {
                      key: "nome",
                      label: t("EQUIPAMENTO"),
                      render: (m) => {
                        const isPb = resolveMachineColorCapability(m) === "somente_pb";
                        return (
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                                {m.nome}
                              </span>
                              <span
                                className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: isPb ? "var(--crm-surface-muted)" : "var(--crm-accent-soft)",
                                  color: isPb ? "var(--crm-text-muted)" : "var(--crm-accent)",
                                }}
                              >
                                {isPb ? "P&B" : "Color"}
                              </span>
                              {!m.ativo && (
                                <span
                                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                                  style={{ backgroundColor: "var(--crm-coral-soft)", color: "var(--crm-coral-fg)" }}
                                >
                                  {t("Inativa")}
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
                              {m.tipo_alimentacao.replace(/_/g, " ")} • {m.velocidade_nominal} {m.unidade_velocidade}
                            </div>
                          </div>
                        );
                      },
                    },
                    {
                      key: "formato",
                      label: t("FORMATO"),
                      render: (m) => (
                        <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                          {m.formato_max_w_mm}×{m.formato_max_h_mm}
                        </span>
                      ),
                    },
                    {
                      key: "pinca",
                      label: t("PINÇA"),
                      render: (m) => (
                        <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                          {m.pinca_mm}mm
                        </span>
                      ),
                    },
                    {
                      key: "rkw",
                      label: "RKW/H",
                      align: "right",
                      render: (m) => (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="whitespace-nowrap font-mono text-[13px] font-bold tabular-nums">
                            {formatBRL(m.custo_hora_rkw_efetivo)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraftMachine({ ...m, isNew: false });
                              setFichaOpen(true);
                            }}
                            className="rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition hover:opacity-85"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-accent)",
                            }}
                          >
                            {t("Editar")}
                          </button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}

              {activeTab === "substratos" && (
                <GroupedListTable
                  items={filteredSubstrates}
                  groups={SUBSTRATE_FAMILIES.map((f) => ({ id: f.id, shortLabel: f.shortLabel }))}
                  getGroupId={(s) => resolveSubstrateFamily(s.categoria, s.nome, s.formato_tipo)}
                  selectedId={draftSubstrate?.id ?? null}
                  onSelect={(s) => setDraftSubstrate({ ...s, isNew: false })}
                  onOpen={(s) => {
                    setDraftSubstrate({ ...s, isNew: false });
                    setFichaOpen(true);
                  }}
                  emptyTitle={t("Nenhum substrato encontrado.")}
                  emptyAction={
                    substrates.length === 0 ? (
                      <button
                        type="button"
                        disabled={importingBatch}
                        onClick={() => void handleBatchImportToDb("substrato")}
                        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold"
                        style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                      >
                        <Download className="h-4 w-4" />
                        {t("Importar Substratos do Catálogo Mestre")} ({presets.substrato.length})
                      </button>
                    ) : undefined
                  }
                  columns={[
                    {
                      key: "nome",
                      label: t("SUBSTRATO"),
                      render: (s) => {
                        const extras = Array.isArray((s.regras_calculo_json as Record<string, unknown> | undefined)?.variacoes_extras)
                          ? ((s.regras_calculo_json as Record<string, unknown>).variacoes_extras as unknown[]).length
                          : 0;
                        return (
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                                {s.nome}
                              </span>
                              {extras > 0 && (
                                <span
                                  className="shrink-0 rounded-md px-2 py-0.5 text-xs font-bold"
                                  style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                                >
                                  {extras + 1} {t("variações")}
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
                              {s.formato_tipo} • {s.unidade_compra} → {s.unidade_consumo}
                            </div>
                          </div>
                        );
                      },
                    },
                    {
                      key: "dim",
                      label: t("MEDIDA"),
                      render: (s) => {
                        const reg = (s.regras_calculo_json ?? {}) as Record<string, unknown>;
                        if (s.formato_tipo === "barra") {
                          const sw = Number(reg.secao_largura_mm ?? s.largura_mm) || 20;
                          const sh = Number(reg.secao_altura_mm ?? sw) || sw;
                          const compM = Math.round(Math.max(s.largura_mm, s.altura_mm, 6000) / 100) / 10;
                          return (
                            <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                              {Math.round(sw)}×{Math.round(sh)}mm • {compM}m
                            </span>
                          );
                        }
                        if (s.formato_tipo === "liquido") {
                          const vol = Number(reg.volume_embalagem ?? 0);
                          const un = typeof reg.unidade_embalagem === "string" ? reg.unidade_embalagem : s.unidade_compra;
                          return (
                            <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                              {vol > 0 ? `${vol} ${un}` : s.unidade_compra}
                            </span>
                          );
                        }
                        if (s.formato_tipo === "unidade") {
                          return (
                            <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                              {s.unidade_compra}
                            </span>
                          );
                        }
                        return (
                          <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                            {s.formato_tipo === "bobina"
                              ? `${s.largura_mm}×${Math.round(s.altura_mm / 1000)}m`
                              : `${s.largura_mm}×${s.altura_mm}`}
                          </span>
                        );
                      },
                    },
                    {
                      key: "gram",
                      label: "ESP/GR",
                      render: (s) => {
                        const reg = (s.regras_calculo_json ?? {}) as Record<string, unknown>;
                        if (s.formato_tipo === "liquido") {
                          const cor = typeof reg.cor_tinta === "string" ? reg.cor_tinta : "";
                          return (
                            <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                              {cor || "—"}
                            </span>
                          );
                        }
                        if (s.formato_tipo === "unidade") {
                          const spec = typeof reg.especificacao_tecnica === "string" ? reg.especificacao_tecnica : "";
                          return (
                            <span className="max-w-[140px] truncate font-mono text-[12px] tabular-nums block">
                              {spec || "—"}
                            </span>
                          );
                        }
                        return (
                          <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                            {s.gramatura_g ? `${s.gramatura_g}g` : s.espessura_mm ? `${s.espessura_mm}mm` : "—"}
                          </span>
                        );
                      },
                    },
                    {
                      key: "estoque",
                      label: t("ESTOQUE"),
                      align: "right",
                      render: (s) => {
                        const isNeg = s.estoque_atual < 0;
                        const isLow = s.estoque_minimo > 0 && s.estoque_atual <= s.estoque_minimo;
                        return (
                          <span
                            className="whitespace-nowrap font-mono text-[13px] font-bold tabular-nums"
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
                        );
                      },
                    },
                    {
                      key: "custo",
                      label: t("CUSTO"),
                      align: "right",
                      render: (s) => (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="whitespace-nowrap font-mono text-[13px] font-bold tabular-nums">
                            {formatBRL(s.custo_unitario)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraftSubstrate({ ...s, isNew: false });
                              setFichaOpen(true);
                            }}
                            className="rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition hover:opacity-85"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-accent)",
                            }}
                          >
                            {t("Editar")}
                          </button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}

              {activeTab === "acabamentos" && (
                <GroupedListTable
                  items={filteredFinishes}
                  groups={Object.entries(FINISH_CATEGORY_LABELS).map(([id, label]) => ({
                    id,
                    shortLabel: label,
                  }))}
                  getGroupId={(f) => f.categoria}
                  selectedId={draftFinish?.id ?? null}
                  onSelect={(f) => setDraftFinish({ ...f, isNew: false })}
                  onOpen={(f) => {
                    setDraftFinish({ ...f, isNew: false });
                    setFichaOpen(true);
                  }}
                  emptyTitle={t("Nenhum acabamento encontrado.")}
                  emptyAction={
                    finishes.length === 0 ? (
                      <button
                        type="button"
                        disabled={importingBatch}
                        onClick={() => void handleBatchImportToDb("acabamento")}
                        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold"
                        style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                      >
                        <Download className="h-4 w-4" />
                        {t("Importar 72 Acabamentos do Catálogo Mestre")}
                      </button>
                    ) : undefined
                  }
                  columns={[
                    {
                      key: "nome",
                      label: t("PROCESSO"),
                      render: (f) => (
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                            {f.nome}
                          </div>
                          <div className="truncate text-[13px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {f.tipo_aplicacao.replace(/_/g, " ")} • {formatBRL(f.custo_insumo_unitario)}
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: "unidade",
                      label: t("UNID."),
                      render: (f) => (
                        <span className="whitespace-nowrap font-mono text-[13px]">
                          {f.unidade_calculo}
                        </span>
                      ),
                    },
                    {
                      key: "velocidade",
                      label: "VEL./H",
                      render: (f) => (
                        <span className="whitespace-nowrap font-mono text-[13px] tabular-nums">
                          {f.velocidade_hora.toLocaleString("pt-BR")}
                        </span>
                      ),
                    },
                    {
                      key: "custo",
                      label: "RKW/H",
                      align: "right",
                      render: (f) => (
                        <div className="inline-flex items-center gap-2.5">
                          <span className="whitespace-nowrap font-mono text-[13px] font-bold tabular-nums">
                            {formatBRL(f.custo_hora_rkw)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraftFinish({ ...f, isNew: false });
                              setFichaOpen(true);
                            }}
                            className="rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition hover:opacity-85"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-accent)",
                            }}
                          >
                            {t("Editar")}
                          </button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </div>
          </div>
      ) : (
        <div
          className="space-y-5 rounded-xl border p-5 shadow-xs sm:p-6"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--crm-border)" }}>
            <button
              type="button"
              onClick={() => setFichaOpen(false)}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition hover:opacity-85"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text)",
              }}
            >
              ← {t("Voltar para a Lista")}
            </button>
            <span className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
              {t("Edição completa em tela ampla")}
            </span>
          </div>
            {activeTab === "maquinas" &&
              (draftMachine ? (
                <FichaMaquina
                  machine={draftMachine}
                  presets={presets.maquina}
                  centrosRkw={centrosRkw}
                  saving={saving}
                  onChange={setDraftMachine}
                  onSave={() => void handleSaveMachine()}
                  onDuplicate={handleDuplicateMachine}
                  onDelete={() => void handleDeleteMachine()}
                  onImportPreset={handleImportSinglePreset}
                  onOpenPresetModal={() => setPresetModalOpen(true)}
                />
              ) : (
                <EmptyState
                  label={t("Selecione uma máquina na lista ou clique em + Nova Máquina.")}
                  onNew={handleNewMachine}
                  newLabel={t("Nova Máquina")}
                />
              ))}

            {activeTab === "substratos" &&
              (draftSubstrate ? (
                <FichaSubstrato
                  substrate={draftSubstrate}
                  presets={presets.substrato}
                  fornecedores={fornecedores}
                  machines={machines}
                  saving={saving}
                  onChange={setDraftSubstrate}
                  onSave={() => void handleSaveSubstrate()}
                  onDuplicate={handleDuplicateSubstrate}
                  onDelete={() => void handleDeleteSubstrate()}
                  onImportPreset={handleImportSinglePreset}
                  onOpenPresetModal={() => setPresetModalOpen(true)}
                />
              ) : (
                <EmptyState
                  label={t("Selecione um substrato na lista ou clique em + Novo Substrato.")}
                  onNew={handleNewSubstrate}
                  newLabel={t("Novo Substrato")}
                />
              ))}

            {activeTab === "acabamentos" &&
              (draftFinish ? (
                <FichaAcabamento
                  finish={draftFinish}
                  presets={presets.acabamento}
                  machines={machines}
                  formulas={formulas}
                  saving={saving}
                  onChange={setDraftFinish}
                  onSave={() => void handleSaveFinish()}
                  onDuplicate={handleDuplicateFinish}
                  onDelete={() => void handleDeleteFinish()}
                  onImportPreset={handleImportSinglePreset}
                  onOpenPresetModal={() => setPresetModalOpen(true)}
                />
              ) : (
                <EmptyState
                  label={t("Selecione um acabamento na lista ou clique em + Novo Processo.")}
                  onNew={handleNewFinish}
                  newLabel={t("Novo Processo")}
                />
              ))}
        </div>
      )}

      {presetModalOpen && (
        <PresetPickerModal
          title={
            activeTab === "maquinas"
              ? `${t("Catálogo Mestre")} — ${presets.maquina.length} ${t("Máquinas")}`
              : activeTab === "substratos"
                ? `${t("Catálogo Mestre")} — ${presets.substrato.length} ${t("Substratos & Insumos")}`
                : `${t("Catálogo Mestre")} — ${presets.acabamento.length} ${t("Acabamentos")}`
          }
          presets={
            activeTab === "maquinas"
              ? presets.maquina
              : activeTab === "substratos"
                ? presets.substrato
                : presets.acabamento
          }
          families={
            activeTab === "maquinas"
              ? MACHINE_FAMILIES.map((f) => ({ id: f.id, label: f.shortLabel }))
              : activeTab === "substratos"
                ? SUBSTRATE_FAMILIES.map((f) => ({ id: f.id, label: f.shortLabel }))
                : Object.entries(FINISH_CATEGORY_LABELS).map(([id, label]) => ({ id, label }))
          }
          initialFamily={
            activeTab === "maquinas" && draftMachine
              ? resolveMachineFamily(draftMachine.categoria)
              : activeTab === "substratos" && draftSubstrate
                ? resolveSubstrateFamily(
                    draftSubstrate.categoria,
                    draftSubstrate.nome,
                    draftSubstrate.formato_tipo,
                  )
                : activeTab === "acabamentos" && draftFinish
                  ? draftFinish.categoria
                  : undefined
          }
          currentCodigo={
            activeTab === "maquinas"
              ? draftMachine?.preset_origem_codigo
              : activeTab === "substratos"
                ? draftSubstrate?.preset_origem_codigo
                : draftFinish?.preset_origem_codigo
          }
          onClose={() => setPresetModalOpen(false)}
          onSelect={handleImportSinglePreset}
        />
      )}

      {machineTypePickerOpen && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setMachineTypePickerOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMachineTypePickerOpen(false);
          }}
        >
          <div
            className="crm-modal-panel max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--crm-border)" }}>
              <div>
                <h3 className="text-lg font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
                  {t("Escolha o Tipo de Máquina")}
                </h3>
                <p className="text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Cada tipo carrega os campos técnicos e regras de cálculo específicos daquela categoria.")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMachineTypePickerOpen(false)}
                className="rounded-lg px-2 py-1 text-sm font-bold transition-opacity duration-[140ms] hover:opacity-75"
                style={{ color: "var(--crm-text-subtle)" }}
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MACHINE_FAMILIES.map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => handleCreateMachineOfFamily(fam.id)}
                  className="crm-pressable flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left hover:border-[var(--crm-accent)] hover:bg-[var(--crm-accent-soft)]/50"
                  style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                >
                  <span className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                    {fam.label}
                  </span>
                  <span className="text-[13px]" style={{ color: "var(--crm-text-muted)" }}>
                    {fam.shortLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({
  label,
  onNew,
  newLabel,
}: {
  label: string;
  onNew: () => void;
  newLabel: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <Activity className="h-8 w-8" style={{ color: "var(--crm-text-subtle)" }} />
      <p className="text-sm" style={{ color: "var(--crm-text-muted)" }}>
        {label}
      </p>
      <button
        type="button"
        onClick={onNew}
        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
        style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
      >
        <Plus className="h-4 w-4" />
        {newLabel}
      </button>
    </div>
  );
}

export function CadastrosWorkspaceView() {
  const t = useT();
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1520px] space-y-4 py-6">
          <div className="ds-esqueleto h-12 w-full rounded-2xl" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="ds-esqueleto h-36 rounded-2xl" />
            <div className="ds-esqueleto h-36 rounded-2xl" />
            <div className="ds-esqueleto h-36 rounded-2xl" />
          </div>
          <span className="sr-only">{t("Carregando Cadastros Técnicos...")}</span>
        </div>
      }
    >
      <CadastrosWorkspaceInner />
    </Suspense>
  );
}
