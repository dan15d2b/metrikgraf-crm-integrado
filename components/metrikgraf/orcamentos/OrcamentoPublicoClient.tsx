"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Package,
  Send,
  X,
} from "lucide-react";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type {
  DecisaoClientePublica,
  OrcamentoPublicoView,
} from "@/lib/metrikgraf/orcamentos/publicApproval";
import type { OrcamentoStatus } from "@/lib/metrikgraf/validators/orcamentos";

interface OrcamentoPublicoClientProps {
  token: string;
  initialData: OrcamentoPublicoView;
}

const STATUS_BADGE: Record<
  string,
  { label: string; bg: string; fg: string; border: string }
> = {
  aprovado: {
    label: "Aprovado",
    bg: "#ecfdf5",
    fg: "#047857",
    border: "#a7f3d0",
  },
  convertido_os: {
    label: "Em produção",
    bg: "#eff6ff",
    fg: "#1d4ed8",
    border: "#bfdbfe",
  },
  recusado: {
    label: "Encerrado",
    bg: "#fef2f2",
    fg: "#b91c1c",
    border: "#fecaca",
  },
  ajuste: {
    label: "Ajuste solicitado",
    bg: "#fffbeb",
    fg: "#b45309",
    border: "#fde68a",
  },
  aguardando: {
    label: "Aguardando aprovação",
    bg: "#f1f5f9",
    fg: "#334155",
    border: "#cbd5e1",
  },
};

function formatDateTimePt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OrcamentoPublicoClient({
  token,
  initialData,
}: OrcamentoPublicoClientProps) {
  const { empresa } = initialData;
  const [status, setStatus] = useState<OrcamentoStatus>(initialData.orcamento.status);
  const [decisao, setDecisao] = useState<DecisaoClientePublica | null>(
    initialData.orcamento.decisaoCliente,
  );
  const [sheetMode, setSheetMode] = useState<"aprovar" | "pedir_ajuste" | null>(null);
  const [nomeCliente, setNomeCliente] = useState(
    initialData.orcamento.solicitanteNome || initialData.orcamento.clienteNome || "",
  );
  const [comentario, setComentario] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const orc = initialData.orcamento;
  const isConvertido = status === "convertido_os";
  const isAprovado = status === "aprovado" || isConvertido;
  const isAjuste = !isAprovado && decisao?.acao === "pedir_ajuste";

  const badgeKey = isConvertido
    ? "convertido_os"
    : status === "aprovado"
      ? "aprovado"
      : status === "recusado"
        ? "recusado"
        : isAjuste
          ? "ajuste"
          : "aguardando";
  const badge = STATUS_BADGE[badgeKey] ?? STATUS_BADGE.aguardando!;

  const accent = empresa.accentHex || "#0f52ba";
  const initials = empresa.nomeFantasia.trim().slice(0, 2).toUpperCase() || "OR";

  const handleSubmitDecision = async (action: "aprovar" | "pedir_ajuste") => {
    setErrorMsg(null);
    if (action === "pedir_ajuste" && comentario.trim().length < 3) {
      setErrorMsg("Escreva em poucas palavras o que gostaria de ajustar.");
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch(`/api/v1/orcamento-publico/${encodeURIComponent(token)}/decidir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          nomeCliente: nomeCliente.trim() || null,
          comentario: comentario.trim() || null,
        }),
      });
      const json = (await resp.json().catch(() => null)) as {
        data?: { status?: OrcamentoStatus; decisaoCliente?: DecisaoClientePublica };
        error?: { message?: string };
      } | null;

      if (!resp.ok || !json?.data) {
        setErrorMsg(
          json?.error?.message ||
            "Não foi possível registrar sua resposta agora. Tente novamente.",
        );
        return;
      }

      if (json.data.status) setStatus(json.data.status);
      if (json.data.decisaoCliente) setDecisao(json.data.decisaoCliente);
      setSheetMode(null);
      setComentario("");
    } catch {
      setErrorMsg("Sem conexão no momento. Verifique sua internet e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#f5f7fa] text-slate-900 antialiased selection:bg-sky-200">
      {/* Barra superior com a identidade real da empresa */}
      <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="h-1 w-full" style={{ backgroundColor: accent }} />
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {empresa.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={empresa.logoUrl}
                alt={empresa.nomeFantasia}
                className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
              />
            ) : (
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white shadow-xs"
                style={{ backgroundColor: accent }}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                {empresa.nomeFantasia}
              </div>
              <div className="font-mono text-[11px] font-semibold text-slate-500">
                Orçamento #{orc.codigoExibicao}
              </div>
            </div>
          </div>

          <span
            data-testid="public-status-badge"
            className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: badge.bg,
              color: badge.fg,
              borderColor: badge.border,
            }}
          >
            {badge.label}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-3.5 px-4 pb-28 pt-4">
        {/* Banner de confirmação (quando já aprovado ou ajuste solicitado) */}
        {isAprovado && (
          <section
            data-testid="public-approved-banner"
            className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-2xs"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="min-w-0 space-y-1 text-xs">
              <p className="text-sm font-extrabold text-emerald-900">
                {isConvertido
                  ? "Orçamento aprovado e já em produção!"
                  : "Orçamento aprovado com sucesso!"}
              </p>
              <p className="leading-relaxed text-emerald-800">
                {decisao?.decididoEm
                  ? `Confirmado em ${formatDateTimePt(decisao.decididoEm)}${
                      decisao.nomeQuemDecidiu ? ` por ${decisao.nomeQuemDecidiu}` : ""
                    }. `
                  : ""}
                Nossa equipe já recebeu sua aprovação para dar andamento ao seu pedido.
              </p>
            </div>
          </section>
        )}

        {isAjuste && decisao && (
          <section
            data-testid="public-adjustment-banner"
            className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 shadow-2xs"
          >
            <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="min-w-0 space-y-1 text-xs">
              <p className="text-sm font-extrabold text-amber-900">
                Solicitação de ajuste enviada
              </p>
              <p className="leading-relaxed text-amber-800">
                Registrada em {formatDateTimePt(decisao.decididoEm)}
                {decisao.nomeQuemDecidiu ? ` por ${decisao.nomeQuemDecidiu}` : ""}.
              </p>
              {decisao.comentario && (
                <p className="mt-1.5 rounded-xl border border-amber-200/80 bg-white/80 px-3 py-2 font-medium text-slate-800">
                  &ldquo;{decisao.comentario}&rdquo;
                </p>
              )}
            </div>
          </section>
        )}

        {orc.vencido && !isAprovado && (
          <section className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <p className="leading-relaxed">
              <strong>Atenção:</strong> o prazo de validade de {orc.validadeDias} dias desta
              proposta já expirou. Você ainda pode aprovar ou pedir revalidação pelo botão abaixo.
            </p>
          </section>
        )}

        {/* Cartão do Cliente e Condições */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Proposta preparada para
          </div>
          <h1 className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-900">
            {orc.clienteNome}
          </h1>
          {orc.solicitanteNome &&
            orc.solicitanteNome.toLowerCase() !== orc.clienteNome.toLowerCase() && (
              <p className="text-xs font-medium text-slate-500">A/C {orc.solicitanteNome}</p>
            )}

          <div className="mt-3.5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3.5 text-xs">
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <div className="text-[10.5px] font-semibold text-slate-500">Emissão / Validade</div>
                <div className="font-bold text-slate-800">
                  {orc.dataEmissao} • {orc.validadeDias} dias
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <div className="text-[10.5px] font-semibold text-slate-500">Prazo estimado</div>
                <div className="font-bold text-slate-800">
                  {orc.prazoEntregaTexto || "A combinar"}
                </div>
              </div>
            </div>

            <div className="col-span-2 flex items-start gap-2 rounded-xl bg-slate-50 p-2.5">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <div className="text-[10.5px] font-semibold text-slate-500">
                  Condição de pagamento
                </div>
                <div className="font-bold text-slate-800">{orc.condicaoPagamentoTexto}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Cartões Individuais de Itens (estilo App mobile-first) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <Package className="h-3.5 w-3.5" />
              Itens do Orçamento ({orc.itens.length})
            </h2>
            {!orc.exibirValorTotal && (
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                Opções comparativas
              </span>
            )}
          </div>

          {orc.itens.map((item) => (
            <article
              key={`${item.numero}-${item.titulo}`}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-5 items-center rounded-md px-1.5 font-mono text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      {item.numero}
                    </span>
                    <h3 className="text-sm font-extrabold leading-snug text-slate-900">
                      {item.titulo}
                    </h3>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {item.quantidade.toLocaleString("pt-BR")} {item.unidade}
                    </span>
                    {item.medidasLabel && (
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {item.medidasLabel}
                      </span>
                    )}
                    {item.coresLabel && (
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {item.coresLabel}
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {item.prazoDiasUteis} {item.prazoDiasUteis === 1 ? "dia útil" : "dias úteis"}
                    </span>
                  </div>
                </div>
              </div>

              {item.condicaoItem && (
                <p className="mt-2 text-[11.5px] font-medium text-slate-500">
                  Pagamento: {item.condicaoItem}
                </p>
              )}
              {item.observacoes && (
                <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                  {item.observacoes}
                </p>
              )}

              <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-2.5">
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  Unitário: {formatBRL(item.valorUnitario)}/{item.unidade.toLowerCase()}
                </span>
                <span className="font-mono text-base font-extrabold tabular-nums text-slate-900">
                  {formatBRL(item.valorTotal)}
                </span>
              </div>
            </article>
          ))}
        </section>

        {/* Cartão de Fechamento Financeiro */}
        {orc.exibirValorTotal && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
            <div className="space-y-2 text-xs">
              {(orc.descontoValorAplicado > 0 ||
                orc.acrescimoValorAplicado > 0 ||
                orc.freteAplicado > 0) && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal dos itens</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatBRL(orc.subtotalItens)}
                  </span>
                </div>
              )}
              {orc.descontoValorAplicado > 0 && (
                <div className="flex items-center justify-between font-semibold text-emerald-700">
                  <span>
                    Desconto{" "}
                    {orc.descontoTipo === "percent" && orc.descontoValorInput > 0
                      ? `(${formatNumberBR(orc.descontoValorInput, 1)}%)`
                      : ""}
                  </span>
                  <span className="font-mono tabular-nums">
                    − {formatBRL(orc.descontoValorAplicado)}
                  </span>
                </div>
              )}
              {orc.acrescimoValorAplicado > 0 && (
                <div className="flex items-center justify-between text-slate-700">
                  <span>Acréscimo</span>
                  <span className="font-mono font-semibold tabular-nums">
                    + {formatBRL(orc.acrescimoValorAplicado)}
                  </span>
                </div>
              )}
              {orc.freteAplicado > 0 && (
                <div className="flex items-center justify-between text-slate-700">
                  <span>Entrega / Frete</span>
                  <span className="font-mono font-semibold tabular-nums">
                    + {formatBRL(orc.freteAplicado)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                <span className="text-sm font-extrabold text-slate-900">Total Geral</span>
                <span
                  className="font-mono text-xl font-black tabular-nums"
                  style={{ color: accent }}
                >
                  {formatBRL(orc.valorTotal)}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Observações Comerciais */}
        {orc.observacoesComerciais && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-2xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Observações importantes
            </div>
            <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-700">
              {orc.observacoesComerciais}
            </p>
          </section>
        )}

        {/* Dados e Contato da Empresa */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-2xs">
          <div className="font-bold text-slate-900">{empresa.nomeFantasia}</div>
          {empresa.endereco && (
            <p className="mt-1 flex items-start gap-1.5 text-slate-600">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{empresa.endereco}</span>
            </p>
          )}
          {empresa.horario && (
            <p className="mt-1 flex items-start gap-1.5 text-slate-600">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{empresa.horario}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {empresa.whatsappHref && (
              <a
                href={empresa.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                Falar no WhatsApp
              </a>
            )}
            {empresa.mapaUrl && (
              <a
                href={empresa.mapaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <MapPin className="h-4 w-4" />
                Ver localização
              </a>
            )}
          </div>
        </section>
      </main>

      {/* Rodapé Fixo estilo App (Ações principais com alcance de polegar) */}
      {!isConvertido && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] backdrop-blur-md">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                {orc.exibirValorTotal ? "Total da proposta" : `${orc.itens.length} opções`}
              </div>
              <div className="truncate font-mono text-base font-black tabular-nums text-slate-900">
                {orc.exibirValorTotal ? formatBRL(orc.valorTotal) : `#${orc.codigoExibicao}`}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                data-testid="public-btn-pedir-ajuste"
                onClick={() => {
                  setErrorMsg(null);
                  setSheetMode("pedir_ajuste");
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 active:scale-[0.98]"
              >
                <MessageSquareText className="h-4 w-4" />
                Pedir ajuste
              </button>

              {!isAprovado && (
                <button
                  type="button"
                  data-testid="public-btn-aprovar"
                  onClick={() => {
                    setErrorMsg(null);
                    setSheetMode("aprovar");
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white shadow-sm transition hover:brightness-95 active:scale-[0.98]"
                  style={{ backgroundColor: "#059669" }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Aprovar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Sheet de Confirmação / Solicitação de Ajuste */}
      {sheetMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => !submitting && setSheetMode(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-decision-sheet-title"
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  id="public-decision-sheet-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  {sheetMode === "aprovar"
                    ? "Confirmar aprovação do orçamento"
                    : "Solicitar ajuste no orçamento"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {sheetMode === "aprovar"
                    ? `Orçamento #${orc.codigoExibicao}${orc.exibirValorTotal ? ` • ${formatBRL(orc.valorTotal)}` : ""}`
                    : "Conte o que precisa mudar (quantidade, material, prazo ou pagamento)."}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSheetMode(null)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Seu nome (opcional)
                </label>
                <input
                  type="text"
                  value={nomeCliente}
                  onChange={(e) => setNomeCliente(e.target.value)}
                  placeholder="Ex.: Maria Silva"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-hidden focus:border-sky-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  {sheetMode === "aprovar"
                    ? "Observação adicional (opcional)"
                    : "O que você gostaria de ajustar? *"}
                </label>
                <textarea
                  rows={3}
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  placeholder={
                    sheetMode === "aprovar"
                      ? "Ex.: Pode seguir com a arte enviada ontem..."
                      : "Ex.: Gostaria de alterar para 500 unidades ou pagar em 2x..."
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-hidden focus:border-sky-500"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                >
                  {errorMsg}
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSheetMode(null)}
                className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="public-btn-confirm-decision"
                disabled={submitting}
                onClick={() => void handleSubmitDecision(sheetMode)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white shadow-sm transition hover:brightness-95 disabled:opacity-60"
                style={{
                  backgroundColor: sheetMode === "aprovar" ? "#059669" : accent,
                }}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : sheetMode === "aprovar" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting
                  ? "Enviando..."
                  : sheetMode === "aprovar"
                    ? "Confirmar Aprovação"
                    : "Enviar Solicitação"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
