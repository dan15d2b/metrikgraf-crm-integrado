"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { INPUT_BASE } from "@/components/metrikgraf/cadastros/CadastrosShared";
import { useT } from "@/hooks/i18n/useT";

export interface SearchableSelectOption {
  value: string;
  label: string;
  group?: string;
  subtitle?: string;
  rightText?: string;
  searchText?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  allowClear?: boolean;
  clearLabel?: string;
  resetOnSelect?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  portal?: boolean;
  hideIcon?: boolean;
  /** Permite digitar diretamente no próprio campo para filtrar e selecionar com Enter. */
  inlineSearch?: boolean;
  minMenuWidth?: number;
  triggerClassName?: string;
  triggerStyle?: React.CSSProperties;
  /** Botão fixo no rodapé do menu (ex.: "+ Novo substrato") que recebe o texto digitado. */
  footerAction?: {
    label: string;
    onClick: (typedQuery: string) => void;
  };
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  allowClear = false,
  clearLabel,
  resetOnSelect = false,
  disabled = false,
  ariaLabel,
  portal = true,
  hideIcon = false,
  inlineSearch = false,
  minMenuWidth = 260,
  triggerClassName,
  triggerStyle,
  footerAction,
}: SearchableSelectProps) {
  const t = useT();
  const placeholderText = placeholder ?? t("Selecionar...");
  const searchPlaceholderText = searchPlaceholder ?? t("Digite para buscar...");
  const emptyText = emptyLabel ?? t("Nenhum item encontrado.");
  const clearText = clearLabel ?? t("Limpar seleção");

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => (resetOnSelect ? undefined : options.find((opt) => opt.value === value)),
    [options, resetOnSelect, value]
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return options;
    const tokens = q.split(/\s+/).filter(Boolean);
    return options.filter((opt) => {
      const hay = normalizeText(
        `${opt.label} ${opt.group ?? ""} ${opt.subtitle ?? ""} ${opt.rightText ?? ""} ${opt.searchText ?? ""}`
      );
      return tokens.every((token) => hay.includes(token));
    });
  }, [options, query]);

  const groupedOptions = useMemo(() => {
    const groups: Array<{ group: string | null; items: SearchableSelectOption[] }> = [];
    const indexMap = new Map<string, number>();

    for (const opt of filteredOptions) {
      const key = opt.group ?? "";
      const existingIdx = indexMap.get(key);
      if (existingIdx !== undefined) {
        groups[existingIdx]!.items.push(opt);
      } else {
        indexMap.set(key, groups.length);
        groups.push({ group: opt.group ?? null, items: [opt] });
      }
    }
    return groups;
  }, [filteredOptions]);

  useLayoutEffect(() => {
    if (!open || !portal) return;

    const updatePosition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(vw - 16, Math.max(rect.width, minMenuWidth));
      const left = Math.max(8, Math.min(rect.left, vw - width - 8));
      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < 280 && spaceAbove > spaceBelow;
      const top = openUpward ? Math.max(8, rect.top - 6) : Math.min(vh - 60, rect.bottom + 4);
      setMenuPos({ top, left, width, openUpward });
    };

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, portal, minMenuWidth]);

  useEffect(() => {
    if (!open) return;

    const rafId = !inlineSearch
      ? requestAnimationFrame(() => {
          searchInputRef.current?.focus();
        })
      : 0;

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
        setQuery("");
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, inlineSearch]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery("");
    setActiveIdx(0);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredOptions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % filteredOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredOptions[Math.min(activeIdx, filteredOptions.length - 1)];
      if (target) handleSelect(target.value);
    }
  };

  const dropdownContent = (
    <div
      ref={menuRef}
      className={
        portal
          ? "crm-popover-panel fixed z-[90] overflow-hidden rounded-xl border border-border-strong bg-surface text-foreground shadow-2xl"
          : "crm-popover-panel absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border shadow-xl"
      }
      style={
        portal && menuPos
          ? {
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              transform: menuPos.openUpward ? "translateY(-100%)" : undefined,
              backgroundColor: "var(--crm-surface, #ffffff)",
              borderColor: "var(--crm-border-strong, #cbd5e1)",
              color: "var(--crm-text, #0f172a)",
              ["--popover-origin" as string]: menuPos.openUpward ? "bottom center" : "top center",
            }
          : ({
              backgroundColor: "var(--crm-surface, #ffffff)",
              borderColor: "var(--crm-border-strong, #cbd5e1)",
              color: "var(--crm-text, #0f172a)",
              "--popover-origin": "top center",
            } as React.CSSProperties)
      }
    >
      {!inlineSearch && (
        <div
          className="flex items-center gap-2 border-b px-3 py-2"
          style={{
            backgroundColor: "var(--crm-surface-muted, #f8fafc)",
            borderColor: "var(--crm-border, #e2e8f0)",
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-accent, #0284c7)" }} />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder={searchPlaceholderText}
            className="w-full bg-transparent text-xs outline-hidden"
            style={{ color: "var(--crm-text, #0f172a)" }}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIdx(0);
                searchInputRef.current?.focus();
              }}
              aria-label={t("Limpar busca")}
              className="rounded-sm p-0.5 transition hover:opacity-80"
              style={{ color: "var(--crm-text-subtle, #64748b)" }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      <div className="max-h-72 overflow-y-auto py-1">
        {allowClear && !query.trim() && (
          <button
            type="button"
            onClick={() => handleSelect("")}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-surface-elevated"
            style={{
              backgroundColor: !value ? "var(--crm-accent-soft, #e0f2fe)" : "transparent",
              color: !value ? "var(--crm-accent, #0369a1)" : "var(--crm-text-muted, #475569)",
            }}
          >
            <span className="truncate font-medium">{clearText}</span>
            {!value && <Check className="h-3.5 w-3.5 shrink-0" />}
          </button>
        )}

        {filteredOptions.length === 0 ? (
          <div className="px-3 py-5 text-center text-xs" style={{ color: "var(--crm-text-subtle, #64748b)" }}>
            {emptyText}
          </div>
        ) : (
          (() => {
            let flatCounter = -1;
            return groupedOptions.map((grp) => (
              <div key={grp.group ?? "__ungrouped"}>
                {grp.group && (
                  <div
                    className="sticky top-0 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--crm-surface-muted, #f1f5f9)",
                      color: "var(--crm-text-subtle, #64748b)",
                    }}
                  >
                    {grp.group}
                  </div>
                )}
                {grp.items.map((opt) => {
                  flatCounter += 1;
                  const isHighlighted = flatCounter === activeIdx;
                  const isSelected = !resetOnSelect && opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-info-bg"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--crm-accent-soft, #e0f2fe)"
                          : isHighlighted
                            ? "var(--crm-surface-muted, #f1f5f9)"
                            : "transparent",
                        color: isSelected ? "var(--crm-accent, #0369a1)" : "var(--crm-text, #0f172a)",
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{opt.label}</div>
                        {opt.subtitle && (
                          <div
                            className="truncate text-[11px]"
                            style={{ color: "var(--crm-text-subtle, #64748b)" }}
                          >
                            {opt.subtitle}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {opt.rightText && (
                          <span
                            className="whitespace-nowrap font-mono text-[11px]"
                            style={{
                              color: isSelected
                                ? "var(--crm-accent, #0369a1)"
                                : "var(--crm-text-muted, #475569)",
                            }}
                          >
                            {opt.rightText}
                          </span>
                        )}
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ));
          })()
        )}
      </div>

      {footerAction && (
        <div
          className="border-t p-1.5"
          style={{
            backgroundColor: "var(--crm-surface-muted, #f8fafc)",
            borderColor: "var(--crm-border, #e2e8f0)",
          }}
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const typed = query.trim();
              setOpen(false);
              setQuery("");
              setActiveIdx(0);
              footerAction.onClick(typed);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition hover:brightness-95"
            style={{
              backgroundColor: "var(--crm-accent, #0f172a)",
              borderColor: "var(--crm-accent, #0f172a)",
              color: "var(--crm-accent-fg, #ffffff)",
            }}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {query.trim()
                ? `${footerAction.label} "${query.trim()}"`
                : footerAction.label}
            </span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      {inlineSearch ? (
        <div
          ref={(el) => {
            triggerRef.current = el;
          }}
          className={
            triggerClassName ??
            `${INPUT_BASE} flex items-center justify-between gap-1.5 text-left`
          }
          style={
            triggerStyle ?? {
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: open ? "var(--crm-accent)" : "var(--crm-border-strong)",
              color: selectedOption ? "var(--crm-text)" : "var(--crm-text-muted)",
            }
          }
        >
          <input
            ref={searchInputRef}
            type="text"
            disabled={disabled}
            aria-label={ariaLabel ?? placeholderText}
            value={open ? query : selectedOption ? selectedOption.label : ""}
            placeholder={open ? (selectedOption?.label ?? searchPlaceholderText) : placeholderText}
            onFocus={() => {
              if (disabled) return;
              setQuery("");
              setActiveIdx(0);
              setOpen(true);
            }}
            onClick={() => {
              if (disabled) return;
              if (!open) {
                setQuery("");
                setActiveIdx(0);
                setOpen(true);
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
              if (!open) setOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
            className="min-w-0 flex-1 bg-transparent font-medium text-inherit outline-hidden placeholder:text-text-subtle"
          />
          <ChevronDown
            onClick={() => {
              if (disabled) return;
              if (open) {
                setOpen(false);
                setQuery("");
              } else {
                setQuery("");
                setActiveIdx(0);
                setOpen(true);
                searchInputRef.current?.focus();
              }
            }}
            className={`h-3.5 w-3.5 shrink-0 cursor-pointer transition-transform duration-150 [transition-timing-function:var(--crm-ease-out)] ${open ? "rotate-180" : ""}`}
            style={{ color: "var(--crm-text-subtle)" }}
          />
        </div>
      ) : (
        <button
          ref={(el) => {
            triggerRef.current = el;
          }}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-label={ariaLabel ?? placeholderText}
          onClick={() => {
            if (disabled) return;
            setOpen((prev) => {
              if (prev) setQuery("");
              setActiveIdx(0);
              return !prev;
            });
          }}
          className={
            triggerClassName ??
            `${INPUT_BASE} flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60`
          }
          style={
            triggerStyle ?? {
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: open ? "var(--crm-accent)" : "var(--crm-border-strong)",
              color: selectedOption ? "var(--crm-text)" : "var(--crm-text-muted)",
            }
          }
        >
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            {!hideIcon && (
              <Search
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: open ? "var(--crm-accent)" : "var(--crm-text-subtle)" }}
              />
            )}
            <span className="truncate font-medium">
              {selectedOption ? selectedOption.label : placeholderText}
            </span>
          </span>
          {selectedOption?.rightText && !triggerClassName && (
            <span
              className="hidden shrink-0 font-mono text-[11px] sm:inline"
              style={{ color: "var(--crm-text-subtle)" }}
            >
              {selectedOption.rightText}
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 [transition-timing-function:var(--crm-ease-out)] ${open ? "rotate-180" : ""}`}
            style={{ color: "var(--crm-text-subtle)" }}
          />
        </button>
      )}

      {open && (portal && typeof document !== "undefined" ? createPortal(dropdownContent, document.body) : dropdownContent)}
    </div>
  );
}
