import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularOrcamentoCompleto,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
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
    planos: OsPlanoSnapshot[];
    roteiro: OsRoteiroEtapa[];
    insumosExtras: Array<{ nome: string; quantidade: number; unidade: string }>;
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

export function computeTaxaPagamentoOs(
  forma: FormaPagamentoOrcamento,
  parcelas: number,
  configFinanceira: ConfigFinanceiraCompleta,
): number {
  if (forma === "Pix") return configFinanceira.taxa_pix_pct ?? 0;
  if (forma === "Dinheiro" || forma === "BoletoPJ") return configFinanceira.taxa_dinheiro_pct ?? 0;
  if (forma === "CartaoDebito") return configFinanceira.taxa_debito_pct ?? 0;
  if (forma === "CartaoCredito") {
    const p = Math.min(12, Math.max(1, Math.round(parcelas || 1)));
    return configFinanceira.taxas_credito_parcelas_json?.[p] ?? 3.19;
  }
  return 0;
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
        ? os.pagamentos.map((p) =>
            p.formaPagamento === "CartaoCredito" && p.parcelas > 1
              ? `Crédito ${p.parcelas}×`
              : p.formaPagamento === "BoletoPJ"
                ? "Boleto PJ"
                : p.formaPagamento === "CartaoDebito"
                  ? "Débito"
                  : p.formaPagamento,
          )
        : [
            os.formaPagamentoPrevista === "BoletoPJ"
              ? "Boleto PJ"
              : os.formaPagamentoPrevista,
          ],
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
}): string {
  if (params.substratoTipo === "chapa") {
    return `Retirar ${params.folhasInteirasEstoque} chapa(s) (${params.stockWCm}×${params.stockHCm} cm) → usinar/cortar ${params.bandejasQtd} peça(s) conforme plano CNC`;
  }
  if (params.substratoTipo === "bobina") {
    return `Separar bobina ${params.stockWCm} cm → imprimir ${formatNumberBR(params.metrosLineares, 2, 2)} m lineares (${formatNumberBR(params.metrosQuadrados, 2, 2)} m² c/ sangria)`;
  }
  return `Retirar ${params.folhasInteirasEstoque} fls inteiras (${params.stockWCm}×${params.stockHCm} cm) → cortar em ${params.folhasBrutasMaquina} fls (${params.formatoCorteLabel} • ${formatNumberBR(params.cutWCm, 1, 1)}×${formatNumberBR(params.cutHCm, 1, 1)} cm)`;
}

export function buildOrdemServicoFromOrcamento(params: {
  orcamento: OrcamentoRecord;
  itemIndex?: number;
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
  const itemIdx = Math.min(Math.max(0, params.itemIndex ?? 0), Math.max(0, orcamento.itens.length - 1));
  const itemDraft = orcamento.itens[itemIdx]!;
  const calculado = calcularOrcamentoCompleto(orcamento, catalog, configFinanceira);
  const calcItem = calculado.itens[itemIdx]!;

  const matchedClient = params.clientes?.find(
    (c) =>
      c.id === orcamento.cliente.clienteId ||
      (orcamento.cliente.cpfCnpj && c.cpf_cnpj === orcamento.cliente.cpfCnpj),
  );
  const matchedTipo = params.produtos?.find((t) => t.id === itemDraft.tipoOrcamentoId);

  const planos: OsPlanoSnapshot[] = itemDraft.planos.map((planoDraft, idx) => {
    const calcPlano = calcItem.planos[idx];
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
    const stockWCm = pInput?.stockWidthCm ?? 66;
    const stockHCm = pInput?.stockHeightCm ?? 96;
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

    return {
      planoId: planoDraft.id,
      nome: planoDraft.nome,
      cores: planoDraft.cores,
      densidade: planoDraft.densidade,
      substratoId: calcPlano?.substrate?.id ?? null,
      substratoVariationId: null,
      substratoNome: pInput?.substratoNome ?? "Substrato cadastrado",
      substratoTipo,
      substratoLarguraCm: stockWCm,
      substratoAlturaCm: stockHCm,
      comercialWCm: planoDraft.larguraCm,
      comercialHCm: planoDraft.alturaCm,
      prodWCm: tel?.grossWCm ?? Math.round((planoDraft.larguraCm + itemDraft.sangriaMm / 5) * 100) / 100,
      prodHCm: tel?.grossHCm ?? Math.round((planoDraft.alturaCm + itemDraft.sangriaMm / 5) * 100) / 100,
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
      rotated: tel?.rotated ?? false,
      gripperMm: pInput?.gripperMm ?? 12,
      maquinaNome: calcPlano?.machine?.nome ?? "Equipamento padrão",
      maquinaCodigo: planoDraft.maquinaCodigo ?? null,
      machineVelocidadeLabel: calcPlano?.machineVelocidadeLabel ?? "",
      tempoMin: Math.round((calcPlano?.tempoMinAplicado ?? 0) * 10) / 10,
      metrosLinearesBobina: metrosLin,
      metrosQuadradosTotais: metrosM2,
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
      }),
      estruturaMetalon,
    };
  });

  const roteiro: OsRoteiroEtapa[] = [];
  for (const pl of planos) {
    const tiragemTexto =
      pl.substratoTipo === "bobina"
        ? `${formatNumberBR(pl.metrosLinearesBobina, 2, 2)} m`
        : pl.substratoTipo === "chapa"
          ? `${pl.folhasInteirasEstoque} chapa(s)`
          : `${pl.folhasBrutasMaquina.toLocaleString("pt-BR")} fls`;
    const densidadeTexto = pl.densidade === "Media" ? "Média" : pl.densidade;
    roteiro.push({
      id: `rot-imp-${pl.planoId}`,
      etapa:
        pl.cores === "sem_impressao"
          ? pl.substratoTipo === "chapa"
            ? "Corte CNC / Usinagem"
            : "Corte / Preparação"
          : "Impressão",
      planoNome: pl.nome,
      equipamentoProcesso: pl.maquinaNome,
      tiragemText: tiragemTexto,
      tempoMin: Math.max(5, Math.round(pl.tempoMin)),
      parametros:
        pl.cores === "sem_impressao"
          ? `Sem Impressão • Imposição ${pl.effectiveUp} pçs/lado${pl.machineVelocidadeLabel ? ` • ${pl.machineVelocidadeLabel}` : ""}`
          : `${pl.cores} cores • Densidade ${densidadeTexto} • Imposição ${pl.effectiveUp} pçs/lado${pl.machineVelocidadeLabel ? ` • ${pl.machineVelocidadeLabel}` : ""}`,
    });

    if (pl.estruturaMetalon) {
      const m = pl.estruturaMetalon;
      roteiro.push({
        id: `rot-met-${pl.planoId}`,
        etapa: "Serralheria / Solda",
        planoNome: pl.nome,
        equipamentoProcesso: `Quadro ${m.perfilLabel}`,
        tiragemText: `${m.totalBarrasEstoque} barra(s) 6,00m (${formatNumberBR(m.pesoTotalKg, 1, 1)} kg)`,
        tempoMin: Math.max(45, Math.round(m.metrosLinearesTotais * 5)),
        parametros: `${m.totalMontantesVerticaisPorQuadro} montantes verticais (vão ${formatNumberBR(m.vaoVerticalCm, 1, 1)} cm) • quadro ${formatNumberBR(m.larguraCm, 1, 1)}×${formatNumberBR(m.alturaCm, 1, 1)} cm`,
      });
    }
  }

  for (const acCalc of calcItem.acabamentos) {
    if (!acCalc.checked) continue;
    const acDraft = itemDraft.acabamentos.find((a) => a.id === acCalc.id);
    const finishCat = catalog.finishes.find(
      (f) => f.preset_origem_codigo === acDraft?.acabamentoCodigo,
    );
    const usesSheet = acCalc.unidadeCalculo === "folha" || acCalc.unidadeCalculo === "chapa";
    const baseFl = planos[0]?.folhasBrutasMaquina ?? itemDraft.quantidade;
    const velHora = finishCat?.velocidade_hora ?? acDraft?.velocidadeHoraAuto ?? 0;
    const setupMin = finishCat?.tempo_setup_min ?? acDraft?.tempoSetupMinAuto ?? 0;
    const estRunMin = velHora > 0 ? ((usesSheet ? baseFl : itemDraft.quantidade) / velHora) * 60 : 0;
    const estTempoMin =
      acCalc.tempoMin !== undefined && acCalc.tempoMin > 0
        ? Math.max(1, Math.round(acCalc.tempoMin))
        : Math.max(5, Math.round(setupMin + estRunMin));

    roteiro.push({
      id: `rot-acab-${acCalc.id}`,
      etapa: acCalc.tipoF5 === "3os" ? "Serviço Terceirizado" : "Acabamento",
      planoNome: itemDraft.planos.length > 1 ? "Todos os planos" : (planos[0]?.nome ?? "Plano #1"),
      equipamentoProcesso: acCalc.nome,
      tiragemText: `${(usesSheet ? baseFl : itemDraft.quantidade).toLocaleString("pt-BR")} ${usesSheet ? "fls" : itemDraft.unidadeComercial}`,
      tempoMin: estTempoMin,
      parametros: acDraft?.fornecedorObs?.trim()
        ? acDraft.fornecedorObs.trim()
        : acCalc.detalhe || `Padrão técnico (${acCalc.categoria})`,
    });
  }

  const ratioItem =
    calculado.valorFinalComTaxas > 0 && calculado.itens.length > 1
      ? calcItem.valorVendaItemComTaxas / calculado.valorFinalComTaxas
      : 1;
  const valorItemOs =
    calculado.itens.length > 1
      ? Math.round(calcItem.valorVendaItemComTaxas * 100) / 100
      : Math.round(calculado.valorFinalComTaxas * 100) / 100;
  const valorEntradaPrevisto = calculado.exigeEntrada
    ? Math.round(calculado.valorEntrada * ratioItem * 100) / 100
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
        dataVencimento: addBusinessDaysIso(itemDraft.prazoDiasUteis).slice(0, 10),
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

  return {
    numeroSequencial: params.nextSeq,
    codigoExibicao: formatCodigoOs(params.nextSeq),
    orcamentoId: orcamento.id,
    orcamentoCodigo: orcamento.codigoExibicao,
    orcamentoItemId: itemDraft.id,
    leadId: orcamento.leadId ?? null,
    contactId: orcamento.contactId ?? null,
    alertaNegocioPerdido: false,
    cliente: {
      ...orcamento.cliente,
      telefoneEmpresa: matchedClient?.telefone_empresa ?? null,
    },
    vendedorNome: orcamento.vendedorNome,
    tituloServico: itemDraft.tituloServico,
    tipoOrcamentoNome: matchedTipo?.nome ?? itemDraft.planos[0]?.nome ?? "Produção Gráfica",
    quantidade: itemDraft.quantidade,
    unidadeComercial: itemDraft.unidadeComercial,
    prazoEntrega: addBusinessDaysIso(itemDraft.prazoDiasUteis),
    modalidadeEntrega:
      params.modalidadeEntrega ??
      (itemDraft.instalacao.ativo ? "Instalação em Campo / Fachada" : "Retirada no Balcão"),
    localEntrega: orcamento.cliente.enderecoCompleto ?? null,
    etapaKanban: params.etapaInicial ?? "aguardando_arte",
    statusArte: params.statusArteInicial ?? "pendente",
    bloquearProducaoSemSinal: calculado.exigeEntrada,
    condicaoPagamento: orcamento.condicaoPagamento,
    condicaoPagamentoTexto: orcamento.condicaoPagamentoTexto,
    formaPagamentoPrevista: orcamento.formaPagamento,
    valorTotal: valorItemOs,
    valorEntradaPrevisto,
    instrucoesTecnicas: orcamento.instrucoesTecnicasInternas ?? "",
    checklist: DEFAULT_OS_CHECKLIST.map((c) => ({ ...c })),
    snapshotProducao: {
      planos,
      roteiro,
      insumosExtras: [
        ...itemDraft.insumosAvulsos.map((m) => ({
          nome: m.nome,
          quantidade: m.quantidade,
          unidade: m.unidade,
        })),
        ...(calcItem.f5Linhas ?? [])
          .filter((ln) => ln.tipo === "MP" && ln.planoNumero === null && ln.quantidade > 0)
          .map((ln) => ({
            nome: ln.descricao,
            quantidade: ln.quantidade,
            unidade: ln.unidade,
          })),
      ],
    },
    pagamentos,
    documentosFiscais: [],
    ordemColuna: 0,
    ativo: true,
  };
}
