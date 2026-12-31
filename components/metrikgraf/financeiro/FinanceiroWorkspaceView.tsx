"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FinanceiroContasPlanoPanel } from "@/components/metrikgraf/financeiro/FinanceiroContasPlanoPanel";
import {
  ArrowClockwise,
  CalendarCheck,
  ChartLineUp,
  CheckCircle as PhosphorCheckCircle,
  CurrencyDollar,
  Package as PhosphorPackage,
  RocketLaunch,
  Scales,
  ShieldCheck,
  Tag,
  TrendDown,
  TrendUp,
} from "@phosphor-icons/react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Calculator,
  CheckCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  Filter,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  type ClienteFiscalPendenteDetails,
  FiscalClienteLinkModal,
} from "@/components/metrikgraf/fiscal/FiscalClienteLinkModal";
import {
  FiscalDocumentoA4Modal,
  type FiscalEmpresaCabecalho,
} from "@/components/metrikgraf/fiscal/FiscalDocumentoA4Modal";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import {
  CountUp,
  PillNav,
  SpotlightCard,
} from "@/components/metrikgraf/ui/MotionPrimitives";
import {
  TREMOR_AXIS_TICK,
  TREMOR_CHART_COLORS,
  TREMOR_GRID_PROPS,
  TREMOR_TOOLTIP_STYLE,
  TremorKpiCard,
} from "@/components/metrikgraf/ui/TremorPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import {
  calcularMetricasFinanceiras,
  type LeadFinanceiro,
  type MetricasFinanceirasResumo,
  type PeriodoFiltroVendas,
} from "@/lib/financeiro/metricas";
import {
  classifyVencimentoStatus,
  type ParsedBoletoPdfResult,
} from "@/lib/metrikgraf/financeiro/boletoParser";
import {
  calcularMiniDre,
  calcularResumoFinanceiro,
  formatarSlugCsvFinanceiro,
  round2,
} from "@/lib/metrikgraf/financeiro/calculos";
import { formatBRL } from "@/lib/metrikgraf/format";
import { focusOrOpenProducaoOs } from "@/lib/ui/workspace-tabs";
import type {
  DocumentoFiscalCobrancaRecord,
  FinanceiroLancamentoRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

type StatusFiltroFinanceiro = "ativos" | "pendente" | "vencidos" | "pago" | "cancelado";

const FORM_FIELD_STYLE: React.CSSProperties = {
  backgroundColor: "var(--crm-surface-muted)",
  color: "var(--crm-text)",
  borderColor: "var(--crm-border-strong)",
};

const FILTER_SELECT_STYLE: React.CSSProperties = {
  backgroundColor: "var(--crm-surface)",
  color: "var(--crm-text)",
  borderColor: "var(--crm-border-strong)",
};

export type FinanceiroUnicoTab =
  | "pagar"
  | "receber"
  | "fluxo"
  | "documentos"
  | "vendas";

interface FinanceiroApiPayload {
  lancamentos: FinanceiroLancamentoRecord[];
  documentos: DocumentoFiscalCobrancaRecord[];
  alertaVencimentoDias: number;
  saldoInicialContas?: number;
  saldosPorConta?: Record<string, number>;
  resumo: {
    receberAberto: number;
    receberAbertoBruto?: number;
    pagarAberto: number;
    receberPago: number;
    receberPagoBruto?: number;
    pagarPago: number;
    saldoInicialContas?: number;
    saldoRealizado: number;
    saldoProjetado: number;
    alertasCount: number;
    pagarAlertasCount?: number;
    receberVencidosCount?: number;
  };
}

interface PendingEmitRequest {
  lancamento: FinanceiroLancamentoRecord;
  tipoDoc: "nfe" | "nfse" | "boleto";
  contactIdOverride?: string | null;
  companyIdOverride?: string | null;
  nomeOverride?: string;
  docOverride?: string;
}

export function FinanceiroWorkspaceView({
  metricasIniciais,
  leads,
  orgName,
  empresaCabecalho,
}: {
  metricasIniciais: MetricasFinanceirasResumo;
  leads: LeadFinanceiro[];
  orgName?: string;
  empresaCabecalho?: FiscalEmpresaCabecalho;
}) {
  const t = useT();
  const locale = useTagDeIdioma();

  const [tab, setTab] = useState<FinanceiroUnicoTab>("pagar");
  const [search, setSearch] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltroFinanceiro>("ativos");
  const [mesFiltro, setMesFiltro] = useState<string>("todos");
  const [contaFiltro, setContaFiltro] = useState<string>("todas");
  const [dreRegime, setDreRegime] = useState<"caixa" | "competencia">("caixa");
  const [estruturaRefreshKey, setEstruturaRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [lancamentos, setLancamentos] = useState<FinanceiroLancamentoRecord[]>([]);
  const [documentos, setDocumentos] = useState<DocumentoFiscalCobrancaRecord[]>([]);
  const [contasBancarias, setContasBancarias] = useState<
    Array<{
      id: string;
      codigo: string;
      nome: string;
      saldo_inicial?: number;
      saldo_atual?: number;
      padrao?: boolean;
    }>
  >([]);
  const [planoContasList, setPlanoContasList] = useState<
    Array<{ id: string; codigo: string; nome: string; tipo: string }>
  >([]);
  const [saldoInicialApi, setSaldoInicialApi] = useState<number>(0);
  const [alertaVencimentoDias, setAlertaVencimentoDias] = useState(3);
  const [empresaConfig, setEmpresaConfig] = useState<FiscalEmpresaCabecalho>(
    empresaCabecalho ?? { nomeFantasia: orgName, razaoSocial: orgName },
  );

  const [modalDoc, setModalDoc] = useState<DocumentoFiscalCobrancaRecord | null>(null);
  const [linkFiscalModal, setLinkFiscalModal] = useState<{
    open: boolean;
    seq: number;
    details: ClienteFiscalPendenteDetails | null;
    pendingEmit: PendingEmitRequest | null;
  }>({ open: false, seq: 0, details: null, pendingEmit: null });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingOsLinked, setEditingOsLinked] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [form, setForm] = useState({
    tipo: "pagar" as "pagar" | "receber",
    descricao: "",
    entidade_nome: "",
    entidade_cnpj: "",
    categoria: "Fornecedores / Boletos",
    forma_pagamento: "Pix",
    valor_bruto: 0,
    taxa_pct: 0,
    parcelas: 1,
    status: "pendente" as "pendente" | "pago",
    observacoes: "",
    data_vencimento: new Date().toISOString().slice(0, 10),
    conta_id: "",
    plano_conta_id: "",
    linha_digitavel: "",
    codigo_barras: "",
    banco_nome: "",
    pdf_nome_arquivo: "",
  });

  // Estado da aba Vendas (métricas comerciais do CRM com filtro de período funcional)
  const [periodoFiltro, setPeriodoFiltro] = useState<PeriodoFiltroVendas>("mes_atual");
  const [vendasRefDate, setVendasRefDate] = useState<Date | null>(null);
  const [recarregandoVendas, setRecarregandoVendas] = useState(false);

  const metricas = useMemo(() => {
    if (periodoFiltro === "mes_atual" && !vendasRefDate) {
      return metricasIniciais;
    }
    return calcularMetricasFinanceiras(leads, vendasRefDate ?? new Date(), periodoFiltro);
  }, [leads, metricasIniciais, periodoFiltro, vendasRefDate]);

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: finData }, cfgRes, estRes] = await Promise.all([
        apiClient.get<{ data: FinanceiroApiPayload }>("/api/v1/mg/financeiro"),
        apiClient
          .get<{ data: { empresa?: FiscalEmpresaCabecalho } }>("/api/v1/mg/configuracoes")
          .catch(() => null),
        apiClient
          .get<{
            data: {
              contas?: Array<{
                id: string;
                codigo: string;
                nome: string;
                saldo_inicial?: number;
                saldo_atual?: number;
                padrao?: boolean;
              }>;
              planoContas?: Array<{ id: string; codigo: string; nome: string; tipo: string }>;
            };
          }>("/api/v1/mg/financeiro/estrutura")
          .catch(() => null),
      ]);
      setLancamentos(Array.isArray(finData.lancamentos) ? finData.lancamentos : []);
      setDocumentos(Array.isArray(finData.documentos) ? finData.documentos : []);
      setAlertaVencimentoDias(finData.alertaVencimentoDias ?? 3);
      if (typeof finData.saldoInicialContas === "number") {
        setSaldoInicialApi(finData.saldoInicialContas);
      }
      if (cfgRes?.data?.empresa) {
        setEmpresaConfig(cfgRes.data.empresa);
      }
      if (estRes?.data?.contas) setContasBancarias(estRes.data.contas);
      if (estRes?.data?.planoContas) setPlanoContasList(estRes.data.planoContas);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar Financeiro Único.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void hydrate(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrate]);

  const handleUploadBoletoPdf = async (file: File | null) => {
    if (!file) return;
    setTab("pagar");
    setShowForm(true);
    setPdfNotice(t("Lendo PDF do boleto..."));
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data: res } = await apiClient.postForm<{
        data: { fileName: string; parsed: ParsedBoletoPdfResult };
      }>("/api/v1/mg/financeiro/parse-boleto", fd);

      const d = res.parsed;
      setForm((prev) => ({
        ...prev,
        tipo: "pagar",
        descricao: prev.descricao || `${t("Boleto")} ${file.name.replace(/\.pdf$/i, "")}`,
        entidade_nome: d.beneficiarioNome || prev.entidade_nome,
        entidade_cnpj: d.beneficiarioCnpj || prev.entidade_cnpj,
        valor_bruto: d.valor ?? prev.valor_bruto,
        data_vencimento: d.dataVencimento ?? prev.data_vencimento,
        linha_digitavel: d.linhaDigitavel ?? prev.linha_digitavel,
        codigo_barras: d.codigoBarras ?? prev.codigo_barras,
        banco_nome: d.bancoNome ?? prev.banco_nome,
        pdf_nome_arquivo: res.fileName || file.name,
      }));

      if (d.confianca === "alta") {
        setPdfNotice(
          `${t("Linha Digitável FEBRABAN validada")} (${d.bancoNome ?? "BR"})! ${t("Confira e salve.")}`,
        );
        toast.success(t("Valor e Vencimento extraídos automaticamente do PDF!"));
      } else {
        setPdfNotice(d.aviso ?? t("Confira valor e vencimento antes de salvar."));
        toast.info(d.aviso ?? t("PDF anexado; confira os campos."));
      }
    } catch (err) {
      setForm((prev) => ({ ...prev, pdf_nome_arquivo: file.name }));
      setPdfNotice(t("Não foi possível ler o PDF automaticamente — preencha Valor e Vencimento."));
      toast.error(extractMgApiError(err, t("Erro ao processar PDF do boleto.")));
    } finally {
      setSaving(false);
    }
  };

  const resetForm = (tipoDefault: "pagar" | "receber" = "pagar") => {
    const contaPadrao = contasBancarias.find((c) => c.padrao)?.id ?? "";
    setEditingId(null);
    setEditingOsLinked(false);
    setPdfNotice(null);
    setForm({
      tipo: tipoDefault,
      descricao: "",
      entidade_nome: "",
      entidade_cnpj: "",
      categoria: tipoDefault === "receber" ? "Vendas / Recebimentos" : "Fornecedores / Boletos",
      forma_pagamento: "Pix",
      valor_bruto: 0,
      taxa_pct: 0,
      parcelas: 1,
      status: "pendente",
      observacoes: "",
      data_vencimento: new Date().toISOString().slice(0, 10),
      conta_id: contaPadrao,
      plano_conta_id: "",
      linha_digitavel: "",
      codigo_barras: "",
      banco_nome: "",
      pdf_nome_arquivo: "",
    });
  };

  const handleOpenEdit = (item: FinanceiroLancamentoRecord) => {
    setEditingId(item.id);
    setEditingOsLinked(Boolean(item.os_pagamento_id));
    setPdfNotice(null);
    setForm({
      tipo: item.tipo,
      descricao: item.descricao,
      entidade_nome: item.entidade_nome ?? "",
      entidade_cnpj: item.entidade_cnpj ?? "",
      categoria: item.categoria || "Operacional",
      forma_pagamento: item.forma_pagamento || "Pix",
      valor_bruto: item.valor_bruto,
      taxa_pct: item.taxa_pct ?? 0,
      parcelas: 1,
      status: item.status === "pago" ? "pago" : "pendente",
      observacoes: item.observacoes ?? "",
      data_vencimento: item.data_vencimento.slice(0, 10),
      conta_id: item.conta_id ?? "",
      plano_conta_id: item.plano_conta_id ?? "",
      linha_digitavel: item.linha_digitavel ?? "",
      codigo_barras: item.codigo_barras ?? "",
      banco_nome: item.banco_nome ?? "",
      pdf_nome_arquivo: item.pdf_nome_arquivo ?? "",
    });
    setShowForm(true);
  };

  const handleSaveLancamento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim() || form.valor_bruto <= 0) {
      toast.error(t("Informe descrição e valor maior que zero."));
      return;
    }
    const planoSel = planoContasList.find((p) => p.id === form.plano_conta_id);
    const taxaClamped = Math.max(0, Math.min(50, Number(form.taxa_pct) || 0));
    const parcelasClamped = Math.max(1, Math.min(24, Math.trunc(Number(form.parcelas) || 1)));

    setSaving(true);
    try {
      if (editingId) {
        const { data: updated } = await apiClient.post<{
          data: FinanceiroLancamentoRecord;
        }>("/api/v1/mg/financeiro", {
          action: "update_lancamento",
          id: editingId,
          data: {
            tipo: form.tipo,
            entidade_nome: form.entidade_nome.trim() || null,
            entidade_cnpj: form.entidade_cnpj.trim() || null,
            descricao: form.descricao.trim(),
            categoria: planoSel
              ? `${planoSel.codigo} ${planoSel.nome}`
              : form.categoria.trim() || "Operacional",
            forma_pagamento: form.forma_pagamento || (form.linha_digitavel ? "Boleto" : "Pix"),
            valor_bruto: form.valor_bruto,
            taxa_pct: taxaClamped,
            data_vencimento: form.data_vencimento,
            observacoes: form.observacoes.trim() || null,
            conta_id: form.conta_id || null,
            plano_conta_id: form.plano_conta_id || null,
          },
        });
        setLancamentos((prev) => prev.map((l) => (l.id === editingId ? updated : l)));
        setEstruturaRefreshKey((k) => k + 1);
        setShowForm(false);
        resetForm(form.tipo);
        toast.success(
          editingOsLinked
            ? t("Lançamento financeiro e pagamento da O.S. atualizados.")
            : t("Lançamento financeiro atualizado."),
        );
        return;
      }

      const { data: created } = await apiClient.post<{
        data: FinanceiroLancamentoRecord & { parcelas_criadas?: FinanceiroLancamentoRecord[] };
      }>("/api/v1/mg/financeiro", {
        action: "create_lancamento",
        data: {
          tipo: form.tipo,
          origem: form.pdf_nome_arquivo ? "boleto_pdf" : "manual",
          entidade_nome: form.entidade_nome.trim() || null,
          entidade_cnpj: form.entidade_cnpj.trim() || null,
          descricao: form.descricao.trim(),
          categoria: planoSel
            ? `${planoSel.codigo} ${planoSel.nome}`
            : form.categoria.trim() || "Operacional",
          forma_pagamento: form.forma_pagamento || (form.linha_digitavel ? "Boleto" : "Pix"),
          valor_bruto: form.valor_bruto,
          taxa_pct: taxaClamped,
          parcelas: parcelasClamped,
          data_emissao: new Date().toISOString().slice(0, 10),
          data_vencimento: form.data_vencimento,
          status: form.status,
          observacoes: form.observacoes.trim() || null,
          conta_id: form.conta_id || null,
          plano_conta_id: form.plano_conta_id || null,
          linha_digitavel: form.linha_digitavel.trim() || null,
          codigo_barras: form.codigo_barras.trim() || null,
          banco_nome: form.banco_nome.trim() || null,
          pdf_nome_arquivo: form.pdf_nome_arquivo || null,
        },
      });
      const novos =
        Array.isArray(created.parcelas_criadas) && created.parcelas_criadas.length > 0
          ? created.parcelas_criadas
          : [created];
      setLancamentos((prev) => [...novos, ...prev]);
      setEstruturaRefreshKey((k) => k + 1);
      setShowForm(false);
      resetForm(form.tipo);
      toast.success(
        novos.length > 1
          ? `${novos.length} ${t("parcelas lançadas no financeiro.")}`
          : t("Lançamento financeiro salvo."),
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gravar lançamento financeiro.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLancamento = async (item: FinanceiroLancamentoRecord) => {
    const avisoOs = item.os_pagamento_id
      ? "\n\nEste lançamento está vinculado a uma Ordem de Serviço — o pagamento também será removido da O.S."
      : "";
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Excluir o lançamento "${item.descricao}" (${formatBRL(item.valor_bruto)})?${avisoOs}`,
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro", {
        action: "delete_lancamento",
        data: { id: item.id },
      });
      setLancamentos((prev) => prev.filter((l) => l.id !== item.id));
      setEstruturaRefreshKey((k) => k + 1);
      toast.success(
        item.os_pagamento_id
          ? t("Lançamento excluído e removido do caixa da O.S.")
          : t("Lançamento excluído."),
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao excluir lançamento financeiro.")));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleConciliar = async (item: FinanceiroLancamentoRecord) => {
    const nextConciliado = !item.conciliado;
    setSaving(true);
    try {
      const nextContaId = item.conta_id ?? contasBancarias.find((c) => c.padrao)?.id ?? null;
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "conciliar_lancamento",
        lancamento_id: item.id,
        conciliado: nextConciliado,
        conta_id: nextContaId,
      });
      setLancamentos((prev) =>
        prev.map((l) =>
          l.id === item.id
            ? {
                ...l,
                conta_id: nextContaId,
                conciliado: nextConciliado,
                conciliado_em: nextConciliado ? new Date().toISOString() : null,
              }
            : l,
        ),
      );
      setEstruturaRefreshKey((k) => k + 1);
      toast.success(nextConciliado ? t("Lançamento conciliado!") : t("Conciliação removida."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao conciliar lançamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const contasMap = new Map(contasBancarias.map((c) => [c.id, c.nome]));
    const rows = [
      [
        "Vencimento",
        "Tipo",
        "Status",
        "Conciliado",
        "Descrição",
        "Cliente / Fornecedor",
        "Categoria / Plano",
        "Forma Pagamento",
        "Conta Bancária",
        "Valor Bruto",
        "Taxa (%)",
        "Valor Líquido",
        "Pago Em",
      ].join(";"),
      ...lancamentos.map((l) =>
        [
          l.data_vencimento.slice(0, 10),
          l.tipo === "receber" ? "Receber" : "Pagar",
          l.status,
          l.conciliado ? "Sim" : "Não",
          `"${(l.descricao || "").replace(/"/g, '""')}"`,
          `"${(l.entidade_nome || "").replace(/"/g, '""')}"`,
          `"${(l.categoria || "").replace(/"/g, '""')}"`,
          `"${(l.forma_pagamento || "").replace(/"/g, '""')}"`,
          `"${(l.conta_id ? contasMap.get(l.conta_id) ?? "" : "").replace(/"/g, '""')}"`,
          l.valor_bruto.toFixed(2).replace(".", ","),
          (l.taxa_pct ?? 0).toFixed(2).replace(".", ","),
          l.valor_liquido.toFixed(2).replace(".", ","),
          l.pago_em ? l.pago_em.slice(0, 10) : "",
        ].join(";"),
      ),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slugEmpresa = formatarSlugCsvFinanceiro(empresaConfig.nomeFantasia || orgName);
    a.href = url;
    a.download = `financeiro-${slugEmpresa}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("Planilha CSV exportada para contabilidade!"));
  };

  const handleToggleBaixa = async (item: FinanceiroLancamentoRecord, nextAction: "mark_paid" | "mark_pending") => {
    setSaving(true);
    try {
      const { data: updated } = await apiClient.post<{
        data: FinanceiroLancamentoRecord;
      }>("/api/v1/mg/financeiro", {
        action: nextAction,
        data: { id: item.id },
      });
      setLancamentos((prev) => prev.map((l) => (l.id === item.id ? updated : l)));
      setEstruturaRefreshKey((k) => k + 1);
      toast.success(
        nextAction === "mark_paid"
          ? `${item.descricao}: ${t("título baixado como Pago.")}`
          : `${item.descricao}: ${t("baixa estornada para Pendente.")}`,
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao atualizar status do lançamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleImportRkwMonth = async () => {
    const compMes = new Date().toISOString().slice(0, 7);
    setSaving(true);
    try {
      const { data: res } = await apiClient.post<{
        data: { insertedCount: number; competenciaMes: string };
      }>("/api/v1/mg/financeiro", {
        action: "import_rkw_month",
        data: { competencia_mes: compMes },
      });
      if (res.insertedCount === 0) {
        toast.info(
          `${t("Nenhuma despesa fixa RKW pendente de importação para")} ${res.competenciaMes}.`,
        );
      } else {
        toast.success(
          `${res.insertedCount} ${t("despesa(s) fixa(s) do Mapa RKW lançada(s) em Contas a Pagar")} (${res.competenciaMes}).`,
        );
        await hydrate();
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao importar despesas RKW.")));
    } finally {
      setSaving(false);
    }
  };

  const executeEmitirDoc = async (req: PendingEmitRequest) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.post<{
        data: {
          documento: DocumentoFiscalCobrancaRecord;
          avisoProvedor: string | null;
        };
      }>("/api/v1/mg/fiscal/emitir", {
        tipo_documento: req.tipoDoc,
        os_id: req.lancamento.os_id ?? null,
        os_codigo: req.lancamento.os_codigo ?? null,
        financeiro_lancamento_id: req.lancamento.id,
        ...(req.contactIdOverride ? { contact_id: req.contactIdOverride } : {}),
        ...(req.companyIdOverride ? { company_id: req.companyIdOverride } : {}),
        valor_total: Math.max(0.01, req.lancamento.valor_bruto),
        data_vencimento: req.lancamento.data_vencimento,
        descricao_itens: req.lancamento.descricao,
        cliente: {
          nomeRazao: req.nomeOverride ?? req.lancamento.entidade_nome ?? req.lancamento.descricao,
          cpfCnpj: req.docOverride ?? req.lancamento.entidade_cnpj ?? null,
        },
      });

      setDocumentos((prev) => [res.documento, ...prev]);
      setModalDoc(res.documento);
      if (res.avisoProvedor) toast.warning(res.avisoProvedor);
      else toast.success(`${req.tipoDoc.toUpperCase()} #${res.documento.numero} ${t("emitida!")}`);
      void hydrate();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 422 &&
        err.code === "mg_cliente_fiscal_obrigatorio"
      ) {
        const details = (err.details ?? {}) as ClienteFiscalPendenteDetails;
        setLinkFiscalModal((prev) => ({
          open: true,
          seq: prev.seq + 1,
          details: {
            ...details,
            financeiroLancamentoId: details.financeiroLancamentoId ?? req.lancamento.id,
            osId: details.osId ?? req.lancamento.os_id ?? null,
            clienteSnapshot: {
              ...(details.clienteSnapshot ?? {}),
              nomeRazao:
                details.clienteSnapshot?.nomeRazao ??
                req.lancamento.entidade_nome ??
                req.lancamento.descricao,
              cpfCnpj:
                details.clienteSnapshot?.cpfCnpj ??
                req.lancamento.entidade_cnpj ??
                null,
            },
          },
          pendingEmit: req,
        }));
      } else {
        toast.error(extractMgApiError(err, t("Erro ao emitir documento fiscal/boleto.")));
      }
    } finally {
      setSaving(false);
    }
  };

  const saldoInicialTotalContas = useMemo(() => {
    if (contasBancarias.length > 0) {
      return round2(
        contasBancarias.reduce((acc, c) => acc + Number(c.saldo_inicial ?? 0), 0),
      );
    }
    return saldoInicialApi;
  }, [contasBancarias, saldoInicialApi]);

  const metrics = useMemo(
    () =>
      calcularResumoFinanceiro(
        lancamentos,
        alertaVencimentoDias,
        saldoInicialTotalContas,
      ),
    [lancamentos, alertaVencimentoDias, saldoInicialTotalContas],
  );

  const mesesDisponiveis = useMemo(() => {
    const set = new Set<string>();
    const atual = new Date().toISOString().slice(0, 7);
    set.add(atual);
    for (const l of lancamentos) {
      if (l.data_vencimento && l.data_vencimento.length >= 7) {
        set.add(l.data_vencimento.slice(0, 7));
      }
      if (l.pago_em && l.pago_em.length >= 7) {
        set.add(l.pago_em.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [lancamentos]);

  const q = search.trim().toLowerCase();
  const visibleLancamentos = useMemo(() => {
    const filtered = lancamentos.filter((l) => {
      if (tab === "receber" && l.tipo !== "receber") return false;
      if (tab === "pagar" && l.tipo !== "pagar") return false;

      if (tab === "pagar" || tab === "receber") {
        if (statusFiltro === "ativos" && l.status === "cancelado") return false;
        if (statusFiltro === "pendente" && l.status !== "pendente") return false;
        if (statusFiltro === "pago" && l.status !== "pago") return false;
        if (statusFiltro === "cancelado" && l.status !== "cancelado") return false;
        if (statusFiltro === "vencidos") {
          const venc = classifyVencimentoStatus(
            l.data_vencimento,
            l.status,
            alertaVencimentoDias,
          );
          if (venc.nivel !== "vencido") return false;
        }
      }

      if (mesFiltro !== "todos") {
        const refMes =
          l.status === "pago" && l.pago_em
            ? l.pago_em.slice(0, 7)
            : l.data_vencimento.slice(0, 7);
        if (refMes !== mesFiltro && l.data_vencimento.slice(0, 7) !== mesFiltro) {
          return false;
        }
      }

      if (contaFiltro === "sem_conta") {
        if (l.conta_id) return false;
      } else if (contaFiltro !== "todas") {
        if (l.conta_id !== contaFiltro) return false;
      }

      if (!q) return true;
      return (
        l.descricao.toLowerCase().includes(q) ||
        (l.entidade_nome ?? "").toLowerCase().includes(q) ||
        (l.os_codigo ?? "").toLowerCase().includes(q) ||
        (l.categoria ?? "").toLowerCase().includes(q)
      );
    });

    // Ordenação prática: em Pagar/Receber, pendentes vencidos/próximos primeiro
    return filtered.sort((a, b) => {
      const rank = (s: string) => (s === "pendente" ? 0 : s === "pago" ? 1 : 2);
      const rDiff = rank(a.status) - rank(b.status);
      if (rDiff !== 0) return rDiff;
      if (a.status === "pendente") {
        return a.data_vencimento.localeCompare(b.data_vencimento);
      }
      return b.data_vencimento.localeCompare(a.data_vencimento);
    });
  }, [lancamentos, tab, statusFiltro, mesFiltro, contaFiltro, q, alertaVencimentoDias]);

  const saldoInicialFluxo = useMemo(() => {
    if (contaFiltro === "todas") return saldoInicialTotalContas;
    if (contaFiltro === "sem_conta") return 0;
    const conta = contasBancarias.find((c) => c.id === contaFiltro);
    return round2(Number(conta?.saldo_inicial ?? 0));
  }, [contaFiltro, contasBancarias, saldoInicialTotalContas]);

  const fluxoTimeline = useMemo(() => {
    const getEffectiveDate = (l: FinanceiroLancamentoRecord) =>
      l.status === "pago" && l.pago_em
        ? l.pago_em.slice(0, 10)
        : l.data_vencimento.slice(0, 10);

    const sorted = [...visibleLancamentos]
      .filter((l) => l.status !== "cancelado")
      .sort((a, b) => {
        const dCmp = getEffectiveDate(a).localeCompare(getEffectiveDate(b));
        if (dCmp !== 0) return dCmp;
        return a.criado_em.localeCompare(b.criado_em);
      });

    const timeline: Array<{
      item: FinanceiroLancamentoRecord;
      dataEfetiva: string;
      delta: number;
      saldoAcumulado: number;
    }> = [];
    let runningSaldo = saldoInicialFluxo;
    for (const l of sorted) {
      const delta = l.tipo === "receber" ? l.valor_liquido : -l.valor_bruto;
      runningSaldo = round2(runningSaldo + delta);
      timeline.push({
        item: l,
        dataEfetiva: getEffectiveDate(l),
        delta,
        saldoAcumulado: runningSaldo,
      });
    }
    return timeline;
  }, [visibleLancamentos, saldoInicialFluxo]);

  const miniDre = useMemo(
    () =>
      calcularMiniDre(lancamentos, planoContasList, {
        regime: dreRegime,
        mesFiltro,
      }),
    [lancamentos, planoContasList, dreRegime, mesFiltro],
  );

  const formValorLiquidoPreview = useMemo(() => {
    const bruto = Math.max(0, Number(form.valor_bruto) || 0);
    const taxa = Math.max(0, Math.min(50, Number(form.taxa_pct) || 0));
    return round2(bruto * (1 - taxa / 100));
  }, [form.valor_bruto, form.taxa_pct]);

  const formatVencLabel = (l: FinanceiroLancamentoRecord) => {
    const venc = classifyVencimentoStatus(
      l.data_vencimento,
      l.status,
      alertaVencimentoDias,
    );
    let label: string;
    if (venc.nivel === "pago") label = t("Pago");
    else if (venc.nivel === "cancelado") label = t("Cancelado");
    else if (venc.nivel === "vencido")
      label = `${t("Vencido há")} ${Math.abs(venc.diasRestantes ?? 1)} ${t("dia(s)")}`;
    else if (venc.nivel === "vence_hoje") label = t("Vence HOJE");
    else if (venc.diasRestantes !== null)
      label = `${t("Vence em")} ${venc.diasRestantes} ${t("dia(s)")}`;
    else label = t("Em aberto");

    return { nivel: venc.nivel, label };
  };

  // Dados da aba Vendas
  const atualizarMetricasVendas = () => {
    setRecarregandoVendas(true);
    window.setTimeout(() => {
      setVendasRefDate(new Date());
      setRecarregandoVendas(false);
    }, 200);
  };

  const dadosGraficoMensal = useMemo(
    () =>
      metricas.comparativoMensal.map((m) => ({
        name: m.rotulo,
        faturado: Math.round(m.faturadoCents / 100),
        producao: Math.round(m.producaoCents / 100),
        meta: Math.round(m.metaCents / 100),
      })),
    [metricas.comparativoMensal],
  );

  const dadosGraficoDiario = useMemo(
    () =>
      metricas.ritmoDiario.map((d) => ({
        name: d.diaFormatado,
        acumulado: Math.round(d.acumuladoCents / 100),
        projecao: Math.round(d.projecaoCents / 100),
      })),
    [metricas.ritmoDiario],
  );

  const pagarCount = lancamentos.filter(
    (l) => l.tipo === "pagar" && l.status !== "cancelado",
  ).length;
  const receberCount = lancamentos.filter(
    (l) => l.tipo === "receber" && l.status !== "cancelado",
  ).length;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5">
      {/* Cabeçalho da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
            {t("Financeiro")}
          </h1>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Contas a pagar, contas a receber, fluxo de caixa, documentos fiscais e desempenho de vendas")}
          </p>
        </div>

        {tab !== "vendas" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void hydrate()}
              aria-label={t("Atualizar financeiro")}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
              }}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {t("Atualizar")}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleImportRkwMonth()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] disabled:opacity-60 sm:text-sm"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
              }}
            >
              <Calculator className="h-4 w-4" /> {t("Importar Despesas RKW")}
            </button>

            <label
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:opacity-90 sm:text-sm"
              style={{
                backgroundColor: "var(--crm-amber-soft)",
                borderColor: "var(--crm-amber-fg)",
                color: "var(--crm-amber-fg)",
              }}
            >
              <FileUp className="h-4 w-4" /> {t("Importar Boleto PDF")}
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  void handleUploadBoletoPdf(e.target.files?.[0] ?? null);
                  e.currentTarget.value = "";
                }}
              />
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border-strong)",
              }}
            >
              <Download className="h-4 w-4" /> {t("Exportar CSV")}
            </button>

            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  setShowForm(false);
                  setEditingId(null);
                } else {
                  resetForm(tab === "receber" ? "receber" : "pagar");
                  setShowForm(true);
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 sm:text-sm"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              <Plus className="h-4 w-4" /> {t("Novo Lançamento")}
            </button>
          </div>
        )}
      </div>

      {/* Cards de KPIs */}
      <div className="crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div
            className="flex items-center justify-between text-xs font-semibold"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <span>{t("Saldo Caixa Realizado")}</span>
            <Wallet className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
          </div>
          <div
            className="mt-2 text-2xl font-bold tracking-tight tabular-nums"
            style={{
              color:
                metrics.saldoRealizado < 0 ? "var(--crm-coral-fg)" : "var(--crm-text)",
            }}
          >
            <CountUp value={metrics.saldoRealizado} prefix="R$ " decimals={2} />
          </div>
          <div className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {metrics.saldoInicialContas !== 0
              ? `${t("Saldo inicial")}: ${formatBRL(metrics.saldoInicialContas)} + ${t("movimento liquidado")}`
              : t("Recebimentos líquidos menos pagamentos")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div
            className="flex items-center justify-between text-xs font-semibold"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <span>{t("Contas a Receber (Líquido)")}</span>
            <ArrowDownCircle className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
          </div>
          <div
            className="mt-2 text-2xl font-bold tracking-tight tabular-nums"
            style={{ color: "var(--crm-accent)" }}
          >
            <CountUp value={metrics.receberAberto} prefix="R$ " decimals={2} />
          </div>
          <div className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {metrics.receberAbertoBruto > metrics.receberAberto
              ? `${t("Bruto")}: ${formatBRL(metrics.receberAbertoBruto)} • ${t("já descontando taxas")}`
              : t("Integrado às parcelas das O.S.")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div
            className="flex items-center justify-between text-xs font-semibold"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <span>{t("Contas a Pagar (Aberto)")}</span>
            <ArrowUpCircle className="h-4 w-4" style={{ color: "var(--crm-coral-fg)" }} />
          </div>
          <div
            className="mt-2 text-2xl font-bold tracking-tight tabular-nums"
            style={{ color: "var(--crm-coral-fg)" }}
          >
            <CountUp value={metrics.pagarAberto} prefix="R$ " decimals={2} />
          </div>
          <div className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {t("Boletos PDF, compras e despesas fixas")}
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div
            className="flex items-center justify-between text-xs font-semibold"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <span>
              {t("Alertas & Inadimplência")} (≤ {alertaVencimentoDias}d)
            </span>
            <AlertTriangle className="h-4 w-4" style={{ color: "var(--crm-amber-fg)" }} />
          </div>
          <div
            className="mt-2 text-2xl font-bold tracking-tight tabular-nums"
            style={{
              color:
                metrics.alertasCount > 0 ? "var(--crm-amber-fg)" : "var(--crm-text)",
            }}
          >
            <CountUp value={metrics.alertasCount} decimals={0} />
          </div>
          <div className="mt-1.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
            {`${metrics.pagarAlertasCount} ${t("a pagar")} • ${metrics.receberVencidosCount} ${t("a receber vencido(s)")}`}
          </div>
        </SpotlightCard>
      </div>

      {/* Navegação 5 abas (Regra 1b — Financeiro Único) + Busca */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <PillNav<FinanceiroUnicoTab>
          ariaLabel={t("Abas do Financeiro Único")}
          value={tab}
          onChange={setTab}
          items={[
            { id: "pagar", label: `${t("Contas a Pagar")} (${pagarCount})` },
            { id: "receber", label: `${t("Contas a Receber")} (${receberCount})` },
            { id: "fluxo", label: t("Fluxo de Caixa & DRE") },
            {
              id: "documentos",
              label: `${t("Documentos Fiscais & Boletos")} (${documentos.length})`,
            },
            { id: "vendas", label: t("Vendas") },
          ]}
        />

        {tab !== "vendas" && (
          <div
            className="flex h-10 min-w-[240px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 sm:max-w-xs"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Buscar cliente, fornecedor, O.S...")}
              className="w-full bg-transparent text-[13px] outline-hidden"
              style={{ color: "var(--crm-text)" }}
            />
          </div>
        )}
      </div>

      {/* Barra de Filtros Operacionais (Status, Mês e Conta Bancária) */}
      {(tab === "pagar" || tab === "receber" || tab === "fluxo") && (
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="mr-1 inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: "var(--crm-text-muted)" }}
            >
              <Filter className="h-3.5 w-3.5" /> {t("Filtros")}:
            </span>
            {(tab === "pagar" || tab === "receber") &&
              (
                [
                  { id: "ativos", label: t("Ativos") },
                  { id: "pendente", label: t("Em Aberto") },
                  { id: "vencidos", label: t("Vencidos") },
                  { id: "pago", label: t("Pagos") },
                  { id: "cancelado", label: t("Cancelados") },
                ] as Array<{ id: StatusFiltroFinanceiro; label: string }>
              ).map((st) => {
                const active = statusFiltro === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFiltro(st.id)}
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold transition"
                    style={{
                      backgroundColor: active
                        ? "var(--crm-accent)"
                        : "var(--crm-surface-muted)",
                      color: active ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                    }}
                  >
                    {st.label}
                  </button>
                );
              })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t("Filtrar por mês")}
              value={mesFiltro}
              onChange={(e) => setMesFiltro(e.target.value)}
              className="h-8 rounded-lg border px-2.5 text-xs font-semibold"
              style={FILTER_SELECT_STYLE}
            >
              <option value="todos">{t("Todos os meses")}</option>
              {mesesDisponiveis.map((m) => (
                <option key={m} value={m}>
                  {m.split("-").reverse().join("/")}
                </option>
              ))}
            </select>

            <select
              aria-label={t("Filtrar por conta bancária")}
              value={contaFiltro}
              onChange={(e) => setContaFiltro(e.target.value)}
              className="h-8 rounded-lg border px-2.5 text-xs font-semibold"
              style={FILTER_SELECT_STYLE}
            >
              <option value="todas">{t("Todas as contas")}</option>
              <option value="sem_conta">{t("Sem conta vinculada")}</option>
              {contasBancarias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>

            {(statusFiltro !== "ativos" ||
              mesFiltro !== "todos" ||
              contaFiltro !== "todas" ||
              search.trim() !== "") && (
              <button
                type="button"
                onClick={() => {
                  setStatusFiltro("ativos");
                  setMesFiltro("todos");
                  setContaFiltro("todas");
                  setSearch("");
                }}
                className="h-8 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)]"
                style={FILTER_SELECT_STYLE}
              >
                {t("Limpar")}
              </button>
            )}
          </div>
        </div>
      )}

      {showForm && tab !== "vendas" && (
        <form
          onSubmit={(e) => void handleSaveLancamento(e)}
          className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-accent)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
              {editingId ? t("Editar Lançamento Financeiro") : t("Lançamento Financeiro / Boleto PDF")}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {editingId && editingOsLinked && (
                <span
                  className="rounded-md px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--crm-accent-soft)",
                    color: "var(--crm-accent)",
                  }}
                >
                  {t("Vinculado à O.S. — alterações serão sincronizadas no caixa da O.S.")}
                </span>
              )}
              {pdfNotice && (
                <span
                  className="rounded-md px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--crm-amber-soft)",
                    color: "var(--crm-amber-fg)",
                  }}
                >
                  {pdfNotice}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-6">
            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Tipo")}
              <select
                value={form.tipo}
                onChange={(e) =>
                  setForm({ ...form, tipo: e.target.value as "pagar" | "receber" })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              >
                <option value="pagar">{t("Conta a Pagar")}</option>
                <option value="receber">{t("Conta a Receber")}</option>
              </select>
            </label>
            <label className="text-xs font-semibold sm:col-span-2" style={{ color: "var(--crm-text-muted)" }}>
              {t("Descrição")}
              <input
                required
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              />
            </label>
            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Cedente / Cliente")}
              <input
                value={form.entidade_nome}
                onChange={(e) => setForm({ ...form, entidade_nome: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              />
            </label>
            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Valor Bruto (R$)")}
              <NumericInput
                min={0.01}
                decimals={2}
                value={form.valor_bruto}
                onValueChange={(v) => setForm({ ...form, valor_bruto: v })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-right font-mono text-[13px] font-bold"
                style={FORM_FIELD_STYLE}
              />
            </label>
            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Vencimento")}
              <input
                type="date"
                value={form.data_vencimento}
                onChange={(e) => setForm({ ...form, data_vencimento: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={FORM_FIELD_STYLE}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-6">
            <label className="text-xs font-semibold sm:col-span-2" style={{ color: "var(--crm-text-muted)" }}>
              {t("Conta Bancária / Caixa")}
              <select
                value={form.conta_id}
                onChange={(e) => setForm({ ...form, conta_id: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              >
                <option value="">{t("— Sem conta vinculada —")}</option>
                {contasBancarias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo ? `${c.codigo} — ` : ""}
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold sm:col-span-2" style={{ color: "var(--crm-text-muted)" }}>
              {t("Plano de Contas / Categoria")}
              <select
                value={form.plano_conta_id}
                onChange={(e) => setForm({ ...form, plano_conta_id: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              >
                <option value="">{t("— Categoria padrão —")}</option>
                {planoContasList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} — {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Forma de Pagamento")}
              <select
                value={form.forma_pagamento}
                onChange={(e) => setForm({ ...form, forma_pagamento: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              >
                <option value="Pix">Pix</option>
                <option value="Boleto">Boleto</option>
                <option value="Transferência">Transferência / TED</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Débito">Débito</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </label>

            <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Taxa Operadora (%)")}
              <NumericInput
                min={0}
                max={50}
                decimals={2}
                value={form.taxa_pct}
                onValueChange={(v) => setForm({ ...form, taxa_pct: v })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-right font-mono text-[13px]"
                style={FORM_FIELD_STYLE}
              />
              {form.taxa_pct > 0 && form.valor_bruto > 0 && (
                <span className="mt-1 block font-mono text-[11px] font-bold" style={{ color: "var(--crm-accent)" }}>
                  {t("Líquido")}: {formatBRL(formValorLiquidoPreview)}
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-6">
            {!editingId && (
              <>
                <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Parcelas")}
                  <select
                    value={form.parcelas}
                    onChange={(e) => setForm({ ...form, parcelas: Number(e.target.value) || 1 })}
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                    style={FORM_FIELD_STYLE}
                  >
                    {Array.from({ length: 24 }, (_, idx) => idx + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? t("À vista (1x)") : `${n}x mensais`}
                      </option>
                    ))}
                  </select>
                  {form.parcelas > 1 && form.valor_bruto > 0 && (
                    <span className="mt-1 block font-mono text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                      {form.parcelas}× de {formatBRL(round2(form.valor_bruto / form.parcelas))}
                    </span>
                  )}
                </label>

                <label className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Situação Inicial")}
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as "pendente" | "pago" })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                    style={FORM_FIELD_STYLE}
                  >
                    <option value="pendente">{t("Pendente (Em Aberto)")}</option>
                    <option value="pago">
                      {form.parcelas > 1 ? t("1ª Parcela Já Paga") : t("Já Pago / Liquidado")}
                    </option>
                  </select>
                </label>
              </>
            )}

            <label
              className={`text-xs font-semibold ${editingId ? "sm:col-span-6" : "sm:col-span-4"}`}
              style={{ color: "var(--crm-text-muted)" }}
            >
              {t("Observações")}
              <input
                value={form.observacoes}
                onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                placeholder={t("NF, centro de custo, detalhes do acordo...")}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={FORM_FIELD_STYLE}
              />
            </label>
          </div>

          {form.linha_digitavel && (
            <div
              className="rounded-xl border px-3.5 py-2 font-mono text-xs"
              style={{
                borderColor: "var(--crm-border)",
                backgroundColor: "var(--crm-surface-muted)",
              }}
            >
              <strong>{t("Linha Digitável Lida")}:</strong> {form.linha_digitavel}{" "}
              {form.banco_nome ? `(${form.banco_nome})` : ""}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setEditingOsLinked(false);
              }}
              className="h-9 rounded-xl border px-3.5 text-xs font-semibold sm:text-sm"
              style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-text)" }}
            >
              {t("Cancelar")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 disabled:opacity-60 sm:text-sm"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              {editingId ? t("Salvar Alterações") : t("Gravar Título")}
            </button>
          </div>
        </form>
      )}

      {/* ABA 4: DOCUMENTOS FISCAIS & BOLETOS */}
      {tab === "documentos" && (
        <div
          className="overflow-hidden rounded-xl border shadow-xs"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {documentos.length === 0 ? (
            <div className="p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
              {t(
                "Nenhuma NF-e, NFS-e ou Boleto emitido ainda. Emita direto na baixa da O.S. ou nos títulos a receber.",
              )}
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
                  >
                    <th className="px-4 py-3">{t("Documento")}</th>
                    <th className="px-4 py-3">{t("Cliente")}</th>
                    <th className="px-4 py-3">{t("Provedor / Amb.")}</th>
                    <th className="px-4 py-3 text-right">{t("Valor")}</th>
                    <th className="px-4 py-3 text-right">{t("Imprimir / DANFE")}</th>
                  </tr>
                </thead>
                <tbody>
                  {documentos.map((doc) => (
                    <tr
                      key={doc.id}
                      className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                      style={{ borderColor: "var(--crm-border)" }}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-bold uppercase">
                        {doc.tipo_documento} #{doc.numero} {doc.os_codigo ? `• ${doc.os_codigo}` : ""}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{doc.cliente_nome}</div>
                        {doc.cliente_documento && (
                          <div className="mt-0.5 font-mono text-xs" style={{ color: "var(--crm-text-muted)" }}>
                            {doc.cliente_documento}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        {doc.provedor} ({doc.ambiente})
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold">
                        {formatBRL(doc.valor_total)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setModalDoc(doc)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85"
                          style={{
                            borderColor: "var(--crm-accent)",
                            color: "var(--crm-accent)",
                          }}
                        >
                          <Printer className="h-3.5 w-3.5" /> {t("Visualizar A4")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ABA 3: FLUXO DE CAIXA & MINI DRE */}
      {tab === "fluxo" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div
              className="rounded-xl border p-4 shadow-xs sm:p-5"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border)",
              }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                {t("Entradas Liquidadas (Líquido)")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums" style={{ color: "var(--crm-accent)" }}>
                {formatBRL(metrics.receberPago)}
              </div>
              {metrics.receberPagoBruto > metrics.receberPago && (
                <div className="mt-1 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Bruto")}: {formatBRL(metrics.receberPagoBruto)}
                </div>
              )}
            </div>
            <div
              className="rounded-xl border p-4 shadow-xs sm:p-5"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border)",
              }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                {t("Saídas Liquidadas")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums" style={{ color: "var(--crm-coral-fg)" }}>
                {formatBRL(metrics.pagarPago)}
              </div>
            </div>
            <div
              className="rounded-xl border p-4 shadow-xs sm:p-5"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-accent)",
              }}
            >
              <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                {t("Saldo Projetado (Inicial + Realizado + Aberto)")}
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                {formatBRL(metrics.saldoProjetado)}
              </div>
              {metrics.saldoInicialContas !== 0 && (
                <div className="mt-1 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Parte de saldo inicial")}: {formatBRL(metrics.saldoInicialContas)}
                </div>
              )}
            </div>
          </div>

          {/* Mini DRE Gerencial (Bloco 4) */}
          <div
            className="rounded-xl border p-4 shadow-xs sm:p-5"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--crm-border)" }}>
              <div>
                <h3 className="text-sm font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
                  {t("Mini DRE Gerencial")}
                  {mesFiltro !== "todos" ? ` • ${mesFiltro.split("-").reverse().join("/")}` : ""}
                </h3>
                <p className="text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Resumo de receitas, taxas, custos diretos e despesas fixas pelo Plano de Contas")}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border p-0.5" style={{ borderColor: "var(--crm-border)" }}>
                <button
                  type="button"
                  onClick={() => setDreRegime("caixa")}
                  className="rounded-md px-2.5 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: dreRegime === "caixa" ? "var(--crm-accent)" : "transparent",
                    color: dreRegime === "caixa" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                  }}
                >
                  {t("Caixa (Liquidados)")}
                </button>
                <button
                  type="button"
                  onClick={() => setDreRegime("competencia")}
                  className="rounded-md px-2.5 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: dreRegime === "competencia" ? "var(--crm-accent)" : "transparent",
                    color: dreRegime === "competencia" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                  }}
                >
                  {t("Competência (Previsto + Pago)")}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between py-1">
                  <span className="font-semibold">(+) {t("Receita Bruta")}</span>
                  <span className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
                    {formatBRL(miniDre.receitaBruta)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  <span>(-) {t("Taxas de Cartão / Operadoras")}</span>
                  <span className="font-mono">-{formatBRL(miniDre.taxasOperadoras)}</span>
                </div>
                <div
                  className="flex items-center justify-between border-t py-1.5 font-semibold"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  <span>(=) {t("Receita Líquida")}</span>
                  <span className="font-mono font-bold">{formatBRL(miniDre.receitaLiquida)}</span>
                </div>
                <div className="flex items-center justify-between py-1 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  <span>(-) {t("Custos Diretos (Compras / Insumos)")}</span>
                  <span className="font-mono" style={{ color: "var(--crm-coral-fg)" }}>
                    -{formatBRL(miniDre.custosDiretos)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  <span>(-) {t("Despesas Variáveis")}</span>
                  <span className="font-mono" style={{ color: "var(--crm-coral-fg)" }}>
                    -{formatBRL(miniDre.despesasVariaveis)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between border-t py-1.5 font-semibold"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  <span>
                    (=) {t("Margem de Contribuição")} ({miniDre.margemContribuicaoPct.toFixed(1).replace(".", ",")}%)
                  </span>
                  <span className="font-mono font-bold">{formatBRL(miniDre.margemContribuicao)}</span>
                </div>
                <div className="flex items-center justify-between py-1 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  <span>(-) {t("Despesas Fixas / RKW")}</span>
                  <span className="font-mono" style={{ color: "var(--crm-coral-fg)" }}>
                    -{formatBRL(miniDre.despesasFixas)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between rounded-lg border px-3 py-2 font-bold"
                  style={{
                    borderColor:
                      miniDre.resultadoLiquido >= 0 ? "var(--crm-accent)" : "var(--crm-coral-fg)",
                    backgroundColor: "var(--crm-surface-muted)",
                  }}
                >
                  <span>
                    (=) {t("Resultado Líquido")} ({miniDre.margemLiquidaPct.toFixed(1).replace(".", ",")}%)
                  </span>
                  <span
                    className="font-mono text-sm font-extrabold"
                    style={{
                      color:
                        miniDre.resultadoLiquido >= 0 ? "var(--crm-accent)" : "var(--crm-coral-fg)",
                    }}
                  >
                    {formatBRL(miniDre.resultadoLiquido)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Principais Categorias")} ({miniDre.totalLancamentosConsiderados}{" "}
                  {t("lançamento(s)")})
                </div>
                {miniDre.linhasPorCategoria.length === 0 ? (
                  <p className="py-6 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
                    {t("Sem movimentações neste filtro para compor a DRE.")}
                  </p>
                ) : (
                  <div className="max-h-[230px] space-y-1.5 overflow-y-auto pr-1">
                    {miniDre.linhasPorCategoria.slice(0, 10).map((linha) => (
                      <div
                        key={`${linha.grupo}-${linha.categoria}`}
                        className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold" style={{ color: "var(--crm-text)" }}>
                            {linha.categoria}
                          </span>
                          <span className="ml-1.5 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                            ({linha.quantidade})
                          </span>
                        </div>
                        <span
                          className="ml-2 shrink-0 font-mono font-bold"
                          style={{
                            color:
                              linha.grupo === "receita"
                                ? "var(--crm-accent)"
                                : "var(--crm-coral-fg)",
                          }}
                        >
                          {linha.grupo === "receita"
                            ? `+${formatBRL(linha.total)}`
                            : `-${formatBRL(linha.total)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="overflow-hidden rounded-xl border shadow-xs"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            {fluxoTimeline.length === 0 && saldoInicialFluxo === 0 ? (
              <div className="p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
                {t("Nenhum lançamento financeiro no fluxo de caixa.")}
              </div>
            ) : (
              <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <tr
                      className="border-b text-[11px] font-semibold uppercase tracking-wider"
                      style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
                    >
                      <th className="px-4 py-3">{t("Data Efetiva")}</th>
                      <th className="px-4 py-3">{t("Descrição")}</th>
                      <th className="px-4 py-3">{t("Status")}</th>
                      <th className="px-4 py-3 text-right">{t("Movimento")}</th>
                      <th className="px-4 py-3 text-right">{t("Saldo Acum.")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saldoInicialFluxo !== 0 && (
                      <tr
                        className="border-t font-semibold"
                        style={{
                          borderColor: "var(--crm-border)",
                          backgroundColor: "var(--crm-surface-muted)",
                        }}
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">—</td>
                        <td className="px-4 py-2.5 text-xs">{t("Saldo Inicial das Contas Bancárias")}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs">{t("Abertura")}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs">
                          {formatBRL(saldoInicialFluxo)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs font-extrabold">
                          {formatBRL(saldoInicialFluxo)}
                        </td>
                      </tr>
                    )}
                    {fluxoTimeline.map(({ item, dataEfetiva, delta, saldoAcumulado }) => (
                      <tr
                        key={item.id}
                        className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono">
                          {new Date(`${dataEfetiva}T12:00:00`).toLocaleDateString(locale)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          <span>{item.descricao}</span>
                          {item.os_id && item.os_codigo && (
                            <button
                              type="button"
                              onClick={() => focusOrOpenProducaoOs(item.os_id!, item.os_codigo!)}
                              className="ml-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold transition hover:underline"
                              style={{
                                backgroundColor: "var(--crm-accent-soft)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              {item.os_codigo}
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs">
                          {item.status === "pago" ? t("Liquidado") : t("Previsto / Aberto")}
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold"
                          style={{
                            color: delta >= 0 ? "var(--crm-accent)" : "var(--crm-coral-fg)",
                          }}
                        >
                          {delta >= 0 ? `+${formatBRL(delta)}` : formatBRL(delta)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-extrabold">
                          {formatBRL(saldoAcumulado)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABAS 1 & 2: CONTAS A PAGAR / CONTAS A RECEBER */}
      {(tab === "pagar" || tab === "receber") && (
        <div
          className="overflow-hidden rounded-xl border shadow-xs"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          {visibleLancamentos.length === 0 ? (
            <div className="p-10 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
              {loading
                ? t("Carregando lançamentos financeiros...")
                : t("Nenhum lançamento financeiro encontrado. Importe um boleto em PDF ou crie uma O.S.")}
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
                  >
                    <th className="px-4 py-3">{t("Vencimento / Alerta")}</th>
                    <th className="px-4 py-3">{t("Tipo")}</th>
                    <th className="px-4 py-3">{t("Descrição & Origem")}</th>
                    <th className="px-4 py-3 text-right">{t("Valor")}</th>
                    <th className="px-4 py-3 text-right">{t("Baixa & Emissão Fiscal")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleLancamentos.map((l) => {
                    const venc = formatVencLabel(l);
                    return (
                      <tr
                        key={l.id}
                        className="border-t transition-colors hover:bg-[var(--crm-surface-muted)]/50"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-mono font-bold">
                            {new Date(`${l.data_vencimento.slice(0, 10)}T12:00:00`).toLocaleDateString(
                              locale,
                            )}
                          </div>
                          <span
                            className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor:
                                venc.nivel === "vencido"
                                  ? "var(--crm-coral-soft)"
                                  : venc.nivel === "vence_hoje" || venc.nivel === "proximo"
                                    ? "var(--crm-amber-soft)"
                                    : venc.nivel === "pago"
                                      ? "var(--crm-accent-soft)"
                                      : "var(--crm-surface-muted)",
                              color:
                                venc.nivel === "vencido"
                                  ? "var(--crm-coral-fg)"
                                  : venc.nivel === "vence_hoje" || venc.nivel === "proximo"
                                    ? "var(--crm-amber-fg)"
                                    : venc.nivel === "pago"
                                      ? "var(--crm-accent)"
                                      : "var(--crm-text-muted)",
                            }}
                          >
                            {venc.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
                            style={{
                              backgroundColor:
                                l.tipo === "receber"
                                  ? "var(--crm-accent-soft)"
                                  : "var(--crm-coral-soft)",
                              color:
                                l.tipo === "receber"
                                  ? "var(--crm-accent)"
                                  : "var(--crm-coral-fg)",
                            }}
                          >
                            {l.tipo === "receber" ? t("Receber") : t("Pagar")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                            <span>{l.descricao}</span>
                            {l.os_codigo &&
                              (l.os_id ? (
                                <button
                                  type="button"
                                  onClick={() => focusOrOpenProducaoOs(l.os_id!, l.os_codigo!)}
                                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold transition hover:underline"
                                  style={{
                                    backgroundColor: "var(--crm-accent-soft)",
                                    color: "var(--crm-accent)",
                                  }}
                                  title={t("Abrir Ordem de Serviço")}
                                >
                                  {l.os_codigo}
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              ) : (
                                <span className="font-mono text-xs text-[var(--crm-text-muted)]">
                                  • {l.os_codigo}
                                </span>
                              ))}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                            <span>
                              {l.entidade_nome ?? l.categoria}
                              {l.forma_pagamento ? ` • ${l.forma_pagamento}` : ""}
                              {l.pdf_nome_arquivo ? ` • PDF: ${l.pdf_nome_arquivo}` : ""}
                            </span>
                            {l.conta_id && contasBancarias.find((c) => c.id === l.conta_id) && (
                              <span className="rounded-md bg-[var(--crm-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold">
                                {contasBancarias.find((c) => c.id === l.conta_id)?.nome}
                              </span>
                            )}
                            {l.conciliado && (
                              <span
                                className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: "var(--crm-accent-soft)",
                                  color: "var(--crm-accent)",
                                }}
                              >
                                ✓ {t("Conciliado")}
                              </span>
                            )}
                          </div>
                          {l.observacoes && (
                            <div className="mt-0.5 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                              {l.observacoes}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono">
                          {l.tipo === "receber" && l.taxa_pct > 0 ? (
                            <div>
                              <div className="text-sm font-bold">{formatBRL(l.valor_liquido)}</div>
                              <div className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                                {t("Bruto")} {formatBRL(l.valor_bruto)} (-
                                {l.taxa_pct.toFixed(2).replace(".", ",")}%)
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="text-sm font-bold">{formatBRL(l.valor_bruto)}</div>
                              {l.taxa_pct > 0 && (
                                <div className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                                  {t("Líq.")} {formatBRL(l.valor_liquido)} (-
                                  {l.taxa_pct.toFixed(2).replace(".", ",")}%)
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {l.status === "pendente" ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleBaixa(l, "mark_paid")}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition hover:brightness-95 disabled:opacity-50"
                                style={{
                                  backgroundColor: "var(--crm-accent)",
                                  color: "var(--crm-accent-fg)",
                                }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> {t("Dar Baixa")}
                              </button>
                            ) : l.status === "pago" ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleBaixa(l, "mark_pending")}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                                style={{ borderColor: "var(--crm-border-strong)" }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> {t("Estornar")}
                              </button>
                            ) : null}

                            {l.tipo === "receber" && (
                              <>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    void executeEmitirDoc({ lancamento: l, tipoDoc: "nfe" })
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                                  style={{ borderColor: "var(--crm-border-strong)" }}
                                >
                                  <FileText className="h-3.5 w-3.5" /> NF-e
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    void executeEmitirDoc({ lancamento: l, tipoDoc: "nfse" })
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                                  style={{ borderColor: "var(--crm-border-strong)" }}
                                >
                                  <FileText className="h-3.5 w-3.5" /> NFS-e
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    void executeEmitirDoc({ lancamento: l, tipoDoc: "boleto" })
                                  }
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                                  style={{ borderColor: "var(--crm-border-strong)" }}
                                >
                                  <Receipt className="h-3.5 w-3.5" /> {t("Boleto")}
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleToggleConciliar(l)}
                              title={l.conciliado ? t("Remover conciliação") : t("Conciliar com extrato")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                              style={{
                                borderColor: l.conciliado
                                  ? "var(--crm-accent)"
                                  : "var(--crm-border-strong)",
                                color: l.conciliado ? "var(--crm-accent)" : undefined,
                              }}
                            >
                              <CheckCheck className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleOpenEdit(l)}
                              title={t("Editar lançamento")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:border-[var(--crm-accent)] disabled:opacity-50"
                              style={{ borderColor: "var(--crm-border-strong)" }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDeleteLancamento(l)}
                              title={t("Excluir lançamento")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:border-red-500 hover:text-red-500 disabled:opacity-50"
                              style={{ borderColor: "var(--crm-border-strong)" }}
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

      {/* ABA 5: VENDAS (Métricas comerciais do CRM preservadas via calcularMetricasFinanceiras) */}
      {tab === "vendas" && (
        <div className="flex flex-col gap-6 pt-1">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  {t("Desempenho Comercial & Projeção de Vendas")}
                </h2>
                <span className="inline-flex items-center rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success-fg ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-400">
                  {t("Tempo Real")}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {orgName
                  ? `${t("Faturamento comercial, comparativo entre meses e projeções de")} ${orgName}`
                  : t("Faturamento, comparativo entre meses e projeções de receita.")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                value={periodoFiltro}
                onValueChange={(val) => setPeriodoFiltro(val as PeriodoFiltroVendas)}
              >
                <SelectTrigger className="h-9 w-[190px] rounded-xl text-xs font-semibold sm:text-sm">
                  <SelectValue placeholder={t("Selecione o período")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mes_atual">{t("Mês Atual")}</SelectItem>
                  <SelectItem value="ultimos_3_meses">{t("Últimos 3 Meses")}</SelectItem>
                  <SelectItem value="ultimos_6_meses">{t("Últimos 6 Meses")}</SelectItem>
                  <SelectItem value="ano_atual">{t("Ano Atual")}</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="sm"
                onClick={atualizarMetricasVendas}
                disabled={recarregandoVendas}
                className="h-9 cursor-pointer gap-1.5 rounded-xl px-3.5 text-xs font-semibold sm:text-sm"
              >
                <ArrowClockwise
                  size={15}
                  className={recarregandoVendas ? "animate-spin" : ""}
                />
                {t("Atualizar")}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <TremorKpiCard
              title={`${t("Faturado")} (${t(metricas.rotuloPeriodo)})`}
              value={formatBRL(metricas.faturamentoMesAtualCents / 100)}
              tone="positive"
              icon={<PhosphorCheckCircle size={18} weight="fill" className="text-success-fg" />}
              badge={
                metricas.variacaoMoMPercent >= 0 ? (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-success-fg">
                    <TrendUp size={13} weight="bold" className="mr-0.5" />+
                    {metricas.variacaoMoMPercent}%
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-error-fg dark:text-red-400">
                    <TrendDown size={13} weight="bold" className="mr-0.5" />
                    {metricas.variacaoMoMPercent}%
                  </span>
                )
              }
              subtitle={`${metricas.pedidosFechadosMesAtualCount} ${t("pedidos concluídos no período")}`}
            />

            <TremorKpiCard
              title={t("Em Produção")}
              value={formatBRL(metricas.emProducaoCents / 100)}
              tone="accent"
              icon={<PhosphorPackage size={18} weight="fill" className="text-primary" />}
              subtitle={`${metricas.emProducaoCount} ${t("ordens de serviço ativas")}`}
            />

            <TremorKpiCard
              title={t("Orçamentos Abertos")}
              value={formatBRL(metricas.propostasAbertasCents / 100)}
              icon={<FileText className="h-4 w-4 text-warning-fg dark:text-amber-400" />}
              subtitle={`${metricas.propostasAbertasCount} ${t("propostas em negociação")}`}
            />

            <TremorKpiCard
              title={t("Ticket Médio")}
              value={formatBRL(metricas.ticketMedioCents / 100)}
              icon={<CurrencyDollar size={18} weight="fill" className="text-muted-foreground" />}
              subtitle={t("Média por pedido fechado")}
            />

            <TremorKpiCard
              title={t("Projeção Próx. Mês")}
              value={formatBRL(metricas.projecaoProximoMesCents / 100)}
              icon={<ChartLineUp size={18} weight="fill" className="text-primary" />}
              subtitle={`${t("Conservador")}: ${formatBRL(metricas.projecaoConservadoraCents / 100)}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="rounded-xl shadow-xs">
              <CardHeader>
                <CardTitle className="text-base font-bold">
                  {t("Comparativo de Faturamento Mensal")} ({t(metricas.rotuloPeriodo)})
                </CardTitle>
                <CardDescription className="text-[13px]">
                  {t("Evolução do faturamento concluído vs ordens em produção e metas")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dadosGraficoMensal}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid {...TREMOR_GRID_PROPS} />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={TREMOR_AXIS_TICK} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={TREMOR_AXIS_TICK}
                        tickFormatter={(v) =>
                          `R$ ${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`
                        }
                      />
                      <Tooltip
                        formatter={(val) => [formatBRL(Number(val ?? 0)), ""]}
                        contentStyle={TREMOR_TOOLTIP_STYLE}
                      />
                      <Legend
                        iconType="circle"
                        wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                      />
                      <Bar
                        dataKey="faturado"
                        name={t("Faturado (R$)")}
                        fill={TREMOR_CHART_COLORS.navy}
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="producao"
                        name={t("Em Produção (R$)")}
                        fill={TREMOR_CHART_COLORS.steel}
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl shadow-xs">
              <CardHeader>
                <CardTitle className="text-base font-bold">
                  {t("Curva de Ritmo Diário no Mês Atual")}
                </CardTitle>
                <CardDescription className="text-[13px]">
                  {t("Faturamento acumulado dia a dia vs ritmo projetado para o mês")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={dadosGraficoDiario}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="corFaturamento" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={TREMOR_CHART_COLORS.navy} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={TREMOR_CHART_COLORS.navy} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid {...TREMOR_GRID_PROPS} />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={TREMOR_AXIS_TICK} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={TREMOR_AXIS_TICK}
                        tickFormatter={(v) =>
                          `R$ ${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`
                        }
                      />
                      <Tooltip
                        formatter={(val) => [formatBRL(Number(val ?? 0)), ""]}
                        contentStyle={TREMOR_TOOLTIP_STYLE}
                      />
                      <Legend
                        iconType="circle"
                        wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="acumulado"
                        name={t("Acumulado (R$)")}
                        stroke={TREMOR_CHART_COLORS.navy}
                        strokeWidth={2.25}
                        fillOpacity={1}
                        fill="url(#corFaturamento)"
                      />
                      <Line
                        type="monotone"
                        dataKey="projecao"
                        name={t("Ritmo Projetado (R$)")}
                        stroke={TREMOR_CHART_COLORS.slate}
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="rounded-xl shadow-xs lg:col-span-1">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ChartLineUp
                    size={20}
                    weight="bold"
                    className="text-primary"
                  />
                  <CardTitle className="text-base font-bold">
                    {t("Projeção para o Próximo Mês")}
                  </CardTitle>
                </div>
                <CardDescription className="text-[13px]">
                  {t(
                    "Estimativa baseada no ritmo diário de produção e conversão de orçamentos",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-border bg-muted/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                      <ShieldCheck size={16} weight="fill" className="text-muted-foreground" />
                      {t("Cenário Conservador")}
                    </span>
                    <span className="text-sm font-bold text-foreground tabular-nums">
                      {formatBRL(metricas.projecaoConservadoraCents / 100)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t(
                      "Considera apenas a carteira recorrente e base fixa histórica sem novos orçamentos.",
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-primary/50 bg-primary/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                      <Scales
                        size={16}
                        weight="fill"
                        className="text-primary"
                      />
                      {t("Cenário Realista (Recomendado)")}
                    </span>
                    <span className="text-base font-bold text-primary tabular-nums">
                      {formatBRL(metricas.projecaoProximoMesCents / 100)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t(
                      "Run-rate da fábrica mantido + conversão média de 35% das propostas em aberto.",
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                      <RocketLaunch
                        size={16}
                        weight="fill"
                        className="text-success-fg"
                      />
                      {t("Cenário Otimista")}
                    </span>
                    <span className="text-sm font-bold text-success-fg tabular-nums">
                      {formatBRL(metricas.projecaoOtimistaCents / 100)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t(
                      "Capacidade plena de produção + conversão agressiva de 65% dos orçamentos.",
                    )}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl shadow-xs lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Tag size={20} weight="bold" className="text-primary" />
                  <CardTitle className="text-base font-bold">
                    {t("Faturamento por Tipo de Material")}
                  </CardTitle>
                </div>
                <CardDescription className="text-[13px]">
                  {t(
                    "Participação de cada tipo de serviço gráfico na receita total da gráfica",
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {metricas.categoriasMaterial.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t("Nenhum dado categorizado disponível ainda.")}
                    </p>
                  ) : (
                    metricas.categoriasMaterial.map((cat, index) => {
                      const coresBarra = [
                        "bg-blue-700",
                        "bg-sky-600",
                        "bg-slate-600",
                        "bg-teal-700",
                        "bg-amber-600",
                        "bg-slate-400",
                      ];
                      const cor = coresBarra[index % coresBarra.length] ?? "bg-primary";

                      return (
                        <div key={cat.nome} className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-medium">
                            <span className="flex items-center gap-2 font-bold text-foreground">
                              <span
                                className={`inline-block h-2.5 w-2.5 rounded-full ${cor}`}
                              />
                              {cat.nome}
                              <span className="text-xs font-normal text-muted-foreground">
                                ({cat.quantidade}{" "}
                                {cat.quantidade === 1 ? t("pedido") : t("pedidos")})
                              </span>
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-muted-foreground">
                                {cat.percentual}%
                              </span>
                              <span className="font-mono font-bold text-foreground">
                                {formatBRL(cat.totalCents / 100)}
                              </span>
                            </div>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full ${cor}`}
                              style={{ width: `${Math.max(2, cat.percentual)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-xl shadow-xs">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                {t("Maiores Pedidos e Ordens de Serviço")}
              </CardTitle>
              <CardDescription className="text-[13px]">
                {t(
                  "Pedidos com maior impacto na receita da gráfica identificados pelo agente e pelo CRM",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="w-[140px] px-4 py-3 text-[11px] font-semibold uppercase tracking-wider">
                        {t("Orçamento / OS")}
                      </TableHead>
                      <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider">
                        {t("Cliente / Contato")}
                      </TableHead>
                      <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider">
                        {t("Itens do Pedido")}
                      </TableHead>
                      <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider">
                        {t("Etapa Atual")}
                      </TableHead>
                      <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider">
                        {t("Previsão")}
                      </TableHead>
                      <TableHead className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider">
                        {t("Valor Total")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {metricas.maioresPedidos.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="h-24 text-center text-sm text-muted-foreground"
                        >
                          {t("Nenhum pedido com valor registrado.")}
                        </TableCell>
                      </TableRow>
                    ) : (
                      metricas.maioresPedidos.map((pedido) => {
                        const cf = pedido.custom_fields ?? {};
                        const numeroOrc =
                          (cf["numero_orcamento"] as string) ||
                          pedido.title.match(/#\d+/)?.[0] ||
                          `#${pedido.id.slice(0, 6)}`;
                        const itensTxt =
                          (cf["itens"] as string) ||
                          pedido.title.replace(/#\d+\s*/, "");
                        const valorFormatado = pedido.value_cents
                          ? formatBRL(pedido.value_cents / 100)
                          : formatBRL(0);

                        return (
                          <TableRow key={pedido.id} className="hover:bg-muted/30">
                            <TableCell className="whitespace-nowrap px-4 py-3 font-mono text-[13px] font-bold text-foreground">
                              {numeroOrc}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-[13px]">
                              <div className="font-semibold text-foreground">
                                {pedido.contact_name || t("Cliente WhatsApp")}
                              </div>
                              {pedido.contact_phone && (
                                <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                                  {pedido.contact_phone}
                                </div>
                              )}
                            </TableCell>
                            <TableCell
                              className="max-w-[280px] truncate px-4 py-3 text-[13px] text-foreground"
                              title={itensTxt}
                            >
                              {itensTxt}
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-4 py-3 text-[13px]">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  pedido.is_won
                                    ? "bg-success-bg text-success-fg ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : pedido.is_producao
                                      ? "bg-info-bg text-info-fg ring-1 ring-inset ring-blue-600/20 dark:bg-blue-950/40 dark:text-blue-300"
                                      : "bg-warning-bg text-warning-fg ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-300"
                                }`}
                              >
                                {pedido.stage_name || t("Em aberto")}
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-4 py-3 font-mono text-[13px] text-muted-foreground">
                              {pedido.expected_close_date ? (
                                <span className="flex items-center gap-1.5 font-medium text-foreground">
                                  <CalendarCheck
                                    size={15}
                                    className="text-muted-foreground"
                                  />
                                  {new Date(
                                    `${pedido.expected_close_date.slice(0, 10)}T12:00:00`,
                                  ).toLocaleDateString(locale)}
                                </span>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-4 py-3 text-right font-mono text-[13px] font-bold text-foreground">
                              {valorFormatado}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <FinanceiroContasPlanoPanel
        refreshKey={estruturaRefreshKey}
        onChanged={() => void hydrate()}
      />

      <FiscalDocumentoA4Modal
        open={Boolean(modalDoc)}
        onClose={() => setModalDoc(null)}
        documento={modalDoc}
        empresa={empresaConfig}
      />

      <FiscalClienteLinkModal
        open={linkFiscalModal.open}
        instanceKey={linkFiscalModal.seq}
        details={linkFiscalModal.details}
        tipoDocumento={linkFiscalModal.pendingEmit?.tipoDoc ?? "nfe"}
        onClose={() =>
          setLinkFiscalModal((prev) => ({ ...prev, open: false, pendingEmit: null }))
        }
        onLinkedAndResume={async (linked) => {
          const pending = linkFiscalModal.pendingEmit;
          setLinkFiscalModal((prev) => ({ ...prev, open: false, pendingEmit: null }));
          if (!pending) return;
          await executeEmitirDoc({
            ...pending,
            contactIdOverride: linked.contactId,
            companyIdOverride: linked.companyId,
            nomeOverride: linked.razaoSocial,
            docOverride: linked.cpfCnpj,
          });
        }}
      />
    </div>
  );
}
