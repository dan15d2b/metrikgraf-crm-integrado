"use client";

import React, { useEffect, useState } from "react";
import { Building2, Check, Loader2, Search, ShieldAlert, User, X } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { normalizeCnpj } from "@/lib/crm-b2b/normalize";
import { isValidCpfDigits } from "@/lib/metrikgraf/validators/comercial";

export interface ClienteFiscalSnapshotHint {
  clienteId?: string | null;
  companyId?: string | null;
  tipoPessoa?: "PF" | "PJ";
  nomeRazao?: string | null;
  nomeFantasia?: string | null;
  cpfCnpj?: string | null;
  inscricaoEstadual?: string | null;
  inscricaoMunicipal?: string | null;
  email?: string | null;
  telefoneSolicitante?: string | null;
  telefone?: string | null;
  enderecoCompleto?: string | null;
}

export interface ClienteFiscalPendenteDetails {
  missingContact?: boolean;
  missingDocument?: boolean;
  contactId?: string | null;
  companyId?: string | null;
  osId?: string | null;
  orcamentoId?: string | null;
  financeiroLancamentoId?: string | null;
  clienteSnapshot?: ClienteFiscalSnapshotHint | null;
}

export interface VincularClienteFiscalResult {
  tipoPessoa: "PF" | "PJ";
  contactId: string | null;
  companyId: string | null;
  cpfCnpj: string;
  razaoSocial: string;
}

interface FormState {
  tipoPessoa: "PF" | "PJ";
  nomeRazao: string;
  nomeFantasia: string;
  cpfCnpj: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  email: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

function buildInitialForm(details: ClienteFiscalPendenteDetails | null): FormState {
  const snap = details?.clienteSnapshot;
  const digits = (snap?.cpfCnpj ?? "").replace(/\D/g, "");
  const guessedTipo: "PF" | "PJ" =
    snap?.tipoPessoa ?? (digits.length === 11 ? "PF" : "PJ");
  return {
    tipoPessoa: guessedTipo,
    nomeRazao: snap?.nomeRazao ?? "",
    nomeFantasia: snap?.nomeFantasia ?? "",
    cpfCnpj: snap?.cpfCnpj ?? "",
    inscricaoEstadual: snap?.inscricaoEstadual ?? "",
    inscricaoMunicipal: snap?.inscricaoMunicipal ?? "",
    email: snap?.email ?? "",
    telefone: snap?.telefoneSolicitante || snap?.telefone || "",
    cep: "",
    logradouro: snap?.enderecoCompleto ?? "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
  };
}

function FiscalClienteLinkForm({
  details,
  tipoDocumento,
  onClose,
  onLinkedAndResume,
}: {
  details: ClienteFiscalPendenteDetails | null;
  tipoDocumento: "nfe" | "nfse" | "boleto";
  onClose: () => void;
  onLinkedAndResume: (result: VincularClienteFiscalResult) => Promise<void> | void;
}) {
  const t = useT();
  const [form, setForm] = useState<FormState>(() => buildInitialForm(details));
  const [saving, setSaving] = useState(false);
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);

  const handleConsultarCnpj = async () => {
    const digits = form.cpfCnpj.replace(/\D/g, "");
    if (digits.length !== 14) {
      toast.info(t("Digite um CNPJ com 14 números para consultar na Receita."));
      return;
    }
    setLookingUpCnpj(true);
    try {
      const { data } = await apiClient.get<{
        data?: {
          cnpj?: string;
          razao_social?: string;
          nome_fantasia?: string | null;
          telefone?: string | null;
          email?: string | null;
          inscricao_estadual?: string | null;
          logradouro?: string | null;
          numero?: string | null;
          complemento?: string | null;
          bairro?: string | null;
          cep?: string | null;
          cidade?: string | null;
          uf?: string | null;
        };
      }>(`/api/v1/mg/clientes/cnpj/${digits}`);

      if (data) {
        setForm((f) => ({
          ...f,
          tipoPessoa: "PJ",
          cpfCnpj: data.cnpj || f.cpfCnpj,
          nomeRazao: data.razao_social || data.nome_fantasia || f.nomeRazao,
          nomeFantasia: data.nome_fantasia ?? f.nomeFantasia,
          inscricaoEstadual: data.inscricao_estadual || f.inscricaoEstadual,
          telefone: f.telefone.trim() ? f.telefone : (data.telefone || ""),
          email: data.email || f.email,
          cep: data.cep || f.cep,
          logradouro: data.logradouro || f.logradouro,
          numero: data.numero || f.numero,
          complemento: data.complemento || f.complemento,
          bairro: data.bairro || f.bairro,
          cidade: data.cidade || f.cidade,
          uf: data.uf || f.uf,
        }));
        toast.success(t("Dados do CNPJ preenchidos automaticamente!"));
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Não foi possível consultar este CNPJ agora.")));
    } finally {
      setLookingUpCnpj(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDoc = form.cpfCnpj.replace(/[.\-/\s]/g, "").toUpperCase();
    const docValid =
      form.tipoPessoa === "PF"
        ? /^\d{11}$/.test(cleanedDoc) && isValidCpfDigits(cleanedDoc)
        : normalizeCnpj(form.cpfCnpj) !== null;
    if (!form.nomeRazao.trim() || !docValid) {
      toast.error(
        t("Informe Nome/Razão Social e CPF (11 dígitos) ou CNPJ válido (14 caracteres)."),
      );
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.post<{ data: VincularClienteFiscalResult }>(
        "/api/v1/mg/fiscal/emitir",
        {
          action: "vincular_cliente_fiscal",
          data: {
            tipoPessoa: form.tipoPessoa,
            osId: details?.osId ?? null,
            orcamentoId: details?.orcamentoId ?? null,
            financeiroLancamentoId: details?.financeiroLancamentoId ?? null,
            contactId: details?.contactId ?? details?.clienteSnapshot?.clienteId ?? null,
            companyId: details?.companyId ?? details?.clienteSnapshot?.companyId ?? null,
            nomeRazao: form.nomeRazao.trim(),
            nomeFantasia: form.nomeFantasia.trim() || null,
            cpfCnpj: form.cpfCnpj.trim(),
            inscricaoEstadual: form.inscricaoEstadual.trim() || null,
            inscricaoMunicipal: form.inscricaoMunicipal.trim() || null,
            email: form.email.trim() || null,
            telefone: form.telefone.trim() || null,
            cep: form.cep.trim() || null,
            logradouro: form.logradouro.trim() || null,
            numero: form.numero.trim() || null,
            complemento: form.complemento.trim() || null,
            bairro: form.bairro.trim() || null,
            cidade: form.cidade.trim() || null,
            uf: form.uf.trim().toUpperCase().slice(0, 2) || null,
          },
        },
      );
      toast.success(t("Cadastro fiscal vinculado! Retomando emissão..."));
      await onLinkedAndResume(res.data);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao vincular dados fiscais do cliente.")));
    } finally {
      setSaving(false);
    }
  };

  const docLabel =
    tipoDocumento === "boleto"
      ? t("Boleto")
      : tipoDocumento === "nfse"
        ? "NFS-e"
        : "NF-e";

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className="crm-modal-panel flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--crm-surface)",
          borderColor: "var(--crm-border-strong)",
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--crm-amber-soft)",
                color: "var(--crm-amber-fg)",
              }}
            >
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {t("Completar Cadastro Fiscal para")} {docLabel}
              </h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {details?.missingContact
                  ? t(
                      "Cliente avulso: cadastre CPF/CNPJ e vincule antes de emitir documento fiscal.",
                    )
                  : t(
                      "Cliente sem CPF/CNPJ válido: complete o cadastro fiscal para prosseguir.",
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar modal de vínculo fiscal")}
            className="rounded-lg border p-1.5"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, tipoPessoa: "PF" }))}
              className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition"
              style={{
                borderColor:
                  form.tipoPessoa === "PF" ? "var(--crm-accent)" : "var(--crm-border)",
                backgroundColor:
                  form.tipoPessoa === "PF"
                    ? "var(--crm-accent-soft)"
                    : "var(--crm-surface-muted)",
                color:
                  form.tipoPessoa === "PF" ? "var(--crm-accent)" : "var(--crm-text-muted)",
              }}
            >
              <User className="h-3.5 w-3.5" /> {t("Pessoa Física (CPF • Contato)")}
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, tipoPessoa: "PJ" }))}
              className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition"
              style={{
                borderColor:
                  form.tipoPessoa === "PJ" ? "var(--crm-accent)" : "var(--crm-border)",
                backgroundColor:
                  form.tipoPessoa === "PJ"
                    ? "var(--crm-accent-soft)"
                    : "var(--crm-surface-muted)",
                color:
                  form.tipoPessoa === "PJ" ? "var(--crm-accent)" : "var(--crm-text-muted)",
              }}
            >
              <Building2 className="h-3.5 w-3.5" /> {t("Pessoa Jurídica (CNPJ • Empresa)")}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-[11px] font-semibold sm:col-span-2">
              {form.tipoPessoa === "PJ" ? t("Razão Social *") : t("Nome Completo *")}
              <input
                required
                value={form.nomeRazao}
                onChange={(e) => setForm((f) => ({ ...f, nomeRazao: e.target.value }))}
                placeholder={t("Ex.: Empresa Exemplo Ltda / João da Silva")}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            {form.tipoPessoa === "PJ" && (
              <label className="block text-[11px] font-semibold sm:col-span-2">
                {t("Nome Fantasia")}
                <input
                  value={form.nomeFantasia}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nomeFantasia: e.target.value }))
                  }
                  className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>
            )}

            <label className="block text-[11px] font-semibold">
              {form.tipoPessoa === "PJ" ? "CNPJ *" : "CPF *"}
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  required
                  value={form.cpfCnpj}
                  onChange={(e) => setForm((f) => ({ ...f, cpfCnpj: e.target.value }))}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      form.tipoPessoa === "PJ" &&
                      form.cpfCnpj.replace(/\D/g, "").length === 14
                    ) {
                      e.preventDefault();
                      void handleConsultarCnpj();
                    }
                  }}
                  placeholder={
                    form.tipoPessoa === "PJ" ? "00.000.000/0001-00" : "000.000.000-00"
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border px-2.5 font-mono text-xs"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
                {form.tipoPessoa === "PJ" && (
                  <button
                    type="button"
                    disabled={lookingUpCnpj}
                    onClick={() => void handleConsultarCnpj()}
                    title={t("Buscar dados do CNPJ na Receita Federal")}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
                    style={{
                      borderColor: "var(--crm-accent)",
                      backgroundColor: "var(--crm-accent-soft)",
                      color: "var(--crm-accent)",
                    }}
                  >
                    {lookingUpCnpj ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    {lookingUpCnpj ? t("Buscando...") : t("Buscar")}
                  </button>
                )}
              </div>
            </label>

            <label className="block text-[11px] font-semibold">
              {t("Inscrição Estadual (IE)")}
              <input
                value={form.inscricaoEstadual}
                onChange={(e) =>
                  setForm((f) => ({ ...f, inscricaoEstadual: e.target.value }))
                }
                placeholder={t("ISENTO")}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="block text-[11px] font-semibold">
              {t("Telefone / WhatsApp")}
              <input
                value={form.telefone}
                onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="block text-[11px] font-semibold">
              {t("E-mail Fiscal")}
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <label className="block text-[11px] font-semibold sm:col-span-2">
              CEP
              <input
                value={form.cep}
                onChange={(e) => setForm((f) => ({ ...f, cep: e.target.value }))}
                placeholder="00000-000"
                className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="block text-[11px] font-semibold sm:col-span-3">
              {t("Logradouro / Endereço")}
              <input
                value={form.logradouro}
                onChange={(e) => setForm((f) => ({ ...f, logradouro: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="block text-[11px] font-semibold">
              {t("Número")}
              <input
                value={form.numero}
                onChange={(e) => setForm((f) => ({ ...f, numero: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="block text-[11px] font-semibold sm:col-span-2">
              {t("Bairro")}
              <input
                value={form.bairro}
                onChange={(e) => setForm((f) => ({ ...f, bairro: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="block text-[11px] font-semibold sm:col-span-3">
              {t("Cidade")}
              <input
                value={form.cidade}
                onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
                className="mt-1 h-9 w-full rounded-lg border px-2.5 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="block text-[11px] font-semibold">
              UF
              <input
                maxLength={2}
                value={form.uf}
                onChange={(e) =>
                  setForm((f) => ({ ...f, uf: e.target.value.toUpperCase() }))
                }
                placeholder="DF"
                className="mt-1 h-9 w-full rounded-lg border px-2.5 font-mono text-xs uppercase"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
          </div>

          <div
            className="flex items-center justify-end gap-2 border-t pt-3"
            style={{ borderColor: "var(--crm-border)" }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--crm-border-strong)" }}
            >
              {t("Cancelar")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-60"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              <Check className="h-3.5 w-3.5" />
              {saving
                ? t("Vinculando e Emitindo...")
                : t("Vincular Cadastro & Emitir Agora")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function FiscalClienteLinkModal({
  open,
  instanceKey,
  details,
  tipoDocumento,
  onClose,
  onLinkedAndResume,
}: {
  open: boolean;
  instanceKey?: string | number;
  details: ClienteFiscalPendenteDetails | null;
  tipoDocumento: "nfe" | "nfse" | "boleto";
  onClose: () => void;
  onLinkedAndResume: (result: VincularClienteFiscalResult) => Promise<void> | void;
}) {
  if (!open) return null;
  return (
    <FiscalClienteLinkForm
      key={instanceKey ?? `${details?.osId ?? ""}-${details?.financeiroLancamentoId ?? ""}`}
      details={details}
      tipoDocumento={tipoDocumento}
      onClose={onClose}
      onLinkedAndResume={onLinkedAndResume}
    />
  );
}
