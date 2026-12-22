"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CalendarDays,
  FileText,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import {
  calcularDataEntregaDiasUteis,
  DEFAULT_CONFIG_GERAL_GE4,
  normalizeConfigGeralGe4,
  renderPropostaTemplate,
  type ConfigGeralGe4,
  type PropostaModeloConfig,
} from "@/lib/metrikgraf/config-geral/defaults";
import {
  CheckboxField,
  CurrencyField,
  FieldGroupLabel,
  NumericField,
  PercentField,
  SectionCard,
  SelectField,
  TextField,
} from "./CadastrosShared";

type SubTabId = "empresa" | "orcamento" | "feriados" | "os_est_fin";

export function TabConfiguracoesGerais() {
  const [subTab, setSubTab] = useState<SubTabId>("empresa");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cfg, setCfg] = useState<ConfigGeralGe4>(DEFAULT_CONFIG_GERAL_GE4);

  // Estado auxiliar para Feriados & Simulador de Prazo
  const [novoFeriadoData, setNovoFeriadoData] = useState("");
  const [novoFeriadoNome, setNovoFeriadoNome] = useState("");
  const [simDiasUteis, setSimDiasUteis] = useState(5);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: ConfigGeralGe4 }>("/api/v1/mg/config-geral");
      setCfg(normalizeConfigGeralGe4(data));
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao carregar Configurações Gerais."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadConfig();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadConfig]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const sortedFeriados = [...cfg.feriados_json].sort((a, b) => a.data.localeCompare(b.data));
      const payload: ConfigGeralGe4 = {
        ...cfg,
        feriados_json: sortedFeriados,
      };
      const { data } = await apiClient.patch<{ data: ConfigGeralGe4 }>(
        "/api/v1/mg/config-geral",
        payload,
      );
      setCfg(normalizeConfigGeralGe4(data));
      toast.success("Configurações Gerais da gráfica salvas com sucesso.");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao salvar Configurações Gerais."));
    } finally {
      setSaving(false);
    }
  };

  const emp = cfg.empresa_grafica_json;
  const orc = cfg.orcamento_config_json;
  const osf = cfg.os_estoque_fin_config_json;

  const setEmp = (patch: Partial<ConfigGeralGe4["empresa_grafica_json"]>) =>
    setCfg((prev) => ({
      ...prev,
      empresa_grafica_json: { ...prev.empresa_grafica_json, ...patch },
    }));

  const setOrc = (patch: Partial<ConfigGeralGe4["orcamento_config_json"]>) =>
    setCfg((prev) => ({
      ...prev,
      orcamento_config_json: { ...prev.orcamento_config_json, ...patch },
    }));

  const setOsf = (patch: Partial<ConfigGeralGe4["os_estoque_fin_config_json"]>) =>
    setCfg((prev) => ({
      ...prev,
      os_estoque_fin_config_json: { ...prev.os_estoque_fin_config_json, ...patch },
    }));

  const updateModeloProposta = (idx: number, patch: Partial<PropostaModeloConfig>) => {
    setOrc({
      modelos_proposta: orc.modelos_proposta.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    });
  };

  const handleAddModeloProposta = () => {
    const nextNum = orc.modelos_proposta.length + 1;
    setOrc({
      modelos_proposta: [
        ...orc.modelos_proposta,
        {
          id: `proposta-${Date.now()}`,
          nome: `Proposta ${nextNum}`,
          cabecalho: "Apresentamos a seguir nossa proposta comercial referente aos itens solicitados.",
          rodape: "- Validade da proposta: @VP dias\n- Prazo de entrega: #dias úteis, após aprovação da arte.",
        },
      ],
    });
  };

  const handleRemoveModeloProposta = (idx: number) => {
    if (orc.modelos_proposta.length <= 1) return;
    const next = orc.modelos_proposta.filter((_, i) => i !== idx);
    setOrc({
      modelos_proposta: next,
      modelo_proposta_padrao_id:
        next.some((m) => m.id === orc.modelo_proposta_padrao_id)
          ? orc.modelo_proposta_padrao_id
          : next[0]!.id,
    });
  };

  const handleAddFeriado = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(novoFeriadoData) || !novoFeriadoNome.trim()) {
      toast.error("Informe data válida e nome do feriado.");
      return;
    }
    const exists = cfg.feriados_json.some((f) => f.data === novoFeriadoData);
    const nextList = exists
      ? cfg.feriados_json.map((f) =>
          f.data === novoFeriadoData ? { data: novoFeriadoData, nome: novoFeriadoNome.trim() } : f,
        )
      : [...cfg.feriados_json, { data: novoFeriadoData, nome: novoFeriadoNome.trim() }];
    setCfg((prev) => ({
      ...prev,
      feriados_json: nextList.sort((a, b) => a.data.localeCompare(b.data)),
    }));
    setNovoFeriadoData("");
    setNovoFeriadoNome("");
  };

  const handleRemoveFeriado = (dataIso: string) => {
    setCfg((prev) => ({
      ...prev,
      feriados_json: prev.feriados_json.filter((f) => f.data !== dataIso),
    }));
  };

  const simulacaoEntregaIso = useMemo(
    () => calcularDataEntregaDiasUteis(new Date(), simDiasUteis, cfg.feriados_json),
    [cfg.feriados_json, simDiasUteis],
  );

  const subTabs: Array<{ id: SubTabId; label: string; icon: React.ReactNode }> = [
    { id: "empresa", label: "Empresa & Fiscal", icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: "orcamento", label: "Orçamento & Propostas (1/2/3)", icon: <FileText className="h-3.5 w-3.5" /> },
    { id: "feriados", label: `Feriados & Prazos (${cfg.feriados_json.length})`, icon: <CalendarDays className="h-3.5 w-3.5" /> },
    { id: "os_est_fin", label: "O.S., Estoque & Financeiro", icon: <Settings2 className="h-3.5 w-3.5" /> },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-muted-foreground">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
        Carregando Configurações Gerais da Gráfica...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra superior com sub-abas e botão Salvar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {subTabs.map((st) => {
            const active = subTab === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSubTab(st.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                style={{
                  backgroundColor: active ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                  borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                  color: active ? "var(--crm-accent-fg)" : "var(--crm-text)",
                }}
              >
                {st.icon}
                {st.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadConfig()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: "var(--crm-border)",
              color: "var(--crm-text)",
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Recarregar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Salvando..." : "Salvar Configurações"}
          </button>
        </div>
      </div>

      {/* SUB-ABA 1: EMPRESA & FISCAL */}
      {subTab === "empresa" && (
        <div className="space-y-4">
          <SectionCard>
            <FieldGroupLabel label="Dados da Gráfica (Cabeçalho de Propostas, O.S. e Documentos)" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField
                label="Razão Social"
                value={emp.razao_social}
                onChange={(razao_social) => setEmp({ razao_social })}
                colSpan={2}
              />
              <TextField
                label="Nome Fantasia"
                value={emp.nome_fantasia}
                onChange={(nome_fantasia) => setEmp({ nome_fantasia })}
              />
              <TextField
                label="CNPJ"
                value={emp.cnpj}
                onChange={(cnpj) => setEmp({ cnpj })}
                placeholder="00.000.000/0001-00"
              />
              <TextField
                label="Inscrição Estadual (IE)"
                value={emp.inscricao_estadual}
                onChange={(inscricao_estadual) => setEmp({ inscricao_estadual })}
              />
              <TextField
                label="Inscrição Municipal (IM)"
                value={emp.inscricao_municipal}
                onChange={(inscricao_municipal) => setEmp({ inscricao_municipal })}
              />
              <TextField
                label="Telefone Fixo"
                value={emp.telefone}
                onChange={(telefone) => setEmp({ telefone })}
              />
              <TextField
                label="WhatsApp Comercial"
                value={emp.whatsapp}
                onChange={(whatsapp) => setEmp({ whatsapp })}
              />
              <TextField
                label="E-mail Comercial"
                value={emp.email}
                onChange={(email) => setEmp({ email })}
              />
              <TextField
                label="Site / Portfólio"
                value={emp.site}
                onChange={(site) => setEmp({ site })}
              />
              <TextField
                label="URL da Logomarca (opcional para PDF A4)"
                value={emp.logo_url}
                onChange={(logo_url) => setEmp({ logo_url })}
                colSpan={2}
                placeholder="https://..."
              />
            </div>
          </SectionCard>

          <SectionCard>
            <FieldGroupLabel label="Endereço & Padrões Fiscais (NF-e / NFS-e)" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <TextField
                label="CEP"
                value={emp.cep}
                onChange={(cep) => setEmp({ cep })}
              />
              <TextField
                label="Logradouro / Sala"
                value={emp.logradouro}
                onChange={(logradouro) => setEmp({ logradouro })}
                colSpan={2}
              />
              <TextField
                label="Bairro"
                value={emp.bairro}
                onChange={(bairro) => setEmp({ bairro })}
              />
              <TextField
                label="Cidade"
                value={emp.cidade}
                onChange={(cidade) => setEmp({ cidade })}
                colSpan={2}
              />
              <TextField
                label="UF"
                value={emp.uf}
                onChange={(uf) => setEmp({ uf: uf.toUpperCase().slice(0, 2) })}
              />
              <TextField
                label="Link de Localização (Google Maps)"
                value={emp.localizacao_url ?? ""}
                onChange={(localizacao_url) => setEmp({ localizacao_url })}
                colSpan={2}
                placeholder="https://maps.google.com/..."
              />
              <TextField
                label="Horário de Retirada / Atendimento"
                value={emp.horario_funcionamento ?? ""}
                onChange={(horario_funcionamento) => setEmp({ horario_funcionamento })}
                colSpan={2}
                placeholder="Ex.: Seg a Sex 08h às 18h"
              />
              <TextField
                label="CNAE Principal"
                value={emp.cnae}
                onChange={(cnae) => setEmp({ cnae })}
              />
              <TextField
                label="Código Serviço NFS-e (LC 116)"
                value={emp.codigo_servico_nfse}
                onChange={(codigo_servico_nfse) => setEmp({ codigo_servico_nfse })}
                placeholder="13.05"
              />
              <TextField
                label="CFOP Padrão (Venda)"
                value={emp.cfop_padrao}
                onChange={(cfop_padrao) => setEmp({ cfop_padrao })}
                placeholder="5101"
              />
              <TextField
                label="Série NF-e Padrão"
                value={emp.serie_nfe}
                onChange={(serie_nfe) => setEmp({ serie_nfe })}
                placeholder="1"
              />
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-ABA 2: ORÇAMENTO & PROPOSTAS 1/2/3 */}
      {subTab === "orcamento" && (
        <div className="space-y-4">
          <SectionCard>
            <FieldGroupLabel label="Padrões Globais para Novos Orçamentos" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <NumericField
                label="Validade Padrão (dias)"
                value={orc.validade_padrao_dias}
                min={1}
                max={365}
                onValueChange={(v) => setOrc({ validade_padrao_dias: Math.max(1, Math.round(v)) })}
              />
              <NumericField
                label="Sangria Padrão (mm)"
                value={orc.sangria_padrao_mm}
                min={0}
                max={50}
                step={0.5}
                onValueChange={(v) => setOrc({ sangria_padrao_mm: Math.max(0, v) })}
              />
              <PercentField
                label="Quebra Padrão (%)"
                value={orc.quebra_padrao_pct}
                min={0}
                max={50}
                onValueChange={(v) => setOrc({ quebra_padrao_pct: Math.max(0, v) })}
              />
              <CurrencyField
                label="Valor Mínimo Orçamento (R$)"
                value={orc.valor_minimo_orcamento}
                onValueChange={(v) => setOrc({ valor_minimo_orcamento: Math.max(0, v) })}
              />
              <TextField
                label="Texto Padrão de Prazo (use #dias)"
                value={orc.prazo_padrao_texto}
                onChange={(prazo_padrao_texto) => setOrc({ prazo_padrao_texto })}
                colSpan={2}
              />
              <SelectField
                label="Modelo de Proposta Padrão (PDF)"
                value={orc.modelo_proposta_padrao_id}
                onChange={(modelo_proposta_padrao_id) => setOrc({ modelo_proposta_padrao_id })}
                options={orc.modelos_proposta.map((m) => ({ value: m.id, label: m.nome }))}
                colSpan={2}
              />
            </div>
          </SectionCard>

          <SectionCard>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldGroupLabel
                label="Modelos de Proposta Comercial (Variáveis: @VP = validade, @Cont = contato, #dias = prazo)"
              />
              <button
                type="button"
                onClick={handleAddModeloProposta}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Modelo
              </button>
            </div>

            <div className="mt-3 space-y-4">
              {orc.modelos_proposta.map((mod, idx) => (
                <div
                  key={mod.id}
                  className="rounded-xl border p-3.5"
                  style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface-muted)" }}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="flex-1">
                      <TextField
                        label={`Nome do Modelo #${idx + 1}`}
                        value={mod.nome}
                        onChange={(nome) => updateModeloProposta(idx, { nome })}
                      />
                    </div>
                    {orc.modelos_proposta.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveModeloProposta(idx)}
                        className="mt-5 rounded-lg border border-error/35 bg-surface p-2 text-error-fg hover:bg-error-bg"
                        title="Remover modelo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                        Texto de Abertura (Cabeçalho)
                      </label>
                      <textarea
                        rows={3}
                        value={mod.cabecalho}
                        onChange={(e) => updateModeloProposta(idx, { cabecalho: e.target.value })}
                        className="w-full rounded-lg border px-2.5 py-2 text-xs outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                        Condições Comerciais / Rodapé
                      </label>
                      <textarea
                        rows={4}
                        value={mod.rodape}
                        onChange={(e) => updateModeloProposta(idx, { rodape: e.target.value })}
                        className="w-full rounded-lg border px-2.5 py-2 text-xs outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface)",
                          borderColor: "var(--crm-border)",
                          color: "var(--crm-text)",
                        }}
                      />
                    </div>
                  </div>
                  <div
                    className="mt-2 rounded-lg border px-3 py-2 text-[11px]"
                    style={{
                      backgroundColor: "var(--crm-surface)",
                      borderColor: "var(--crm-border)",
                      color: "var(--crm-text-muted)",
                    }}
                  >
                    <strong className="text-[10px] uppercase tracking-wider">Prévia renderizada:</strong>
                    <div className="mt-1 whitespace-pre-line">
                      {renderPropostaTemplate(mod.rodape, {
                        validadeDias: orc.validade_padrao_dias,
                        contatoNome: "Maria",
                        prazoDiasUteis: 3,
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                Texto Padrão de E-mail / WhatsApp ao Enviar Orçamento
              </label>
              <textarea
                rows={4}
                value={orc.texto_email_padrao}
                onChange={(e) => setOrc({ texto_email_padrao: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              />
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-ABA 3: FERIADOS & PRAZOS */}
      {subTab === "feriados" && (
        <div className="space-y-4">
          <SectionCard>
            <FieldGroupLabel label="Simulador Rápido de Prazo em Dias Úteis (Pula Sábados, Domingos e Feriados)" />
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-40">
                <NumericField
                  label="Dias Úteis"
                  value={simDiasUteis}
                  min={1}
                  max={120}
                  onValueChange={(v) => setSimDiasUteis(Math.max(1, Math.round(v)))}
                />
              </div>
              <div
                className="rounded-lg border px-4 py-2 text-xs"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              >
                Saindo hoje + <strong>{simDiasUteis} dias úteis</strong> → Entrega prevista em{" "}
                <strong className="font-mono text-info-fg">
                  {simulacaoEntregaIso.split("-").reverse().join("/")}
                </strong>
              </div>
            </div>
          </SectionCard>

          <SectionCard>
            <FieldGroupLabel label="Calendário de Feriados Cadastrados" />
            <div className="mb-3 flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                  Data
                </label>
                <input
                  type="date"
                  value={novoFeriadoData}
                  onChange={(e) => setNovoFeriadoData(e.target.value)}
                  className="h-9 rounded-lg border px-2.5 text-xs outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface)",
                    borderColor: "var(--crm-border)",
                    color: "var(--crm-text)",
                  }}
                />
              </div>
              <div className="min-w-[220px] flex-1">
                <TextField
                  label="Descrição do Feriado"
                  value={novoFeriadoNome}
                  onChange={setNovoFeriadoNome}
                  placeholder="Ex.: Aniversário de Brasília"
                />
              </div>
              <button
                type="button"
                onClick={handleAddFeriado}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-3.5 text-xs font-bold"
                style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Incluir Feriado
              </button>
            </div>

            <div className="overflow-hidden rounded-lg border" style={{ borderColor: "var(--crm-border)" }}>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    <th className="w-36 border-b px-3 py-2 text-left font-bold" style={{ borderColor: "var(--crm-border)" }}>
                      Data
                    </th>
                    <th className="border-b px-3 py-2 text-left font-bold" style={{ borderColor: "var(--crm-border)" }}>
                      Feriado
                    </th>
                    <th className="w-16 border-b px-2 py-2 text-center font-bold" style={{ borderColor: "var(--crm-border)" }}>
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cfg.feriados_json.map((fer) => (
                    <tr key={fer.data} className="border-b last:border-b-0" style={{ borderColor: "var(--crm-border)" }}>
                      <td className="px-3 py-1.5 font-mono font-semibold">
                        {fer.data.split("-").reverse().join("/")}
                      </td>
                      <td className="px-3 py-1.5">{fer.nome}</td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveFeriado(fer.data)}
                          className="rounded-md p-1 text-text-subtle hover:text-error-fg"
                          title="Remover feriado"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {/* SUB-ABA 4: O.S., ESTOQUE & FINANCEIRO PADRÃO */}
      {subTab === "os_est_fin" && (
        <div className="space-y-4">
          <SectionCard>
            <FieldGroupLabel label="Regras de Ordem de Serviço (O.S.) e Produção" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <CheckboxField
                label="Gerar etapas automaticamente na O.S."
                sublabel="Cria as etapas de impressão e acabamentos ao converter o orçamento."
                checked={osf.gerar_etapas_auto_os}
                onChange={(gerar_etapas_auto_os) => setOsf({ gerar_etapas_auto_os })}
              />
              <CheckboxField
                label="Empenhar / baixar estoque na O.S."
                sublabel="Registra automaticamente os materiais previstos do orçamento na O.S."
                checked={osf.baixar_estoque_auto_os}
                onChange={(baixar_estoque_auto_os) => setOsf({ baixar_estoque_auto_os })}
              />
              <CheckboxField
                label="Exigir aprovação de arte antes da produção"
                sublabel="Mantém a O.S. em conferência até aprovação formal do cliente."
                checked={osf.exigir_aprovacao_arte_os}
                onChange={(exigir_aprovacao_arte_os) => setOsf({ exigir_aprovacao_arte_os })}
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Pasta Padrão de Produção / Arquivos"
                value={osf.pasta_producao}
                onChange={(pasta_producao) => setOsf({ pasta_producao })}
              />
              <TextField
                label="Horário Padrão de Recebimento (Compras)"
                value={osf.horario_entrega_compras}
                onChange={(horario_entrega_compras) => setOsf({ horario_entrega_compras })}
              />
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                Instruções Padrão no Pedido de Compra (XML / PDF / Recebimento)
              </label>
              <textarea
                rows={3}
                value={osf.instrucoes_compra_xml}
                onChange={(e) => setOsf({ instrucoes_compra_xml: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface)",
                  borderColor: "var(--crm-border)",
                  color: "var(--crm-text)",
                }}
              />
            </div>
          </SectionCard>

          <SectionCard>
            <FieldGroupLabel label="Padrões Financeiros (Contas, Plano de Contas, Juros e Multa)" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TextField
                label="Código da Conta / Caixa Padrão"
                value={osf.conta_padrao_codigo}
                onChange={(conta_padrao_codigo) => setOsf({ conta_padrao_codigo })}
                placeholder="Ex.: 01 ou 02 (BRB)"
              />
              <TextField
                label="Plano de Contas Padrão (Receitas)"
                value={osf.plano_contas_receita_padrao}
                onChange={(plano_contas_receita_padrao) => setOsf({ plano_contas_receita_padrao })}
              />
              <TextField
                label="Plano de Contas Padrão (Despesas / Compras)"
                value={osf.plano_contas_despesa_padrao}
                onChange={(plano_contas_despesa_padrao) => setOsf({ plano_contas_despesa_padrao })}
              />
              <PercentField
                label="Juros por Atraso (% ao mês)"
                value={osf.juros_atraso_mes_pct}
                min={0}
                max={30}
                onValueChange={(juros_atraso_mes_pct) => setOsf({ juros_atraso_mes_pct })}
              />
              <PercentField
                label="Multa por Atraso (%)"
                value={osf.multa_atraso_pct}
                min={0}
                max={30}
                onValueChange={(multa_atraso_pct) => setOsf({ multa_atraso_pct })}
              />
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
