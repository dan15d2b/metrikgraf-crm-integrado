export interface LeadFinanceiro {
  id: string;
  title: string;
  value_cents: number | null;
  currency?: string;
  stage_id: string;
  stage_name?: string;
  stage_slug?: string;
  is_won?: boolean;
  is_lost?: boolean;
  is_producao?: boolean;
  is_proposta?: boolean;
  status: string; // 'open' | 'won' | 'lost'
  expected_close_date?: string | null;
  created_at: string;
  updated_at: string;
  stage_changed_at?: string | null;
  contact_id?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  custom_fields?: Record<string, unknown> | null;
}

export interface MesComparativo {
  chave: string;
  rotulo: string;
  anoMes: string;
  faturadoCents: number;
  producaoCents: number;
  metaCents: number;
}

export interface DiaRitmo {
  dia: number;
  diaFormatado: string;
  acumuladoCents: number;
  projecaoCents: number;
}

export interface CategoriaMaterial {
  nome: string;
  totalCents: number;
  percentual: number;
  quantidade: number;
}

export type PeriodoFiltroVendas =
  | "mes_atual"
  | "ultimos_3_meses"
  | "ultimos_6_meses"
  | "ano_atual";

export interface MetricasFinanceirasResumo {
  periodoSelecionado: PeriodoFiltroVendas;
  rotuloPeriodo: string;

  faturamentoMesAtualCents: number;
  faturamentoMesAnteriorCents: number;
  variacaoMoMPercent: number;
  
  emProducaoCents: number;
  emProducaoCount: number;
  
  propostasAbertasCents: number;
  propostasAbertasCount: number;
  
  ticketMedioCents: number;
  pedidosFechadosMesAtualCount: number;
  
  projecaoProximoMesCents: number;
  projecaoConservadoraCents: number;
  projecaoOtimistaCents: number;
  
  comparativoMensal: MesComparativo[];
  ritmoDiario: DiaRitmo[];
  categoriasMaterial: CategoriaMaterial[];
  maioresPedidos: LeadFinanceiro[];
}

const NOMES_MESES = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez"
];

/**
 * Classifica a categoria do produto com base no título e detalhes do orçamento
 */
export function classificarMaterial(texto: string): string {
  const t = texto.toLowerCase();

  if (t.includes("fachada") || t.includes("acm") || t.includes("letreiro") || t.includes("metalon")) {
    return "Fachadas & ACM";
  }
  if (t.includes("lona") || t.includes("banner") || t.includes("faixa") || t.includes("backdrop") || t.includes("placa")) {
    return "Lonas & Banners";
  }
  if (t.includes("panfleto") || t.includes("folheto") || t.includes("folder") || t.includes("flyer") || t.includes("santinho")) {
    return "Panfletos & Folhetos";
  }
  if (t.includes("adesivo") || t.includes("vinil") || t.includes("rotulo") || t.includes("rótulo") || t.includes("etiqueta")) {
    return "Adesivos & Rótulos";
  }
  if (t.includes("cartão") || t.includes("cartao") || t.includes("visita") || t.includes("fidelidade")) {
    return "Cartões de Visita";
  }
  if (t.includes("revista") || t.includes("caderno") || t.includes("catálogo") || t.includes("catalogo") || t.includes("livro") || t.includes("apostila")) {
    return "Revistas & Cadernos";
  }
  if (t.includes("bloco") || t.includes("receituário") || t.includes("receituario") || t.includes("talão") || t.includes("talao") || t.includes("comanda")) {
    return "Blocos & Comandas";
  }

  return "Outros Materiais";
}

function extrairDataIso(dataStr?: string | null): string | null {
  if (!dataStr) return null;
  return dataStr.split("T")[0] ?? null;
}

function formatAnoMes(ano: number, mesIndex0: number): string {
  return `${ano}-${String(mesIndex0 + 1).padStart(2, "0")}`;
}

function buildJanelaMeses(
  anoAtual: number,
  mesAtualNum: number,
  periodo: PeriodoFiltroVendas,
): {
  mesesPeriodo: Set<string>;
  mesesPeriodoAnterior: Set<string>;
  mesesGrafico: MesComparativo[];
  rotuloPeriodo: string;
} {
  const mesesPeriodo = new Set<string>();
  const mesesPeriodoAnterior = new Set<string>();
  const mesesGrafico: MesComparativo[] = [];

  const pushGraficoMes = (ano: number, mes0: number) => {
    const chave = formatAnoMes(ano, mes0);
    mesesGrafico.push({
      chave,
      rotulo: `${NOMES_MESES[mes0]}/${String(ano).slice(2)}`,
      anoMes: chave,
      faturadoCents: 0,
      producaoCents: 0,
      metaCents: 0,
    });
  };

  if (periodo === "ultimos_3_meses") {
    for (let i = 2; i >= 0; i--) {
      const d = new Date(anoAtual, mesAtualNum - i, 1);
      mesesPeriodo.add(formatAnoMes(d.getFullYear(), d.getMonth()));
      pushGraficoMes(d.getFullYear(), d.getMonth());
    }
    for (let i = 5; i >= 3; i--) {
      const d = new Date(anoAtual, mesAtualNum - i, 1);
      mesesPeriodoAnterior.add(formatAnoMes(d.getFullYear(), d.getMonth()));
    }
    return {
      mesesPeriodo,
      mesesPeriodoAnterior,
      mesesGrafico,
      rotuloPeriodo: "Últimos 3 Meses",
    };
  }

  if (periodo === "ultimos_6_meses") {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(anoAtual, mesAtualNum - i, 1);
      mesesPeriodo.add(formatAnoMes(d.getFullYear(), d.getMonth()));
      pushGraficoMes(d.getFullYear(), d.getMonth());
    }
    for (let i = 11; i >= 6; i--) {
      const d = new Date(anoAtual, mesAtualNum - i, 1);
      mesesPeriodoAnterior.add(formatAnoMes(d.getFullYear(), d.getMonth()));
    }
    return {
      mesesPeriodo,
      mesesPeriodoAnterior,
      mesesGrafico,
      rotuloPeriodo: "Últimos 6 Meses",
    };
  }

  if (periodo === "ano_atual") {
    for (let m = 0; m <= mesAtualNum; m++) {
      mesesPeriodo.add(formatAnoMes(anoAtual, m));
      mesesPeriodoAnterior.add(formatAnoMes(anoAtual - 1, m));
      pushGraficoMes(anoAtual, m);
    }
    return {
      mesesPeriodo,
      mesesPeriodoAnterior,
      mesesGrafico,
      rotuloPeriodo: `Ano ${anoAtual}`,
    };
  }

  // mes_atual (padrão)
  mesesPeriodo.add(formatAnoMes(anoAtual, mesAtualNum));
  const dataMesAnt = new Date(anoAtual, mesAtualNum - 1, 1);
  mesesPeriodoAnterior.add(formatAnoMes(dataMesAnt.getFullYear(), dataMesAnt.getMonth()));
  for (let i = 5; i >= 0; i--) {
    const d = new Date(anoAtual, mesAtualNum - i, 1);
    pushGraficoMes(d.getFullYear(), d.getMonth());
  }
  return {
    mesesPeriodo,
    mesesPeriodoAnterior,
    mesesGrafico,
    rotuloPeriodo: "Mês Atual",
  };
}

/**
 * Calcula todas as métricas consolidadas da dashboard financeira
 */
export function calcularMetricasFinanceiras(
  leads: LeadFinanceiro[],
  dataReferencia: Date = new Date(),
  periodo: PeriodoFiltroVendas = "mes_atual",
): MetricasFinanceirasResumo {
  const anoAtual = dataReferencia.getFullYear();
  const mesAtualNum = dataReferencia.getMonth(); // 0 a 11
  const diaAtual = dataReferencia.getDate();
  const totalDiasNoMes = new Date(anoAtual, mesAtualNum + 1, 0).getDate();

  const mesAtualStr = formatAnoMes(anoAtual, mesAtualNum);
  const { mesesPeriodo, mesesPeriodoAnterior, mesesGrafico, rotuloPeriodo } = buildJanelaMeses(
    anoAtual,
    mesAtualNum,
    periodo,
  );

  let faturamentoMesAtualCents = 0;
  let faturamentoSomenteMesAtualCents = 0;
  let pedidosFechadosMesAtualCount = 0;
  let faturamentoMesAnteriorCents = 0;

  let emProducaoCents = 0;
  let emProducaoCount = 0;

  let propostasAbertasCents = 0;
  let propostasAbertasCount = 0;

  // Mapa para agregação por categoria
  const categoriasMap = new Map<string, { totalCents: number; count: number }>();

  // Mapa diário do mês atual
  const acumuladoPorDia = new Map<number, number>();
  for (let d = 1; d <= totalDiasNoMes; d++) {
    acumuladoPorDia.set(d, 0);
  }

  const mesesMap = new Map(mesesGrafico.map((m) => [m.anoMes, m]));
  const leadsNoPeriodo: LeadFinanceiro[] = [];

  for (const lead of leads) {
    const val = lead.value_cents ?? 0;
    if (val <= 0) continue;

    const dataEfetiva = extrairDataIso(lead.stage_changed_at || lead.updated_at || lead.created_at);
    const anoMes = dataEfetiva ? dataEfetiva.slice(0, 7) : null;
    const dentroDoPeriodo = Boolean(anoMes && mesesPeriodo.has(anoMes));

    const ehGanho = lead.is_won || lead.status === "won" || lead.stage_slug === "concluido";
    const ehProducao = lead.is_producao ||
      (lead.stage_name && /produção|retirada|instalação/i.test(lead.stage_name)) ||
      (lead.stage_slug && /producao|retirada|instalacao/i.test(lead.stage_slug));
    const ehProposta = lead.is_proposta ||
      (lead.stage_name && /proposta|orçamento|briefing|atendimento/i.test(lead.stage_name)) ||
      (lead.stage_slug && /proposta|orcamento|briefing|atendimento/i.test(lead.stage_slug));

    // 1. Faturamento Concluído (Won)
    if (ehGanho) {
      if (anoMes === mesAtualStr) {
        faturamentoSomenteMesAtualCents += val;
        if (dataEfetiva) {
          const dia = parseInt(dataEfetiva.slice(8, 10), 10);
          if (dia >= 1 && dia <= totalDiasNoMes) {
            acumuladoPorDia.set(dia, (acumuladoPorDia.get(dia) ?? 0) + val);
          }
        }
      }

      if (dentroDoPeriodo) {
        faturamentoMesAtualCents += val;
        pedidosFechadosMesAtualCount += 1;
        leadsNoPeriodo.push(lead);

        const cat = classificarMaterial(lead.title);
        const catAtual = categoriasMap.get(cat) ?? { totalCents: 0, count: 0 };
        catAtual.totalCents += val;
        catAtual.count += 1;
        categoriasMap.set(cat, catAtual);
      } else if (anoMes && mesesPeriodoAnterior.has(anoMes)) {
        faturamentoMesAnteriorCents += val;
      }

      if (anoMes && mesesMap.has(anoMes)) {
        const item = mesesMap.get(anoMes)!;
        item.faturadoCents += val;
      }
    }
    // 2. Em Produção (Receita garantida a faturar)
    else if (ehProducao && lead.status !== "lost") {
      emProducaoCents += val;
      emProducaoCount += 1;

      if (anoMes && mesesMap.has(anoMes)) {
        const item = mesesMap.get(anoMes)!;
        item.producaoCents += val;
      } else if (mesesMap.has(mesAtualStr)) {
        const item = mesesMap.get(mesAtualStr)!;
        item.producaoCents += val;
      }

      if (dentroDoPeriodo || periodo === "mes_atual") {
        leadsNoPeriodo.push(lead);
        const cat = classificarMaterial(lead.title);
        const catAtual = categoriasMap.get(cat) ?? { totalCents: 0, count: 0 };
        catAtual.totalCents += val;
        catAtual.count += 1;
        categoriasMap.set(cat, catAtual);
      }
    }
    // 3. Propostas Abertas
    else if (ehProposta && lead.status === "open") {
      propostasAbertasCents += val;
      propostasAbertasCount += 1;
      if (dentroDoPeriodo || periodo === "mes_atual") {
        leadsNoPeriodo.push(lead);
      }
    }
  }

  // Variação comparada ao período anterior equivalente
  let variacaoMoMPercent = 0;
  if (faturamentoMesAnteriorCents > 0) {
    variacaoMoMPercent = Math.round(
      ((faturamentoMesAtualCents - faturamentoMesAnteriorCents) / faturamentoMesAnteriorCents) * 100
    );
  } else if (faturamentoMesAtualCents > 0) {
    variacaoMoMPercent = 100;
  }

  // Ticket Médio do período
  const ticketMedioCents = pedidosFechadosMesAtualCount > 0
    ? Math.round(faturamentoMesAtualCents / pedidosFechadosMesAtualCount)
    : (emProducaoCount > 0 ? Math.round(emProducaoCents / emProducaoCount) : 0);

  // Projeções para o próximo mês (sempre baseadas no ritmo do mês corrente + produção ativa)
  const diasCorridos = Math.max(1, diaAtual);
  const baseMensalAtualCents = faturamentoSomenteMesAtualCents + emProducaoCents;
  const mediaDiariaAtual = baseMensalAtualCents / diasCorridos;
  const runRateMesCheio = mediaDiariaAtual * totalDiasNoMes;

  const projecaoConservadoraCents = Math.round(runRateMesCheio * 0.8);
  const projecaoProximoMesCents = Math.round(runRateMesCheio + (propostasAbertasCents * 0.35));
  const projecaoOtimistaCents = Math.round((runRateMesCheio * 1.2) + (propostasAbertasCents * 0.65));

  // Metas estimadas para o comparativo mensal
  for (const m of mesesGrafico) {
    m.metaCents = Math.round((m.faturadoCents + m.producaoCents) * 1.15) || 500000;
  }

  // Monta curva de ritmo diário acumulado do mês atual
  const ritmoDiario: DiaRitmo[] = [];
  let somaAcumulada = 0;
  const metaDiariaPasso = baseMensalAtualCents / totalDiasNoMes;

  for (let d = 1; d <= totalDiasNoMes; d++) {
    const valorDia = acumuladoPorDia.get(d) ?? 0;
    if (d <= diaAtual) {
      somaAcumulada += valorDia;
    }
    ritmoDiario.push({
      dia: d,
      diaFormatado: `${String(d).padStart(2, "0")}/${String(mesAtualNum + 1).padStart(2, "0")}`,
      acumuladoCents: d <= diaAtual ? somaAcumulada : Math.round(somaAcumulada + (d - diaAtual) * mediaDiariaAtual),
      projecaoCents: Math.round(d * metaDiariaPasso),
    });
  }

  // Categorias de Material (dentro do período selecionado)
  const totalGeralCategorias = Array.from(categoriasMap.values()).reduce((acc, c) => acc + c.totalCents, 0) || 1;
  const categoriasMaterial: CategoriaMaterial[] = Array.from(categoriasMap.entries())
    .map(([nome, dados]) => ({
      nome,
      totalCents: dados.totalCents,
      quantidade: dados.count,
      percentual: Math.round((dados.totalCents / totalGeralCategorias) * 100),
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  // Maiores Pedidos do período selecionado
  const maioresPedidos = [...leadsNoPeriodo]
    .filter((l) => (l.value_cents ?? 0) > 0)
    .sort((a, b) => (b.value_cents ?? 0) - (a.value_cents ?? 0))
    .slice(0, 10);

  return {
    periodoSelecionado: periodo,
    rotuloPeriodo,
    faturamentoMesAtualCents,
    faturamentoMesAnteriorCents,
    variacaoMoMPercent,
    emProducaoCents,
    emProducaoCount,
    propostasAbertasCents,
    propostasAbertasCount,
    ticketMedioCents,
    pedidosFechadosMesAtualCount,
    projecaoProximoMesCents,
    projecaoConservadoraCents,
    projecaoOtimistaCents,
    comparativoMensal: mesesGrafico,
    ritmoDiario,
    categoriasMaterial,
    maioresPedidos,
  };
}
