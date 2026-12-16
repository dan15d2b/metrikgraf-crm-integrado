"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Check, Lock, Plus, RefreshCw, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import type { SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { formatBRL } from "@/lib/metrikgraf/format";
import type {
  CompraItemRecord,
  CompraPedidoRecord,
  FornecedorRecord,
  InsumoEstoqueRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

interface ComprasApiPayload {
  fornecedores: FornecedorRecord[];
  compras: CompraPedidoRecord[];
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  podeVerCustos: boolean;
}

export function ComprasWorkspaceView() {
  const t = useT();
  const locale = useTagDeIdioma();
  const [tab, setTab] = useState<"compras" | "fornecedores">("compras");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [podeVerCustos, setPodeVerCustos] = useState(false);

  const [fornecedores, setFornecedores] = useState<FornecedorRecord[]>([]);
  const [compras, setCompras] = useState<CompraPedidoRecord[]>([]);
  const [substrates, setSubstrates] = useState<SubstrateRecord[]>([]);
  const [insumos, setInsumos] = useState<InsumoEstoqueRecord[]>([]);

  const [fornecedorId, setFornecedorId] = useState("");
  const [numeroNf, setNumeroNf] = useState("");
  const [dataVencimento, setDataVencimento] = useState(
    () => new Date(Date.now() + 28 * 86_400_000).toISOString().slice(0, 10),
  );
  const [atualizarCusto, setAtualizarCusto] = useState(true);
  const [gerarContaPagar, setGerarContaPagar] = useState(true);
  const [itens, setItens] = useState<CompraItemRecord[]>([
    {
      id: "ci-1",
      entidade_tipo: "substrato",
      entidade_id: null,
      descricao: "",
      unidade: "folha",
      quantidade: 100,
      custo_unitario: 0,
      subtotal: 0,
    },
  ]);

  const [novoFornec, setNovoFornec] = useState({
    nome_razao: "",
    cpf_cnpj: "",
    categoria_principal: "papel",
    telefone_whatsapp: "",
    prazo_pagamento_padrao: "28 dias",
  });

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: ComprasApiPayload }>(
        "/api/v1/mg/compras",
      );
      const forns = Array.isArray(data.fornecedores) ? data.fornecedores : [];
      setFornecedores(forns);
      setCompras(Array.isArray(data.compras) ? data.compras : []);
      setSubstrates(Array.isArray(data.substrates) ? data.substrates : []);
      setInsumos(Array.isArray(data.insumos) ? data.insumos : []);
      setPodeVerCustos(Boolean(data.podeVerCustos));
      setFornecedorId((cur) => cur || forns[0]?.id || "");
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar compras e fornecedores.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => void hydrate(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrate]);

  const handleSaveFornecedor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoFornec.nome_razao.trim()) return;
    setSaving(true);
    try {
      const { data: created } = await apiClient.post<{ data: FornecedorRecord }>(
        "/api/v1/mg/compras",
        {
          action: "create_fornecedor",
          data: {
            tipo_pessoa: "PJ",
            nome_razao: novoFornec.nome_razao.trim(),
            cpf_cnpj: novoFornec.cpf_cnpj.trim() || null,
            categoria_principal: novoFornec.categoria_principal,
            telefone_whatsapp: novoFornec.telefone_whatsapp.trim(),
            prazo_pagamento_padrao: novoFornec.prazo_pagamento_padrao.trim() || "28 dias",
          },
        },
      );
      setFornecedores((prev) => [created, ...prev]);
      setFornecedorId(created.id);
      setNovoFornec({
        nome_razao: "",
        cpf_cnpj: "",
        categoria_principal: "papel",
        telefone_whatsapp: "",
        prazo_pagamento_padrao: "28 dias",
      });
      toast.success(t("Fornecedor cadastrado."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao cadastrar fornecedor.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFornecedor = async (f: FornecedorRecord) => {
    setSaving(true);
    try {
      await apiClient.post<{ data: { id: string; ativo: false } }>(
        "/api/v1/mg/compras",
        {
          action: "delete_fornecedor",
          data: { id: f.id },
        },
      );
      setFornecedores((prev) => prev.filter((x) => x.id !== f.id));
      if (fornecedorId === f.id) setFornecedorId("");
      toast.success(`${f.nome_razao}: ${t("fornecedor arquivado.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao inativar fornecedor.")));
    } finally {
      setSaving(false);
    }
  };

  const handleRegistrarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItens = itens.filter((it) => it.descricao.trim() && it.quantidade > 0);
    if (validItens.length === 0) {
      toast.error(t("Adicione ao menos 1 item válido na nota de compra."));
      return;
    }

    const forn = fornecedores.find((f) => f.id === fornecedorId);
    setSaving(true);
    try {
      const { data: created } = await apiClient.post<{ data: CompraPedidoRecord }>(
        "/api/v1/mg/compras",
        {
          action: "registrar_compra",
          data: {
            fornecedor_id: forn?.id ?? null,
            fornecedor_nome: forn?.nome_razao ?? t("Fornecedor Avulso"),
            numero_nf: numeroNf.trim() || null,
            atualizar_custo: atualizarCusto,
            gerar_conta_pagar: gerarContaPagar,
            data_vencimento: dataVencimento,
            itens: validItens.map((it) => ({
              entidade_tipo: it.entidade_tipo,
              entidade_id: it.entidade_id,
              variation_id: it.variation_id ?? null,
              descricao: it.descricao.trim(),
              unidade: it.unidade || "un",
              quantidade: it.quantidade,
              custo_unitario: it.custo_unitario,
            })),
          },
        },
      );

      setCompras((prev) => [created, ...prev]);
      setNumeroNf("");
      setItens([
        {
          id: `ci-${Date.now()}`,
          entidade_tipo: "substrato",
          entidade_id: null,
          descricao: "",
          unidade: "folha",
          quantidade: 100,
          custo_unitario: 0,
          subtotal: 0,
        },
      ]);
      toast.success(`${created.numero_pedido}: ${t("entrada de compra e estoque gravada!")}`);
      void hydrate();
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao registrar entrada de compra.")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5">
      {/* Cabeçalho da Página */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-xs sm:p-5"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: "var(--crm-text)" }}>
            {t("Compras & Fornecedores")}
          </h1>
          <p className="text-sm text-[var(--crm-text-muted)]">
            {t("Entrada de notas fiscais, reposição de estoque, atualização de custos e gestão de fornecedores")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void hydrate()}
            aria-label={t("Atualizar compras")}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] sm:text-sm"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Atualizar")}
          </button>
        </div>
      </div>

      {/* Navegação por Abas */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <PillNav
          ariaLabel={t("Abas de compras e fornecedores")}
          value={tab}
          onChange={(v) => setTab(v as "compras" | "fornecedores")}
          items={[
            { id: "compras", label: `${t("Entradas & Compras")} (${compras.length})` },
            { id: "fornecedores", label: `${t("Fornecedores")} (${fornecedores.length})` },
          ]}
        />
      </div>

      {tab === "compras" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {podeVerCustos ? (
            <form
              onSubmit={(e) => void handleRegistrarCompra(e)}
              className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5 lg:col-span-6"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border)",
              }}
            >
              <div className="flex items-center gap-2 text-base font-bold tracking-tight">
                <ShoppingBag className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
                {t("Lançar Entrada de Compra / NF")}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <label className="text-xs font-semibold sm:col-span-2">
                  {t("Fornecedor")}
                  <select
                    value={fornecedorId}
                    onChange={(e) => setFornecedorId(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  >
                    <option value="">{t("Selecionar fornecedor...")}</option>
                    {fornecedores.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome_razao}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  {t("Nº Nota Fiscal")}
                  <input
                    value={numeroNf}
                    onChange={(e) => setNumeroNf(e.target.value)}
                    placeholder={t("Ex.: 4821")}
                    className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>{t("Itens Comprados")}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setItens((prev) => [
                        ...prev,
                        {
                          id: `ci-${Date.now()}`,
                          entidade_tipo: "substrato",
                          entidade_id: null,
                          descricao: "",
                          unidade: "folha",
                          quantidade: 50,
                          custo_unitario: 0,
                          subtotal: 0,
                        },
                      ])
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <Plus className="h-3.5 w-3.5" /> {t("Item")}
                  </button>
                </div>

                {itens.map((it, idx) => (
                  <div
                    key={it.id}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border p-3 sm:grid-cols-12"
                    style={{
                      borderColor: "var(--crm-border)",
                      backgroundColor: "var(--crm-surface-muted)",
                    }}
                  >
                    <select
                      aria-label={t("Tipo de item comprado")}
                      value={it.entidade_tipo}
                      onChange={(e) =>
                        setItens((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  entidade_tipo: e.target.value as "substrato" | "insumo",
                                  entidade_id: null,
                                }
                              : row,
                          ),
                        )
                      }
                      className="h-9 rounded-lg border px-2 text-xs sm:col-span-3"
                      style={{
                        backgroundColor: "var(--crm-surface)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    >
                      <option value="substrato">{t("Substrato")}</option>
                      <option value="insumo">{t("Insumo / F8")}</option>
                    </select>

                    <select
                      aria-label={t("Material cadastrado")}
                      value={it.entidade_id ?? ""}
                      onChange={(e) => {
                        const id = e.target.value;
                        if (it.entidade_tipo === "substrato") {
                          const found = substrates.find((s) => s.id === id);
                          setItens((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    entidade_id: id || null,
                                    descricao: found?.nome ?? row.descricao,
                                    unidade: found?.unidade_consumo ?? "folha",
                                    custo_unitario:
                                      podeVerCustos && found && found.custo_unitario > 0
                                        ? found.custo_unitario
                                        : row.custo_unitario,
                                    subtotal:
                                      row.quantidade *
                                      (podeVerCustos && found && found.custo_unitario > 0
                                        ? found.custo_unitario
                                        : row.custo_unitario),
                                  }
                                : row,
                            ),
                          );
                        } else {
                          const found = insumos.find((ins) => ins.id === id);
                          setItens((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    entidade_id: id || null,
                                    descricao: found?.nome ?? row.descricao,
                                    unidade: found?.unidade ?? "un",
                                    custo_unitario:
                                      podeVerCustos && found && found.custo_unitario > 0
                                        ? found.custo_unitario
                                        : row.custo_unitario,
                                    subtotal:
                                      row.quantidade *
                                      (podeVerCustos && found && found.custo_unitario > 0
                                        ? found.custo_unitario
                                        : row.custo_unitario),
                                  }
                                : row,
                            ),
                          );
                        }
                      }}
                      className="h-9 rounded-lg border px-2 text-xs sm:col-span-5"
                      style={{
                        backgroundColor: "var(--crm-surface)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    >
                      <option value="">{t("Selecionar material...")}</option>
                      {(it.entidade_tipo === "substrato" ? substrates : insumos).map(
                        (opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.nome}
                          </option>
                        ),
                      )}
                    </select>

                    <NumericInput
                      aria-label={t("Quantidade comprada")}
                      value={it.quantidade}
                      min={0.1}
                      onValueChange={(qtd) =>
                        setItens((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  quantidade: qtd,
                                  subtotal: qtd * row.custo_unitario,
                                }
                              : row,
                          ),
                        )
                      }
                      className="h-9 rounded-lg border px-2.5 text-right font-mono text-xs sm:col-span-2"
                      style={{
                        backgroundColor: "var(--crm-surface)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    />

                    <NumericInput
                      aria-label={t("Custo unitário")}
                      value={it.custo_unitario}
                      min={0}
                      decimals={2}
                      step={0.05}
                      onValueChange={(custo) =>
                        setItens((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  custo_unitario: custo,
                                  subtotal: row.quantidade * custo,
                                }
                              : row,
                          ),
                        )
                      }
                      className="h-9 rounded-lg border px-2.5 text-right font-mono text-xs sm:col-span-2"
                      style={{
                        backgroundColor: "var(--crm-surface)",
                        borderColor: "var(--crm-border-strong)",
                      }}
                    />
                  </div>
                ))}
              </div>

              <div
                className="space-y-2.5 rounded-xl border p-3.5 text-[13px]"
                style={{ borderColor: "var(--crm-border)" }}
              >
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={atualizarCusto}
                    onChange={(e) => setAtualizarCusto(e.target.checked)}
                    className="accent-[var(--crm-accent)]"
                  />
                  {t("Atualizar custo unitário do substrato/insumo no Motor de Orçamentos")}
                </label>
                <label className="flex cursor-pointer flex-wrap items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={gerarContaPagar}
                    onChange={(e) => setGerarContaPagar(e.target.checked)}
                    className="accent-[var(--crm-accent)]"
                  />
                  <span>{t("Gerar título automático no Contas a Pagar (Venc.:")}</span>
                  <input
                    type="date"
                    value={dataVencimento}
                    onChange={(e) => setDataVencimento(e.target.value)}
                    className="h-8 rounded-lg border px-2 font-mono text-xs"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  />
                  <span>)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold shadow-xs transition hover:brightness-95 disabled:opacity-60"
                style={{
                  backgroundColor: "var(--crm-accent)",
                  color: "var(--crm-accent-fg)",
                }}
              >
                <Check className="h-4 w-4" />
                {t("Confirmar Entrada no Estoque")} (
                {formatBRL(
                  itens.reduce((s, it) => s + it.quantidade * it.custo_unitario, 0),
                )}
                )
              </button>
            </form>
          ) : (
            <div
              className="flex flex-col items-center justify-center gap-2.5 rounded-xl border p-6 text-center text-[13px] shadow-xs lg:col-span-6"
              style={{
                backgroundColor: "var(--crm-surface)",
                borderColor: "var(--crm-border)",
                color: "var(--crm-text-muted)",
              }}
            >
              <Lock className="h-6 w-6" style={{ color: "var(--crm-text-subtle)" }} />
              <div className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
                {t("Entrada de Nota Fiscal & Custos Restrita")}
              </div>
              <p className="max-w-sm leading-relaxed">
                {t(
                  "Lançamento de notas fiscais de compra, alteração de custos unitários e valores financeiros disponível apenas para Gerentes e Administradores.",
                )}
              </p>
            </div>
          )}

          <div
            className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5 lg:col-span-6"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <h3 className="text-base font-bold tracking-tight">{t("Histórico de Notas de Compra")}</h3>
            {compras.length === 0 ? (
              <div className="py-12 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
                {loading
                  ? t("Carregando histórico de compras...")
                  : t("Nenhuma entrada de compra lançada ainda.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {compras.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border p-3.5 text-[13px]"
                    style={{
                      borderColor: "var(--crm-border)",
                      backgroundColor: "var(--crm-surface-muted)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span>
                        {c.numero_pedido} {c.numero_nf ? `• NF ${c.numero_nf}` : ""} —{" "}
                        {c.fornecedor_nome}
                      </span>
                      {podeVerCustos && (
                        <span className="font-mono text-sm">{formatBRL(c.valor_total)}</span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                      {c.itens.length} {t("item(ns)")}
                      {podeVerCustos
                        ? ` • ${
                            c.atualizou_custo_substrato
                              ? t("Custo atualizado no motor")
                              : t("Só saldo")
                          }`
                        : ""}{" "}
                      •{" "}
                      {new Date(`${c.data_emissao.slice(0, 10)}T12:00:00`).toLocaleDateString(
                        locale,
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "fornecedores" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSaveFornecedor(e)}
            className="space-y-4 rounded-xl border p-4 shadow-xs sm:p-5 lg:col-span-5"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <div className="flex items-center gap-2 text-base font-bold tracking-tight">
              <Building2 className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              {t("Novo Fornecedor")}
            </div>
            <label className="block text-xs font-semibold">
              {t("Razão Social / Nome")}
              <input
                required
                value={novoFornec.nome_razao}
                onChange={(e) =>
                  setNovoFornec({ ...novoFornec, nome_razao: e.target.value })
                }
                className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                CNPJ / CPF
                <input
                  value={novoFornec.cpf_cnpj}
                  onChange={(e) =>
                    setNovoFornec({ ...novoFornec, cpf_cnpj: e.target.value })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 font-mono text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>
              <label className="block text-xs font-semibold">
                {t("WhatsApp / Contato")}
                <input
                  value={novoFornec.telefone_whatsapp}
                  onChange={(e) =>
                    setNovoFornec({
                      ...novoFornec,
                      telefone_whatsapp: e.target.value,
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border px-3 text-[13px]"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-10 w-full rounded-xl text-sm font-semibold shadow-xs transition hover:brightness-95 disabled:opacity-60"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              {t("Cadastrar Fornecedor")}
            </button>
          </form>

          <div
            className="space-y-3 rounded-xl border p-4 shadow-xs sm:p-5 lg:col-span-7"
            style={{
              backgroundColor: "var(--crm-surface)",
              borderColor: "var(--crm-border)",
            }}
          >
            <h3 className="text-base font-bold tracking-tight">
              {t("Fornecedores Cadastrados")} ({fornecedores.length})
            </h3>
            {fornecedores.length === 0 ? (
              <div className="py-12 text-center text-sm" style={{ color: "var(--crm-text-muted)" }}>
                {t("Nenhum fornecedor cadastrado.")}
              </div>
            ) : (
              fornecedores.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-[13px]"
                  style={{
                    borderColor: "var(--crm-border)",
                    backgroundColor: "var(--crm-surface-muted)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold">{f.nome_razao}</div>
                    <div className="mt-0.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                      {f.cpf_cnpj ?? t("Sem CNPJ")} • {f.telefone_whatsapp} •{" "}
                      {f.prazo_pagamento_padrao}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDeleteFornecedor(f)}
                    aria-label={t("Arquivar fornecedor")}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition hover:opacity-80 disabled:opacity-50"
                    style={{ borderColor: "var(--crm-border)", color: "var(--crm-coral-fg)" }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
