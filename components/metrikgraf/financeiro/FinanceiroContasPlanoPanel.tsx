"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Landmark, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { formatBRL } from "@/lib/metrikgraf/format";

interface ContaBancaria {
  id: string;
  codigo: string;
  nome: string;
  tipo: string;
  banco_codigo: string;
  banco_nome: string;
  agencia: string;
  conta_numero: string;
  saldo_inicial: number;
  saldo_atual: number;
  padrao: boolean;
}

interface PlanoConta {
  id: string;
  codigo: string;
  nome: string;
  tipo: string;
  grupo: string;
}

export function FinanceiroContasPlanoPanel() {
  const [subTab, setSubTab] = useState<"contas" | "plano">("contas");
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [planoContas, setPlanoContas] = useState<PlanoConta[]>([]);
  const [saving, setSaving] = useState(false);

  const [novaConta, setNovaConta] = useState({
    codigo: "",
    nome: "",
    tipo: "conta_corrente" as const,
    banco_codigo: "",
    banco_nome: "",
    agencia: "",
    conta_numero: "",
    saldo_inicial: 0,
  });

  const [novoPlano, setNovoPlano] = useState({
    codigo: "",
    nome: "",
    tipo: "despesa_fixa" as const,
    grupo: "Operacional",
  });

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get<{ data: { contas: ContaBancaria[]; planoContas: PlanoConta[] } }>(
        "/api/v1/mg/financeiro/estrutura"
      );
      setContas(res.data?.contas ?? []);
      setPlanoContas(res.data?.planoContas ?? []);
    } catch {
      // silencioso
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addConta = async () => {
    if (!novaConta.nome.trim()) {
      toast.error("Informe o nome da conta ou caixa.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "save_conta",
        ...novaConta,
      });
      toast.success("Conta bancária/caixa cadastrada!");
      setNovaConta({
        codigo: "",
        nome: "",
        tipo: "conta_corrente",
        banco_codigo: "",
        banco_nome: "",
        agencia: "",
        conta_numero: "",
        saldo_inicial: 0,
      });
      await load();
    } catch {
      toast.error("Erro ao salvar conta.");
    } finally {
      setSaving(false);
    }
  };

  const deleteConta = async (id: string) => {
    await apiClient.post("/api/v1/mg/financeiro/estrutura", { action: "delete_conta", id });
    toast.success("Conta inativada.");
    await load();
  };

  const addPlano = async () => {
    if (!novoPlano.codigo.trim() || !novoPlano.nome.trim()) {
      toast.error("Informe código e descrição da conta.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "save_plano_conta",
        ...novoPlano,
      });
      toast.success("Conta adicionada ao Plano de Contas!");
      setNovoPlano({ codigo: "", nome: "", tipo: "despesa_fixa", grupo: "Operacional" });
      await load();
    } catch {
      toast.error("Erro ao salvar no plano de contas.");
    } finally {
      setSaving(false);
    }
  };

  const deletePlano = async (id: string) => {
    await apiClient.post("/api/v1/mg/financeiro/estrutura", { action: "delete_plano_conta", id });
    toast.success("Item removido do Plano de Contas.");
    await load();
  };

  return (
    <div className="rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("contas")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              subTab === "contas"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)]"
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            Contas Bancárias & Caixa ({contas.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("plano")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              subTab === "plano"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Plano de Contas ({planoContas.length})
          </button>
        </div>
        <span className="text-[11px] font-medium text-[var(--crm-text-muted)]">
          Estrutura espelhada do GE4 (Caixa Interno, BRB e Plano de Contas Hierárquico)
        </span>
      </div>

      {subTab === "contas" ? (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {contas.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-[var(--crm-text-muted)]">
                      {c.codigo || "CC"}
                    </span>
                    <span className="text-sm font-bold text-[var(--crm-text)]">{c.nome}</span>
                    {c.padrao && (
                      <span className="rounded bg-[var(--crm-accent)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--crm-accent-fg)]">
                        Padrão
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--crm-text-muted)]">
                    {c.banco_nome || c.tipo}
                    {c.banco_codigo ? ` (${c.banco_codigo})` : ""}
                    {c.agencia ? ` • Ag ${c.agencia}` : ""}
                    {c.conta_numero ? ` • CC ${c.conta_numero}` : ""}
                  </div>
                  <div className="font-mono text-xs font-bold text-[var(--crm-text)]">
                    Saldo: {formatBRL(c.saldo_atual)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteConta(c.id)}
                  className="rounded p-1 text-[var(--crm-text-muted)] hover:text-red-500"
                  title="Remover conta"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3 md:grid-cols-6">
            <input
              type="text"
              placeholder="Nome (ex: Sicredi, Itaú)"
              value={novaConta.nome}
              onChange={(e) => setNovaConta((p) => ({ ...p, nome: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs md:col-span-2"
            />
            <input
              type="text"
              placeholder="Banco (ex: 070 BRB)"
              value={novaConta.banco_nome}
              onChange={(e) => setNovaConta((p) => ({ ...p, banco_nome: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs"
            />
            <input
              type="text"
              placeholder="Agência"
              value={novaConta.agencia}
              onChange={(e) => setNovaConta((p) => ({ ...p, agencia: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs font-mono"
            />
            <input
              type="text"
              placeholder="Conta"
              value={novaConta.conta_numero}
              onChange={(e) => setNovaConta((p) => ({ ...p, conta_numero: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs font-mono"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void addConta()}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--crm-accent)] px-3 text-xs font-bold text-[var(--crm-accent-fg)]"
            >
              <Plus className="h-3.5 w-3.5" /> Nova Conta
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          <div className="max-h-[340px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[var(--crm-surface)]">
                <tr className="border-b border-[var(--crm-border)] text-[10px] uppercase text-[var(--crm-text-muted)]">
                  <th className="py-2 pr-2">Código</th>
                  <th className="py-2 px-2">Conta / Descrição</th>
                  <th className="py-2 px-2">Grupo</th>
                  <th className="py-2 px-2">Natureza</th>
                  <th className="py-2 pl-2 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--crm-border)]/50">
                {planoContas.map((pc) => (
                  <tr key={pc.id} className="hover:bg-[var(--crm-surface-muted)]/30">
                    <td className="py-1.5 pr-2 font-mono font-bold text-[var(--crm-text)]">{pc.codigo}</td>
                    <td className="py-1.5 px-2 font-medium text-[var(--crm-text)]">{pc.nome}</td>
                    <td className="py-1.5 px-2 text-[var(--crm-text-muted)]">{pc.grupo}</td>
                    <td className="py-1.5 px-2">
                      <span className="rounded bg-[var(--crm-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--crm-text-muted)]">
                        {pc.tipo.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => void deletePlano(pc.id)}
                        className="rounded p-1 text-[var(--crm-text-muted)] hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3 md:grid-cols-5">
            <input
              type="text"
              placeholder="Código (ex: 3.16)"
              value={novoPlano.codigo}
              onChange={(e) => setNovoPlano((p) => ({ ...p, codigo: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs font-mono"
            />
            <input
              type="text"
              placeholder="Descrição da conta"
              value={novoPlano.nome}
              onChange={(e) => setNovoPlano((p) => ({ ...p, nome: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs md:col-span-2"
            />
            <input
              type="text"
              placeholder="Grupo"
              value={novoPlano.grupo}
              onChange={(e) => setNovoPlano((p) => ({ ...p, grupo: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void addPlano()}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--crm-accent)] px-3 text-xs font-bold text-[var(--crm-accent-fg)]"
            >
              <Plus className="h-3.5 w-3.5" /> Adicionar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
