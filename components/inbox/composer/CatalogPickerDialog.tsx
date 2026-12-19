"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, ExternalLink, FileText, ImageIcon, Search, Send, X } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { formatCents } from "@/lib/money";
import type { Produto } from "@/lib/schemas/produtos";
import { useT } from "@/hooks/i18n/useT";

interface CatalogDocItem {
  path: string;
  nome: string;
  tamanho_bytes?: number;
}

export function CatalogPickerDialog({
  open,
  onOpenChange,
  conversationId,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  conversationId: string;
}) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [products, setProducts] = useState<Produto[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [includePhoto, setIncludePhoto] = useState(true);
  const [includeCatalogLink, setIncludeCatalogLink] = useState(true);
  const [selectedDocPath, setSelectedDocPath] = useState<string>("");
  const [customCaption, setCustomCaption] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get<{ data: Produto[] }>("/api/v1/products");
        if (!active) return;
        const ativos = (res?.data ?? []).filter((p) => p.ativo);
        setProducts(ativos);
        setSelectedId((prev) => prev ?? ativos[0]?.id ?? null);
      } catch {
        if (active) toast.error(t("Não foi possível carregar o catálogo."));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, t]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.nome} ${p.codigo} ${p.categoria ?? ""} ${p.descricao ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [products, search]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId],
  );

  const selectedDocs: CatalogDocItem[] = useMemo(() => {
    const cfg = selectedProduct?.config_tecnica_grafica as Record<string, unknown> | null | undefined;
    if (!cfg || !Array.isArray(cfg.documentos)) return [];
    return cfg.documentos.filter(
      (d): d is CatalogDocItem =>
        Boolean(d) &&
        typeof d === "object" &&
        typeof (d as { path?: unknown }).path === "string" &&
        typeof (d as { nome?: unknown }).nome === "string",
    );
  }, [selectedProduct]);

  if (!open) return null;

  async function handleSendProduct() {
    if (!selectedProduct) return;
    setSending(true);
    try {
      await apiClient.post(`/api/v1/conversations/${conversationId}/send-catalog`, {
        productId: selectedProduct.id,
        includePhoto,
        includeDocumentPath: selectedDocPath || null,
        includeCatalogLink,
        customCaption: customCaption.trim() || undefined,
      });
      toast.success(t("Item do catálogo enviado na conversa!"));
      setCustomCaption("");
      setSelectedDocPath("");
      onOpenChange(false);
    } catch {
      toast.error(t("Falha ao enviar item do catálogo."));
    } finally {
      setSending(false);
    }
  }

  async function handleSendCatalogLinkOnly() {
    setSending(true);
    try {
      await apiClient.post(`/api/v1/conversations/${conversationId}/send-catalog`, {
        sendCatalogLinkOnly: true,
        customCaption: customCaption.trim() || undefined,
      });
      toast.success(t("Link do catálogo enviado na conversa!"));
      setCustomCaption("");
      onOpenChange(false);
    } catch {
      toast.error(t("Falha ao enviar link do catálogo."));
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => !sending && onOpenChange(false)}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <div>
              <h3 className="text-sm font-bold text-foreground">
                {t("Enviar Catálogo / Produto na Conversa")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("Envie foto, detalhes, documento PDF anexo ou o link completo da vitrine.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={() => onOpenChange(false)}
            aria-label={t("Fechar")}
            className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-5 py-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Buscar produto (ex.: Cartão de visita, Banner, Adesivo)...")}
              className="h-9 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm outline-hidden focus:border-primary"
            />
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSendCatalogLinkOnly()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary transition hover:bg-primary/20 disabled:opacity-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t("Enviar só link do Catálogo")}
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border overflow-hidden sm:grid-cols-[1fr_280px] sm:divide-x sm:divide-y-0">
          {/* Lista de Produtos */}
          <div className="max-h-[360px] overflow-y-auto p-3 sm:max-h-[420px]">
            {loading ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                {t("Carregando catálogo...")}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                {t("Nenhum produto ativo encontrado.")}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filtered.map((p) => {
                  const active = p.id === selectedId;
                  const docsCount = Array.isArray(
                    (p.config_tecnica_grafica as Record<string, unknown> | null)?.documentos,
                  )
                    ? ((p.config_tecnica_grafica as Record<string, unknown>).documentos as unknown[])
                        .length
                    : 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(p.id);
                        setSelectedDocPath("");
                      }}
                      className={`flex w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? "border-primary bg-primary/10"
                          : "border-border bg-background hover:bg-muted/50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-foreground">
                          {p.nome}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{p.codigo}</span>
                          {p.categoria && <span>• {p.categoria}</span>}
                          {(p.fotos?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-primary">
                              <ImageIcon className="h-3 w-3" /> {p.fotos.length}
                            </span>
                          )}
                          {docsCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-rose-600">
                              <FileText className="h-3 w-3" /> {docsCount} PDF
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-bold text-foreground">
                        {p.preco_cents > 0
                          ? formatCents(p.preco_cents, p.moeda)
                          : t("Sob consulta")}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Opções de Envio */}
          <div className="flex flex-col justify-between gap-3 bg-muted/20 p-4">
            {selectedProduct ? (
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {t("Produto selecionado")}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-foreground">
                    {selectedProduct.nome}
                  </div>
                  {selectedProduct.descricao && (
                    <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                      {selectedProduct.descricao}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-2.5 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={includePhoto}
                      disabled={(selectedProduct.fotos?.length ?? 0) === 0}
                      onChange={(e) => setIncludePhoto(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>
                      {(selectedProduct.fotos?.length ?? 0) > 0
                        ? t("Enviar foto de capa do produto")
                        : t("Produto sem foto cadastrada")}
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={includeCatalogLink}
                      onChange={(e) => setIncludeCatalogLink(e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{t("Incluir link do catálogo público")}</span>
                  </label>

                  {selectedDocs.length > 0 && (
                    <label className="block space-y-1 pt-1">
                      <span className="block font-semibold text-foreground">
                        {t("Anexar documento do produto (opcional)")}
                      </span>
                      <select
                        value={selectedDocPath}
                        onChange={(e) => setSelectedDocPath(e.target.value)}
                        className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs outline-hidden"
                      >
                        <option value="">{t("Não anexar documento")}</option>
                        {selectedDocs.map((doc) => (
                          <option key={doc.path} value={doc.path}>
                            {doc.nome}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="block space-y-1 pt-1">
                    <span className="block font-semibold text-foreground">
                      {t("Mensagem complementar (opcional)")}
                    </span>
                    <textarea
                      rows={2}
                      value={customCaption}
                      onChange={(e) => setCustomCaption(e.target.value)}
                      placeholder={t("Ex.: Fazemos em couché 300g com verniz localizado...")}
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs outline-hidden focus:border-primary"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-muted-foreground">
                {t("Selecione um produto ao lado.")}
              </div>
            )}

            <button
              type="button"
              disabled={!selectedProduct || sending}
              onClick={() => void handleSendProduct()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-xs transition hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? t("Enviando...") : t("Enviar produto na conversa")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
