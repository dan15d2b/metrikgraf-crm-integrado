"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Power, Save, Search, Trash2, X } from "lucide-react";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import type { PresetCatalogItem } from "./types";

export const INPUT_BASE =
  "h-10 w-full rounded-lg border px-3 text-xs outline-hidden transition focus-within:ring-1 focus:ring-1";

export function SectionCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`space-y-4 rounded-xl border p-4 ${className}`}
      style={{
        backgroundColor: "var(--crm-surface)",
        borderColor: "var(--crm-border)",
      }}
    >
      {children}
    </div>
  );
}

export function FieldShell({
  label,
  hint,
  colSpan,
  children,
}: {
  label: string;
  hint?: string;
  colSpan?: number;
  children: React.ReactNode;
}) {
  return (
    <div style={colSpan ? { gridColumn: `span ${colSpan} / span ${colSpan}` } : undefined}>
      {label !== "" && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            className="block truncate text-[11px] font-semibold"
            style={{ color: "var(--crm-text-muted)" }}
          >
            {label}
          </label>
          {hint && (
            <span className="shrink-0 text-[10px]" style={{ color: "var(--crm-text-subtle)" }}>
              {hint}
            </span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  colSpan,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  hint?: string;
  colSpan?: number;
}) {
  return (
    <FieldShell label={label} hint={hint} colSpan={colSpan}>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={INPUT_BASE}
        style={{
          backgroundColor: "var(--crm-surface-muted)",
          borderColor: "var(--crm-border-strong)",
          color: "var(--crm-text)",
        }}
      />
    </FieldShell>
  );
}

export function NumericField({
  label,
  value,
  onValueChange,
  min,
  max,
  step,
  integer,
  decimals,
  prefix,
  suffix,
  hint,
  colSpan,
}: {
  label: string;
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  colSpan?: number;
}) {
  return (
    <FieldShell label={label} hint={hint} colSpan={colSpan}>
      <NumericInput
        value={value}
        onValueChange={onValueChange}
        min={min}
        max={max}
        step={step}
        integer={integer}
        decimals={decimals}
        prefix={prefix}
        suffix={suffix}
        className={`${INPUT_BASE} tabular-nums`}
        style={{
          backgroundColor: "var(--crm-surface-muted)",
          borderColor: "var(--crm-border-strong)",
          color: "var(--crm-text)",
        }}
      />
    </FieldShell>
  );
}

/** Campo monetário em reais (R$) sempre formatado com vírgula e 2 casas decimais (`R$ 0,00`). */
export function CurrencyField({
  label,
  value,
  onValueChange,
  min = 0,
  max,
  step = 0.5,
  hint,
  colSpan,
}: {
  label: string;
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  colSpan?: number;
}) {
  return (
    <NumericField
      label={label}
      value={value}
      onValueChange={onValueChange}
      min={min}
      max={max}
      step={step}
      decimals={2}
      prefix="R$"
      hint={hint}
      colSpan={colSpan}
    />
  );
}

/** Campo percentual na escala 0–100 (`%` integrado — ex.: 30, 85). */
export function PercentField({
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  integer,
  decimals,
  hint,
  colSpan,
}: {
  label: string;
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  decimals?: number;
  hint?: string;
  colSpan?: number;
}) {
  return (
    <NumericField
      label={label}
      value={value}
      onValueChange={onValueChange}
      min={min}
      max={max}
      step={step}
      integer={integer}
      decimals={decimals}
      suffix="%"
      hint={hint}
      colSpan={colSpan}
    />
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  colSpan,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string }>;
  hint?: string;
  colSpan?: number;
}) {
  return (
    <FieldShell label={label} hint={hint} colSpan={colSpan}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={INPUT_BASE}
        style={{
          backgroundColor: "var(--crm-surface-muted)",
          borderColor: "var(--crm-border-strong)",
          color: "var(--crm-text)",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
  sublabel,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  sublabel?: string;
}) {
  return (
    <label
      className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition"
      style={{
        backgroundColor: checked ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
        borderColor: checked ? "var(--crm-accent)" : "var(--crm-border)",
        color: "var(--crm-text)",
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--crm-accent)]"
      />
      <div className="min-w-0">
        <div className="font-semibold leading-tight">{label}</div>
        {sublabel && (
          <div className="text-[10.5px]" style={{ color: "var(--crm-text-subtle)" }}>
            {sublabel}
          </div>
        )}
      </div>
    </label>
  );
}

export function FieldGroupLabel({ label, badge }: { label: string; badge?: string }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5"
      style={{ borderColor: "var(--crm-border)" }}
    >
      <span
        className="text-[10.5px] font-bold uppercase tracking-wider"
        style={{ color: "var(--crm-text-subtle)" }}
      >
        {label}
      </span>
      {badge && (
        <span
          className="shrink-0 whitespace-nowrap font-mono text-[10.5px] font-semibold"
          style={{ color: "var(--crm-accent)" }}
        >
          {badge}
        </span>
      )}
    </div>
  );
}

export function FichaHeader({
  title,
  categoryLabel,
  badgeColor,
  isNew,
  presetCode,
  ativo,
  onToggleAtivo,
}: {
  title: string;
  categoryLabel: string;
  badgeColor?: string;
  isNew?: boolean;
  presetCode?: string | null;
  ativo?: boolean;
  onToggleAtivo?: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
            {title}
          </h4>
          {isNew && (
            <span
              className="rounded-sm px-1.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
            >
              {t("Novo Registro")}
            </span>
          )}
        </div>
        <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
          {t("Campos específicos para:")}{" "}
          <strong style={{ color: badgeColor ?? "var(--crm-accent)" }}>{categoryLabel}</strong>
          {presetCode && !/^ge/i.test(presetCode.trim()) ? ` • ${t("Cód.:")} ${presetCode}` : ""}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onToggleAtivo && (
          <button
            type="button"
            onClick={onToggleAtivo}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition"
            style={{
              borderColor: ativo ? "var(--crm-border-strong)" : "var(--crm-coral)",
              backgroundColor: ativo ? "var(--crm-surface-muted)" : "var(--crm-coral-soft)",
              color: ativo ? "var(--crm-text-muted)" : "var(--crm-coral-fg)",
            }}
            title={
              ativo
                ? t("Registro ativo — clique para inativar")
                : t("Inativo — clique para reativar")
            }
          >
            <Power className="h-3 w-3" />
            {ativo ? t("Ativo") : t("Inativo")}
          </button>
        )}
        <span
          className="rounded-full border px-2.5 py-1 text-[10.5px] font-semibold"
          style={{
            borderColor: badgeColor ?? "var(--crm-accent)",
            backgroundColor: "var(--crm-accent-soft)",
            color: badgeColor ?? "var(--crm-accent)",
          }}
        >
          {t("100% Editável")}
        </span>
      </div>
    </div>
  );
}

export function PresetImportBar({
  presets,
  activeFamilia,
  currentCodigo,
  onSelectPreset,
  onOpenModal,
}: {
  presets: PresetCatalogItem[];
  activeFamilia: string;
  currentCodigo: string | null | undefined;
  onSelectPreset: (item: PresetCatalogItem) => void;
  onOpenModal: () => void;
}) {
  const t = useT();
  const familyMatches = presets.filter(
    (p) => p.categoria_familia.toLowerCase() === activeFamilia.toLowerCase()
  );
  const quickList = (familyMatches.length > 0 ? familyMatches : presets).slice(0, 4);

  return (
    <div
      className="rounded-xl border p-3"
      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div
          className="flex items-center gap-1.5 text-[11px] font-semibold"
          style={{ color: "var(--crm-text-muted)" }}
        >
          <Download className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
          <span>{t("Importar Preset do Catálogo Mestre (100% Editável)")}</span>
        </div>
        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[10.5px] font-semibold transition hover:opacity-85"
          style={{
            borderColor: "var(--crm-accent)",
            backgroundColor: "var(--crm-surface)",
            color: "var(--crm-accent)",
          }}
        >
          <Search className="h-3 w-3" />
          {t("Catálogo")} ({presets.length})
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {quickList.map((p) => {
          const isActive = Boolean(currentCodigo && currentCodigo === p.codigo);
          const shortName = p.nome.length > 26 ? `${p.nome.slice(0, 24)}…` : p.nome;
          return (
            <button
              key={p.codigo}
              type="button"
              onClick={() => onSelectPreset(p)}
              title={p.nome}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
              style={{
                borderColor: isActive ? "var(--crm-accent)" : "var(--crm-border-strong)",
                backgroundColor: isActive ? "var(--crm-accent)" : "var(--crm-surface)",
                color: isActive ? "var(--crm-accent-fg)" : "var(--crm-text)",
              }}
            >
              {isActive && <Check className="h-3 w-3 shrink-0" />}
              <span>{shortName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FichaActions({
  isNew,
  saving,
  saveLabel,
  onSave,
  onDuplicate,
  onDelete,
  canDelete = true,
}: {
  isNew?: boolean;
  saving?: boolean;
  saveLabel?: string;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  canDelete?: boolean;
}) {
  const t = useT();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-t pt-4"
      style={{ borderColor: "var(--crm-border)" }}
    >
      <div>
        {canDelete && !isNew && (
          confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDelete();
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
                style={{ backgroundColor: "var(--crm-coral)", color: "#fff" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("Confirmar Inativação")}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border p-1.5 text-xs"
                style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
                title={t("Cancelar")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition hover:opacity-85"
              style={{ borderColor: "var(--crm-border)", color: "var(--crm-coral-fg)" }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("Inativar")}
            </button>
          )
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDuplicate}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition hover:opacity-85"
          style={{
            borderColor: "var(--crm-border-strong)",
            backgroundColor: "var(--crm-surface)",
            color: "var(--crm-text)",
          }}
        >
          <Copy className="h-3.5 w-3.5" />
          {t("Duplicar")}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-xs transition hover:opacity-90 disabled:opacity-60"
          style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
        >
          <Save className="h-3.5 w-3.5" />
          {saving
            ? t("Salvando...")
            : saveLabel ?? (isNew ? t("Cadastrar Registro") : t("Salvar Alterações"))}
        </button>
      </div>
    </div>
  );
}
