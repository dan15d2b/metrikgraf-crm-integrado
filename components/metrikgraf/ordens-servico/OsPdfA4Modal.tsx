"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckSquare, Printer, Square, X } from "lucide-react";
import { OsMetalonSvgA4 } from "@/components/metrikgraf/ordens-servico/OsImpositionSvgA4";
import {
  buildSheetDiagramDataFromOsPlano,
  SheetDiagram3Fases,
} from "@/components/metrikgraf/shared/SheetDiagram3Fases";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import type { TenantEmpresaInfo } from "@/lib/metrikgraf/orcamentos/defaults";
import {
  computeOsFinanceiro,
  type OrdemServicoRecord,
} from "@/lib/metrikgraf/ordens-servico/defaults";

export type OsPrintVia = "cliente" | "completa" | "fabrica";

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
  const prazoFmt = os.prazoEntrega
    ? new Date(os.prazoEntrega).toLocaleString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  const totalFolhasMaq = os.snapshotProducao.planos.reduce(
    (s, p) => s + (p.substratoTipo === "folha" ? p.folhasBrutasMaquina : 0),
    0,
  );
  const totalChapas = os.snapshotProducao.planos.reduce(
    (s, p) => s + (p.substratoTipo === "chapa" ? p.folhasInteirasEstoque : 0),
    0,
  );
  const totalM2 = os.snapshotProducao.planos.reduce(
    (s, p) => s + (p.substratoTipo === "bobina" ? p.metrosQuadradosTotais : 0),
    0,
  );
  const planosComMetalon = os.snapshotProducao.planos.filter((p) => Boolean(p.estruturaMetalon));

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
        className="crm-modal-panel flex max-h-[94vh] w-full max-w-[940px] flex-col overflow-hidden rounded-2xl border shadow-2xl print:max-h-none print:border-none print:shadow-none"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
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

        <div className="overflow-y-auto bg-slate-200/70 p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          <div className="metrik-a4-print-root mx-auto min-h-[270mm] w-full max-w-[210mm] rounded-lg bg-white p-7 text-slate-900 shadow-md print:max-w-none print:rounded-none print:p-0 print:shadow-none">
            {/* Cabeçalho da O.S. */}
            <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-3.5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {empresa.nomeFantasia}
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <h1 className="text-xl font-black tracking-tight text-slate-900">
                    {t("ORDEM DE SERVIÇO")}
                  </h1>
                  <span className="rounded-sm bg-slate-900 px-2 py-0.5 font-mono text-sm font-extrabold text-white">
                    {os.codigoExibicao}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-slate-600">
                  <span>
                    {t("Ref. Orç.:")}{" "}
                    <strong className="font-mono text-slate-900">
                      {os.orcamentoCodigo ?? t("Manual")}
                    </strong>
                  </span>
                  <span>
                    • {t("Vend.:")} <strong className="text-slate-900">{os.vendedorNome}</strong>
                  </span>
                  <span>
                    • {t("WhatsApp Empresa:")} <strong className="text-slate-900">{empresa.telefoneWhatsapp}</strong>
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block rounded-sm border border-slate-900 bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-900">
                  {isCliente
                    ? t("VIA DO CLIENTE (COMPROVANTE DE PEDIDO)")
                    : isFabrica
                      ? t("VIA FÁBRICA (SEM VALORES)")
                      : t("VIA COMPLETA (BALCÃO & PRODUÇÃO)")}
                </span>
                <div className="mt-1.5 text-[10px] font-bold uppercase text-slate-500">
                  {t("Prazo Entrega")}
                </div>
                <div className="font-mono text-sm font-extrabold text-slate-900">
                  {prazoFmt}
                </div>
              </div>
            </div>

            {/* Bloco Superior em 2 Colunas */}
            <div
              className={`mt-3.5 grid gap-3 ${
                isFabrica ? "grid-cols-1" : "grid-cols-12"
              }`}
            >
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
                  {os.cliente.solicitanteNome && (
                    <span>
                      {t("Solicitante:")} <strong>{os.cliente.solicitanteNome}</strong>
                    </span>
                  )}
                  <span>
                    WhatsApp: <strong>{os.cliente.telefoneSolicitante}</strong>
                  </span>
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
                      <div className="font-mono font-bold text-slate-900">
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
                    {t("Forma:")} <strong className="text-slate-900">{fin.resumoFormas}</strong>
                  </div>
                </div>
              )}
            </div>

            {/* Faixa Horizontal do Item Ativo */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs text-white">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  {t("SERVIÇO (ITEM ATIVO):")}{" "}
                </span>
                <strong className="font-extrabold">{os.tituloServico}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                <span>
                  {t("Tipo:")} <strong>{os.tipoOrcamentoNome}</strong>
                </span>
                <span className="rounded-sm bg-white px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-900">
                  {t("QTD:")} {os.quantidade.toLocaleString("pt-BR")} {os.unidadeComercial}
                </span>
              </div>
            </div>

              {isCliente ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-md border border-slate-300 bg-white p-4">
                    <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                      {t("RESUMO DO PEDIDO PARA RETIRADA / ENTREGA")}
                    </div>
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10.5px] font-semibold text-slate-500">{t("Serviço / Produto")}</div>
                        <div className="mt-0.5 text-sm font-bold text-slate-900">{os.tituloServico}</div>
                        <div className="mt-1 text-xs font-semibold text-slate-700">
                          {t("Quantidade:")} {os.quantidade.toLocaleString("pt-BR")} {os.unidadeComercial}
                        </div>
                      </div>
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10.5px] font-semibold text-slate-500">{t("Prazo & Modalidade")}</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">{prazoFmt}</div>
                        <div className="mt-1 text-xs text-slate-700">
                          {os.modalidadeEntrega}
                          {os.localEntrega ? ` — ${os.localEntrega}` : ""}
                        </div>
                      </div>
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[10.5px] font-semibold text-slate-500">{t("Pagamento / Condições")}</div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900">{os.condicaoPagamentoTexto}</div>
                        <div className="mt-1 text-xs text-slate-700">
                          {t("Situação:")} <strong>{fin.badgeLabel}</strong>
                        </div>
                      </div>
                    </div>
                    {empresa.enderecoCompleto && (
                      <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        <strong>{t("Local para Retirada:")}</strong> {empresa.enderecoCompleto}
                      </div>
                    )}
                    <div className="mt-3 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
                      {t("Apresente o número")} <strong className="font-mono text-slate-900">{os.codigoExibicao}</strong>{" "}
                      {t("ou seu nome no balcão ao retirar o pedido.")}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Seção 1 — ALMOXARIFADO & CORTE */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  1. {t("ALMOXARIFADO & CORTE")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-sm border border-amber-500 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  {t("CONFERIR ANTES DE CORTAR")}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {os.snapshotProducao.planos.map((pl, idx) => (
                  <div key={pl.planoId} className="rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px]">
                    <div className="font-extrabold text-slate-900">
                      {t("PLANO")} #{idx + 1} — {pl.nome}
                    </div>
                    <div className="mt-0.5 text-slate-700">{pl.substratoNome}</div>
                    <div className="mt-1 rounded-sm border border-slate-300 bg-white px-2 py-1 font-mono text-[10.5px] font-bold text-slate-900">
                      {pl.instrucaoAlmoxarifado}
                    </div>
                  </div>
                ))}

                <div className="rounded-sm border border-slate-300 bg-white p-2.5 text-[10.5px]">
                  <div className="font-extrabold uppercase text-slate-900">
                    {t("INSUMOS & CHAPA / MÍDIA")}
                  </div>
                  <div className="mt-1 space-y-0.5 text-slate-700">
                    {totalFolhasMaq > 0 && (
                      <div>
                        {t("Total Folhas Máq.:")}{" "}
                        <strong className="font-mono">{totalFolhasMaq.toLocaleString("pt-BR")} {t("fls")}</strong>
                      </div>
                    )}
                    {totalChapas > 0 && (
                      <div>
                        {t("Total Chapas Estoque:")}{" "}
                        <strong className="font-mono">{totalChapas} {t("chapa(s)")}</strong>
                      </div>
                    )}
                    {totalM2 > 0 && (
                      <div>
                        {t("Total Mídia / Bobina:")}{" "}
                        <strong className="font-mono">{formatNumberBR(totalM2, 2, 2)} m²</strong>
                      </div>
                    )}
                    {planosComMetalon.length > 0 && (
                      <div>
                        {t("Total Barras Metalon 6m:")}{" "}
                        <strong className="font-mono">
                          {planosComMetalon.reduce(
                            (s, p) => s + (p.estruturaMetalon?.totalBarrasEstoque ?? 0),
                            0,
                          )}{" "}
                          {t("barra(s)")} (
                          {formatNumberBR(
                            planosComMetalon.reduce(
                              (s, p) => s + (p.estruturaMetalon?.pesoTotalKg ?? 0),
                              0,
                            ),
                            1,
                            1,
                          )}{" "}
                          kg)
                        </strong>
                      </div>
                    )}
                    {os.snapshotProducao.insumosExtras.length === 0 ? (
                      <div className="text-slate-500">{t("Sem insumos avulsos (F8) adicionais.")}</div>
                    ) : (
                      os.snapshotProducao.insumosExtras.map((ins, i) => (
                        <div key={i}>
                          • {ins.nome}:{" "}
                          <strong className="font-mono">
                            {ins.quantidade} {ins.unidade}
                          </strong>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {planosComMetalon.map((pl) => {
                  const m = pl.estruturaMetalon!;
                  return (
                    <div
                      key={`met-alm-${pl.planoId}`}
                      className="rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px] sm:col-span-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold uppercase text-slate-900">
                          {t("ESTRUTURA METÁLICA (SERRALHERIA)")} — {m.perfilLabel}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-slate-700">
                          {t("Aproveitamento barras:")} {formatNumberBR(m.aproveitamentoBarrasPct, 1, 1)}%
                        </span>
                      </div>
                      <div className="mt-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-slate-900">
                        {t("Retirar")} {m.totalBarrasEstoque} {t("barra(s) de 6,00 m")} ({formatNumberBR(m.metrosLinearesTotais, 2, 2)} m •{" "}
                        {formatNumberBR(m.pesoTotalKg, 1, 1)} kg) → {t("Montar")} {os.quantidade.toLocaleString("pt-BR")} {t("quadro(s)")}{" "}
                        {formatNumberBR(m.larguraCm, 1, 1)}×{formatNumberBR(m.alturaCm, 1, 1)} cm ({m.totalMontantesVerticaisPorQuadro} {t("montantes")}, {t("vão")}{" "}
                        {formatNumberBR(m.vaoVerticalCm, 1, 1)} cm)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Seção 2 — DETALHAMENTO TÉCNICO POR PLANO & SVG INDUSTRIAL P&B (IMPOSIÇÃO DUPLA) */}
            <div className="mt-4">
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                2. {t("DETALHAMENTO TÉCNICO & DIAGRAMAS DE IMPOSIÇÃO")}
              </h2>
              <div className="grid grid-cols-1 gap-3">
                {os.snapshotProducao.planos.map((pl, idx) => {
                  const isBandejaSliced =
                    pl.substratoTipo === "chapa" && pl.prodWCm < pl.comercialWCm * 0.9;
                  const met = pl.estruturaMetalon;
                  return (
                    <div key={pl.planoId} className="rounded-sm border border-slate-300 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                        <div className="text-xs font-extrabold text-slate-900">
                          {t("PLANO")} #{idx + 1} — {pl.nome}
                        </div>
                        <span className="rounded-sm bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                          {pl.cores === "sem_impressao"
                            ? t("Sem Impressão (Corte / CNC)")
                            : `${pl.cores} ${t("cores")} • ${t("Densidade")} ${pl.densidade === "Media" ? t("Média") : pl.densidade}`}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2 text-[10.5px] sm:grid-cols-5">
                        <div>
                          <span className="block text-[9.5px] text-slate-500">{t("Comercial")}</span>
                          <strong className="font-mono">
                            {formatNumberBR(pl.comercialWCm, 1, 1)}×{formatNumberBR(pl.comercialHCm, 1, 1)} cm
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-bold text-amber-700">
                            {isBandejaSliced ? t("Prod. O.S. (Bandeja/Plan.)") : t("Prod. O.S. (c/ Sangria)")}
                          </span>
                          <strong className="font-mono text-amber-800">
                            {formatNumberBR(pl.prodWCm, 1, 1)}×{formatNumberBR(pl.prodHCm, 1, 1)} cm
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] text-slate-500">{t("Págs / Vias")}</span>
                          <strong className="font-mono">{pl.paginasOuVias}</strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] text-slate-500">{t("Imposição")}</span>
                          <strong className="font-mono">
                            {pl.effectiveUp} {t("pçs")} ({pl.cols}×{pl.rows})
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[9.5px] text-slate-500">{t("Máquina")}</span>
                          <strong className="block leading-snug">{pl.maquinaNome}</strong>
                          {pl.machineVelocidadeLabel && (
                            <span className="block text-[9px] text-slate-500">
                              {pl.machineVelocidadeLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5">
                        <SheetDiagram3Fases
                          data={buildSheetDiagramDataFromOsPlano(pl)}
                          printMode
                          planoIndex={idx}
                          totalPlanos={os.snapshotProducao.planos.length}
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
                            <span>{t("Plano de Corte de Barras (6,00 m) — Serralheria")}</span>
                            <span className="font-mono font-bold text-slate-600">
                              {met.totalBarrasEstoque} {t("barra(s)")} • {formatNumberBR(met.metrosLinearesTotais, 2, 2)} m • {formatNumberBR(met.pesoTotalKg, 1, 1)} kg
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                            {met.barrasPlanoCorte.slice(0, 6).map((b) => (
                              <div
                                key={b.barraIndice}
                                className="rounded-sm border border-slate-200 bg-white px-2 py-1 font-mono text-[9.5px] text-slate-800"
                              >
                                <strong>{t("Barra")} #{b.barraIndice}:</strong>{" "}
                                {b.cortes
                                  .map((c) =>
                                    c.label.toLowerCase().includes("cm")
                                      ? c.label
                                      : `${c.label} (${formatNumberBR(c.comprimentoCm, 1, 1)}cm)`,
                                  )
                                  .join(" + ")}
                                {" • "}
                                <span className="text-slate-500">
                                  {t("Sobra")} {formatNumberBR(b.sobraRetalhoCm, 1, 1)}cm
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
            </div>

            {/* Seção 3 — ROTEIRO SEQUENCIAL & INSTRUÇÕES INTERNAS */}
            <div className="mt-4">
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                3. {t("ROTEIRO DE IMPRESSÃO, ACABAMENTO & INSTRUÇÕES INTERNAS (F9)")}
              </h2>

              <table className="w-full border-collapse border border-slate-300 text-left text-[10.5px]">
                <thead>
                  <tr className="bg-slate-100 text-[9.5px] font-extrabold uppercase text-slate-700">
                    <th className="border border-slate-300 px-2 py-1.5">{t("ETAPA")}</th>
                    <th className="border border-slate-300 px-2 py-1.5">{t("PLANO")}</th>
                    <th className="border border-slate-300 px-2 py-1.5">{t("EQUIPAMENTO / PROCESSO")}</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">{t("TIRAGEM REAL")}</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">{t("TEMPO PREV.")}</th>
                    <th className="border border-slate-300 px-2 py-1.5">{t("PARÂMETROS / OBS.")}</th>
                    <th className="w-16 border border-slate-300 px-2 py-1.5 text-center">{t("VISTO")}</th>
                  </tr>
                </thead>
                <tbody>
                  {os.snapshotProducao.roteiro.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold">{r.etapa}</td>
                      <td className="border border-slate-300 px-2 py-1.5">{r.planoNome}</td>
                      <td className="border border-slate-300 px-2 py-1.5 font-semibold">{r.equipamentoProcesso}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{r.tiragemText}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{r.tempoMin} min</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-slate-600">{r.parametros}</td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center text-slate-400">_______</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-2.5 rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-[10.5px]">
                <span className="font-extrabold uppercase text-slate-700">
                  {t("Instruções Técnicas Internas (F9):")}{" "}
                </span>
                <span className="text-slate-800">
                  {os.instrucoesTecnicas?.trim()
                    ? os.instrucoesTecnicas
                    : t("Seguir padrões de cor, registro, pinça, guilhotina e embalagem conferida.")}
                </span>
              </div>
            </div>

            {/* Seção 4 — CHECKLIST OPERACIONAL */}
            <div className="mt-4">
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
                4. {t("CHECKLIST OPERACIONAL DE PRODUÇÃO & QUALIDADE")}
              </h2>
              <div className="grid grid-cols-1 gap-1.5 rounded-sm border border-slate-300 p-3 text-[10.5px]">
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
              <div className="mt-5 rounded-sm border-2 border-dashed border-slate-400 bg-slate-50 p-3 text-[10.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-800">
                  <span>{t("CANHOTO DE ENTREGA / CONFERÊNCIA (VIA BALCÃO)")}</span>
                  <span className="font-mono">{os.codigoExibicao}</span>
                </div>
                <p className="mt-1 text-slate-700">
                  {t("Recebi o material referente à")}{" "}
                  <strong>{os.codigoExibicao}</strong> ({os.quantidade.toLocaleString("pt-BR")}{" "}
                  {os.unidadeComercial} — {os.tituloServico}) {t("em perfeitas condições e quantidade conferida.")}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-8 pt-2">
                  <div className="border-t border-slate-500 pt-1 text-center text-[10px] text-slate-600">
                    {t("Nome / Assinatura do Recebedor")} ({os.cliente.solicitanteNome || os.cliente.nomeRazao})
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
