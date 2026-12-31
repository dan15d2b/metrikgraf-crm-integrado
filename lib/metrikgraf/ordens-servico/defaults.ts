import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularOrcamentoCompleto,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import {
  defaultCorteChapaConfig,
  formatBobinaSetupResumoOs,
  formatCorteChapaResumoOs,
  inferirModoCorteChapa,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import type {
  ConfigFinanceiraCompleta,
  OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  calcularTelemetriaPainelVisual,
  computarEstruturaMetalon,
} from "@/lib/metrikgraf/orcamentos/telemetria";
import type { FormaPagamentoOrcamento } from "@/lib/metrikgraf/validators/orcamentos";
import {
  type OsChecklistItem,
  type OsClienteSnapshot,
  type OsEstruturaMetalonSnapshot,
  type OsEtapaKanban,
  type OsInsumoExtraSnapshot,
  type OsItemSnapshot,
  type OsPagamentoInput,
  type OsPlanoSnapshot,
  type OsRoteiroEtapa,
  type OsStatusArte,
} from "@/lib/metrikgraf/validators/ordensServico";

export interface OsPagamentoRecord extends OsPagamentoInput {
  id: string;
  ordem: number;
  valorLiquido: number;
  criadoEm: string;
}

export interface OsDocumentoFiscalResumo {
  id: string;
  tipo_documento: "nfe" | "nfse" | "boleto";
  os_id?: string | null;
  os_codigo?: string | null;
  numero: number;
  serie: string;
  valor_total: number;
  status: string;
  provedor: string;
  ambiente: string;
  chave_acesso?: string | null;
  protocolo?: string | null;
  linha_digitavel?: string | null;
  codigo_barras?: string | null;
  pix_copia_cola?: string | null;
  mensagem_retorno?: string | null;
  criado_em: string;
}

export interface OrdemServicoRecord {
  id: string;
  numeroSequencial: number;
  codigoExibicao: string;
  orcamentoId: string | null;
  orcamentoCodigo: string | null;
  orcamentoItemId: string | null;
  leadId?: string | null;
  contactId?: string | null;
  cliente: OsClienteSnapshot;
  vendedorNome: string;
  tituloServico: string;
  tipoOrcamentoNome: string;
  quantidade: number;
  unidadeComercial: string;
  prazoEntrega: string;
  modalidadeEntrega: string;
  localEntrega: string | null;
  etapaKanban: OsEtapaKanban;
  statusArte: OsStatusArte;
  bloquearProducaoSemSinal: boolean;
  alertaNegocioPerdido?: boolean;
  condicaoPagamento: OrcamentoRecord["condicaoPagamento"];
  condicaoPagamentoTexto: string;
  formaPagamentoPrevista: FormaPagamentoOrcamento;
  valorTotal: number;
  valorEntradaPrevisto: number;
  instrucoesTecnicas: string;
  checklist: OsChecklistItem[];
  estoqueBaixadoEm?: string | null;
  snapshotProducao: {
    itens?: OsItemSnapshot[];
    planos: OsPlanoSnapshot[];
    roteiro: OsRoteiroEtapa[];
    insumosExtras: OsInsumoExtraSnapshot[];
  };
  pagamentos: OsPagamentoRecord[];
  documentosFiscais?: OsDocumentoFiscalResumo[];
  ordemColuna: number;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export const OS_KANBAN_COLUMNS: Array<{
  id: OsEtapaKanban;
  label: string;
  shortLabel: string;
  accentBg: string;
  accentColor: string;
}> = [
  {
    id: "aguardando_arte",
    label: "Aguard. Arte",
    shortLabel: "Arte",
    accentBg: "var(--crm-amber-soft)",
    accentColor: "var(--crm-amber-fg)",
  },
  {
    id: "aprovacao_cliente",
    label: "Aprovação Cliente",
    shortLabel: "Prova",
    accentBg: "var(--crm-amber-soft)",
    accentColor: "var(--crm-amber-fg)",
  },
  {
    id: "pre_impressao",
    label: "Pré-Impressão",
    shortLabel: "Pré-Imp.",
    accentBg: "var(--crm-accent-soft)",
    accentColor: "var(--crm-accent)",
  },
  {
    id: "impressao_corte",
    label: "Impressão / Corte",
    shortLabel: "Impressão",
    accentBg: "var(--crm-accent-soft)",
    accentColor: "var(--crm-accent)",
  },
  {
    id: "acabamento",
    label: "Acabamento",
    shortLabel: "Acabam.",
    accentBg: "var(--crm-accent-soft)",
    accentColor: "var(--crm-accent)",
  },
  {
    id: "pronto",
    label: "Pronto",
    shortLabel: "Pronto",
    accentBg: "var(--crm-accent)",
    accentColor: "var(--crm-accent-fg)",
  },
  {
    id: "entregue",
    label: "Entregue",
    shortLabel: "Entregue",
    accentBg: "var(--crm-surface-muted)",
    accentColor: "var(--crm-text)",
  },
];

export const OS_ARTE_META: Record<
  OsStatusArte,
  { label: string; bg: string; color: string }
> = {
  pendente: {
    label: "Arte Pend.",
    bg: "var(--crm-amber-soft)",
    color: "var(--crm-amber-fg)",
  },
  em_prova: {
    label: "Em Prova",
    bg: "var(--crm-amber-soft)",
    color: "var(--crm-amber-fg)",
  },
  aprovada: {
    label: "Arte OK",
    bg: "var(--crm-accent-soft)",
    color: "var(--crm-accent)",
  },
};

export const MODALIDADES_ENTREGA_OPTIONS = [
  "Retirada no Balcão",
  "Entrega Local (Moto / Carro)",
  "Instalação em Campo / Fachada",
  "Transportadora / Correios",
] as const;

export const DEFAULT_OS_CHECKLIST: OsChecklistItem[] = [
  {
    id: "chk-1",
    texto: "Arte final conferida (sangria, fontes em curvas e resolução 300dpi).",
    concluido: false,
  },
  {
    id: "chk-2",
    texto: "Folhas inteiras / chapas retiradas do estoque e cortadas no formato indicado.",
    concluido: false,
  },
  {
    id: "chk-3",
    texto: "Impressão conferida (cor, registro frente/verso e densidade de tinta).",
    concluido: false,
  },
  {
    id: "chk-4",
    texto: "Acabamentos executados (laminação, dobra, encadernação, corte CNC / refile).",
    concluido: false,
  },
  {
    id: "chk-5",
    texto: "Conferência final de tiragem, embalagem e liberação no balcão.",
    concluido: false,
  },
];

export function formatCodigoOs(seq: number, year?: number): string {
  if (year) {
    return `OS-${year}-${String(Math.max(1, seq)).padStart(4, "0")}`;
  }
  return `OS-${String(Math.max(1, seq)).padStart(4, "0")}`;
}

export function addBusinessDaysIso(days: number, from = new Date()): string {
  const dt = new Date(from);
  let remaining = Math.max(1, Math.round(days));
  while (remaining > 0) {
    dt.setDate(dt.getDate() + 1);
    const day = dt.getDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  dt.setHours(17, 0, 0, 0);
  return dt.toISOString();
}

export const FORMAS_PAGAMENTO_OS_OPTIONS: Array<{
  id: FormaPagamentoOrcamento;
  label: string;
}> = [
  { id: "Pix", label: "PIX" },
  { id: "Dinheiro", label: "Dinheiro" },
  { id: "CartaoDebito", label: "Débito" },
  { id: "CartaoCredito", label: "Crédito" },
  { id: "BoletoPJ", label: "Boleto" },
  { id: "Transferencia", label: "TED / Transf." },
  { id: "NaRetirada", label: "Na Retirada" },
];

export function formatFormaPagamentoLabel(forma: FormaPagamentoOrcamento, parcelas = 1): string {
  if (forma === "CartaoCredito" && parcelas > 1) return `Crédito ${parcelas}×`;
  if (forma === "CartaoCredito") return "Crédito";
  if (forma === "CartaoDebito") return "Débito";
  if (forma === "BoletoPJ") return "Boleto PJ";
  if (forma === "Transferencia") return "Transferência";
  if (forma === "NaRetirada") return "Na Retirada";
  return forma;
}

export function computeTaxaPagamentoOs(
  forma: FormaPagamentoOrcamento,
  parcelas: number,
  configFinanceira: ConfigFinanceiraCompleta,
): number {
  if (forma === "Pix") return configFinanceira.taxa_pix_pct ?? 0;
  if (
    forma === "Dinheiro" ||
    forma === "BoletoPJ" ||
    forma === "Transferencia" ||
    forma === "NaRetirada"
  ) {
    return configFinanceira.taxa_dinheiro_pct ?? 0;
  }
  if (forma === "CartaoDebito") return configFinanceira.taxa_debito_pct ?? 0;
  if (forma === "CartaoCredito") {
    const p = Math.min(12, Math.max(1, Math.round(parcelas || 1)));
    return configFinanceira.taxas_credito_parcelas_json?.[p] ?? 3.19;
  }
  return 0;
}

export function planejarPagamentosIniciaisOs(params: {
  valorTotal: number;
  valorEntrada: number;
  marcarEntradaPaga: boolean;
  formaPagamento: FormaPagamentoOrcamento;
  parcelas?: number;
  condicaoPagamento: OrcamentoRecord["condicaoPagamento"];
  condicaoPagamentoTexto?: string | null;
  prazoEntregaIso?: string | null;
  prazoFaturamentoDias?: number;
  configFinanceira: ConfigFinanceiraCompleta;
  nowIso?: string;
}): OsPagamentoInput[] {
  const total = Math.max(0, Math.round((Number(params.valorTotal) || 0) * 100) / 100);
  if (total <= 0) return [];

  const nowIso = params.nowIso ?? new Date().toISOString();
  const todayYmd = nowIso.slice(0, 10);
  const prazoEntregaYmd =
    params.prazoEntregaIso && params.prazoEntregaIso.length >= 10
      ? params.prazoEntregaIso.slice(0, 10)
      : todayYmd;

  const entrada = Math.max(
    0,
    Math.min(total, Math.round((Number(params.valorEntrada) || 0) * 100) / 100),
  );
  const saldo = Math.max(0, Math.round((total - entrada) * 100) / 100);
  const parcelas =
    params.formaPagamento === "CartaoCredito"
      ? Math.min(24, Math.max(1, Math.round(params.parcelas ?? 1)))
      : 1;
  const formaLabel = formatFormaPagamentoLabel(params.formaPagamento, parcelas);
  const taxaEntrada = computeTaxaPagamentoOs(
    params.formaPagamento,
    entrada >= total - 0.01 ? parcelas : 1,
    params.configFinanceira,
  );
  const taxaSaldo = computeTaxaPagamentoOs(
    params.formaPagamento,
    parcelas,
    params.configFinanceira,
  );

  // Caso 1: Entrada parcial + Saldo restante na entrega
  if (entrada > 0 && saldo > 0.01) {
    const pct = Math.round((entrada / total) * 100);
    const formaEntradaLabel = formatFormaPagamentoLabel(params.formaPagamento, 1);
    return [
      {
        descricao: `Sinal ${pct}% — ${formaEntradaLabel}`,
        formaPagamento: params.formaPagamento,
        parcelas: 1,
        valorBruto: entrada,
        taxaPct: taxaEntrada,
        taxaRepassada: false,
        status: params.marcarEntradaPaga ? "pago" : "pendente",
        dataVencimento: todayYmd,
        pagoEm: params.marcarEntradaPaga ? nowIso : null,
        observacao: null,
      },
      {
        descricao: `Saldo na entrega — ${formaLabel}`,
        formaPagamento: params.formaPagamento,
        parcelas,
        valorBruto: saldo,
        taxaPct: taxaSaldo,
        taxaRepassada: false,
        status: "pendente",
        dataVencimento: prazoEntregaYmd,
        pagoEm: null,
        observacao: "Receber na liberação / entrega",
      },
    ];
  }

  // Caso 2: 100% integral (À vista / Cartão integral)
  if (entrada >= total - 0.01) {
    return [
      {
        descricao:
          params.formaPagamento === "CartaoCredito" && parcelas > 1
            ? `Cartão Crédito ${parcelas}×`
            : `Integral — ${formaLabel}`,
        formaPagamento: params.formaPagamento,
        parcelas,
        valorBruto: total,
        taxaPct: taxaEntrada,
        taxaRepassada: false,
        status: params.marcarEntradaPaga ? "pago" : "pendente",
        dataVencimento: todayYmd,
        pagoEm: params.marcarEntradaPaga ? nowIso : null,
        observacao: params.condicaoPagamentoTexto?.trim() || null,
      },
    ];
  }

  // Caso 3: Sem entrada (Faturado / Boleto / Pago na Retirada)
  const vencFaturado = (() => {
    if (
      params.condicaoPagamento === "faturado" &&
      params.prazoFaturamentoDias &&
      params.prazoFaturamentoDias > 0
    ) {
      const dt = new Date(nowIso);
      dt.setUTCDate(dt.getUTCDate() + Math.round(params.prazoFaturamentoDias));
      return dt.toISOString().slice(0, 10);
    }
    return prazoEntregaYmd;
  })();

  return [
    {
      descricao:
        params.condicaoPagamento === "faturado"
          ? `Faturado — ${formaLabel}`
          : `Pagamento na entrega — ${formaLabel}`,
      formaPagamento: params.formaPagamento,
      parcelas,
      valorBruto: total,
      taxaPct: taxaSaldo,
      taxaRepassada: false,
      status: "pendente",
      dataVencimento: vencFaturado,
      pagoEm: null,
      observacao: params.condicaoPagamentoTexto?.trim() || "Receber no vencimento / entrega",
    },
  ];
}

export function computeValorLiquidoPagamento(
  valorBruto: number,
  taxaPct: number,
  taxaRepassada: boolean,
): number {
  const bruto = Math.max(0, Number(valorBruto) || 0);
  if (taxaRepassada || taxaPct <= 0) return Math.round(bruto * 100) / 100;
  return Math.round(bruto * (1 - taxaPct / 100) * 100) / 100;
}

export interface OsFinanceiroResumo {
  valorTotal: number;
  totalPagoBruto: number;
  totalPagoLiquido: number;
  totalPendente: number;
  saldoRestante: number;
  situacao: "quitado" | "sinal_pago" | "parcial" | "faturado" | "sem_sinal";
  badgeLabel: string;
  badgeBg: string;
  badgeColor: string;
  resumoFormas: string;
}

export function computeOsFinanceiro(
  os: Pick<
    OrdemServicoRecord,
    "valorTotal" | "valorEntradaPrevisto" | "condicaoPagamento" | "formaPagamentoPrevista" | "pagamentos"
  >,
): OsFinanceiroResumo {
  const valorTotal = Math.max(0, Number(os.valorTotal) || 0);
  const pagos = os.pagamentos.filter((p) => p.status === "pago");
  const pendentes = os.pagamentos.filter((p) => p.status === "pendente");

  const totalPagoBruto = Math.round(pagos.reduce((acc, p) => acc + p.valorBruto, 0) * 100) / 100;
  const totalPagoLiquido =
    Math.round(
      pagos.reduce(
        (acc, p) => acc + computeValorLiquidoPagamento(p.valorBruto, p.taxaPct, p.taxaRepassada),
        0,
      ) * 100,
    ) / 100;
  const totalPendente =
    Math.round(pendentes.reduce((acc, p) => acc + p.valorBruto, 0) * 100) / 100;
  const saldoRestante = Math.max(0, Math.round((valorTotal - totalPagoBruto) * 100) / 100);

  let situacao: OsFinanceiroResumo["situacao"] = "sem_sinal";
  let badgeLabel = "Sem Sinal";
  let badgeBg = "var(--crm-coral-soft)";
  let badgeColor = "var(--crm-coral-fg)";

  if (valorTotal > 0 && saldoRestante <= 0.05) {
    situacao = "quitado";
    badgeLabel = "Quitado";
    badgeBg = "var(--crm-accent)";
    badgeColor = "var(--crm-accent-fg)";
  } else if (totalPagoBruto > 0) {
    const pct = totalPagoBruto / Math.max(1, valorTotal);
    situacao = pct >= 0.45 && pct <= 0.55 ? "sinal_pago" : "parcial";
    badgeLabel = pct >= 0.45 && pct <= 0.55 ? "Sinal 50%" : "Parcial";
    badgeBg = "var(--crm-accent-soft)";
    badgeColor = "var(--crm-accent)";
  } else if (os.condicaoPagamento === "faturado") {
    situacao = "faturado";
    badgeLabel = "Faturado";
    badgeBg = "var(--crm-surface-muted)";
    badgeColor = "var(--crm-text-muted)";
  }

  const formasUnicas = Array.from(
    new Set(
      os.pagamentos.length > 0
        ? os.pagamentos.map((p) => formatFormaPagamentoLabel(p.formaPagamento, p.parcelas))
        : [formatFormaPagamentoLabel(os.formaPagamentoPrevista, 1)],
    ),
  );

  return {
    valorTotal,
    totalPagoBruto,
    totalPagoLiquido,
    totalPendente,
    saldoRestante,
    situacao,
    badgeLabel,
    badgeBg,
    badgeColor,
    resumoFormas: formasUnicas.join(" + "),
  };
}

function buildInstrucaoAlmoxarifado(params: {
  substratoTipo: "folha" | "chapa" | "bobina";
  folhasInteirasEstoque: number;
  folhasBrutasMaquina: number;
  formatoCorteLabel: string;
  cutWCm: number;
  cutHCm: number;
  stockWCm: number;
  stockHCm: number;
  bandejasQtd: number;
  metrosLineares: number;
  metrosQuadrados: number;
  setupExtra?: string;
}): string {
  const extra = params.setupExtra ? ` • ${params.setupExtra}` : "";
  if (params.substratoTipo === "chapa") {
    return `Retirar ${params.folhasInteirasEstoque} chapa(s) (${params.stockWCm}×${params.stockHCm} cm) → usinar/cortar ${params.bandejasQtd} peça(s)${extra}`;
  }
  if (params.substratoTipo === "bobina") {
    return `Separar bobina ${params.stockWCm} cm → imprimir ${formatNumberBR(params.metrosLineares, 2, 2)} m lineares (${formatNumberBR(params.metrosQuadrados, 2, 2)} m² c/ sangria)${extra}`;
  }
  return `Retirar ${params.folhasInteirasEstoque} fls inteiras (${params.stockWCm}×${params.stockHCm} cm) → cortar em ${params.folhasBrutasMaquina} fls (${params.formatoCorteLabel} • ${formatNumberBR(params.cutWCm, 1, 1)}×${formatNumberBR(params.cutHCm, 1, 1)} cm)`;
}

function formatCoresResumoOs(cores?: string | null): string {
  const c = (cores ?? "").trim();
  if (!c) return "";
  if (c.toLowerCase() === "sem_impressao") return "Sem impressão";
  if (/cores?$/i.test(c)) return c;
  return `${c} cores`;
}

export function resolveOsItens(
  os: Pick<
    OrdemServicoRecord,
    "tituloServico" | "tipoOrcamentoNome" | "quantidade" | "unidadeComercial" | "valorTotal" | "snapshotProducao"
  >,
): OsItemSnapshot[] {
  const persisted = os.snapshotProducao?.itens;
  if (Array.isArray(persisted) && persisted.length > 0) {
    return persisted;
  }

  const planos = os.snapshotProducao?.planos ?? [];
  const especs = planos
    .map((pl) => {
      const parts = [
        `${formatNumberBR(pl.comercialWCm, 0, 1)}×${formatNumberBR(pl.comercialHCm, 0, 1)} cm`,
        formatCoresResumoOs(pl.cores),
        pl.substratoNome && pl.substratoNome !== "Substrato não especificado" ? pl.substratoNome : "",
      ].filter(Boolean);
      return planos.length > 1 ? `${pl.nome}: ${parts.join(" • ")}` : parts.join(" • ");
    })
    .filter(Boolean)
    .join(" | ");

  const acabNames = Array.from(
    new Set(
      (os.snapshotProducao?.roteiro ?? [])
        .filter((r) => /acabamento/i.test(r.etapa))
        .map((r) => r.equipamentoProcesso.trim())
        .filter(Boolean),
    ),
  );

  const qty = Math.max(1, Number(os.quantidade || 1));
  const total = Math.max(0, Number(os.valorTotal || 0));
  return [
    {
      itemId: "item-legacy-1",
      numeroItem: 1,
      tituloServico: sanitizeTextoSemTerceirizacao(os.tituloServico, "Serviço Gráfico"),
      tipoOrcamentoNome: sanitizeTextoSemTerceirizacao(os.tipoOrcamentoNome, "Produção Gráfica"),
      quantidade: qty,
      unidadeComercial: os.unidadeComercial || "Un",
      valorUnitario: Math.round((total / qty) * 100) / 100,
      valorTotal: Math.round(total * 100) / 100,
      prazoDiasUteis: null,
      especificacaoResumo: especs,
      acabamentosResumo: acabNames.join(", "),
      observacoes: null,
    },
  ];
}

export interface OsItemProducaoGrupo {
  item: OsItemSnapshot;
  planos: OsPlanoSnapshot[];
  roteiro: OsRoteiroEtapa[];
  insumosExtras: OsInsumoExtraSnapshot[];
}

export function groupOsProducaoPorItem(
  os: Pick<
    OrdemServicoRecord,
    "tituloServico" | "tipoOrcamentoNome" | "quantidade" | "unidadeComercial" | "valorTotal" | "snapshotProducao"
  >,
): {
  grupos: OsItemProducaoGrupo[];
  semItem: {
    planos: OsPlanoSnapshot[];
    roteiro: OsRoteiroEtapa[];
    insumosExtras: OsInsumoExtraSnapshot[];
  };
} {
  const itens = resolveOsItens(os);
  const allPlanos = os.snapshotProducao?.planos ?? [];
  const allRoteiro = os.snapshotProducao?.roteiro ?? [];
  const allInsumos = os.snapshotProducao?.insumosExtras ?? [];

  if (itens.length <= 1) {
    return {
      grupos: itens.map((item) => ({
        item,
        planos: allPlanos,
        roteiro: allRoteiro,
        insumosExtras: allInsumos,
      })),
      semItem: { planos: [], roteiro: [], insumosExtras: [] },
    };
  }

  const matchedPlanoIds = new Set<number>();
  const matchedRotIds = new Set<number>();
  const matchedInsIds = new Set<number>();

  const grupos: OsItemProducaoGrupo[] = itens.map((item) => {
    const planos: OsPlanoSnapshot[] = [];
    allPlanos.forEach((pl, idx) => {
      if (matchedPlanoIds.has(idx)) return;
      const byId = Boolean(pl.itemId && pl.itemId === item.itemId);
      const byNum = !pl.itemId && pl.numeroItem != null && pl.numeroItem === item.numeroItem;
      if (byId || byNum) {
        matchedPlanoIds.add(idx);
        planos.push(pl);
      }
    });

    const roteiro: OsRoteiroEtapa[] = [];
    allRoteiro.forEach((rot, idx) => {
      if (matchedRotIds.has(idx)) return;
      const byId = Boolean(rot.itemId && rot.itemId === item.itemId);
      const byNum = !rot.itemId && rot.numeroItem != null && rot.numeroItem === item.numeroItem;
      if (byId || byNum) {
        matchedRotIds.add(idx);
        roteiro.push(rot);
      }
    });

    const insumosExtras: OsInsumoExtraSnapshot[] = [];
    allInsumos.forEach((ins, idx) => {
      if (matchedInsIds.has(idx)) return;
      const byId = Boolean(ins.itemId && ins.itemId === item.itemId);
      const byNum = !ins.itemId && ins.numeroItem != null && ins.numeroItem === item.numeroItem;
      if (byId || byNum) {
        matchedInsIds.add(idx);
        insumosExtras.push(ins);
      }
    });

    return { item, planos, roteiro, insumosExtras };
  });

  return {
    grupos,
    semItem: {
      planos: allPlanos.filter((_, idx) => !matchedPlanoIds.has(idx)),
      roteiro: allRoteiro.filter((_, idx) => !matchedRotIds.has(idx)),
      insumosExtras: allInsumos.filter((_, idx) => !matchedInsIds.has(idx)),
    },
  };
}

export function buildOrdemServicoFromOrcamento(params: {
  orcamento: OrcamentoRecord;
  itemIndex?: number;
  selectedItemIndexes?: number[];
  catalog: CatalogoCalculo;
  configFinanceira: ConfigFinanceiraCompleta;
  clientes?: ClienteRecord[];
  produtos?: ProdutoTemplateRecord[];
  nextSeq: number;
  etapaInicial?: OsEtapaKanban;
  statusArteInicial?: OsStatusArte;
  modalidadeEntrega?: string;
  marcarSinalPago?: boolean;
}): Omit<OrdemServicoRecord, "id" | "criadoEm" | "atualizadoEm"> {
  const { orcamento, catalog, configFinanceira } = params;
  const resolvedIndexes: number[] = (() => {
    if (orcamento.itens.length === 0) return [];
    if (Array.isArray(params.selectedItemIndexes) && params.selectedItemIndexes.length > 0) {
      const clean = Array.from(
        new Set(
          params.selectedItemIndexes
            .map((i) => Math.trunc(i))
            .filter((i) => i >= 0 && i < orcamento.itens.length),
        ),
      ).sort((a, b) => a - b);
      if (clean.length > 0) return clean;
    }
    if (params.itemIndex !== undefined) {
      return [Math.min(Math.max(0, Math.trunc(params.itemIndex)), orcamento.itens.length - 1)];
    }
    const inc = orcamento.itens
      .map((it, idx) => (it.incluirNaProposta !== false ? idx : -1))
      .filter((idx) => idx >= 0);
    return inc.length > 0 ? inc : [0];
  })();

  const calculado = calcularOrcamentoCompleto(orcamento, catalog, configFinanceira);

  const matchedClient = params.clientes?.find(
    (c) =>
      c.id === orcamento.cliente.clienteId ||
      (orcamento.cliente.cpfCnpj && c.cpf_cnpj === orcamento.cliente.cpfCnpj),
  );

  const itensSnapshot: OsItemSnapshot[] = [];
  const planos: OsPlanoSnapshot[] = [];
  const roteiro: OsRoteiroEtapa[] = [];
  const insumosExtras: OsInsumoExtraSnapshot[] = [];
  const seenPlanoIds = new Set<string>();
  const seenRotIds = new Set<string>();

  const singleSelectedOfSingleQuote =
    resolvedIndexes.length === 1 && orcamento.itens.length === 1;

  for (let orderPos = 0; orderPos < resolvedIndexes.length; orderPos++) {
    const itemIdx = resolvedIndexes[orderPos]!;
    const numeroItem = orderPos + 1;
    const itemDraft = orcamento.itens[itemIdx]!;
    const calcItem = calculado.itens[itemIdx];
    const matchedTipo = params.produtos?.find((t) => t.id === itemDraft.tipoOrcamentoId);

    const tituloItemClean = sanitizeTextoSemTerceirizacao(itemDraft.tituloServico, "Serviço Gráfico");
    const tipoItemRaw = itemDraft.ehTerceirizado
      ? tituloItemClean
      : (matchedTipo?.nome ?? itemDraft.tipoOrcamentoNome ?? itemDraft.planos[0]?.nome ?? "Produção Gráfica");
    const tipoItemClean = sanitizeTextoSemTerceirizacao(tipoItemRaw, "Produção Gráfica");

    const itemPlanos: OsPlanoSnapshot[] = itemDraft.planos.map((planoDraft, idx) => {
      const calcPlano = calcItem?.planos[idx];
      const pInput = calcPlano?.painelInput;
      const tel = pInput
        ? calcularTelemetriaPainelVisual(
            pInput,
            planoDraft.cutMode,
            planoDraft.manualCutParts,
            planoDraft.manualCutWCm,
            planoDraft.manualCutHCm,
            planoDraft.rotatedManual,
            planoDraft.chapaConfig,
          )
        : null;

      const substratoTipo = calcPlano?.substratoTipo ?? "folha";
      const stockWCm = pInput?.stockWidthCm ?? calcPlano?.folhaMaeWCm ?? 66;
      const stockHCm = pInput?.stockHeightCm ?? calcPlano?.folhaMaeHCm ?? 96;
      const folhasInteiras = calcPlano?.folhasInteirasEstoque ?? tel?.fullStockSheets ?? 0;
      const folhasMaq = calcPlano?.folhasBrutasMaquina ?? tel?.grossMachineSheets ?? 0;
      const formatoCorteLabel = calcPlano?.formatoCorteLabel ?? tel?.cutLabel ?? "Automático";
      const resolvedCutWCm = calcPlano?.corteMaqWCm ?? tel?.cutWCm ?? stockWCm;
      const resolvedCutHCm = calcPlano?.corteMaqHCm ?? tel?.cutHCm ?? stockHCm;
      const cutParts = Math.max(1, calcPlano?.formatoCorteN ?? tel?.cutParts ?? 1);
      const cols = Math.max(1, calcPlano?.colunas ?? tel?.cols ?? 1);
      const rows = Math.max(1, calcPlano?.linhas ?? tel?.rows ?? 1);
      const effectiveUp = Math.max(1, calcPlano?.pecasPorFolha ?? tel?.effectiveUp ?? cols * rows);
      const bandejasQtd = tel?.chapaRes?.bandejas.length ?? itemDraft.quantidade;
      const metrosLin = calcPlano?.metrosLinearesBobina ?? 0;
      const metrosM2 = calcPlano?.metrosQuadradosTotais ?? 0;

      const estruturaMetalon: OsEstruturaMetalonSnapshot | null = planoDraft.metalonConfig?.enabled
        ? (() => {
            const met = computarEstruturaMetalon(
              planoDraft.larguraCm,
              planoDraft.alturaCm,
              itemDraft.quantidade,
              planoDraft.metalonConfig,
            );
            return {
              perfilLabel: met.perfilLabel,
              larguraCm: met.larguraCm,
              alturaCm: met.alturaCm,
              larguraPlacaCm: met.larguraPlacaCm,
              alturaPlacaCm: met.alturaPlacaCm,
              profundidadeCm: met.profundidadeCm,
              recuoPerimetralCm: met.recuoPerimetralCm,
              totalMontantesVerticaisPorQuadro: met.totalMontantesVerticaisPorQuadro,
              comprimentoMontanteCm: met.comprimentoMontanteCm,
              posicoesVerticaisCm: met.posicoesVerticaisCm,
              posicoesHorizontaisCm: met.posicoesHorizontaisCm,
              vaoVerticalCm: met.vaoVerticalCm,
              metrosLinearesTotais: met.metrosLinearesTotais,
              pesoTotalKg: met.pesoTotalKg,
              totalBarrasEstoque: met.totalBarrasEstoque,
              aproveitamentoBarrasPct: met.aproveitamentoBarrasPct,
              custoMaterialMetalon: met.custoMaterialMetalon,
              barrasPlanoCorte: met.barrasPlanoCorte,
            };
          })()
        : null;

      let uniquePlanoId = planoDraft.id;
      if (seenPlanoIds.has(uniquePlanoId)) {
        uniquePlanoId = `${itemDraft.id}-${planoDraft.id}`;
      }
      seenPlanoIds.add(uniquePlanoId);

      const subNomeResolved =
        pInput?.substratoNome ??
        calcPlano?.substrate?.nome ??
        planoDraft.substratoNome ??
        "Substrato cadastrado";
      const maqNomeResolved =
        calcPlano?.machine?.nome ?? planoDraft.maquinaNome ?? "Equipamento padrão";

      const resolvedCorteChapa =
        substratoTipo === "chapa"
          ? (planoDraft.corteChapaConfig ??
              defaultCorteChapaConfig(inferirModoCorteChapa(calcPlano?.machine)))
          : null;
      const resolvedBobinaCfg =
        substratoTipo === "bobina" ? (planoDraft.bobinaNestingConfig ?? null) : null;
      const resolvedSobraCfg = planoDraft.sobraAcabamentoConfig?.enabled
        ? planoDraft.sobraAcabamentoConfig
        : null;
      const bobDiag = calcPlano?.bobinaDiagnostico ?? null;
      const acertoBobCm = bobDiag?.acertoMaquinaCm ?? null;
      const emendaFaixas = bobDiag?.precisaEmenda ? bobDiag.numeroFaixas : null;
      const sobrepEmendaCm = bobDiag?.precisaEmenda ? bobDiag.sobreposicaoEmendaCm : null;
      const areaUtilAjustadaLabel = bobDiag?.ajustadoNaBocaUtil
        ? `Área útil ajustada: ${formatNumberBR(bobDiag.larguraImpressaUtilCm, 0, 1)}×${formatNumberBR(bobDiag.alturaImpressaUtilCm, 0, 1)} cm (boca útil ${formatNumberBR(bobDiag.bocaUtilCm, 0, 1)} cm • sem emenda)`
        : null;

      const setupExtraParts: string[] = [];
      if (substratoTipo === "chapa") {
        const cTxt = formatCorteChapaResumoOs(resolvedCorteChapa);
        if (cTxt) setupExtraParts.push(cTxt);
      } else if (substratoTipo === "bobina") {
        const bTxt = formatBobinaSetupResumoOs(
          resolvedBobinaCfg,
          resolvedSobraCfg,
          planoDraft.larguraCm,
          planoDraft.alturaCm,
        );
        if (bTxt) setupExtraParts.push(bTxt);
        if (acertoBobCm !== null) {
          setupExtraParts.push(`Acerto ${formatNumberBR(acertoBobCm, 0, 0)} cm`);
        }
        if (areaUtilAjustadaLabel) {
          setupExtraParts.push(areaUtilAjustadaLabel);
        } else if (emendaFaixas && emendaFaixas > 1) {
          setupExtraParts.push(
            `Emenda ${emendaFaixas} faixas (sobreposição ${formatNumberBR(sobrepEmendaCm ?? 1, 0, 1)} cm)`,
          );
        }
      }
      const setupExtraTexto = setupExtraParts.join(" • ");

      return {
        planoId: uniquePlanoId,
        itemId: itemDraft.id,
        numeroItem,
        itemTitulo: tituloItemClean,
        itemQuantidade: itemDraft.quantidade,
        itemUnidade: itemDraft.unidadeComercial,
        nome: planoDraft.nome,
        cores: planoDraft.cores,
        densidade: planoDraft.densidade,
        substratoId: calcPlano?.substrate?.id ?? null,
        substratoVariationId: null,
        substratoNome: subNomeResolved,
        substratoTipo,
        substratoLarguraCm: stockWCm,
        substratoAlturaCm: stockHCm,
        comercialWCm: planoDraft.larguraCm,
        comercialHCm: planoDraft.alturaCm,
        prodWCm:
          tel?.grossWCm ??
          Math.round((planoDraft.larguraCm + itemDraft.sangriaMm / 5) * 100) / 100,
        prodHCm:
          tel?.grossHCm ??
          Math.round((planoDraft.alturaCm + itemDraft.sangriaMm / 5) * 100) / 100,
        sangriaMm: itemDraft.sangriaMm,
        paginasOuVias: planoDraft.paginasOuVias,
        ehPaginado: planoDraft.ehPaginado,
        formatoCorteLabel,
        folhasInteirasEstoque: folhasInteiras,
        folhasBrutasMaquina: folhasMaq,
        cutParts,
        cutWCm: resolvedCutWCm,
        cutHCm: resolvedCutHCm,
        feedWCm: resolvedCutWCm,
        feedHCm: resolvedCutHCm,
        cols,
        rows,
        effectiveUp,
        rotated:
          substratoTipo === "bobina"
            ? Boolean(calcPlano?.bobinaRotated90 ?? planoDraft.rotatedManual)
            : (tel?.rotated ?? false),
        gripperMm: pInput?.gripperMm ?? 12,
        maquinaNome: maqNomeResolved,
        maquinaCodigo: planoDraft.maquinaCodigo ?? null,
        machineVelocidadeLabel: calcPlano?.machineVelocidadeLabel ?? "",
        tempoMin: Math.round((calcPlano?.tempoMinAplicado ?? 0) * 10) / 10,
        metrosLinearesBobina: metrosLin,
        metrosQuadradosTotais: metrosM2,
        aparaPct: calcPlano?.aparaPct ?? null,
        corteChapaConfig: resolvedCorteChapa,
        bobinaNestingConfig: resolvedBobinaCfg,
        sobraAcabamentoConfig: resolvedSobraCfg,
        acertoBobinaCm: acertoBobCm,
        emendaFaixas,
        sobreposicaoEmendaCm: sobrepEmendaCm,
        areaUtilAjustadaLabel,
        instrucaoAlmoxarifado: buildInstrucaoAlmoxarifado({
          substratoTipo,
          folhasInteirasEstoque: folhasInteiras,
          folhasBrutasMaquina: folhasMaq,
          formatoCorteLabel,
          cutWCm: resolvedCutWCm,
          cutHCm: resolvedCutHCm,
          stockWCm,
          stockHCm,
          bandejasQtd,
          metrosLineares: metrosLin,
          metrosQuadrados: metrosM2,
          setupExtra: setupExtraTexto,
        }),
        estruturaMetalon,
      };
    });

    planos.push(...itemPlanos);

    const pushRot = (rot: OsRoteiroEtapa) => {
      let id = rot.id;
      if (seenRotIds.has(id)) {
        id = `${id}-it${numeroItem}`;
      }
      seenRotIds.add(id);
      roteiro.push({ ...rot, id });
    };

    for (const pl of itemPlanos) {
      const tiragemTexto =
        pl.substratoTipo === "bobina"
          ? `${formatNumberBR(pl.metrosLinearesBobina, 2, 2)} m`
          : pl.substratoTipo === "chapa"
            ? `${pl.folhasInteirasEstoque} chapa(s)`
            : `${pl.folhasBrutasMaquina.toLocaleString("pt-BR")} fls`;
      const densidadeTexto = pl.densidade === "Media" ? "Média" : pl.densidade;
      const setupRotExtra =
        pl.substratoTipo === "chapa" && pl.corteChapaConfig
          ? formatCorteChapaResumoOs(pl.corteChapaConfig)
          : pl.substratoTipo === "bobina"
            ? formatBobinaSetupResumoOs(
                pl.bobinaNestingConfig,
                pl.sobraAcabamentoConfig,
                pl.comercialWCm,
                pl.comercialHCm,
              )
            : "";
      const etapaChapaLabel =
        pl.corteChapaConfig?.modoCorte === "laser"
          ? "Corte a Laser"
          : pl.corteChapaConfig?.modoCorte === "router_cnc"
            ? "Corte CNC / Router"
            : "Corte / Preparação";
      pushRot({
        id: `rot-imp-${pl.planoId}`,
        itemId: itemDraft.id,
        numeroItem,
        itemTitulo: tituloItemClean,
        etapa:
          pl.cores === "sem_impressao"
            ? pl.substratoTipo === "chapa"
              ? etapaChapaLabel
              : "Corte / Preparação"
            : "Impressão",
        planoNome: pl.nome,
        equipamentoProcesso: pl.maquinaNome,
        tiragemText: tiragemTexto,
        tempoMin: Math.max(5, Math.round(pl.tempoMin)),
        parametros: [
          pl.cores === "sem_impressao"
            ? `Sem Impressão • Imposição ${pl.effectiveUp} pçs/lado${pl.machineVelocidadeLabel ? ` • ${pl.machineVelocidadeLabel}` : ""}`
            : `${formatCoresResumoOs(pl.cores)} • Densidade ${densidadeTexto} • Imposição ${pl.effectiveUp} pçs/lado${pl.machineVelocidadeLabel ? ` • ${pl.machineVelocidadeLabel}` : ""}`,
          setupRotExtra,
        ]
          .filter(Boolean)
          .join(" • "),
      });

      if (pl.estruturaMetalon) {
        const m = pl.estruturaMetalon;
        pushRot({
          id: `rot-met-${pl.planoId}`,
          itemId: itemDraft.id,
          numeroItem,
          itemTitulo: tituloItemClean,
          etapa: "Serralheria / Solda",
          planoNome: pl.nome,
          equipamentoProcesso: `Quadro ${m.perfilLabel}`,
          tiragemText: `${m.totalBarrasEstoque} barra(s) 6,00m (${formatNumberBR(m.pesoTotalKg, 1, 1)} kg)`,
          tempoMin: Math.max(45, Math.round(m.metrosLinearesTotais * 5)),
          parametros: `${m.totalMontantesVerticaisPorQuadro} montantes verticais (vão ${formatNumberBR(m.vaoVerticalCm, 1, 1)} cm) • quadro ${formatNumberBR(m.larguraCm, 1, 1)}×${formatNumberBR(m.alturaCm, 1, 1)} cm`,
        });
      }
    }

    const acabNamesForResumo: string[] = [];
    for (const acCalc of calcItem?.acabamentos ?? []) {
      if (!acCalc.checked) continue;
      const acDraft = itemDraft.acabamentos.find((a) => a.id === acCalc.id);
      const finishCat = catalog.finishes.find(
        (f) => f.preset_origem_codigo === acDraft?.acabamentoCodigo,
      );
      const usesSheet = acCalc.unidadeCalculo === "folha" || acCalc.unidadeCalculo === "chapa";

      // Resolve planos específicos do acabamento (quando vinculado a um ou mais planos)
      const targetPlanoIds = new Set<string>([
        ...(Array.isArray(acDraft?.planoIds) ? acDraft.planoIds : []),
        ...(acDraft?.planoId ? [acDraft.planoId] : []),
      ]);
      const matchedItemPlanos =
        targetPlanoIds.size > 0
          ? itemPlanos.filter((_, pIdx) => {
              const rawPl = itemDraft.planos[pIdx];
              return rawPl ? targetPlanoIds.has(rawPl.id) : false;
            })
          : itemPlanos;
      const effectivePlanos = matchedItemPlanos.length > 0 ? matchedItemPlanos : itemPlanos;
      const baseFl =
        effectivePlanos.reduce((s, p) => s + (p.folhasBrutasMaquina || 0), 0) ||
        itemDraft.quantidade;
      const planoNomeAlvo =
        effectivePlanos.length === 1
          ? effectivePlanos[0]!.nome
          : effectivePlanos.length < itemPlanos.length
            ? effectivePlanos.map((p) => p.nome).join(", ")
            : itemPlanos.length > 1
              ? "Todos os planos"
              : (itemPlanos[0]?.nome ?? "Plano #1");

      const velHora = finishCat?.velocidade_hora ?? acDraft?.velocidadeHoraAuto ?? 0;
      const setupMin = finishCat?.tempo_setup_min ?? acDraft?.tempoSetupMinAuto ?? 0;
      const estRunMin = velHora > 0 ? ((usesSheet ? baseFl : itemDraft.quantidade) / velHora) * 60 : 0;
      const estTempoMin =
        acCalc.tempoMin !== undefined && acCalc.tempoMin > 0
          ? Math.max(1, Math.round(acCalc.tempoMin))
          : Math.max(5, Math.round(setupMin + estRunMin));

      const acNomeClean = sanitizeTextoSemTerceirizacao(acCalc.nome, "Acabamento");
      if (acNomeClean && !acabNamesForResumo.includes(acNomeClean)) {
        acabNamesForResumo.push(acNomeClean);
      }

      pushRot({
        id: `rot-acab-${itemDraft.id}-${acCalc.id}`,
        itemId: itemDraft.id,
        numeroItem,
        itemTitulo: tituloItemClean,
        etapa: acCalc.tipoF5 === "3os" ? "Serviço Terceirizado" : "Acabamento",
        planoNome: planoNomeAlvo,
        equipamentoProcesso: acCalc.nome,
        tiragemText: `${(usesSheet ? baseFl : itemDraft.quantidade).toLocaleString("pt-BR")} ${usesSheet ? "fls" : itemDraft.unidadeComercial}`,
        tempoMin: estTempoMin,
        parametros: acDraft?.fornecedorObs?.trim()
          ? acDraft.fornecedorObs.trim()
          : acCalc.detalhe || `Padrão técnico (${acCalc.categoria})`,
      });
    }

    for (const m of itemDraft.insumosAvulsos) {
      insumosExtras.push({
        itemId: itemDraft.id,
        numeroItem,
        itemTitulo: tituloItemClean,
        nome: m.nome,
        quantidade: m.quantidade,
        unidade: m.unidade,
      });
    }
    for (const ln of calcItem?.f5Linhas ?? []) {
      if (ln.tipo === "MP" && ln.planoNumero === null && ln.quantidade > 0) {
        insumosExtras.push({
          itemId: itemDraft.id,
          numeroItem,
          itemTitulo: tituloItemClean,
          nome: ln.descricao,
          quantidade: ln.quantidade,
          unidade: ln.unidade,
        });
      }
    }

    const especParts = itemPlanos
      .map((pl) => {
        const segs = [
          `${formatNumberBR(pl.comercialWCm, 0, 1)}×${formatNumberBR(pl.comercialHCm, 0, 1)} cm`,
          formatCoresResumoOs(pl.cores),
          pl.substratoNome,
        ].filter(Boolean);
        return itemPlanos.length > 1 ? `${pl.nome}: ${segs.join(" • ")}` : segs.join(" • ");
      })
      .filter(Boolean);

    const valorTotalItem = singleSelectedOfSingleQuote
      ? Math.round(calculado.valorFinalComTaxas * 100) / 100
      : Math.round((calcItem?.valorVendaItemComTaxas ?? 0) * 100) / 100;
    const valorUnitarioItem =
      Math.round((valorTotalItem / Math.max(1, itemDraft.quantidade)) * 100) / 100;

    itensSnapshot.push({
      itemId: itemDraft.id,
      numeroItem,
      tituloServico: tituloItemClean,
      tipoOrcamentoNome: tipoItemClean,
      quantidade: itemDraft.quantidade,
      unidadeComercial: itemDraft.unidadeComercial,
      valorUnitario: valorUnitarioItem,
      valorTotal: valorTotalItem,
      prazoDiasUteis: itemDraft.prazoDiasUteis ?? null,
      especificacaoResumo: especParts.join(" | "),
      acabamentosResumo: acabNamesForResumo.join(", "),
      observacoes: itemDraft.observacoesComerciais?.trim() || null,
    });
  }

  const firstItemDraft = orcamento.itens[resolvedIndexes[0] ?? 0]!;
  const isMultiItem = itensSnapshot.length > 1;
  const maxPrazoDias =
    resolvedIndexes.reduce(
      (mx, idx) => Math.max(mx, Math.trunc(Number(orcamento.itens[idx]?.prazoDiasUteis) || 0)),
      0,
    ) || 4;
  const somaItensSelecionados =
    Math.round(itensSnapshot.reduce((acc, it) => acc + it.valorTotal, 0) * 100) / 100;
  const allQuoteItemsSelected = resolvedIndexes.length === orcamento.itens.length;
  const valorItemOs =
    singleSelectedOfSingleQuote || allQuoteItemsSelected
      ? Math.round(calculado.valorFinalComTaxas * 100) / 100
      : somaItensSelecionados;

  const ratioSelecao =
    calculado.valorFinalComTaxas > 0
      ? Math.min(1, valorItemOs / calculado.valorFinalComTaxas)
      : 1;
  const valorEntradaPrevisto = calculado.exigeEntrada
    ? Math.round(calculado.valorEntrada * ratioSelecao * 100) / 100
    : 0;
  const valorSaldoPrevisto = Math.max(0, Math.round((valorItemOs - valorEntradaPrevisto) * 100) / 100);

  const nowIso = new Date().toISOString();
  const pagamentos: OsPagamentoRecord[] = [];
  const taxaPrevista = computeTaxaPagamentoOs(
    orcamento.formaPagamento,
    orcamento.parcelasCredito,
    configFinanceira,
  );

  if (calculado.exigeEntrada && valorEntradaPrevisto > 0) {
    const entradaPaid = Boolean(params.marcarSinalPago);
    const pctSinal = Math.round((valorEntradaPrevisto / Math.max(1, valorItemOs)) * 100);
    pagamentos.push({
      id: `pag-${params.nextSeq}-1`,
      ordem: 1,
      descricao: `Sinal ${pctSinal}% — ${orcamento.formaPagamento}`,
      formaPagamento: orcamento.formaPagamento,
      parcelas: 1,
      valorBruto: valorEntradaPrevisto,
      taxaPct: orcamento.formaPagamento === "Pix" || orcamento.formaPagamento === "Dinheiro" ? 0 : taxaPrevista,
      taxaRepassada: false,
      valorLiquido: computeValorLiquidoPagamento(
        valorEntradaPrevisto,
        orcamento.formaPagamento === "Pix" || orcamento.formaPagamento === "Dinheiro" ? 0 : taxaPrevista,
        false,
      ),
      status: entradaPaid ? "pago" : "pendente",
      dataVencimento: nowIso.slice(0, 10),
      pagoEm: entradaPaid ? nowIso : null,
      observacao: null,
      criadoEm: nowIso,
    });
    if (valorSaldoPrevisto > 0.05) {
      pagamentos.push({
        id: `pag-${params.nextSeq}-2`,
        ordem: 2,
        descricao: `Saldo na entrega — ${orcamento.formaPagamento}`,
        formaPagamento: orcamento.formaPagamento,
        parcelas: orcamento.parcelasCredito,
        valorBruto: valorSaldoPrevisto,
        taxaPct: taxaPrevista,
        taxaRepassada: false,
        valorLiquido: computeValorLiquidoPagamento(valorSaldoPrevisto, taxaPrevista, false),
        status: "pendente",
        dataVencimento: addBusinessDaysIso(maxPrazoDias).slice(0, 10),
        pagoEm: null,
        observacao: "Receber na liberação / entrega",
        criadoEm: nowIso,
      });
    }
  } else if (valorItemOs > 0) {
    const venc = new Date();
    venc.setDate(
      venc.getDate() + (orcamento.condicaoPagamento === "faturado" ? orcamento.prazoFaturamentoDias : 0),
    );
    const isPaidAvista = Boolean(params.marcarSinalPago) && orcamento.condicaoPagamento === "a_vista";
    pagamentos.push({
      id: `pag-${params.nextSeq}-1`,
      ordem: 1,
      descricao:
        orcamento.condicaoPagamento === "faturado"
          ? `Faturado ${orcamento.prazoFaturamentoDias} dias — Boleto PJ`
          : orcamento.formaPagamento === "CartaoCredito" && orcamento.parcelasCredito > 1
            ? `Cartão Crédito ${orcamento.parcelasCredito}×`
            : `À Vista — ${orcamento.formaPagamento}`,
      formaPagamento: orcamento.formaPagamento,
      parcelas: orcamento.parcelasCredito,
      valorBruto: valorItemOs,
      taxaPct: taxaPrevista,
      taxaRepassada: false,
      valorLiquido: computeValorLiquidoPagamento(valorItemOs, taxaPrevista, false),
      status: isPaidAvista ? "pago" : "pendente",
      dataVencimento: venc.toISOString().slice(0, 10),
      pagoEm: isPaidAvista ? nowIso : null,
      observacao: orcamento.condicaoPagamentoTexto,
      criadoEm: nowIso,
    });
  }

  const anyInstalacao = resolvedIndexes.some((idx) => orcamento.itens[idx]?.instalacao?.ativo);
  const instrucoesItens = resolvedIndexes
    .map((idx, pos) => {
      const txt = orcamento.itens[idx]?.instrucoesTecnicasInternas?.trim();
      if (!txt) return "";
      const title = itensSnapshot[pos]?.tituloServico ?? `Item ${pos + 1}`;
      return isMultiItem ? `[Item ${String(pos + 1).padStart(2, "0")} — ${title}] ${txt}` : txt;
    })
    .filter(Boolean);
  const instrucoesFinal = [orcamento.instrucoesTecnicasInternas?.trim() ?? "", ...instrucoesItens]
    .filter(Boolean)
    .join("\n");

  return {
    numeroSequencial: params.nextSeq,
    codigoExibicao: formatCodigoOs(params.nextSeq),
    orcamentoId: orcamento.id,
    orcamentoCodigo: orcamento.codigoExibicao,
    orcamentoItemId: isMultiItem ? null : firstItemDraft.id,
    leadId: orcamento.leadId ?? null,
    contactId: orcamento.contactId ?? null,
    alertaNegocioPerdido: false,
    cliente: {
      ...orcamento.cliente,
      telefoneEmpresa: matchedClient?.telefone_empresa ?? null,
    },
    vendedorNome: orcamento.vendedorNome,
    tituloServico: isMultiItem
      ? itensSnapshot.map((i) => i.tituloServico).join(" + ")
      : (itensSnapshot[0]?.tituloServico ?? firstItemDraft.tituloServico),
    tipoOrcamentoNome: isMultiItem
      ? `${itensSnapshot.length} Itens`
      : (itensSnapshot[0]?.tipoOrcamentoNome ?? "Produção Gráfica"),
    quantidade: isMultiItem ? itensSnapshot.length : firstItemDraft.quantidade,
    unidadeComercial: isMultiItem ? "Itens" : firstItemDraft.unidadeComercial,
    prazoEntrega: addBusinessDaysIso(maxPrazoDias),
    modalidadeEntrega:
      params.modalidadeEntrega ??
      (anyInstalacao ? "Instalação em Campo / Fachada" : "Retirada no Balcão"),
    localEntrega: orcamento.cliente.enderecoCompleto ?? null,
    etapaKanban: params.etapaInicial ?? "aguardando_arte",
    statusArte: params.statusArteInicial ?? "pendente",
    bloquearProducaoSemSinal: calculado.exigeEntrada,
    condicaoPagamento: orcamento.condicaoPagamento,
    condicaoPagamentoTexto: orcamento.condicaoPagamentoTexto,
    formaPagamentoPrevista: orcamento.formaPagamento,
    valorTotal: valorItemOs,
    valorEntradaPrevisto,
    instrucoesTecnicas: instrucoesFinal,
    checklist: DEFAULT_OS_CHECKLIST.map((c) => ({ ...c })),
    snapshotProducao: {
      itens: itensSnapshot,
      planos,
      roteiro,
      insumosExtras,
    },
    pagamentos,
    documentosFiscais: [],
    ordemColuna: 0,
    ativo: true,
  };
}
