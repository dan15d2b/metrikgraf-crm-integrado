"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Paleta executiva padrão Tremor Raw (Azul Marinho, Azul Aço, Ardósia e Esmeralda Sóbria).
 * Funciona com contraste limpo em tema claro e escuro sem cores "papagaiadas".
 */
export const TREMOR_CHART_COLORS = {
  navy: "#1e40af",
  steel: "#0284c7",
  slate: "#64748b",
  teal: "#0f766e",
  amber: "#d97706",
  coral: "#dc2626",
} as const;

export const TREMOR_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-surface)",
  borderColor: "var(--color-border-strong)",
  borderWidth: "1px",
  borderStyle: "solid",
  borderRadius: "10px",
  color: "var(--color-text)",
  fontSize: "12px",
  boxShadow: "var(--shadow-md)",
  padding: "8px 12px",
};

export const TREMOR_AXIS_TICK = {
  fontSize: 11,
  fill: "var(--color-text-subtle)",
} as const;

export const TREMOR_GRID_PROPS = {
  strokeDasharray: "3 3",
  vertical: false,
  stroke: "var(--color-border)",
  strokeOpacity: 0.75,
} as const;

export interface TremorKpiCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  tone?: "default" | "accent" | "warning" | "danger" | "positive";
  className?: string;
}

/** Card de KPI enxuto inspirado no Tremor Raw (bordas finas, foco no número tabular). */
export function TremorKpiCard({
  title,
  value,
  subtitle,
  icon,
  badge,
  tone = "default",
  className,
}: TremorKpiCardProps) {
  const valueToneClass =
    tone === "accent"
      ? "text-primary"
      : tone === "positive"
        ? "text-emerald-700 dark:text-emerald-400"
        : tone === "warning"
          ? "text-amber-700 dark:text-amber-400"
          : tone === "danger"
            ? "text-red-600 dark:text-red-400"
            : "text-foreground";

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-border-strong sm:p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground">
          {title}
        </span>
        {icon ? <span className="shrink-0 text-muted-foreground">{icon}</span> : null}
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <div className={cn("text-2xl font-bold tracking-tight tabular-nums", valueToneClass)}>
          {value}
        </div>
        {badge}
      </div>

      {subtitle ? (
        <div className="mt-2 text-xs text-muted-foreground">{subtitle}</div>
      ) : null}
    </div>
  );
}
