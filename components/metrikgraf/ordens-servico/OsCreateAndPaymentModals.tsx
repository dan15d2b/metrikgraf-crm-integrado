"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Building2, Calculator, CreditCard, FileSpreadsheet, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { useT } from "@/hooks/i18n/useT";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatBRL } from "@/lib/metrikgraf/format";
import type { CatalogoCalculo } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  addBusinessDaysIso,
  computeOsFinanceiro,
  computeTaxaPagamentoOs,
  computeValorLiquidoPagamento,
  DEFAULT_OS_CHECKLIST,
  FORMAS_PAGAMENTO_OS_OPTIONS,
  formatFormaPagamentoLabel,
  MODALIDADES_ENTREGA_OPTIONS,
  type OrdemServicoRecord,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import type { FormaPagamentoOrcamento } from "@/lib/metrikgraf/validators/orcamentos";
import type {
  OrdemServicoCreatePayload,
  OsPagamentoInput,
} from "@/lib/metrikgraf/validators/ordensServico";

/* ============================================================================
 * 1. MODAL: REGISTRAR PAGAMENTO / BAIXA DE O.S.
 * ========================================================================== */
export function RegistrarPagamentoModal({
  open,
  onClose,
  os,
  configFinanceira,
  saving,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  os: OrdemServicoRecord | null;
  configFinanceira: ConfigFinanceiraCompleta;
  saving?: boolean;
  onSubmit: (payload: OsPagamentoInput) => Promise<boolean | void> | boolean | void;
}) {
  const t = useT();
  const fin = useMemo(() => (os ? computeOsFinanceiro(os) : null), [os]);
  const safeCfg = useMemo(
    () => ({
      ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      ...configFinanceira,
      taxas_credito_parcelas_json: {
        ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxas_credito_parcelas_json,
        ...(configFinanceira?.taxas_credito_parcelas_json ?? {}),
      },
    }),
    [configFinanceira],
  );

  const [forma, setForma] = useState<FormaPagamentoOrcamento>("Pix");
  const [parcelas, setParcelas] = useState(1);
  const [descricao, setDescricao] = useState("Pagamento / Saldo — PIX");
  const [valorBruto, setValorBruto] = useState<number>(0);
  const [taxaRepassada, setTaxaRepassada] = useState(false);
  const [status, setStatus] = useState<"pago" | "pendente">("pago");
  const [dataVencimento, setDataVencimento] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [observacao, setObservacao] = useState("");

  useEffect(() => {
    if (!open || !os || !fin) return;
    const raf = requestAnimationFrame(() => {
      const nextVal = fin.saldoRestante > 0 ? fin.saldoRestante : os.valorTotal;
      setValorBruto(Math.round(nextVal * 100) / 100);
      const nextForma = os.formaPagamentoPrevista ?? "Pix";
      setForma(nextForma);
      setParcelas(1);
      setTaxaRepassada(false);
      setStatus("pago");
      setDataVencimento(new Date().toISOString().slice(0, 10));
      setObservacao("");
      setDescricao(
        fin.totalPagoBruto <= 0 && os.valorEntradaPrevisto > 0
          ? `Sinal — ${nextForma}`
          : `Saldo Restante — ${nextForma}`,
      );
    });
    return () => cancelAnimationFrame(raf);
  }, [open, os, fin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !os || !fin) return null;

  const taxaPct = computeTaxaPagamentoOs(forma, parcelas, safeCfg);
  const valorLiquido = computeValorLiquidoPagamento(valorBruto, taxaPct, taxaRepassada);

  const handleFormaChange = (nextForma: FormaPagamentoOrcamento) => {
    setForma(nextForma);
    if (nextForma !== "CartaoCredito") setParcelas(1);
    const label = formatFormaPagamentoLabel(nextForma, nextForma === "CartaoCredito" ? parcelas : 1);
    setDescricao(
      fin.totalPagoBruto <= 0 && os.valorEntradaPrevisto > 0
        ? `Sinal — ${label}`
        : `Saldo — ${label}`,
    );
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (valorBruto <= 0) {
      toast.error(t("Informe um valor maior que zero."));
      return;
    }
    const okResult = await onSubmit({
      descricao: descricao.trim() || `Pagamento ${forma}`,
      formaPagamento: forma,
      parcelas: forma === "CartaoCredito" ? parcelas : 1,
      valorBruto,
      taxaPct,
      taxaRepassada,
      status,
      dataVencimento,
      pagoEm: status === "pago" ? new Date().toISOString() : null,
      observacao: observacao.trim() || null,
    });
    if (okResult !== false) {
      onClose();
    }
  };

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={(e) => void handleConfirm(e)}
        className="crm-modal-panel w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <div>
              <h3 className="text-sm font-bold">
                {t("Registrar Pagamento / Baixa")} — {os.codigoExibicao}
              </h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Saldo restante atual:")}{" "}
                <strong className="font-mono">{formatBRL(fin.saldoRestante)}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar lançamento financeiro")}
            className="rounded-lg p-1.5"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs">
          <div>
            <label className="mb-1.5 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Forma de Pagamento")}
            </label>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {FORMAS_PAGAMENTO_OS_OPTIONS.map((f) => {
                const on = forma === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFormaChange(f.id)}
                    className="rounded-lg border px-2 py-2 text-center text-[11px] font-bold"
                    style={{
                      borderColor: on ? "var(--crm-accent)" : "var(--crm-border)",
                      backgroundColor: on ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                      color: on ? "var(--crm-accent)" : "var(--crm-text-muted)",
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`grid gap-3 ${forma === "CartaoCredito" ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"}`}>
            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Valor Bruto (R$)")}
                </label>
                <div className="flex items-center gap-1">
                  {fin.saldoRestante > 0 && (
                    <button
                      type="button"
                      onClick={() => setValorBruto(fin.saldoRestante)}
                      className="rounded-sm px-1.5 py-0.5 text-[9.5px] font-bold"
                      style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                    >
                      {t("Saldo")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setValorBruto(Math.round(os.valorTotal * 50) / 100)}
                    className="rounded-sm px-1.5 py-0.5 text-[9.5px] font-bold"
                    style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                  >
                    50%
                  </button>
                </div>
              </div>
              <NumericInput
                min={0.01}
                step={10}
                decimals={2}
                prefix="R$"
                value={valorBruto}
                onValueChange={setValorBruto}
                className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>

            {forma === "CartaoCredito" && (
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Parcelas (Operadora)")}
                </label>
                <select
                  value={parcelas}
                  onChange={(e) => {
                    const p = Number(e.target.value);
                    setParcelas(p);
                    setDescricao(
                      fin.totalPagoBruto <= 0 && os.valorEntradaPrevisto > 0
                        ? `Sinal — Crédito ${p}×`
                        : `Saldo — Crédito ${p}×`,
                    );
                  }}
                  className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}× ({t("Taxa")}{" "}
                      {(safeCfg.taxas_credito_parcelas_json[n] ?? 0).toFixed(2).replace(".", ",")}
                      %)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Vencimento / Data")}
              </label>
              <input
                type="date"
                value={dataVencimento}
                onChange={(e) => setDataVencimento(e.target.value)}
                className="h-9 w-full rounded-lg border px-2.5 text-xs outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Descrição no Caixa")}
              </label>
              <input
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="h-9 w-full rounded-lg border px-2.5 text-xs outline-hidden"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Situação do Lançamento")}
              </label>
              <PillNav<"pago" | "pendente">
                fullWidth
                size="xs"
                ariaLabel={t("Situação do pagamento")}
                value={status}
                onChange={setStatus}
                items={[
                  { id: "pago", label: t("Já Pago (Baixa)") },
                  { id: "pendente", label: t("Pendente / Futuro") },
                ]}
              />
            </div>
          </div>

          {taxaPct > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
            >
              <label className="flex cursor-pointer items-center gap-2 text-[11px] font-semibold">
                <input
                  type="checkbox"
                  checked={taxaRepassada}
                  onChange={(e) => setTaxaRepassada(e.target.checked)}
                  style={{ accentColor: "var(--crm-accent)" }}
                />
                {t("Repassar taxa")} ({taxaPct.toFixed(2).replace(".", ",")}%) {t("ao cliente")}
              </label>
              <span className="font-mono text-[11px] font-bold" style={{ color: "var(--crm-accent)" }}>
                {t("Líquido Gráfica:")} {formatBRL(valorLiquido)}
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Observação (opcional)")}
            </label>
            <input
              type="text"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder={t("Ex.: Comprovante PIX recebido no caixa...")}
              className="h-9 w-full rounded-lg border px-2.5 text-xs outline-hidden"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border)",
              }}
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-3" style={{ borderColor: "var(--crm-border)" }}>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--crm-border-strong)" }}
            >
              {t("Cancelar")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-4 py-2 text-xs font-bold shadow-xs"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              {saving ? t("Registrando...") : t("Confirmar Lançamento")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 2. MODAL: NOVA O.S. (CONVERTER ORÇAMENTO APROVADO OU MANUAL)
 * ========================================================================== */
export function NovaOsModal({
  open,
  onClose,
  orcamentos,
  clientes,
  saving,
  onCreateOs,
}: {
  open: boolean;
  onClose: () => void;
  orcamentos: OrcamentoRecord[];
  clientes: ClienteRecord[];
  produtos?: ProdutoTemplateRecord[];
  catalog?: CatalogoCalculo;
  configFinanceira?: ConfigFinanceiraCompleta;
  nextSeq?: number;
  saving?: boolean;
  onCreateOs: (
    payload: OrdemServicoCreatePayload,
    sourceOrcamentoId?: string,
    opts?: {
      itemIndex?: number;
      selectedItemIndexes?: number[];
      marcarSinalPago?: boolean;
      modalidadeEntrega?: string;
      valorEntrada?: number;
      enviarWhatsappCliente?: boolean;
    },
  ) => Promise<boolean | void> | boolean | void;
}) {
  const t = useT();
  const [mode, setMode] = useState<"orcamento" | "manual">("orcamento");

  const convertibles = useMemo(
    () =>
      orcamentos
        .filter((o) => o.ativo && o.status !== "recusado")
        .sort((a, b) => {
          const score = (st: OrcamentoRecord["status"]) =>
            st === "aprovado" ? 0 : st === "enviado" ? 1 : st === "rascunho" ? 2 : 3;
          return score(a.status) - score(b.status) || b.numeroSequencial - a.numeroSequencial;
        }),
    [orcamentos],
  );

  const [selectedOrcId, setSelectedOrcId] = useState<string>(convertibles[0]?.id ?? "");
  const [selectedItemIndexes, setSelectedItemIndexes] = useState<number[]>([0]);
  const [marcarSinalPago, setMarcarSinalPago] = useState(true);
  const [enviarWhatsappCliente, setEnviarWhatsappCliente] = useState(true);
  const [entradaOverrideStr, setEntradaOverrideStr] = useState<string>("");
  const [modalidadeEntrega, setModalidadeEntrega] = useState<string>(
    MODALIDADES_ENTREGA_OPTIONS[0],
  );

  const [manualClienteId, setManualClienteId] = useState<string>(clientes[0]?.id ?? "");
  const [manualTitulo, setManualTitulo] = useState("");
  const [manualTipo, setManualTipo] = useState("Impressão & Acabamento");
  const [manualQty, setManualQty] = useState(100);
  const [manualUnidade, setManualUnidade] = useState("Un");
  const [manualValorTotal, setManualValorTotal] = useState(350);
  const [manualEntradaStr, setManualEntradaStr] = useState("175,00");
  const [manualFormaPagamento, setManualFormaPagamento] = useState<FormaPagamentoOrcamento>("Pix");
  const [manualMarcarEntradaPaga, setManualMarcarEntradaPaga] = useState(true);
  const [manualPrazoDias, setManualPrazoDias] = useState(3);
  const [manualObs, setManualObs] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeOrc =
    convertibles.find((o) => o.id === selectedOrcId) ?? convertibles[0] ?? null;

  const normalizedSelectedIndexes = (() => {
    if (!activeOrc || activeOrc.itens.length === 0) return [0];
    const valid = selectedItemIndexes.filter((i) => i >= 0 && i < activeOrc.itens.length);
    return valid.length > 0 ? valid : [0];
  })();
  const primaryItemIdx = normalizedSelectedIndexes[0] ?? 0;

  const toggleOrcItemIndex = (idx: number) => {
    if (!activeOrc) return;
    const exists = normalizedSelectedIndexes.includes(idx);
    const next = exists
      ? normalizedSelectedIndexes.filter((i) => i !== idx)
      : [...normalizedSelectedIndexes, idx].sort((a, b) => a - b);
    if (next.length === 0) return;
    setSelectedItemIndexes(next);
  };

  const parseBrlStr = (raw: string, maxVal: number): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(num) || num < 0) return undefined;
    return Math.min(maxVal, Math.round(num * 100) / 100);
  };

  const defaultEntradaOrc = activeOrc
    ? activeOrc.condicaoPagamento === "entrada_personalizada" &&
      activeOrc.entradaValorOverride != null &&
      Number.isFinite(activeOrc.entradaValorOverride)
      ? Math.min(activeOrc.valorTotalCalculado, Math.max(0, activeOrc.entradaValorOverride))
      : activeOrc.condicaoPagamento === "sinal_50_50"
        ? Math.round(activeOrc.valorTotalCalculado * 50) / 100
        : activeOrc.condicaoPagamento === "faturado"
          ? 0
          : Math.round(activeOrc.valorTotalCalculado * 50) / 100
    : 0;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "orcamento") {
      if (!activeOrc) {
        toast.error(t("Selecione um orçamento ou mude para O.S. Manual."));
        return;
      }
      // Servidor calcula imposição/telemetria real a partir do orçamento persistido
      // (evita rodar calculator.ts no cliente onde papel `agent` tem custos suprimidos).
      const itemDraft = activeOrc.itens[primaryItemIdx] ?? activeOrc.itens[0];
      const payload: OrdemServicoCreatePayload = {
        orcamentoId: activeOrc.id,
        orcamentoCodigo: activeOrc.codigoExibicao,
        orcamentoItemId: normalizedSelectedIndexes.length === 1 ? (itemDraft?.id ?? null) : null,
        marcarOrcamentoConvertido: true,
        cliente: activeOrc.cliente,
        vendedorNome: activeOrc.vendedorNome,
        tituloServico:
          normalizedSelectedIndexes.length > 1
            ? normalizedSelectedIndexes
                .map((i) => activeOrc.itens[i]?.tituloServico ?? `Item ${i + 1}`)
                .join(" + ")
            : (itemDraft?.tituloServico ?? "Serviço Gráfico"),
        tipoOrcamentoNome: "Produção Gráfica",
        quantidade:
          normalizedSelectedIndexes.length > 1
            ? normalizedSelectedIndexes.length
            : (itemDraft?.quantidade ?? 1),
        unidadeComercial:
          normalizedSelectedIndexes.length > 1
            ? "Itens"
            : (itemDraft?.unidadeComercial ?? "Un"),
        prazoEntrega: addBusinessDaysIso(itemDraft?.prazoDiasUteis ?? 4),
        modalidadeEntrega,
        localEntrega: activeOrc.cliente.enderecoCompleto ?? null,
        etapaKanban: "aguardando_arte",
        statusArte: "pendente",
        bloquearProducaoSemSinal: false,
        condicaoPagamento: activeOrc.condicaoPagamento,
        condicaoPagamentoTexto: activeOrc.condicaoPagamentoTexto,
        formaPagamentoPrevista: activeOrc.formaPagamento,
        valorTotal: activeOrc.valorTotalCalculado,
        valorEntradaPrevisto: 0,
        instrucoesTecnicas: activeOrc.instrucoesTecnicasInternas ?? "",
        checklist: DEFAULT_OS_CHECKLIST.map((c) => ({ ...c })),
        snapshotProducao: { itens: [], planos: [], roteiro: [], insumosExtras: [] },
        pagamentos: [],
      };
      const entradaPersonalizada = parseBrlStr(entradaOverrideStr, activeOrc.valorTotalCalculado);
      const okRes = await onCreateOs(payload, activeOrc.id, {
        itemIndex: primaryItemIdx,
        selectedItemIndexes: normalizedSelectedIndexes,
        marcarSinalPago,
        modalidadeEntrega,
        valorEntrada: entradaPersonalizada,
        enviarWhatsappCliente,
      });
      if (okRes !== false) onClose();
      return;
    }

    const cli = clientes.find((c) => c.id === manualClienteId) ?? clientes[0];
    if (!manualTitulo.trim()) {
      toast.error(t("Informe o título do serviço."));
      return;
    }

    const manualEntradaVal = parseBrlStr(manualEntradaStr, manualValorTotal) ?? 0;
    const manualSaldoVal = Math.max(0, Math.round((manualValorTotal - manualEntradaVal) * 100) / 100);
    const manualPayload: OrdemServicoCreatePayload = {
      orcamentoId: null,
      orcamentoCodigo: null,
      orcamentoItemId: null,
      marcarOrcamentoConvertido: false,
      cliente: {
        clienteId: cli?.id ?? null,
        tipoPessoa: cli?.tipo_pessoa ?? "PJ",
        grupoCliente: cli?.grupo_cliente ?? "empresa",
        nomeRazao: cli?.nome_razao ?? "Cliente Balcão",
        nomeFantasia: cli?.nome_fantasia ?? null,
        cpfCnpj: cli?.cpf_cnpj ?? null,
        inscricaoEstadual: cli?.inscricao_estadual ?? null,
        inscricaoMunicipal: cli?.inscricao_municipal ?? null,
        solicitanteNome: cli?.solicitante_nome ?? "Atendimento",
        telefoneSolicitante: cli?.telefone_solicitante ?? "",
        telefoneEmpresa: cli?.telefone_empresa ?? null,
        email: null,
        enderecoCompleto: cli?.endereco_completo ?? null,
      },
      vendedorNome: "Atendimento Comercial",
      tituloServico: manualTitulo.trim(),
      tipoOrcamentoNome: manualTipo.trim() || "Serviço Manual",
      quantidade: manualQty,
      unidadeComercial: manualUnidade || "Un",
      prazoEntrega: addBusinessDaysIso(manualPrazoDias),
      modalidadeEntrega,
      localEntrega: cli?.endereco_completo ?? null,
      etapaKanban: "aguardando_arte",
      statusArte: "pendente",
      bloquearProducaoSemSinal: false,
      condicaoPagamento:
        manualEntradaVal <= 0
          ? "faturado"
          : Math.abs(manualEntradaVal - manualValorTotal) < 0.01
            ? "a_vista"
            : Math.abs(manualEntradaVal - Math.round(manualValorTotal * 50) / 100) < 0.01
              ? "sinal_50_50"
              : "entrada_personalizada",
      condicaoPagamentoTexto:
        manualEntradaVal <= 0
          ? "Faturado / Sem entrada"
          : Math.abs(manualEntradaVal - manualValorTotal) < 0.01
            ? "À Vista (100%)"
            : `Entrada ${formatBRL(manualEntradaVal)} + Saldo ${formatBRL(manualSaldoVal)}`,
      formaPagamentoPrevista: manualFormaPagamento,
      valorTotal: manualValorTotal,
      valorEntradaPrevisto: manualEntradaVal,
      instrucoesTecnicas: manualObs.trim(),
      checklist: DEFAULT_OS_CHECKLIST.map((c) => ({ ...c })),
      snapshotProducao: {
        itens: [
          {
            itemId: "manual-item-1",
            numeroItem: 1,
            tituloServico: manualTitulo.trim(),
            tipoOrcamentoNome: manualTipo.trim() || "Produção Gráfica",
            quantidade: Math.max(1, manualQty),
            unidadeComercial: manualUnidade,
            valorUnitario: Math.round((manualValorTotal / Math.max(1, manualQty)) * 100) / 100,
            valorTotal: manualValorTotal,
            prazoDiasUteis: manualPrazoDias,
            especificacaoResumo: "",
            acabamentosResumo: "",
            observacoes: manualObs.trim() || null,
          },
        ],
        planos: [
          {
            planoId: "manual-1",
            nome: "Serviço Direto / Manual",
            cores: "4x0",
            densidade: "Media",
            substratoId: null,
            substratoVariationId: null,
            substratoNome: "Conforme especificação interna",
            substratoTipo: "folha",
            substratoLarguraCm: 66,
            substratoAlturaCm: 96,
            comercialWCm: 21,
            comercialHCm: 29.7,
            prodWCm: 21.6,
            prodHCm: 30.3,
            sangriaMm: 3,
            paginasOuVias: 1,
            ehPaginado: false,
            formatoCorteLabel: "Formato Padrão",
            folhasInteirasEstoque: Math.max(1, Math.ceil(manualQty / 4)),
            folhasBrutasMaquina: Math.max(1, Math.ceil(manualQty / 2)),
            cutParts: 2,
            cutWCm: 33,
            cutHCm: 48,
            feedWCm: 33,
            feedHCm: 48,
            cols: 2,
            rows: 1,
            effectiveUp: 2,
            rotated: false,
            gripperMm: 12,
            maquinaNome: "Definir no setor",
            maquinaCodigo: null,
            machineVelocidadeLabel: "",
            tempoMin: 30,
            metrosLinearesBobina: 0,
            metrosQuadradosTotais: 0,
            instrucaoAlmoxarifado: "Conferir substrato e especificações com o atendimento.",
            estruturaMetalon: null,
          },
        ],
        roteiro: [
          {
            id: "rot-man-1",
            etapa: "Produção",
            planoNome: "Serviço Direto",
            equipamentoProcesso: manualTipo.trim() || "Produção",
            tiragemText: `${manualQty.toLocaleString("pt-BR")} ${manualUnidade}`,
            tempoMin: 30,
            parametros: manualObs.trim() || "O.S. avulsa aberta manualmente",
          },
        ],
        insumosExtras: [],
      },
      pagamentos: [],
    };
    const okRes = await onCreateOs(manualPayload, undefined, {
      enviarWhatsappCliente,
      valorEntrada: manualEntradaVal,
      marcarSinalPago: manualMarcarEntradaPaga && manualEntradaVal > 0,
    });
    if (okRes !== false) onClose();
  };

  return (
    <div className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={(e) => void handleConfirm(e)}
        className="crm-modal-panel w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <div>
              <h3 className="text-sm font-bold">{t("Gerar Nova Ordem de Serviço")}</h3>
              <p className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Converta um Orçamento Aprovado (puxando SVG, folhas e acabamentos) ou lance uma O.S. manual")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Fechar criação de O.S.")}
            className="rounded-lg p-1.5"
            style={{ color: "var(--crm-text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <PillNav<"orcamento" | "manual">
            fullWidth
            size="sm"
            ariaLabel={t("Modo de criação de O.S.")}
            value={mode}
            onChange={setMode}
            items={[
              {
                id: "orcamento",
                label: t("Converter Orçamento Aprovado"),
                icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
              },
              {
                id: "manual",
                label: t("Nova O.S. Manual (Avulsa)"),
                icon: <Calculator className="h-3.5 w-3.5" />,
              },
            ]}
          />

          {mode === "orcamento" ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Selecionar Orçamento")}
                </label>
                <SearchableSelect
                  value={activeOrc?.id ?? ""}
                  onChange={(val) => {
                    setSelectedOrcId(val);
                    const nextOrc = convertibles.find((o) => o.id === val);
                    if (nextOrc && nextOrc.itens.length > 0) {
                      const inc = nextOrc.itens
                        .map((it, idx) => (it.incluirNaProposta !== false ? idx : -1))
                        .filter((idx) => idx >= 0);
                      setSelectedItemIndexes(inc.length > 0 ? inc : [0]);
                    } else {
                      setSelectedItemIndexes([0]);
                    }
                  }}
                  placeholder={t("Buscar orçamento pelo código ou cliente...")}
                  options={convertibles.map((o) => ({
                    value: o.id,
                    label: `#${o.codigoExibicao} — ${o.cliente.nomeRazao}`,
                    subtitle: `${o.itens.map((i) => i.tituloServico).join(" • ")}`,
                    rightText: `${o.status === "aprovado" ? "APROVADO • " : ""}${formatBRL(o.valorTotalCalculado)}`,
                  }))}
                />
              </div>

              {activeOrc && (
                <>
                  {activeOrc.itens.length > 1 && (
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Itens do Orçamento para esta O.S.")} ({normalizedSelectedIndexes.length}/{activeOrc.itens.length})
                      </label>
                      <div className="space-y-1.5">
                        {activeOrc.itens.map((it, i) => {
                          const checked = normalizedSelectedIndexes.includes(i);
                          return (
                            <label
                              key={it.id}
                              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition"
                              style={{
                                backgroundColor: checked
                                  ? "var(--crm-accent-soft)"
                                  : "var(--crm-surface-muted)",
                                borderColor: checked
                                  ? "var(--crm-accent)"
                                  : "var(--crm-border-strong)",
                              }}
                            >
                              <span className="flex min-w-0 items-center gap-2 font-semibold">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleOrcItemIndex(i)}
                                  style={{ accentColor: "var(--crm-accent)" }}
                                />
                                <span className="truncate">
                                  {String(i + 1).padStart(2, "0")}. {it.tituloServico}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                                {it.quantidade.toLocaleString("pt-BR")} {it.unidadeComercial}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div
                    className="grid grid-cols-1 gap-3 rounded-xl border p-3.5 sm:grid-cols-2"
                    style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Resumo Técnico")}
                      </div>
                      <div className="mt-1 font-bold">
                        {normalizedSelectedIndexes.length > 1
                          ? `${normalizedSelectedIndexes.length} ${t("itens selecionados")}`
                          : activeOrc.itens[primaryItemIdx]?.tituloServico}
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                        {normalizedSelectedIndexes.length > 1
                          ? normalizedSelectedIndexes
                              .map((i) => activeOrc.itens[i]?.tituloServico)
                              .filter(Boolean)
                              .join(" + ")
                          : `${activeOrc.itens[primaryItemIdx]?.quantidade.toLocaleString("pt-BR")} ${activeOrc.itens[primaryItemIdx]?.unidadeComercial} • ${activeOrc.itens[primaryItemIdx]?.planos.length} ${t("plano(s)")}`}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Condição Financeira")}
                      </div>
                      <div className="mt-1 font-mono text-sm font-extrabold" style={{ color: "var(--crm-accent)" }}>
                        {formatBRL(activeOrc.valorTotalCalculado)}
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                        {activeOrc.condicaoPagamentoTexto}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Modalidade de Entrega")}
                      </label>
                      <select
                        value={modalidadeEntrega}
                        onChange={(e) => setModalidadeEntrega(e.target.value)}
                        className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      >
                        {MODALIDADES_ENTREGA_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        <span>{t("Entrada / Sinal (R$)")}</span>
                        <span className="inline-flex gap-1 font-normal">
                          <button
                            type="button"
                            onClick={() =>
                              setEntradaOverrideStr(
                                (Math.round(activeOrc.valorTotalCalculado * 50) / 100)
                                  .toFixed(2)
                                  .replace(".", ","),
                              )
                            }
                            className="rounded-md border px-1.5 py-0.2 text-[10px] font-semibold"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            50%
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEntradaOverrideStr(
                                activeOrc.valorTotalCalculado.toFixed(2).replace(".", ","),
                              )
                            }
                            className="rounded-md border px-1.5 py-0.2 text-[10px] font-semibold"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            100%
                          </button>
                          <button
                            type="button"
                            onClick={() => setEntradaOverrideStr("0,00")}
                            className="rounded-md border px-1.5 py-0.2 text-[10px] font-semibold"
                            style={{ borderColor: "var(--crm-border-strong)" }}
                          >
                            0%
                          </button>
                        </span>
                      </label>
                      <input
                        type="text"
                        value={entradaOverrideStr}
                        onChange={(e) => setEntradaOverrideStr(e.target.value)}
                        placeholder={defaultEntradaOrc.toFixed(2).replace(".", ",")}
                        className="h-9 w-full rounded-lg border px-2.5 font-mono text-xs font-bold outline-hidden"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor: "var(--crm-border-strong)",
                        }}
                      />
                    </div>

                    <div className="flex items-end">
                      <label
                        className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border px-3 text-[11px] font-semibold"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor: "var(--crm-border)",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={marcarSinalPago}
                          onChange={(e) => setMarcarSinalPago(e.target.checked)}
                          style={{ accentColor: "var(--crm-accent)" }}
                        />
                        {t("Dar baixa no sinal / entrada agora")}
                      </label>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Cliente")}
                </label>
                <SearchableSelect
                  value={manualClienteId}
                  onChange={setManualClienteId}
                  placeholder={t("Selecionar cliente...")}
                  options={clientes.map((c) => ({
                    value: c.id,
                    label: c.nome_razao,
                    subtitle: c.solicitante_nome ? `${t("Solicitante:")} ${c.solicitante_nome}` : undefined,
                    rightText: c.telefone_solicitante,
                  }))}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Título do Serviço *")}
                </label>
                <input
                  type="text"
                  value={manualTitulo}
                  onChange={(e) => setManualTitulo(e.target.value)}
                  placeholder={t("Ex.: 500 Cartões Couché 300g ou Reimpressão de Faixa...")}
                  className="h-9 w-full rounded-lg border px-3 text-xs outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Categoria / Tipo")}
                </label>
                <input
                  type="text"
                  value={manualTipo}
                  onChange={(e) => setManualTipo(e.target.value)}
                  className="h-9 w-full rounded-lg border px-3 text-xs outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Entrega")}
                </label>
                <select
                  value={modalidadeEntrega}
                  onChange={(e) => setModalidadeEntrega(e.target.value)}
                  className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                >
                  {MODALIDADES_ENTREGA_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Quantidade")}
                  </label>
                  <NumericInput
                    integer
                    min={1}
                    value={manualQty}
                    onValueChange={setManualQty}
                    className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Unidade")}
                  </label>
                  <input
                    type="text"
                    value={manualUnidade}
                    onChange={(e) => setManualUnidade(e.target.value)}
                    className="h-9 w-full rounded-lg border px-2.5 text-xs outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Valor Total (R$)")}
                  </label>
                  <NumericInput
                    min={0}
                    decimals={2}
                    prefix="R$"
                    value={manualValorTotal}
                    onValueChange={setManualValorTotal}
                    className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center justify-between text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    <span>{t("Entrada (R$)")}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setManualEntradaStr(
                          (Math.round(manualValorTotal * 50) / 100).toFixed(2).replace(".", ","),
                        )
                      }
                      className="rounded-md border px-1 text-[9.5px] font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      50%
                    </button>
                  </label>
                  <input
                    type="text"
                    value={manualEntradaStr}
                    onChange={(e) => setManualEntradaStr(e.target.value)}
                    placeholder="0,00"
                    className="h-9 w-full rounded-lg border px-2.5 font-mono text-xs font-bold outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Prazo (dias úteis)")}
                  </label>
                  <NumericInput
                    integer
                    min={1}
                    value={manualPrazoDias}
                    onValueChange={setManualPrazoDias}
                    className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Forma de Pagamento")}
                  </label>
                  <select
                    value={manualFormaPagamento}
                    onChange={(e) =>
                      setManualFormaPagamento(e.target.value as FormaPagamentoOrcamento)
                    }
                    className="h-9 w-full rounded-lg border px-2.5 text-xs font-semibold outline-hidden"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  >
                    {FORMAS_PAGAMENTO_OS_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <label
                    className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-lg border px-3 text-[11px] font-semibold"
                    style={{
                      backgroundColor: "var(--crm-surface-muted)",
                      borderColor: "var(--crm-border)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={manualMarcarEntradaPaga}
                      onChange={(e) => setManualMarcarEntradaPaga(e.target.checked)}
                      style={{ accentColor: "var(--crm-accent)" }}
                    />
                    {t("Dar baixa na entrada agora")}
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                  {t("Instruções Técnicas Internas")}
                </label>
                <textarea
                  rows={2}
                  value={manualObs}
                  onChange={(e) => setManualObs(e.target.value)}
                  className="w-full rounded-lg border p-2.5 text-xs outline-hidden"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border-strong)",
                  }}
                />
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3">
            <input
              type="checkbox"
              checked={enviarWhatsappCliente}
              onChange={(e) => setEnviarWhatsappCliente(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {t("Enviar O.S. para o WhatsApp do cliente")}
              </div>
              <p className="mt-0.5 text-[11px]" style={{ color: "var(--crm-text-muted)" }}>
                {t("Marcado por padrão — desmarque para serviços de contrato / empenho.")}
              </p>
            </div>
          </label>

          <div className="flex justify-end gap-2 border-t pt-3" style={{ borderColor: "var(--crm-border)" }}>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: "var(--crm-border-strong)" }}
            >
              {t("Cancelar")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-xs"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <Building2 className="h-3.5 w-3.5" />
              {saving ? t("Criando O.S...") : t("Criar Ordem de Serviço")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
