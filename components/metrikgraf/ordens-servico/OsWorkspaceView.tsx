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
  FileText,
  Kanban,
  Link2,
  List,
  Lock,
  MessageCircle,
  MessageSquare,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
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
import { OsMetalonSvgA4 } from "@/components/metrikgraf/ordens-servico/OsImpositionSvgA4";
import {
  buildSheetDiagramDataFromOsPlano,
  SheetDiagram3Fases,
} from "@/components/metrikgraf/shared/SheetDiagram3Fases";
import {
  formatBobinaSetupResumoOs,
  formatCorteChapaResumoOs,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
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
  focusOrOpenInboxConversation,
  openWorkspaceTab,
} from "@/lib/ui/workspace-tabs";
import {
  computeOsFinanceiro,
  groupOsProducaoPorItem,
  MODALIDADES_ENTREGA_OPTIONS,
  OS_ARTE_META,
  OS_KANBAN_COLUMNS,
  resolveOsItens,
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
type FinFilter = "em_aberto" | "todos" | "sem_sinal" | "parcial" | "quitado" | "concluidas";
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

function sanitizeOsTitle(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw
    .replace(/\(\s*terceiriza[cç][aã]o[^)]*\)/gi, "")
    .replace(/\(\s*terceirizad[oa]s?[^)]*\)/gi, "")
    .replace(/[-–—•|/]\s*terceiriza[cç][aã]o\b[^-–—•|/]*/gi, "")
    .replace(/\bterceiriza[cç][aã]o\s*[-–—•|/:]?\s*/gi, "")
    .replace(/\bterceirizad[oa]s?\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–—•|/:]+|[\s\-–—•|/:]+$/g, "")
    .trim();
  return cleaned || raw.trim();
}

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
  canSeeMaterialCosts = false,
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
  onEstornarPagamento,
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
  canSeeMaterialCosts?: boolean;
  canEmitFiscal?: boolean;
  canInactivateOs?: boolean;
  canDeletePagamento?: boolean;
  onSelectOs: (id: string) => void;
  onRefresh: () => void;
  onOpenNewOs: () => void;
  onMoveEtapa: (os: OrdemServicoRecord, nextEtapa: OsEtapaKanban) => void;
  onChangeArte: (os: OrdemServicoRecord, statusArte: OsStatusArte) => void;
  onToggleBloquearSemSinal: (os: OrdemServicoRecord, next: boolean) => void;
  onToggleChecklist: (os: OrdemServicoRecord, checkId: string, createLabel?: string) => void;
  onUpdateEntregaObs: (
    os: OrdemServicoRecord,
    patch: { modalidadeEntrega?: string; instrucoesTecnicas?: string; prazoEntrega?: string },
  ) => void;
  onDismissAlertaPerdido?: (os: OrdemServicoRecord) => void;
  onOpenRegistrarPagamento: (os: OrdemServicoRecord) => void;
  onDarBaixaPagamento: (os: OrdemServicoRecord, pagamentoId: string) => void;
  onEstornarPagamento?: (os: OrdemServicoRecord, pagamentoId: string) => void;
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
  const [viewMode, setViewMode] = useState<ViewMode>("lista");
  const [searchQ, setSearchQ] = useState("");
  const [finFilter, setFinFilter] = useState<FinFilter>("em_aberto");
  const [machineFilter, setMachineFilter] = useState<string>("");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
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
        descricao_itens: resolveOsItens(os)
          .map((it) => `${it.quantidade} ${it.unidadeComercial} — ${it.tituloServico}`)
          .join("; "),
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

  const availableMachines = useMemo(() => {
    const names = new Set<string>();
    for (const os of ordens) {
      if (!os.ativo) continue;
      for (const pl of os.snapshotProducao.planos ?? []) {
        if (pl.maquinaNome?.trim()) names.add(pl.maquinaNome.trim());
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [ordens]);

  const urgentCount = useMemo(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return ordens.filter((os) => {
      if (!os.ativo || os.etapaKanban === "entregue") return false;
      const dt = new Date(os.prazoEntrega);
      return !Number.isNaN(dt.getTime()) && dt.getTime() <= endOfToday.getTime();
    }).length;
  }, [ordens]);

  const filteredOrdens = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return ordens.filter((os) => {
      if (!os.ativo) return false;
      if (finFilter === "em_aberto" && os.etapaKanban === "entregue") return false;
      if (finFilter === "concluidas" && os.etapaKanban !== "entregue") return false;
      if (onlyUrgent) {
        if (os.etapaKanban === "entregue") return false;
        const dt = new Date(os.prazoEntrega);
        if (Number.isNaN(dt.getTime()) || dt.getTime() > endOfToday.getTime()) return false;
      }
      if (machineFilter) {
        const hasMachine = (os.snapshotProducao.planos ?? []).some(
          (pl) => pl.maquinaNome?.trim() === machineFilter,
        );
        if (!hasMachine) return false;
      }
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
  }, [ordens, searchQ, finFilter, machineFilter, onlyUrgent]);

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

  const [openingConversa, setOpeningConversa] = useState(false);

  const handleOpenConversaCrm = async (os: OrdemServicoRecord) => {
    setOpeningConversa(true);
    try {
      let convId: string | null = null;
      const contactId = os.contactId ?? os.cliente.clienteId ?? null;
      if (contactId) {
        const res = await apiClient
          .get<{ data?: Array<{ id: string }>; items?: Array<{ id: string }> }>(
            `/api/v1/conversations?contact_id=${encodeURIComponent(contactId)}&limit=1`,
          )
          .catch(() => null);
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
        convId = list[0]?.id ?? null;
      }
      if (!convId) {
        const digits = onlyDigits(os.cliente.telefoneSolicitante || "");
        const searchTerm = digits.length >= 8 ? digits.slice(-8) : os.cliente.nomeRazao.trim();
        if (searchTerm.length >= 2) {
          const res = await apiClient
            .get<{ data?: Array<{ id: string }>; items?: Array<{ id: string }> }>(
              `/api/v1/conversations?search=${encodeURIComponent(searchTerm)}&limit=1`,
            )
            .catch(() => null);
          const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
          convId = list[0]?.id ?? null;
        }
      }
      if (convId) {
        focusOrOpenInboxConversation(convId, os.cliente.nomeRazao);
      } else {
        toast.info(t("Nenhuma conversa aberta encontrada para este cliente — abrindo o Inbox."));
        focusOrOpenInboxConversation(null);
      }
    } finally {
      setOpeningConversa(false);
    }
  };

  const handleOpenWhatsAppCliente = (os: OrdemServicoRecord) => {
    const digits = onlyDigits(os.cliente.telefoneSolicitante || os.cliente.telefoneEmpresa || "");
    const phone = digits.startsWith("55") ? digits : `55${digits}`;
    const fin = computeOsFinanceiro(os);
    const colLabel = t(ETAPA_COL_LABELS[os.etapaKanban]);
    const msg = [
      `Olá ${os.cliente.solicitanteNome || os.cliente.nomeRazao}!`,
      `Atualização da *${os.codigoExibicao}* — ${sanitizeOsTitle(os.tituloServico)}:`,
      `• Etapa atual: *${colLabel}*`,
      `• Total: ${formatBRL(fin.valorTotal)} | Pago: ${formatBRL(fin.totalPagoBruto)} | Saldo: ${formatBRL(fin.saldoRestante)}`,
    ].join("\n");
    const url =
      digits.length >= 10
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCobrarSaldoWhatsApp = (os: OrdemServicoRecord) => {
    const digits = onlyDigits(os.cliente.telefoneSolicitante || os.cliente.telefoneEmpresa || "");
    const phone = digits.startsWith("55") ? digits : `55${digits}`;
    const fin = computeOsFinanceiro(os);
    const chavePix =
      empresaCabecalho?.cnpj && empresaCabecalho.cnpj.trim()
        ? `Chave Pix (CNPJ): ${empresaCabecalho.cnpj.trim()}`
        : null;
    const msg = [
      `Olá ${os.cliente.solicitanteNome || os.cliente.nomeRazao}!`,
      `Passando os dados para acerto do pedido *${os.codigoExibicao}* (${sanitizeOsTitle(os.tituloServico)}):`,
      `• Valor total: ${formatBRL(fin.valorTotal)}`,
      fin.totalPagoBruto > 0 ? `• Já recebido: ${formatBRL(fin.totalPagoBruto)}` : null,
      `• *Saldo a pagar: ${formatBRL(fin.saldoRestante)}*`,
      chavePix,
      `Assim que realizar o pagamento, pode enviar o comprovante por aqui. Obrigado!`,
    ]
      .filter(Boolean)
      .join("\n");
    const url =
      digits.length >= 10
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyLinkPublicoOs = async (os: OrdemServicoRecord) => {
    try {
      const res = await apiClient.get<{ data?: { url?: string }; url?: string }>(
        `/api/v1/mg/ordens-servico/${encodeURIComponent(os.id)}/link-publico`,
      );
      const url = res?.data?.url ?? res?.url;
      if (url) {
        await navigator.clipboard.writeText(url);
        toast.success(`Link de acompanhamento da ${os.codigoExibicao} copiado!`);
      } else {
        toast.error("Não foi possível obter a URL de acompanhamento.");
      }
    } catch {
      toast.error("Não foi possível gerar o link de acompanhamento.");
    }
  };

  const confirmAndInactivateOs = (os: OrdemServicoRecord) => {
    const fin = computeOsFinanceiro(os);
    const msg =
      fin.totalPagoBruto > 0
        ? `Arquivar/cancelar a ${os.codigoExibicao} (${os.cliente.nomeRazao})?\n\nAs parcelas pendentes serão canceladas no Financeiro. O valor já pago (${formatBRL(fin.totalPagoBruto)}) será mantido no histórico para você decidir se estorna.`
        : `Arquivar/cancelar a ${os.codigoExibicao} (${os.cliente.nomeRazao})?\n\nAs parcelas pendentes vinculadas no Financeiro também serão canceladas.`;
    if (typeof window !== "undefined" && !window.confirm(msg)) return;
    onInactivateOs(os);
  };

  const confirmAndDeletePagamento = (
    os: OrdemServicoRecord,
    pagId: string,
    descricao: string,
    valorBruto: number,
  ) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Excluir o lançamento "${descricao}" (${formatBRL(valorBruto)}) da ${os.codigoExibicao}?\n\nO lançamento correspondente no Financeiro será cancelado.`,
      )
    ) {
      return;
    }
    onDeletePagamento(os, pagId);
  };

  const confirmAndEstornarPagamento = (
    os: OrdemServicoRecord,
    pagId: string,
    descricao: string,
    valorBruto: number,
  ) => {
    if (!onEstornarPagamento) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Estornar o pagamento "${descricao}" (${formatBRL(valorBruto)}) para Pendente?`,
      )
    ) {
      return;
    }
    onEstornarPagamento(os, pagId);
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1640px] space-y-5">
      {/* Cabeçalho compacto da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight sm:text-xl" style={{ color: "var(--crm-text)" }}>
              {t("Produção & Ordens de Serviço")}
            </h1>
            {!dbOnline && (
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--crm-amber-soft)",
                  color: "var(--crm-amber-fg)",
                }}
              >
                {t("Modo Local")}
              </span>
            )}
          </div>

          <p className="text-[14px] tabular-nums text-[var(--crm-text-muted)]">
            <strong className="font-semibold text-[var(--crm-text)]">{totalCarteiras.ativas}</strong>{" "}
            {t("em produção")} • {t("Caixa:")}{" "}
            <strong className="font-semibold" style={{ color: "var(--crm-accent)" }}>
              {formatBRL(totalCarteiras.recebido)}
            </strong>{" "}
            • {t("A receber:")}{" "}
            <strong className="font-semibold" style={{ color: "var(--crm-coral-fg)" }}>
              {formatBRL(totalCarteiras.receber)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillNav<ViewMode>
            size="sm"
            ariaLabel={t("Alternar visualização Quadro ou Lista")}
            value={viewMode}
            onChange={setViewMode}
            items={[
              { id: "quadro", label: t("Quadro PCP"), icon: <Kanban className="h-4 w-4" /> },
              { id: "lista", label: t("Lista"), icon: <List className="h-4 w-4" /> },
            ]}
          />

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          <button
            type="button"
            onClick={onOpenNewOs}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 sm:text-sm"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-4 w-4" />
            {t("Nova O.S.")}
          </button>
        </div>
      </div>

      {/* Barra de Busca e Filtros Financeiros */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div
          className="flex h-10 min-w-[240px] flex-1 items-center gap-2.5 rounded-xl border px-3.5"
          style={{
            borderColor: "var(--crm-border-strong)",
            backgroundColor: "var(--crm-surface-muted)",
          }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder={t("Buscar O.S., Ref. Orçamento, Cliente ou Serviço...")}
            className="w-full bg-transparent text-sm outline-hidden"
            style={{ color: "var(--crm-text)" }}
          />
        </div>

        {availableMachines.length > 0 && (
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            aria-label={t("Filtrar por máquina ou impressora")}
            className="h-10 rounded-xl border px-3 text-xs font-semibold outline-hidden"
            style={{
              borderColor: machineFilter ? "var(--crm-accent)" : "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface-muted)",
              color: "var(--crm-text)",
            }}
          >
            <option value="">{t("Todas as máquinas")}</option>
            {availableMachines.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => setOnlyUrgent((v) => !v)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
          style={{
            borderColor: onlyUrgent || urgentCount > 0 ? "var(--crm-coral-fg)" : "var(--crm-border-strong)",
            backgroundColor: onlyUrgent
              ? "var(--crm-coral-fg)"
              : urgentCount > 0
                ? "var(--crm-coral-soft)"
                : "var(--crm-surface-muted)",
            color: onlyUrgent
              ? "#ffffff"
              : urgentCount > 0
                ? "var(--crm-coral-fg)"
                : "var(--crm-text-muted)",
          }}
          title={t("Filtrar apenas O.S. atrasadas ou com entrega para hoje")}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          {t("Atrasadas / Hoje")} ({urgentCount})
        </button>

        <PillNav<FinFilter>
          size="sm"
          ariaLabel={t("Filtrar O.S. por status e situação financeira")}
          value={finFilter}
          onChange={setFinFilter}
          items={[
            { id: "em_aberto", label: t("Em Aberto") },
            { id: "todos", label: t("Todos") },
            { id: "sem_sinal", label: t("Sem Sinal") },
            { id: "parcial", label: t("Sinal / Parcial") },
            { id: "quitado", label: t("Quitados") },
            { id: "concluidas", label: t("Concluídas") },
          ]}
        />
      </div>

      {/* Workspace Principal: Quadro/Lista à Esquerda + Inspetor Detalhes & Caixa à Direita */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px]">
        {viewMode === "quadro" ? (
          <div className="min-w-0 overflow-x-auto pb-2">
            <div className="flex min-w-max gap-3.5">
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
                    className="flex h-[calc(100dvh-225px)] min-h-[340px] max-h-[780px] w-[268px] shrink-0 flex-col rounded-xl border p-3 transition-colors duration-150 sm:w-[272px]"
                    style={{
                      backgroundColor: isOver
                        ? "var(--crm-accent-soft)"
                        : "var(--crm-surface-muted)",
                      borderColor: isOver ? "var(--crm-accent)" : "var(--crm-border)",
                    }}
                  >
                    <div className="mb-3 flex shrink-0 items-center justify-between px-1">
                      <span
                        className="text-xs font-bold uppercase tracking-wide"
                        style={{ color: "var(--crm-text)" }}
                      >
                        {t(ETAPA_COL_LABELS[col.id])}
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          color: "var(--crm-text-muted)",
                        }}
                      >
                        {cards.length}
                      </span>
                    </div>

                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                      {cards.map((os) => {
                        const fin = computeOsFinanceiro(os);
                        const arte = OS_ARTE_META[os.statusArte];
                        const prazo = formatShortPrazo(os.prazoEntrega, locale, t);
                        const isSelected = activeOs?.id === os.id;
                        const machineLabel = os.snapshotProducao.planos[0]?.maquinaNome;
                        const displayTitle = sanitizeOsTitle(os.tituloServico);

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
                            className="crm-hover-lift cursor-pointer rounded-xl border p-3.5 shadow-xs transition-[border-color,box-shadow] duration-150"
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
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[14.5px] font-bold tabular-nums">
                                {os.codigoExibicao}
                              </span>
                              <span
                                className="rounded-full px-2 py-0.5 text-xs font-semibold"
                                style={{ backgroundColor: fin.badgeBg, color: fin.badgeColor }}
                              >
                                {t(FIN_SITUACAO_LABELS[fin.situacao])}
                              </span>
                            </div>

                            {os.alertaNegocioPerdido && (
                              <div
                                className="mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold leading-snug"
                                style={{
                                  backgroundColor: "var(--crm-amber-soft)",
                                  borderColor: "var(--crm-amber)",
                                  color: "var(--crm-amber-fg)",
                                }}
                              >
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>
                                  {t("Negócio perdido no funil — confirmar cancelamento ou prosseguir")}
                                </span>
                              </div>
                            )}

                            <div className="mt-2 truncate text-[15px] font-semibold">
                              {os.cliente.nomeRazao}
                            </div>

                            {(() => {
                              const osItens = resolveOsItens(os);
                              if (osItens.length > 1) {
                                return (
                                  <div className="mt-1 space-y-0.5 text-[13px] leading-snug" style={{ color: "var(--crm-text-muted)" }}>
                                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--crm-accent)" }}>
                                      {osItens.length} {t("itens")}
                                    </div>
                                    {osItens.slice(0, 3).map((it) => (
                                      <div key={it.itemId} className="truncate">
                                        {String(it.numeroItem).padStart(2, "0")}. {it.tituloServico} ({it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial})
                                      </div>
                                    ))}
                                    {osItens.length > 3 && (
                                      <div className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                                        +{osItens.length - 3} {t("outro(s) item(ns)")}
                                      </div>
                                    )}
                                  </div>
                                );
                              }
                              const single = osItens[0];
                              return (
                                <div
                                  className="mt-1 line-clamp-2 text-[14px] leading-snug"
                                  style={{ color: "var(--crm-text-muted)" }}
                                >
                                  {(single?.quantidade ?? os.quantidade).toLocaleString("pt-BR")}{" "}
                                  {single?.unidadeComercial ?? os.unidadeComercial} • {displayTitle}
                                </div>
                              );
                            })()}

                            {machineLabel && (
                              <div
                                className="mt-1 truncate text-[12.5px]"
                                style={{ color: "var(--crm-text-subtle)" }}
                              >
                                {machineLabel}
                              </div>
                            )}

                            <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: "var(--crm-border)" }}>
                              <span
                                className="rounded-md px-2 py-0.5 text-xs font-semibold"
                                style={{ backgroundColor: arte.bg, color: arte.color }}
                              >
                                {t(ARTE_STATUS_LABELS[os.statusArte])}
                              </span>

                              <span
                                className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums"
                                style={{
                                  color: prazo.isLate
                                    ? "var(--crm-coral-fg)"
                                    : "var(--crm-text-muted)",
                                }}
                              >
                                {os.bloquearProducaoSemSinal && fin.totalPagoBruto <= 0 && (
                                  <Lock className="h-3.5 w-3.5" />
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
            className="min-w-0 overflow-hidden rounded-xl border shadow-xs"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            <div className="max-h-[calc(100dvh-260px)] min-h-[300px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10">
                  <tr
                    className="border-b text-[11px] font-semibold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                      color: "var(--crm-text-subtle)",
                    }}
                  >
                    <th className="px-4 py-3">{t("O.S. / Ref.")}</th>
                    <th className="px-4 py-3">{t("Cliente")}</th>
                    <th className="px-4 py-3">{t("Serviço")}</th>
                    <th className="px-4 py-3">{t("Etapa PCP")}</th>
                    <th className="px-4 py-3">{t("Arte")}</th>
                    <th className="px-4 py-3 text-right">{t("Total / Saldo")}</th>
                    <th className="px-4 py-3 text-right">{t("Ações")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrdens.map((os) => {
                    const fin = computeOsFinanceiro(os);
                    const arte = OS_ARTE_META[os.statusArte];
                    const selected = activeOs?.id === os.id;
                    const displayTitle = sanitizeOsTitle(os.tituloServico);
                    return (
                      <tr
                        key={os.id}
                        onClick={() => onSelectOs(os.id)}
                        className="cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--crm-surface-muted)]/60"
                        style={{
                          borderColor: "var(--crm-border)",
                          backgroundColor: selected ? "var(--crm-accent-soft)" : "transparent",
                        }}
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="font-mono font-bold">{os.codigoExibicao}</div>
                          <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                            {os.orcamentoCodigo ? `${t("Orç.")} ${os.orcamentoCodigo}` : t("Manual")}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{os.cliente.nomeRazao}</div>
                          <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                            {os.cliente.telefoneSolicitante}
                          </div>
                          {os.alertaNegocioPerdido && (
                            <div
                              className="mt-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: "var(--crm-amber-soft)",
                                color: "var(--crm-amber-fg)",
                              }}
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {t("Negócio perdido no funil — confirmar cancelamento ou prosseguir")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {(() => {
                            const osItens = resolveOsItens(os);
                            if (osItens.length > 1) {
                              return (
                                <div className="space-y-0.5">
                                  <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--crm-accent)" }}>
                                    {osItens.length} {t("itens")}
                                  </div>
                                  {osItens.map((it) => (
                                    <div key={it.itemId} className="text-xs font-medium">
                                      {String(it.numeroItem).padStart(2, "0")}. {it.tituloServico}{" "}
                                      <span style={{ color: "var(--crm-text-muted)" }}>
                                        ({it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial})
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              );
                            }
                            const single = osItens[0];
                            return (
                              <>
                                <div className="font-semibold">{displayTitle}</div>
                                <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                                  {(single?.quantidade ?? os.quantidade).toLocaleString("pt-BR")}{" "}
                                  {single?.unidadeComercial ?? os.unidadeComercial}
                                </div>
                              </>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <select
                            aria-label={t("Selecionar etapa de produção")}
                            value={os.etapaKanban}
                            onChange={(e) =>
                              onMoveEtapa(os, e.target.value as OsEtapaKanban)
                            }
                            className="h-9 rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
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
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className="rounded-md px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: arte.bg, color: arte.color }}
                          >
                            {t(ARTE_STATUS_LABELS[os.statusArte])}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums">
                          <div className="font-bold">{formatBRL(fin.valorTotal)}</div>
                          <div
                            className="mt-0.5 text-xs font-semibold"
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
                          className="whitespace-nowrap px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenPrintA4(os, "completa")}
                              className="h-8 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)]"
                              style={{ borderColor: "var(--crm-border-strong)" }}
                            >
                              {t("Completa")}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenPrintA4(os, "fabrica")}
                              className="h-8 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85"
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
          className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5 lg:sticky lg:top-20"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          {!activeOs || !activeFin ? (
            <div className="py-12 text-center text-sm" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Selecione uma Ordem de Serviço ao lado para gerenciar caixa, produção e impressão A4.")}
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="crm-heading truncate text-base font-bold tracking-tight">
                      {activeOs.codigoExibicao} — {t("Detalhes & Caixa")}
                    </h2>
                    {(() => {
                      const activeItens = resolveOsItens(activeOs);
                      return (
                        <span
                          className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: "var(--crm-accent-soft)",
                            borderColor: "var(--crm-accent)",
                            color: "var(--crm-accent)",
                          }}
                        >
                          {activeItens.length > 1
                            ? `${activeItens.length} ${t("itens")}`
                            : `${t("Qtd:")} ${(activeItens[0]?.quantidade ?? activeOs.quantidade).toLocaleString("pt-BR")} ${activeItens[0]?.unidadeComercial ?? activeOs.unidadeComercial}`}
                        </span>
                      );
                    })()}
                  </div>
                  <p className="truncate text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
                    {activeOs.cliente.nomeRazao} •{" "}
                    <span className="font-semibold" style={{ color: "var(--crm-text)" }}>
                      {sanitizeOsTitle(activeOs.tituloServico)}
                    </span>
                  </p>
                  {(() => {
                    const activeItens = resolveOsItens(activeOs);
                    if (activeItens.length <= 1) return null;
                    return (
                      <div className="mt-1 space-y-0.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                        {activeItens.map((it) => (
                          <div key={it.itemId} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className="font-mono">{String(it.numeroItem).padStart(2, "0")}.</strong>{" "}
                              {it.tituloServico}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-semibold">
                              {it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                  <p className="truncate text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Máq.:")} {activeOs.snapshotProducao.planos[0]?.maquinaNome ?? t("Equipamento padrão")}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {activeOs.orcamentoId && (
                    <button
                      type="button"
                      onClick={() =>
                        openWorkspaceTab({
                          href: `/app/orcamentos?orcamentoId=${encodeURIComponent(activeOs.orcamentoId!)}`,
                          kind: "orcamentos",
                          key: `orcamento-${activeOs.orcamentoId}`,
                          title: activeOs.orcamentoCodigo
                            ? `Orç. #${activeOs.orcamentoCodigo}`
                            : "Orçamento",
                          allowMultiple: true,
                        })
                      }
                      title={t("Abrir orçamento de origem em uma aba")}
                      aria-label={t("Abrir orçamento de origem em uma aba")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85"
                      style={{
                        borderColor: "var(--crm-border-strong)",
                        color: "var(--crm-text)",
                      }}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>{t("Orçamento")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={openingConversa}
                    onClick={() => void handleOpenConversaCrm(activeOs)}
                    title={t("Abrir conversa deste cliente na aba do Inbox")}
                    aria-label={t("Abrir conversa deste cliente na aba do Inbox")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--crm-accent-soft)",
                      borderColor: "var(--crm-accent)",
                      color: "var(--crm-accent)",
                    }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>{t("Conversa")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyLinkPublicoOs(activeOs)}
                    title={t("Copiar link público de acompanhamento do pedido")}
                    aria-label={t("Copiar link público de acompanhamento do pedido")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:opacity-85"
                    style={{
                      borderColor: "var(--crm-border-strong)",
                      color: "var(--crm-text)",
                    }}
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenWhatsAppCliente(activeOs)}
                    title={t("Avisar cliente via WhatsApp")}
                    aria-label={t("Avisar cliente via WhatsApp")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:opacity-85"
                    style={{
                      borderColor: "var(--crm-accent)",
                      color: "var(--crm-accent)",
                    }}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                  {canInactivateOs && (
                    <button
                      type="button"
                      onClick={() => confirmAndInactivateOs(activeOs)}
                      title={t("Arquivar O.S.")}
                      aria-label={t("Arquivar O.S.")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:opacity-85"
                      style={{ borderColor: "var(--crm-border)" }}
                    >
                      <Trash2 className="h-4 w-4" style={{ color: "var(--crm-coral-fg)" }} />
                    </button>
                  )}
                </div>
              </div>

              {activeOs.alertaNegocioPerdido && (
                <div
                  className="space-y-2.5 rounded-xl border p-3.5 text-[13px]"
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
                        className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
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
                        onClick={() => confirmAndInactivateOs(activeOs)}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold"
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
                className="space-y-3 rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Etapa PCP")}
                  </span>
                  <div className="flex items-center gap-1.5">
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
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-40"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <select
                            aria-label={t("Selecionar etapa de produção")}
                            value={activeOs.etapaKanban}
                            onChange={(e) =>
                              onMoveEtapa(activeOs, e.target.value as OsEtapaKanban)
                            }
                            className="h-8 rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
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
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-40"
                            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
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

                <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs font-semibold">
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
                size="sm"
                ariaLabel={t("Detalhes da O.S.")}
                value={effectiveTab}
                onChange={setInspectorTab}
                items={
                  canSeeOsFinance
                    ? [
                        { id: "caixa", label: t("Caixa"), icon: <CreditCard className="h-3.5 w-3.5" /> },
                        { id: "producao", label: t("Corte & Check"), icon: <Wrench className="h-3.5 w-3.5" /> },
                        { id: "entrega", label: t("Entrega / F9"), icon: <CalendarClock className="h-3.5 w-3.5" /> },
                      ]
                    : [
                        { id: "producao", label: t("Corte & Check"), icon: <Wrench className="h-3.5 w-3.5" /> },
                        { id: "entrega", label: t("Entrega / F9"), icon: <CalendarClock className="h-3.5 w-3.5" /> },
                      ]
                }
              />

              {effectiveTab === "caixa" && canSeeOsFinance && (
                <div className="space-y-3.5">
                  <SpotlightCard className="rounded-xl border p-4">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: "var(--crm-text-subtle)" }}
                    >
                      {t("ACERTO FINANCEIRO DA O.S.")}
                    </div>
                    <div className="mt-2.5 space-y-2 text-[13px]">
                      <div className="flex items-center justify-between">
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Valor Total da O.S.")}</span>
                        <strong className="font-mono font-bold">
                          {formatBRL(activeFin.valorTotal)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Total Recebido")}</span>
                        <strong className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
                          {formatBRL(activeFin.totalPagoBruto)}
                        </strong>
                      </div>
                      <div
                        className="flex items-center justify-between border-t pt-2"
                        style={{ borderColor: "var(--crm-border)" }}
                      >
                        <span style={{ color: "var(--crm-text-muted)" }}>{t("Saldo Restante")}</span>
                        <strong
                          className="font-mono text-sm font-extrabold"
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
                      {activeFin.saldoRestante > 0 && (
                        <button
                          type="button"
                          onClick={() => handleCobrarSaldoWhatsApp(activeOs)}
                          className="mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-3 text-xs font-semibold text-success-fg transition hover:bg-emerald-600/15"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {t("Cobrar Saldo / Pix no WhatsApp")} ({formatBRL(activeFin.saldoRestante)})
                        </button>
                      )}
                    </div>
                  </SpotlightCard>

                  <div className="space-y-2.5">
                    <div className="text-xs font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Lançamentos (Múltiplas Formas)")}
                    </div>

                    {activeOs.pagamentos.length === 0 ? (
                      <div
                        className="rounded-xl border border-dashed p-4 text-center text-xs"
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
                            className="rounded-xl border p-3 text-[13px]"
                            style={{
                              backgroundColor: "var(--crm-surface)",
                              borderColor: "var(--crm-border)",
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-semibold">{pag.descricao}</div>
                                <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                                  {dtFmt} • {t("Taxa")} {pag.taxaPct.toFixed(2).replace(".", ",")}% • {t("Líq.")}{" "}
                                  <strong className="font-mono">{formatBRL(pag.valorLiquido)}</strong>
                                </div>
                              </div>

                              <span
                                className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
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

                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                              <span className="font-mono text-[13px] font-bold">
                                {formatBRL(pag.valorBruto)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {!isPago && pag.status !== "estornado" && (
                                  <button
                                    type="button"
                                    onClick={() => onDarBaixaPagamento(activeOs, pag.id)}
                                    className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                                    style={{
                                      backgroundColor: "var(--crm-accent)",
                                      color: "var(--crm-accent-fg)",
                                    }}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {t("Dar Baixa")}
                                  </button>
                                )}
                                {isPago && onEstornarPagamento && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      confirmAndEstornarPagamento(
                                        activeOs,
                                        pag.id,
                                        pag.descricao,
                                        pag.valorBruto,
                                      )
                                    }
                                    title={t("Estornar para Pendente")}
                                    className="inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition hover:border-[var(--crm-accent)]"
                                    style={{ borderColor: "var(--crm-border-strong)" }}
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    {t("Estornar")}
                                  </button>
                                )}
                                {canDeletePagamento && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      confirmAndDeletePagamento(
                                        activeOs,
                                        pag.id,
                                        pag.descricao,
                                        pag.valorBruto,
                                      )
                                    }
                                    aria-label={t("Excluir lançamento")}
                                    className="rounded-md p-1"
                                    style={{ color: "var(--crm-coral-fg)" }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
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
                      className="space-y-2.5 rounded-xl border p-3.5"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border)",
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
                        <span>{t("Emissão Fiscal & Boleto (Direto na O.S.)")}</span>
                        <Receipt className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={emittingDocType !== null}
                          onClick={() =>
                            void handleEmitirNaOs(activeOs, "nfe", activeFin.valorTotal)
                          }
                          className="h-9 rounded-lg border px-2 text-xs font-semibold transition hover:border-[var(--crm-accent)]"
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
                          className="h-9 rounded-lg border px-2 text-xs font-semibold transition hover:border-[var(--crm-accent)]"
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
                          className="h-9 rounded-lg border px-2 text-xs font-semibold transition hover:opacity-90"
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
                        <div className="space-y-1.5 pt-1">
                          {activeDocsFiscais.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => void handleClickDocChip(doc, activeOs.id)}
                              className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition hover:opacity-90"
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
                                <Printer className="h-3.5 w-3.5" /> {t("Visualizar A4")}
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
                <div className="space-y-3.5 text-[13px]">
                  {activeOs.estoqueBaixadoEm && (
                    <div
                      className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--crm-accent-soft)",
                        borderColor: "var(--crm-accent)",
                        color: "var(--crm-accent)",
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("Estoque já baixado automaticamente")}
                      </span>
                      <span className="font-mono text-[11px]">
                        {new Date(activeOs.estoqueBaixadoEm).toLocaleString(locale, {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  )}
                  <div
                    className="space-y-3 rounded-xl border p-3.5"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--crm-amber-fg)" }}>
                      <span>{t("Almoxarifado & Corte por Item")}</span>
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                    {(() => {
                      const { grupos } = groupOsProducaoPorItem(activeOs);
                      return grupos.map(({ item, planos: itemPlanos }) => (
                        <div key={item.itemId} className="space-y-2">
                          {grupos.length > 1 && (
                            <div
                              className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-bold"
                              style={{
                                backgroundColor: "var(--crm-accent-soft)",
                                borderColor: "var(--crm-accent)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              <span className="truncate">
                                {t("ITEM")} {String(item.numeroItem).padStart(2, "0")} — {item.tituloServico}
                              </span>
                              <span className="shrink-0 font-mono">
                                {item.quantidade.toLocaleString("pt-BR")} {item.unidadeComercial}
                              </span>
                            </div>
                          )}
                          {itemPlanos.map((pl) => (
                            <div key={pl.planoId} className="space-y-2.5 rounded-xl border p-3" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}>
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <div className="font-bold">{pl.nome}</div>
                                  <div className="text-xs" style={{ color: "var(--crm-text-muted)" }}>
                                    {pl.substratoNome}
                                  </div>
                                </div>
                                <span className="font-mono text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                                  {pl.effectiveUp} {t("pçs/lado")}
                                </span>
                              </div>
                              <div className="font-mono text-xs font-semibold" style={{ color: "var(--crm-accent)" }}>
                                {pl.instrucaoAlmoxarifado}
                              </div>
                              {(() => {
                                const setupLine =
                                  pl.substratoTipo === "chapa" && pl.corteChapaConfig
                                    ? formatCorteChapaResumoOs(pl.corteChapaConfig)
                                    : pl.substratoTipo === "bobina"
                                      ? formatBobinaSetupResumoOs(
                                          pl.bobinaNestingConfig,
                                          pl.sobraAcabamentoConfig,
                                          pl.comercialWCm,
                                          pl.comercialHCm,
                                        )
                                      : "";
                                if (!setupLine || pl.instrucaoAlmoxarifado.includes(setupLine)) {
                                  return null;
                                }
                                return (
                                  <div
                                    className="rounded-md border px-2 py-1 font-mono text-[11px] font-semibold"
                                    style={{
                                      backgroundColor: "var(--crm-surface-muted)",
                                      borderColor: "var(--crm-border)",
                                      color: "var(--crm-text)",
                                    }}
                                  >
                                    {setupLine}
                                  </div>
                                );
                              })()}

                              {/* Imposição / Nesting Técnico Dinâmico */}
                              <SheetDiagram3Fases
                                data={buildSheetDiagramDataFromOsPlano(pl)}
                                planoIndex={itemPlanos.indexOf(pl)}
                                totalPlanos={itemPlanos.length}
                              />
                              {pl.estruturaMetalon && (
                                <div className="rounded-lg border border-border bg-surface p-1.5">
                                  <OsMetalonSvgA4 metalon={pl.estruturaMetalon} />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ));
                    })()}
                  </div>

                  {/* Preflight Rápido de Arte (4 itens essenciais de pré-impressão) */}
                  <div
                    className="space-y-2 rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
                      {t("Preflight Rápido (Arte)")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: "preflight-cmyk", short: "CMYK", label: "Preflight: Cores em CMYK conferidas" },
                        { id: "preflight-sangria", short: "Sangria 3mm", label: "Preflight: Sangria de 3mm conferida" },
                        { id: "preflight-curvas", short: "Fontes em curva", label: "Preflight: Fontes convertidas em curvas" },
                        { id: "preflight-300dpi", short: "300 dpi", label: "Preflight: Imagens em alta resolução (300 dpi)" },
                      ].map((pf) => {
                        const checked = activeOs.checklist.some(
                          (c) => c.id === pf.id && c.concluido,
                        );
                        return (
                          <button
                            key={pf.id}
                            type="button"
                            onClick={() => onToggleChecklist(activeOs, pf.id, pf.label)}
                            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
                            style={{
                              backgroundColor: checked
                                ? "var(--crm-accent-soft)"
                                : "var(--crm-surface)",
                              borderColor: checked
                                ? "var(--crm-accent)"
                                : "var(--crm-border-strong)",
                              color: checked ? "var(--crm-accent)" : "var(--crm-text-muted)",
                            }}
                          >
                            {checked ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Square className="h-3.5 w-3.5" />
                            )}
                            {pf.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Checklist Operacional")} ({activeOs.checklist.length})
                    </div>
                    {activeOs.checklist.map((chk) => (
                      <button
                        key={chk.id}
                        type="button"
                        onClick={() => onToggleChecklist(activeOs, chk.id)}
                        className="flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-[13px]"
                        style={{
                          backgroundColor: chk.concluido ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                          borderColor: chk.concluido ? "var(--crm-accent)" : "var(--crm-border)",
                        }}
                      >
                        {chk.concluido ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--crm-accent)" }} />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
                        )}
                        <span className={chk.concluido ? "line-through opacity-80" : ""}>{chk.texto}</span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2">
                    <OsDetalhesGePanel
                      key={activeOs.id}
                      osId={activeOs.id}
                      quantidadeTotal={activeOs.quantidade}
                      unidadeComercial={activeOs.unidadeComercial}
                      canSeeCosts={canSeeMaterialCosts}
                      etapaAtual={activeOs.etapaKanban}
                      onMarcarEntregue={() => onMoveEtapa(activeOs, "entregue")}
                    />
                  </div>
                </div>
              )}

              {effectiveTab === "entrega" && (
                <div className="space-y-3.5 text-[13px]">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Prazo de Entrega")}
                    </label>
                    <input
                      key={`prazo-${activeOs.id}-${activeOs.prazoEntrega}`}
                      type="datetime-local"
                      defaultValue={(() => {
                        const dt = new Date(activeOs.prazoEntrega);
                        if (Number.isNaN(dt.getTime())) return "";
                        const pad = (n: number) => String(n).padStart(2, "0");
                        return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
                      })()}
                      onBlur={(e) => {
                        if (!e.target.value) return;
                        const dt = new Date(e.target.value);
                        if (Number.isNaN(dt.getTime())) return;
                        const nextIso = dt.toISOString();
                        if (nextIso !== activeOs.prazoEntrega) {
                          onUpdateEntregaObs(activeOs, { prazoEntrega: nextIso });
                        }
                      }}
                      className="h-10 w-full rounded-xl border px-3 text-[13px] font-semibold outline-hidden"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Modalidade de Entrega")}
                    </label>
                    <select
                      value={activeOs.modalidadeEntrega}
                      onChange={(e) =>
                        onUpdateEntregaObs(activeOs, { modalidadeEntrega: e.target.value })
                      }
                      className="h-10 w-full rounded-xl border px-3 text-[13px] font-semibold outline-hidden"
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

                  <div className="space-y-1 rounded-xl border p-3.5 text-xs" style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}>
                    <div>
                      {t("Solicitante:")} <strong>{activeOs.cliente.solicitanteNome || "—"}</strong>
                    </div>
                    <div>
                      WhatsApp: <strong>{activeOs.cliente.telefoneSolicitante}</strong>
                      {activeOs.cliente.telefoneEmpresa ? ` • ${t("Fixo:")} ${activeOs.cliente.telefoneEmpresa}` : ""}
                    </div>
                    {activeOs.localEntrega && (
                      <div className="mt-1" style={{ color: "var(--crm-text-muted)" }}>
                        {activeOs.localEntrega}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Instruções Técnicas Internas")}
                    </label>
                    <textarea
                      key={activeOs.id}
                      rows={3}
                      defaultValue={activeOs.instrucoesTecnicas}
                      onBlur={(e) =>
                        onUpdateEntregaObs(activeOs, { instrucoesTecnicas: e.target.value })
                      }
                      placeholder={t("Anotações para pré-impressão, guilhotina, dobra e entrega...")}
                      className="w-full rounded-xl border p-3 text-[13px] outline-hidden"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2.5 border-t pt-4" style={{ borderColor: "var(--crm-border)" }}>
                {canSeeOsFinance && (
                  <button
                    type="button"
                    onClick={() => onOpenRegistrarPagamento(activeOs)}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold shadow-xs transition hover:brightness-95"
                    style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
                  >
                    <Plus className="h-4 w-4" />
                    {t("Registrar Pagamento / Baixa")}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenPrintA4(activeOs, "cliente")}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
                  style={{
                    borderColor: "var(--crm-accent)",
                    backgroundColor: "var(--crm-accent-soft)",
                    color: "var(--crm-accent)",
                  }}
                >
                  <FileText className="h-4 w-4" />
                  {t("Imprimir O.S. — Via do Cliente (Comprovante)")}
                </button>

                {canSeeOsFinance && (
                  <button
                    type="button"
                    onClick={() => onOpenPrintA4(activeOs, "completa")}
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
                    style={{
                      borderColor: "var(--crm-border-strong)",
                      backgroundColor: "var(--crm-surface)",
                    }}
                  >
                    <Printer className="h-4 w-4" />
                    {t("Imprimir O.S. — Via Completa (A4)")}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenPrintA4(activeOs, "fabrica")}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text-muted)",
                  }}
                >
                  <FileText className="h-4 w-4" />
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
