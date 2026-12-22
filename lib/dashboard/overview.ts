/**
 * Motor puro de agregação da Dashboard Executiva da Gráfica.
 *
 * Sem acesso a banco — recebe linhas já filtradas pela organização e devolve
 * KPIs com variação real vs período anterior, distribuição de produção (O.S.),
 * funil de orçamentos, alertas do dia e evolução mensal de 6 meses com sparklines.
 */

export type DashboardPeriodo =
  | "mes_atual"
  | "mes_anterior"
  | "ultimos_30d"
  | "trimestre"
  | "ano";

export interface IntervaloDatas {
  de: string; // YYYY-MM-DD
  ate: string; // YYYY-MM-DD
  prevDe: string;
  prevAte: string;
  label: string;
  prevLabel: string;
}

export interface OrcamentoRowLite {
  id: string;
  status: string | null;
  valor_total: number | string | null;
  custo_total: number | string | null;
  lucro_liquido: number | string | null;
  created_at: string | null;
}

export interface OsRowLite {
  id: string;
  codigo_exibicao: string | null;
  titulo_servico: string | null;
  cliente_nome: string;
  etapa_kanban: string | null;
  prazo_entrega: string | null;
  valor_total: number | string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface FinanceiroRowLite {
  id: string;
  tipo: string | null;
  status: string | null;
  valor_bruto: number | string | null;
  valor_liquido: number | string | null;
  data_emissao: string | null;
  data_vencimento: string | null;
  pago_em: string | null;
}

export interface LeadRowLite {
  id: string;
  source: string | null;
  created_at: string | null;
}

export interface DashboardEvolucaoMes {
  competencia: string; // YYYY-MM
  label: string; // ex.: "Dez/26"
  orcamentos: number;
  aprovados: number;
  taxaAprovacaoPct: number;
  osConcluidas: number;
  faturamento: number;
  despesas: number;
  saldo: number;
  /** 4 pontos semanais dentro do mês para desenhar o sparkline de tendência */
  sparkline: number[];
}

export interface DashboardOverviewPayload {
  periodo: {
    codigo: DashboardPeriodo;
    de: string;
    ate: string;
    label: string;
    prevLabel: string;
    atualizadoEm: string;
  };
  kpis: {
    faturamento: {
      atual: number;
      anterior: number;
      deltaPct: number | null;
    };
    caixa: {
      recebido: number;
      aReceberAberto: number;
      despesas: number;
      despesasAnterior: number;
      despesasDeltaPct: number | null;
      saldo: number;
      saldoProjetado: number;
    };
    orcamentos: {
      total: number;
      anterior: number;
      deltaPct: number | null;
      aprovados: number;
      emAberto: number;
      recusados: number;
      taxaConversaoPct: number;
      prevTaxaConversaoPct: number;
      ticketMedio: number;
      valorAprovado: number;
      valorEmAberto: number;
      margemMediaPct: number;
    };
    producao: {
      ativas: number;
      atrasadas: number;
      prontasRetirada: number;
      entreguesPeriodo: number;
      entreguesAnterior: number;
      valorEmProducao: number;
    };
    anuncios: {
      metaConectado: boolean;
      googleConectado: boolean;
      leadsTotalPeriodo: number;
      leadsAnterior: number;
      leadsDeltaPct: number | null;
      leadsAnunciosPeriodo: number;
    };
  };
  producaoPorEtapa: Array<{
    etapa: string;
    label: string;
    count: number;
    pct: number;
    valor: number;
    cor: string;
  }>;
  funilOrcamentos: Array<{
    key: string;
    label: string;
    count: number;
    pct: number;
    cor: string;
  }>;
  alertas: {
    osAtrasadas: Array<{
      id: string;
      codigo: string;
      cliente: string;
      titulo: string;
      prazo: string;
    }>;
    vencendoHojeCount: number;
    vencendoHojeValor: number;
    vencidosCount: number;
    vencidosValor: number;
    prontasRetiradaCount: number;
  };
  evolucaoMensal: DashboardEvolucaoMes[];
}

const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

const ETAPAS_PRODUCAO: ReadonlyArray<{ key: string; label: string; cor: string }> = [
  { key: "aguardando_arte", label: "Aguardando Arte", cor: "#64748b" },
  { key: "aprovacao_cliente", label: "Aprovação Cliente", cor: "#d97706" },
  { key: "pre_impressao", label: "Pré-impressão", cor: "#0284c7" },
  { key: "em_producao", label: "Em Produção", cor: "#2563eb" },
  { key: "acabamento", label: "Acabamento", cor: "#7c3aed" },
  { key: "pronto_retirada", label: "Pronto p/ Retirada", cor: "#059669" },
];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function dayKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw).slice(0, 10);
}

function monthKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw).slice(0, 7);
}

function inRange(dateRaw: string | null | undefined, de: string, ate: string): boolean {
  const d = dayKey(dateRaw);
  return d !== "" && d >= de && d <= ate;
}

function calcDeltaPct(atual: number, anterior: number): number | null {
  if (anterior <= 0) {
    return atual > 0 ? 100 : null;
  }
  return round1(((atual - anterior) / anterior) * 100);
}

function num(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function labelCompetencia(ym: string): string {
  const [y, m] = ym.split("-");
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${MESES_CURTOS[idx]}/${(y ?? "").slice(-2)}`;
}

export function resolverIntervaloPeriodo(
  periodo: DashboardPeriodo,
  agora: Date = new Date(),
): IntervaloDatas {
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const hoje = new Date(ano, mes, agora.getDate());

  if (periodo === "mes_anterior") {
    const start = new Date(ano, mes - 1, 1);
    const end = new Date(ano, mes, 0);
    const prevStart = new Date(ano, mes - 2, 1);
    const prevEnd = new Date(ano, mes - 1, 0);
    return {
      de: toIsoDate(start),
      ate: toIsoDate(end),
      prevDe: toIsoDate(prevStart),
      prevAte: toIsoDate(prevEnd),
      label: `${MESES_CURTOS[start.getMonth()]}/${start.getFullYear()}`,
      prevLabel: `${MESES_CURTOS[prevStart.getMonth()]}/${prevStart.getFullYear()}`,
    };
  }

  if (periodo === "ultimos_30d") {
    const start = addDays(hoje, -29);
    const prevEnd = addDays(start, -1);
    const prevStart = addDays(prevEnd, -29);
    return {
      de: toIsoDate(start),
      ate: toIsoDate(hoje),
      prevDe: toIsoDate(prevStart),
      prevAte: toIsoDate(prevEnd),
      label: "Últimos 30 dias",
      prevLabel: "30 dias anteriores",
    };
  }

  if (periodo === "trimestre") {
    const start = new Date(ano, mes - 2, 1);
    const prevEnd = new Date(ano, mes - 2, 0);
    const prevStart = new Date(ano, mes - 5, 1);
    return {
      de: toIsoDate(start),
      ate: toIsoDate(hoje),
      prevDe: toIsoDate(prevStart),
      prevAte: toIsoDate(prevEnd),
      label: "Últimos 3 meses",
      prevLabel: "Trimestre anterior",
    };
  }

  if (periodo === "ano") {
    const start = new Date(ano, 0, 1);
    const prevStart = new Date(ano - 1, 0, 1);
    const prevEnd = new Date(ano - 1, mes, agora.getDate());
    return {
      de: toIsoDate(start),
      ate: toIsoDate(hoje),
      prevDe: toIsoDate(prevStart),
      prevAte: toIsoDate(prevEnd),
      label: `Ano ${ano}`,
      prevLabel: `Mesmo período de ${ano - 1}`,
    };
  }

  // mes_atual (padrão)
  const start = new Date(ano, mes, 1);
  const prevStart = new Date(ano, mes - 1, 1);
  const prevEnd = new Date(ano, mes, 0);
  return {
    de: toIsoDate(start),
    ate: toIsoDate(hoje),
    prevDe: toIsoDate(prevStart),
    prevAte: toIsoDate(prevEnd),
    label: `${MESES_CURTOS[mes]}/${ano}`,
    prevLabel: `${MESES_CURTOS[prevStart.getMonth()]}/${prevStart.getFullYear()}`,
  };
}

function financeiroDataRef(row: FinanceiroRowLite): string | null {
  if (row.status === "pago" && row.pago_em) return row.pago_em;
  return row.data_vencimento || row.data_emissao;
}

function financeiroValor(row: FinanceiroRowLite): number {
  const liq = num(row.valor_liquido);
  return liq > 0 ? liq : num(row.valor_bruto);
}

function ehOrigemAnuncio(source: string | null | undefined): boolean {
  if (!source) return false;
  return /(meta|facebook|instagram|fb|ig|google|adwords|ads|cpc|paid|trafego|tráfego)/i.test(
    source,
  );
}

export function montarDashboardOverview(args: {
  periodo: DashboardPeriodo;
  orcamentos: readonly OrcamentoRowLite[];
  ordens: readonly OsRowLite[];
  lancamentos: readonly FinanceiroRowLite[];
  leads: readonly LeadRowLite[];
  metaConectado: boolean;
  googleConectado: boolean;
  agora?: Date;
}): DashboardOverviewPayload {
  const agora = args.agora ?? new Date();
  const hojeStr = toIsoDate(agora);
  const nowMs = agora.getTime();
  const intervalo = resolverIntervaloPeriodo(args.periodo, agora);

  // ── 1. Orçamentos ──────────────────────────────────────────────────────────
  const orcAtual = args.orcamentos.filter((o) =>
    inRange(o.created_at, intervalo.de, intervalo.ate),
  );
  const orcPrev = args.orcamentos.filter((o) =>
    inRange(o.created_at, intervalo.prevDe, intervalo.prevAte),
  );

  const isAprovado = (st: string | null) => st === "aprovado" || st === "convertido_os";
  const isEmAberto = (st: string | null) => st === "rascunho" || st === "enviado" || !st;
  const isRecusado = (st: string | null) => st === "recusado" || st === "cancelado";

  const aprovAtual = orcAtual.filter((o) => isAprovado(o.status));
  const abertoAtual = orcAtual.filter((o) => isEmAberto(o.status));
  const recusadoAtual = orcAtual.filter((o) => isRecusado(o.status));
  const aprovPrev = orcPrev.filter((o) => isAprovado(o.status));

  const valorAprovado = round2(aprovAtual.reduce((s, o) => s + num(o.valor_total), 0));
  const valorAprovadoPrev = round2(aprovPrev.reduce((s, o) => s + num(o.valor_total), 0));
  const lucroAprovado = round2(aprovAtual.reduce((s, o) => s + num(o.lucro_liquido), 0));
  const valorEmAberto = round2(abertoAtual.reduce((s, o) => s + num(o.valor_total), 0));

  const taxaConversaoPct =
    orcAtual.length > 0 ? round1((aprovAtual.length / orcAtual.length) * 100) : 0;
  const prevTaxaConversaoPct =
    orcPrev.length > 0 ? round1((aprovPrev.length / orcPrev.length) * 100) : 0;
  const ticketMedio = aprovAtual.length > 0 ? round2(valorAprovado / aprovAtual.length) : 0;
  const margemMediaPct = valorAprovado > 0 ? round1((lucroAprovado / valorAprovado) * 100) : 0;

  const totalFunil = Math.max(1, aprovAtual.length + abertoAtual.length + recusadoAtual.length);
  const funilOrcamentos = [
    {
      key: "aprovados",
      label: "Aprovados / O.S.",
      count: aprovAtual.length,
      pct: orcAtual.length > 0 ? round1((aprovAtual.length / totalFunil) * 100) : 0,
      cor: "#059669",
    },
    {
      key: "em_aberto",
      label: "Em Negociação",
      count: abertoAtual.length,
      pct: orcAtual.length > 0 ? round1((abertoAtual.length / totalFunil) * 100) : 0,
      cor: "#2563eb",
    },
    {
      key: "perdidos",
      label: "Recusados",
      count: recusadoAtual.length,
      pct: orcAtual.length > 0 ? round1((recusadoAtual.length / totalFunil) * 100) : 0,
      cor: "#dc2626",
    },
  ];

  // ── 2. Financeiro ──────────────────────────────────────────────────────────
  const lancAtivos = args.lancamentos.filter((l) => l.status !== "cancelado");
  let recebidoPeriodo = 0;
  let receberPrevistoPeriodo = 0;
  let receberAnterior = 0;
  let despesasPeriodo = 0;
  let despesasPagasPeriodo = 0;
  let despesasAnterior = 0;
  let aReceberAberto = 0;
  let vencendoHojeCount = 0;
  let vencendoHojeValor = 0;
  let vencidosCount = 0;
  let vencidosValor = 0;

  for (const l of lancAtivos) {
    const val = financeiroValor(l);
    const ref = financeiroDataRef(l);
    const venc = dayKey(l.data_vencimento);
    const isReceber = l.tipo === "receber";
    const isPagar = l.tipo === "pagar";
    const isPago = l.status === "pago";

    if (isReceber && !isPago) {
      aReceberAberto += val;
      if (venc && venc === hojeStr) {
        vencendoHojeCount += 1;
        vencendoHojeValor += val;
      } else if (venc && venc < hojeStr) {
        vencidosCount += 1;
        vencidosValor += val;
      }
    }

    if (inRange(ref, intervalo.de, intervalo.ate)) {
      if (isReceber) {
        receberPrevistoPeriodo += val;
        if (isPago) recebidoPeriodo += val;
      } else if (isPagar) {
        despesasPeriodo += val;
        if (isPago) despesasPagasPeriodo += val;
      }
    } else if (inRange(ref, intervalo.prevDe, intervalo.prevAte)) {
      if (isReceber) receberAnterior += val;
      else if (isPagar) despesasAnterior += val;
    }
  }

  // Se o financeiro ainda não teve lançamentos no período, usa faturamento aprovado dos orçamentos
  const faturamentoAtual = round2(
    receberPrevistoPeriodo > 0 ? receberPrevistoPeriodo : valorAprovado,
  );
  const faturamentoAnterior = round2(
    receberAnterior > 0 ? receberAnterior : valorAprovadoPrev,
  );

  // ── 3. Produção / O.S. ─────────────────────────────────────────────────────
  const osAtivas = args.ordens.filter(
    (o) => o.etapa_kanban !== "entregue" && o.etapa_kanban !== "cancelada",
  );
  let osAtrasadasCount = 0;
  let osProntasCount = 0;
  let valorEmProducao = 0;
  const alertasAtrasadas: DashboardOverviewPayload["alertas"]["osAtrasadas"] = [];
  const mapaEtapas = new Map<string, { count: number; valor: number }>();

  for (const os of osAtivas) {
    const etapa = os.etapa_kanban || "aguardando_arte";
    const val = num(os.valor_total);
    valorEmProducao += val;
    if (etapa === "pronto_retirada") osProntasCount += 1;

    const prevEt = mapaEtapas.get(etapa) ?? { count: 0, valor: 0 };
    mapaEtapas.set(etapa, { count: prevEt.count + 1, valor: prevEt.valor + val });

    const prazoStr = os.prazo_entrega ?? "";
    const prazoMs = prazoStr ? new Date(prazoStr).getTime() : NaN;
    if (Number.isFinite(prazoMs) && prazoMs < nowMs) {
      osAtrasadasCount += 1;
      if (alertasAtrasadas.length < 5) {
        alertasAtrasadas.push({
          id: os.id,
          codigo: os.codigo_exibicao || os.id.slice(0, 6),
          cliente: os.cliente_nome,
          titulo: os.titulo_servico || "Ordem de Serviço",
          prazo: prazoStr.slice(0, 10),
        });
      }
    }
  }

  const entreguesPeriodo = args.ordens.filter(
    (o) =>
      o.etapa_kanban === "entregue" &&
      inRange(o.updated_at || o.created_at, intervalo.de, intervalo.ate),
  ).length;
  const entreguesAnterior = args.ordens.filter(
    (o) =>
      o.etapa_kanban === "entregue" &&
      inRange(o.updated_at || o.created_at, intervalo.prevDe, intervalo.prevAte),
  ).length;

  const totalAtivasDen = Math.max(1, osAtivas.length);
  const producaoPorEtapa = ETAPAS_PRODUCAO.map((meta) => {
    const hit = mapaEtapas.get(meta.key) ?? { count: 0, valor: 0 };
    return {
      etapa: meta.key,
      label: meta.label,
      count: hit.count,
      pct: osAtivas.length > 0 ? round1((hit.count / totalAtivasDen) * 100) : 0,
      valor: round2(hit.valor),
      cor: meta.cor,
    };
  });

  // ── 4. Leads & Anúncios ────────────────────────────────────────────────────
  const leadsAtual = args.leads.filter((l) =>
    inRange(l.created_at, intervalo.de, intervalo.ate),
  );
  const leadsAnterior = args.leads.filter((l) =>
    inRange(l.created_at, intervalo.prevDe, intervalo.prevAte),
  );
  const leadsAnunciosPeriodo = leadsAtual.filter((l) => ehOrigemAnuncio(l.source)).length;

  // ── 5. Evolução Mensal (últimos 6 meses reais + 4 pontos semanais/sparkline)
  const mesesChaves: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    mesesChaves.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const evolucaoMensal: DashboardEvolucaoMes[] = mesesChaves.map((ym) => {
    const orcsMes = args.orcamentos.filter((o) => monthKey(o.created_at) === ym);
    const aprovsMes = orcsMes.filter((o) => isAprovado(o.status));
    const osConclMes = args.ordens.filter(
      (o) => o.etapa_kanban === "entregue" && monthKey(o.updated_at || o.created_at) === ym,
    ).length;

    const lancMes = lancAtivos.filter((l) => monthKey(financeiroDataRef(l)) === ym);
    let fatMes = 0;
    let despMes = 0;
    const semanas = [0, 0, 0, 0];

    for (const l of lancMes) {
      const val = financeiroValor(l);
      const ref = financeiroDataRef(l);
      const dia = Math.max(1, Math.min(31, Number(dayKey(ref).slice(8, 10)) || 1));
      const weekIdx = Math.min(3, Math.floor((dia - 1) / 8));
      if (l.tipo === "receber") {
        fatMes += val;
        semanas[weekIdx] = (semanas[weekIdx] ?? 0) + val;
      } else if (l.tipo === "pagar") {
        despMes += val;
      }
    }

    // Fallback de faturamento e sparkline pelos orçamentos aprovados se não houver lançamento financeiro no mês
    if (fatMes === 0 && aprovsMes.length > 0) {
      for (const o of aprovsMes) {
        const val = num(o.valor_total);
        const dia = Math.max(1, Math.min(31, Number(dayKey(o.created_at).slice(8, 10)) || 1));
        const weekIdx = Math.min(3, Math.floor((dia - 1) / 8));
        fatMes += val;
        semanas[weekIdx] = (semanas[weekIdx] ?? 0) + val;
      }
    }

    return {
      competencia: ym,
      label: labelCompetencia(ym),
      orcamentos: orcsMes.length,
      aprovados: aprovsMes.length,
      taxaAprovacaoPct: orcsMes.length > 0 ? round1((aprovsMes.length / orcsMes.length) * 100) : 0,
      osConcluidas: osConclMes,
      faturamento: round2(fatMes),
      despesas: round2(despMes),
      saldo: round2(fatMes - despMes),
      sparkline: semanas.map((v) => round2(v)),
    };
  });

  return {
    periodo: {
      codigo: args.periodo,
      de: intervalo.de,
      ate: intervalo.ate,
      label: intervalo.label,
      prevLabel: intervalo.prevLabel,
      atualizadoEm: agora.toISOString(),
    },
    kpis: {
      faturamento: {
        atual: faturamentoAtual,
        anterior: faturamentoAnterior,
        deltaPct: calcDeltaPct(faturamentoAtual, faturamentoAnterior),
      },
      caixa: {
        recebido: round2(recebidoPeriodo),
        aReceberAberto: round2(aReceberAberto),
        despesas: round2(despesasPeriodo),
        despesasAnterior: round2(despesasAnterior),
        despesasDeltaPct: calcDeltaPct(despesasPeriodo, despesasAnterior),
        saldo: round2(recebidoPeriodo - despesasPagasPeriodo),
        saldoProjetado: round2(faturamentoAtual - despesasPeriodo),
      },
      orcamentos: {
        total: orcAtual.length,
        anterior: orcPrev.length,
        deltaPct: calcDeltaPct(orcAtual.length, orcPrev.length),
        aprovados: aprovAtual.length,
        emAberto: abertoAtual.length,
        recusados: recusadoAtual.length,
        taxaConversaoPct,
        prevTaxaConversaoPct,
        ticketMedio,
        valorAprovado,
        valorEmAberto,
        margemMediaPct,
      },
      producao: {
        ativas: osAtivas.length,
        atrasadas: osAtrasadasCount,
        prontasRetirada: osProntasCount,
        entreguesPeriodo,
        entreguesAnterior,
        valorEmProducao: round2(valorEmProducao),
      },
      anuncios: {
        metaConectado: args.metaConectado,
        googleConectado: args.googleConectado,
        leadsTotalPeriodo: leadsAtual.length,
        leadsAnterior: leadsAnterior.length,
        leadsDeltaPct: calcDeltaPct(leadsAtual.length, leadsAnterior.length),
        leadsAnunciosPeriodo,
      },
    },
    producaoPorEtapa,
    funilOrcamentos,
    alertas: {
      osAtrasadas: alertasAtrasadas,
      vencendoHojeCount,
      vencendoHojeValor: round2(vencendoHojeValor),
      vencidosCount,
      vencidosValor: round2(vencidosValor),
      prontasRetiradaCount: osProntasCount,
    },
    evolucaoMensal,
  };
}
