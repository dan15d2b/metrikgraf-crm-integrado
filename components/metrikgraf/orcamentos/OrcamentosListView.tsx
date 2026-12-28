"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
} from "lucide-react";
import { CountUp, PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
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

export function isOrcamentoVencido(
  orcamento: Pick<
    OrcamentoRecord,
    "ativo" | "status" | "criadoEm" | "atualizadoEm" | "validadeDias" | "revalidadoEm"
  >,
  nowMs: number,
): boolean {
  if (!orcamento.ativo) return false;
  if (orcamento.status !== "rascunho" && orcamento.status !== "enviado") return false;
  const dias = Number(orcamento.validadeDias ?? 0);
  if (!Number.isFinite(dias) || dias <= 0) return false;
  const baseStr = orcamento.revalidadoEm || orcamento.criadoEm || orcamento.atualizadoEm;
  if (!baseStr) return false;
  const baseMs = new Date(baseStr).getTime();
  if (Number.isNaN(baseMs)) return false;
  return nowMs > baseMs + dias * 86_400_000;
}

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
  onRevalidate?: (orcamento: OrcamentoRecord) => void;
  revalidatingId?: string | null;
  onCopyPublicLink?: (orcamento: OrcamentoRecord) => void;
  copyingLinkId?: string | null;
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
  onRevalidate,
  revalidatingId,
  onCopyPublicLink,
  copyingLinkId,
  onChangeStatus,
  onInactivate,
}: OrcamentosListViewProps) {
  const t = useT();
  const locale = useTagDeIdioma();
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [inactivateTarget, setInactivateTarget] = useState<OrcamentoRecord | null>(null);
  const [nowMs] = useState(() => Date.now());
  const pageSize = 25;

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage]);

  return (
    <div className="mx-auto min-w-0 max-w-[1600px] space-y-4">
      {/* Cabeçalho compacto da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-xl" style={{ color: "var(--crm-text)" }}>
            {t("Orçamentos")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {podeVerCustos && (
            <Link
              href="/app/cadastros-tecnicos"
              className="crm-pressable inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-[border-color,color] duration-150 hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
                color: "var(--crm-text)",
              }}
            >
              <Sliders className="h-3.5 w-3.5" />
              {t("Cadastros Técnicos")}
            </Link>
          )}

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-[border-color,color] duration-[150ms] ease-[var(--ease-out)] hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          <button
            type="button"
            onClick={onNewOrcamento}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold shadow-xs transition-[filter,opacity] duration-[150ms] ease-[var(--ease-out)] hover:brightness-95"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Novo Orçamento")}
          </button>
        </div>
      </div>

      {/* Cards de KPIs */}
      <div
        className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${podeVerCustos ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
      >
        <div
          className="rounded-xl border px-4 py-3.5 shadow-xs"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
            {t("Em Aberto")}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums" style={{ color: "var(--crm-text)" }}>
              <CountUp value={kpis.valorAberto} format="currency" />
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums"
              style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
            >
              {kpis.qtdAberto}
            </span>
          </div>
        </div>

        <div
          className="rounded-xl border px-4 py-3.5 shadow-xs"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
            {t("Aprovados / O.S.")}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span
              className="text-2xl font-bold tabular-nums"
              style={{ color: "var(--crm-accent)" }}
            >
              <CountUp value={kpis.valorAprovado} format="currency" />
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              {kpis.qtdAprovados}
            </span>
          </div>
        </div>

        {podeVerCustos && (
          <div
            className="rounded-xl border px-4 py-3.5 shadow-xs"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            <div className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
              {t("Margem Média Líquida")}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tabular-nums" style={{ color: "var(--crm-text)" }}>
                <CountUp value={kpis.margemMedia} format="percent" decimals={1} />
              </span>
              <span
                className="text-xs font-semibold tabular-nums"
                style={{
                  color:
                    kpis.margemMedia >= margemMinimaAlertaPct
                      ? "var(--crm-text-muted)"
                      : "var(--crm-coral-fg)",
                }}
              >
                {t("Mín.")} {formatNumberBR(margemMinimaAlertaPct, 0, 0)}%
              </span>
            </div>
          </div>
        )}

        <div
          className="rounded-xl border px-4 py-3.5 shadow-xs"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="text-[13px] font-medium" style={{ color: "var(--crm-text-muted)" }}>
            {t("Total na Carteira Ativa")}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums" style={{ color: "var(--crm-text)" }}>
              <CountUp value={kpis.totalAtivos} suffix={` ${t("orçamentos")}`} />
            </span>
          </div>
        </div>
      </div>

      {/* Filtros + Tabela */}
      <section
        className="min-w-0 overflow-hidden rounded-xl border shadow-xs"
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
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
              placeholder={t("Buscar por número, cliente, solicitante ou serviço...")}
              className="w-full bg-transparent text-sm outline-hidden"
              style={{ color: "var(--crm-text)" }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PillNav
              size="sm"
              ariaLabel={t("Filtrar orçamentos por status")}
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              items={[
                { id: "all", label: t("Todos") },
                { id: "rascunho", label: t("Rascunho") },
                { id: "enviado", label: t("Enviado") },
                { id: "aprovado", label: t("Aprovado") },
                { id: "recusado", label: t("Recusado") },
                { id: "convertido_os", label: t("Convertido O.S.") },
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
                onChange={(e) => {
                  onToggleInactive(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--crm-accent)]"
              />
              {t("Inativos")}
            </label>
          </div>
        </div>

        <div className="max-h-[calc(100dvh-290px)] min-h-[280px] overflow-auto">
          <table className="w-full table-auto text-left text-[13.5px]">
            <thead className="sticky top-0 z-10">
              <tr
                className="border-b text-[11px] font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text-muted)",
                }}
              >
                <th className="px-2.5 py-2.5 whitespace-nowrap">{t("N° / Rev.")}</th>
                <th className="px-2.5 py-2.5">{t("Cliente & Solicitante")}</th>
                <th className="px-2.5 py-2.5">{t("Serviços")}</th>
                {podeVerCustos && (
                  <th className="hidden px-2.5 py-2.5 text-right whitespace-nowrap 2xl:table-cell">
                    {t("Custo")}
                  </th>
                )}
                <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{t("Total")}</th>
                <th className="hidden px-2.5 py-2.5 text-right whitespace-nowrap md:table-cell">
                  {podeVerCustos ? t("Margem") : t("Semáforo")}
                </th>
                <th className="px-2.5 py-2.5 whitespace-nowrap">{t("Status")}</th>
                <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{t("Ações")}</th>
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
                paginatedRows.map((o) => {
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
                      <td className="whitespace-nowrap px-2.5 py-2.5 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onOpenEditor(o)}
                          className="text-[14px] font-bold hover:underline"
                          style={{ color: "var(--crm-accent)" }}
                        >
                          {o.codigoExibicao}
                        </button>
                        <div className="mt-0.5 text-[11.5px]" style={{ color: "var(--crm-text-muted)" }}>
                          {o.atualizadoEm && !Number.isNaN(new Date(o.atualizadoEm).getTime())
                            ? new Date(o.atualizadoEm).toLocaleDateString(locale)
                            : "—"}
                        </div>
                      </td>

                      <td className="max-w-[155px] px-2.5 py-2.5 lg:max-w-[180px] 2xl:max-w-[230px]">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[14.5px] font-semibold" style={{ color: "var(--crm-text)" }}>
                            {o.cliente?.nomeRazao ?? "Sem cliente"}
                          </span>
                          {!o.contactId && (
                            <span
                              className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                              style={{
                                backgroundColor: "var(--crm-surface-muted)",
                                color: "var(--crm-text-muted)",
                              }}
                            >
                              {t("Avulso")}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[12.5px]" style={{ color: "var(--crm-text-muted)" }}>
                          {o.cliente?.solicitanteNome ? `${o.cliente.solicitanteNome} • ` : ""}
                          {o.cliente?.telefoneSolicitante ?? ""}
                        </div>
                      </td>

                      <td className="max-w-[155px] px-2.5 py-2.5 lg:max-w-[180px] 2xl:max-w-[230px]">
                        <div className="truncate text-[13.5px] font-medium" style={{ color: "var(--crm-text)" }}>
                          {o.itens?.[0]?.tituloServico ?? "—"}
                        </div>
                        <div className="mt-0.5 truncate text-[11.5px]" style={{ color: "var(--crm-text-muted)" }}>
                          {o.itens?.length ?? 0} {(o.itens?.length ?? 0) === 1 ? t("item") : t("itens")} •{" "}
                          {Number(o.itens?.[0]?.quantidade ?? 0).toLocaleString("pt-BR")}{" "}
                          {o.itens?.[0]?.unidadeComercial ?? ""} • {o.formaPagamento ?? "—"}
                        </div>
                      </td>

                      {podeVerCustos && (
                        <td
                          className="hidden whitespace-nowrap px-2.5 py-2.5 text-right text-[13.5px] font-medium tabular-nums 2xl:table-cell"
                          style={{ color: "var(--crm-text-muted)" }}
                        >
                          {formatBRL(o.custoTotalCalculado ?? 0)}
                        </td>
                      )}

                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right tabular-nums">
                        <div className="text-[14px] font-bold" style={{ color: "var(--crm-text)" }}>
                          {formatBRL(o.valorTotalCalculado ?? 0)}
                        </div>
                        {podeVerCustos && (
                          <div className="mt-0.5 text-[11px] 2xl:hidden" style={{ color: "var(--crm-text-muted)" }}>
                            {t("Custo")}: {formatBRL(o.custoTotalCalculado ?? 0)}
                          </div>
                        )}
                      </td>

                      <td className="hidden whitespace-nowrap px-2.5 py-2.5 text-right md:table-cell">
                        {podeVerCustos ? (
                          <span className="text-[14px] font-bold tabular-nums" style={{ color: margemColor }}>
                            {formatNumberBR(margemPct, 1, 2)}%
                          </span>
                        ) : (
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{ backgroundColor: margemBg, color: margemColor }}
                          >
                            {t(SEMAFORO_LABELS[sem])}
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-2.5">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold"
                              style={{ backgroundColor: st.bg, color: st.color }}
                            >
                              {t(STATUS_LABELS[o.status] ?? "Rascunho")}
                            </span>
                            {o.decisaoCliente?.acao === "pedir_ajuste" &&
                              o.status !== "aprovado" &&
                              o.status !== "convertido_os" && (
                                <span
                                  className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold"
                                  style={{
                                    backgroundColor: "var(--crm-amber-soft)",
                                    color: "var(--crm-amber-fg)",
                                  }}
                                  title={o.decisaoCliente.comentario ?? t("Cliente pediu ajuste pelo link")}
                                >
                                  {t("Ajuste solicitado")}
                                </span>
                              )}
                            {isOrcamentoVencido(o, nowMs) && (
                              <>
                                <span
                                  data-testid={`badge-vencido-${o.id}`}
                                  className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold"
                                  style={{
                                    backgroundColor: "var(--crm-coral-soft)",
                                    color: "var(--crm-coral-fg)",
                                  }}
                                  title={`${t("Validade de")} ${o.validadeDias} ${t("dias expirada")}`}
                                >
                                  {t("Vencido")}
                                </span>
                                {onRevalidate && (
                                  <button
                                    type="button"
                                    data-testid={`btn-revalidar-${o.id}`}
                                    disabled={revalidatingId === o.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRevalidate(o);
                                    }}
                                    onDoubleClick={(e) => e.stopPropagation()}
                                    title={`${t("Renovar validade por mais")} ${o.validadeDias || 15} ${t("dias a partir de hoje")}`}
                                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85 disabled:opacity-50"
                                    style={{
                                      borderColor: "var(--crm-accent)",
                                      backgroundColor: "var(--crm-accent-soft)",
                                      color: "var(--crm-accent)",
                                    }}
                                  >
                                    <RefreshCw
                                      className={`h-2.5 w-2.5 ${revalidatingId === o.id ? "animate-spin" : ""}`}
                                    />
                                    {revalidatingId === o.id ? "..." : t("Revalidar")}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                          {o.enviadoWhatsappEm && (
                            <span
                              className="inline-flex items-center gap-1 text-[11.5px] font-medium"
                              style={{ color: "var(--crm-text-muted)" }}
                            >
                              <MessageCircle className="h-3 w-3 text-emerald-600" />
                              {new Date(o.enviadoWhatsappEm).toLocaleDateString(locale)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenEditor(o)}
                            title={t("Abrir Editor")}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-text)",
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>{t("Editar")}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPreviewPdf(o)}
                            title={t("Visualizar Orçamento A4 (PDF)")}
                            aria-label={t("PDF")}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                            style={{
                              borderColor: "var(--crm-border-strong)",
                              backgroundColor: "var(--crm-surface)",
                              color: "var(--crm-text)",
                            }}
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>

                          {o.ativo && onCopyPublicLink && (
                            <button
                              type="button"
                              disabled={copyingLinkId === o.id}
                              onClick={() => onCopyPublicLink(o)}
                              title={t("Copiar link público de aprovação para o cliente")}
                              aria-label={t("Copiar link público")}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] disabled:opacity-50"
                              style={{
                                borderColor: "var(--crm-border-strong)",
                                backgroundColor: "var(--crm-surface)",
                                color: "var(--crm-text)",
                              }}
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {o.ativo && o.status === "convertido_os" ? (
                            <Link
                              href="/app/producao"
                              title={t("Abrir Ordem de Serviço na Produção")}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition hover:opacity-85"
                              style={{
                                borderColor: "var(--crm-accent)",
                                backgroundColor: "var(--crm-accent-soft)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                              <span>{t("O.S.")}</span>
                            </Link>
                          ) : (
                            o.ativo &&
                            onGenerateOs && (
                              <button
                                type="button"
                                disabled={generatingOsId === o.id}
                                onClick={() => onGenerateOs(o)}
                                title={t("Gerar Ordem de Serviço na Produção")}
                                className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition hover:brightness-95 disabled:opacity-50"
                                style={{
                                  backgroundColor: "var(--crm-accent)",
                                  color: "var(--crm-accent-fg)",
                                }}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                <span>{generatingOsId === o.id ? "..." : t("O.S.")}</span>
                              </button>
                            )
                          )}

                          <button
                            type="button"
                            onClick={() => onDuplicate(o)}
                            title={t("Duplicar Orçamento")}
                            aria-label={t("Duplicar")}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                            style={{
                              borderColor: "var(--crm-border)",
                              color: "var(--crm-text-muted)",
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>

                          {o.status !== "aprovado" && o.status !== "convertido_os" && o.ativo && (
                            <button
                              type="button"
                              onClick={() => onChangeStatus(o, "aprovado")}
                              title={t("Marcar como Aprovado")}
                              aria-label={t("Marcar como Aprovado")}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition hover:opacity-85"
                              style={{
                                borderColor: "var(--crm-accent)",
                                color: "var(--crm-accent)",
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {podeVerCustos && o.ativo && (
                            <button
                              type="button"
                              onClick={() => setInactivateTarget(o)}
                              title={t("Inativar Orçamento")}
                              aria-label={t("Inativar Orçamento")}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border transition hover:opacity-80"
                              style={{ borderColor: "var(--crm-border)" }}
                            >
                              <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--crm-coral-fg)" }} />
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

        {filtered.length > 0 && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs"
            style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
          >
            <span className="tabular-nums">
              {t("Mostrando")} {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} {t("de")}{" "}
              {filtered.length} {t("orçamentos")}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 rounded-lg border px-2.5 font-semibold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-40"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  {t("Anterior")}
                </button>
                <span className="px-1.5 font-semibold tabular-nums" style={{ color: "var(--crm-text)" }}>
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 rounded-lg border px-2.5 font-semibold transition hover:bg-[var(--crm-surface-muted)] disabled:opacity-40"
                  style={{ borderColor: "var(--crm-border)" }}
                >
                  {t("Próxima")}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {inactivateTarget && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
          onClick={() => setInactivateTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="inactivate-orcamento-title"
        >
          <div
            className="crm-modal-panel w-full max-w-md rounded-xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
              color: "var(--crm-text)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="inactivate-orcamento-title" className="text-base font-bold">
              {t("Inativar orçamento?")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--crm-text-muted)" }}>
              {t("Tem certeza que deseja inativar o orçamento")}{" "}
              <strong style={{ color: "var(--crm-text)" }}>#{inactivateTarget.codigoExibicao}</strong>{" "}
              {t("de")}{" "}
              <strong style={{ color: "var(--crm-text)" }}>
                {inactivateTarget.cliente?.nomeRazao || t("Sem cliente")}
              </strong>
              ?{" "}
              {t(
                "Ele sairá da lista ativa, mas continuará disponível ao marcar o filtro Inativos.",
              )}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setInactivateTarget(null)}
                className="inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-semibold transition hover:opacity-85"
                style={{
                  borderColor: "var(--crm-border-strong)",
                  backgroundColor: "var(--crm-surface)",
                  color: "var(--crm-text)",
                }}
              >
                {t("Cancelar")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = inactivateTarget;
                  setInactivateTarget(null);
                  onInactivate(target);
                }}
                className="inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--crm-coral-soft)",
                  color: "var(--crm-coral-fg)",
                }}
              >
                {t("Confirmar inativação")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
