"use client";

import React, { useEffect, useState } from "react";
import { ClipboardCheck, FileCheck2, MessageCircle, Truck, X } from "lucide-react";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL } from "@/lib/metrikgraf/format";
import { calcularFechamentoFinanceiro } from "@/lib/metrikgraf/orcamentos/fechamento";
import type { OrcamentoRecord } from "@/lib/metrikgraf/orcamentos/defaults";

export interface GerarOsFormValues {
  selectedItemIndexes: number[];
  formaPagamentoPrevista: string;
  parcelas?: number;
  condicaoPagamento: "a_vista" | "sinal_50_50" | "faturado" | "entrada_personalizada" | "parcelado";
  condicaoPagamentoTexto: string;
  valorEntrada: number;
  marcarSinalPago: boolean;
  bloquearProducaoSemSinal: boolean;
  artePronta: boolean;
  modalidadeEntrega: string;
  localEntrega: string | null;
  prazoEntrega: string;
  enviarWhatsappCliente: boolean;
}

const CONDICAO_PRESETS: Array<{
  id: GerarOsFormValues["condicaoPagamento"];
  label: string;
  defaultText: (forma: string) => string;
  pct: (total: number) => number;
}> = [
  {
    id: "sinal_50_50",
    label: "50% entrada + 50% retirada",
    defaultText: (forma) => `${forma} — 50% entrada + 50% na retirada`,
    pct: (total) => Math.round(total * 50) / 100,
  },
  {
    id: "a_vista",
    label: "À vista (100%)",
    defaultText: (forma) => `${forma} — 100% à vista`,
    pct: (total) => Math.round(total * 100) / 100,
  },
  {
    id: "entrada_personalizada",
    label: "Entrada personalizada + Saldo",
    defaultText: (forma) => `${forma} — Entrada + Saldo na entrega/retirada`,
    pct: (total) => Math.round(total * 30) / 100,
  },
  {
    id: "faturado",
    label: "Faturado / Boleto / Na Retirada",
    defaultText: (forma) => `${forma} — Pagamento faturado / na retirada`,
    pct: () => 0,
  },
  {
    id: "parcelado",
    label: "Cartão Parcelado",
    defaultText: (forma) => `${forma} — Parcelado`,
    pct: (total) => Math.round(total * 100) / 100,
  },
];

function computeDefaultPrazoDateLocal(orc: OrcamentoRecord, selectedIndexes?: number[]): string {
  const source =
    selectedIndexes && selectedIndexes.length > 0
      ? selectedIndexes.map((idx) => orc.itens[idx]).filter((x): x is OrcamentoRecord["itens"][number] => Boolean(x))
      : (() => {
          const included = orc.itens.filter((it) => it.incluirNaProposta !== false);
          return included.length > 0 ? included : orc.itens;
        })();
  const maxDias =
    source.reduce((mx, it) => Math.max(mx, Math.trunc(Number(it.prazoDiasUteis) || 0)), 0) || 4;
  const dt = new Date();
  let added = 0;
  while (added < maxDias) {
    dt.setDate(dt.getDate() + 1);
    const d = dt.getDay();
    if (d !== 0 && d !== 6) added += 1;
  }
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T17:00`;
}

export function GerarOsModal({
  open,
  orcamento,
  valorTotalOverride,
  itemValores,
  submitting,
  onClose,
  onConfirm,
}: {
  open: boolean;
  orcamento: OrcamentoRecord | null;
  valorTotalOverride?: number | null;
  itemValores?: number[];
  submitting: boolean;
  onClose: () => void;
  onConfirm: (values: GerarOsFormValues) => void;
}) {
  if (!open || !orcamento) return null;

  const instanceKey = `${orcamento.id}-${orcamento.itens.length}-${valorTotalOverride ?? orcamento.valorTotalCalculado ?? 0}-${orcamento.formaPagamento}-${orcamento.condicaoPagamento}`;

  return (
    <GerarOsModalContent
      key={instanceKey}
      orcamento={orcamento}
      valorTotalOverride={valorTotalOverride}
      itemValores={itemValores}
      submitting={submitting}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function GerarOsModalContent({
  orcamento,
  valorTotalOverride,
  itemValores,
  submitting,
  onClose,
  onConfirm,
}: {
  orcamento: OrcamentoRecord;
  valorTotalOverride?: number | null;
  itemValores?: number[];
  submitting: boolean;
  onClose: () => void;
  onConfirm: (values: GerarOsFormValues) => void;
}) {
  const t = useT();
  const initialSelectedIndexes = (() => {
    if (orcamento.itens.length === 0) return [0];
    const inc = orcamento.itens
      .map((it, idx) => (it.incluirNaProposta !== false ? idx : -1))
      .filter((idx) => idx >= 0);
    return inc.length > 0 ? inc : orcamento.itens.map((_, idx) => idx);
  })();
  const [selectedIndexes, setSelectedIndexes] = useState<number[]>(initialSelectedIndexes);

  const computeTotalForIndexes = (idxs: number[]): number => {
    if (Array.isArray(itemValores) && itemValores.length === orcamento.itens.length) {
      const sum = idxs.reduce((acc, idx) => acc + Math.max(0, itemValores[idx] ?? 0), 0);
      const fech = calcularFechamentoFinanceiro({
        subtotalItens: sum,
        descontoTipo: orcamento.descontoTipo,
        descontoValor: orcamento.descontoValor,
        acrescimoValor: orcamento.acrescimoValor,
        freteValor: orcamento.freteValor,
      });
      return fech.totalFinal;
    }
    return Math.max(0, valorTotalOverride ?? orcamento.valorTotalCalculado ?? 0);
  };

  const total = computeTotalForIndexes(selectedIndexes);

  const initialForma = orcamento.formaPagamento || "Pix";
  const initialCond: GerarOsFormValues["condicaoPagamento"] =
    orcamento.condicaoPagamento || "sinal_50_50";
  const initialPreset =
    CONDICAO_PRESETS.find((c) => c.id === initialCond) ?? CONDICAO_PRESETS[0]!;
  const initialEntrada =
    initialCond === "entrada_personalizada"
      ? orcamento.entradaValorOverride != null && Number.isFinite(orcamento.entradaValorOverride)
        ? Math.min(total, Math.max(0, Math.round(orcamento.entradaValorOverride * 100) / 100))
        : Math.round((total * (orcamento.entradaPct || 50)) / 100 * 100) / 100
      : initialPreset.pct(total);

  const [forma, setForma] = useState<string>(initialForma);
  const [parcelas, setParcelas] = useState<number>(
    Math.min(12, Math.max(1, Math.round(orcamento.parcelasCredito || 1))),
  );
  const [condicao, setCondicao] =
    useState<GerarOsFormValues["condicaoPagamento"]>(initialCond);
  const [condicaoTexto, setCondicaoTexto] = useState(
    orcamento.condicaoPagamentoTexto || initialPreset.defaultText(initialForma),
  );
  const [valorEntradaStr, setValorEntradaStr] = useState(
    initialEntrada.toFixed(2).replace(".", ","),
  );
  const [marcarSinalPago, setMarcarSinalPago] = useState(false);
  const [bloquearSemSinal, setBloquearSemSinal] = useState(false);
  const [artePronta, setArtePronta] = useState(false);
  const [modalidadeEntrega, setModalidadeEntrega] = useState("Retirada no Balcão");
  const [localEntrega, setLocalEntrega] = useState("");
  const [prazoLocal, setPrazoLocal] = useState(() =>
    computeDefaultPrazoDateLocal(orcamento, initialSelectedIndexes),
  );
  const [enviarWhatsappCliente, setEnviarWhatsappCliente] = useState(true);

  const toggleItemIndex = (idx: number) => {
    const exists = selectedIndexes.includes(idx);
    const next = exists
      ? selectedIndexes.filter((i) => i !== idx)
      : [...selectedIndexes, idx].sort((a, b) => a - b);
    if (next.length === 0) return; // mantém pelo menos 1 item selecionado
    setSelectedIndexes(next);
    const nextTotal = computeTotalForIndexes(next);
    const preset = CONDICAO_PRESETS.find((p) => p.id === condicao);
    if (preset) {
      setValorEntradaStr(preset.pct(nextTotal).toFixed(2).replace(".", ","));
    }
    setPrazoLocal(computeDefaultPrazoDateLocal(orcamento, next));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, onClose]);

  const parseEntrada = (): number => {
    const clean = valorEntradaStr.trim().replace(/\./g, "").replace(",", ".");
    const num = Number(clean);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.min(total, Math.round(num * 100) / 100);
  };

  const handleSelectCondicao = (next: GerarOsFormValues["condicaoPagamento"]) => {
    setCondicao(next);
    const preset = CONDICAO_PRESETS.find((p) => p.id === next);
    if (preset) {
      setCondicaoTexto(preset.defaultText(forma));
      setValorEntradaStr(preset.pct(total).toFixed(2).replace(".", ","));
    }
  };

  const handleChangeEntradaStr = (nextRaw: string) => {
    setValorEntradaStr(nextRaw);
    const clean = nextRaw.trim().replace(/\./g, "").replace(",", ".");
    const num = Number(clean);
    if (!Number.isFinite(num) || num < 0) return;
    const clamped = Math.min(total, Math.round(num * 100) / 100);
    const saldo = Math.max(0, Math.round((total - clamped) * 100) / 100);
    const metade = Math.round(total * 50) / 100;

    if (clamped <= 0) {
      setCondicao("faturado");
      setCondicaoTexto(`${forma} — Pagamento faturado / na retirada`);
    } else if (total > 0 && Math.abs(clamped - total) < 0.01) {
      setCondicao("a_vista");
      setCondicaoTexto(`${forma} — 100% à vista`);
    } else if (total > 0 && Math.abs(clamped - metade) < 0.01) {
      setCondicao("sinal_50_50");
      setCondicaoTexto(`${forma} — 50% entrada + 50% na retirada`);
    } else {
      setCondicao("entrada_personalizada");
      setCondicaoTexto(`${forma} — Entrada ${formatBRL(clamped)} + Saldo ${formatBRL(saldo)}`);
    }
  };

  const handleSelectForma = (nextForma: string) => {
    setForma(nextForma);
    if (condicao === "entrada_personalizada") {
      const ent = parseEntrada();
      const sld = Math.max(0, Math.round((total - ent) * 100) / 100);
      setCondicaoTexto(`${nextForma} — Entrada ${formatBRL(ent)} + Saldo ${formatBRL(sld)}`);
      return;
    }
    const preset = CONDICAO_PRESETS.find((p) => p.id === condicao);
    if (preset) {
      setCondicaoTexto(preset.defaultText(nextForma));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const valorEntrada = parseEntrada();
    const prazoIso = prazoLocal ? new Date(prazoLocal).toISOString() : "";
    onConfirm({
      selectedItemIndexes: selectedIndexes,
      formaPagamentoPrevista: forma,
      parcelas: forma === "CartaoCredito" ? parcelas : 1,
      condicaoPagamento: condicao,
      condicaoPagamentoTexto: condicaoTexto.trim() || `${forma} — ${t("Combinado")}`,
      valorEntrada,
      marcarSinalPago,
      bloquearProducaoSemSinal: bloquearSemSinal,
      artePronta,
      modalidadeEntrega,
      localEntrega: modalidadeEntrega === "Retirada no Balcão" ? null : localEntrega.trim() || null,
      prazoEntrega: prazoIso,
      enviarWhatsappCliente,
    });
  };

  const entradaNum = parseEntrada();
  const saldoNum = Math.max(0, Math.round((total - entradaNum) * 100) / 100);

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div
        className="crm-modal-panel flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold" style={{ color: "var(--crm-text)" }}>
              <ClipboardCheck className="h-5 w-5" style={{ color: "var(--crm-accent)" }} />
              {t("Fechar & Gerar Ordem de Serviço")} — #{orcamento.codigoExibicao}
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {orcamento.cliente.nomeRazao} •{" "}
              {orcamento.itens.map((it) => it.tituloServico).join(" + ")} •{" "}
              <strong style={{ color: "var(--crm-text)" }}>{formatBRL(total)}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t("Fechar")}
            className="rounded-lg border p-1.5"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-5 text-sm">
          {/* Seleção de itens quando o orçamento possui 2+ itens / opções */}
          {orcamento.itens.length > 1 && (
            <div
              className="rounded-xl border p-3.5"
              style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}
            >
              <div
                className="mb-2 text-xs font-bold uppercase tracking-wide"
                style={{ color: "var(--crm-text-muted)" }}
              >
                {t("Itens aprovados para gerar O.S.")} ({selectedIndexes.length}/{orcamento.itens.length})
              </div>
              <div className="space-y-1.5">
                {orcamento.itens.map((it, idx) => {
                  const checked = selectedIndexes.includes(idx);
                  const valItem =
                    Array.isArray(itemValores) && itemValores.length === orcamento.itens.length
                      ? itemValores[idx]
                      : null;
                  return (
                    <label
                      key={it.id || idx}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition"
                      style={{
                        borderColor: checked ? "var(--crm-accent)" : "var(--crm-border)",
                        backgroundColor: checked ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItemIndex(idx)}
                          className="h-4 w-4 accent-[var(--crm-accent)]"
                        />
                        <span className="truncate font-semibold" style={{ color: "var(--crm-text)" }}>
                          {String(idx + 1).padStart(2, "0")}. {it.tituloServico} ({it.quantidade}{" "}
                          {it.unidadeComercial} • {it.prazoDiasUteis ?? 4}d)
                        </span>
                      </span>
                      {valItem != null && (
                        <span className="shrink-0 font-mono font-bold" style={{ color: "var(--crm-text)" }}>
                          {formatBRL(valItem)}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1. Situação da Arte */}
          <div
            className="rounded-xl border p-3.5"
            style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}
          >
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--crm-text-muted)" }}>
              <FileCheck2 className="h-3.5 w-3.5" />
              {t("1. Situação do Arquivo / Arte")}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setArtePronta(false)}
                className="rounded-xl border p-3 text-left transition"
                style={{
                  borderColor: !artePronta ? "var(--crm-accent)" : "var(--crm-border)",
                  backgroundColor: !artePronta ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                }}
              >
                <div className="text-xs font-bold" style={{ color: !artePronta ? "var(--crm-accent)" : "var(--crm-text)" }}>
                  {t("Sem arte / Criar layout")}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Entra em Aguardando Arte → gerar Prova Digital para aprovação")}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setArtePronta(true)}
                className="rounded-xl border p-3 text-left transition"
                style={{
                  borderColor: artePronta ? "var(--crm-accent)" : "var(--crm-border)",
                  backgroundColor: artePronta ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                }}
              >
                <div className="text-xs font-bold" style={{ color: artePronta ? "var(--crm-accent)" : "var(--crm-text)" }}>
                  {t("Cliente mandou arte pronta")}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Pula Aguardando Arte e vai direto para Pré-Impressão")}
                </div>
              </button>
            </div>
          </div>

          {/* 2. Pagamento, Entrada e Condições */}
          <div
            className="space-y-3 rounded-xl border p-3.5"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <div className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--crm-text-muted)" }}>
              {t("2. Pagamento, Entrada & Condições")}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                {t("Forma de Pagamento")}
                <select
                  value={forma}
                  onChange={(e) => handleSelectForma(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm font-medium outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="Pix">PIX</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="CartaoCredito">Cartão de Crédito</option>
                  <option value="CartaoDebito">Cartão de Débito</option>
                  <option value="BoletoPJ">Boleto</option>
                  <option value="Transferencia">Transferência / TED</option>
                  <option value="NaRetirada">Pago na Retirada</option>
                </select>
              </label>

              <label className="block text-xs font-semibold">
                {t("Condição de Pagamento")}
                <select
                  value={condicao}
                  onChange={(e) =>
                    handleSelectCondicao(e.target.value as GerarOsFormValues["condicaoPagamento"])
                  }
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm font-medium outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  {CONDICAO_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {t(p.label)}
                    </option>
                  ))}
                </select>
              </label>

              {forma === "CartaoCredito" && (
                <label className="block text-xs font-semibold sm:col-span-2">
                  {t("Parcelas no Cartão de Crédito (aplica taxa da operadora)")}
                  <select
                    value={parcelas}
                    onChange={(e) => setParcelas(Number(e.target.value) || 1)}
                    className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm font-medium outline-hidden"
                    style={{
                      borderColor: "var(--crm-border-strong)",
                      backgroundColor: "var(--crm-surface)",
                      color: "var(--crm-text)",
                    }}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}× {n === 1 ? t("(Crédito à vista)") : t("parcelas")}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span>{t("Valor da Entrada / Sinal (R$)")}</span>
                  <span className="inline-flex items-center gap-1 font-normal">
                    <button
                      type="button"
                      onClick={() => handleSelectCondicao("sinal_50_50")}
                      className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-95"
                      style={{ borderColor: "var(--crm-border-strong)", backgroundColor: "var(--crm-surface-muted)" }}
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCondicao("a_vista")}
                      className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-95"
                      style={{ borderColor: "var(--crm-border-strong)", backgroundColor: "var(--crm-surface-muted)" }}
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCondicao("faturado")}
                      className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-95"
                      style={{ borderColor: "var(--crm-border-strong)", backgroundColor: "var(--crm-surface-muted)" }}
                    >
                      0%
                    </button>
                  </span>
                </span>
                <input
                  type="text"
                  value={valorEntradaStr}
                  onChange={(e) => handleChangeEntradaStr(e.target.value)}
                  placeholder="0,00"
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-sm font-bold outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                />
                <span className="mt-1 block text-[11px] font-normal" style={{ color: "var(--crm-text-muted)" }}>
                  {t("Digite outro valor se o cliente der a mais ou a menos.")}{" "}
                  {t("Saldo restante:")} <strong className="font-mono">{formatBRL(saldoNum)}</strong>
                </span>
              </label>

              <label className="block text-xs font-semibold">
                {t("Descrição para o Comprovante / O.S.")}
                <input
                  type="text"
                  value={condicaoTexto}
                  onChange={(e) => setCondicaoTexto(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={marcarSinalPago}
                  onChange={(e) => setMarcarSinalPago(e.target.checked)}
                  className="h-4 w-4 accent-[var(--crm-accent)]"
                />
                {t("Entrada já recebida agora (baixar no caixa)")}
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={bloquearSemSinal}
                  onChange={(e) => setBloquearSemSinal(e.target.checked)}
                  className="h-4 w-4 accent-[var(--crm-accent)]"
                />
                {t("Exigir sinal pago antes de imprimir")}
              </label>
            </div>
          </div>

          {/* 3. Entrega / Retirada & Prazo */}
          <div
            className="space-y-3 rounded-xl border p-3.5"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{ color: "var(--crm-text-muted)" }}>
              <Truck className="h-3.5 w-3.5" />
              {t("3. Retirada ou Entrega & Prazo")}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                {t("Modalidade")}
                <select
                  value={modalidadeEntrega}
                  onChange={(e) => setModalidadeEntrega(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm font-medium outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                >
                  <option value="Retirada no Balcão">{t("Retirada no Balcão")}</option>
                  <option value="Entrega Local">{t("Entrega / Motoboy")}</option>
                  <option value="Entrega / Instalação">{t("Entrega / Instalação")}</option>
                </select>
              </label>

              <label className="block text-xs font-semibold">
                {t("Previsão / Data de Entrega")}
                <input
                  type="datetime-local"
                  value={prazoLocal}
                  onChange={(e) => setPrazoLocal(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-sm outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                />
              </label>
            </div>

            {modalidadeEntrega !== "Retirada no Balcão" && (
              <label className="block text-xs font-semibold">
                {t("Endereço / Local de Entrega ou Instalação")}
                <input
                  type="text"
                  value={localEntrega}
                  onChange={(e) => setLocalEntrega(e.target.value)}
                  placeholder={t("Ex.: Rua Exemplo, 123 — Centro")}
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-sm outline-hidden"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                />
              </label>
            )}
          </div>

          {/* 4. Envio direto da Via do Cliente por WhatsApp */}
          <label
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3.5"
          >
            <input
              type="checkbox"
              checked={enviarWhatsappCliente}
              onChange={(e) => setEnviarWhatsappCliente(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <MessageCircle className="h-4 w-4" />
                {t("Enviar O.S. para o WhatsApp do cliente")}
              </div>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                {t(
                  "Marcado por padrão — desmarque para serviços de contrato / empenho em que o cliente não precisa receber a O.S. Envia apenas o comprovante (serviço, prazo, entrega e valores), sem dados internos de produção.",
                )}
              </p>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-10 rounded-xl border px-4 text-xs font-semibold"
              style={{ borderColor: "var(--crm-border)", color: "var(--crm-text)" }}
            >
              {t("Cancelar")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-bold shadow-xs transition hover:brightness-95 disabled:opacity-60"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              <ClipboardCheck className="h-4 w-4" />
              {submitting ? t("Gerando O.S....") : t("Gerar O.S. & Ir para Produção")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
