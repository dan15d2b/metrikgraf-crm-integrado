"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
} from "lucide-react";
import { CountUp, PillNav, SpotlightCard } from "@/components/metrikgraf/ui/MotionPrimitives";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  STATUS_ORCAMENTO_META,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoStatus } from "@/lib/metrikgraf/validators/orcamentos";

const STATUS_LABELS: Record<OrcamentoStatus, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  convertido_os: "Convertido O.S.",
} as const;

const SEMAFORO_LABELS = {
  indigo_saudavel: "Saudável",
  ambar_atencao: "Atenção",
  coral_abaixo_minimo: "Crítica",
} as const;

interface OrcamentosListViewProps {
  orcamentos: OrcamentoRecord[];
  loading: boolean;
  showInactive: boolean;
  margemMinimaAlertaPct: number;
  podeVerCustos: boolean;
  onToggleInactive: (show: boolean) => void;
  onRefresh: () => void;
  onNewOrcamento: () => void;
  onOpenEditor: (orcamento: OrcamentoRecord) => void;
  onDuplicate: (orcamento: OrcamentoRecord) => void;
  onPreviewPdf: (orcamento: OrcamentoRecord) => void;
  onGenerateOs?: (orcamento: OrcamentoRecord) => void;
  generatingOsId?: string | null;
  onChangeStatus: (orcamento: OrcamentoRecord, status: OrcamentoStatus) => void;
  onInactivate: (orcamento: OrcamentoRecord) => void;
}

export function OrcamentosListView({
  orcamentos,
  loading,
  showInactive,
  margemMinimaAlertaPct,
  podeVerCustos,
  onToggleInactive,
  onRefresh,
  onNewOrcamento,
  onOpenEditor,
  onDuplicate,
  onPreviewPdf,
  onGenerateOs,
  generatingOsId,
  onChangeStatus,
  onInactivate,
}: OrcamentosListViewProps) {
  const t = useT();
  const locale = useTagDeIdioma();
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const kpis = useMemo(() => {
    const ativos = orcamentos.filter((o) => o.ativo);
    const emAberto = ativos.filter((o) => o.status === "rascunho" || o.status === "enviado");
    const aprovados = ativos.filter(
      (o) => o.status === "aprovado" || o.status === "convertido_os",
    );
    const valorAberto = emAberto.reduce((s, o) => s + (o.valorTotalCalculado ?? 0), 0);
    const valorAprovado = aprovados.reduce((s, o) => s + (o.valorTotalCalculado ?? 0), 0);
    const margens = podeVerCustos
      ? ativos
          .filter((o) => (o.valorTotalCalculado ?? 0) > 0)
          .map((o) => ((o.lucroLiquidoCalculado ?? 0) / (o.valorTotalCalculado || 1)) * 100)
      : [];
    const margemMedia =
      margens.length > 0 ? margens.reduce((a, b) => a + b, 0) / margens.length : 0;

    return {
      totalAtivos: ativos.length,
      qtdAberto: emAberto.length,
      valorAberto,
      qtdAprovados: aprovados.length,
      valorAprovado,
      margemMedia,
    };
  }, [orcamentos, podeVerCustos]);

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return orcamentos.filter((o) => {
      if (!showInactive && !o.ativo) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      const servicos = o.itens.map((it) => it.tituloServico).join(" ");
      return `${o.codigoExibicao} ${o.cliente.nomeRazao} ${o.cliente.solicitanteNome ?? ""} ${servicos}`
        .toLowerCase()
        .includes(q);
    });
  }, [orcamentos, searchQ, statusFilter, showInactive]);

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
              {t("Orçamentos")}
            </h1>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--crm-accent-soft)",
                color: "var(--crm-accent)",
              }}
            >
              <Database className="h-3.5 w-3.5" />
              {loading ? t("Sincronizando...") : t("Conectado ao CRM")}
            </span>
          </div>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Orçamentos integrados com Contatos, Negócios, Propostas, Catálogo e Motor Técnico")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {podeVerCustos && (
            <Link
              href="/app/cadastros-tecnicos"
              className="crm-pressable inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-[border-color,color] duration-150 hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
                color: "var(--crm-text-muted)",
              }}
            >
              <Sliders className="h-4 w-4" />
              {t("Cadastros Técnicos")}
            </Link>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-[border-color,color] duration-[150ms] ease-[var(--ease-out)] hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          <button
            type="button"
            onClick={onNewOrcamento}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition-[filter,opacity] duration-[150ms] ease-[var(--ease-out)] hover:brightness-95 sm:text-sm"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-4 w-4" />
            {t("Novo Orçamento")}
          </button>
        </div>
      </div>

      {/* Cards de KPIs */}
      <div
        className={`crm-stagger-grid grid grid-cols-1 gap-4 sm:grid-cols-2 ${podeVerCustos ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
      >
        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Em Aberto (Rascunho + Enviado)")}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-extrabold tabular-nums">
              <CountUp value={kpis.valorAberto} format="currency" />
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              {kpis.qtdAberto} {t("un.")}
            </span>
          </div>
        </SpotlightCard>

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Aprovados / O.S.")}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className="font-mono text-2xl font-extrabold tabular-nums"
              style={{ color: "var(--crm-accent)" }}
            >
              <CountUp value={kpis.valorAprovado} format="currency" />
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              {kpis.qtdAprovados} {t("aprov.")}
            </span>
          </div>
        </SpotlightCard>

        {podeVerCustos && (
          <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
            <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
              {t("Margem Média Líquida")}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-extrabold tabular-nums">
                <CountUp value={kpis.margemMedia} format="percent" decimals={1} />
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor:
                    kpis.margemMedia >= margemMinimaAlertaPct
                      ? "var(--crm-accent-soft)"
                      : "var(--crm-coral-soft)",
                  color:
                    kpis.margemMedia >= margemMinimaAlertaPct
                      ? "var(--crm-accent)"
                      : "var(--crm-coral-fg)",
                }}
              >
                {t("Meta")} ≥ {formatNumberBR(margemMinimaAlertaPct, 0, 0)}%
              </span>
            </div>
          </SpotlightCard>
        )}

        <SpotlightCard className="rounded-xl border p-4 shadow-xs sm:p-5">
          <div className="text-xs font-semibold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Total na Carteira Ativa")}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-extrabold tabular-nums">
              <CountUp value={kpis.totalAtivos} suffix={` ${t("orçamentos")}`} />
            </span>
            <span className="text-xs font-medium" style={{ color: "var(--crm-text-muted)" }}>
              {t("Carteira")}
            </span>
          </div>
        </SpotlightCard>
      </div>

      {/* Filtros + Tabela */}
      <section
        className="overflow-hidden rounded-xl border shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 border-b p-4 sm:px-5"
          style={{ borderColor: "var(--crm-border)" }}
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
              placeholder={t("Buscar por número, cliente, solicitante ou serviço...")}
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: "var(--crm-text)" }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PillNav
              size="sm"
              ariaLabel={t("Filtrar orçamentos por status")}
              value={statusFilter}
              onChange={setStatusFilter}
              items={[
                { id: "all", label: t("Todos") },
                { id: "rascunho", label: t("Rascunho") },
                { id: "enviado", label: t("Enviado") },
                { id: "aprovado", label: t("Aprovado") },
                { id: "recusado", label: t("Recusado") },
              ]}
            />

            <label
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs font-semibold"
              style={{
                borderColor: "var(--crm-border)",
                backgroundColor: "var(--crm-surface-muted)",
                color: "var(--crm-text-muted)",
              }}
            >
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => onToggleInactive(e.target.checked)}
                className="accent-[var(--crm-accent)]"
              />
              {t("Inativos")}
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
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
                <th className="px-4 py-3">{t("N° / Rev.")}</th>
                <th className="px-4 py-3">{t("Cliente & Solicitante")}</th>
                <th className="px-4 py-3">{t("Serviços")}</th>
                {podeVerCustos && <th className="px-4 py-3 text-right">{t("Custo")}</th>}
                <th className="px-4 py-3 text-right">{t("Total")}</th>
                <th className="px-4 py-3 text-right">
                  {podeVerCustos ? t("Margem") : t("Semáforo")}
                </th>
                <th className="px-4 py-3">{t("Status")}</th>
                <th className="px-4 py-3 text-right">{t("Ações")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={podeVerCustos ? 8 : 7}
                    className="px-4 py-12 text-center text-sm"
                    style={{ color: "var(--crm-text-subtle)" }}
                  >
                    {t("Nenhum orçamento encontrado neste filtro. Clique em + Novo Orçamento para criar uma cotação.")}
                  </td>
                </tr>
              ) : (
                filtered.map((o) => {
                  const st = STATUS_ORCAMENTO_META[o.status] ?? STATUS_ORCAMENTO_META.rascunho;
                  const sem = o.semaforoMargem ?? "indigo_saudavel";
                  const margemPct =
                    podeVerCustos && (o.valorTotalCalculado ?? 0) > 0
                      ? ((o.lucroLiquidoCalculado ?? 0) / (o.valorTotalCalculado || 1)) * 100
                      : 0;
                  const margemColor =
                    sem === "coral_abaixo_minimo" || (podeVerCustos && margemPct < margemMinimaAlertaPct)
                      ? "var(--crm-coral-fg)"
                      : sem === "ambar_atencao" ||
                          (podeVerCustos && margemPct < margemMinimaAlertaPct + 8)
                        ? "var(--crm-amber-fg)"
                        : "var(--crm-accent)";
                  const margemBg =
                    sem === "coral_abaixo_minimo"
                      ? "var(--crm-coral-soft)"
                      : sem === "ambar_atencao"
                        ? "var(--crm-amber-soft)"
                        : "var(--crm-accent-soft)";

                  return (
                    <tr
                      key={o.id}
                      onDoubleClick={() => onOpenEditor(o)}
                      title={t("Duplo clique para abrir o orçamento")}
                      className="crm-row-hover cursor-pointer border-b transition-colors last:border-b-0 hover:bg-[var(--crm-surface-muted)]/50"
                      style={{
                        borderColor: "var(--crm-border)",
                        opacity: o.ativo ? 1 : 0.55,
                      }}
                    >
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onOpenEditor(o)}
                          className="font-mono text-[13px] font-bold hover:underline"
                          style={{ color: "var(--crm-accent)" }}
                        >
                          {o.codigoExibicao}
                        </button>
                        <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                          {o.atualizadoEm && !Number.isNaN(new Date(o.atualizadoEm).getTime())
                            ? new Date(o.atualizadoEm).toLocaleDateString(locale)
                            : "—"}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="max-w-[220px] truncate text-sm font-semibold" style={{ color: "var(--crm-text)" }}>
                            {o.cliente?.nomeRazao ?? "Sem cliente"}
                          </span>
                          {!o.contactId && (
                            <span
                              className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: "var(--crm-surface-muted)",
                                color: "var(--crm-text-subtle)",
                              }}
                            >
                              {t("Avulso")}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 max-w-[220px] truncate text-xs" style={{ color: "var(--crm-text-muted)" }}>
                          {o.cliente?.solicitanteNome ? `${o.cliente.solicitanteNome} • ` : ""}
                          {o.cliente?.telefoneSolicitante ?? ""}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="max-w-[240px] truncate text-[13px] font-medium" style={{ color: "var(--crm-text)" }}>
                          {o.itens?.[0]?.tituloServico ?? "—"}
                        </div>
                        <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                          {o.itens?.length ?? 0} {(o.itens?.length ?? 0) === 1 ? t("item") : t("itens")} •{" "}
                          {Number(o.itens?.[0]?.quantidade ?? 0).toLocaleString("pt-BR")}{" "}
                          {o.itens?.[0]?.unidadeComercial ?? ""} • {o.formaPagamento ?? "—"}
                        </div>
                      </td>

                      {podeVerCustos && (
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[13px] tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                          {formatBRL(o.custoTotalCalculado ?? 0)}
                        </td>
                      )}

                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-bold tabular-nums">
                        {formatBRL(o.valorTotalCalculado ?? 0)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {podeVerCustos ? (
                          <span className="font-mono text-[13px] font-bold tabular-nums" style={{ color: margemColor }}>
                            {formatNumberBR(margemPct, 1, 2)}%
                          </span>
                        ) : (
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: margemBg, color: margemColor }}
                          >
                            {t(SEMAFORO_LABELS[sem])}
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: st.bg, color: st.color }}
                          >
                            {t(STATUS_LABELS[o.status] ?? "Rascunho")}
                          </span>
                          {o.enviadoWhatsappEm && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold"
                              style={{ color: "var(--crm-accent)" }}
                            >
                              <MessageCircle className="h-3 w-3" />
                              {t("WhatsApp")} · {new Date(o.enviadoWhatsappEm).toLocaleDateString(locale)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenEditor(o)}
                            title={t("Abrir Editor")}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t("Editar")}
                          </button>

                          <button
                            type="button"
                            onClick={() => onPreviewPdf(o)}
                            title={t("Visualizar Orçamento A4")}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-accent)",
                            }}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {t("PDF")}
                          </button>

                          {o.ativo && o.status === "convertido_os" ? (
                            <Link
                              href="/app/producao"
                              title={t("Abrir Ordem de Serviço na Produção")}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                              {t("Ver O.S.")}
                            </Link>
                          ) : (
                            o.ativo &&
                            onGenerateOs && (
                              <button
                                type="button"
                                disabled={generatingOsId === o.id}
                                onClick={() => onGenerateOs(o)}
                                title={t("Gerar Ordem de Serviço na Produção")}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-600 bg-indigo-600 px-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                {generatingOsId === o.id ? t("Gerando...") : t("Gerar O.S.")}
                              </button>
                            )
                          )}

                          <button
                            type="button"
                            onClick={() => onDuplicate(o)}
                            title={t("Duplicar Orçamento")}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                            style={{
                              borderColor: "var(--crm-border)",
                              color: "var(--crm-text-muted)",
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {t("Duplicar")}
                          </button>

                          {o.status !== "aprovado" && o.status !== "convertido_os" && o.ativo && (
                            <button
                              type="button"
                              onClick={() => onChangeStatus(o, "aprovado")}
                              title={t("Marcar como Aprovado")}
                              aria-label={t("Marcar como Aprovado")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:opacity-85"
                              style={{
                                borderColor: "var(--crm-accent)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}

                          {podeVerCustos && o.ativo && (
                            <button
                              type="button"
                              onClick={() => onInactivate(o)}
                              title={t("Inativar Orçamento")}
                              aria-label={t("Inativar Orçamento")}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition hover:opacity-80"
                              style={{ borderColor: "var(--crm-border)" }}
                            >
                              <Trash2 className="h-4 w-4" style={{ color: "var(--crm-coral-fg)" }} />
                            </button>
                          )}
                        </div>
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
  );
}
