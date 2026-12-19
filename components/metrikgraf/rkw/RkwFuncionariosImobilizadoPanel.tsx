"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { formatBRL } from "@/lib/metrikgraf/format";
import type { RkwCentroRecord } from "@/lib/metrikgraf/rkw/defaults";

export interface RkwFuncionarioRecord {
  id: string;
  codigo: string;
  nome: string;
  cargo: string;
  salario_bruto: number;
  encargos_clt_pct: number;
  vt_dia: number;
  vr_dia: number;
  dias_uteis_mes: number;
  beneficios_extras_mensal: number;
  cc1_id: string | null;
  cc1_pct: number;
  cc2_id: string | null;
  cc2_pct: number;
  cc3_id: string | null;
  cc3_pct: number;
  observacoes: string;
}

export interface RkwImobilizadoRecord {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  centro_custo_id: string | null;
  valor_reposicao: number;
  vida_util_meses: number;
  valor_residual: number;
  depreciacao_mensal: number;
  observacoes: string;
}

function calcularCustoFuncionario(f: RkwFuncionarioRecord) {
  const sal = Number(f.salario_bruto) || 0;
  const enc = sal * ((Number(f.encargos_clt_pct) || 0) / 100);
  const dias = Number(f.dias_uteis_mes) || 22;
  const vt = (Number(f.vt_dia) || 0) * dias;
  const vr = (Number(f.vr_dia) || 0) * dias;
  const ext = Number(f.beneficios_extras_mensal) || 0;
  return { sal, enc, vt, vr, ext, total: sal + enc + vt + vr + ext };
}

export function RkwFuncionariosImobilizadoPanel({ centros }: { centros: RkwCentroRecord[] }) {
  const [subTab, setSubTab] = useState<"funcionarios" | "imobilizado">("funcionarios");
  const [funcionarios, setFuncionarios] = useState<RkwFuncionarioRecord[]>([]);
  const [bens, setBens] = useState<RkwImobilizadoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Novo funcionário inline
  const [novoFunc, setNovoFunc] = useState({
    nome: "",
    cargo: "",
    salario_bruto: 2200,
    encargos_clt_pct: 32.2,
    vt_dia: 11,
    vr_dia: 26,
    dias_uteis_mes: 22,
    cc1_id: "",
    cc1_pct: 100,
  });

  // Novo imobilizado inline
  const [novoBem, setNovoBem] = useState({
    nome: "",
    categoria: "equipamento",
    centro_custo_id: "",
    valor_reposicao: 10000,
    vida_util_meses: 60,
  });

  const ccName = useCallback(
    (id: string | null) => {
      if (!id) return "—";
      const found = centros.find((c) => c.id === id);
      return found ? `${found.codigo} ${found.nome}` : "—";
    },
    [centros]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [fRes, iRes] = await Promise.all([
        apiClient.get<{ data: { funcionarios: RkwFuncionarioRecord[] } }>("/api/v1/mg/rkw/funcionarios"),
        apiClient.get<{ data: { bens: RkwImobilizadoRecord[] } }>("/api/v1/mg/rkw/imobilizado"),
      ]);
      setFuncionarios(fRes.data?.funcionarios ?? []);
      setBens(iRes.data?.bens ?? []);
    } catch {
      // silencioso se tabela ainda não existir no ambiente de teste
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddFunc = async () => {
    if (!novoFunc.nome.trim()) {
      toast.error("Informe o nome do funcionário.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/funcionarios", {
        action: "save",
        payload: {
          ...novoFunc,
          cc1_id: novoFunc.cc1_id || null,
        },
      });
      toast.success("Funcionário cadastrado no RKW!");
      setNovoFunc((prev) => ({ ...prev, nome: "", cargo: "" }));
      await loadAll();
    } catch {
      toast.error("Não foi possível salvar o funcionário.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFunc = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/funcionarios", { action: "delete", id });
      toast.success("Funcionário removido.");
      await loadAll();
    } catch {
      toast.error("Erro ao remover funcionário.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddBem = async () => {
    if (!novoBem.nome.trim()) {
      toast.error("Informe o nome do bem/equipamento.");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/imobilizado", {
        action: "save",
        payload: {
          ...novoBem,
          centro_custo_id: novoBem.centro_custo_id || null,
        },
      });
      toast.success("Bem cadastrado no Imobilizado!");
      setNovoBem((prev) => ({ ...prev, nome: "" }));
      await loadAll();
    } catch {
      toast.error("Não foi possível salvar o bem.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBem = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.post("/api/v1/mg/rkw/imobilizado", { action: "delete", id });
      toast.success("Bem removido do Imobilizado.");
      await loadAll();
    } catch {
      toast.error("Erro ao remover bem.");
    } finally {
      setSaving(false);
    }
  };

  const totalFolhaComBeneficios = funcionarios.reduce(
    (acc, f) => acc + calcularCustoFuncionario(f).total,
    0
  );
  const totalImobValor = bens.reduce((acc, b) => acc + (Number(b.valor_reposicao) || 0), 0);
  const totalDepMensal = bens.reduce((acc, b) => acc + (Number(b.depreciacao_mensal) || 0), 0);

  return (
    <div className="rounded-2xl border border-[var(--crm-border)] bg-[var(--crm-surface)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--crm-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("funcionarios")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              subTab === "funcionarios"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Funcionários & Rateio ({funcionarios.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("imobilizado")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              subTab === "imobilizado"
                ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                : "bg-[var(--crm-surface-muted)] text-[var(--crm-text-muted)]"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Imobilizado & Depreciação ({bens.length})
          </button>
        </div>

        <div className="text-xs font-semibold text-[var(--crm-text-muted)]">
          {subTab === "funcionarios"
            ? `Custo Mensal Total (Salários + CLT + VT/VR): ${formatBRL(totalFolhaComBeneficios)}`
            : `CapEx Total: ${formatBRL(totalImobValor)} • Depreciação: ${formatBRL(totalDepMensal)}/mês`}
        </div>
      </div>

      {loading ? (
        <div className="p-6 text-center text-xs text-[var(--crm-text-muted)]">Carregando estrutura RKW...</div>
      ) : subTab === "funcionarios" ? (
        <div className="p-4 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--crm-border)] text-[10px] uppercase text-[var(--crm-text-muted)]">
                  <th className="py-2 pr-2">Funcionário / Cargo</th>
                  <th className="py-2 px-2 text-right">Salário Bruto</th>
                  <th className="py-2 px-2 text-right">CLT (%)</th>
                  <th className="py-2 px-2 text-right">VT + VR</th>
                  <th className="py-2 px-2 text-right">Custo Total</th>
                  <th className="py-2 px-2">Rateio por Centro de Custo</th>
                  <th className="py-2 pl-2 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--crm-border)]/60">
                {funcionarios.map((f) => {
                  const c = calcularCustoFuncionario(f);
                  const rateios = [
                    f.cc1_id && f.cc1_pct > 0 ? `${ccName(f.cc1_id)} (${f.cc1_pct}%)` : null,
                    f.cc2_id && f.cc2_pct > 0 ? `${ccName(f.cc2_id)} (${f.cc2_pct}%)` : null,
                    f.cc3_id && f.cc3_pct > 0 ? `${ccName(f.cc3_id)} (${f.cc3_pct}%)` : null,
                  ].filter(Boolean);
                  return (
                    <tr key={f.id} className="hover:bg-[var(--crm-surface-muted)]/30">
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-[var(--crm-text)]">{f.nome}</div>
                        <div className="text-[11px] text-[var(--crm-text-muted)]">{f.cargo || "—"}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono">{formatBRL(c.sal)}</td>
                      <td className="py-2 px-2 text-right font-mono">
                        {formatBRL(c.enc)} <span className="text-[10px] text-[var(--crm-text-muted)]">({f.encargos_clt_pct}%)</span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono">{formatBRL(c.vt + c.vr)}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-[var(--crm-text)]">{formatBRL(c.total)}</td>
                      <td className="py-2 px-2 text-[11px] text-[var(--crm-text-muted)]">
                        {rateios.join(" • ") || "Sem rateio"}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDeleteFunc(f.id)}
                          className="rounded-md p-1 text-[var(--crm-text-muted)] hover:text-red-500"
                          title="Remover funcionário"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Formulário rápido para adicionar funcionário */}
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--crm-border)] bg-[var(--crm-surface-muted)]/30 p-3 md:grid-cols-6">
            <input
              type="text"
              placeholder="Nome do funcionário"
              value={novoFunc.nome}
              onChange={(e) => setNovoFunc((p) => ({ ...p, nome: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs md:col-span-2"
            />
            <input
              type="text"
              placeholder="Cargo"
              value={novoFunc.cargo}
              onChange={(e) => setNovoFunc((p) => ({ ...p, cargo: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs"
            />
            <input
              type="number"
              placeholder="Salário Bruto (R$)"
              value={novoFunc.salario_bruto}
              onChange={(e) => setNovoFunc((p) => ({ ...p, salario_bruto: Number(e.target.value) || 0 }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs font-mono"
            />
            <select
              value={novoFunc.cc1_id}
              onChange={(e) => setNovoFunc((p) => ({ ...p, cc1_id: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2 text-xs"
            >
              <option value="">Centro de Custo principal...</option>
              {centros.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo} — {c.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleAddFunc()}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--crm-accent)] px-3 text-xs font-bold text-[var(--crm-accent-fg)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--crm-border)] text-[10px] uppercase text-[var(--crm-text-muted)]">
                  <th className="py-2 pr-2">Bem / Equipamento</th>
                  <th className="py-2 px-2">Centro de Custo</th>
                  <th className="py-2 px-2 text-right">Valor Reposição</th>
                  <th className="py-2 px-2 text-right">Vida Útil</th>
                  <th className="py-2 px-2 text-right">Depreciação / Mês</th>
                  <th className="py-2 pl-2 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--crm-border)]/60">
                {bens.map((b) => (
                  <tr key={b.id} className="hover:bg-[var(--crm-surface-muted)]/30">
                    <td className="py-2 pr-2">
                      <div className="font-semibold text-[var(--crm-text)]">{b.nome}</div>
                      <div className="text-[10px] uppercase text-[var(--crm-text-muted)]">{b.codigo} • {b.categoria}</div>
                    </td>
                    <td className="py-2 px-2 text-[11px] text-[var(--crm-text-muted)]">{ccName(b.centro_custo_id)}</td>
                    <td className="py-2 px-2 text-right font-mono">{formatBRL(b.valor_reposicao)}</td>
                    <td className="py-2 px-2 text-right font-mono">{b.vida_util_meses} meses</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-[var(--crm-text)]">
                      {formatBRL(b.depreciacao_mensal)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDeleteBem(b.id)}
                        className="rounded-md p-1 text-[var(--crm-text-muted)] hover:text-red-500"
                        title="Remover bem"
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
              placeholder="Nome do equipamento / bem"
              value={novoBem.nome}
              onChange={(e) => setNovoBem((p) => ({ ...p, nome: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs md:col-span-2"
            />
            <input
              type="number"
              placeholder="Valor reposição (R$)"
              value={novoBem.valor_reposicao}
              onChange={(e) => setNovoBem((p) => ({ ...p, valor_reposicao: Number(e.target.value) || 0 }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2.5 text-xs font-mono"
            />
            <select
              value={novoBem.centro_custo_id}
              onChange={(e) => setNovoBem((p) => ({ ...p, centro_custo_id: e.target.value }))}
              className="h-9 rounded-lg border border-[var(--crm-border)] bg-[var(--crm-surface)] px-2 text-xs"
            >
              <option value="">Centro de Custo...</option>
              {centros.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo} — {c.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleAddBem()}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--crm-accent)] px-3 text-xs font-bold text-[var(--crm-accent-fg)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar Bem
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
