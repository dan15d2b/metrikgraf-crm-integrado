"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularCustoMensalFuncionario,
  calcularDepreciacaoMensalBem,
  type RkwFuncionarioRecord,
  type RkwImobilizadoRecord,
} from "@/lib/metrikgraf/rkw/defaults";

export type { RkwFuncionarioRecord, RkwImobilizadoRecord };

export interface RkwCentroOption {
  id: string;
  codigo: string;
  nome: string;
  tipo_centro?: "produtivo" | "auxiliar_rateio";
}

export interface RkwMaquinaOption {
  id: string;
  nome: string;
  depreciacao_hora?: number;
  valor_equipamento?: number;
  valor_residual?: number;
  depreciacao_embutida_no_insumo?: boolean;
}

const IMOB_CATEGORIAS = [
  { value: "equipamento", label: "Equipamento / Ferramenta" },
  { value: "informatica", label: "Informática / Computadores / RIP" },
  { value: "moveis", label: "Móveis / Bancadas / Prateleiras" },
  { value: "infraestrutura", label: "Climatização / Compressor / Elétrica" },
  { value: "veiculo", label: "Veículo / Entrega" },
  { value: "outro", label: "Outro Bem Patrimonial" },
] as const;

interface FuncFormState {
  id?: string;
  codigo: string;
  nome: string;
  cargo: string;
  salario_bruto: number;
  encargos_clt_pct: number;
  vt_dia: number;
  vr_dia: number;
  dias_uteis_mes: number;
  beneficios_extras_mensal: number;
  cc1_id: string;
  cc1_pct: number;
  cc2_id: string;
  cc2_pct: number;
  cc3_id: string;
  cc3_pct: number;
  observacoes: string;
}

interface BemFormState {
  id?: string;
  codigo: string;
  nome: string;
  categoria: string;
  centro_custo_id: string;
  maquina_id: string;
  valor_reposicao: number;
  valor_residual: number;
  vida_util_meses: number;
  observacoes: string;
}

const EMPTY_FUNC_FORM: FuncFormState = {
  codigo: "",
  nome: "",
  cargo: "",
  salario_bruto: 2200,
  encargos_clt_pct: 32.2,
  vt_dia: 11,
  vr_dia: 26,
  dias_uteis_mes: 22,
  beneficios_extras_mensal: 0,
  cc1_id: "",
  cc1_pct: 100,
  cc2_id: "",
  cc2_pct: 0,
  cc3_id: "",
  cc3_pct: 0,
  observacoes: "",
};

const EMPTY_BEM_FORM: BemFormState = {
  codigo: "",
  nome: "",
  categoria: "equipamento",
  centro_custo_id: "",
  maquina_id: "",
  valor_reposicao: 10000,
  valor_residual: 0,
  vida_util_meses: 60,
  observacoes: "",
};

const inputCls =
  "h-9 w-full rounded-lg border border-[var(--crm-border-strong)] bg-[var(--crm-surface)] px-2.5 text-xs text-[var(--crm-text)] outline-hidden transition-colors focus:border-[var(--crm-accent)] focus:ring-2 focus:ring-[var(--crm-accent)]/20";

export function RkwFuncionariosImobilizadoPanel({
  centros,
  maquinas = [],
  initialSubTab = "funcionarios",
  lockedTab,
  integracaoAtiva,
  onChanged,
}: {
  centros: RkwCentroOption[];
  maquinas?: RkwMaquinaOption[];
  initialSubTab?: "funcionarios" | "imobilizado";
  /** Quando definido, mostra apenas a aba travada (ex.: dentro das abas principais do RKW). */
  lockedTab?: "funcionarios" | "imobilizado";
  integracaoAtiva?: { folha: boolean; imobilizado: boolean };
  onChanged?: () => void;
}) {
  const [subTab, setSubTab] = useState<"funcionarios" | "imobilizado">(lockedTab ?? initialSubTab);
  const [funcionarios, setFuncionarios] = useState<RkwFuncionarioRecord[]>([]);
  const [bens, setBens] = useState<RkwImobilizadoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [funcFormOpen, setFuncFormOpen] = useState(false);
  const [funcForm, setFuncForm] = useState<FuncFormState>(EMPTY_FUNC_FORM);

  const [bemFormOpen, setBemFormOpen] = useState(false);
  const [bemForm, setBemForm] = useState<BemFormState>(EMPTY_BEM_FORM);

  const activeTab = lockedTab ?? subTab;

  const ccName = useCallback(
    (id: string | null) => {
      if (!id) return "Rateio Geral";
      const found = centros.find((c) => c.id === id);
      return found ? `${found.codigo} • ${found.nome}` : "Rateio Geral";
    },
    [centros],
  );

  const maqById = useMemo(() => new Map(maquinas.map((m) => [m.id, m])), [maquinas]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [fRes, iRes] = await Promise.all([
        apiClient.get<{ data: { funcionarios: RkwFuncionarioRecord[] } }>("/api/v1/mg/rkw/funcionarios"),
        apiClient.get<{ data: { bens: RkwImobilizadoRecord[] } }>("/api/v1/mg/rkw/imobilizado"),
      ]);
      setFuncionarios(fRes.data?.funcionarios ?? []);
      setBens(iRes.data?.bens ?? []);
    } catch (err) {
      setLoadError(
        extractMgApiError(
          err,
          "Não foi possível carregar funcionários e imobilizado. Verifique se o banco do servidor está atualizado.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get<{ data: { funcionarios: RkwFuncionarioRecord[] } }>("/api/v1/mg/rkw/funcionarios"),
      apiClient.get<{ data: { bens: RkwImobilizadoRecord[] } }>("/api/v1/mg/rkw/imobilizado"),
    ])
      .then(([fRes, iRes]) => {
        if (!active) return;
        setFuncionarios(fRes.data?.funcionarios ?? []);
        setBens(iRes.data?.bens ?? []);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          extractMgApiError(
            err,
            "Não foi possível carregar funcionários e imobilizado. Verifique se o banco do servidor está atualizado.",
          ),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openNewFunc = () => {
    setFuncForm({
      ...EMPTY_FUNC_FORM,
      cc1_id: centros[0]?.id ?? "",
      cc1_pct: centros.length > 0 ? 100 : 0,
    });
    setFuncFormOpen(true);
  };

  const openEditFunc = (f: RkwFuncionarioRecord) => {
    setFuncForm({
      id: f.id,
      codigo: f.codigo ?? "",
      nome: f.nome ?? "",
      cargo: f.cargo ?? "",
      salario_bruto: Number(f.salario_bruto) || 0,
      encargos_clt_pct: Number(f.encargos_clt_pct) || 0,
      vt_dia: Number(f.vt_dia) || 0,
      vr_dia: Number(f.vr_dia) || 0,
      dias_uteis_mes: Number(f.dias_uteis_mes) || 22,
      beneficios_extras_mensal: Number(f.beneficios_extras_mensal) || 0,
      cc1_id: f.cc1_id ?? "",
      cc1_pct: Number(f.cc1_pct) || 0,
      cc2_id: f.cc2_id ?? "",
      cc2_pct: Number(f.cc2_pct) || 0,
      cc3_id: f.cc3_id ?? "",
      cc3_pct: Number(f.cc3_pct) || 0,
      observacoes: f.observacoes ?? "",
    });
    setFuncFormOpen(true);
  };

  const handleSaveFunc = async () => {
    if (!funcForm.nome.trim() || funcForm.nome.trim().length < 2) {
      toast.error("Informe o nome do funcionário (mínimo 2 letras).");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/funcionarios", {
        action: "save",
        id: funcForm.id,
        payload: {
          codigo: funcForm.codigo.trim(),
          nome: funcForm.nome.trim(),
          cargo: funcForm.cargo.trim(),
          salario_bruto: Math.max(0, Number(funcForm.salario_bruto) || 0),
          encargos_clt_pct: Math.max(0, Number(funcForm.encargos_clt_pct) || 0),
          vt_dia: Math.max(0, Number(funcForm.vt_dia) || 0),
          vr_dia: Math.max(0, Number(funcForm.vr_dia) || 0),
          dias_uteis_mes: Math.max(1, Math.min(31, Math.round(Number(funcForm.dias_uteis_mes) || 22))),
          beneficios_extras_mensal: Math.max(0, Number(funcForm.beneficios_extras_mensal) || 0),
          cc1_id: funcForm.cc1_id || null,
          cc1_pct: funcForm.cc1_id ? Math.max(0, Math.min(100, Number(funcForm.cc1_pct) || 0)) : 0,
          cc2_id: funcForm.cc2_id || null,
          cc2_pct: funcForm.cc2_id ? Math.max(0, Math.min(100, Number(funcForm.cc2_pct) || 0)) : 0,
          cc3_id: funcForm.cc3_id || null,
          cc3_pct: funcForm.cc3_id ? Math.max(0, Math.min(100, Number(funcForm.cc3_pct) || 0)) : 0,
          observacoes: funcForm.observacoes.trim(),
        },
      });
      toast.success(funcForm.id ? "Funcionário atualizado no RKW!" : "Funcionário cadastrado no RKW!");
      setFuncFormOpen(false);
      setFuncForm(EMPTY_FUNC_FORM);
      await loadAll();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, "Não foi possível salvar o funcionário."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFunc = async (f: RkwFuncionarioRecord) => {
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/funcionarios", { action: "delete", id: f.id });
      toast.success(`Funcionário "${f.nome}" removido.`);
      await loadAll();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao remover funcionário."));
    } finally {
      setSaving(false);
    }
  };

  const openNewBem = () => {
    setBemForm({
      ...EMPTY_BEM_FORM,
      centro_custo_id: centros[0]?.id ?? "",
    });
    setBemFormOpen(true);
  };

  const openEditBem = (b: RkwImobilizadoRecord) => {
    setBemForm({
      id: b.id,
      codigo: b.codigo ?? "",
      nome: b.nome ?? "",
      categoria: b.categoria ?? "equipamento",
      centro_custo_id: b.centro_custo_id ?? "",
      maquina_id: b.maquina_id ?? "",
      valor_reposicao: Number(b.valor_reposicao) || 0,
      valor_residual: Number(b.valor_residual) || 0,
      vida_util_meses: Number(b.vida_util_meses) || 60,
      observacoes: b.observacoes ?? "",
    });
    setBemFormOpen(true);
  };

  const handleSaveBem = async () => {
    if (!bemForm.nome.trim() || bemForm.nome.trim().length < 2) {
      toast.error("Informe o nome do bem/equipamento.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/imobilizado", {
        action: "save",
        id: bemForm.id,
        payload: {
          codigo: bemForm.codigo.trim(),
          nome: bemForm.nome.trim(),
          categoria: bemForm.categoria || "equipamento",
          centro_custo_id: bemForm.centro_custo_id || null,
          maquina_id: bemForm.maquina_id || null,
          valor_reposicao: Math.max(0, Number(bemForm.valor_reposicao) || 0),
          valor_residual: Math.max(0, Number(bemForm.valor_residual) || 0),
          vida_util_meses: Math.max(1, Math.min(600, Math.round(Number(bemForm.vida_util_meses) || 60))),
          observacoes: bemForm.observacoes.trim(),
        },
      });
      toast.success(bemForm.id ? "Bem imobilizado atualizado!" : "Bem cadastrado no Imobilizado!");
      setBemFormOpen(false);
      setBemForm(EMPTY_BEM_FORM);
      await loadAll();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, "Não foi possível salvar o bem."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBem = async (b: RkwImobilizadoRecord) => {
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/imobilizado", { action: "delete", id: b.id });
      toast.success(`Bem "${b.nome}" removido do Imobilizado.`);
      await loadAll();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao remover bem."));
    } finally {
      setSaving(false);
    }
  };

  const previewFunc = useMemo(() => calcularCustoMensalFuncionario(funcForm), [funcForm]);
  const somaRateioFunc = useMemo(() => {
    const p1 = funcForm.cc1_id ? Number(funcForm.cc1_pct) || 0 : 0;
    const p2 = funcForm.cc2_id ? Number(funcForm.cc2_pct) || 0 : 0;
    const p3 = funcForm.cc3_id ? Number(funcForm.cc3_pct) || 0 : 0;
    return Math.round((p1 + p2 + p3) * 10) / 10;
  }, [funcForm]);

  const previewDepBem = useMemo(
    () =>
      calcularDepreciacaoMensalBem({
        valor_reposicao: bemForm.valor_reposicao,
        valor_residual: bemForm.valor_residual,
        vida_util_meses: bemForm.vida_util_meses,
        depreciacao_mensal: 0,
      }),
    [bemForm],
  );

  const totalFolhaComBeneficios = useMemo(
    () => funcionarios.reduce((acc, f) => acc + calcularCustoMensalFuncionario(f).total, 0),
    [funcionarios],
  );
  const totalImobValor = useMemo(
    () => bens.reduce((acc, b) => acc + (Number(b.valor_reposicao) || 0), 0),
    [bens],
  );
  const totalDepMensal = useMemo(
    () => bens.reduce((acc, b) => acc + calcularDepreciacaoMensalBem(b), 0),
    [bens],
  );
  const totalDepEfetivaRkw = useMemo(
    () =>
      bens.reduce((acc, b) => {
        const m = b.maquina_id ? maqById.get(b.maquina_id) : undefined;
        const jaNaMaquina = Boolean(
          m &&
            ((m.depreciacao_hora ?? 0) > 0 ||
              (m.valor_equipamento ?? 0) > (m.valor_residual ?? 0) ||
              m.depreciacao_embutida_no_insumo),
        );
        return jaNaMaquina ? acc : acc + calcularDepreciacaoMensalBem(b);
      }, 0),
    [bens, maqById],
  );

  return (
    <div
      className="overflow-hidden rounded-xl border shadow-xs"
      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
    >
      {/* Cabeçalho do Painel */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5"
        style={{ borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {!lockedTab ? (
            <>
              <button
                type="button"
                onClick={() => setSubTab("funcionarios")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                  activeTab === "funcionarios"
                    ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-xs"
                    : "border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Funcionários & Folha ({funcionarios.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("imobilizado")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                  activeTab === "imobilizado"
                    ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-xs"
                    : "border border-[var(--crm-border)] bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)] hover:text-[var(--crm-text)]"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Imobilizado & Depreciação ({bens.length})
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {activeTab === "funcionarios" ? (
                <Users className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              ) : (
                <Building2 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              )}
              <div>
                <h2 className="text-base font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
                  {activeTab === "funcionarios"
                    ? `Funcionários & Rateio de Folha (${funcionarios.length})`
                    : `Imobilizado & Depreciação Patrimonial (${bens.length})`}
                </h2>
                <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                  {activeTab === "funcionarios"
                    ? "Cadastre salários, encargos CLT, VT/VR e divida em até 3 setores — entra direto no custo-hora do RKW."
                    : "Cadastre computadores, móveis, ar-condicionado e outros bens fora das máquinas para embutir a depreciação nos setores."}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right text-xs">
            {activeTab === "funcionarios" ? (
              <div>
                <span style={{ color: "var(--crm-text-muted)" }}>Folha Mensal Total: </span>
                <strong className="font-mono text-sm tabular-nums" style={{ color: "var(--crm-text)" }}>
                  {formatBRL(totalFolhaComBeneficios)}
                </strong>
                {integracaoAtiva && (
                  <span
                    className="ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: integracaoAtiva.folha ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                      color: integracaoAtiva.folha ? "var(--crm-accent)" : "var(--crm-text-muted)",
                    }}
                  >
                    {integracaoAtiva.folha ? "Integrado ao RKW" : "Desligado no RKW"}
                  </span>
                )}
              </div>
            ) : (
              <div>
                <span style={{ color: "var(--crm-text-muted)" }}>Patrimônio: </span>
                <strong className="font-mono tabular-nums" style={{ color: "var(--crm-text)" }}>
                  {formatBRL(totalImobValor)}
                </strong>
                <span className="mx-1.5 text-[var(--crm-text-subtle)]">•</span>
                <span style={{ color: "var(--crm-text-muted)" }}>Depreciação no RKW: </span>
                <strong className="font-mono text-sm tabular-nums" style={{ color: "var(--crm-accent)" }}>
                  {formatBRL(totalDepEfetivaRkw)}/mês
                </strong>
                {totalDepMensal > totalDepEfetivaRkw + 0.01 && (
                  <span className="ml-1.5 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                    (total geral {formatBRL(totalDepMensal)})
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={activeTab === "funcionarios" ? openNewFunc : openNewBem}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold shadow-xs transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97]"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-4 w-4" />
            {activeTab === "funcionarios" ? "Novo Funcionário" : "Novo Bem"}
          </button>
        </div>
      </div>

      {/* Erro explícito (nunca silencioso) */}
      {loadError && (
        <div
          className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs"
          style={{
            backgroundColor: "var(--crm-coral-soft)",
            borderColor: "var(--crm-coral-fg)",
            color: "var(--crm-coral-fg)",
          }}
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">Não foi possível consultar o banco de dados</div>
              <div className="mt-0.5 opacity-90">{loadError}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-semibold"
            style={{ borderColor: "currentColor" }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tentar novamente
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
          Carregando estrutura...
        </div>
      ) : activeTab === "funcionarios" ? (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Formulário completo Criar / Editar Funcionário */}
          {funcFormOpen && (
            <div
              className="rounded-xl border p-4 shadow-xs"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-accent)" }}
            >
              <div className="mb-3.5 flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: "var(--crm-border)" }}>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                    {funcForm.id ? `Editar Funcionário — ${funcForm.nome}` : "Cadastrar Novo Funcionário"}
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                    Preencha salário, encargos e benefícios. O total mensal será dividido automaticamente nos setores abaixo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFuncFormOpen(false)}
                  className="rounded-lg border p-1.5 transition hover:opacity-80"
                  style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                  aria-label="Fechar formulário"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    value={funcForm.nome}
                    onChange={(e) => setFuncForm((p) => ({ ...p, nome: e.target.value }))}
                    placeholder="Ex.: João Silva"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Cargo / Função
                  </label>
                  <input
                    type="text"
                    value={funcForm.cargo}
                    onChange={(e) => setFuncForm((p) => ({ ...p, cargo: e.target.value }))}
                    placeholder="Ex.: Operador de Plotter"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Código (opcional)
                  </label>
                  <input
                    type="text"
                    value={funcForm.codigo}
                    onChange={(e) => setFuncForm((p) => ({ ...p, codigo: e.target.value }))}
                    placeholder="Ex.: FUNC-01"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Salário Bruto (R$)
                  </label>
                  <input
                    type="number"
                    step="50"
                    min="0"
                    value={funcForm.salario_bruto}
                    onChange={(e) => setFuncForm((p) => ({ ...p, salario_bruto: Math.max(0, Number(e.target.value) || 0) }))}
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Encargos CLT (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="200"
                    value={funcForm.encargos_clt_pct}
                    onChange={(e) => setFuncForm((p) => ({ ...p, encargos_clt_pct: Math.max(0, Number(e.target.value) || 0) }))}
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    VT por dia (R$)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={funcForm.vt_dia}
                    onChange={(e) => setFuncForm((p) => ({ ...p, vt_dia: Math.max(0, Number(e.target.value) || 0) }))}
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    VR por dia (R$)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={funcForm.vr_dia}
                    onChange={(e) => setFuncForm((p) => ({ ...p, vr_dia: Math.max(0, Number(e.target.value) || 0) }))}
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Dias úteis/mês
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max="31"
                    value={funcForm.dias_uteis_mes}
                    onChange={(e) => setFuncForm((p) => ({ ...p, dias_uteis_mes: Math.max(1, Number(e.target.value) || 22) }))}
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Outros Benef. (R$/mês)
                  </label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={funcForm.beneficios_extras_mensal}
                    onChange={(e) =>
                      setFuncForm((p) => ({ ...p, beneficios_extras_mensal: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
              </div>

              {/* Rateio em até 3 setores */}
              <div className="mt-4 rounded-xl border p-3" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: "var(--crm-text)" }}>
                    Rateio por Setor / Centro de Custo (até 3 setores)
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor:
                        somaRateioFunc === 100
                          ? "var(--crm-accent-soft)"
                          : "var(--crm-amber-soft)",
                      color:
                        somaRateioFunc === 100
                          ? "var(--crm-accent)"
                          : "var(--crm-amber-fg)",
                    }}
                  >
                    {somaRateioFunc === 100 ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" /> Total alocado: 100%
                      </>
                    ) : somaRateioFunc === 0 ? (
                      "Sem setor selecionado (entra no Rateio Geral)"
                    ) : (
                      `Soma atual: ${formatNumberBR(somaRateioFunc, 0, 1)}% (ideal = 100%)`
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {[1, 2, 3].map((slot) => {
                    const idKey = `cc${slot}_id` as "cc1_id" | "cc2_id" | "cc3_id";
                    const pctKey = `cc${slot}_pct` as "cc1_pct" | "cc2_pct" | "cc3_pct";
                    return (
                      <div key={slot} className="flex items-center gap-2">
                        <select
                          value={funcForm[idKey]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFuncForm((p) => ({
                              ...p,
                              [idKey]: val,
                              [pctKey]: val ? (p[pctKey] > 0 ? p[pctKey] : slot === 1 ? 100 : 0) : 0,
                            }));
                          }}
                          className={`${inputCls} flex-1`}
                        >
                          <option value="">{slot === 1 ? "Setor 1 (Principal)..." : `Setor ${slot} (opcional)...`}</option>
                          {centros.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.codigo} — {c.nome}
                            </option>
                          ))}
                        </select>
                        <div className="relative w-20 shrink-0">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="5"
                            disabled={!funcForm[idKey]}
                            value={funcForm[pctKey]}
                            onChange={(e) =>
                              setFuncForm((p) => ({
                                ...p,
                                [pctKey]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              }))
                            }
                            className={`${inputCls} pr-6 text-right font-mono disabled:opacity-50`}
                          />
                          <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] text-[var(--crm-text-subtle)]">
                            %
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Barra inferior: prévia de custo + salvar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span style={{ color: "var(--crm-text-muted)" }}>Custo real para a empresa:</span>
                  <strong className="font-mono text-sm font-extrabold" style={{ color: "var(--crm-accent)" }}>
                    {formatBRL(previewFunc.total)}/mês
                  </strong>
                  <span className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                    (Salário {formatBRL(previewFunc.sal)} + CLT {formatBRL(previewFunc.enc)} + VT/VR {formatBRL(previewFunc.vt + previewFunc.vr)}
                    {previewFunc.ext > 0 ? ` + Extras ${formatBRL(previewFunc.ext)}` : ""})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFuncFormOpen(false)}
                    className="h-9 rounded-xl border px-3.5 text-xs font-semibold transition hover:opacity-80"
                    style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-text-muted)" }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveFunc()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97] disabled:opacity-60"
                    style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Salvando..." : funcForm.id ? "Salvar Alterações" : "Cadastrar Funcionário"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tabela de Funcionários */}
          {funcionarios.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center" style={{ borderColor: "var(--crm-border-strong)" }}>
              <Users className="mx-auto h-7 w-7" style={{ color: "var(--crm-text-subtle)" }} />
              <div className="mt-2 text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                Nenhum funcionário cadastrado ainda
              </div>
              <p className="mx-auto mt-1 max-w-md text-xs" style={{ color: "var(--crm-text-muted)" }}>
                Cadastre sua equipe aqui para calcular automaticamente salário + encargos CLT + VT/VR e dividir o custo pelos setores da gráfica.
              </p>
              <button
                type="button"
                onClick={openNewFunc}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
              >
                <Plus className="h-4 w-4" />
                Cadastrar primeiro funcionário
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                      color: "var(--crm-text-subtle)",
                    }}
                  >
                    <th className="px-4 py-3">Funcionário / Cargo</th>
                    <th className="px-3 py-3 text-right">Salário Bruto</th>
                    <th className="px-3 py-3 text-right">Encargos CLT</th>
                    <th className="px-3 py-3 text-right">VT + VR + Extras</th>
                    <th className="px-3 py-3 text-right">Custo Mensal</th>
                    <th className="px-3 py-3">Rateio por Setor</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--crm-border)" }}>
                  {funcionarios.map((f) => {
                    const c = calcularCustoMensalFuncionario(f);
                    const rateios = [
                      f.cc1_id && f.cc1_pct > 0 ? `${ccName(f.cc1_id)} (${f.cc1_pct}%)` : null,
                      f.cc2_id && f.cc2_pct > 0 ? `${ccName(f.cc2_id)} (${f.cc2_pct}%)` : null,
                      f.cc3_id && f.cc3_pct > 0 ? `${ccName(f.cc3_id)} (${f.cc3_pct}%)` : null,
                    ].filter(Boolean);
                    return (
                      <tr
                        key={f.id}
                        className="transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold" style={{ color: "var(--crm-text)" }}>
                            {f.nome}
                          </div>
                          <div className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                            {[f.codigo, f.cargo].filter(Boolean).join(" • ") || "Sem cargo definido"}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                          {formatBRL(c.sal)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                          {formatBRL(c.enc)}{" "}
                          <span className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                            ({formatNumberBR(f.encargos_clt_pct, 0, 1)}%)
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                          {formatBRL(c.vt + c.vr + c.ext)}
                        </td>
                        <td
                          className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold tabular-nums"
                          style={{ color: "var(--crm-accent)" }}
                        >
                          {formatBRL(c.total)}
                        </td>
                        <td className="px-3 py-3 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                          {rateios.length > 0 ? rateios.join(" • ") : "Rateio Geral (todos os produtivos)"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => openEditFunc(f)}
                              className="rounded-lg border p-1.5 transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                              style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                              title="Editar funcionário"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteFunc(f)}
                              className="rounded-lg border p-1.5 transition hover:border-red-400 hover:text-red-500"
                              style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                              title="Remover funcionário"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
      ) : (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Formulário completo Criar / Editar Imobilizado */}
          {bemFormOpen && (
            <div
              className="rounded-xl border p-4 shadow-xs"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-accent)" }}
            >
              <div className="mb-3.5 flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: "var(--crm-border)" }}>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                    {bemForm.id ? `Editar Bem — ${bemForm.nome}` : "Cadastrar Novo Bem Imobilizado"}
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                    Ideal para computadores, ar-condicionado, móveis, nobreaks e equipamentos que não estão no cadastro de Máquinas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBemFormOpen(false)}
                  className="rounded-lg border p-1.5 transition hover:opacity-80"
                  style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                  aria-label="Fechar formulário"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Nome do Bem / Equipamento *
                  </label>
                  <input
                    type="text"
                    value={bemForm.nome}
                    onChange={(e) => setBemForm((p) => ({ ...p, nome: e.target.value }))}
                    placeholder="Ex.: Computador Arte-Final + Monitor"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Categoria
                  </label>
                  <select
                    value={bemForm.categoria}
                    onChange={(e) => setBemForm((p) => ({ ...p, categoria: e.target.value }))}
                    className={inputCls}
                  >
                    {IMOB_CATEGORIAS.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Centro de Custo
                  </label>
                  <select
                    value={bemForm.centro_custo_id}
                    onChange={(e) => setBemForm((p) => ({ ...p, centro_custo_id: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">Rateio Geral (todos os setores)</option>
                    {centros.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.codigo} — {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Valor de Reposição (R$)
                  </label>
                  <input
                    type="number"
                    step="100"
                    min="0"
                    value={bemForm.valor_reposicao}
                    onChange={(e) =>
                      setBemForm((p) => ({ ...p, valor_reposicao: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Valor Residual / Revenda (R$)
                  </label>
                  <input
                    type="number"
                    step="100"
                    min="0"
                    value={bemForm.valor_residual}
                    onChange={(e) =>
                      setBemForm((p) => ({ ...p, valor_residual: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Vida Útil (meses)
                  </label>
                  <input
                    type="number"
                    step="6"
                    min="1"
                    max="600"
                    value={bemForm.vida_util_meses}
                    onChange={(e) =>
                      setBemForm((p) => ({ ...p, vida_util_meses: Math.max(1, Number(e.target.value) || 60) }))
                    }
                    className={`${inputCls} font-mono text-right`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                    Vínculo com Máquina (opcional)
                  </label>
                  <select
                    value={bemForm.maquina_id}
                    onChange={(e) => setBemForm((p) => ({ ...p, maquina_id: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">Não é máquina de produção</option>
                    {maquinas.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {bemForm.maquina_id && (
                <div
                  className="mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--crm-amber-soft)",
                    borderColor: "var(--crm-amber-fg)",
                    color: "var(--crm-amber-fg)",
                  }}
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>Trava anti-duplicidade:</strong> como este bem está vinculado a uma máquina de produção que já calcula depreciação na própria ficha, ele fica salvo no inventário patrimonial sem ser cobrado duas vezes no rateio do setor.
                  </span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span style={{ color: "var(--crm-text-muted)" }}>Depreciação mensal calculada: </span>
                  <strong className="font-mono text-sm font-extrabold" style={{ color: "var(--crm-accent)" }}>
                    {formatBRL(previewDepBem)}/mês
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBemFormOpen(false)}
                    className="h-9 rounded-xl border px-3.5 text-xs font-semibold transition hover:opacity-80"
                    style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-text-muted)" }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveBem()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97] disabled:opacity-60"
                    style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Salvando..." : bemForm.id ? "Salvar Alterações" : "Cadastrar Bem"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tabela de Imobilizado */}
          {bens.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center" style={{ borderColor: "var(--crm-border-strong)" }}>
              <Building2 className="mx-auto h-7 w-7" style={{ color: "var(--crm-text-subtle)" }} />
              <div className="mt-2 text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                Nenhum bem imobilizado cadastrado
              </div>
              <p className="mx-auto mt-1 max-w-md text-xs" style={{ color: "var(--crm-text-muted)" }}>
                Cadastre computadores, móveis, ar-condicionado, compressor ou veículos da gráfica para ratear a depreciação automaticamente nos setores.
              </p>
              <button
                type="button"
                onClick={openNewBem}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
              >
                <Plus className="h-4 w-4" />
                Cadastrar primeiro bem
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                      color: "var(--crm-text-subtle)",
                    }}
                  >
                    <th className="px-4 py-3">Bem / Categoria</th>
                    <th className="px-3 py-3">Centro de Custo</th>
                    <th className="px-3 py-3 text-right">Valor Reposição</th>
                    <th className="px-3 py-3 text-right">Residual / Vida Útil</th>
                    <th className="px-3 py-3 text-right">Depreciação / Mês</th>
                    <th className="px-3 py-3">Status no RKW</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--crm-border)" }}>
                  {bens.map((b) => {
                    const dep = calcularDepreciacaoMensalBem(b);
                    const maq = b.maquina_id ? maqById.get(b.maquina_id) : undefined;
                    const jaNaMaquina = Boolean(
                      maq &&
                        ((maq.depreciacao_hora ?? 0) > 0 ||
                          (maq.valor_equipamento ?? 0) > (maq.valor_residual ?? 0) ||
                          maq.depreciacao_embutida_no_insumo),
                    );
                    const catLabel =
                      IMOB_CATEGORIAS.find((c) => c.value === b.categoria)?.label ?? b.categoria;
                    return (
                      <tr key={b.id} className="transition-colors hover:bg-[var(--crm-surface-muted)]/50">
                        <td className="px-4 py-3">
                          <div className="font-semibold" style={{ color: "var(--crm-text)" }}>
                            {b.nome}
                          </div>
                          <div className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                            {[b.codigo, catLabel].filter(Boolean).join(" • ")}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                          {ccName(b.centro_custo_id)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                          {formatBRL(b.valor_reposicao)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs tabular-nums">
                          {formatBRL(b.valor_residual)} • {b.vida_util_meses}m
                        </td>
                        <td
                          className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold tabular-nums"
                          style={{ color: jaNaMaquina ? "var(--crm-text-subtle)" : "var(--crm-accent)" }}
                        >
                          {formatBRL(dep)}
                        </td>
                        <td className="px-3 py-3">
                          {jaNaMaquina ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                              title={`Vinculado à máquina ${maq?.nome} — não duplicado no rateio geral`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Já na máquina
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Entra no RKW
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => openEditBem(b)}
                              className="rounded-lg border p-1.5 transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                              style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                              title="Editar bem"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteBem(b)}
                              className="rounded-lg border p-1.5 transition hover:border-red-400 hover:text-red-500"
                              style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                              title="Remover bem"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
    </div>
  );
}
