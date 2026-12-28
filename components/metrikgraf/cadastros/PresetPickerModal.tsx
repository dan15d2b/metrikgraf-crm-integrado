"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Download, Search, X } from "lucide-react";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL } from "@/lib/metrikgraf/format";
import { FAMILY_COLORS, type PresetCatalogItem } from "./types";

export function PresetPickerModal({
  title,
  presets,
  families,
  initialFamily,
  currentCodigo,
  onClose,
  onSelect,
}: {
  title: string;
  presets: PresetCatalogItem[];
  families: Array<{ id: string; label: string }>;
  initialFamily?: string;
  currentCodigo?: string | null;
  onClose: () => void;
  onSelect: (preset: PresetCatalogItem) => void;
}) {
  const t = useT();
  const [queryText, setQueryText] = useState("");
  const [familyFilter, setFamilyFilter] = useState<string>(initialFamily || "all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return presets.filter((p) => {
      if (familyFilter !== "all" && p.categoria_familia !== familyFilter) return false;
      if (!q) return true;
      return (
        p.nome.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        p.categoria_bruta.toLowerCase().includes(q)
      );
    });
  }, [presets, familyFilter, queryText]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="crm-modal-backdrop fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-picker-title"
        className="crm-modal-panel relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div>
            <h3 id="preset-picker-title" className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
              {title}
            </h3>
            <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Selecione qualquer modelo abaixo para carregar na Ficha Técnica e ajustar conforme sua operação.")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar")}
            className="rounded-lg border p-1.5 transition hover:opacity-80"
            style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="space-y-2.5 border-b px-5 py-3"
          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
        >
          <div
            className="flex items-center gap-2 rounded-lg border px-3 py-2"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
            <input
              type="text"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={t("Buscar por nome, código (MAQ-, SUB-, ACB-) ou categoria...")}
              className="w-full bg-transparent text-xs outline-hidden"
              style={{ color: "var(--crm-text)" }}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFamilyFilter("all")}
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition"
              style={{
                borderColor: familyFilter === "all" ? "var(--crm-accent)" : "var(--crm-border)",
                backgroundColor: familyFilter === "all" ? "var(--crm-accent)" : "var(--crm-surface)",
                color: familyFilter === "all" ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
              }}
            >
              {t("Todos")} ({presets.length})
            </button>
            {families.map((f) => {
              const count = presets.filter((p) => p.categoria_familia === f.id).length;
              if (count === 0) return null;
              const active = familyFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFamilyFilter(f.id)}
                  className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition"
                  style={{
                    borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                    backgroundColor: active ? "var(--crm-accent)" : "var(--crm-surface)",
                    color: active ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                  }}
                >
                  {t(f.label)} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {t("Nenhum preset encontrado para este filtro.")}
            </div>
          ) : (
            filtered.map((item) => {
              const selected = currentCodigo === item.codigo;
              const badgeColor = FAMILY_COLORS[item.categoria_familia] ?? "var(--crm-accent)";
              return (
                <button
                  key={item.codigo}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition hover:opacity-95"
                  style={{
                    borderColor: selected ? "var(--crm-accent)" : "var(--crm-border)",
                    backgroundColor: selected ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="truncate text-xs font-bold"
                        style={{ color: "var(--crm-text)" }}
                      >
                        {item.nome}
                      </span>
                      <span
                        className="shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          color: badgeColor,
                        }}
                      >
                        {item.codigo.replace(/^GE-/i, "REF-")}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                      <span>{t("Categoria:")} {item.categoria_bruta.replace(/_/g, " ")}</span>
                      {item.entidade === "maquina" && (
                        <span>
                          • {String(item.payload.formato_max_w_mm)}×{String(item.payload.formato_max_h_mm)} mm •{" "}
                          {String(item.payload.velocidade_nominal)} {String(item.payload.unidade_velocidade)} •{" "}
                          {formatBRL(Number(item.payload.custo_hora_rkw_efetivo ?? 0))}/h
                        </span>
                      )}
                      {item.entidade === "substrato" && (
                        <span>
                          •{" "}
                          {String(item.payload.formato_tipo) === "barra"
                            ? `${String(item.payload.largura_mm)}mm • Barra ${Math.round(Number(item.payload.altura_mm || 6000) / 1000)}m`
                            : String(item.payload.formato_tipo) === "liquido" ||
                                String(item.payload.formato_tipo) === "unidade"
                              ? String(item.payload.unidade_compra)
                              : `${String(item.payload.largura_mm)}×${String(item.payload.altura_mm || t("bobina"))} mm`}{" "}
                          • {formatBRL(Number(item.payload.custo_unitario ?? 0))}/
                          {String(item.payload.unidade_compra)}
                        </span>
                      )}
                      {item.entidade === "acabamento" && (
                        <span>
                          • {t("Unid.:")} {String(item.payload.unidade_calculo)} • {t("Insumo")}{" "}
                          {formatBRL(Number(item.payload.custo_insumo_unitario ?? 0))} • {t("Setup")}{" "}
                          {String(item.payload.tempo_setup_min)} min
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: selected ? "var(--crm-accent)" : "var(--crm-accent-soft)",
                      color: selected ? "var(--crm-accent-fg)" : "var(--crm-accent)",
                    }}
                  >
                    {selected ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    {selected ? t("Selecionado") : t("Carregar")}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
