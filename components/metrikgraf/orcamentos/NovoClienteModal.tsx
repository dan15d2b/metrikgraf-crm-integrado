"use client";

import React, { useState } from "react";
import { Building2, Loader2, Search, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import type { ClienteRecord } from "@/lib/metrikgraf/comercial/defaults";

export interface NovoClienteModalProps {
  open: boolean;
  onClose: () => void;
  initialValues?: {
    nomeRazao?: string;
    nomeFantasia?: string;
    solicitanteNome?: string;
    cpfCnpj?: string;
    inscricaoEstadual?: string;
    telefone?: string;
    email?: string;
  };
  onCreated: (cliente: ClienteRecord, created: boolean) => void;
}

export function NovoClienteModal({
  open,
  onClose,
  initialValues,
  onCreated,
}: NovoClienteModalProps) {
  const rawNomeInit = (initialValues?.nomeRazao ?? "").trim();
  const rawNomeDigitsInit = rawNomeInit.replace(/\D/g, "");
  const isDocInNameInit = rawNomeDigitsInit.length === 14 || rawNomeDigitsInit.length === 11;

  const [cpfCnpj, setCpfCnpj] = useState(
    (initialValues?.cpfCnpj ?? "").trim() || (isDocInNameInit ? rawNomeInit : ""),
  );
  const [nomeRazao, setNomeRazao] = useState(isDocInNameInit ? "" : rawNomeInit);
  const [nomeFantasia, setNomeFantasia] = useState(initialValues?.nomeFantasia ?? "");
  const [solicitanteNome, setSolicitanteNome] = useState(initialValues?.solicitanteNome ?? "");
  const [inscricaoEstadual, setInscricaoEstadual] = useState(initialValues?.inscricaoEstadual ?? "");
  const [telefone, setTelefone] = useState(initialValues?.telefone ?? "");
  const [email, setEmail] = useState(initialValues?.email ?? "");
  const [cep, setCep] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleConsultarCnpj = async () => {
    const digits = cpfCnpj.replace(/\D/g, "");
    if (digits.length !== 14) {
      toast.info("Digite um CNPJ com 14 números para consultar na Receita.");
      return;
    }
    setLookingUp(true);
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
        setCpfCnpj(data.cnpj || digits);
        if (data.razao_social) setNomeRazao(data.razao_social);
        if (data.nome_fantasia) setNomeFantasia(data.nome_fantasia);
        if (data.inscricao_estadual) setInscricaoEstadual(data.inscricao_estadual);
        if (data.telefone && !telefone) setTelefone(data.telefone);
        if (data.email && !email) setEmail(data.email);
        if (data.cep) setCep(data.cep);
        if (data.logradouro) setLogradouro(data.logradouro);
        if (data.numero) setNumero(data.numero);
        if (data.complemento) setComplemento(data.complemento);
        if (data.bairro) setBairro(data.bairro);
        if (data.cidade) setCidade(data.cidade);
        if (data.uf) setUf(data.uf);
        toast.success("Dados do CNPJ preenchidos! Revise e salve o cliente.");
      }
    } catch (err) {
      toast.error(extractMgApiError(err, "Não foi possível consultar este CNPJ agora."));
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nomeRazao.trim().length < 2) {
      toast.error("Informe o nome ou razão social do cliente.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await apiClient.post<{
        data: { cliente: ClienteRecord; created: boolean };
      }>("/api/v1/mg/clientes", {
        nomeRazao: nomeRazao.trim(),
        nomeFantasia: nomeFantasia.trim() || null,
        solicitanteNome: solicitanteNome.trim() || null,
        cpfCnpj: cpfCnpj.trim() || null,
        inscricaoEstadual: inscricaoEstadual.trim() || null,
        telefone: telefone.trim() || null,
        email: email.trim() || null,
        cep: cep.trim() || null,
        logradouro: logradouro.trim() || null,
        numero: numero.trim() || null,
        complemento: complemento.trim() || null,
        bairro: bairro.trim() || null,
        cidade: cidade.trim() || null,
        uf: uf.trim() || null,
      });

      toast.success(
        data.created
          ? "Cliente cadastrado e selecionado no orçamento."
          : "Cliente atualizado no CRM e selecionado no orçamento.",
      );
      onCreated(data.cliente, data.created);
      onClose();
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao salvar cliente."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-3 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-border-strong bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-4 py-2.5 text-foreground">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold">Cadastrar Cliente</h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.3fr_1fr]">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">
                CPF ou CNPJ (digite o CNPJ e clique em Consultar)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={cpfCnpj}
                  onChange={(e) => setCpfCnpj(e.target.value)}
                  placeholder="00.000.000/0001-00"
                  className="h-8 flex-1 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
                />
                <button
                  type="button"
                  disabled={lookingUp}
                  onClick={() => void handleConsultarCnpj()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {lookingUp ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Consultar CNPJ
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">Inscrição Estadual</label>
              <input
                type="text"
                value={inscricaoEstadual}
                onChange={(e) => setInscricaoEstadual(e.target.value)}
                placeholder="ISENTO ou número da IE"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">
                Nome / Razão Social *
              </label>
              <input
                type="text"
                required
                value={nomeRazao}
                onChange={(e) => setNomeRazao(e.target.value)}
                placeholder="Ex.: ContCorte Serviços Gráficos Ltda"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">
                Nome Fantasia / Apelido
              </label>
              <input
                type="text"
                value={nomeFantasia}
                onChange={(e) => setNomeFantasia(e.target.value)}
                placeholder="Como o cliente é conhecido"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">Contato / Solicitante</label>
              <input
                type="text"
                value={solicitanteNome}
                onChange={(e) => setSolicitanteNome(e.target.value)}
                placeholder="Nome de quem compra"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">Telefone / WhatsApp</label>
              <input
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(61) 99999-9999"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-foreground">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@empresa.com.br"
                className="h-8 rounded-md border border-border-strong px-2.5 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface-elevated p-2.5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Endereço (opcional)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-[10.5px] font-medium text-muted-foreground">CEP</label>
                <input
                  type="text"
                  value={cep}
                  onChange={(e) => setCep(e.target.value)}
                  placeholder="70000-000"
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-3">
                <label className="text-[10.5px] font-medium text-muted-foreground">Logradouro</label>
                <input
                  type="text"
                  value={logradouro}
                  onChange={(e) => setLogradouro(e.target.value)}
                  placeholder="Rua, Avenida, Quadra..."
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-1">
                <label className="text-[10.5px] font-medium text-muted-foreground">Nº</label>
                <input
                  type="text"
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-[10.5px] font-medium text-muted-foreground">Complemento</label>
                <input
                  type="text"
                  value={complemento}
                  onChange={(e) => setComplemento(e.target.value)}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-[10.5px] font-medium text-muted-foreground">Bairro</label>
                <input
                  type="text"
                  value={bairro}
                  onChange={(e) => setBairro(e.target.value)}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-1">
                <label className="text-[10.5px] font-medium text-muted-foreground">Cidade</label>
                <input
                  type="text"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs outline-hidden focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-1">
                <label className="text-[10.5px] font-medium text-muted-foreground">UF</label>
                <input
                  type="text"
                  maxLength={2}
                  value={uf}
                  onChange={(e) => setUf(e.target.value.toUpperCase())}
                  placeholder="DF"
                  className="h-7 rounded-md border border-border-strong bg-surface px-2 text-xs uppercase outline-hidden focus:border-primary"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-[11px] text-muted-foreground">
              Salvo em <strong>CRM → Contatos</strong> e disponível imediatamente no orçamento.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="h-8 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                {saving ? "Salvando..." : "Salvar Cliente"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
