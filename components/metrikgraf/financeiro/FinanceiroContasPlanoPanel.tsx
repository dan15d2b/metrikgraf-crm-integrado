"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Landmark, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { formatBRL } from "@/lib/metrikgraf/format";

type TipoContaBancaria = "caixa" | "conta_corrente" | "poupanca" | "carteira_digital";
type TipoPlanoConta =
  | "receita"
  | "despesa_fixa"
  | "despesa_variavel"
  | "custo_direto"
  | "transferencia";

export interface ContaBancaria {
  id: string;
  codigo: string;
  nome: string;
  tipo: TipoContaBancaria | string;
  banco_codigo: string;
  banco_nome: string;
  agencia: string;
  conta_numero: string;
  saldo_inicial: number;
  saldo_atual: number;
  padrao: boolean;
}

export interface PlanoConta {
  id: string;
  codigo: string;
  nome: string;
  tipo: TipoPlanoConta | string;
  grupo: string;
}

const TIPO_CONTA_LABELS: Record<string, string> = {
  caixa: "Caixa Físico",
  conta_corrente: "Conta Corrente",
  poupanca: "Poupança",
  carteira_digital: "Carteira Digital",
};

const TIPO_PLANO_LABELS: Record<string, string> = {
  receita: "Receita",
  custo_direto: "Custo Direto",
  despesa_variavel: "Despesa Variável",
  despesa_fixa: "Despesa Fixa",
  transferencia: "Transferência",
};

const FIELD_STYLE: React.CSSProperties = {
  backgroundColor: "var(--crm-surface)",
  color: "var(--crm-text)",
  borderColor: "var(--crm-border-strong)",
};

export function FinanceiroContasPlanoPanel({
  onChanged,
  refreshKey = 0,
}: {
  onChanged?: () => void;
  refreshKey?: number;
}) {
  const t = useT();
  const [subTab, setSubTab] = useState<"contas" | "plano">("contas");
  const [contas, setContas] = useState<ContaBancaria[]>([]);
  const [planoContas, setPlanoContas] = useState<PlanoConta[]>([]);
  const [saving, setSaving] = useState(false);

  const [editingContaId, setEditingContaId] = useState<string | null>(null);
  const [novaConta, setNovaConta] = useState<{
    codigo: string;
    nome: string;
    tipo: TipoContaBancaria;
    banco_codigo: string;
    banco_nome: string;
    agencia: string;
    conta_numero: string;
    saldo_inicial: number;
    padrao: boolean;
  }>({
    codigo: "",
    nome: "",
    tipo: "conta_corrente",
    banco_codigo: "",
    banco_nome: "",
    agencia: "",
    conta_numero: "",
    saldo_inicial: 0,
    padrao: false,
  });

  const [editingPlanoId, setEditingPlanoId] = useState<string | null>(null);
  const [novoPlano, setNovoPlano] = useState<{
    codigo: string;
    nome: string;
    tipo: TipoPlanoConta;
    grupo: string;
  }>({
    codigo: "",
    nome: "",
    tipo: "despesa_fixa",
    grupo: "Operacional",
  });

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get<{
        data: { contas: ContaBancaria[]; planoContas: PlanoConta[] };
      }>("/api/v1/mg/financeiro/estrutura");
      setContas(res.data?.contas ?? []);
      setPlanoContas(res.data?.planoContas ?? []);
    } catch {
      // silencioso no carregamento inicial
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshKey]);

  const resetContaForm = () => {
    setEditingContaId(null);
    setNovaConta({
      codigo: "",
      nome: "",
      tipo: "conta_corrente",
      banco_codigo: "",
      banco_nome: "",
      agencia: "",
      conta_numero: "",
      saldo_inicial: 0,
      padrao: false,
    });
  };

  const startEditConta = (c: ContaBancaria) => {
    const tipoVal: TipoContaBancaria =
      c.tipo === "caixa" ||
      c.tipo === "conta_corrente" ||
      c.tipo === "poupanca" ||
      c.tipo === "carteira_digital"
        ? c.tipo
        : "conta_corrente";
    setEditingContaId(c.id);
    setNovaConta({
      codigo: c.codigo ?? "",
      nome: c.nome ?? "",
      tipo: tipoVal,
      banco_codigo: c.banco_codigo ?? "",
      banco_nome: c.banco_nome ?? "",
      agencia: c.agencia ?? "",
      conta_numero: c.conta_numero ?? "",
      saldo_inicial: Number(c.saldo_inicial ?? 0),
      padrao: Boolean(c.padrao),
    });
  };

  const saveConta = async () => {
    if (!novaConta.nome.trim()) {
      toast.error(t("Informe o nome da conta ou caixa."));
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "save_conta",
        ...(editingContaId ? { id: editingContaId } : {}),
        ...novaConta,
      });
      toast.success(
        editingContaId
          ? t("Conta bancária/caixa atualizada!")
          : t("Conta bancária/caixa cadastrada!"),
      );
      resetContaForm();
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar conta.")));
    } finally {
      setSaving(false);
    }
  };

  const deleteConta = async (c: ContaBancaria) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Inativar a conta "${c.nome}"? Os lançamentos já vinculados permanecem no histórico.`,
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "delete_conta",
        id: c.id,
      });
      if (editingContaId === c.id) resetContaForm();
      toast.success(t("Conta inativada."));
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao inativar conta.")));
    } finally {
      setSaving(false);
    }
  };

  const resetPlanoForm = () => {
    setEditingPlanoId(null);
    setNovoPlano({ codigo: "", nome: "", tipo: "despesa_fixa", grupo: "Operacional" });
  };

  const startEditPlano = (pc: PlanoConta) => {
    const tipoVal: TipoPlanoConta =
      pc.tipo === "receita" ||
      pc.tipo === "despesa_fixa" ||
      pc.tipo === "despesa_variavel" ||
      pc.tipo === "custo_direto" ||
      pc.tipo === "transferencia"
        ? pc.tipo
        : "despesa_fixa";
    setEditingPlanoId(pc.id);
    setNovoPlano({
      codigo: pc.codigo ?? "",
      nome: pc.nome ?? "",
      tipo: tipoVal,
      grupo: pc.grupo ?? "Operacional",
    });
  };

  const savePlano = async () => {
    if (!novoPlano.codigo.trim() || !novoPlano.nome.trim()) {
      toast.error(t("Informe código e descrição da conta."));
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "save_plano_conta",
        ...(editingPlanoId ? { id: editingPlanoId } : {}),
        ...novoPlano,
      });
      toast.success(
        editingPlanoId
          ? t("Item do Plano de Contas atualizado!")
          : t("Conta adicionada ao Plano de Contas!"),
      );
      resetPlanoForm();
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar no plano de contas.")));
    } finally {
      setSaving(false);
    }
  };

  const deletePlano = async (pc: PlanoConta) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Remover "${pc.codigo} — ${pc.nome}" do Plano de Contas?`)
    ) {
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/financeiro/estrutura", {
        action: "delete_plano_conta",
        id: pc.id,
      });
      if (editingPlanoId === pc.id) resetPlanoForm();
      toast.success(t("Item removido do Plano de Contas."));
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao remover item do Plano de Contas.")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-border)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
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
            {t("Contas Bancárias & Caixa")} ({contas.length})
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
            {t("Plano de Contas")} ({planoContas.length})
          </button>
        </div>
        <span className="text-xs font-medium text-[var(--crm-text-muted)]">
          {t("Saldo calculado em tempo real com base nos títulos liquidados por conta")}
        </span>
      </div>

      {subTab === "contas" ? (
        <div className="space-y-4 p-4">
          {contas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--crm-border)] p-5 text-center text-xs text-[var(--crm-text-muted)]">
              {t("Nenhuma conta bancária ou caixa cadastrada ainda. Adicione a primeira abaixo.")}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {contas.map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-[var(--crm-text-muted)]">
                        {c.codigo || "CC"}
                      </span>
                      <span className="truncate text-sm font-bold text-[var(--crm-text)]">
                        {c.nome}
                      </span>
                      {c.padrao && (
                        <span className="rounded-md bg-[var(--crm-accent)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--crm-accent-fg)]">
                          {t("Padrão")}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--crm-text-muted)]">
                      {TIPO_CONTA_LABELS[c.tipo] ?? c.tipo}
                      {c.banco_nome ? ` • ${c.banco_nome}` : ""}
                      {c.banco_codigo ? ` (${c.banco_codigo})` : ""}
                      {c.agencia ? ` • Ag ${c.agencia}` : ""}
                      {c.conta_numero ? ` • CC ${c.conta_numero}` : ""}
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                      <span
                        className="font-mono text-sm font-extrabold"
                        style={{
                          color:
                            c.saldo_atual >= 0 ? "var(--crm-accent)" : "var(--crm-coral-fg)",
                        }}
                      >
                        {formatBRL(c.saldo_atual)}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--crm-text-subtle)]">
                        ({t("Inicial")}: {formatBRL(c.saldo_inicial)})
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => startEditConta(c)}
                      className="rounded-md p-1.5 text-[var(--crm-text-muted)] transition hover:text-[var(--crm-accent)]"
                      title={t("Editar conta")}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void deleteConta(c)}
                      className="rounded-md p-1.5 text-[var(--crm-text-muted)] transition hover:text-red-500"
                      title={t("Inativar conta")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--crm-text)]">
                {editingContaId ? t("Editar Conta Bancária / Caixa") : t("Adicionar Conta Bancária / Caixa")}
              </span>
              {editingContaId && (
                <button
                  type="button"
                  onClick={resetContaForm}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={FIELD_STYLE}
                >
                  <X className="h-3 w-3" /> {t("Cancelar edição")}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
              <input
                type="text"
                placeholder={t("Nome (ex: Sicredi, Caixa Balcão)")}
                value={novaConta.nome}
                onChange={(e) => setNovaConta((p) => ({ ...p, nome: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 text-xs lg:col-span-2"
                style={FIELD_STYLE}
              />
              <select
                value={novaConta.tipo}
                onChange={(e) =>
                  setNovaConta((p) => ({ ...p, tipo: e.target.value as TipoContaBancaria }))
                }
                className="h-9 rounded-lg border px-2.5 text-xs"
                style={FIELD_STYLE}
              >
                <option value="conta_corrente">{t("Conta Corrente")}</option>
                <option value="caixa">{t("Caixa Físico")}</option>
                <option value="carteira_digital">{t("Carteira Digital")}</option>
                <option value="poupanca">{t("Poupança")}</option>
              </select>
              <input
                type="text"
                placeholder={t("Banco (ex: 748 Sicredi)")}
                value={novaConta.banco_nome}
                onChange={(e) => setNovaConta((p) => ({ ...p, banco_nome: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 text-xs"
                style={FIELD_STYLE}
              />
              <input
                type="text"
                placeholder={t("Agência")}
                value={novaConta.agencia}
                onChange={(e) => setNovaConta((p) => ({ ...p, agencia: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 font-mono text-xs"
                style={FIELD_STYLE}
              />
              <input
                type="text"
                placeholder={t("Número da Conta")}
                value={novaConta.conta_numero}
                onChange={(e) => setNovaConta((p) => ({ ...p, conta_numero: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 font-mono text-xs"
                style={FIELD_STYLE}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--crm-text-muted)]">
                  <span>{t("Saldo Inicial (R$)")}:</span>
                  <NumericInput
                    decimals={2}
                    value={novaConta.saldo_inicial}
                    onValueChange={(v) => setNovaConta((p) => ({ ...p, saldo_inicial: v }))}
                    className="h-9 w-36 rounded-lg border px-2.5 text-right font-mono text-xs font-bold"
                    style={FIELD_STYLE}
                  />
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--crm-text)]">
                  <input
                    type="checkbox"
                    checked={novaConta.padrao}
                    onChange={(e) => setNovaConta((p) => ({ ...p, padrao: e.target.checked }))}
                    className="h-4 w-4 accent-[var(--crm-accent)]"
                  />
                  {t("Definir como conta padrão")}
                </label>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void saveConta()}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--crm-accent)] px-4 text-xs font-bold text-[var(--crm-accent-fg)] transition hover:brightness-95 disabled:opacity-50"
              >
                {editingContaId ? (
                  <>
                    <Save className="h-3.5 w-3.5" /> {t("Salvar Alterações")}
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> {t("Nova Conta")}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 p-4">
          <div className="max-h-[340px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[var(--crm-surface)]">
                <tr className="border-b border-[var(--crm-border)] text-[10px] uppercase text-[var(--crm-text-muted)]">
                  <th className="py-2 pr-2">{t("Código")}</th>
                  <th className="px-2 py-2">{t("Conta / Descrição")}</th>
                  <th className="px-2 py-2">{t("Grupo")}</th>
                  <th className="px-2 py-2">{t("Natureza (DRE)")}</th>
                  <th className="py-2 pl-2 text-right">{t("Ação")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--crm-border)]/50">
                {planoContas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-[var(--crm-text-muted)]">
                      {t("Nenhum item no Plano de Contas ainda.")}
                    </td>
                  </tr>
                ) : (
                  planoContas.map((pc) => (
                    <tr key={pc.id} className="hover:bg-[var(--crm-surface-muted)]/30">
                      <td className="py-1.5 pr-2 font-mono font-bold text-[var(--crm-text)]">
                        {pc.codigo}
                      </td>
                      <td className="px-2 py-1.5 font-medium text-[var(--crm-text)]">{pc.nome}</td>
                      <td className="px-2 py-1.5 text-[var(--crm-text-muted)]">{pc.grupo}</td>
                      <td className="px-2 py-1.5">
                        <span className="rounded-md bg-[var(--crm-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--crm-text-muted)]">
                          {TIPO_PLANO_LABELS[pc.tipo] ?? pc.tipo.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-1.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => startEditPlano(pc)}
                            className="rounded-md p-1 text-[var(--crm-text-muted)] hover:text-[var(--crm-accent)]"
                            title={t("Editar item")}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void deletePlano(pc)}
                            className="rounded-md p-1 text-[var(--crm-text-muted)] hover:text-red-500"
                            title={t("Remover item")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="space-y-2.5 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--crm-text)]">
                {editingPlanoId ? t("Editar Conta do Plano") : t("Adicionar ao Plano de Contas")}
              </span>
              {editingPlanoId && (
                <button
                  type="button"
                  onClick={resetPlanoForm}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={FIELD_STYLE}
                >
                  <X className="h-3 w-3" /> {t("Cancelar edição")}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
              <input
                type="text"
                placeholder={t("Código (ex: 3.16)")}
                value={novoPlano.codigo}
                onChange={(e) => setNovoPlano((p) => ({ ...p, codigo: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 font-mono text-xs"
                style={FIELD_STYLE}
              />
              <input
                type="text"
                placeholder={t("Descrição da conta")}
                value={novoPlano.nome}
                onChange={(e) => setNovoPlano((p) => ({ ...p, nome: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 text-xs lg:col-span-2"
                style={FIELD_STYLE}
              />
              <select
                value={novoPlano.tipo}
                onChange={(e) =>
                  setNovoPlano((p) => ({ ...p, tipo: e.target.value as TipoPlanoConta }))
                }
                className="h-9 rounded-lg border px-2.5 text-xs"
                style={FIELD_STYLE}
              >
                <option value="receita">{t("Receita")}</option>
                <option value="custo_direto">{t("Custo Direto (Matéria-prima / Terceiros)")}</option>
                <option value="despesa_variavel">{t("Despesa Variável (Comissão / Frete / Imposto)")}</option>
                <option value="despesa_fixa">{t("Despesa Fixa (Aluguel / Energia / Folha)")}</option>
                <option value="transferencia">{t("Transferência entre Contas")}</option>
              </select>
              <input
                type="text"
                placeholder={t("Grupo (ex: Operacional)")}
                value={novoPlano.grupo}
                onChange={(e) => setNovoPlano((p) => ({ ...p, grupo: e.target.value }))}
                className="h-9 rounded-lg border px-2.5 text-xs"
                style={FIELD_STYLE}
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePlano()}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--crm-accent)] px-3 text-xs font-bold text-[var(--crm-accent-fg)] transition hover:brightness-95 disabled:opacity-50"
              >
                {editingPlanoId ? (
                  <>
                    <Save className="h-3.5 w-3.5" /> {t("Salvar")}
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> {t("Adicionar")}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
