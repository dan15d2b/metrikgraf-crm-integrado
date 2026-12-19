"use client";

import React, { useEffect, useState } from "react";
import { Copy, Download, FileText, Printer, QrCode, X } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { formatBRL } from "@/lib/metrikgraf/format";
import type {
  DocumentoFiscalCobrancaRecord,
  TenantEmpresaConfig,
} from "@/lib/metrikgraf/validators/erpSuite";

export interface FiscalEmpresaCabecalho {
  nomeFantasia?: string | null;
  razaoSocial?: string | null;
  cnpj?: string | null;
  inscricaoEstadual?: string | null;
  inscricaoMunicipal?: string | null;
  enderecoCompleto?: string | null;
}

export function FiscalDocumentoA4Modal({
  open,
  onClose,
  documento,
  empresa,
}: {
  open: boolean;
  onClose: () => void;
  documento: DocumentoFiscalCobrancaRecord | null;
  empresa: FiscalEmpresaCabecalho | Partial<TenantEmpresaConfig>;
}) {
  const t = useT();
  const locale = useTagDeIdioma();
  const [pixQrState, setPixQrState] = useState<{ payload: string; url: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const pixPayload = documento?.pix_copia_cola ?? "";

  useEffect(() => {
    if (!open || !pixPayload) return;
    let cancelled = false;
    void QRCode.toDataURL(pixPayload, { margin: 1, width: 120 })
      .then((url) => {
        if (!cancelled) setPixQrState({ payload: pixPayload, url });
      })
      .catch(() => {
        // fallback rendered below via QrCode icon
      });
    return () => {
      cancelled = true;
    };
  }, [open, pixPayload]);

  if (!open || !documento) return null;

  const pixQrDataUrl =
    pixQrState && pixQrState.payload === pixPayload ? pixQrState.url : null;

  const isBoleto = documento.tipo_documento === "boleto";
  const isNfse = documento.tipo_documento === "nfse";
  const nomeFantasia =
    empresa.nomeFantasia || empresa.razaoSocial || t("Gráfica");
  const razaoSocial =
    empresa.razaoSocial || empresa.nomeFantasia || t("Gráfica");
  const cnpjEmitente = empresa.cnpj || t("Não informado");
  const ieEmitente = empresa.inscricaoEstadual || t("ISENTO");
  const enderecoEmitente = empresa.enderecoCompleto || "";

  const handleCopy = (val: string, label: string) => {
    void navigator.clipboard?.writeText(val);
    toast.success(`${label}: ${t("copiado!")}`);
  };

  const handleDownloadXml = () => {
    if (!documento.xml_conteudo) return;
    const blob = new Blob([documento.xml_conteudo], {
      type: "application/xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${documento.tipo_documento.toUpperCase()}_${documento.numero}.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    document.body.classList.add("metrik-printing-a4");
    const cleanup = () => {
      document.body.classList.remove("metrik-printing-a4");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  };

  const headerTitle = isBoleto
    ? `${t("Boleto Bancário / Pix")} — Nº ${documento.numero}`
    : isNfse
      ? `${t("NFS-e Serviço")} — RPS ${documento.serie} Nº ${documento.numero}`
      : `${t("DANFE NF-e Modelo 55")} — ${t("Série")} ${documento.serie} Nº ${documento.numero}`;

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:static print:bg-transparent print:p-0">
      <div
        className="crm-modal-panel flex max-h-[94vh] w-full max-w-[900px] flex-col overflow-hidden rounded-2xl border shadow-2xl print:max-h-none print:border-none print:shadow-none"
        style={{
          backgroundColor: "var(--crm-surface)",
          borderColor: "var(--crm-border-strong)",
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3 print:hidden"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0" style={{ color: "var(--crm-accent)" }} />
            <div>
              <h3 className="text-sm font-bold">{headerTitle}</h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Provedor")}: {documento.provedor} • {t("Ambiente")}:{" "}
                {documento.ambiente.toUpperCase()} • {documento.mensagem_retorno}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {documento.xml_conteudo && (
              <button
                type="button"
                onClick={handleDownloadXml}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                style={{ borderColor: "var(--crm-border-strong)" }}
              >
                <Download className="h-3.5 w-3.5" /> XML
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              <Printer className="h-3.5 w-3.5" /> {t("Imprimir / PDF")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Fechar pré-visualização fiscal")}
              className="rounded-lg border p-1.5"
              style={{ borderColor: "var(--crm-border)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="metrik-a4-sheet overflow-y-auto bg-white p-6 text-slate-900 print:overflow-visible print:p-2">
          {documento.ambiente === "homologacao" && (
            <div className="mb-3 rounded-md border border-amber-500 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-extrabold text-amber-900">
              {t(
                "AMBIENTE DE HOMOLOGAÇÃO — SEM VALOR FISCAL / BANCÁRIO OFICIAL ATÉ CONFIGURAR CREDENCIAIS DE PRODUÇÃO",
              )}
            </div>
          )}

          {isBoleto ? (
            <div className="space-y-4 rounded-md border border-slate-900 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900 pb-2">
                <div>
                  <div className="text-base font-black">{nomeFantasia}</div>
                  <div className="text-[11px] text-slate-600">
                    CNPJ: {cnpjEmitente}
                    {enderecoEmitente ? ` • ${enderecoEmitente}` : ""}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-xs font-extrabold uppercase">
                    {t("Ficha de Compensação Bancária")}
                  </div>
                  <div className="text-sm font-black">{documento.linha_digitavel}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-b border-slate-300 pb-3 text-xs sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <span className="block text-[10px] uppercase text-slate-500">
                    {t("Pagador")}
                  </span>
                  <strong>{documento.cliente_nome}</strong>
                  <div className="text-[11px] text-slate-600">
                    {documento.cliente_documento}
                  </div>
                  {documento.cliente_endereco && (
                    <div className="text-[10.5px] text-slate-500">
                      {documento.cliente_endereco}
                    </div>
                  )}
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-slate-500">
                    {t("Vencimento")}
                  </span>
                  <strong className="font-mono text-sm">
                    {documento.data_vencimento
                      ? new Date(
                          `${documento.data_vencimento.slice(0, 10)}T12:00:00`,
                        ).toLocaleDateString(locale)
                      : t("À Vista")}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-slate-500">
                    {t("Valor do Documento")}
                  </span>
                  <strong className="font-mono text-base font-black">
                    {formatBRL(documento.valor_total)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {t("Referência / Instruções")}
                    </span>
                    <div className="mt-0.5 rounded-md border border-slate-300 bg-slate-50 p-2">
                      <div>
                        <strong>{t("Referência")}:</strong>{" "}
                        {documento.os_codigo ? `${documento.os_codigo} — ` : ""}
                        {documento.descricao_itens}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        {t("Linha Digitável")}:{" "}
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(documento.linha_digitavel ?? "", t("Linha Digitável"))
                          }
                          className="ml-1 inline-flex items-center gap-1 rounded-md border border-slate-400 px-1.5 py-0.5 font-mono text-[10px] font-bold print:hidden"
                        >
                          <Copy className="h-2.5 w-2.5" /> {t("Copiar")}
                        </button>
                      </div>
                      <div className="mt-1 font-mono text-xs font-bold">
                        {documento.linha_digitavel}
                      </div>
                    </div>
                  </div>

                  {/* Código de barras vetorial FEBRABAN */}
                  <div
                    aria-label={t("Representação visual do código de barras")}
                    className="flex h-12 items-stretch gap-[1.5px] pt-1"
                  >
                    {Array.from(documento.codigo_barras ?? "001911650000010000").map(
                      (ch, idx) => (
                        <span
                          key={idx}
                          className="bg-slate-900"
                          style={{ width: Number(ch) % 2 === 0 ? "2px" : "3.5px" }}
                        />
                      ),
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-md border border-slate-300 bg-slate-50 p-3 text-center">
                  {pixQrDataUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={pixQrDataUrl}
                      alt={t("QR Code Pix do Boleto")}
                      className="h-24 w-24 rounded-md border border-slate-200 bg-white p-1"
                    />
                  ) : (
                    <QrCode className="h-16 w-16 text-slate-900" />
                  )}
                  <div className="mt-1 text-[10px] font-extrabold uppercase">
                    {t("Pix Integrado ao Boleto")}
                  </div>
                  {documento.pix_copia_cola && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(documento.pix_copia_cola ?? "", t("Pix Copia-e-Cola"))
                      }
                      className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-slate-400 px-2 py-0.5 text-[10px] font-bold print:hidden"
                    >
                      <Copy className="h-2.5 w-2.5" /> {t("Copiar Pix")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-md border border-slate-900 p-4 text-xs">
              <div className="grid grid-cols-1 gap-3 border-b-2 border-slate-900 pb-3 sm:grid-cols-3">
                <div>
                  <div className="text-sm font-black uppercase">{razaoSocial}</div>
                  <div className="text-[11px] text-slate-600">
                    CNPJ: {cnpjEmitente} • IE: {ieEmitente}
                  </div>
                  {enderecoEmitente && (
                    <div className="text-[11px] text-slate-600">{enderecoEmitente}</div>
                  )}
                </div>
                <div className="text-center">
                  <div className="text-base font-black">
                    {isNfse ? t("NFS-e — NOTA DE SERVIÇO") : t("DANFE NF-e (MOD. 55)")}
                  </div>
                  <div className="font-mono text-xs font-bold">
                    Nº {documento.numero} • {t("Série")} {documento.serie}
                  </div>
                  <div className="text-[10.5px] text-slate-500">
                    {t("Protocolo")}: {documento.protocolo ?? t("Homologação")}
                  </div>
                </div>
                <div className="text-right">
                  {documento.chave_acesso && (
                    <>
                      <span className="block text-[9.5px] font-bold uppercase text-slate-500">
                        {t("Chave de Acesso NF-e")}
                      </span>
                      <div className="mt-1.5 break-all font-mono text-[10px] font-extrabold leading-relaxed tracking-wide">
                        {documento.chave_acesso}
                      </div>
                    </>
                  )}
                  <div className="mt-1 text-[10.5px]">
                    {t("Emitido em")}:{" "}
                    {new Date(documento.criado_em).toLocaleString(locale)}
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-slate-300 bg-slate-50 p-3">
                <div className="text-[10px] font-extrabold uppercase text-slate-500">
                  {t("DESTINATÁRIO / TOMADOR")}
                </div>
                <div className="mt-1 font-bold text-slate-900">
                  {documento.cliente_nome}
                </div>
                <div className="text-[11px] text-slate-700">
                  CPF/CNPJ: <strong>{documento.cliente_documento}</strong> • IE:{" "}
                  {documento.cliente_ie ?? t("ISENTO")}
                </div>
                {documento.cliente_endereco && (
                  <div className="text-[11px] text-slate-600">
                    {documento.cliente_endereco}
                  </div>
                )}
              </div>

              <table className="w-full border-collapse border border-slate-300 text-left text-[11px]">
                <thead className="bg-slate-100 text-[10px] uppercase">
                  <tr>
                    <th className="border border-slate-300 px-2.5 py-1.5">
                      {t("Descrição do Produto / Serviço")}
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5">
                      {isNfse ? t("Cód. Serv.") : t("NCM / CFOP")}
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                      {t("Valor Total")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-2 font-semibold">
                      {documento.os_codigo ? `[${documento.os_codigo}] ` : ""}
                      {documento.descricao_itens}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 font-mono">
                      {isNfse
                        ? `LC116 ${documento.codigo_servico ?? "13.05"}`
                        : `${documento.ncm ?? "49111090"} / ${documento.cfop ?? "5101"}`}
                    </td>
                    <td className="border border-slate-300 px-2.5 py-2 text-right font-mono font-extrabold">
                      {formatBRL(documento.valor_total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
