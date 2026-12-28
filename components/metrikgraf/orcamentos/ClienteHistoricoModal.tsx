"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ClipboardCheck,
  CopyPlus,
  ExternalLink,
  FileText,
  History,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { formatBRL } from "@/lib/metrikgraf/format";
import {
  STATUS_ORCAMENTO_META,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoItemDraft } from "@/lib/metrikgraf/validators/orcamentos";
import { focusOrOpenProducaoOs } from "@/lib/ui/workspace-tabs";
import { isOrcamentoVencido } from "./OrcamentosListView";

interface OsResumoHistorico {
  id: string;
  codigoExibicao?: string;
  numeroSequencial?: number;
  etapaKanban?: string;
  tituloServico?: string;
  valorTotal?: number;
  prazoEntrega?: string | null;
  criadoEm?: string;
  cliente?: { nomeRazao?: string; clienteId?: string | null };
  contactId?: string | null;
}

interface ClienteHistoricoModalProps {
  open: boolean;
  onClose: () => void;
  clienteNome: string;
  contactId?: string | null;
  orcamentosDoCliente: OrcamentoRecord[];
  onOpenOrcamento: (orc: OrcamentoRecord) => void;
  onCopyItemToCurrent: (item: OrcamentoItemDraft) => void;
}

const ETAPA_OS_LABEL: Record<string, string> = {
  aguardando_arte: "Aguardando Arte",
  aprovacao_cliente: "Aprovação Cliente",
  pre_impressao: "Pré-impressão",
  em_producao: "Em Produção",
  acabamento: "Acabamento",
  pronto_retirada: "Pronto p/ Retirada",
  entregue: "Entregue",
};

function normalizeStr(v?: string | null): string {
  return (v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function ClienteHistoricoModal(props: ClienteHistoricoModalProps) {
  if (!props.open) return null;
  return <ClienteHistoricoModalContent {...props} />;
}

function ClienteHistoricoModalContent({
  onClose,
  clienteNome,
  contactId,
  orcamentosDoCliente,
  onOpenOrcamento,
  onCopyItemToCurrent,
}: ClienteHistoricoModalProps) {
  const [tab, setTab] = useState<"orcamentos" | "os">("orcamentos");
  const [osList, setOsList] = useState<OsResumoHistorico[]>([]);
  const [osLoading, setOsLoading] = useState(false);
  const [osError, setOsError] = useState<string | null>(null);
  const [osLoaded, setOsLoaded] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const loadOs = useCallback(async () => {
    const cleanName = clienteNome.trim();
    if (!cleanName && !contactId) {
      setOsList([]);
      setOsLoaded(true);
      return;
    }
    setOsLoading(true);
    setOsError(null);
    try {
      const qs = new URLSearchParams();
      if (cleanName.length >= 2) qs.set("search", cleanName);
      const { data } = await apiClient.get<{ data: { ordens?: OsResumoHistorico[] } }>(
        `/api/v1/mg/ordens-servico?${qs.toString()}`,
      );
      const all = Array.isArray(data?.ordens) ? data.ordens : [];
      const normName = normalizeStr(cleanName);
      const matched = all.filter((os) => {
        const osContact = os.contactId || os.cliente?.clienteId || null;
        if (contactId && osContact && contactId === osContact) return true;
        const osName = normalizeStr(os.cliente?.nomeRazao);
        return normName.length >= 2 && osName.includes(normName);
      });
      setOsList(matched);
      setOsLoaded(true);
    } catch {
      setOsError("Não foi possível carregar as Ordens de Serviço deste cliente agora.");
    } finally {
      setOsLoading(false);
    }
  }, [clienteNome, contactId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cliente-historico-modal-title"
    >
      <div
        data-testid="cliente-historico-modal"
        className="crm-modal-panel flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border-strong bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-elevated px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <History className="h-4 w-4 shrink-0 text-[var(--crm-accent)]" />
            <div className="min-w-0">
              <h3
                id="cliente-historico-modal-title"
                className="truncate text-sm font-bold text-foreground"
              >
                Histórico de {clienteNome || "Cliente"}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Consulte preços praticados anteriormente ou reaproveite um item em 1 clique.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar histórico"
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-surface hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 border-b border-border bg-surface px-4 py-2">
          <button
            type="button"
            onClick={() => setTab("orcamentos")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              tab === "orcamentos"
                ? "border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-accent)]"
                : "border-border-strong bg-surface text-muted-foreground hover:bg-surface-elevated"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Orçamentos ({orcamentosDoCliente.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("os");
              if (!osLoaded && !osLoading) {
                void loadOs();
              }
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              tab === "os"
                ? "border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-accent)]"
                : "border-border-strong bg-surface text-muted-foreground hover:bg-surface-elevated"
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Ordens de Serviço {osLoaded ? `(${osList.length})` : ""}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === "orcamentos" ? (
            orcamentosDoCliente.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-xs text-muted-foreground">
                Nenhum orçamento anterior encontrado para este cliente.
              </div>
            ) : (
              <div className="space-y-2.5">
                {orcamentosDoCliente.map((orc) => {
                  const st = STATUS_ORCAMENTO_META[orc.status] ?? STATUS_ORCAMENTO_META.rascunho;
                  const vencido = isOrcamentoVencido(orc, nowMs);
                  return (
                    <div
                      key={orc.id}
                      className="rounded-lg border border-border-strong bg-surface-elevated/40 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[var(--crm-accent)]">
                            #{orc.codigoExibicao}
                          </span>
                          <span
                            className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: st.bg, color: st.color }}
                          >
                            {st.label}
                          </span>
                          {vencido && (
                            <span
                              className="inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                              style={{
                                backgroundColor: "var(--crm-coral-soft)",
                                color: "var(--crm-coral-fg)",
                              }}
                            >
                              Vencido
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {orc.atualizadoEm
                              ? new Date(orc.atualizadoEm).toLocaleDateString("pt-BR")
                              : "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold tabular-nums text-foreground">
                            {formatBRL(orc.valorTotalCalculado ?? 0)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenOrcamento(orc);
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-strong bg-surface px-2 text-[11px] font-semibold text-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Abrir
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 divide-y divide-border rounded-md border border-border bg-surface">
                        {orc.itens.map((it) => (
                          <div
                            key={it.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-semibold text-foreground">
                                {it.tituloServico || "Item sem título"}
                              </span>
                              <span className="ml-2 text-[11px] text-muted-foreground">
                                {Number(it.quantidade || 0).toLocaleString("pt-BR")}{" "}
                                {it.unidadeComercial}
                                {it.planos[0]?.larguraCm && it.planos[0]?.alturaCm
                                  ? ` • ${it.planos[0].larguraCm}×${it.planos[0].alturaCm} cm`
                                  : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onCopyItemToCurrent(it);
                                onClose();
                              }}
                              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-info/40 bg-info-bg px-2 text-[11px] font-semibold text-info-fg transition hover:opacity-90"
                              title="Copia todas as configurações técnicas deste item para o orçamento atual"
                            >
                              <CopyPlus className="h-3 w-3" />
                              Reaproveitar item
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : osLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Buscando Ordens de Serviço do cliente...
            </div>
          ) : osError ? (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-lg border border-error/40 bg-error-bg p-6 text-center text-xs text-error-fg">
              <AlertTriangle className="h-5 w-5" />
              <span>{osError}</span>
              <button
                type="button"
                onClick={() => void loadOs()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-elevated"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Tentar novamente
              </button>
            </div>
          ) : osList.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-xs text-muted-foreground">
              Nenhuma Ordem de Serviço encontrada para este cliente.
            </div>
          ) : (
            <div className="space-y-2">
              {osList.map((os) => {
                const cod =
                  os.codigoExibicao ||
                  (os.numeroSequencial ? `OS-${os.numeroSequencial}` : "O.S.");
                return (
                  <div
                    key={os.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface-elevated/40 p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[var(--crm-accent)]">{cod}</span>
                        <span className="rounded-full bg-info-bg px-2 py-0.5 text-[11px] font-semibold text-info-fg">
                          {ETAPA_OS_LABEL[os.etapaKanban ?? ""] ?? os.etapaKanban ?? "Em aberto"}
                        </span>
                      </div>
                      <div className="mt-1 truncate font-medium text-foreground">
                        {os.tituloServico || "Serviço gráfico"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-extrabold tabular-nums text-foreground">
                        {formatBRL(os.valorTotal ?? 0)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          focusOrOpenProducaoOs(os.id, cod);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Abrir O.S.
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
