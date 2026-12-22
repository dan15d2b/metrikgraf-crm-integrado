"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Package,
  Search,
  X,
} from "lucide-react";
import { formatCents } from "@/lib/money";

export interface PublicCatalogProduct {
  id: string;
  codigo: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  preco_cents: number;
  moeda: string;
  fotosUrls: string[];
  documentos: Array<{ nome: string; url: string }>;
}

export interface PublicCatalogEmpresa {
  nome: string;
  logoUrl: string | null;
  accentHex: string;
  endereco: string | null;
  localizacaoUrl: string | null;
  horario: string | null;
  whatsappDigits: string | null;
  whatsappDisplay: string | null;
}

export function VitrineCatalogoClient({
  empresa,
  produtos,
}: {
  empresa: PublicCatalogEmpresa;
  produtos: PublicCatalogProduct[];
}) {
  const [search, setSearch] = useState("");
  const [categoria, setCategoria] = useState("Todas");
  const [selected, setSelected] = useState<PublicCatalogProduct | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);

  const categorias = useMemo(() => {
    const set = new Set<string>();
    for (const p of produtos) {
      if (p.categoria?.trim()) set.add(p.categoria.trim());
    }
    return ["Todas", ...Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"))];
  }, [produtos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return produtos.filter((p) => {
      if (categoria !== "Todas" && (p.categoria?.trim() || "") !== categoria) return false;
      if (!q) return true;
      return `${p.nome} ${p.codigo} ${p.categoria ?? ""} ${p.descricao ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [produtos, search, categoria]);

  const buildWhatsAppLink = (produto?: PublicCatalogProduct) => {
    const msg = produto
      ? `Olá! Vi o item *${produto.nome}* (cód. ${produto.codigo}) no catálogo de ${empresa.nome} e gostaria de solicitar um orçamento.`
      : `Olá! Estou vendo o catálogo de ${empresa.nome} e gostaria de tirar uma dúvida / pedir um orçamento.`;
    if (empresa.whatsappDigits && empresa.whatsappDigits.length >= 10) {
      const num = empresa.whatsappDigits.startsWith("55")
        ? empresa.whatsappDigits
        : `55${empresa.whatsappDigits}`;
      return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="min-h-dvh bg-surface-elevated text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3.5">
            {empresa.logoUrl ? (
              <img
                src={empresa.logoUrl}
                alt={empresa.nome}
                className="h-11 max-w-[160px] object-contain"
              />
            ) : (
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl text-base font-extrabold text-white"
                style={{ backgroundColor: empresa.accentHex }}
              >
                {empresa.nome.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
                {empresa.nome}
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                Catálogo de Produtos & Modelos
              </p>
            </div>
          </div>

          <a
            href={buildWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Falar no WhatsApp
          </a>
        </div>

        {(empresa.endereco || empresa.horario) && (
          <div className="border-t border-border bg-surface-elevated">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-2.5 text-xs text-muted-foreground sm:px-6">
              {empresa.endereco && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-text-subtle" />
                  {empresa.endereco}
                  {empresa.localizacaoUrl && (
                    <a
                      href={empresa.localizacaoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-1 font-semibold underline"
                      style={{ color: empresa.accentHex }}
                    >
                      Ver no mapa
                    </a>
                  )}
                </span>
              )}
              {empresa.horario && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-text-subtle" />
                  {empresa.horario}
                </span>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Busca e Categorias */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-subtle" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar produto, acabamento ou modelo..."
              className="h-10 w-full rounded-xl border border-border bg-surface pr-3 pl-10 text-sm text-foreground shadow-2xs outline-hidden focus:border-primary"
            />
          </div>

          {categorias.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {categorias.map((cat) => {
                const active = categoria === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoria(cat)}
                    className="rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                    style={{
                      backgroundColor: active ? empresa.accentHex : "#ffffff",
                      borderColor: active ? empresa.accentHex : "#e2e8f0",
                      color: active ? "#ffffff" : "#475569",
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Grade de Produtos */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-text-subtle" />
            <p className="mt-3 text-sm font-semibold text-foreground">
              Nenhum produto encontrado neste filtro.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const cover = p.fotosUrls[0] ?? null;
              return (
                <article
                  key={p.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs transition hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(p);
                      setPhotoIdx(0);
                    }}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-surface-elevated text-left"
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={p.nome}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-text-subtle">
                        <Package className="h-12 w-12" />
                      </div>
                    )}
                    {p.fotosUrls.length > 1 && (
                      <span className="absolute right-2.5 bottom-2.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                        +{p.fotosUrls.length - 1} fotos
                      </span>
                    )}
                    {p.categoria && (
                      <span className="absolute top-2.5 left-2.5 rounded-md bg-surface/95 px-2 py-0.5 text-[11px] font-bold text-foreground shadow-2xs">
                        {p.categoria}
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h2 className="text-base font-bold text-foreground">{p.nome}</h2>
                      {p.descricao && (
                        <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {p.descricao}
                        </p>
                      )}
                      {p.documentos.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {p.documentos.map((doc, idx) => (
                            <a
                              key={idx}
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-surface-elevated"
                            >
                              <FileText className="h-3 w-3 text-error-fg" />
                              <span className="max-w-[160px] truncate">{doc.nome}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-text-subtle">
                          Referência
                        </span>
                        <span className="text-sm font-extrabold text-foreground">
                          {p.preco_cents > 0 ? formatCents(p.preco_cents, p.moeda) : "Sob consulta"}
                        </span>
                      </div>
                      <a
                        href={buildWhatsAppLink(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition hover:brightness-95"
                        style={{ backgroundColor: empresa.accentHex }}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Orçar
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Detalhes / Galeria */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h3 className="text-base font-extrabold text-foreground">{selected.nome}</h3>
                <p className="text-xs text-muted-foreground">
                  Cód. {selected.codigo}
                  {selected.categoria ? ` • ${selected.categoria}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Fechar"
                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-surface-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-4">
              {selected.fotosUrls.length > 0 && (
                <div className="relative overflow-hidden rounded-xl bg-surface-elevated">
                  <img
                    src={selected.fotosUrls[photoIdx] ?? selected.fotosUrls[0]}
                    alt={selected.nome}
                    className="max-h-[360px] w-full object-contain"
                  />
                  {selected.fotosUrls.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoIdx((i) => (i - 1 + selected.fotosUrls.length) % selected.fotosUrls.length)
                        }
                        aria-label="Foto anterior"
                        className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-surface/90 p-1.5 shadow-sm"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoIdx((i) => (i + 1) % selected.fotosUrls.length)}
                        aria-label="Próxima foto"
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-surface/90 p-1.5 shadow-sm"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </>
                  )}
                </div>
              )}

              {selected.descricao && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {selected.descricao}
                </p>
              )}

              {selected.documentos.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Documentos & Modelos (PDF)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selected.documentos.map((doc, idx) => (
                      <a
                        key={idx}
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-elevated"
                      >
                        <FileText className="h-3.5 w-3.5 text-error-fg" />
                        {doc.nome}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <div>
                  <span className="block text-xs text-muted-foreground">Valor de referência</span>
                  <strong className="text-lg font-extrabold text-foreground">
                    {selected.preco_cents > 0
                      ? formatCents(selected.preco_cents, selected.moeda)
                      : "Sob consulta"}
                  </strong>
                </div>
                <a
                  href={buildWhatsAppLink(selected)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Solicitar Orçamento no WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
