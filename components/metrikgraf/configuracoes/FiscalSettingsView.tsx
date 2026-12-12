"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  FileKey2,
  FileSpreadsheet,
  GitBranch,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import type {
  IntegracoesSegurasView,
  PipelineStageOption,
} from "@/lib/metrikgraf/configuracoes/repo";
import { DEFAULT_TENANT_EMPRESA } from "@/lib/metrikgraf/orcamentos/defaults";
import { OS_KANBAN_COLUMNS } from "@/lib/metrikgraf/ordens-servico/defaults";
import type { TenantEmpresaConfig } from "@/lib/metrikgraf/validators/erpSuite";

type FiscalSettingsTab = "empresa" | "fiscal" | "boletos" | "mapa";

interface ConfigApiPayload {
  empresa: TenantEmpresaConfig;
  integracoes: IntegracoesSegurasView;
  pipelineStages: PipelineStageOption[];
}

const DEFAULT_INTEGRACOES_VIEW: IntegracoesSegurasView = {
  fiscalProvedor: "sefaz_a1_direto",
  fiscalAmbiente: "homologacao",
  fiscalApiToken: "",
  fiscalApiTokenMasked: "",
  sefazUf: "DF",
  sefazSerieNfe: 1,
  sefazProximoNumeroNfe: 1,
  nfseSerie: "RPS",
  nfseProximoNumero: 1,
  nfseCodigoServicoPadrao: "13.05",
  nfseAliquotaIssPct: 2,
  certificadoA1Nome: null,
  certificadoA1Validade: null,
  certificadoA1SenhaMasked: "",
  boletoProvedor: "boleto_homologacao_local",
  boletoAmbiente: "homologacao",
  boletoApiToken: "",
  boletoApiTokenMasked: "",
  boletoClientId: "",
  boletoClientSecretMasked: "",
  boletoChavePix: "",
  boletoMultaPct: 2,
  boletoJurosMesPct: 1,
  hasFiscalApiToken: false,
  hasCertificadoA1File: false,
  hasCertificadoA1Senha: false,
  hasBoletoApiToken: false,
  hasBoletoClientSecret: false,
  hasBoletoMtlsCert: false,
  hasBoletoMtlsKey: false,
  mapaEtapasOs: {},
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Falha ao ler arquivo selecionado."));
    reader.readAsDataURL(file);
  });
}

export function FiscalSettingsView() {
  const t = useT();
  const [tab, setTab] = useState<FiscalSettingsTab>("fiscal");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [empresa, setEmpresa] = useState<TenantEmpresaConfig>({
    ...DEFAULT_TENANT_EMPRESA,
    inscricaoMunicipal: "",
    cnae: "",
    regimeTributario: "simples_nacional",
    emailComercial: "",
    cidade: "",
    uf: "DF",
    cep: "",
    logoUrl: null,
    alertaVencimentoDias: 3,
    exigirLogin: true,
  });
  const [integracoes, setIntegracoes] =
    useState<IntegracoesSegurasView>(DEFAULT_INTEGRACOES_VIEW);
  const [pipelineStages, setPipelineStages] = useState<PipelineStageOption[]>([]);

  // Campos de segredo novos digitados na sessão (nunca pré-populados com texto claro do servidor)
  const [newFiscalToken, setNewFiscalToken] = useState("");
  const [newCertBase64, setNewCertBase64] = useState<string | null>(null);
  const [newCertSenha, setNewCertSenha] = useState("");
  const [newBoletoToken, setNewBoletoToken] = useState("");
  const [newBoletoClientSecret, setNewBoletoClientSecret] = useState("");
  const [newMtlsCertB64, setNewMtlsCertB64] = useState<string | null>(null);
  const [newMtlsKeyB64, setNewMtlsKeyB64] = useState<string | null>(null);

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: ConfigApiPayload }>(
        "/api/v1/mg/configuracoes",
      );
      setEmpresa(data.empresa);
      setIntegracoes(data.integracoes);
      setPipelineStages(Array.isArray(data.pipelineStages) ? data.pipelineStages : []);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar configurações fiscais.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void hydrate(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrate]);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const { data: saved } = await apiClient.put<{ data: ConfigApiPayload }>(
        "/api/v1/mg/configuracoes",
        {
          empresa: {
            nomeFantasia: empresa.nomeFantasia,
            razaoSocial: empresa.razaoSocial,
            cnpj: empresa.cnpj,
            inscricaoEstadual: empresa.inscricaoEstadual,
            inscricaoMunicipal: empresa.inscricaoMunicipal,
            cnae: empresa.cnae,
            regimeTributario: empresa.regimeTributario,
            emailComercial: empresa.emailComercial,
            enderecoCompleto: empresa.enderecoCompleto,
            cidade: empresa.cidade,
            uf: empresa.uf,
            cep: empresa.cep,
            alertaVencimentoDias: empresa.alertaVencimentoDias,
          },
          integracoes: {
            fiscalProvedor: integracoes.fiscalProvedor,
            fiscalAmbiente: integracoes.fiscalAmbiente,
            ...(newFiscalToken.trim() ? { fiscalApiToken: newFiscalToken.trim() } : {}),
            sefazUf: integracoes.sefazUf,
            sefazSerieNfe: integracoes.sefazSerieNfe,
            sefazProximoNumeroNfe: integracoes.sefazProximoNumeroNfe,
            nfseSerie: integracoes.nfseSerie,
            nfseProximoNumero: integracoes.nfseProximoNumero,
            nfseCodigoServicoPadrao: integracoes.nfseCodigoServicoPadrao,
            nfseAliquotaIssPct: integracoes.nfseAliquotaIssPct,
            certificadoA1Nome: integracoes.certificadoA1Nome,
            certificadoA1Validade: integracoes.certificadoA1Validade,
            ...(newCertBase64 ? { certificadoA1Base64: newCertBase64 } : {}),
            ...(newCertSenha.trim() ? { certificadoA1Senha: newCertSenha.trim() } : {}),
            boletoProvedor: integracoes.boletoProvedor,
            boletoAmbiente: integracoes.boletoAmbiente,
            ...(newBoletoToken.trim() ? { boletoApiToken: newBoletoToken.trim() } : {}),
            boletoClientId: integracoes.boletoClientId,
            ...(newBoletoClientSecret.trim()
              ? { boletoClientSecret: newBoletoClientSecret.trim() }
              : {}),
            ...(newMtlsCertB64 ? { boletoMtlsCertB64: newMtlsCertB64 } : {}),
            ...(newMtlsKeyB64 ? { boletoMtlsKeyB64: newMtlsKeyB64 } : {}),
            boletoChavePix: integracoes.boletoChavePix,
            boletoMultaPct: integracoes.boletoMultaPct,
            boletoJurosMesPct: integracoes.boletoJurosMesPct,
            mapaEtapasOs: integracoes.mapaEtapasOs,
          },
        },
      );

      setEmpresa(saved.empresa);
      setIntegracoes(saved.integracoes);
      setPipelineStages(Array.isArray(saved.pipelineStages) ? saved.pipelineStages : []);
      setNewFiscalToken("");
      setNewCertBase64(null);
      setNewCertSenha("");
      setNewBoletoToken("");
      setNewBoletoClientSecret("");
      setNewMtlsCertB64(null);
      setNewMtlsKeyB64(null);

      toast.success(t("Configurações fiscais, bancárias e mapa O.S. → CRM salvos!"));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar configurações fiscais.")));
    } finally {
      setSaving(false);
    }
  };

  const handleCertUpload = async (file: File | null) => {
    if (!file) return;
    try {
      const b64 = await readFileAsBase64(file);
      setNewCertBase64(b64);
      setIntegracoes((prev) => ({
        ...prev,
        certificadoA1Nome: file.name,
        hasCertificadoA1File: true,
      }));
      toast.success(`${file.name}: ${t("certificado A1 pronto para salvar.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar certificado A1.")));
    }
  };

  const handleMtlsUpload = async (kind: "cert" | "key", file: File | null) => {
    if (!file) return;
    try {
      const b64 = await readFileAsBase64(file);
      if (kind === "cert") {
        setNewMtlsCertB64(b64);
        setIntegracoes((prev) => ({ ...prev, hasBoletoMtlsCert: true }));
      } else {
        setNewMtlsKeyB64(b64);
        setIntegracoes((prev) => ({ ...prev, hasBoletoMtlsKey: true }));
      }
      toast.success(`${file.name}: ${t("arquivo mTLS carregado para envio.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao ler arquivo mTLS.")));
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
            {t("Configurações Fiscais & Integrações")}
          </h1>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Emissor fiscal NF-e/NFS-e, cobrança bancária, dados da gráfica e sincronização O.S. → CRM")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void hydrate()}
            aria-label={t("Recarregar configurações fiscais")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:brightness-95 disabled:opacity-60 sm:text-sm"
            style={{
              backgroundColor: "var(--crm-accent)",
              color: "var(--crm-accent-fg)",
            }}
          >
            <Check className="h-4 w-4" />
            {saving ? t("Salvando...") : t("Salvar Configurações")}
          </button>
        </div>
      </div>

      {/* Navegação por Abas */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <PillNav<FiscalSettingsTab>
          ariaLabel={t("Abas de configurações fiscais")}
          value={tab}
          onChange={setTab}
          items={[
            { id: "fiscal", label: t("Emissor Fiscal (NF-e / NFS-e)") },
            { id: "boletos", label: t("Cobrança & Pix") },
            { id: "empresa", label: t("Empresa & Cabeçalho A4") },
            { id: "mapa", label: t("Mapa O.S. → Funil CRM") },
          ]}
        />
      </div>

      {/* ABA 1: EMISSOR FISCAL */}
      {tab === "fiscal" && (
        <div className="space-y-4">
          {integracoes.fiscalProvedor === "sefaz_a1_direto" && (
            <div
              className="flex items-start gap-3 rounded-xl border p-4 text-[13px]"
              style={{
                backgroundColor: "var(--crm-amber-soft)",
                borderColor: "var(--crm-amber-fg)",
                color: "var(--crm-amber-fg)",
              }}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <div className="font-bold">
                  {t(
                    "Sefaz Direto A1 ativo — ideal para vendas locais via NF-e (Modelo 55).",
                  )}
                </div>
                <div className="leading-relaxed">
                  {t(
                    "Aviso NFS-e Municipal: prefeituras usam padrões RPS/ISS próprios. Em Homologação você emite pré-visualizações A4 imediatamente; para transmitir NFS-e municipal em produção oficial, utilize Focus NFe ou PlugNotas.",
                  )}
                </div>
              </div>
            </div>
          )}

          <div
            className="space-y-5 rounded-xl border p-4 shadow-xs sm:p-5"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <div className="flex items-center gap-2 text-base font-bold tracking-tight">
              <FileKey2 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              {t("Parâmetros de NF-e (SEFAZ) & NFS-e Municipal")}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="text-xs font-semibold">
                {t("Provedor Fiscal")}
                <select
                  value={integracoes.fiscalProvedor}
                  onChange={(e) =>
                    setIntegracoes({
                      ...integracoes,
                      fiscalProvedor: e.target
                        .value as IntegracoesSegurasView["fiscalProvedor"],
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                >
                  <option value="sefaz_a1_direto">
                    {t("Sefaz Direto c/ Certificado A1 (Padrão NF-e)")}
                  </option>
                  <option value="focus_nfe">
                    {t("Focus NFe REST API (NF-e + NFS-e)")}
                  </option>
                  <option value="plugnotas">
                    {t("PlugNotas REST API (NF-e + NFS-e)")}
                  </option>
                </select>
              </label>

              <label className="text-xs font-semibold">
                {t("Ambiente de Emissão")}
                <select
                  value={integracoes.fiscalAmbiente}
                  onChange={(e) =>
                    setIntegracoes({
                      ...integracoes,
                      fiscalAmbiente: e.target.value as "homologacao" | "producao",
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                >
                  <option value="homologacao">
                    {t("Homologação / Testes (Sem validade Sefaz)")}
                  </option>
                  <option value="producao">{t("Produção Oficial")}</option>
                </select>
              </label>

              <label className="text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span>{t("Token API (Focus NFe / PlugNotas)")}</span>
                  {integracoes.hasFiscalApiToken && (
                    <span
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold"
                      style={{ color: "var(--crm-accent)" }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> {t("Configurado")}
                    </span>
                  )}
                </span>
                <input
                  type="password"
                  value={newFiscalToken}
                  onChange={(e) => setNewFiscalToken(e.target.value)}
                  placeholder={
                    integracoes.hasFiscalApiToken
                      ? "••••••••"
                      : t("Cole novo token para configurar")
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("UF Sefaz")}
                <input
                  maxLength={2}
                  value={integracoes.sefazUf}
                  onChange={(e) =>
                    setIntegracoes({
                      ...integracoes,
                      sefazUf: e.target.value.toUpperCase(),
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px] uppercase"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("Série NF-e")}
                <NumericInput
                  integer
                  min={1}
                  value={integracoes.sefazSerieNfe}
                  onValueChange={(v) =>
                    setIntegracoes({ ...integracoes, sefazSerieNfe: v || 1 })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("Próximo Nº NF-e")}
                <NumericInput
                  integer
                  min={1}
                  value={integracoes.sefazProximoNumeroNfe}
                  onValueChange={(v) =>
                    setIntegracoes({ ...integracoes, sefazProximoNumeroNfe: v || 1 })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("Série NFS-e / RPS")}
                <input
                  value={integracoes.nfseSerie}
                  onChange={(e) =>
                    setIntegracoes({ ...integracoes, nfseSerie: e.target.value })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("Próximo Nº RPS / NFS-e")}
                <NumericInput
                  integer
                  min={1}
                  value={integracoes.nfseProximoNumero}
                  onValueChange={(v) =>
                    setIntegracoes({ ...integracoes, nfseProximoNumero: v || 1 })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold">
                  {t("Cód. Serv. LC116")}
                  <input
                    value={integracoes.nfseCodigoServicoPadrao}
                    onChange={(e) =>
                      setIntegracoes({
                        ...integracoes,
                        nfseCodigoServicoPadrao: e.target.value,
                      })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </label>
                <label className="text-xs font-semibold">
                  {t("Alíquota ISS (%)")}
                  <NumericInput
                    decimals={2}
                    min={0}
                    max={20}
                    value={integracoes.nfseAliquotaIssPct}
                    onValueChange={(v) =>
                      setIntegracoes({ ...integracoes, nfseAliquotaIssPct: v })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </label>
              </div>
            </div>

            <div
              className="grid grid-cols-1 gap-4 rounded-xl border p-4 text-[13px] sm:grid-cols-3 sm:p-5"
              style={{
                borderColor: "var(--crm-border)",
                backgroundColor: "var(--crm-surface-muted)",
              }}
            >
              <div className="space-y-2">
                <div className="text-xs font-bold">
                  {t("Certificado Digital A1 (.pfx / .p12)")}
                </div>
                <div className="font-mono text-xs" style={{ color: "var(--crm-text-muted)" }}>
                  {integracoes.certificadoA1Nome || t("Nenhum certificado anexado")}
                </div>
                <label
                  className="inline-flex h-9 cursor-pointer items-center rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                  }}
                >
                  {t("Selecionar .pfx")}
                  <input
                    type="file"
                    accept=".pfx,.p12"
                    className="hidden"
                    onChange={(e) =>
                      void handleCertUpload(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>

              <label className="text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span>{t("Senha do Certificado A1")}</span>
                  {integracoes.hasCertificadoA1Senha && (
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: "var(--crm-accent)" }}
                    >
                      {t("Salva")}
                    </span>
                  )}
                </span>
                <input
                  type="password"
                  value={newCertSenha}
                  onChange={(e) => setNewCertSenha(e.target.value)}
                  placeholder={
                    integracoes.hasCertificadoA1Senha
                      ? "••••••••"
                      : t("Digite a senha do PFX")
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>

              <label className="text-xs font-semibold">
                {t("Validade do Certificado")}
                <input
                  type="date"
                  value={integracoes.certificadoA1Validade ?? ""}
                  onChange={(e) =>
                    setIntegracoes({
                      ...integracoes,
                      certificadoA1Validade: e.target.value || null,
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: COBRANÇA & PIX */}
      {tab === "boletos" && (
        <div
          className="space-y-5 rounded-xl border p-4 shadow-xs sm:p-5"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          <div className="flex items-center gap-2 text-base font-bold tracking-tight">
            <FileSpreadsheet className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            {t("Provedor Bancário (Boletos FEBRABAN + QRCode Pix)")}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="text-xs font-semibold">
              {t("Provedor de Cobrança")}
              <select
                value={integracoes.boletoProvedor}
                onChange={(e) =>
                  setIntegracoes({
                    ...integracoes,
                    boletoProvedor: e.target
                      .value as IntegracoesSegurasView["boletoProvedor"],
                  })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              >
                <option value="boleto_homologacao_local">
                  {t("Homologação Local FEBRABAN")}
                </option>
                <option value="asaas">Asaas API (Token)</option>
                <option value="cora">Banco Cora SCD (OAuth2 + mTLS)</option>
                <option value="banco_inter">Banco Inter PJ (OAuth2 + mTLS)</option>
                <option value="efi">{t("Efí Pay / Gerencianet (OAuth2 + mTLS)")}</option>
              </select>
            </label>

            <label className="text-xs font-semibold">
              {t("Ambiente Bancário")}
              <select
                value={integracoes.boletoAmbiente}
                onChange={(e) =>
                  setIntegracoes({
                    ...integracoes,
                    boletoAmbiente: e.target.value as "homologacao" | "producao",
                  })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              >
                <option value="homologacao">{t("Homologação / Sandbox")}</option>
                <option value="producao">{t("Produção Oficial")}</option>
              </select>
            </label>

            <label className="text-xs font-semibold">
              {t("Chave Pix da Gráfica (QRCode Boleto)")}
              <input
                value={integracoes.boletoChavePix}
                onChange={(e) =>
                  setIntegracoes({ ...integracoes, boletoChavePix: e.target.value })
                }
                placeholder={t("CNPJ ou Chave Aleatória")}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="text-xs font-semibold">
              <span className="flex items-center justify-between gap-2">
                <span>{t("Token API (Asaas)")}</span>
                {integracoes.hasBoletoApiToken && (
                  <span className="text-[11px] font-semibold" style={{ color: "var(--crm-accent)" }}>
                    {t("Configurado")}
                  </span>
                )}
              </span>
              <input
                type="password"
                value={newBoletoToken}
                onChange={(e) => setNewBoletoToken(e.target.value)}
                placeholder={
                  integracoes.hasBoletoApiToken ? "••••••••" : t("Novo token")
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="text-xs font-semibold">
              {t("Client ID (Inter / Cora / Efí)")}
              <input
                value={integracoes.boletoClientId}
                onChange={(e) =>
                  setIntegracoes({ ...integracoes, boletoClientId: e.target.value })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="text-xs font-semibold">
              <span className="flex items-center justify-between gap-2">
                <span>Client Secret (OAuth2)</span>
                {integracoes.hasBoletoClientSecret && (
                  <span className="text-[11px] font-semibold" style={{ color: "var(--crm-accent)" }}>
                    {t("Salvo")}
                  </span>
                )}
              </span>
              <input
                type="password"
                value={newBoletoClientSecret}
                onChange={(e) => setNewBoletoClientSecret(e.target.value)}
                placeholder={
                  integracoes.hasBoletoClientSecret ? "••••••••" : t("Novo secret")
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="text-xs font-semibold">
              {t("Multa após vencimento (%)")}
              <NumericInput
                decimals={2}
                min={0}
                max={20}
                value={integracoes.boletoMultaPct}
                onValueChange={(v) =>
                  setIntegracoes({ ...integracoes, boletoMultaPct: v })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>

            <label className="text-xs font-semibold">
              {t("Juros ao mês (%)")}
              <NumericInput
                decimals={2}
                min={0}
                max={20}
                value={integracoes.boletoJurosMesPct}
                onValueChange={(v) =>
                  setIntegracoes({ ...integracoes, boletoJurosMesPct: v })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
          </div>

          <div
            className="flex flex-wrap items-center gap-3 rounded-xl border p-4 text-[13px]"
            style={{
              borderColor: "var(--crm-border)",
              backgroundColor: "var(--crm-surface-muted)",
            }}
          >
            <span className="font-bold">{t("Certificados mTLS (Inter / Cora / Efí)")}:</span>
            <label
              className="inline-flex h-9 cursor-pointer items-center rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
              }}
            >
              {integracoes.hasBoletoMtlsCert
                ? t("Certificado (.crt/.pem) Salvo — Trocar")
                : t("Enviar Certificado mTLS (.crt/.pem)")}
              <input
                type="file"
                accept=".crt,.pem,.cer"
                className="hidden"
                onChange={(e) =>
                  void handleMtlsUpload("cert", e.target.files?.[0] ?? null)
                }
              />
            </label>
            <label
              className="inline-flex h-9 cursor-pointer items-center rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
              }}
            >
              {integracoes.hasBoletoMtlsKey
                ? t("Chave Privada (.key) Salva — Trocar")
                : t("Enviar Chave Privada mTLS (.key)")}
              <input
                type="file"
                accept=".key,.pem"
                className="hidden"
                onChange={(e) =>
                  void handleMtlsUpload("key", e.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>
        </div>
      )}

      {/* ABA 3: EMPRESA & CABEÇALHO A4 */}
      {tab === "empresa" && (
        <div
          className="grid grid-cols-1 gap-4 rounded-xl border p-4 shadow-xs sm:grid-cols-3 sm:p-5"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          <div className="col-span-full flex items-center gap-2 text-base font-bold tracking-tight">
            <Building2 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            {t("Dados Oficiais da Gráfica (Orçamento A4, O.S. A4, DANFE & Boletos)")}
          </div>

          <label className="text-xs font-semibold">
            {t("Nome Fantasia")}
            <input
              value={empresa.nomeFantasia}
              onChange={(e) =>
                setEmpresa({ ...empresa, nomeFantasia: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold sm:col-span-2">
            {t("Razão Social")}
            <input
              value={empresa.razaoSocial}
              onChange={(e) =>
                setEmpresa({ ...empresa, razaoSocial: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            CNPJ
            <input
              value={empresa.cnpj}
              onChange={(e) => setEmpresa({ ...empresa, cnpj: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            {t("Inscrição Estadual (IE)")}
            <input
              value={empresa.inscricaoEstadual}
              onChange={(e) =>
                setEmpresa({ ...empresa, inscricaoEstadual: e.target.value })
              }
              placeholder={t("ISENTO")}
              className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            {t("Inscrição Municipal (IM)")}
            <input
              value={empresa.inscricaoMunicipal}
              onChange={(e) =>
                setEmpresa({ ...empresa, inscricaoMunicipal: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold sm:col-span-2">
            {t("Endereço Completo")}
            <input
              value={empresa.enderecoCompleto}
              onChange={(e) =>
                setEmpresa({ ...empresa, enderecoCompleto: e.target.value })
              }
              placeholder={t("Rua, número, bairro e complemento")}
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            {t("Regime Tributário")}
            <select
              value={empresa.regimeTributario}
              onChange={(e) =>
                setEmpresa({
                  ...empresa,
                  regimeTributario: e.target
                    .value as TenantEmpresaConfig["regimeTributario"],
                })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            >
              <option value="simples_nacional">Simples Nacional</option>
              <option value="lucro_presumido">Lucro Presumido</option>
              <option value="mei">MEI</option>
              <option value="lucro_real">Lucro Real</option>
            </select>
          </label>
          <label className="text-xs font-semibold">
            CNAE
            <input
              value={empresa.cnae}
              onChange={(e) => setEmpresa({ ...empresa, cnae: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            {t("E-mail Comercial")}
            <input
              type="email"
              value={empresa.emailComercial}
              onChange={(e) =>
                setEmpresa({ ...empresa, emailComercial: e.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <label className="text-xs font-semibold">
            {t("Cidade")}
            <input
              value={empresa.cidade}
              onChange={(e) => setEmpresa({ ...empresa, cidade: e.target.value })}
              className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold">
              UF
              <input
                maxLength={2}
                value={empresa.uf}
                onChange={(e) =>
                  setEmpresa({ ...empresa, uf: e.target.value.toUpperCase() })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px] uppercase"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <label className="text-xs font-semibold">
              CEP
              <input
                value={empresa.cep}
                onChange={(e) => setEmpresa({ ...empresa, cep: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
          </div>
          <label className="text-xs font-semibold">
            {t("Alerta Vencimento Boletos (dias antes)")}
            <NumericInput
              integer
              min={0}
              max={60}
              value={empresa.alertaVencimentoDias}
              onValueChange={(v) =>
                setEmpresa({ ...empresa, alertaVencimentoDias: Math.max(0, v) })
              }
              className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
          </label>
        </div>
      )}

      {/* ABA 4: MAPA ETAPA O.S. → ETAPA DO FUNIL CRM */}
      {tab === "mapa" && (
        <div
          className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5"
          style={{
            backgroundColor: "var(--crm-surface)",
            borderColor: "var(--crm-border)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-base font-bold tracking-tight">
              <GitBranch className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              {t("Mapa Etapa da O.S. → Etapa do Funil CRM")}
            </div>
            <p className="text-sm text-[var(--crm-text-muted)]">
              {t(
                "Quando uma Ordem de Serviço avançar para cada coluna da produção, o negócio vinculado no CRM acompanha automaticamente para a etapa configurada abaixo.",
              )}
            </p>
          </div>

          <div className="space-y-3">
            {OS_KANBAN_COLUMNS.map((col) => (
              <div
                key={col.id}
                className="grid grid-cols-1 items-center gap-3 rounded-xl border p-3.5 sm:grid-cols-2"
                style={{
                  borderColor: "var(--crm-border)",
                  backgroundColor: "var(--crm-surface-muted)",
                }}
              >
                <div>
                  <div className="text-[13px] font-bold">{t(col.label)}</div>
                  <div className="font-mono text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                    {col.id}
                  </div>
                </div>
                <select
                  aria-label={`${t("Etapa do funil para")} ${t(col.label)}`}
                  value={integracoes.mapaEtapasOs[col.id] ?? ""}
                  onChange={(e) =>
                    setIntegracoes((prev) => ({
                      ...prev,
                      mapaEtapasOs: {
                        ...prev.mapaEtapasOs,
                        [col.id]: e.target.value,
                      },
                    }))
                  }
                  className="h-10 w-full rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                >
                  <option value="">
                    {t("Padrão automático (por nome/slug da etapa)")}
                  </option>
                  {pipelineStages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.pipelineName} — {st.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
