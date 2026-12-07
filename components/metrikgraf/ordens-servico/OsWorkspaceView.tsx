"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  FileText,
  Kanban,
  List,
  Lock,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  type ClienteFiscalPendenteDetails,
  FiscalClienteLinkModal,
} from "@/components/metrikgraf/fiscal/FiscalClienteLinkModal";
import {
  FiscalDocumentoA4Modal,
  type FiscalEmpresaCabecalho,
} from "@/components/metrikgraf/fiscal/FiscalDocumentoA4Modal";
import {
  OsImpositionSvgA4,
  OsMetalonSvgA4,
  OsStockCutSvgA4,
} from "@/components/metrikgraf/ordens-servico/OsImpositionSvgA4";
import type { OsPrintVia } from "@/components/metrikgraf/ordens-servico/OsPdfA4Modal";
import { OsDetalhesGePanel } from "@/components/metrikgraf/ordens-servico/OsDetalhesGePanel";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { PillNav, SpotlightCard } from "@/components/metrikgraf/ui/MotionPrimitives";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { formatBRL } from "@/lib/metrikgraf/format";
import {
  computeOsFinanceiro,
  MODALIDADES_ENTREGA_OPTIONS,
  OS_ARTE_META,
  OS_KANBAN_COLUMNS,
  type OrdemServicoRecord,
  type OsDocumentoFiscalResumo,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import type { DocumentoFiscalCobrancaRecord } from "@/lib/metrikgraf/validators/erpSuite";
import { onlyDigits } from "@/lib/metrikgraf/validators/comercial";
import type {
  OsEtapaKanban,
  OsStatusArte,
} from "@/lib/metrikgraf/validators/ordensServico";

type ViewMode = "quadro" | "lista";
type FinFilter = "todos" | "sem_sinal" | "parcial" | "quitado";
type InspectorTab = "caixa" | "producao" | "entrega";

const ETAPA_COL_LABELS: Record<OsEtapaKanban, string> = {
  aguardando_arte: "Aguard. Arte",
  aprovacao_cliente: "Aprovação Cliente",
  pre_impressao: "Pré-Impressão",
  impressao_corte: "Impressão / Corte",
  acabamento: "Acabamento",
  pronto: "Pronto",
  entregue: "Entregue",
} as const;

const ARTE_STATUS_LABELS: Record<OsStatusArte, string> = {
  pendente: "Arte Pend.",
  em_prova: "Em Prova",
  aprovada: "Arte OK",
} as const;

const FIN_SITUACAO_LABELS = {
  quitado: "Quitado",
  sinal_pago: "Sinal 50%",
  parcial: "Parcial",
  faturado: "Faturado",
  sem_sinal: "Sem Sinal",
} as const;

function formatShortPrazo(
  iso: string,
  locale: string,
  t: (k: string) => string,
): { label: string; isLate: boolean } {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return { label: "—", isLate: false };
  const now = new Date();
  const isSameDay =
    dt.getDate() === now.getDate() &&
    dt.getMonth() === now.getMonth() &&
    dt.getFullYear() === now.getFullYear();
  const hora = `${String(dt.getHours()).padStart(2, "0")}h`;
  if (isSameDay) {
    return { label: `${t("Hoje")} ${hora}`, isLate: dt.getTime() < now.getTime() };
  }
  const ddmm = dt.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" });
  return { label: ddmm, isLate: dt.getTime() < now.getTime() };
}

export function OsWorkspaceView({
  ordens,
  dbOnline,
  loading,
  selectedOsId,
  canSeeOsFinance = true,
  canEmitFiscal = true,
  canInactivateOs = true,
  canDeletePagamento = true,
  onSelectOs,
  onRefresh,
  onOpenNewOs,
  onMoveEtapa,
  onChangeArte,
  onToggleBloquearSemSinal,
  onToggleChecklist,
  onUpdateEntregaObs,
  onDismissAlertaPerdido,
  onOpenRegistrarPagamento,
  onDarBaixaPagamento,
  onDeletePagamento,
  onOpenPrintA4,
  onInactivateOs,
  onEmitirFiscal,
  onOpenDocumentoFiscal,
  empresaCabecalho,
}: {
  ordens: OrdemServicoRecord[];
  dbOnline: boolean;
  loading: boolean;
  selectedOsId: string | null;
  canSeeOsFinance?: boolean;
  canEmitFiscal?: boolean;
  canInactivateOs?: boolean;
  canDeletePagamento?: boolean;
  onSelectOs: (id: string) => void;
  onRefresh: () => void;
  onOpenNewOs: () => void;
  onMoveEtapa: (os: OrdemServicoRecord, nextEtapa: OsEtapaKanban) => void;
  onChangeArte: (os: OrdemServicoRecord, statusArte: OsStatusArte) => void;
  onToggleBloquearSemSinal: (os: OrdemServicoRecord, next: boolean) => void;
  onToggleChecklist: (os: OrdemServicoRecord, checkId: string) => void;
  onUpdateEntregaObs: (
    os: OrdemServicoRecord,
    patch: { modalidadeEntrega?: string; instrucoesTecnicas?: string },
  ) => void;
  onDismissAlertaPerdido?: (os: OrdemServicoRecord) => void;
  onOpenRegistrarPagamento: (os: OrdemServicoRecord) => void;
  onDarBaixaPagamento: (os: OrdemServicoRecord, pagamentoId: string) => void;
  onDeletePagamento: (os: OrdemServicoRecord, pagamentoId: string) => void;
  onOpenPrintA4: (os: OrdemServicoRecord, via: OsPrintVia) => void;
  onInactivateOs: (os: OrdemServicoRecord) => void;
  onEmitirFiscal?: (
    os: OrdemServicoRecord,
    tipoDoc: "nfe" | "nfse" | "boleto",
    valorBase: number,
  ) => Promise<void> | void;
  onOpenDocumentoFiscal?: (doc: OsDocumentoFiscalResumo) => Promise<void> | void;
  empresaCabecalho?: FiscalEmpresaCabecalho;
}) {
  const t = useT();
  const locale = useTagDeIdioma();
  const [viewMode, setViewMode] = useState<ViewMode>("quadro");
  const [searchQ, setSearchQ] = useState("");
  const [finFilter, setFinFilter] = useState<FinFilter>("todos");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("caixa");
  const [draggedOsId, setDraggedOsId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<OsEtapaKanban | null>(null);
  const [emittingDocType, setEmittingDocType] = useState<string | null>(null);
  const [emittedDocsByOs, setEmittedDocsByOs] = useState<
    Record<string, OsDocumentoFiscalResumo[]>
  >({});
  const [localModalDoc, setLocalModalDoc] =
    useState<DocumentoFiscalCobrancaRecord | null>(null);
  const [localFullDocsById, setLocalFullDocsById] = useState<
    Record<string, DocumentoFiscalCobrancaRecord>
  >({});
  const [localLinkFiscal, setLocalLinkFiscal] = useState<{
    open: boolean;
    seq: number;
    details: ClienteFiscalPendenteDetails | null;
    pending: {
      os: OrdemServicoRecord;
      tipoDoc: "nfe" | "nfse" | "boleto";
      valorBase: number;
    } | null;
  }>({ open: false, seq: 0, details: null, pending: null });

  const effectiveTab: InspectorTab =
    !canSeeOsFinance && inspectorTab === "caixa" ? "producao" : inspectorTab;

  const handleEmitirNaOs = async (
    os: OrdemServicoRecord,
    tipoDoc: "nfe" | "nfse" | "boleto",
    valorBase: number,
    contactIdOverride?: string | null,
    companyIdOverride?: string | null,
  ) => {
    if (onEmitirFiscal) {
      setEmittingDocType(tipoDoc);
      try {
        await onEmitirFiscal(os, tipoDoc, valorBase);
      } finally {
        setEmittingDocType(null);
      }
      return;
    }

    setEmittingDocType(tipoDoc);
    try {
      const { data: res } = await apiClient.post<{
        data: {
          documento?: DocumentoFiscalCobrancaRecord;
          avisoProvedor?: string | null;
        };
      }>("/api/v1/mg/fiscal/emitir", {
        tipo_documento: tipoDoc,
        cliente: os.cliente,
        contact_id: contactIdOverride ?? os.contactId ?? os.cliente.clienteId ?? null,
        ...(companyIdOverride ? { company_id: companyIdOverride } : {}),
        valor_total: Math.max(0.01, valorBase),
        data_vencimento: os.prazoEntrega.slice(0, 10),
        descricao_itens: `${os.quantidade} ${os.unidadeComercial} — ${os.tituloServico}`,
        os_id: os.id,
        os_codigo: os.codigoExibicao,
      });

      if (res?.documento) {
        const doc = res.documento;
        setLocalFullDocsById((prev) => ({ ...prev, [doc.id]: doc }));
        setEmittedDocsByOs((prev) => ({
          ...prev,
          [os.id]: [doc, ...(prev[os.id] ?? [])],
        }));
        setLocalModalDoc(doc);
      }
      if (res?.avisoProvedor) {
        toast.warning(res.avisoProvedor);
      } else {
        toast.success(`${tipoDoc.toUpperCase()} — ${os.codigoExibicao}`);
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 422 &&
        err.code === "mg_cliente_fiscal_obrigatorio"
      ) {
        const details = (err.details ?? {}) as ClienteFiscalPendenteDetails;
        setLocalLinkFiscal((prev) => ({
          open: true,
          seq: prev.seq + 1,
          details: {
            ...details,
            osId: details.osId ?? os.id,
            orcamentoId: details.orcamentoId ?? os.orcamentoId ?? null,
            clienteSnapshot: {
              ...(details.clienteSnapshot ?? {}),
              nomeRazao:
                details.clienteSnapshot?.nomeRazao ?? os.cliente.nomeRazao,
              cpfCnpj:
                details.clienteSnapshot?.cpfCnpj ?? os.cliente.cpfCnpj ?? null,
            },
          },
          pending: { os, tipoDoc, valorBase },
        }));
      } else {
        toast.error(extractMgApiError(err, t("Erro na emissão fiscal/boleto.")));
      }
    } finally {
      setEmittingDocType(null);
    }
  };

  const handleClickDocChip = async (
    doc: OsDocumentoFiscalResumo,
    fallbackOsId?: string,
  ) => {
    if (onOpenDocumentoFiscal) {
      await onOpenDocumentoFiscal(doc);
      return;
    }
    const cached = localFullDocsById[doc.id];
    if (cached) {
      setLocalModalDoc(cached);
      return;
    }
    try {
      const { data: res } = await apiClient.get<{
        data: { documentos: DocumentoFiscalCobrancaRecord[] };
      }>(`/api/v1/mg/fiscal/emitir?os_id=${encodeURIComponent(doc.os_id ?? fallbackOsId ?? "")}`);
      const found = res.documentos.find((d) => d.id === doc.id);
      if (found) {
        setLocalFullDocsById((prev) => ({ ...prev, [found.id]: found }));
        setLocalModalDoc(found);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar documento fiscal.")));
    }
  };

  const filteredOrdens = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return ordens.filter((os) => {
      if (!os.ativo) return false;
      const fin = computeOsFinanceiro(os);
      if (finFilter === "sem_sinal" && fin.situacao !== "sem_sinal") return false;
      if (finFilter === "parcial" && fin.situacao !== "parcial" && fin.situacao !== "sinal_pago") {
        return false;
      }
      if (finFilter === "quitado" && fin.situacao !== "quitado") return false;
      if (!q) return true;
      return `${os.codigoExibicao} ${os.orcamentoCodigo ?? ""} ${os.cliente.nomeRazao} ${os.tituloServico}`
        .toLowerCase()
        .includes(q);
    });
  }, [ordens, searchQ, finFilter]);

  const activeOs = useMemo(
    () =>
      filteredOrdens.find((o) => o.id === selectedOsId) ??
      ordens.find((o) => o.id === selectedOsId) ??
      filteredOrdens[0] ??
      ordens[0] ??
      null,
    [filteredOrdens, ordens, selectedOsId],
  );

  const activeFin = useMemo(() => (activeOs ? computeOsFinanceiro(activeOs) : null), [activeOs]);

  const activeDocsFiscais = useMemo(() => {
    if (!activeOs) return [];
    const persisted = activeOs.documentosFiscais ?? [];
    const sessionDocs = emittedDocsByOs[activeOs.id] ?? [];
    const seen = new Set(persisted.map((d) => d.id));
    return [...sessionDocs.filter((d) => !seen.has(d.id)), ...persisted];
  }, [activeOs, emittedDocsByOs]);

  const totalCarteiras = useMemo(() => {
    let receber = 0;
    let recebido = 0;
    for (const os of ordens.filter((o) => o.ativo)) {
      const f = computeOsFinanceiro(os);
      receber += f.saldoRestante;
      recebido += f.totalPagoBruto;
    }
    return {
      ativas: ordens.filter((o) => o.ativo && o.etapaKanban !== "entregue").length,
      receber,
      recebido,
    };
  }, [ordens]);

  const handleDropOnColumn = (colId: OsEtapaKanban) => {
    setDragOverCol(null);
    if (!draggedOsId) return;
    const target = ordens.find((o) => o.id === draggedOsId);
    setDraggedOsId(null);
    if (!target || target.etapaKanban === colId) return;
    onMoveEtapa(target, colId);
  };

  const handleOpenWhatsAppCliente = (os: OrdemServicoRecord) => {
    const digits = onlyDigits(os.cliente.telefoneSolicitante || os.cliente.telefoneEmpresa || "");
    const phone = digits.startsWith("55") ? digits : `55${digits}`;
    const fin = computeOsFinanceiro(os);
    const colLabel = t(ETAPA_COL_LABELS[os.etapaKanban]);
    const msg = [
      `Olá ${os.cliente.solicitanteNome || os.cliente.nomeRazao}!`,
      `Atualização da *${os.codigoExibicao}* — ${os.tituloServico}:`,
      `• Etapa atual: *${colLabel}*`,
      `• Total: ${formatBRL(fin.valorTotal)} | Pago: ${formatBRL(fin.totalPagoBruto)} | Saldo: ${formatBRL(fin.saldoRestante)}`,
    ].join("\n");
    const url =
      digits.length >= 10
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="mx-auto w-full max-w-[1620px] space-y-4">
      {/* Barra Superior: Status, Métricas, Alternância Lista/Quadro & + Nova O.S. */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: dbOnline ? "var(--crm-accent-soft)" : "var(--crm-amber-soft)",
              color: dbOnline ? "var(--crm-accent)" : "var(--crm-amber-fg)",
            }}
          >
            <Database className="h-3.5 w-3.5" />
            {loading
              ? t("Sincronizando...")
              : dbOnline
                ? t("Ordens de Serviço Ativas")
                : t("Modo Local")}
          </span>

          <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
            <strong>{totalCarteiras.ativas}</strong> {t("em produção")} • {t("Caixa:")}{" "}
            <strong style={{ color: "var(--crm-accent)" }}>{formatBRL(totalCarteiras.recebido)}</strong> •{" "}
            {t("A receber:")}{" "}
            <strong style={{ color: "var(--crm-coral-fg)" }}>{formatBRL(totalCarteiras.receber)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillNav<ViewMode>
            size="xs"
            ariaLabel={t("Alternar visualização Quadro ou Lista")}
            value={viewMode}
            onChange={setViewMode}
            items={[
              { id: "quadro", label: t("Quadro PCP"), icon: <Kanban className="h-3.5 w-3.5" /> },
              { id: "lista", label: t("Lista"), icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          <button
            type="button"
            onClick={onOpenNewOs}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold shadow-xs"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Nova O.S.")}
          </button>
        </div>
      </div>

      {/* Barra de Busca e Filtros Financeiros */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div
          className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border px-3 py-1.5"
          style={{
            borderColor: "var(--crm-border-strong)",
            backgroundColor: "var(--crm-surface-muted)",
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t("Buscar O.S., Ref. Orçamento, Cliente ou Serviço...")}
            className="w-full bg-transparent text-xs outline-hidden"
            style={{ color: "var(--crm-text)" }}
          />
        </div>

        <PillNav<FinFilter>
          size="xs"
          ariaLabel={t("Filtrar O.S. por situação financeira")}
          value={finFilter}
          onChange={setFinFilter}
          items={[
            { id: "todos", label: t("Todos") },
            { id: "sem_sinal", label: t("Sem Sinal") },
            { id: "parcial", label: t("Sinal / Parcial") },
            { id: "quitado", label: t("Quitados") },
          ]}
        />
      </div>

      {/* Workspace Principal: Quadro/Lista à Esquerda + Inspetor Detalhes & Caixa à Direita */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
        {viewMode === "quadro" ? (
          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-[1120px] gap-3">
              {OS_KANBAN_COLUMNS.map((col) => {
                const cards = filteredOrdens.filter((o) => o.etapaKanban === col.id);
                const isOver = dragOverCol === col.id;
                return (
                  <div
                    key={col.id}
                    data-etapa-col={col.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverCol !== col.id) setDragOverCol(col.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverCol === col.id) setDragOverCol(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnColumn(col.id);
                    }}
                    className="flex min-h-[460px] w-[220px] shrink-0 flex-col rounded-2xl border p-2.5 transition-colors duration-150"
                    style={{
                      backgroundColor: isOver
                        ? "var(--crm-accent-soft)"
                        : "var(--crm-surface-muted)",
                      borderColor: isOver ? "var(--crm-accent)" : "var(--crm-border)",
                    }}
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span
                        className="text-[10.5px] font-extrabold uppercase tracking-wider"
                        style={{ color: "var(--crm-text-muted)" }}
                      >
                        {t(ETAPA_COL_LABELS[col.id])}
                      </span>
                      <span
                        className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          color: "var(--crm-text-subtle)",
                        }}
                      >
                        {cards.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {cards.map((os) => {
                        const fin = computeOsFinanceiro(os);
                        const arte = OS_ARTE_META[os.statusArte];
                        const prazo = formatShortPrazo(os.prazoEntrega, locale, t);
                        const isSelected = activeOs?.id === os.id;
                        const machineLabel = os.snapshotProducao.planos[0]?.maquinaNome;

                        return (
                          <div
                            key={os.id}
                            draggable
                            onDragStart={() => setDraggedOsId(os.id)}
                            onDragEnd={() => {
                              setDraggedOsId(null);
                              setDragOverCol(null);
                            }}
                            onClick={() => onSelectOs(os.id)}
                            className="crm-hover-lift cursor-pointer rounded-xl border p-3 shadow-xs transition-[border-color,box-shadow] duration-150"
                            style={{
                              backgroundColor: "var(--crm-surface)",
                              borderColor: isSelected
                                ? "var(--crm-accent)"
                                : os.alertaNegocioPerdido
                                  ? "var(--crm-amber)"
                                  : "var(--crm-border)",
                              boxShadow: isSelected
                                ? "0 0 0 1px var(--crm-accent)"
                                : undefined,
                            }}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-xs font-extrabold">
                                {os.codigoExibicao}
                              </span>
                              <span
                                className="rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                                style={{ backgroundColor: fin.badgeBg, color: fin.badgeColor }}
                              >
                                {t(FIN_SITUACAO_LABELS[fin.situacao])}
                              </span>
                            </div>

                            {os.alertaNegocioPerdido && (
                              <div
                                className="mt-1.5 flex items-start gap-1 rounded-md border px-2 py-1 text-[10px] font-bold leading-tight"
                                style={{
                                  backgroundColor: "var(--crm-amber-soft)",
                                  borderColor: "var(--crm-amber)",
                                  color: "var(--crm-amber-fg)",
                                }}
                              >
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>
                                  {t("Negócio perdido no funil — confirmar cancelamento ou prosseguir")}
                                </span>
                              </div>
                            )}

                            <div className="mt-1.5 truncate text-xs font-bold">
                              {os.cliente.nomeRazao}
                            </div>

                            <div
                              className="mt-0.5 line-clamp-2 text-[11px] leading-snug"
                              style={{ color: "var(--crm-text-muted)" }}
                            >
                              {os.quantidade.toLocaleString("pt-BR")} {os.unidadeComercial} •{" "}
                              {os.tituloServico}
                            </div>

                            {machineLabel && (
                              <div
                                className="mt-0.5 truncate text-[10px]"
                                style={{ color: "var(--crm-text-subtle)" }}
                              >
                                {machineLabel}
                              </div>
                            )}

                            <div className="mt-2.5 flex items-center justify-between gap-1.5">
                              <span
                                className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                                style={{ backgroundColor: arte.bg, color: arte.color }}
                              >
                                {t(ARTE_STATUS_LABELS[os.statusArte])}
                              </span>

                              <span
                                className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold"
                                style={{
                                  color: prazo.isLate
                                    ? "var(--crm-coral-fg)"
                                    : "var(--crm-text-subtle)",
                                }}
                              >
                                {os.bloquearProducaoSemSinal && fin.totalPagoBruto <= 0 && (
                                  <Lock className="h-2.5 w-2.5" />
                                )}
                                {prazo.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <section
            className="overflow-hidden rounded-2xl border shadow-xs"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr
                    className="border-b text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                      color: "var(--crm-text-subtle)",
                    }}
                  >
                    <th className="px-3.5 py-2.5">{t("O.S. / Ref.")}</th>
                    <th className="px-3 py-2.5">{t("Cliente")}</th>
                    <th className="px-3 py-2.5">{t("Serviço")}</th>
                    <th className="px-3 py-2.5">{t("Etapa PCP")}</th>
                    <th className="px-3 py-2.5">{t("Arte")}</th>
                    <th className="px-3 py-2.5 text-right">{t("Total / Saldo")}</th>
                    <th className="px-3.5 py-2.5 text-right">{t("Ações")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrdens.map((os) => {
                    const fin = computeOsFinanceiro(os);
                    const arte = OS_ARTE_META[os.statusArte];
                    const selected = activeOs?.id === os.id;
                    return (
                      <tr
                        key={os.id}
                        onClick={() => onSelectOs(os.id)}
                        className="cursor-pointer border-b transition last:border-b-0 hover:bg-[var(--crm-surface-muted)]/60"
                        style={{
                          borderColor: "var(--crm-border)",
                          backgroundColor: selected ? "var(--crm-accent-soft)" : "transparent",
                        }}
                      >
                        <td className="px-3.5 py-2.5">
                          <div className="font-mono font-extrabold">{os.codigoExibicao}</div>
                          <div className="text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {os.orcamentoCodigo ? `${t("Orç.")} ${os.orcamentoCodigo}` : t("Manual")}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">{os.cliente.nomeRazao}</div>
                          <div className="text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
                            {os.cliente.telefoneSolicitante}
                          </div>
                          {os.alertaNegocioPerdido && (
                            <div
                              className="mt-0.5 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[9.5px] font-bold"
                              style={{
                                backgroundColor: "var(--crm-amber-soft)",
                                color: "var(--crm-amber-fg)",
                              }}
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {t("Negócio perdido no funil — confirmar cancelamento ou prosseguir")}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">{os.tituloServico}</div>
                          <div className="text-[10px]" style={{ color: "var(--crm-text-muted)" }}>
                            {os.quantidade.toLocaleString("pt-BR")} {os.unidadeComercial}
                          </div>
                        </td>
                        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <select
                            aria-label={t("Selecionar etapa de produção")}
                            value={os.etapaKanban}
                            onChange={(e) =>
                              onMoveEtapa(os, e.target.value as OsEtapaKanban)
                            }
                            className="h-8 rounded-lg border px-2 text-[11px] font-semibold outline-hidden"
                            style={{
                              backgroundColor: "var(--crm-surface)",
                              borderColor: "var(--crm-border-strong)",
                            }}
                          >
                            {OS_KANBAN_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {t(ETAPA_COL_LABELS[c.id])}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                            style={{ backgroundColor: arte.bg, color: arte.color }}
                          >
                            {t(ARTE_STATUS_LABELS[os.statusArte])}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-extrabold">{formatBRL(fin.valorTotal)}</div>
                          <div
                            className="text-[10px] font-bold"
                            style={{
                              color:
                                fin.saldoRestante > 0
                                  ? "var(--crm-coral-fg)"
                                  : "var(--crm-accent)",
                            }}
                          >
                            {t("Saldo:")} {formatBRL(fin.saldoRestante)}
                          </div>
                        </td>
                        <td
                          className="px-3.5 py-2.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenPrintA4(os, "completa")}
                              className="rounded-lg border px-2 py-1 text-[10.5px] font-semibold"
                              style={{ borderColor: "var(--crm-border-strong)" }}
                            >
                              {t("Completa")}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPrintA4(os, "fabrica")}
                              className="rounded-lg border px-2 py-1 text-[10.5px] font-semibold"
                              style={{
                                borderColor: "var(--crm-accent)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              {t("Fábrica")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* PAINEL LATERAL: DETALHES, IMPOSIÇÃO TÉCNICA & CAIXA DA O.S. */}
        <aside
          className="space-y-3 rounded-2xl border p-4 shadow-xs lg:sticky lg:top-20"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          {!activeOs || !activeFin ? (
            <div className="py-10 text-center text-xs" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Selecione uma Ordem de Serviço ao lado para gerenciar caixa, produção e impressão A4.")}
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="crm-heading truncate text-base font-extrabold">
                      {activeOs.codigoExibicao} — {t("Detalhes & Caixa")}
                    </h2>
                    <span
                      className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-extrabold tabular-nums"
                      style={{
                        backgroundColor: "var(--crm-accent-soft)",
                        borderColor: "var(--crm-accent)",
                        color: "var(--crm-accent)",
                      }}
                    >
                      {t("Qtd:")} {activeOs.quantidade.toLocaleString("pt-BR")} {activeOs.unidadeComercial}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium" style={{ color: "var(--crm-text-muted)" }}>
                    {activeOs.cliente.nomeRazao} •{" "}
                    <span className="font-bold" style={{ color: "var(--crm-text)" }}>
                      {activeOs.tituloServico}
                    </span>
                  </p>
                  <p className="truncate text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Máq.:")} {activeOs.snapshotProducao.planos[0]?.maquinaNome ?? t("Equipamento padrão")}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenWhatsAppCliente(activeOs)}
                    title={t("Avisar cliente via WhatsApp")}
                    aria-label={t("Avisar cliente via WhatsApp")}
                    className="rounded-lg border p-1.5"
                    style={{
                      borderColor: "var(--crm-accent)",
                      color: "var(--crm-accent)",
                    }}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </button>
                  {canInactivateOs && (
                    <button
                      type="button"
                      onClick={() => onInactivateOs(activeOs)}
                      title={t("Arquivar O.S.")}
                      aria-label={t("Arquivar O.S.")}
                      className="rounded-lg border p-1.5"
                      style={{ borderColor: "var(--crm-border)" }}
                    >
                      <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--crm-coral-fg)" }} />
                    </button>
                  )}
                </div>
              </div>

              {activeOs.alertaNegocioPerdido && (
                <div
                  className="space-y-2 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: "var(--crm-amber-soft)",
                    borderColor: "var(--crm-amber)",
                    color: "var(--crm-amber-fg)",
                  }}
                >
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {t("Negócio perdido no funil — confirmar cancelamento ou prosseguir")}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {onDismissAlertaPerdido && (
                      <button
                        type="button"
                        onClick={() => onDismissAlertaPerdido(activeOs)}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border-strong)",
                          color: "var(--crm-text)",
                        }}
                      >
                        {t("Prosseguir com a O.S.")}
                      </button>
                    )}
                    {canInactivateOs && (
                      <button
                        type="button"
                        onClick={() => onInactivateOs(activeOs)}
                        className="rounded-lg px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: "var(--crm-coral)",
                          color: "#ffffff",
                        }}
                      >
                        {t("Confirmar cancelamento")}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Controle Rápido: Etapa PCP + Status Arte */}
              <div
                className="space-y-2 rounded-xl border p-3"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Etapa PCP")}
                  </span>
                  <div className="flex items-center gap-1">
                    {(() => {
                      const idx = OS_KANBAN_COLUMNS.findIndex((c) => c.id === activeOs.etapaKanban);
                      return (
                        <>
                          <button
                            type="button"
                            disabled={idx <= 0}
                            onClick={() =>
                              idx > 0 && onMoveEtapa(activeOs, OS_KANBAN_COLUMNS[idx - 1]!.id)
                            }
                            aria-label={t("Etapa anterior")}
                            className="rounded-sm border p-1 disabled:opacity-40"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <select
                            aria-label={t("Selecionar etapa de produção")}
                            value={activeOs.etapaKanban}
                            onChange={(e) =>
                              onMoveEtapa(activeOs, e.target.value as OsEtapaKanban)
                            }
                            className="h-7 rounded-sm border px-2 text-[11px] font-bold outline-hidden"
                            style={{
                              backgroundColor: "var(--crm-surface)",
                              borderColor: "var(--crm-border-strong)",
                            }}
                          >
                            {OS_KANBAN_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {t(ETAPA_COL_LABELS[c.id])}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={idx >= OS_KANBAN_COLUMNS.length - 1}
                            onClick={() =>
                              idx < OS_KANBAN_COLUMNS.length - 1 &&
                              onMoveEtapa(activeOs, OS_KANBAN_COLUMNS[idx + 1]!.id)
                            }
                            aria-label={t("Próxima etapa")}
                            className="rounded-sm border p-1 disabled:opacity-40"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Arte")}
                  </span>
                  <PillNav<OsStatusArte>
                    size="xs"
                    ariaLabel={t("Status da arte")}
                    value={activeOs.statusArte}
                    onChange={(st) => onChangeArte(activeOs, st)}
                    items={[
                      { id: "pendente", label: t("Pendente") },
                      { id: "em_prova", label: t("Em Prova") },
                      { id: "aprovada", label: t("Arte OK") },
                    ]}
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[10.5px] font-semibold">
                  <input
                    type="checkbox"
                    checked={activeOs.bloquearProducaoSemSinal}
                    onChange={(e) => onToggleBloquearSemSinal(activeOs, e.target.checked)}
                    style={{ accentColor: "var(--crm-accent)" }}
                  />
                  <span>{t("Exigir sinal pago antes da impressão")}</span>
                </label>
              </div>

              <PillNav<InspectorTab>
                fullWidth
                size="xs"
                ariaLabel={t("Detalhes da O.S.")}
                value={effectiveTab}
                onChange={setInspectorTab}
                items={
                  canSeeOsFinance
                    ? [
                        { id: "caixa", label: t("Caixa"), icon: <CreditCard className="h-3 w-3" /> },
                        { id: "producao", label: t("Corte & Check"), icon: <Wrench className="h-3 w-3" /> },
                        { id: "entrega", label: t("Entrega / F9"), icon: <CalendarClock className="h-3 w-3" /> },
                      ]
                    : [
                        { id: "producao", label: t("Corte & Check"), icon: <Wrench className="h-3 w-3" /> },
                        { id: "entrega", label: t("Entrega / F9"), icon: <CalendarClock className="h-3 w-3" /> },
                      ]
                }
              />

              {effectiveTab === "caixa" && canSeeOsFinance && (
                <div className="space-y-3">
                  <SpotlightCard className="rounded-xl border p-3.5">
                    <div
                      className="text-[10px] font-extrabold uppercase tracking-wider"
                      style={{ color: "var(--crm-text-subtle)" }}
                    >
                      {t("ACERTO FINANCEIRO DA O.S.")}
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Valor Total da O.S.")}</span>
                        <strong className="font-mono font-extrabold">
                          {formatBRL(activeFin.valorTotal)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Total Recebido")}</span>
                        <strong className="font-mono font-extrabold" style={{ color: "var(--crm-accent)" }}>
                          {formatBRL(activeFin.totalPagoBruto)}
                        </strong>
                      </div>
                      <div
                        className="flex items-center justify-between border-t pt-1.5"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Saldo Restante")}</span>
                        <strong
                          className="font-mono font-extrabold"
                          style={{
                            color:
                              activeFin.saldoRestante > 0
                                ? "var(--crm-coral-fg)"
                                : "var(--crm-accent)",
                          }}
                        >
                          {formatBRL(activeFin.saldoRestante)}
                        </strong>
                      </div>
                    </div>
                  </SpotlightCard>

                  <div className="space-y-2">
                    <div className="text-[11px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Lançamentos (Múltiplas Formas)")}
                    </div>

                    {activeOs.pagamentos.length === 0 ? (
                      <div
                        className="rounded-xl border border-dashed p-3 text-center text-[11px]"
                        style={{ borderColor: "var(--crm-border-strong)", color: "var(--crm-text-subtle)" }}
                      >
                        {t("Nenhum lançamento registrado")} ({activeOs.condicaoPagamentoTexto}).
                      </div>
                    ) : (
                      activeOs.pagamentos.map((pag) => {
                        const isPago = pag.status === "pago";
                        const dtFmt = pag.pagoEm
                          ? new Date(pag.pagoEm).toLocaleDateString(locale)
                          : pag.dataVencimento
                            ? new Date(`${pag.dataVencimento}T12:00:00`).toLocaleDateString(locale)
                            : t("À definir");
                        return (
                          <div
                            key={pag.id}
                            className="rounded-xl border p-2.5 text-xs"
                            style={{
                              backgroundColor: "var(--crm-surface)",
                              borderColor: "var(--crm-border)",
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-bold">{pag.descricao}</div>
                                <div className="mt-0.5 text-[10.5px]" style={{ color: "var(--crm-text-subtle)" }}>
                                  {dtFmt} • {t("Taxa")} {pag.taxaPct.toFixed(2).replace(".", ",")}% • {t("Líq.")}{" "}
                                  <strong className="font-mono">{formatBRL(pag.valorLiquido)}</strong>
                                </div>
                              </div>

                              <span
                                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: isPago
                                    ? "var(--crm-accent-soft)"
                                    : "var(--crm-amber-soft)",
                                  color: isPago ? "var(--crm-accent)" : "var(--crm-amber-fg)",
                                }}
                              >
                                {isPago ? t("Pago") : t("Pendente")}
                              </span>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 border-t pt-1.5" style={{ borderColor: "var(--crm-border)" }}>
                              <span className="font-mono text-[11px] font-extrabold">
                                {formatBRL(pag.valorBruto)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {!isPago && (
                                  <button
                                    type="button"
                                    onClick={() => onDarBaixaPagamento(activeOs, pag.id)}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold"
                                    style={{
                                      backgroundColor: "var(--crm-accent)",
                                      color: "var(--crm-accent-fg)",
                                    }}
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    {t("Dar Baixa")}
                                  </button>
                                )}
                                {canDeletePagamento && (
                                  <button
                                    type="button"
                                    onClick={() => onDeletePagamento(activeOs, pag.id)}
                                    aria-label={t("Excluir lançamento")}
                                    className="rounded-sm p-0.5"
                                    style={{ color: "var(--crm-coral-fg)" }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {canEmitFiscal && (
                    <div
                      className="space-y-2 rounded-xl border p-3"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border)",
                      }}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
                        <span>{t("Emissão Fiscal & Boleto (Direto na O.S.)")}</span>
                        <Receipt className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={emittingDocType !== null}
                          onClick={() =>
                            void handleEmitirNaOs(activeOs, "nfe", activeFin.valorTotal)
                          }
                          className="rounded-lg border px-2 py-1.5 text-[10.5px] font-bold"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor: "var(--crm-border-strong)",
                          }}
                        >
                          {t("Emitir NF-e")}
                        </button>
                        <button
                          type="button"
                          disabled={emittingDocType !== null}
                          onClick={() =>
                            void handleEmitirNaOs(activeOs, "nfse", activeFin.valorTotal)
                          }
                          className="rounded-lg border px-2 py-1.5 text-[10.5px] font-bold"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor: "var(--crm-border-strong)",
                          }}
                        >
                          {t("Emitir NFS-e")}
                        </button>
                        <button
                          type="button"
                          disabled={emittingDocType !== null}
                          onClick={() =>
                            void handleEmitirNaOs(
                              activeOs,
                              "boleto",
                              activeFin.saldoRestante > 0
                                ? activeFin.saldoRestante
                                : activeFin.valorTotal,
                            )
                          }
                          className="rounded-lg border px-2 py-1.5 text-[10.5px] font-bold"
                          style={{
                            backgroundColor: "var(--crm-accent-soft)",
                            borderColor: "var(--crm-accent)",
                            color: "var(--crm-accent)",
                          }}
                        >
                          {t("Gerar Boleto")}
                        </button>
                      </div>

                      {activeDocsFiscais.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {activeDocsFiscais.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => void handleClickDocChip(doc, activeOs.id)}
                              className="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[10.5px] font-semibold transition hover:opacity-90"
                              style={{
                                backgroundColor: "var(--crm-surface)",
                                borderColor: "var(--crm-border)",
                              }}
                            >
                              <span className="font-mono uppercase">
                                {doc.tipo_documento} #{doc.numero} • {formatBRL(doc.valor_total)}
                              </span>
                              <span
                                className="inline-flex items-center gap-1"
                                style={{ color: "var(--crm-accent)" }}
                              >
                                <Printer className="h-3 w-3" /> {t("Visualizar A4")}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {effectiveTab === "producao" && (
                <div className="space-y-3 text-xs">
                  <div
                    className="space-y-2 rounded-xl border p-3"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-bold uppercase" style={{ color: "var(--crm-amber-fg)" }}>
                      <span>{t("Almoxarifado & Corte")}</span>
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </div>
                    {activeOs.snapshotProducao.planos.map((pl) => (
                      <div key={pl.planoId} className="space-y-2 rounded-lg border p-2" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold">{pl.nome}</div>
                            <div className="text-[10.5px]" style={{ color: "var(--crm-text-muted)" }}>
                              {pl.substratoNome}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] font-bold" style={{ color: "var(--crm-text-subtle)" }}>
                            {pl.effectiveUp} {t("pçs/lado")}
                          </span>
                        </div>
                        <div className="font-mono text-[10.5px] font-bold" style={{ color: "var(--crm-accent)" }}>
                          {pl.instrucaoAlmoxarifado}
                        </div>

                        {/* Imposição Técnica Dupla (Estoque / Corte + Máquina) */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {pl.substratoTipo === "folha" && (
                            <div className="rounded-md border border-slate-200 bg-white p-1">
                              <OsStockCutSvgA4 plano={pl} />
                            </div>
                          )}
                          <div
                            className={`rounded-md border border-slate-200 bg-white p-1 ${
                              pl.substratoTipo !== "folha" && !pl.estruturaMetalon ? "sm:col-span-2" : ""
                            }`}
                          >
                            <OsImpositionSvgA4 plano={pl} />
                          </div>
                          {pl.substratoTipo !== "folha" && pl.estruturaMetalon && (
                            <div className="rounded-md border border-slate-200 bg-white p-1">
                              <OsMetalonSvgA4 metalon={pl.estruturaMetalon} />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Checklist Operacional")} ({activeOs.checklist.length})
                    </div>
                    {activeOs.checklist.map((chk) => (
                      <button
                        key={chk.id}
                        type="button"
                        onClick={() => onToggleChecklist(activeOs, chk.id)}
                        className="flex w-full items-start gap-2 rounded-lg border p-2 text-left text-[11px]"
                        style={{
                          backgroundColor: chk.concluido ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                          borderColor: chk.concluido ? "var(--crm-accent)" : "var(--crm-border)",
                        }}
                      >
                        {chk.concluido ? (
                          <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-accent)" }} />
                        ) : (
                          <Square className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
                        )}
                        <span className={chk.concluido ? "line-through opacity-80" : ""}>{chk.texto}</span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2">
                    <OsDetalhesGePanel
                      osId={activeOs.id}
                      quantidadeTotal={activeOs.quantidade}
                      unidadeComercial={activeOs.unidadeComercial}
                    />
                  </div>
                </div>
              )}

              {effectiveTab === "entrega" && (
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Modalidade de Entrega")}
                    </label>
                    <select
                      value={activeOs.modalidadeEntrega}
                      onChange={(e) =>
                        onUpdateEntregaObs(activeOs, { modalidadeEntrega: e.target.value })
                      }
                      className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    >
                      {MODALIDADES_ENTREGA_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-lg border p-2.5 text-[11px]" style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}>
                    <div>
                      {t("Solicitante:")} <strong>{activeOs.cliente.solicitanteNome || "—"}</strong>
                    </div>
                    <div>
                      WhatsApp: <strong>{activeOs.cliente.telefoneSolicitante}</strong>
                      {activeOs.cliente.telefoneEmpresa ? ` • ${t("Fixo:")} ${activeOs.cliente.telefoneEmpresa}` : ""}
                    </div>
                    {activeOs.localEntrega && (
                      <div className="mt-0.5" style={{ color: "var(--crm-text-muted)" }}>
                        {activeOs.localEntrega}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Instruções Técnicas Internas (F9)")}
                    </label>
                    <textarea
                      key={activeOs.id}
                      rows={3}
                      defaultValue={activeOs.instrucoesTecnicas}
                      onBlur={(e) =>
                        onUpdateEntregaObs(activeOs, { instrucoesTecnicas: e.target.value })
                      }
                      placeholder={t("Anotações para pré-impressão, guilhotina, dobra e entrega...")}
                      className="w-full rounded-lg border p-2.5 text-xs outline-hidden"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--crm-border)" }}>
                {canSeeOsFinance && (
                  <button
                    type="button"
                    onClick={() => onOpenRegistrarPagamento(activeOs)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold shadow-xs"
                    style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("Registrar Pagamento / Baixa")}
                  </button>
                )}

                {canSeeOsFinance && (
                  <button
                    type="button"
                    onClick={() => onOpenPrintA4(activeOs, "completa")}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{
                      borderColor: "var(--crm-border-strong)",
                      backgroundColor: "var(--crm-surface)",
                    }}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {t("Imprimir O.S. — Via Completa (A4)")}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenPrintA4(activeOs, "fabrica")}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text-muted)",
                  }}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {t("Imprimir O.S. — Via Fábrica (Sem Valores)")}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      <FiscalDocumentoA4Modal
        open={Boolean(localModalDoc)}
        onClose={() => setLocalModalDoc(null)}
        documento={localModalDoc}
        empresa={empresaCabecalho ?? {}}
      />

      <FiscalClienteLinkModal
        open={localLinkFiscal.open}
        instanceKey={localLinkFiscal.seq}
        details={localLinkFiscal.details}
        tipoDocumento={localLinkFiscal.pending?.tipoDoc ?? "nfe"}
        onClose={() =>
          setLocalLinkFiscal((prev) => ({ ...prev, open: false, pending: null }))
        }
        onLinkedAndResume={async (linked) => {
          const pending = localLinkFiscal.pending;
          setLocalLinkFiscal((prev) => ({ ...prev, open: false, pending: null }));
          if (!pending) return;
          await handleEmitirNaOs(
            {
              ...pending.os,
              contactId: linked.contactId ?? pending.os.contactId,
              cliente: {
                ...pending.os.cliente,
                nomeRazao: linked.razaoSocial,
                cpfCnpj: linked.cpfCnpj,
              },
            },
            pending.tipoDoc,
            pending.valorBase,
            linked.contactId,
            linked.companyId,
          );
        }}
      />
    </div>
  );
}
