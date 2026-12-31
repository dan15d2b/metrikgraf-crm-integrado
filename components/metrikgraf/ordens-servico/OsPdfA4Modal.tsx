"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckSquare, Printer, Square, X } from "lucide-react";
import { OsMetalonSvgA4 } from "@/components/metrikgraf/ordens-servico/OsImpositionSvgA4";
import {
  buildSheetDiagramDataFromOsPlano,
  SheetDiagram3Fases,
} from "@/components/metrikgraf/shared/SheetDiagram3Fases";
import {
  formatBobinaSetupResumoOs,
  formatCorteChapaResumoOs,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type { TenantEmpresaInfo } from "@/lib/metrikgraf/orcamentos/defaults";
import {
  computeOsFinanceiro,
  groupOsProducaoPorItem,
  resolveOsItens,
  type OrdemServicoRecord,
} from "@/lib/metrikgraf/ordens-servico/defaults";

export type OsPrintVia = "cliente" | "completa" | "fabrica";

function formatCoresLabel(cores: string, semImpressaoLabel: string, coresWord: string): string {
  const c = (cores || "").trim();
  if (!c) return "—";
  if (c.toLowerCase() === "sem_impressao") return semImpressaoLabel;
  if (/cores?$/i.test(c)) return c;
  return `${c} ${coresWord}`;
}

export function OsPdfA4Modal({
  open,
  onClose,
  os,
  empresa,
  via,
  onChangeVia,
  onToggleChecklist,
}: {
  open: boolean;
  onClose: () => void;
  os: OrdemServicoRecord | null;
  empresa: TenantEmpresaInfo;
  via: OsPrintVia;
  onChangeVia: (next: OsPrintVia) => void;
  onToggleChecklist?: (checkId: string) => void;
}) {
  const t = useT();
  const locale = useTagDeIdioma();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !os) return null;

  const isFabrica = via === "fabrica";
  const isCliente = via === "cliente";
  const fin = computeOsFinanceiro(os);
  const itensOs = resolveOsItens(os);
  const { grupos, semItem } = groupOsProducaoPorItem(os);
  const isMultiItem = itensOs.length > 1;
  const hasItemPrices = !isFabrica && itensOs.some((it) => it.valorTotal > 0);

  const prazoFmt = os.prazoEntrega
    ? new Date(os.prazoEntrega).toLocaleString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  const resumoItensCanhoto = itensOs
    .map(
      (it) =>
        `${String(it.numeroItem).padStart(2, "0")} ${it.tituloServico} (${it.quantidade.toLocaleString("pt-BR")} ${it.unidadeComercial})`,
    )
    .join(" • ");

  const handlePrint = () => {
    document.body.classList.add("metrik-printing-a4");
    const cleanup = () => {
      document.body.classList.remove("metrik-printing-a4");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  };

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:static print:bg-transparent print:p-0">
      <div
        className="crm-modal-panel flex max-h-[94vh] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border shadow-2xl print:max-h-none print:border-none print:shadow-none"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        {/* Barra Superior do Modal (oculta na impressão) */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 print:hidden"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div>
            <h3 className="text-sm font-bold">
              {t("Ordem de Serviço A4")} — {os.codigoExibicao}
            </h3>
            <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Alterne entre Via do Cliente (Comprovante), Via Completa e Via Fábrica")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PillNav<OsPrintVia>
              size="xs"
              ariaLabel={t("Alternar via de impressão A4 da O.S.")}
              value={via}
              onChange={onChangeVia}
              items={[
                { id: "cliente", label: t("Via do Cliente") },
                { id: "completa", label: t("Via Completa (Balcão)") },
                { id: "fabrica", label: t("Via Fábrica (Sem Valores)") },
              ]}
            />

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-xs"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("Imprimir A4")}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t("Fechar pré-visualização da O.S.")}
              title={t("Fechar (Esc)")}
              className="rounded-lg border p-1.5"
              style={{ borderColor: "var(--crm-border)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Folha A4 */}
        <div className="overflow-y-auto bg-slate-200/70 p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          <div className="metrik-a4-print-root mx-auto min-h-[270mm] w-full max-w-[210mm] rounded-lg bg-white p-7 text-slate-900 shadow-md print:max-w-none print:rounded-none print:p-0 print:shadow-none">
            {/* Cabeçalho da O.S. */}
            <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-3.5">
              <div className="min-w-0">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  {empresa.nomeFantasia}
                </div>
                {empresa.enderecoCompleto && (
                  <div className="mt-0.5 text-[10.5px] text-slate-600">
                    {empresa.enderecoCompleto}
                  </div>
                )}
                <div className="mt-0.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10.5px] text-slate-600">
                  {empresa.telefoneWhatsapp && (
                    <span>
                      {t("Tel / WhatsApp:")}{" "}
                      <strong className="text-slate-900">{empresa.telefoneWhatsapp}</strong>
                    </span>
                  )}
                  {empresa.cnpj && (
                    <span>
                      • CNPJ: <strong className="text-slate-800">{empresa.cnpj}</strong>
                    </span>
                  )}
                  {empresa.inscricaoEstadual && empresa.inscricaoEstadual !== "ISENTO" && (
                    <span>
                      • IE: <strong className="text-slate-800">{empresa.inscricaoEstadual}</strong>
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-black tracking-tight text-slate-900">
                    {t("ORDEM DE SERVIÇO")}
                  </h1>
                  <span className="rounded-sm bg-slate-900 px-2 py-0.5 font-mono text-sm font-extrabold text-white">
                    {os.codigoExibicao}
                  </span>
                  <span className="text-[11px] text-slate-600">
                    {t("Ref. Orç.:")}{" "}
                    <strong className="font-mono text-slate-900">
                      {os.orcamentoCodigo ?? t("Manual")}
                    </strong>
                  </span>
                  <span className="text-[11px] text-slate-600">
                    • {t("Atend.:")} <strong className="text-slate-900">{os.vendedorNome}</strong>
                  </span>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <span className="inline-block rounded-sm border border-slate-900 bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-900">
                  {isCliente
                    ? t("VIA DO CLIENTE")
                    : isFabrica
                      ? t("VIA FÁBRICA (SEM VALORES)")
                      : t("VIA COMPLETA (BALCÃO & PRODUÇÃO)")}
                </span>
                <div className="mt-2 text-[10px] font-bold uppercase text-slate-500">
                  {t("Prazo de Entrega")}
                </div>
                <div className="font-mono text-sm font-extrabold text-slate-900">{prazoFmt}</div>
              </div>
            </div>

            {/* Bloco Superior: Cliente & Financeiro */}
            <div className={`mt-3.5 grid gap-3 ${isFabrica ? "grid-cols-1" : "grid-cols-12"}`}>
              <div
                className={`${
                  isFabrica ? "col-span-12" : "col-span-7"
                } rounded-sm border border-slate-300 bg-slate-50 p-3`}
              >
                <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500">
                  {t("CLIENTE & ENTREGA")}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-slate-900">
                  {os.cliente.nomeRazao}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-slate-700">
                  {os.cliente.cpfCnpj && (
                    <span>
                      CPF/CNPJ: <strong className="font-mono">{os.cliente.cpfCnpj}</strong>
                    </span>
                  )}
                  {os.cliente.solicitanteNome && (
                    <span>
                      {t("Solicitante:")} <strong>{os.cliente.solicitanteNome}</strong>
                    </span>
                  )}
                  {os.cliente.telefoneSolicitante && (
                    <span>
                      WhatsApp: <strong>{os.cliente.telefoneSolicitante}</strong>
                    </span>
                  )}
                  {os.cliente.telefoneEmpresa && (
                    <span>
                      {t("Fixo:")} <strong>{os.cliente.telefoneEmpresa}</strong>
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[10.5px] text-slate-700">
                  {t("Entrega:")} <strong>{os.modalidadeEntrega}</strong>
                  {os.localEntrega ? ` — ${os.localEntrega}` : ""}
                </div>
              </div>

              {!isFabrica && (
                <div className="col-span-5 rounded-sm border border-slate-300 bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t("FINANCEIRO")}
                    </span>
                    <span className="rounded-sm bg-slate-900 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                      {fin.badgeLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[10.5px]">
                    <div>
                      <div className="text-[9.5px] text-slate-500">{t("Total")}</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {formatBRL(fin.valorTotal)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] text-slate-500">{t("Sinal / Pago")}</div>
                      <div className="font-mono font-bold text-emerald-700">
                        {formatBRL(fin.totalPagoBruto)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9.5px] text-slate-500">{t("Saldo")}</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {formatBRL(fin.saldoRestante)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 truncate border-t border-slate-200 pt-1 text-[10px] text-slate-600">
                    {t("Condição:")}{" "}
                    <strong className="text-slate-900">
                      {os.condicaoPagamentoTexto || fin.resumoFormas}
                    </strong>
                  </div>
                </div>
              )}
            </div>

            {/* Tabela de Itens do Pedido (em todas as vias — sempre separados por item!) */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  {t("ITENS DO PEDIDO")} ({itensOs.length}{" "}
                  {itensOs.length === 1 ? t("serviço") : t("serviços")})
                </h2>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-900 text-[9.5px] font-extrabold uppercase tracking-wider text-white">
                    <th className="w-12 border border-slate-800 px-2 py-2 text-center">
                      {t("ITEM")}
                    </th>
                    <th className="border border-slate-800 px-2.5 py-2">
                      {t("SERVIÇO / ESPECIFICAÇÃO")}
                    </th>
                    <th className="w-24 border border-slate-800 px-2 py-2 text-right">
                      {t("QTDE")}
                    </th>
                    {hasItemPrices && (
                      <>
                        <th className="w-24 border border-slate-800 px-2 py-2 text-right">
                          {t("VALOR UNIT.")}
                        </th>
                        <th className="w-28 border border-slate-800 px-2 py-2 text-right">
                          {t("VALOR TOTAL")}
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {itensOs.map((it) => (
                    <tr key={it.itemId} className="align-top odd:bg-white even:bg-slate-50/70">
                      <td className="border border-slate-300 px-2 py-2 text-center font-mono text-xs font-extrabold text-slate-900">
                        {String(it.numeroItem).padStart(2, "0")}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2">
                        <div className="text-xs font-extrabold text-slate-900">
                          {it.tituloServico}
                        </div>
                        {it.especificacaoResumo && (
                          <div className="mt-0.5 text-[10.5px] text-slate-600">
                            {it.especificacaoResumo}
                          </div>
                        )}
                        {it.acabamentosResumo && (
                          <div className="mt-0.5 text-[10px] text-slate-600">
                            <span className="font-semibold text-slate-700">
                              {t("Acabamentos:")}
                            </span>{" "}
                            {it.acabamentosResumo}
                          </div>
                        )}
                        {it.observacoes && (
                          <div className="mt-0.5 text-[10px] italic text-slate-600">
                            {it.observacoes}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono text-xs font-extrabold whitespace-nowrap text-slate-900">
                        {it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial}
                      </td>
                      {hasItemPrices && (
                        <>
                          <td className="border border-slate-300 px-2 py-2 text-right font-mono text-[11px] whitespace-nowrap text-slate-700">
                            {formatBRL(it.valorUnitario)}
                          </td>
                          <td className="border border-slate-300 px-2 py-2 text-right font-mono text-xs font-extrabold whitespace-nowrap text-slate-900">
                            {formatBRL(it.valorTotal)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
                {hasItemPrices && isMultiItem && (
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td
                        colSpan={4}
                        className="border border-slate-300 px-2.5 py-2 text-right text-[10.5px] uppercase tracking-wider"
                      >
                        {t("Total Geral")} ({itensOs.length} {t("itens")})
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono text-xs font-black whitespace-nowrap">
                        {formatBRL(fin.valorTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {isCliente ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-sm border border-slate-300 bg-slate-50 p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t("Prazo & Entrega")}
                    </div>
                    <div className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                      {prazoFmt}
                    </div>
                    <div className="mt-1 text-xs text-slate-700">
                      {os.modalidadeEntrega}
                      {os.localEntrega ? ` — ${os.localEntrega}` : ""}
                    </div>
                  </div>
                  <div className="rounded-sm border border-slate-300 bg-slate-50 p-3">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t("Pagamento & Situação")}
                    </div>
                    <div className="mt-1 text-xs font-bold text-slate-900">
                      {os.condicaoPagamentoTexto}
                    </div>
                    <div className="mt-1 text-xs text-slate-700">
                      {t("Situação:")} <strong>{fin.badgeLabel}</strong> • {t("Pago:")}{" "}
                      <strong className="font-mono">{formatBRL(fin.totalPagoBruto)}</strong> •{" "}
                      {t("Saldo:")}{" "}
                      <strong className="font-mono">{formatBRL(fin.saldoRestante)}</strong>
                    </div>
                  </div>
                </div>

                {empresa.enderecoCompleto && (
                  <div className="rounded-sm border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t("Local para Retirada")}
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {empresa.enderecoCompleto}
                    </div>
                    {empresa.telefoneWhatsapp && (
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {t("Contato / WhatsApp:")}{" "}
                        <strong className="text-slate-900">{empresa.telefoneWhatsapp}</strong>
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-sm border border-dashed border-slate-400 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                  {t("Apresente o número")}{" "}
                  <strong className="font-mono text-slate-900">{os.codigoExibicao}</strong>{" "}
                  {t("ou seu nome no balcão ao retirar o pedido.")}
                </div>
              </div>
            ) : (
              <>
                {/* Seção 1 — PRODUÇÃO SEPARADA POR ITEM (ALMOXARIFADO, IMPOSIÇÃO & ROTEIRO) */}
                <div className="mt-5 space-y-5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-300 pb-1.5">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      1. {t("PRODUÇÃO POR ITEM — ALMOXARIFADO, IMPOSIÇÃO & ROTEIRO")}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-sm border border-amber-500 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                      <AlertTriangle className="h-3 w-3" />
                      {t("CONFERIR ANTES DE CORTAR")}
                    </span>
                  </div>

                  {grupos.map(({ item, planos, roteiro, insumosExtras }) => {
                    const planosComMetalon = planos.filter((p) => Boolean(p.estruturaMetalon));
                    const totalFolhasItem = planos.reduce(
                      (s, p) => s + (p.substratoTipo === "folha" ? p.folhasBrutasMaquina : 0),
                      0,
                    );
                    const totalEstoqueItem = planos.reduce(
                      (s, p) => s + (p.substratoTipo === "folha" ? p.folhasInteirasEstoque : 0),
                      0,
                    );
                    const totalChapasItem = planos.reduce(
                      (s, p) => s + (p.substratoTipo === "chapa" ? p.folhasInteirasEstoque : 0),
                      0,
                    );
                    const totalM2Item = planos.reduce(
                      (s, p) => s + (p.substratoTipo === "bobina" ? p.metrosQuadradosTotais : 0),
                      0,
                    );

                    return (
                      <section
                        key={item.itemId}
                        className="overflow-hidden rounded-sm border-2 border-slate-800 bg-white break-inside-avoid-page"
                      >
                        {/* Faixa de Identificação Exclusiva deste Item */}
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-3.5 py-2 text-white">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-sm bg-white px-2 py-0.5 font-mono text-[11px] font-black text-slate-900">
                              {t("ITEM")} {String(item.numeroItem).padStart(2, "0")}
                            </span>
                            <strong className="text-sm font-extrabold tracking-tight">
                              {item.tituloServico}
                            </strong>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            {item.prazoDiasUteis && (
                              <span className="rounded-sm border border-slate-600 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                                {item.prazoDiasUteis}{" "}
                                {item.prazoDiasUteis === 1 ? t("dia útil") : t("dias úteis")}
                              </span>
                            )}
                            <span className="rounded-sm bg-white px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-900">
                              {item.quantidade.toLocaleString("pt-BR")} {item.unidadeComercial}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-3.5 p-3.5">
                          {/* Almoxarifado & Corte deste Item */}
                          <div>
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                                {t("Almoxarifado & Corte")} — {t("Item")}{" "}
                                {String(item.numeroItem).padStart(2, "0")}
                              </span>
                              <div className="flex flex-wrap gap-2 font-mono text-[10px] font-bold text-slate-700">
                                {totalEstoqueItem > 0 && (
                                  <span>
                                    {t("Folhas Int.:")} {totalEstoqueItem.toLocaleString("pt-BR")}
                                  </span>
                                )}
                                {totalFolhasItem > 0 && (
                                  <span>
                                    • {t("Folhas Máq.:")} {totalFolhasItem.toLocaleString("pt-BR")}
                                  </span>
                                )}
                                {totalChapasItem > 0 && (
                                  <span>
                                    {t("Chapas:")} {totalChapasItem}
                                  </span>
                                )}
                                {totalM2Item > 0 && (
                                  <span>
                                    {t("Mídia:")} {formatNumberBR(totalM2Item, 2, 2)} m²
                                  </span>
                                )}
                              </div>
                            </div>

                            {planos.length > 0 ? (
                              <div
                                className={`grid grid-cols-1 gap-2 ${
                                  planos.length > 1 ? "sm:grid-cols-2" : ""
                                }`}
                              >
                                {planos.map((pl, pIdx) => (
                                  <div
                                    key={pl.planoId}
                                    className="rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-extrabold text-slate-900">
                                        {planos.length > 1
                                          ? `${t("PLANO")} #${pIdx + 1} — ${pl.nome}`
                                          : pl.nome}
                                      </span>
                                      <span className="font-mono text-[10px] font-bold text-slate-600">
                                        {formatNumberBR(pl.comercialWCm, 1, 1)}×
                                        {formatNumberBR(pl.comercialHCm, 1, 1)} cm
                                      </span>
                                    </div>
                                    <div className="mt-0.5 text-slate-700">{pl.substratoNome}</div>
                                    <div className="mt-1 rounded-sm border border-slate-300 bg-white px-2 py-1 font-mono text-[10.5px] font-bold text-slate-900">
                                      {pl.instrucaoAlmoxarifado}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-[10.5px] text-slate-500">
                                {t("Sem plano de substrato cadastrado para este item.")}
                              </div>
                            )}

                            {insumosExtras.length > 0 && (
                              <div className="mt-2 rounded-sm border border-slate-300 bg-white px-2.5 py-2 text-[10.5px]">
                                <span className="font-extrabold uppercase text-slate-700">
                                  {t("Insumos Adicionais:")}{" "}
                                </span>
                                {insumosExtras.map((ins, i) => (
                                  <span key={i} className="mr-3 text-slate-800">
                                    • {ins.nome}:{" "}
                                    <strong className="font-mono">
                                      {ins.quantidade} {ins.unidade}
                                    </strong>
                                  </span>
                                ))}
                              </div>
                            )}

                            {planosComMetalon.map((pl) => {
                              const m = pl.estruturaMetalon!;
                              return (
                                <div
                                  key={`met-alm-${pl.planoId}`}
                                  className="mt-2 rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px]"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-extrabold uppercase text-slate-900">
                                      {t("ESTRUTURA METÁLICA (SERRALHERIA)")} — {m.perfilLabel}
                                    </span>
                                    <span className="font-mono text-[10px] font-bold text-slate-700">
                                      {t("Aproveitamento barras:")}{" "}
                                      {formatNumberBR(m.aproveitamentoBarrasPct, 1, 1)}%
                                    </span>
                                  </div>
                                  <div className="mt-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-slate-900">
                                    {t("Retirar")} {m.totalBarrasEstoque} {t("barra(s) de 6,00 m")} (
                                    {formatNumberBR(m.metrosLinearesTotais, 2, 2)} m •{" "}
                                    {formatNumberBR(m.pesoTotalKg, 1, 1)} kg) → {t("Montar")}{" "}
                                    {item.quantidade.toLocaleString("pt-BR")} {t("quadro(s)")}{" "}
                                    {formatNumberBR(m.larguraCm, 1, 1)}×
                                    {formatNumberBR(m.alturaCm, 1, 1)} cm (
                                    {m.totalMontantesVerticaisPorQuadro} {t("montantes")},{" "}
                                    {t("vão")} {formatNumberBR(m.vaoVerticalCm, 1, 1)} cm)
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Diagramas de Imposição & Especificação Técnica deste Item */}
                          {planos.length > 0 && (
                            <div className="space-y-2.5">
                              {planos.map((pl, pIdx) => {
                                const isBandejaSliced =
                                  pl.substratoTipo === "chapa" &&
                                  pl.prodWCm < pl.comercialWCm * 0.9;
                                const met = pl.estruturaMetalon;
                                return (
                                  <div
                                    key={`diag-${pl.planoId}`}
                                    className="rounded-sm border border-slate-300 p-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                                      <div className="text-[11px] font-extrabold text-slate-900">
                                        {planos.length > 1
                                          ? `${t("PLANO")} #${pIdx + 1} — ${pl.nome}`
                                          : `${t("IMPOSIÇÃO & CORTE")} — ${pl.nome}`}
                                      </div>
                                      <span className="rounded-sm bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                                        {pl.cores === "sem_impressao"
                                          ? t("Sem Impressão (Corte / CNC)")
                                          : `${formatCoresLabel(pl.cores, t("Sem Impressão"), t("cores"))} • ${t("Densidade")} ${pl.densidade === "Media" ? t("Média") : pl.densidade}`}
                                      </span>
                                    </div>

                                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10.5px] sm:grid-cols-5">
                                      <div>
                                        <span className="block text-[9.5px] text-slate-500">
                                          {t("Comercial")}
                                        </span>
                                        <strong className="font-mono">
                                          {formatNumberBR(pl.comercialWCm, 1, 1)}×
                                          {formatNumberBR(pl.comercialHCm, 1, 1)} cm
                                        </strong>
                                      </div>
                                      <div>
                                        <span className="block text-[9.5px] font-bold text-amber-700">
                                          {isBandejaSliced
                                            ? t("Prod. O.S. (Bandeja/Plan.)")
                                            : t("Prod. O.S. (c/ Sangria)")}
                                        </span>
                                        <strong className="font-mono text-amber-800">
                                          {formatNumberBR(pl.prodWCm, 1, 1)}×
                                          {formatNumberBR(pl.prodHCm, 1, 1)} cm
                                        </strong>
                                      </div>
                                      <div>
                                        <span className="block text-[9.5px] text-slate-500">
                                          {t("Págs / Vias")}
                                        </span>
                                        <strong className="font-mono">{pl.paginasOuVias}</strong>
                                      </div>
                                      <div>
                                        <span className="block text-[9.5px] text-slate-500">
                                          {t("Imposição")}
                                        </span>
                                        <strong className="font-mono">
                                          {pl.effectiveUp} {t("pçs")} ({pl.cols}×{pl.rows})
                                        </strong>
                                      </div>
                                      <div>
                                        <span className="block text-[9.5px] text-slate-500">
                                          {t("Máquina")}
                                        </span>
                                        <strong className="block leading-snug">
                                          {pl.maquinaNome}
                                        </strong>
                                        {pl.machineVelocidadeLabel && (
                                          <span className="block text-[9px] text-slate-500">
                                            {pl.machineVelocidadeLabel}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {(() => {
                                      const setupLine =
                                        pl.substratoTipo === "chapa" && pl.corteChapaConfig
                                          ? formatCorteChapaResumoOs(pl.corteChapaConfig)
                                          : pl.substratoTipo === "bobina"
                                            ? formatBobinaSetupResumoOs(
                                                pl.bobinaNestingConfig,
                                                pl.sobraAcabamentoConfig,
                                                pl.comercialWCm,
                                                pl.comercialHCm,
                                              )
                                            : "";
                                      if (!setupLine) return null;
                                      return (
                                        <div className="mt-1.5 rounded-sm border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[9.5px] font-bold text-slate-800">
                                          {t("Setup Produção:")} {setupLine}
                                        </div>
                                      );
                                    })()}

                                    <div className="mt-2">
                                      <SheetDiagram3Fases
                                        data={buildSheetDiagramDataFromOsPlano(pl)}
                                        printMode
                                        planoIndex={pIdx}
                                        totalPlanos={planos.length}
                                      />
                                    </div>

                                    {met && (
                                      <div className="mt-2 rounded-sm border border-slate-200 bg-slate-50 p-1.5">
                                        <div className="mb-1 px-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-600">
                                          {t("Estrutura Metálica Soldada")} ({met.perfilLabel})
                                        </div>
                                        <OsMetalonSvgA4 metalon={met} />
                                      </div>
                                    )}

                                    {met && met.barrasPlanoCorte.length > 0 && (
                                      <div className="mt-2 rounded-sm border border-slate-300 bg-slate-50 p-2 text-[10px]">
                                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 font-extrabold uppercase text-slate-800">
                                          <span>
                                            {t("Plano de Corte de Barras (6,00 m) — Serralheria")}
                                          </span>
                                          <span className="font-mono font-bold text-slate-600">
                                            {met.totalBarrasEstoque} {t("barra(s)")} •{" "}
                                            {formatNumberBR(met.metrosLinearesTotais, 2, 2)} m •{" "}
                                            {formatNumberBR(met.pesoTotalKg, 1, 1)} kg
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                                          {met.barrasPlanoCorte.slice(0, 6).map((b) => (
                                            <div
                                              key={b.barraIndice}
                                              className="rounded-sm border border-slate-200 bg-white px-2 py-1 font-mono text-[9.5px] text-slate-800"
                                            >
                                              <strong>
                                                {t("Barra")} #{b.barraIndice}:
                                              </strong>{" "}
                                              {b.cortes
                                                .map((c) =>
                                                  c.label.toLowerCase().includes("cm")
                                                    ? c.label
                                                    : `${c.label} (${formatNumberBR(c.comprimentoCm, 1, 1)}cm)`,
                                                )
                                                .join(" + ")}
                                              {" • "}
                                              <span className="text-slate-500">
                                                {t("Sobra")} {formatNumberBR(b.sobraRetalhoCm, 1, 1)}
                                                cm
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Roteiro de Impressão & Acabamento deste Item */}
                          {roteiro.length > 0 && (
                            <div>
                              <div className="mb-1 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                                {t("Roteiro de Impressão & Acabamento")} — {t("Item")}{" "}
                                {String(item.numeroItem).padStart(2, "0")}
                              </div>
                              <table className="w-full border-collapse border border-slate-300 text-left text-[10.5px]">
                                <thead>
                                  <tr className="bg-slate-100 text-[9.5px] font-extrabold uppercase text-slate-700">
                                    <th className="border border-slate-300 px-2 py-1.5">
                                      {t("ETAPA")}
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1.5">
                                      {t("PLANO")}
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1.5">
                                      {t("EQUIPAMENTO / PROCESSO")}
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1.5 text-right">
                                      {t("TIRAGEM REAL")}
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1.5 text-right">
                                      {t("TEMPO PREV.")}
                                    </th>
                                    <th className="border border-slate-300 px-2 py-1.5">
                                      {t("PARÂMETROS / OBS.")}
                                    </th>
                                    <th className="w-16 border border-slate-300 px-2 py-1.5 text-center">
                                      {t("VISTO")}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {roteiro.map((r) => (
                                    <tr key={r.id}>
                                      <td className="border border-slate-300 px-2 py-1.5 font-bold">
                                        {r.etapa}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5">
                                        {r.planoNome}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                                        {r.equipamentoProcesso}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono whitespace-nowrap">
                                        {r.tiragemText}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono whitespace-nowrap">
                                        {r.tempoMin > 0 ? `${r.tempoMin} min` : "—"}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5 text-slate-600">
                                        {r.parametros}
                                      </td>
                                      <td className="border border-slate-300 px-2 py-1.5 text-center text-slate-400">
                                        _______
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </section>
                    );
                  })}

                  {/* Fallback para processos / insumos sem vínculo de item (O.S. legada) */}
                  {(semItem.planos.length > 0 ||
                    semItem.roteiro.length > 0 ||
                    semItem.insumosExtras.length > 0) && (
                    <section className="rounded-sm border border-slate-300 bg-slate-50 p-3 text-[10.5px]">
                      <div className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-700">
                        {t("Outros Processos & Insumos Gerais")}
                      </div>
                      {semItem.insumosExtras.length > 0 && (
                        <div className="mb-2 space-y-0.5">
                          {semItem.insumosExtras.map((ins, i) => (
                            <div key={i}>
                              • {ins.nome}:{" "}
                              <strong className="font-mono">
                                {ins.quantidade} {ins.unidade}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}
                      {semItem.roteiro.length > 0 && (
                        <table className="w-full border-collapse border border-slate-300 bg-white text-left text-[10.5px]">
                          <thead>
                            <tr className="bg-slate-100 text-[9.5px] font-extrabold uppercase text-slate-700">
                              <th className="border border-slate-300 px-2 py-1.5">{t("ETAPA")}</th>
                              <th className="border border-slate-300 px-2 py-1.5">
                                {t("EQUIPAMENTO / PROCESSO")}
                              </th>
                              <th className="border border-slate-300 px-2 py-1.5 text-right">
                                {t("TIRAGEM")}
                              </th>
                              <th className="w-16 border border-slate-300 px-2 py-1.5 text-center">
                                {t("VISTO")}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {semItem.roteiro.map((r) => (
                              <tr key={r.id}>
                                <td className="border border-slate-300 px-2 py-1.5 font-bold">
                                  {r.etapa}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                                  {r.equipamentoProcesso}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                                  {r.tiragemText}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center text-slate-400">
                                  _______
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </section>
                  )}
                </div>

                {/* Seção 2 — INSTRUÇÕES TÉCNICAS INTERNAS & CHECKLIST */}
                <div className="mt-4">
                  <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                    2. {t("INSTRUÇÕES TÉCNICAS INTERNAS & CHECKLIST OPERACIONAL")}
                  </h2>

                  <div className="rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px]">
                    <span className="font-extrabold uppercase text-slate-700">
                      {t("Instruções Técnicas Internas:")}{" "}
                    </span>
                    <span className="whitespace-pre-line text-slate-800">
                      {os.instrucoesTecnicas?.trim()
                        ? os.instrucoesTecnicas
                        : t(
                            "Seguir padrões de cor, registro, pinça, guilhotina e embalagem conferida.",
                          )}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-sm border border-slate-300 p-3 text-[10.5px]">
                    {os.checklist.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleChecklist?.(item.id)}
                        className="no-press flex w-full items-center gap-2 text-left text-slate-800 hover:text-slate-950"
                      >
                        {item.concluido ? (
                          <CheckSquare className="h-3.5 w-3.5 shrink-0 text-slate-900" />
                        ) : (
                          <Square className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                        <span className={item.concluido ? "line-through opacity-75" : ""}>
                          {idx + 1}. {item.texto}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Rodapé — Canhoto de Entrega / Conferência (Via Completa) */}
            {!isFabrica && !isCliente && (
              <div className="mt-5 rounded-sm border-2 border-dashed border-slate-400 bg-slate-50 p-3 text-[10.5px] break-inside-avoid-page">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-800">
                  <span>{t("CANHOTO DE ENTREGA / CONFERÊNCIA (VIA BALCÃO)")}</span>
                  <span className="font-mono">{os.codigoExibicao}</span>
                </div>
                <p className="mt-1 text-slate-700">
                  {t("Recebi o material referente à")}{" "}
                  <strong>{os.codigoExibicao}</strong> ({resumoItensCanhoto}){" "}
                  {t("em perfeitas condições e quantidade conferida.")}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-8 pt-2">
                  <div className="border-t border-slate-500 pt-1 text-center text-[10px] text-slate-600">
                    {t("Nome / Assinatura do Recebedor")} (
                    {os.cliente.solicitanteNome || os.cliente.nomeRazao})
                  </div>
                  <div className="border-t border-slate-500 pt-1 text-center text-[10px] text-slate-600">
                    {t("Data / Hora da Retirada ou Entrega:")} ____/____/______ ____:____
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
