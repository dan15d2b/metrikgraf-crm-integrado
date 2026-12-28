"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { isIncompleteNumericInput } from "@/lib/metrikgraf/orcamentos/numberFormat";

type FlushCallback = () => void;

/**
 * Registro leve de inputs ativos em edição.
 * Permite confirmar imediatamente qualquer valor pendente antes de atalhos globais (F1/F2/F5)
 * ou cliques em botões de ação (Salvar, Proposta, WhatsApp, Gerar O.S.).
 */
const activeFlushers = new Set<FlushCallback>();

export function flushActiveSafeInputs(): void {
  const snapshot = Array.from(activeFlushers);
  for (const fn of snapshot) {
    try {
      fn();
    } catch {
      // ignora erro isolado de componente desmontado
    }
  }
}

export interface SafeLiveInputProps {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
  title?: string;
  className?: string;
  align?: "left" | "right" | "center";
  disabled?: boolean;
  /** Ativa recálculo automático enquanto o usuário digita (padrão: true). */
  live?: boolean;
  /** Tempo de espera (ms) após parar de digitar para disparar onCommit ao vivo (padrão: 180ms). */
  debounceMs?: number;
  /** Seleciona o conteúdo ao focar (padrão: true). */
  selectOnFocus?: boolean;
  /**
   * Permite disparar onCommit ao vivo quando o campo é limpo para "" (padrão: false,
   * evitando limpar preço/margem antes do usuário terminar de apagar e digitar o novo valor).
   */
  liveCommitEmpty?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  "aria-label"?: string;
  "data-testid"?: string;
}

/**
 * Input de edição segura com recálculo ao vivo:
 * - Mantém string local enquanto focado (nunca trava Backspace nem pula o cursor).
 * - Dispara `onCommit` automaticamente após breve pausa na digitação (debounce),
 *   sem esperar o usuário clicar fora do campo.
 * - Nunca dispara `onCommit` ao focar e sair sem ter alterado o texto.
 * - Responde a `flushActiveSafeInputs()` para garantir que F1/F2/F5/Salvar sempre usem o valor atual.
 * - `Escape` cancela o timer e restaura o valor original de antes da edição.
 */
export function SafeLiveInput({
  value,
  onCommit,
  placeholder,
  title,
  className = "",
  align = "left",
  disabled = false,
  live = true,
  debounceMs = 180,
  selectOnFocus = true,
  liveCommitEmpty = false,
  inputMode,
  "aria-label": ariaLabel,
  "data-testid": dataTestId,
}: SafeLiveInputProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);

  const onCommitRef = useRef(onCommit);
  useEffect(() => {
    onCommitRef.current = onCommit;
  }, [onCommit]);

  const textRef = useRef(text);
  const editingRef = useRef(editing);

  const initialOnFocusRef = useRef(value);
  const lastCommittedRef = useRef(value);
  const dirtyRef = useRef(false);
  const didLiveCommitRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const commitNow = useCallback(
    (forceClose: boolean) => {
      clearPendingTimer();
      const current = textRef.current;
      const shouldCommit = dirtyRef.current && current !== lastCommittedRef.current;
      if (forceClose) {
        editingRef.current = false;
        setEditing(false);
        dirtyRef.current = false;
        didLiveCommitRef.current = false;
      }
      if (shouldCommit) {
        lastCommittedRef.current = current;
        onCommitRef.current(current);
      }
    },
    [clearPendingTimer],
  );

  // Registra/desregistra o flusher enquanto o campo está em edição
  useEffect(() => {
    if (!editing) return;
    const flusher: FlushCallback = () => {
      commitNow(false);
    };
    activeFlushers.add(flusher);
    return () => {
      activeFlushers.delete(flusher);
    };
  }, [editing, commitNow]);

  // Limpa timer pendente ao desmontar
  useEffect(() => {
    return () => {
      clearPendingTimer();
    };
  }, [clearPendingTimer]);

  const alignCls =
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  return (
    <input
      type="text"
      inputMode={inputMode}
      disabled={disabled}
      value={editing ? text : value}
      placeholder={placeholder}
      title={title}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      onFocus={(e) => {
        clearPendingTimer();
        initialOnFocusRef.current = value;
        lastCommittedRef.current = value;
        dirtyRef.current = false;
        didLiveCommitRef.current = false;
        textRef.current = value;
        setText(value);
        editingRef.current = true;
        setEditing(true);
        if (selectOnFocus) {
          e.currentTarget.select();
        }
      }}
      onChange={(e) => {
        const next = e.target.value;
        textRef.current = next;
        dirtyRef.current = true;
        setText(next);

        if (!live) return;
        clearPendingTimer();

        const trimmed = next.trim();
        if (!trimmed && !liveCommitEmpty) return;
        if (isIncompleteNumericInput(next)) return;

        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          if (!editingRef.current) return;
          const latest = textRef.current;
          if (latest === lastCommittedRef.current) return;
          if (!latest.trim() && !liveCommitEmpty) return;
          if (isIncompleteNumericInput(latest)) return;
          lastCommittedRef.current = latest;
          didLiveCommitRef.current = true;
          onCommitRef.current(latest);
        }, debounceMs);
      }}
      onBlur={() => commitNow(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commitNow(true);
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          clearPendingTimer();
          const restore = initialOnFocusRef.current;
          const needsRevertCommit =
            didLiveCommitRef.current && restore !== lastCommittedRef.current;
          textRef.current = restore;
          setText(restore);
          dirtyRef.current = false;
          didLiveCommitRef.current = false;
          editingRef.current = false;
          setEditing(false);
          if (needsRevertCommit) {
            lastCommittedRef.current = restore;
            onCommitRef.current(restore);
          }
          e.currentTarget.blur();
        }
      }}
      className={`${alignCls} ${className}`}
    />
  );
}
