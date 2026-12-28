"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Printer, X } from "lucide-react";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import {
  DEFAULT_ORCAMENTO_GERAL_CONFIG,
  formatEmpresaEnderecoCompleto,
  renderPropostaTemplate,
} from "@/lib/metrikgraf/config-geral/defaults";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  formatCoresLabel,
  sanitizeTextoSemTerceirizacao,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import type { CalculatedOrcamentoResult } from "@/lib/metrikgraf/orcamentos/calculator";
import { calcularFechamentoFinanceiro } from "@/lib/metrikgraf/orcamentos/fechamento";
import type {
  ConfigFinanceiraCompleta,
  OrcamentoRecord,
  TenantEmpresaInfo,
} from "@/lib/metrikgraf/orcamentos/defaults";

interface OrcamentoPdfA4ModalProps {
  open: boolean;
  onClose: () => void;
  orcamento: OrcamentoRecord;
  calculado: CalculatedOrcamentoResult;
  empresa: TenantEmpresaInfo;
  configFinanceira?: ConfigFinanceiraCompleta;
  onSyncSelectedItems?: (selectedIds: string[]) => void;
  onSyncExibirValorTotal?: (exibir: boolean) => void;
}

export function OrcamentoPdfA4Modal({
  open,
  onClose,
  orcamento,
  calculado,
  empresa,
  configFinanceira,
  onSyncSelectedItems,
  onSyncExibirValorTotal,
}: OrcamentoPdfA4ModalProps) {
  const t = useT();
  const locale = useTagDeIdioma();
  const orcConfig = configFinanceira?.orcamento_config_json ?? DEFAULT_ORCAMENTO_GERAL_CONFIG;
  const modelosProposta = useMemo(
    () =>
      orcConfig.modelos_proposta.length > 0
        ? orcConfig.modelos_proposta
        : DEFAULT_ORCAMENTO_GERAL_CONFIG.modelos_proposta,
    [orcConfig.modelos_proposta],
  );
  const [selectedModeloId, setSelectedModeloId] = useState<string>(
    orcConfig.modelo_proposta_padrao_id || modelosProposta[0]?.id || "proposta-1",
  );
  const [exibirValorTotal, setExibirValorTotal] = useState<boolean>(
    orcamento.exibirValorTotalProposta !== false,
  );
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(() => {
    const pre = orcamento.itens
      .filter((it) => it.incluirNaProposta !== false)
      .map((it) => it.id);
    return pre.length > 0 ? pre : orcamento.itens.map((it) => it.id);
  });

  const validSelectedIds = useMemo(() => {
    const allIds = new Set(orcamento.itens.map((it) => it.id));
    const filtered = selectedItemIds.filter((id) => allIds.has(id));
    if (filtered.length > 0) return filtered;
    const defaults = orcamento.itens
      .filter((it) => it.incluirNaProposta !== false)
      .map((it) => it.id);
    return defaults.length > 0 ? defaults : orcamento.itens.map((it) => it.id);
  }, [orcamento.itens, selectedItemIds]);

  const selectedEntries = useMemo(
    () =>
      orcamento.itens
        .map((item, idx) => ({ item, calcItem: calculado.itens[idx] }))
        .filter(({ item }) => validSelectedIds.includes(item.id)),
    [orcamento.itens, calculado.itens, validSelectedIds],
  );

  const fechamentoPdf = useMemo(() => {
    const somaItens = selectedEntries.reduce(
      (sum, entry) => sum + (entry.calcItem?.valorVendaItemComTaxas ?? 0),
      0,
    );
    return calcularFechamentoFinanceiro({
      subtotalItens: somaItens,
      descontoTipo: orcamento.descontoTipo,
      descontoValor: orcamento.descontoValor,
      acrescimoValor: orcamento.acrescimoValor,
      freteValor: orcamento.freteValor,
    });
  }, [
    selectedEntries,
    orcamento.descontoTipo,
    orcamento.descontoValor,
    orcamento.acrescimoValor,
    orcamento.freteValor,
  ]);
  const totalSelecionado =
    fechamentoPdf.totalFinal > 0 || selectedEntries.length > 0
      ? fechamentoPdf.totalFinal
      : calculado.valorFinalComTaxas;

  const numParcelasEfetivo =
    orcamento.formaPagamento === "CartaoCredito"
      ? Math.max(1, Math.min(12, orcamento.parcelasCredito))
      : 1;
  const valorParcelaSelecionado =
    Math.round((totalSelecionado / numParcelasEfetivo) * 100) / 100;
  const hasFixedEntradaPdf =
    orcamento.condicaoPagamento === "entrada_personalizada" &&
    orcamento.entradaValorOverride !== null &&
    orcamento.entradaValorOverride !== undefined &&
    Number.isFinite(orcamento.entradaValorOverride) &&
    orcamento.entradaValorOverride >= 0;
  const pctEntradaEfetivo =
    orcamento.condicaoPagamento === "sinal_50_50"
      ? 50
      : orcamento.condicaoPagamento === "entrada_personalizada"
        ? Math.max(0, Math.min(100, orcamento.entradaPct ?? 0))
        : 0;
  const valorEntradaSelecionado = hasFixedEntradaPdf
    ? Math.round(Math.min(totalSelecionado, Math.max(0, orcamento.entradaValorOverride!)) * 100) / 100
    : pctEntradaEfetivo > 0
      ? Math.round(totalSelecionado * pctEntradaEfetivo) / 100
      : 0;
  const exigeEntradaSelecionado = valorEntradaSelecionado > 0;
  const valorSaldoSelecionado =
    Math.round(Math.max(0, totalSelecionado - valorEntradaSelecionado) * 100) / 100;

  const handleToggleItemSelection = (itemId: string) => {
    const exists = validSelectedIds.includes(itemId);
    if (exists && validSelectedIds.length <= 1) return;
    const next = exists
      ? validSelectedIds.filter((id) => id !== itemId)
      : [...validSelectedIds, itemId];
    setSelectedItemIds(next);
    onSyncSelectedItems?.(next);
  };

  const handleSelectAllItems = () => {
    const all = orcamento.itens.map((it) => it.id);
    setSelectedItemIds(all);
    onSyncSelectedItems?.(all);
  };

  const modeloAtivo = useMemo(
    () => modelosProposta.find((m) => m.id === selectedModeloId) ?? modelosProposta[0] ?? null,
    [modelosProposta, selectedModeloId],
  );

  const empresaEfetiva = useMemo(() => {
    const emp = configFinanceira?.empresa_grafica_json;
    if (!emp || (!emp.nome_fantasia && !emp.razao_social && !emp.cnpj)) {
      return {
        nomeFantasia: empresa.nomeFantasia,
        razaoSocial: empresa.razaoSocial,
        enderecoCompleto: empresa.enderecoCompleto,
        telefoneWhatsapp: empresa.telefoneWhatsapp,
        cnpj: empresa.cnpj,
        inscricaoEstadual: empresa.inscricaoEstadual,
        inscricaoMunicipal: "",
        email: "",
        logoUrl: empresa.logoUrl,
      };
    }
    const tel = [emp.telefone, emp.whatsapp].filter(Boolean).join(" / ");
    return {
      nomeFantasia: emp.nome_fantasia || emp.razao_social || empresa.nomeFantasia,
      razaoSocial: emp.razao_social || empresa.razaoSocial,
      enderecoCompleto: formatEmpresaEnderecoCompleto(emp) || empresa.enderecoCompleto,
      telefoneWhatsapp: tel || empresa.telefoneWhatsapp,
      cnpj: emp.cnpj || empresa.cnpj,
      inscricaoEstadual: emp.inscricao_estadual || empresa.inscricaoEstadual,
      inscricaoMunicipal: emp.inscricao_municipal || "",
      email: emp.email || "",
      logoUrl: emp.logo_url || empresa.logoUrl,
    };
  }, [configFinanceira?.empresa_grafica_json, empresa]);

  const prazoDiasPrincipal =
    selectedEntries.reduce(
      (maxDias, e) => Math.max(maxDias, e.item.prazoDiasUteis ?? 0),
      0,
    ) ||
    orcamento.itens[0]?.prazoDiasUteis ||
    3;
  const templateVars = {
    validadeDias: orcamento.validadeDias,
    contatoNome: orcamento.cliente.solicitanteNome || orcamento.cliente.nomeRazao,
    prazoDiasUteis: prazoDiasPrincipal,
  };
  const textoCabecalho = modeloAtivo?.cabecalho
    ? renderPropostaTemplate(modeloAtivo.cabecalho, templateVars)
    : "";
  const textoRodape = modeloAtivo?.rodape
    ? renderPropostaTemplate(modeloAtivo.rodape, templateVars)
    : "";

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const dataEmissao = orcamento.criadoEm
    ? new Date(orcamento.criadoEm).toLocaleDateString(locale)
    : "—";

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
        className="crm-modal-panel flex max-h-[94vh] w-full max-w-[900px] flex-col overflow-hidden rounded-2xl border shadow-2xl print:max-h-none print:border-none print:shadow-none"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3 print:hidden"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div>
            <h3 className="text-sm font-bold">
              {t("Pré-Visualização Oficial — Orçamento Comercial A4")} ({orcamento.codigoExibicao})
            </h3>
            <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Layout comercial A4 com dados dinâmicos da empresa e assinatura do cliente")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {modelosProposta.length > 0 && (
              <select
                value={modeloAtivo?.id ?? ""}
                onChange={(e) => setSelectedModeloId(e.target.value)}
                aria-label="Modelo de Proposta"
                className="h-8 rounded-lg border px-2 text-xs font-semibold outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              >
                {modelosProposta.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-xs transition hover:opacity-90"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("Imprimir / Salvar PDF A4")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Fechar pré-visualização A4")}
              title={t("Fechar (Esc)")}
              className="rounded-lg border p-1.5"
              style={{ borderColor: "var(--crm-border)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5 text-xs print:hidden"
          style={{
            borderColor: "var(--crm-border)",
            backgroundColor: "var(--crm-surface-muted)",
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {orcamento.itens.length > 1 && (
              <>
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Itens na Proposta")} ({validSelectedIds.length}/{orcamento.itens.length}):
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {orcamento.itens.map((it, idx) => {
                    const checked = validSelectedIds.includes(it.id);
                    const valItem = calculado.itens[idx]?.valorVendaItemComTaxas ?? 0;
                    const tituloLimpo = sanitizeTextoSemTerceirizacao(it.tituloServico, "Serviço Gráfico");
                    return (
                      <label
                        key={it.id}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          checked
                            ? "border-primary bg-info-bg text-info-fg"
                            : "border-border-strong bg-surface text-muted-foreground hover:bg-surface-elevated"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleItemSelection(it.id)}
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span className="font-mono">{String(idx + 1).padStart(2, "0")}</span>
                        <span className="max-w-[160px] truncate">{tituloLimpo}</span>
                        <span className="font-mono font-bold text-primary">
                          {formatBRL(valItem)}
                        </span>
                      </label>
                    );
                  })}
                  {validSelectedIds.length < orcamento.itens.length && (
                    <button
                      type="button"
                      onClick={handleSelectAllItems}
                      className="rounded-lg border border-primary/40 bg-surface px-2.5 py-1 text-xs font-semibold text-primary hover:bg-info-bg"
                    >
                      {t("Selecionar todos")}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <label
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs select-none"
            title="Desmarque para orçamento comparativo (ex.: 100 / 200 / 300 un.) onde o cliente escolhe apenas uma opção"
          >
            <input
              type="checkbox"
              checked={exibirValorTotal}
              onChange={(e) => {
                setExibirValorTotal(e.target.checked);
                onSyncExibirValorTotal?.(e.target.checked);
              }}
              className="h-4 w-4 accent-primary"
            />
            <span>{t("Exibir Valor Total dos Itens")}</span>
          </label>
        </div>

        <div className="overflow-y-auto bg-surface-muted p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          <div className="metrik-a4-print-root mx-auto min-h-[270mm] w-full max-w-[210mm] rounded-lg bg-white p-8 text-slate-900 shadow-md print:max-w-none print:rounded-none print:p-0 print:shadow-none">
            <div className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
              <div className="flex items-start gap-3">
                {empresaEfetiva.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={empresaEfetiva.logoUrl}
                    alt={empresaEfetiva.nomeFantasia}
                    className="h-12 w-12 shrink-0 rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-base font-extrabold text-white">
                    {(empresaEfetiva.nomeFantasia || "CC").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-sm font-extrabold uppercase tracking-tight text-slate-900">
                    {empresaEfetiva.nomeFantasia}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-slate-600">{empresaEfetiva.enderecoCompleto}</div>
                  <div className="mt-0.5 text-[10.5px] text-slate-600">
                    {t("Tel / WhatsApp")}: <strong>{empresaEfetiva.telefoneWhatsapp}</strong> • CNPJ:{" "}
                    {empresaEfetiva.cnpj}
                    {empresaEfetiva.inscricaoEstadual ? ` • IE: ${empresaEfetiva.inscricaoEstadual}` : ""}
                    {empresaEfetiva.inscricaoMunicipal ? ` • IM: ${empresaEfetiva.inscricaoMunicipal}` : ""}
                  </div>
                  {empresaEfetiva.email && (
                    <div className="mt-0.5 text-[10px] text-slate-500">{empresaEfetiva.email}</div>
                  )}
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-base font-extrabold uppercase tracking-wide text-indigo-700">
                  {t("ORÇAMENTO COMERCIAL")}
                </div>
                <div className="mt-0.5 font-mono text-sm font-extrabold text-slate-900">
                  N° {orcamento.codigoExibicao}
                </div>
                <div className="mt-1 text-[10.5px] text-slate-600">
                  {t("Emissão")}: <strong>{dataEmissao}</strong> • {t("Validade")}:{" "}
                  <strong>{orcamento.validadeDias} {t("dias")}</strong>
                </div>
                <div className="text-[10.5px] text-slate-600">
                  {t("Atendimento")}: <strong>{orcamento.vendedorNome}</strong>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-12 gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
              <div className="col-span-8">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  {t("DADOS DO CLIENTE")}
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  {orcamento.cliente.nomeRazao || t("Cliente Avulso")}
                </div>
                {orcamento.cliente.cpfCnpj && (
                  <div className="text-[11px] text-slate-600">
                    {orcamento.cliente.tipoPessoa === "PJ" ? "CNPJ" : "CPF"}:{" "}
                    {orcamento.cliente.cpfCnpj}
                    {orcamento.cliente.inscricaoEstadual
                      ? ` • IE: ${orcamento.cliente.inscricaoEstadual}`
                      : ""}
                    {orcamento.cliente.inscricaoMunicipal
                      ? ` • IM: ${orcamento.cliente.inscricaoMunicipal}`
                      : ""}
                  </div>
                )}
                {orcamento.cliente.email && (
                  <div className="text-[11px] text-slate-600">
                    {t("E-mail")}: {orcamento.cliente.email}
                  </div>
                )}
                {orcamento.cliente.enderecoCompleto && (
                  <div className="text-[11px] text-slate-600">
                    {orcamento.cliente.enderecoCompleto}
                  </div>
                )}
              </div>

              <div className="col-span-4 text-right">
                <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  {t("TELEFONE / WHATSAPP")}
                </div>
                <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                  {orcamento.cliente.telefoneSolicitante || "—"}
                </div>
                {orcamento.cliente.solicitanteNome && (
                  <div className="text-[11px] text-slate-600">
                    {t("Contato")}: {orcamento.cliente.solicitanteNome}
                  </div>
                )}
              </div>
            </div>

            {textoCabecalho && (
              <div className="mt-3 whitespace-pre-line text-[11px] text-slate-700">
                {textoCabecalho}
              </div>
            )}

            <div className="mt-4 overflow-hidden rounded-lg border border-slate-300">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-white">
                    <th className="w-10 px-2.5 py-2">{t("ITEM")}</th>
                    <th className="px-2.5 py-2">{t("DESCRIÇÃO")}</th>
                    <th className="w-12 px-2 py-2 text-center">{t("UNID.")}</th>
                    <th className="w-16 px-2.5 py-2 text-right">{t("QTDE")}</th>
                    <th className="w-24 px-2.5 py-2 text-right">{t("VALOR UNIT.")}</th>
                    <th className="w-24 px-2.5 py-2 text-right">{t("VALOR TOTAL")}</th>
                    <th className="w-28 px-2.5 py-2 text-center">{t("PRAZO (DIAS ÚTEIS)")}</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedEntries.map(({ item, calcItem }, idx) => {
                    const acabsChecked = item.acabamentos.filter((a) => a.checked);

                    return (
                      <tr
                        key={item.id}
                        className="border-t border-slate-200 align-top odd:bg-white even:bg-slate-50/50"
                      >
                        <td className="px-2.5 py-2.5 font-mono font-bold text-slate-700">
                          {String(idx + 1).padStart(2, "0")}
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="text-xs font-bold text-slate-900">
                            {sanitizeTextoSemTerceirizacao(item.tituloServico, t("Serviço Gráfico"))}
                          </div>
                          {item.ehTerceirizado ? (
                            item.planos.map((pl) =>
                              pl.larguraCm > 0 && pl.alturaCm > 0 ? (
                                <div key={pl.id} className="mt-0.5 text-[10.5px] text-slate-700">
                                  {t("Medida")}: {formatNumberBR(pl.larguraCm, 0, 2)}×
                                  {formatNumberBR(pl.alturaCm, 0, 2)} cm
                                </div>
                              ) : null,
                            )
                          ) : (
                            <>
                              {item.planos.map((pl, pIdx) => {
                                const subName =
                                  calcItem?.planos[pIdx]?.substrate?.nome ??
                                  pl.substratoNome ??
                                  t("Substrato padrão");
                                const coresTxt = formatCoresLabel(pl.cores);
                                return (
                                  <div key={pl.id} className="mt-0.5 text-[10.5px] text-slate-700">
                                    {item.planos.length > 1 ? `${pl.nome} • ` : ""}
                                    {pl.paginasOuVias > 1 ? `${pl.paginasOuVias} ${t("pág/vias")} • ` : ""}
                                    {formatNumberBR(pl.larguraCm, 0, 2)}×
                                    {formatNumberBR(pl.alturaCm, 0, 2)} cm •{" "}
                                    {coresTxt === "Sem impressão" ? coresTxt : `${coresTxt} ${t("cores")}`} •{" "}
                                    {subName}
                                  </div>
                                );
                              })}
                              {acabsChecked.length > 0 && (
                                <div className="mt-0.5 text-[10.5px] italic text-slate-600">
                                  <span className="font-semibold not-italic">{t("Acabamentos")}:</span>{" "}
                                  {acabsChecked.map((a) => a.nome.split("(")[0]!.trim()).join(" + ")}
                                </div>
                              )}
                            </>
                          )}
                          {item.condicaoPagamentoTextoItem && (
                            <div className="mt-0.5 text-[10.5px] font-medium text-indigo-800">
                              {t("Pagamento:")} {item.condicaoPagamentoTextoItem}
                            </div>
                          )}
                          {item.observacoesComerciais && (
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {item.observacoesComerciais}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center font-medium text-slate-700">
                          {item.unidadeComercial}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {item.quantidade.toLocaleString("pt-BR")}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                          {formatBRL(calcItem?.valorUnitarioFinal ?? 0)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                          {formatBRL(calcItem?.valorVendaItemComTaxas ?? 0)}
                        </td>
                        <td className="px-2.5 py-2.5 text-center text-[10.5px] font-semibold text-slate-700">
                          {item.prazoDiasUteis}{" "}
                          {item.prazoDiasUteis === 1 ? t("dia útil") : t("dias úteis")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {exibirValorTotal && (
              <div className="mt-4 rounded-lg border-2 border-slate-800 bg-slate-50 px-4 py-3">
                {(fechamentoPdf.descontoValorAplicado > 0 ||
                  fechamentoPdf.acrescimoValorAplicado > 0 ||
                  fechamentoPdf.freteAplicado > 0) && (
                  <div className="mb-2 space-y-1 border-b border-slate-300 pb-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span>{t("Subtotal dos itens")}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatBRL(fechamentoPdf.subtotalItens)}
                      </span>
                    </div>
                    {fechamentoPdf.descontoValorAplicado > 0 && (
                      <div className="flex items-center justify-between text-rose-700">
                        <span>
                          {t("Desconto")}
                          {fechamentoPdf.descontoTipo === "percent"
                            ? ` (${formatNumberBR(fechamentoPdf.descontoValorInput, 1)}%)`
                            : ""}
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          − {formatBRL(fechamentoPdf.descontoValorAplicado)}
                        </span>
                      </div>
                    )}
                    {fechamentoPdf.acrescimoValorAplicado > 0 && (
                      <div className="flex items-center justify-between">
                        <span>{t("Acréscimo")}</span>
                        <span className="font-mono font-semibold tabular-nums">
                          + {formatBRL(fechamentoPdf.acrescimoValorAplicado)}
                        </span>
                      </div>
                    )}
                    {fechamentoPdf.freteAplicado > 0 && (
                      <div className="flex items-center justify-between">
                        <span>{t("Frete")}</span>
                        <span className="font-mono font-semibold tabular-nums">
                          + {formatBRL(fechamentoPdf.freteAplicado)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-800">
                      {t("VALOR TOTAL DO ORÇAMENTO")}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-700">
                      {t("Condição selecionada:")}{" "}
                      <strong>
                        {selectedEntries.length === 1 && selectedEntries[0]?.item.condicaoPagamentoTextoItem
                          ? selectedEntries[0].item.condicaoPagamentoTextoItem
                          : orcamento.condicaoPagamentoTexto}
                      </strong>
                      {orcamento.formaPagamento === "CartaoCredito" &&
                        orcamento.parcelasCredito > 1 &&
                        ` (${orcamento.parcelasCredito}× ${t("de")} ${formatBRL(valorParcelaSelecionado)})`}
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-extrabold tabular-nums text-slate-950">
                    {formatBRL(totalSelecionado)}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-6 border-t border-slate-200 pt-4 text-[10.5px] leading-relaxed text-slate-700">
              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-900">
                  {t("CONDIÇÕES DE PAGAMENTO")}
                </div>
                <p>
                  • <strong>{t("Forma / Condição:")}</strong>{" "}
                  {selectedEntries.length === 1 && selectedEntries[0]?.item.condicaoPagamentoTextoItem
                    ? selectedEntries[0].item.condicaoPagamentoTextoItem
                    : orcamento.condicaoPagamentoTexto}
                </p>
                <p>
                  • <strong>{t("Prazo de Entrega:")}</strong>{" "}
                  {prazoDiasPrincipal} {prazoDiasPrincipal === 1 ? t("dia útil") : t("dias úteis")},{" "}
                  {t("após aprovação da arte.")}
                </p>
                {!exibirValorTotal ? (
                  <p>
                    • <strong>{t("Proposta por opção:")}</strong>{" "}
                    {t("Valores apresentados individualmente por item/tiragem (sem soma consolidada).")}
                  </p>
                ) : exigeEntradaSelecionado ? (
                  <>
                    <p>
                      • <strong>{t("Sinal / Entrada na Aprovação:")}</strong>{" "}
                      <span className="font-mono font-bold">{formatBRL(valorEntradaSelecionado)}</span>
                    </p>
                    <p>
                      • <strong>{t("Saldo na Entrega / Retirada:")}</strong>{" "}
                      <span className="font-mono font-bold">{formatBRL(valorSaldoSelecionado)}</span>
                    </p>
                  </>
                ) : orcamento.condicaoPagamento === "faturado" ? (
                  <p>
                    • <strong>{t("Faturamento (sem entrada):")}</strong> {t("Cobrança para")}{" "}
                    {orcamento.prazoFaturamentoDias ?? 30} {t("dia(s) após aprovação/emissão fiscal.")}
                  </p>
                ) : orcamento.formaPagamento === "CartaoCredito" &&
                  orcamento.parcelasCredito > 1 ? (
                  <p>
                    • <strong>{t("Parcelamento:")}</strong> {orcamento.parcelasCredito}× {t("de")}{" "}
                    <span className="font-mono font-bold">{formatBRL(valorParcelaSelecionado)}</span> {t("no Cartão de Crédito.")}
                  </p>
                ) : (
                  <p>
                    • <strong>{t("Pagamento Integral:")}</strong>{" "}
                    <span className="font-mono font-bold">{formatBRL(totalSelecionado)}</span> ({t("À Vista")}).
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-900">
                  {t("OBSERVAÇÕES & CONDIÇÕES")}
                </div>
                {textoRodape ? (
                  <div className="whitespace-pre-line text-[10.5px] text-slate-700">{textoRodape}</div>
                ) : (
                  <>
                    <p>
                      •{" "}
                      {exigeEntradaSelecionado
                        ? t("Início da produção condicionado à aprovação final da arte e confirmação do pagamento da entrada/sinal.")
                        : t("Início da produção condicionado à aprovação final da arte.")}
                    </p>
                    <p>
                      • {t("Variação natural de cor de até 10% entre visualização RGB em tela e impressão CMYK.")}
                    </p>
                    <p>• {t("Prazo de entrega contado em dias úteis após liberação do arquivo final.")}</p>
                  </>
                )}
                {orcamento.observacoesComerciais && (
                  <p className="mt-1 font-medium text-slate-800">
                    • {orcamento.observacoesComerciais}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-10 flex items-end justify-between gap-8 border-t border-slate-200 pt-6 text-[10.5px] text-slate-600">
              <div>
                <div className="font-bold text-slate-800">{t("Departamento Comercial")}</div>
                <div>{t("WhatsApp p/ aprovação:")} {empresaEfetiva.telefoneWhatsapp}</div>
              </div>

              <div className="w-72 text-center">
                <div className="border-b border-slate-500 pb-6" />
                <div className="mt-1 font-semibold text-slate-800">
                  {t("Assinatura / Aprovação do Cliente")}
                </div>
                <div>{t("Data:")} ____/____/________</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
