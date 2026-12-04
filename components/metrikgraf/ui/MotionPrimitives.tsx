"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * SpotlightCard (referência React Bits — Spotlight Card):
 * Escreve coordenadas do ponteiro apenas no ref da camada de brilho (nunca em React state
 * nem no container pai), mantendo 60fps e respeito à paleta ativa `--crm-accent`.
 */
export function SpotlightCard({
  children,
  className = "",
  style,
  as = "div",
  spotlightRadiusPx = 240,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  as?: "div" | "section" | "article";
  spotlightRadiusPx?: number;
}) {
  const glowRef = useRef<HTMLDivElement>(null);
  const borderRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (glowRef.current) {
      glowRef.current.style.background = `radial-gradient(${spotlightRadiusPx}px circle at ${x}px ${y}px, color-mix(in srgb, var(--crm-accent) 9%, transparent), transparent 72%)`;
      glowRef.current.style.opacity = "1";
    }
    if (borderRef.current) {
      borderRef.current.style.background = `radial-gradient(${Math.round(spotlightRadiusPx * 0.85)}px circle at ${x}px ${y}px, color-mix(in srgb, var(--crm-accent) 26%, transparent), transparent 70%)`;
      borderRef.current.style.opacity = "1";
    }
  };

  const handlePointerLeave = () => {
    if (glowRef.current) glowRef.current.style.opacity = "0";
    if (borderRef.current) borderRef.current.style.opacity = "0";
  };

  const Tag = as;

  return (
    <Tag
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`crm-card-interactive relative overflow-hidden ${className}`}
      style={{
        backgroundColor: "var(--crm-surface)",
        borderColor: "var(--crm-border)",
        ...style,
      }}
    >
      <div
        ref={borderRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200"
        style={{
          padding: "1px",
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200"
      />
      <div className="relative z-[1]">{children}</div>
    </Tag>
  );
}

export interface PillNavItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  disabled?: boolean;
}

/**
 * PillNav (referência React Bits — Pill Nav + Emil Kowalski):
 * Pílula/indicador ativo deslizando em GPU via `transform: translate3d(...)` com
 * `--ease-out` (< 200ms). Funciona mesmo quando o container quebra linhas no mobile.
 */
export function PillNav<T extends string>({
  items,
  value,
  onChange,
  variant = "solid",
  size = "sm",
  fullWidth = false,
  className = "",
  ariaLabel,
}: {
  items: ReadonlyArray<PillNavItem<T>>;
  value: T;
  onChange: (next: T) => void;
  variant?: "solid" | "underline";
  size?: "xs" | "sm";
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<{
    ready: boolean;
    animate: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
  }>({
    ready: false,
    animate: false,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });
  const hasMeasuredRef = useRef(false);

  const measureActive = useCallback(
    (animate: boolean) => {
      const btn = buttonRefs.current.get(value);
      if (!btn) return;
      setIndicator({
        ready: true,
        animate,
        x: btn.offsetLeft,
        y: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
      });
      hasMeasuredRef.current = true;
    },
    [value],
  );

  useLayoutEffect(() => {
    measureActive(hasMeasuredRef.current);
  }, [measureActive, items.length, size, variant, fullWidth]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      measureActive(false);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureActive]);

  const isUnderline = variant === "underline";
  const paddingClass =
    size === "xs"
      ? isUnderline
        ? "px-3 py-1.5 text-xs"
        : "px-3 py-1.5 text-xs"
      : isUnderline
        ? "px-3.5 py-2 text-xs"
        : "px-3.5 py-1.5 text-xs";

  const shouldAnimateIndicator = indicator.animate && !prefersReducedMotion();

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative flex flex-wrap items-center ${
        isUnderline
          ? "gap-1 border-b px-2 pt-1.5"
          : "gap-1 rounded-xl border p-1"
      } ${className}`}
      style={{
        backgroundColor: isUnderline ? "transparent" : "var(--crm-surface-muted)",
        borderColor: "var(--crm-border)",
      }}
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 ${
            isUnderline ? "rounded-none border-b-2" : "rounded-lg shadow-xs"
          }`}
          style={{
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
            backgroundColor: isUnderline ? "var(--crm-accent-soft)" : "var(--crm-accent)",
            borderColor: isUnderline ? "var(--crm-accent)" : undefined,
            transition: shouldAnimateIndicator
              ? "transform 180ms var(--crm-ease-out), width 180ms var(--crm-ease-out), height 180ms var(--crm-ease-out)"
              : "none",
          }}
        />
      )}

      {items.map((item) => {
        const active = item.id === value;
        const fallbackActiveBg = !indicator.ready && active;
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(item.id, el);
              } else {
                buttonRefs.current.delete(item.id);
              }
            }}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={`no-press relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors duration-150 ${
              !active ? "hover:text-[var(--crm-text)]" : ""
            } ${fullWidth ? "flex-1" : ""} ${paddingClass} disabled:cursor-not-allowed disabled:opacity-50`}
            style={{
              backgroundColor: fallbackActiveBg
                ? isUnderline
                  ? "var(--crm-accent-soft)"
                  : "var(--crm-accent)"
                : "transparent",
              color: active
                ? isUnderline
                  ? "var(--crm-accent)"
                  : "var(--crm-accent-fg)"
                : "var(--crm-text-muted)",
            }}
          >
            {item.icon}
            {item.shortLabel ? (
              <>
                <span className="hidden md:inline">{item.label}</span>
                <span className="md:hidden">{item.shortLabel}</span>
              </>
            ) : (
              <span>{item.label}</span>
            )}
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}

/**
 * CountUp (referência React Bits — Count Up):
 * Anima apenas métricas de KPI ao carregar/alterar usando `requestAnimationFrame`
 * e curva cubic-ease-out, sem provocar hydration mismatch e respeitando reduced-motion.
 */
export function CountUp({
  value,
  format = "number",
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs = 240,
  className = "",
}: {
  value: number;
  format?: "currency" | "percent" | "number";
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState<number>(0);
  const currentRef = useRef<number>(0);

  useEffect(() => {
    if (!Number.isFinite(value)) {
      currentRef.current = 0;
      const id = requestAnimationFrame(() => setDisplayValue(0));
      return () => cancelAnimationFrame(id);
    }

    if (prefersReducedMotion() || durationMs <= 0) {
      currentRef.current = value;
      const id = requestAnimationFrame(() => setDisplayValue(value));
      return () => cancelAnimationFrame(id);
    }

    const startValue = currentRef.current;
    const delta = value - startValue;
    if (Math.abs(delta) < 1e-6) {
      const id = requestAnimationFrame(() => setDisplayValue(value));
      return () => cancelAnimationFrame(id);
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  let formatted = "";
  if (format === "currency") {
    formatted = formatBRL(displayValue);
  } else if (format === "percent") {
    formatted = `${formatNumberBR(displayValue, decimals, Math.max(decimals, 2))}%`;
  } else {
    formatted = formatNumberBR(displayValue, decimals, decimals);
  }

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
