"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calculator,
  CheckCircle2,
  Database,
  Download,
  History,
  Info,
  Layers,
  Percent,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  NumericField,
  PercentField,
} from "@/components/metrikgraf/cadastros/CadastrosShared";
import {
  CentroCustoModal,
  DespesaModal,
  FormulaMemoriaModal,
  HistoricoVersoesModal,
  MaquinaRkwModal,
} from "@/components/metrikgraf/rkw/RkwModals";
import { RkwFuncionariosImobilizadoPanel } from "@/components/metrikgraf/rkw/RkwFuncionariosImobilizadoPanel";
import { RkwSimuladorPanel } from "@/components/metrikgraf/rkw/RkwSimuladorPanel";
import { CountUp, PillNav, SpotlightCard } from "@/components/metrikgraf/ui/MotionPrimitives";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  type CondicaoPagamentoConfig,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  calcularTotaisOrigemRkw,
  computeRkwState,
  DEFAULT_RKW_INTEGRACAO,
  detectarAlertasDuplicidadeRkw,
  rotuloCenarioRkw,
  type RkwAlertaDuplicidade,
  type RkwCentroRecord,
  type RkwConfigIntegracao,
  type RkwDespesaRecord,
  type RkwFuncionarioRecord,
  type RkwImobilizadoRecord,
  type RkwMaquinaRecord,
  type RkwVersaoRecord,
} from "@/lib/metrikgraf/rkw/defaults";
import {
  calcularCenariosCentro,
  type RkwCenarioId,
} from "@/lib/metrikgraf/rkw/simulador";
import {
  CentroCustoRkwSchema,
  CRITERIOS_RATEIO_RKW,
  DespesaMensalRkwSchema,
  MaquinaRkwVinculoSchema,
} from "@/lib/metrikgraf/validators/rkw";

interface ConfigFinanceiraState {
  margem_lucro_padrao_pct: number;
  margem_minima_alerta_pct: number;
  impostos_padrao_pct: number;
  comissao_padrao_pct: number;
  taxa_pix_pct: number;
  taxa_dinheiro_pct: number;
  taxa_debito_pct: number;
  custo_hora_homem_padrao: number;
  alerta_vencimento_dias: number;
  condicoes_pagamento_json: CondicaoPagamentoConfig[];
}

type RkwViewTabId = "mapa" | "funcionarios" | "imobilizado" | "financeiro" | "simulador";

interface RkwServerData {
  centros: RkwCentroRecord[];
  despesas: RkwDespesaRecord[];
  maquinas: RkwMaquinaRecord[];
  funcionarios?: RkwFuncionarioRecord[];
  imobilizado?: RkwImobilizadoRecord[];
  rkwIntegracao?: RkwConfigIntegracao;
  tabelasAuxiliaresAusentes?: boolean;
  versoes: RkwVersaoRecord[];
  pendenteReprocessamento: boolean;
  configFinanceira?: ConfigFinanceiraState;
}

async function fetchRkwSnapshot(): Promise<RkwServerData> {
  const { data } = await apiClient.get<{ data: RkwServerData }>("/api/v1/mg/rkw");
  return data;
}

export function RkwWorkspaceView() {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingFin, setSavingFin] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [importingModel, setImportingModel] = useState(false);

  const [centros, setCentros] = useState<RkwCentroRecord[]>([]);
  const [despesas, setDespesas] = useState<RkwDespesaRecord[]>([]);
  const [maquinas, setMaquinas] = useState<RkwMaquinaRecord[]>([]);
  const [funcionarios, setFuncionarios] = useState<RkwFuncionarioRecord[]>([]);
  const [imobilizado, setImobilizado] = useState<RkwImobilizadoRecord[]>([]);
  const [versoes, setVersoes] = useState<RkwVersaoRecord[]>([]);
  const [pendente, setPendente] = useState(false);
  const [tabelasAuxAusentes, setTabelasAuxAusentes] = useState(false);
  const [activeViewTab, setActiveViewTab] = useState<RkwViewTabId>("mapa");
  const [savingIntegracao, setSavingIntegracao] = useState(false);
  const [configFin, setConfigFin] = useState<ConfigFinanceiraState>({
    margem_lucro_padrao_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.margem_lucro_padrao_pct,
    margem_minima_alerta_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.margem_minima_alerta_pct,
    impostos_padrao_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.impostos_padrao_pct,
    comissao_padrao_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.comissao_padrao_pct ?? 1,
    taxa_pix_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_pix_pct,
    taxa_dinheiro_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_dinheiro_pct,
    taxa_debito_pct: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxa_debito_pct,
    custo_hora_homem_padrao: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.custo_hora_homem_padrao,
    alerta_vencimento_dias: 3,
    condicoes_pagamento_json: DEFAULT_CONFIG_FINANCEIRA_COMPLETA.condicoes_pagamento_json ?? [],
  });

  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseFilterCentro, setExpenseFilterCentro] = useState<string>("all");
  const [machineFilterMode, setMachineFilterMode] = useState<"vinculadas" | "todas">("vinculadas");
  const [machineSearch, setMachineSearch] = useState("");

  const [centroModal, setCentroModal] = useState<{ record: RkwCentroRecord; isNew: boolean } | null>(null);
  const [despesaModal, setDespesaModal] = useState<{ record: RkwDespesaRecord; isNew: boolean } | null>(null);
  const [maquinaModal, setMaquinaModal] = useState<RkwMaquinaRecord | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [rkwIntegracao, setRkwIntegracao] = useState<RkwConfigIntegracao>(DEFAULT_RKW_INTEGRACAO);
  const [applyingSim, setApplyingSim] = useState(false);

  const applyServerData = useCallback((data: RkwServerData) => {
    setLoadError(null);
    setCentros(data.centros);
    setDespesas(data.despesas);
    setMaquinas(data.maquinas);
    setFuncionarios(data.funcionarios ?? []);
    setImobilizado(data.imobilizado ?? []);
    setTabelasAuxAusentes(Boolean(data.tabelasAuxiliaresAusentes));
    setVersoes(data.versoes);
    setPendente(data.pendenteReprocessamento);
    if (data.rkwIntegracao) {
      setRkwIntegracao({
        ...DEFAULT_RKW_INTEGRACAO,
        ...data.rkwIntegracao,
      });
    }
    if (data.configFinanceira) {
      setConfigFin({
        margem_lucro_padrao_pct: data.configFinanceira.margem_lucro_padrao_pct,
        margem_minima_alerta_pct: data.configFinanceira.margem_minima_alerta_pct,
        impostos_padrao_pct: data.configFinanceira.impostos_padrao_pct,
        comissao_padrao_pct: data.configFinanceira.comissao_padrao_pct ?? 1,
        taxa_pix_pct: data.configFinanceira.taxa_pix_pct,
        taxa_dinheiro_pct: data.configFinanceira.taxa_dinheiro_pct,
        taxa_debito_pct: data.configFinanceira.taxa_debito_pct,
        alerta_vencimento_dias: data.configFinanceira.alerta_vencimento_dias ?? 3,
        custo_hora_homem_padrao: data.configFinanceira.custo_hora_homem_padrao ?? 0,
        condicoes_pagamento_json:
          Array.isArray(data.configFinanceira.condicoes_pagamento_json) &&
          data.configFinanceira.condicoes_pagamento_json.length > 0
            ? data.configFinanceira.condicoes_pagamento_json
            : (DEFAULT_CONFIG_FINANCEIRA_COMPLETA.condicoes_pagamento_json ?? []),
      });
    }
  }, []);

  const loadFromServer = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      applyServerData(await fetchRkwSnapshot());
    } catch (err) {
      const msg = extractMgApiError(err, t("Erro ao carregar Mapa RKW."));
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [applyServerData, t]);

  useEffect(() => {
    let active = true;
    fetchRkwSnapshot()
      .then((data) => {
        if (active) applyServerData(data);
      })
      .catch((err) => {
        if (!active) return;
        const msg = extractMgApiError(err, t("Falha de comunicação ao consultar Mapa RKW."));
        setLoadError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyServerData, t]);

  const maquinasParaCalculo = useMemo(() => {
    const linked = maquinas.filter((m) => m.rkw_centro_custo_id !== null);
    return linked.length > 0 ? linked : maquinas.slice(0, 4);
  }, [maquinas]);

  const computeOpts = useMemo(
    () => ({
      funcionarios,
      imobilizado,
      integracao: rkwIntegracao,
    }),
    [funcionarios, imobilizado, rkwIntegracao],
  );

  const resultado = useMemo(
    () => computeRkwState(centros, despesas, maquinas, computeOpts),
    [centros, despesas, maquinas, computeOpts],
  );

  const resultadoParque = useMemo(
    () => computeRkwState(centros, despesas, maquinasParaCalculo, computeOpts),
    [centros, despesas, maquinasParaCalculo, computeOpts],
  );

  const totaisOrigem = useMemo(
    () => calcularTotaisOrigemRkw(centros, despesas, maquinas, computeOpts),
    [centros, despesas, maquinas, computeOpts],
  );

  const alertasDuplicidade: RkwAlertaDuplicidade[] = useMemo(
    () =>
      detectarAlertasDuplicidadeRkw({
        centros,
        despesas,
        maquinas,
        funcionarios,
        imobilizado,
        integracao: rkwIntegracao,
        custoHoraHomemPadrao: configFin.custo_hora_homem_padrao,
      }),
    [centros, despesas, maquinas, funcionarios, imobilizado, rkwIntegracao, configFin.custo_hora_homem_padrao],
  );

  const centroById = useMemo(() => new Map(centros.map((c) => [c.id, c])), [centros]);
  const criterioLabelMap = useMemo(
    () => new Map<string, string>(CRITERIOS_RATEIO_RKW.map((c) => [c.id, c.label])),
    []
  );

  const filteredDespesas = useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return despesas.filter((d) => {
      if (!d.ativo) return false;
      if (expenseFilterCentro === "global" && d.centro_custo_id !== null) return false;
      if (expenseFilterCentro !== "all" && expenseFilterCentro !== "global" && d.centro_custo_id !== expenseFilterCentro) {
        return false;
      }
      if (!q) return true;
      return `${d.categoria} ${d.descricao}`.toLowerCase().includes(q);
    });
  }, [despesas, expenseSearch, expenseFilterCentro]);

  const totalDespesasFiltradas = useMemo(
    () => filteredDespesas.reduce((acc, d) => acc + d.valor_mensal, 0),
    [filteredDespesas]
  );

  const linkedCount = useMemo(
    () => maquinas.filter((m) => m.rkw_centro_custo_id !== null).length,
    [maquinas]
  );

  const displayedMachineResults = useMemo(() => {
    const q = machineSearch.trim().toLowerCase();
    return resultado.maquinas.filter((m) => {
      const isLinked = m.centroCustoId !== null;
      if (machineFilterMode === "vinculadas" && !q && !isLinked) return false;
      if (!q) return true;
      const cc = m.centroCustoId ? centroById.get(m.centroCustoId) : null;
      return `${m.nome} ${cc?.codigo ?? ""} ${cc?.nome ?? ""}`.toLowerCase().includes(q);
    });
  }, [resultado.maquinas, machineFilterMode, machineSearch, centroById]);

  const eficienciaMedia = useMemo(() => {
    const prods = centros.filter((c) => c.ativo && c.tipo_centro === "produtivo");
    if (prods.length === 0) return 0;
    return prods.reduce((acc, c) => acc + c.eficiencia_operacional_pct, 0) / prods.length;
  }, [centros]);

  const versaoAtualNum = versoes[0]?.versao_numero ?? 1;

  const handleSaveCentro = async (draft: RkwCentroRecord) => {
    const parsed = CentroCustoRkwSchema.safeParse(draft);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos do centro de custo."));
      return;
    }

    setSaving(true);
    try {
      const isNew = centroModal?.isNew ?? false;
      await apiClient.post<{ data: RkwCentroRecord }>("/api/v1/mg/rkw", {
        action: "save_centro",
        id: isNew ? undefined : draft.id,
        payload: parsed.data,
      });
      setCentroModal(null);
      toast.success(isNew ? t("Centro de custo criado.") : t("Centro de custo atualizado."));
      await loadFromServer();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar centro de custo.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCentro = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/rkw", {
        action: "delete_centro",
        id,
      });
      setCentroModal(null);
      toast.success(t("Centro inativado com segurança."));
      await loadFromServer();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao inativar centro de custo.")));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDespesa = async (draft: RkwDespesaRecord) => {
    const parsed = DespesaMensalRkwSchema.safeParse(draft);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Corrija os campos da despesa."));
      return;
    }

    setSaving(true);
    try {
      const isNew = despesaModal?.isNew ?? false;
      await apiClient.post<{ data: RkwDespesaRecord }>("/api/v1/mg/rkw", {
        action: "save_despesa",
        id: isNew ? undefined : draft.id,
        payload: parsed.data,
      });
      setDespesaModal(null);
      toast.success(isNew ? t("Despesa mensal lançada.") : t("Despesa atualizada."));
      await loadFromServer();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar despesa mensal.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDespesa = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: boolean } }>("/api/v1/mg/rkw", {
        action: "delete_despesa",
        id,
      });
      setDespesaModal(null);
      toast.success(t("Despesa excluída com sucesso."));
      await loadFromServer();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao excluir despesa.")));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMaquinaRkw = async (draft: RkwMaquinaRecord) => {
    const parsed = MaquinaRkwVinculoSchema.safeParse({
      rkw_centro_custo_id: draft.rkw_centro_custo_id,
      custo_hora_rkw_manual: draft.custo_hora_rkw_manual,
      valor_equipamento: draft.valor_equipamento,
      valor_residual: draft.valor_residual,
      vida_util_meses: draft.vida_util_meses,
      horas_mes_referencia: draft.horas_mes_referencia,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? t("Erro nos parâmetros da máquina."));
      return;
    }

    setSaving(true);
    try {
      await apiClient.post<{ data: RkwMaquinaRecord }>("/api/v1/mg/rkw", {
        action: "vincular_maquina",
        maquinaId: draft.id,
        payload: parsed.data,
      });
      setMaquinaModal(null);
      toast.success(t("Vínculo e custo-hora da máquina atualizados."));
      await loadFromServer();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao atualizar máquina.")));
    } finally {
      setSaving(false);
    }
  };

  const handleReprocessar = async () => {
    setReprocessing(true);
    try {
      const { data } = await apiClient.post<{
        data: { versao: RkwVersaoRecord; state?: RkwServerData };
      }>("/api/v1/mg/rkw", {
        action: "reprocessar",
        payload: {
          observacao: `Reprocessamento RKW (${centros.filter((c) => c.ativo).length} centros, ${despesas.filter((d) => d.ativo).length} despesas)`,
        },
      });
      if (data.state) {
        applyServerData(data.state);
      } else {
        await loadFromServer();
      }
      toast.success(
        `${t("Custos RKW reprocessados")} (v${data.versao.versao_numero})! ${formatBRL(data.versao.custo_hora_medio_parque)}/h.`
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao reprocessar Mapa RKW.")));
    } finally {
      setReprocessing(false);
    }
  };

  const handleImportarModelo = async () => {
    setImportingModel(true);
    try {
      const { data } = await apiClient.post<{
        data: { seeded: boolean; state?: RkwServerData };
      }>("/api/v1/mg/rkw", { action: "importar_modelo" });
      toast.success(t("Estrutura modelo RKW (5 centros + 10 despesas) importada!"));
      if (data.state) {
        applyServerData(data.state);
      } else {
        await loadFromServer();
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao importar estrutura modelo RKW.")));
    } finally {
      setImportingModel(false);
    }
  };

  const handleSaveConfigFinanceira = async () => {
    setSavingFin(true);
    try {
      const { data } = await apiClient.post<{ data: ConfigFinanceiraState }>("/api/v1/mg/rkw", {
        action: "save_config_financeira",
        payload: configFin,
      });
      if (data) {
        setConfigFin(data);
      }
      toast.success(t("Margem, impostos e taxas salvos com sucesso."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar configuração financeira.")));
    } finally {
      setSavingFin(false);
    }
  };

  const handleSaveIntegracaoRkw = async (
    patch: Partial<RkwConfigIntegracao>,
    mensagemSucesso?: string,
  ) => {
    const next: RkwConfigIntegracao = { ...rkwIntegracao, ...patch };
    setRkwIntegracao(next);
    setSavingIntegracao(true);
    try {
      const { data } = await apiClient.post<{
        data: { rkwIntegracao: RkwConfigIntegracao; state?: RkwServerData };
      }>("/api/v1/mg/rkw", {
        action: "save_rkw_integracao",
        payload: next,
      });
      if (data?.state) {
        applyServerData(data.state);
      } else if (data?.rkwIntegracao) {
        setRkwIntegracao(data.rkwIntegracao);
      }
      if (mensagemSucesso) {
        toast.success(mensagemSucesso);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao salvar configuração do RKW."));
    } finally {
      setSavingIntegracao(false);
    }
  };

  const handleZerarHoraHomem = async () => {
    const nextFin = { ...configFin, custo_hora_homem_padrao: 0 };
    setConfigFin(nextFin);
    setSavingFin(true);
    try {
      const { data } = await apiClient.post<{ data: ConfigFinanceiraState }>("/api/v1/mg/rkw", {
        action: "save_config_financeira",
        payload: nextFin,
      });
      if (data) setConfigFin(data);
      toast.success("Hora-Homem zerada (R$ 0,00). Agora a mão de obra entra somente pelo RKW sem duplicidade.");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao zerar Hora-Homem."));
    } finally {
      setSavingFin(false);
    }
  };

  const handleApplySimulacaoCentros = async (centrosAlterados: RkwCentroRecord[]) => {
    if (centrosAlterados.length === 0) return;
    setApplyingSim(true);
    try {
      for (const cc of centrosAlterados) {
        const parsed = CentroCustoRkwSchema.parse({
          codigo: cc.codigo,
          nome: cc.nome,
          tipo_centro: cc.tipo_centro,
          horas_disponiveis_mes: cc.horas_disponiveis_mes,
          eficiencia_operacional_pct: cc.eficiencia_operacional_pct,
          area_m2: cc.area_m2,
          consumo_kwh_instalado: cc.consumo_kwh_instalado,
          numero_funcionarios: cc.numero_funcionarios,
          peso_rateio_indireto: cc.peso_rateio_indireto,
          ativo: cc.ativo,
        });
        await apiClient.post("/api/v1/mg/rkw", {
          action: "save_centro",
          id: cc.id,
          payload: parsed,
        });
      }
      await apiClient.post("/api/v1/mg/rkw", {
        action: "reprocessar",
        payload: { observacao: "Aplicação do Simulador RKW (RKW-CCSim)" },
      });
      await loadFromServer();
      toast.success(
        `Simulação aplicada a ${centrosAlterados.length} centro(s) de custo e Mapa RKW reprocessado.`,
      );
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao aplicar simulação RKW."));
    } finally {
      setApplyingSim(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1520px] space-y-5">
      {/* Cabeçalho da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
              {t("Mapa RKW & Custos-Hora")}
            </h1>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: loadError ? "var(--crm-coral-soft)" : "var(--crm-accent-soft)",
                color: loadError ? "var(--crm-coral-fg)" : "var(--crm-accent)",
              }}
            >
              <Database className="h-3.5 w-3.5" />
              {loading
                ? t("Consultando RKW...")
                : loadError
                  ? loadError
                  : t("Mapa RKW • Sincronizado com Máquinas")}
            </span>

            {pendente && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {t("Alterações não reprocessadas")}
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Rateio de despesas fixas, centros de custo produtivos, depreciação horária e formação de preço")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!loading && centros.length === 0 && (
            <button
              type="button"
              disabled={importingModel}
              onClick={() => void handleImportarModelo()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-[border-color,background-color,opacity] duration-[150ms] ease-[var(--ease-out)] hover:opacity-90 disabled:opacity-60 sm:text-sm"
              style={{
                borderColor: "var(--crm-accent)",
                backgroundColor: "var(--crm-accent-soft)",
                color: "var(--crm-accent)",
              }}
            >
              <Download className="h-4 w-4" />
              {importingModel ? t("Importando...") : t("Importar Modelo Base RKW")}
            </button>
          )}

          <button
            type="button"
            onClick={() => setFormulasOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-[border-color,color,opacity] duration-[150ms] ease-[var(--ease-out)] hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <Calculator className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            {t("Fórmulas & Memória")}
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-[border-color,color,opacity] duration-[150ms] ease-[var(--ease-out)] hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <History className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            {t("Histórico de Alterações")} (v{versaoAtualNum})
          </button>

          <button
            type="button"
            disabled={reprocessing}
            onClick={() => void handleReprocessar()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition-[opacity,filter] duration-[150ms] ease-[var(--ease-out)] hover:brightness-95 disabled:opacity-60 sm:text-sm"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <RefreshCw className={`h-4 w-4 ${reprocessing ? "animate-spin" : ""}`} />
            {reprocessing ? t("Reprocessando...") : t("Reprocessar Custos RKW")}
          </button>
        </div>
      </div>

      {/* Cards de KPIs */}
      <section className="crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Despesas Mensais Totais")}
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            <CountUp value={resultadoParque.totalDespesasMensais} format="currency" />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--crm-text-subtle)" }}>
            Manuais: <strong style={{ color: "var(--crm-text)" }}>{formatBRL(totaisOrigem.despesasManuaisMensal)}</strong>
            {totaisOrigem.folhaFuncionariosMensal > 0 && (
              <>
                {" "}· Folha: <strong style={{ color: "var(--crm-text)" }}>{formatBRL(totaisOrigem.folhaFuncionariosMensal)}</strong>
              </>
            )}
            {totaisOrigem.depreciacaoImobilizadoMensal > 0 && (
              <>
                {" "}· Imob.: <strong style={{ color: "var(--crm-text)" }}>{formatBRL(totaisOrigem.depreciacaoImobilizadoMensal)}</strong>
              </>
            )}
          </p>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Custos Indiretos Rateados")}
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            <CountUp value={resultadoParque.totalCustosIndiretosRateados} format="currency" />
          </div>
          <p className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Critérios: Peso Produtivo + Área m² + kWh")}
          </p>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Horas Produtivas Efetivas")}
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            <CountUp value={resultadoParque.totalHorasEfetivasProdutivas} decimals={0} suffix={` h / ${t("mês")}`} />
          </div>
          <p className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Eficiência operacional média:")} {formatNumberBR(eficienciaMedia, 1, 1)}%
          </p>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Custo-Hora Médio Parque")}
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold tabular-nums">
            <CountUp value={resultadoParque.custoHoraMedioParque} format="currency" suffix=" / h" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: pendente ? "var(--crm-amber-soft)" : "var(--crm-accent-soft)",
                color: pendente ? "var(--crm-amber-fg)" : "var(--crm-accent)",
              }}
            >
              {pendente ? t("Aguardando Reprocessamento") : t("Alimentando Orçamentos")}
            </span>
            <span
              className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
            >
              {rotuloCenarioRkw(rkwIntegracao)}
            </span>
          </div>
        </SpotlightCard>
      </section>

      {/* Barra de Navegação por Abas + Chaves de Integração Automática */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <PillNav<RkwViewTabId>
          size="sm"
          ariaLabel="Seções do Mapa RKW"
          value={activeViewTab}
          onChange={setActiveViewTab}
          items={[
            { id: "mapa", label: `Mapa & Custos-Hora (${centros.length})` },
            { id: "funcionarios", label: `Funcionários & Folha (${funcionarios.length})` },
            { id: "imobilizado", label: `Imobilizado & Depreciação (${imobilizado.length})` },
            { id: "financeiro", label: "Formação de Preço & Taxas" },
            { id: "simulador", label: "Simulador de Turnos" },
          ]}
        />

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium" style={{ color: "var(--crm-text)" }}>
            <input
              type="checkbox"
              disabled={savingIntegracao}
              checked={rkwIntegracao.incluir_folha_funcionarios}
              onChange={(e) =>
                void handleSaveIntegracaoRkw(
                  { incluir_folha_funcionarios: e.target.checked },
                  e.target.checked
                    ? "Folha dos funcionários ativada no RKW. Clique em Reprocessar para atualizar as máquinas."
                    : "Folha automática dos funcionários desligada no RKW.",
                )
              }
              className="h-4 w-4 accent-[var(--crm-accent)]"
            />
            <Users className="h-3.5 w-3.5 text-[var(--crm-accent)]" />
            <span>Somar Funcionários</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium" style={{ color: "var(--crm-text)" }}>
            <input
              type="checkbox"
              disabled={savingIntegracao}
              checked={rkwIntegracao.incluir_imobilizado}
              onChange={(e) =>
                void handleSaveIntegracaoRkw(
                  { incluir_imobilizado: e.target.checked },
                  e.target.checked
                    ? "Depreciação do Imobilizado ativada no RKW. Clique em Reprocessar para atualizar."
                    : "Depreciação automática do Imobilizado desligada no RKW.",
                )
              }
              className="h-4 w-4 accent-[var(--crm-accent)]"
            />
            <Building2 className="h-3.5 w-3.5 text-[var(--crm-accent)]" />
            <span>Somar Imobilizado</span>
          </label>
        </div>
      </div>

      {/* Alerta se tabelas auxiliares ainda não foram criadas no servidor */}
      {tabelasAuxAusentes && (
        <div
          className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
          style={{
            backgroundColor: "var(--crm-amber-soft)",
            borderColor: "var(--crm-amber-fg)",
            color: "var(--crm-amber-fg)",
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Tabelas de Funcionários / Imobilizado pendentes no servidor:</strong> assim que a próxima atualização do sistema aplicar o `baseline.sql`, o cadastro de funcionários e imobilizado ficará ativo automaticamente.
          </div>
        </div>
      )}

      {/* Auditoria ao vivo Anti-Duplicidade */}
      {alertasDuplicidade.length > 0 && (
        <div className="space-y-2">
          {alertasDuplicidade.map((alerta) => {
            const isCrit = alerta.severidade === "critico";
            const isWarn = alerta.severidade === "atencao";
            return (
              <div
                key={alerta.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
                style={{
                  backgroundColor: isCrit
                    ? "var(--crm-coral-soft)"
                    : isWarn
                      ? "var(--crm-amber-soft)"
                      : "var(--crm-accent-soft)",
                  borderColor: isCrit
                    ? "var(--crm-coral-fg)"
                    : isWarn
                      ? "var(--crm-amber-fg)"
                      : "var(--crm-accent)",
                  color: isCrit
                    ? "var(--crm-coral-fg)"
                    : isWarn
                      ? "var(--crm-amber-fg)"
                      : "var(--crm-accent)",
                }}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  {isCrit ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : isWarn ? (
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold">{alerta.titulo}</div>
                    <div className="mt-0.5 opacity-90">{alerta.descricao}</div>
                  </div>
                </div>
                {alerta.acaoSugerida === "zerar_hora_homem" && (
                  <button
                    type="button"
                    disabled={savingFin}
                    onClick={() => void handleZerarHoraHomem()}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition hover:opacity-90 active:scale-[0.98]"
                    style={{
                      backgroundColor: "var(--crm-surface)",
                      borderColor: "currentColor",
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Zerar Hora-Homem (R$ 0,00)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeViewTab === "mapa" && (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <section
            className="rounded-xl border p-4 shadow-xs sm:p-5"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <h2 className="text-base font-bold tracking-tight">{t("Centros de Custos Produtivos & Auxiliares")}</h2>
                <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("(Custo Direto + Rateio Indireto) ÷ Horas Produtivas Efetivas • Clique na linha para editar")}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCentroModal({
                    isNew: true,
                    record: {
                      id: `new-cc-${Date.now()}`,
                      codigo: "CC-NOVO",
                      nome: "Novo Setor Produtivo",
                      tipo_centro: "produtivo",
                      horas_disponiveis_mes: 200,
                      eficiencia_operacional_pct: 80,
                      horas_produtivas_mes: 160,
                      area_m2: 30,
                      consumo_kwh_instalado: 10,
                      numero_funcionarios: 1,
                      peso_rateio_indireto: 10,
                      custo_direto_mensal: 0,
                      custo_indireto_rateado: 0,
                      custo_hora_rkw_calculado: 0,
                      ativo: true,
                    },
                  })
                }
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
                style={{
                  borderColor: "var(--crm-border-strong)",
                  backgroundColor: "var(--crm-surface-muted)",
                  color: "var(--crm-text)",
                }}
              >
                <Plus className="h-4 w-4" />
                {t("Novo Centro")}
              </button>
            </div>

            <div
              className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-muted)" }}>
                  Cenário para Publicação:
                </span>
                <label className="inline-flex items-center gap-1.5 font-semibold">
                  <span>Segurança</span>
                  <input
                    type="number"
                    step="1"
                    value={rkwIntegracao.ms1_pct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setRkwIntegracao((p) => ({ ...p, ms1_pct: Number.isFinite(v) ? v : 0 }));
                    }}
                    onBlur={() => void handleSaveIntegracaoRkw({ ms1_pct: rkwIntegracao.ms1_pct })}
                    className="h-8 w-16 rounded-lg border px-2 text-right font-mono text-xs font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                  <span>%</span>
                </label>
                <label className="inline-flex items-center gap-1.5 font-semibold">
                  <span>Volume</span>
                  <input
                    type="number"
                    step="1"
                    value={rkwIntegracao.ms2_pct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setRkwIntegracao((p) => ({ ...p, ms2_pct: Number.isFinite(v) ? v : 0 }));
                    }}
                    onBlur={() => void handleSaveIntegracaoRkw({ ms2_pct: rkwIntegracao.ms2_pct })}
                    className="h-8 w-16 rounded-lg border px-2 text-right font-mono text-xs font-bold outline-hidden"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                  <span>%</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: "real", label: "Custo Real" },
                  { id: "ms1", label: `Segurança (${rkwIntegracao.ms1_pct >= 0 ? "+" : ""}${rkwIntegracao.ms1_pct}%)` },
                  { id: "ms2", label: `Volume (${rkwIntegracao.ms2_pct >= 0 ? "+" : ""}${rkwIntegracao.ms2_pct}%)` },
                ] as Array<{ id: RkwCenarioId; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={savingIntegracao}
                    onClick={() =>
                      void handleSaveIntegracaoRkw(
                        { cenario_ativo: item.id },
                        `Cenário "${item.label}" salvo. Clique em Reprocessar para aplicar nos orçamentos.`,
                      )
                    }
                    className="h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition active:scale-[0.97]"
                    style={{
                      backgroundColor:
                        rkwIntegracao.cenario_ativo === item.id ? "var(--crm-accent)" : "var(--crm-surface)",
                      borderColor:
                        rkwIntegracao.cenario_ativo === item.id ? "var(--crm-accent)" : "var(--crm-border-strong)",
                      color:
                        rkwIntegracao.cenario_ativo === item.id ? "var(--crm-accent-fg)" : "var(--crm-text)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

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
                    <th className="px-4 py-3">{t("Código / Setor")}</th>
                    <th className="px-3 py-3">{t("Tipo")}</th>
                    <th className="px-3 py-3 text-right">{t("Horas/Mês")}</th>
                    <th className="px-3 py-3 text-right">{t("Direto (R$)")}</th>
                    <th className="px-3 py-3 text-right">{t("Rateio (R$)")}</th>
                    <th className="px-3 py-3 text-right">{t("Custo Real")}</th>
                    <th className="px-3 py-3 text-right">
                      Segurança ({rkwIntegracao.ms1_pct >= 0 ? "+" : ""}{rkwIntegracao.ms1_pct}%)
                    </th>
                    <th className="px-4 py-3 text-right">
                      Volume ({rkwIntegracao.ms2_pct >= 0 ? "+" : ""}{rkwIntegracao.ms2_pct}%)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.centros.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Nenhum centro de custo cadastrado. Clique em Novo Centro ou importe o modelo base.")}
                      </td>
                    </tr>
                  ) : (
                    resultado.centros.map((c) => {
                      const raw = centroById.get(c.id);
                      const isAux = c.tipoCentro === "auxiliar_rateio";
                      const cen = calcularCenariosCentro(c.custoHoraBaseSetorReal, {
                        ms1_pct: rkwIntegracao.ms1_pct,
                        ms2_pct: rkwIntegracao.ms2_pct,
                        cenario_ativo: rkwIntegracao.cenario_ativo,
                      });
                      return (
                        <tr
                          key={c.id}
                          onClick={() => raw && setCentroModal({ record: raw, isNew: false })}
                          className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--crm-surface-muted)]/50"
                          style={{ borderColor: "var(--crm-border)" }}
                        >
                          <td className="px-4 py-3">
                            <span className="font-bold">{c.codigo}</span>{" "}
                            <span style={{ color: "var(--crm-text-muted)" }}>• {c.nome}</span>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className="inline-block whitespace-nowrap rounded-md px-2.5 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: isAux ? "var(--crm-amber-soft)" : "var(--crm-accent-soft)",
                                color: isAux ? "var(--crm-amber-fg)" : "var(--crm-accent)",
                              }}
                            >
                              {isAux ? t("Auxiliar") : t("Produtivo")}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                            {isAux ? "—" : `${formatNumberBR(c.horasEfetivasMes, 0, 2)} h`}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums">
                            {formatNumberBR(c.custoDiretoMensal, 2, 2)}
                          </td>
                          <td
                            className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums"
                            style={{ color: isAux ? "var(--crm-text-subtle)" : "var(--crm-text)" }}
                          >
                            {formatNumberBR(c.custoIndiretoRateado, 2, 2)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums ${
                              rkwIntegracao.cenario_ativo === "real" ? "font-extrabold" : "text-muted-foreground"
                            }`}
                          >
                            {isAux ? formatBRL(0) : formatBRL(cen.real)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums ${
                              rkwIntegracao.cenario_ativo === "ms1" ? "font-extrabold text-info-fg" : "text-muted-foreground"
                            }`}
                          >
                            {isAux ? "—" : formatBRL(cen.ms1)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums ${
                              rkwIntegracao.cenario_ativo === "ms2" ? "font-extrabold text-success-fg" : "text-muted-foreground"
                            }`}
                          >
                            {isAux ? "—" : formatBRL(cen.ms2)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section
            className="rounded-xl border p-4 shadow-xs sm:p-5"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 className="text-base font-bold tracking-tight">
                  {t("Composição Final por Máquina (Base Setor + Depreciação Horária)")}
                </h2>
                <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Máquinas vindas de")}{" "}
                  <Link href="/app/cadastros-tecnicos?tab=maquinas" className="font-semibold underline" style={{ color: "var(--crm-accent)" }}>
                    {t("Cadastros Técnicos")}
                  </Link>{" "}
                  • {t("Clique na máquina para vincular setor ou aplicar override")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                >
                  <Activity className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-accent)" }} />
                  {linkedCount} {t("vinculadas")}
                </span>
                <Link
                  href="/app/cadastros-tecnicos?tab=maquinas"
                  className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85"
                  style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-accent)" }}
                >
                  {t("Cadastros")}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--crm-text-subtle)" }}
                />
                <input
                  type="text"
                  value={machineSearch}
                  onChange={(e) => setMachineSearch(e.target.value)}
                  placeholder={t("Buscar máquina do cadastro...")}
                  className="h-9 w-full rounded-xl border pr-3 pl-9 text-[13px] outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border)",
                    color: "var(--crm-text)",
                  }}
                />
              </div>
              <PillNav<"vinculadas" | "todas">
                size="sm"
                ariaLabel={t("Filtrar máquinas RKW")}
                value={machineFilterMode}
                onChange={setMachineFilterMode}
                items={[
                  { id: "vinculadas", label: `${t("Vinculadas")} (${linkedCount})` },
                  { id: "todas", label: `${t("Todas")} (${maquinas.length})` },
                ]}
              />
            </div>

            <div className="max-h-[380px] overflow-x-auto overflow-y-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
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
                    <th className="px-4 py-3">{t("Máquina")}</th>
                    <th className="px-4 py-3">{t("Setor RKW")}</th>
                    <th className="px-4 py-3 text-right">{t("Base Setor/h")}</th>
                    <th className="px-4 py-3 text-right">{t("Depreciação/h")}</th>
                    <th className="px-4 py-3 text-right">{t("Custo-Hora Efetivo")}</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedMachineResults.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Nenhuma máquina encontrada. Clique em Todas para vincular equipamentos do Cadastro Técnico.")}
                      </td>
                    </tr>
                  ) : (
                    displayedMachineResults.map((m) => {
                      const raw = maquinas.find((x) => x.id === m.id);
                      const cc = m.centroCustoId ? centroById.get(m.centroCustoId) : null;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => raw && setMaquinaModal(raw)}
                          className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--crm-surface-muted)]/50"
                          style={{ borderColor: "var(--crm-border)" }}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2 font-semibold">
                              <span>{m.nome}</span>
                              {m.usandoOverrideManual && (
                                <span
                                  className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                                  style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                                >
                                  Override
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {cc ? (
                              <span
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold"
                                style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                              >
                                <Layers className="h-3 w-3 shrink-0" />
                                {cc.codigo}
                              </span>
                            ) : (
                              <span className="whitespace-nowrap text-xs font-medium" style={{ color: "var(--crm-amber-fg)" }}>
                                {t("Sem vínculo")}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                            {formatBRL(m.custoHoraSetorBase)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                            {m.depreciacaoSuprimidaPorInsumo ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                                title="Depreciação já embutida no preço do clique/m² pela Calculadora (zerada aqui para evitar dupla cobrança)"
                              >
                                <ShieldCheck className="h-3 w-3" />
                                No clique/m²
                              </span>
                            ) : (
                              formatBRL(m.depreciacaoHora)
                            )}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums"
                            style={{ color: m.usandoOverrideManual ? "var(--crm-amber-fg)" : "var(--crm-accent)" }}
                          >
                            {formatBRL(m.custoHoraRkwEfetivo)}/h
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section
          className="flex flex-col rounded-xl border p-4 shadow-xs sm:p-5 xl:col-span-5"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base font-bold tracking-tight">{t("Despesas Mensais (Integrado)")}</h2>
              <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Lançamentos por natureza e critério de rateio • Clique para editar")}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setDespesaModal({
                  isNew: true,
                  record: {
                    id: `new-desp-${Date.now()}`,
                    centro_custo_id: null,
                    categoria: "Salários e Encargos",
                    descricao: "",
                    valor_mensal: 1500,
                    criterio_rateio: "peso_produtivo",
                    ratear_entre_produtivos: true,
                    ativo: true,
                  },
                })
              }
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text)",
              }}
            >
              <Plus className="h-4 w-4" />
              {t("Despesa")}
            </button>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[180px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--crm-text-subtle)" }}
              />
              <input
                type="text"
                value={expenseSearch}
                onChange={(e) => setExpenseSearch(e.target.value)}
                placeholder={t("Filtrar despesa ou natureza...")}
                className="h-9 w-full rounded-xl border pr-3 pl-9 text-[13px] outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Sliders className="h-4 w-4" style={{ color: "var(--crm-text-subtle)" }} />
              <select
                value={expenseFilterCentro}
                onChange={(e) => setExpenseFilterCentro(e.target.value)}
                aria-label={t("Filtrar por centro de custo")}
                className="h-9 rounded-xl border px-3 text-xs font-medium outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              >
                <option value="all">{t("Todos os Centros")}</option>
                <option value="global">{t("Global (Rateio)")}</option>
                {centros
                  .filter((c) => c.ativo)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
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
                  <th className="px-4 py-3">{t("Natureza / Descrição")}</th>
                  <th className="px-3 py-3">{t("Rateio")}</th>
                  <th className="px-4 py-3 text-right">{t("Valor/Mês")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredDespesas.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-sm" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Nenhuma despesa encontrada neste filtro.")}
                    </td>
                  </tr>
                ) : (
                  filteredDespesas.map((d) => {
                    const cc = d.centro_custo_id ? centroById.get(d.centro_custo_id) : null;
                    const criterioStr =
                      d.criterio_rateio === "direto_cc" && cc
                        ? `${t("Direto")} ${cc.codigo}`
                        : t(criterioLabelMap.get(d.criterio_rateio) ?? d.criterio_rateio);
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setDespesaModal({ record: d, isNew: false })}
                        className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--crm-surface-muted)]/50"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold leading-snug">{t(d.categoria)}</div>
                          <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                            {d.descricao}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                          {criterioStr}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums">
                          {formatBRL(d.valor_mensal)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div
            className="mt-4 flex items-center justify-between border-t pt-3.5 text-[13px]"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <span style={{ color: "var(--crm-text-subtle)" }}>
              {t("Exibindo")} {filteredDespesas.length} {t("lançamento(s)")}
            </span>
            <div className="font-mono font-extrabold tabular-nums">
              {t("Subtotal:")} <span style={{ color: "var(--crm-accent)" }}>{formatBRL(totalDespesasFiltradas)}</span>
            </div>
          </div>
        </section>
      </div>
      )}

      {activeViewTab === "funcionarios" && (
        <RkwFuncionariosImobilizadoPanel
          centros={centros}
          maquinas={maquinas}
          lockedTab="funcionarios"
          integracaoAtiva={{
            folha: rkwIntegracao.incluir_folha_funcionarios,
            imobilizado: rkwIntegracao.incluir_imobilizado,
          }}
          onChanged={() => void loadFromServer()}
        />
      )}

      {activeViewTab === "imobilizado" && (
        <RkwFuncionariosImobilizadoPanel
          centros={centros}
          maquinas={maquinas}
          lockedTab="imobilizado"
          integracaoAtiva={{
            folha: rkwIntegracao.incluir_folha_funcionarios,
            imobilizado: rkwIntegracao.incluir_imobilizado,
          }}
          onChanged={() => void loadFromServer()}
        />
      )}

      {/* Formação de Preço & Margem Financeira Padrão */}
      {activeViewTab === "financeiro" && (
      <section
        className="rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Percent className="mt-1 h-4 w-4 shrink-0" style={{ color: "var(--crm-accent)" }} />
            <div className="space-y-0.5">
              <h2 className="text-base font-bold tracking-tight">{t("Formação de Preço, Margem & Taxas Financeiras")}</h2>
              <p className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Percentuais padrão aplicados nos orçamentos pelo Mark-up Divisor.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={savingFin}
            onClick={() => void handleSaveConfigFinanceira()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 disabled:opacity-60 sm:text-sm"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Save className="h-4 w-4" />
            {savingFin ? t("Salvando...") : t("Salvar Configuração Financeira")}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
          <NumericField
            label={t("Hora-Homem Padrão (R$/h)")}
            value={configFin.custo_hora_homem_padrao}
            step={1}
            min={0}
            onValueChange={(v) => setConfigFin({ ...configFin, custo_hora_homem_padrao: v })}
          />
          <PercentField
            label={t("Margem Padrão")}
            value={configFin.margem_lucro_padrao_pct}
            step={0.5}
            onValueChange={(v) => setConfigFin({ ...configFin, margem_lucro_padrao_pct: v })}
          />
          <PercentField
            label={t("Margem Mín. Alerta")}
            value={configFin.margem_minima_alerta_pct}
            step={0.5}
            onValueChange={(v) => setConfigFin({ ...configFin, margem_minima_alerta_pct: v })}
          />
          <PercentField
            label={t("Impostos (IMP %)")}
            value={configFin.impostos_padrao_pct}
            step={0.1}
            decimals={2}
            onValueChange={(v) => setConfigFin({ ...configFin, impostos_padrao_pct: v })}
          />
          <PercentField
            label={t("Comissão (COM %)")}
            value={configFin.comissao_padrao_pct}
            step={0.1}
            decimals={2}
            onValueChange={(v) => setConfigFin({ ...configFin, comissao_padrao_pct: v })}
          />
          <PercentField
            label={t("Taxa PIX")}
            value={configFin.taxa_pix_pct}
            step={0.1}
            decimals={2}
            onValueChange={(v) => setConfigFin({ ...configFin, taxa_pix_pct: v })}
          />
          <PercentField
            label={t("Taxa Dinheiro")}
            value={configFin.taxa_dinheiro_pct}
            step={0.1}
            decimals={2}
            onValueChange={(v) => setConfigFin({ ...configFin, taxa_dinheiro_pct: v })}
          />
          <PercentField
            label={t("Taxa Débito")}
            value={configFin.taxa_debito_pct}
            step={0.1}
            decimals={2}
            onValueChange={(v) => setConfigFin({ ...configFin, taxa_debito_pct: v })}
          />
          <NumericField
            label={t("Alerta Venc. (dias)")}
            value={configFin.alerta_vencimento_dias}
            integer
            min={0}
            max={60}
            onValueChange={(v) => setConfigFin({ ...configFin, alerta_vencimento_dias: v })}
          />
        </div>

        {/* Tabela de Condições de Pagamento (PAGTO -> FIN %) */}
        <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--crm-border)" }}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                {t("Condições de Pagamento (PAGTO → FIN %)")}
              </h3>
              <p className="text-xs" style={{ color: "var(--crm-text-muted)" }}>
                {t(
                  "Ao selecionar uma condição em PAGTO na tela de orçamento, a taxa FIN % cadastrada abaixo é preenchida automaticamente.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfigFin({
                  ...configFin,
                  condicoes_pagamento_json: [
                    ...configFin.condicoes_pagamento_json,
                    {
                      id: `pagto_${Date.now().toString(36)}`,
                      nome: "Nova Condição",
                      forma_pagamento: "Boleto",
                      parcelas: 1,
                      taxa_fin_pct: 2.0,
                      padrao: false,
                    },
                  ],
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:opacity-90 sm:text-sm"
              style={{
                borderColor: "var(--crm-accent)",
                backgroundColor: "var(--crm-accent-soft)",
                color: "var(--crm-accent)",
              }}
            >
              <Plus className="h-4 w-4" />
              {t("Adicionar Condição")}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr
                  className="border-b text-[11px] font-semibold uppercase tracking-wider"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border)",
                    color: "var(--crm-text-subtle)",
                  }}
                >
                  <th className="px-4 py-3 text-left">Nome (exibido em PAGTO)</th>
                  <th className="w-40 px-3 py-3 text-left">Forma</th>
                  <th className="w-28 px-3 py-3 text-center">Parcelas</th>
                  <th className="w-32 px-3 py-3 text-right">Taxa FIN %</th>
                  <th className="w-24 px-3 py-3 text-center">Padrão</th>
                  <th className="w-12 px-3 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {configFin.condicoes_pagamento_json.map((cond, idx) => (
                  <tr key={`${cond.id}-${idx}`} className="border-b last:border-b-0" style={{ borderColor: "var(--crm-border)" }}>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={cond.nome}
                        onChange={(e) => {
                          const next = [...configFin.condicoes_pagamento_json];
                          next[idx] = { ...cond, nome: e.target.value };
                          setConfigFin({ ...configFin, condicoes_pagamento_json: next });
                        }}
                        className="h-9 w-full rounded-lg border px-2.5 text-[13px] font-medium outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={cond.forma_pagamento}
                        onChange={(e) => {
                          const next = [...configFin.condicoes_pagamento_json];
                          next[idx] = { ...cond, forma_pagamento: e.target.value };
                          setConfigFin({ ...configFin, condicoes_pagamento_json: next });
                        }}
                        className="h-9 w-full rounded-lg border px-2 text-[13px] outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      >
                        <option value="Pix">PIX</option>
                        <option value="Dinheiro">Dinheiro</option>
                        <option value="Debito">Cartão Débito</option>
                        <option value="Credito">Cartão Crédito</option>
                        <option value="Boleto">Boleto</option>
                        <option value="Faturado">Faturado</option>
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={cond.parcelas}
                        onChange={(e) => {
                          const next = [...configFin.condicoes_pagamento_json];
                          next[idx] = { ...cond, parcelas: Math.max(1, parseInt(e.target.value, 10) || 1) };
                          setConfigFin({ ...configFin, condicoes_pagamento_json: next });
                        }}
                        className="h-9 w-full rounded-lg border px-2 text-center font-mono text-[13px] outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={50}
                        value={cond.taxa_fin_pct}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          const next = [...configFin.condicoes_pagamento_json];
                          next[idx] = { ...cond, taxa_fin_pct: Number.isFinite(v) && v >= 0 ? v : 0 };
                          setConfigFin({ ...configFin, condicoes_pagamento_json: next });
                        }}
                        className="h-9 w-full rounded-lg border px-2.5 text-right font-mono text-[13px] font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="radio"
                        name="condicao-pagto-padrao"
                        checked={Boolean(cond.padrao)}
                        onChange={() => {
                          const next = configFin.condicoes_pagamento_json.map((c, i) => ({
                            ...c,
                            padrao: i === idx,
                          }));
                          setConfigFin({ ...configFin, condicoes_pagamento_json: next });
                        }}
                        className="accent-[var(--crm-accent)]"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setConfigFin({
                            ...configFin,
                            condicoes_pagamento_json: configFin.condicoes_pagamento_json.filter(
                              (_, i) => i !== idx,
                            ),
                          })
                        }
                        aria-label={t("Remover condição")}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-base font-bold transition hover:text-error-fg"
                        style={{ color: "var(--crm-text-subtle)" }}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      )}

      {activeViewTab === "simulador" && (
        <RkwSimuladorPanel
          centros={centros}
          despesas={despesas}
          maquinas={maquinas}
          applying={applyingSim}
          onApplyCentros={handleApplySimulacaoCentros}
        />
      )}

      {centroModal && (
        <CentroCustoModal
          initial={centroModal.record}
          isNew={centroModal.isNew}
          saving={saving}
          onClose={() => setCentroModal(null)}
          onSave={(draft) => void handleSaveCentro(draft)}
          onDelete={centroModal.isNew ? undefined : (id) => void handleDeleteCentro(id)}
        />
      )}

      {despesaModal && (
        <DespesaModal
          initial={despesaModal.record}
          isNew={despesaModal.isNew}
          centros={centros}
          saving={saving}
          onClose={() => setDespesaModal(null)}
          onSave={(draft) => void handleSaveDespesa(draft)}
          onDelete={despesaModal.isNew ? undefined : (id) => void handleDeleteDespesa(id)}
        />
      )}

      {maquinaModal && (
        <MaquinaRkwModal
          maquina={maquinaModal}
          centros={centros}
          resultadoCalculado={resultado}
          saving={saving}
          onClose={() => setMaquinaModal(null)}
          onSave={(draft) => void handleSaveMaquinaRkw(draft)}
        />
      )}

      {historyOpen && (
        <HistoricoVersoesModal versoes={versoes} onClose={() => setHistoryOpen(false)} />
      )}

      {formulasOpen && (
        <FormulaMemoriaModal resultado={resultadoParque} onClose={() => setFormulasOpen(false)} />
      )}
    </div>
  );
}
