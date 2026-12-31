import { classifyVencimentoStatus } from "@/lib/metrikgraf/financeiro/boletoParser";

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export interface FinanceiroContaSaldoInput {
  id: string;
  saldo_inicial: number;
}

export interface FinanceiroResumoCalculado {
  receberAberto: number;
  receberAbertoBruto: number;
  pagarAberto: number;
  receberPago: number;
  receberPagoBruto: number;
  pagarPago: number;
  saldoInicialContas: number;
  saldoRealizado: number;
  saldoProjetado: number;
  alertasCount: number;
  pagarAlertasCount: number;
  receberVencidosCount: number;
}

export function calcularSaldosPorConta(
  contas: FinanceiroContaSaldoInput[],
  lancamentos: Array<{
    tipo: "receber" | "pagar";
    status: "pendente" | "pago" | "cancelado";
    valor_bruto: number;
    valor_liquido: number;
    conta_id?: string | null;
  }>,
): { saldosPorConta: Record<string, number>; saldoInicialTotal: number } {
  const saldosPorConta: Record<string, number> = {};
  let saldoInicialTotal = 0;

  for (const c of contas) {
    const ini = round2(Number(c.saldo_inicial ?? 0));
    saldosPorConta[c.id] = ini;
    saldoInicialTotal = round2(saldoInicialTotal + ini);
  }

  for (const l of lancamentos) {
    if (l.status !== "pago" || !l.conta_id) continue;
    if (!(l.conta_id in saldosPorConta)) continue;
    const delta = l.tipo === "receber" ? Number(l.valor_liquido ?? 0) : -Number(l.valor_bruto ?? 0);
    saldosPorConta[l.conta_id] = round2((saldosPorConta[l.conta_id] ?? 0) + delta);
  }

  return { saldosPorConta, saldoInicialTotal };
}

export function calcularResumoFinanceiro(
  lancamentos: Array<{
    tipo: "receber" | "pagar";
    status: "pendente" | "pago" | "cancelado";
    valor_bruto: number;
    valor_liquido: number;
    data_vencimento: string;
  }>,
  alertaVencimentoDias = 3,
  saldoInicialContas = 0,
  refDate: Date = new Date(),
): FinanceiroResumoCalculado {
  let receberAberto = 0;
  let receberAbertoBruto = 0;
  let pagarAberto = 0;
  let receberPago = 0;
  let receberPagoBruto = 0;
  let pagarPago = 0;
  let pagarAlertasCount = 0;
  let receberVencidosCount = 0;

  for (const l of lancamentos) {
    if (l.status === "cancelado") continue;
    if (l.tipo === "receber") {
      if (l.status === "pago") {
        receberPago += Number(l.valor_liquido ?? 0);
        receberPagoBruto += Number(l.valor_bruto ?? 0);
      } else {
        // Regra A4: Contas a Receber destaca o valor líquido (já descontando taxa de maquininha),
        // preservando o bruto como detalhe para bater 100% com o Fluxo de Caixa.
        receberAberto += Number(l.valor_liquido ?? l.valor_bruto ?? 0);
        receberAbertoBruto += Number(l.valor_bruto ?? 0);
        const cls = classifyVencimentoStatus(
          l.data_vencimento,
          l.status,
          alertaVencimentoDias,
          refDate,
        );
        if (cls.nivel === "vencido") {
          receberVencidosCount++;
        }
      }
    } else if (l.status === "pago") {
      pagarPago += Number(l.valor_bruto ?? 0);
    } else {
      pagarAberto += Number(l.valor_bruto ?? 0);
      const cls = classifyVencimentoStatus(
        l.data_vencimento,
        l.status,
        alertaVencimentoDias,
        refDate,
      );
      if (cls.nivel === "vencido" || cls.nivel === "vence_hoje" || cls.nivel === "proximo") {
        pagarAlertasCount++;
      }
    }
  }

  const saldoInicial = round2(saldoInicialContas);
  const receberAbertoR = round2(receberAberto);
  const receberAbertoBrutoR = round2(receberAbertoBruto);
  const pagarAbertoR = round2(pagarAberto);
  const receberPagoR = round2(receberPago);
  const receberPagoBrutoR = round2(receberPagoBruto);
  const pagarPagoR = round2(pagarPago);
  const saldoRealizado = round2(saldoInicial + receberPagoR - pagarPagoR);
  const saldoProjetado = round2(saldoRealizado + receberAbertoR - pagarAbertoR);

  return {
    receberAberto: receberAbertoR,
    receberAbertoBruto: receberAbertoBrutoR,
    pagarAberto: pagarAbertoR,
    receberPago: receberPagoR,
    receberPagoBruto: receberPagoBrutoR,
    pagarPago: pagarPagoR,
    saldoInicialContas: saldoInicial,
    saldoRealizado,
    saldoProjetado,
    alertasCount: pagarAlertasCount + receberVencidosCount,
    pagarAlertasCount,
    receberVencidosCount,
  };
}

export interface MiniDreLinhaCategoria {
  categoria: string;
  grupo: "receita" | "custo_direto" | "despesa_variavel" | "despesa_fixa";
  total: number;
  quantidade: number;
}

export interface MiniDreResumo {
  receitaBruta: number;
  taxasOperadoras: number;
  receitaLiquida: number;
  custosDiretos: number;
  despesasVariaveis: number;
  margemContribuicao: number;
  margemContribuicaoPct: number;
  despesasFixas: number;
  resultadoLiquido: number;
  margemLiquidaPct: number;
  totalLancamentosConsiderados: number;
  linhasPorCategoria: MiniDreLinhaCategoria[];
}

export function calcularMiniDre(
  lancamentos: Array<{
    tipo: "receber" | "pagar";
    origem?: string | null;
    status: "pendente" | "pago" | "cancelado";
    categoria?: string | null;
    plano_conta_id?: string | null;
    valor_bruto: number;
    valor_liquido: number;
    data_vencimento: string;
    pago_em?: string | null;
  }>,
  planoContas: Array<{ id: string; tipo: string; nome?: string; codigo?: string }> = [],
  opts?: {
    regime?: "caixa" | "competencia";
    mesFiltro?: string; // "todos" ou "YYYY-MM"
  },
): MiniDreResumo {
  const regime = opts?.regime ?? "caixa";
  const mesFiltro = opts?.mesFiltro ?? "todos";
  const planoTipoMap = new Map(planoContas.map((p) => [p.id, p.tipo]));

  let receitaBruta = 0;
  let taxasOperadoras = 0;
  let custosDiretos = 0;
  let despesasVariaveis = 0;
  let despesasFixas = 0;
  let totalLancamentosConsiderados = 0;

  const catMap = new Map<string, MiniDreLinhaCategoria>();

  for (const l of lancamentos) {
    if (l.status === "cancelado") continue;
    if (regime === "caixa" && l.status !== "pago") continue;

    const dataRef =
      regime === "caixa" && l.pago_em
        ? l.pago_em.slice(0, 7)
        : l.data_vencimento.slice(0, 7);
    if (mesFiltro !== "todos" && dataRef !== mesFiltro) continue;

    const planoTipo = l.plano_conta_id ? planoTipoMap.get(l.plano_conta_id) : undefined;
    if (planoTipo === "transferencia") continue;

    totalLancamentosConsiderados++;
    const bruto = Number(l.valor_bruto ?? 0);
    const liquido = Number(l.valor_liquido ?? bruto);
    const catLabel =
      (l.categoria ?? "").trim() || (l.tipo === "receber" ? "Receitas" : "Operacional");

    if (l.tipo === "receber" || planoTipo === "receita") {
      receitaBruta += bruto;
      taxasOperadoras += Math.max(0, bruto - liquido);
      const key = `receita:${catLabel}`;
      const prev = catMap.get(key) ?? {
        categoria: catLabel,
        grupo: "receita" as const,
        total: 0,
        quantidade: 0,
      };
      prev.total = round2(prev.total + liquido);
      prev.quantidade += 1;
      catMap.set(key, prev);
      continue;
    }

    let grupo: "custo_direto" | "despesa_variavel" | "despesa_fixa" = "despesa_fixa";
    if (planoTipo === "custo_direto") {
      grupo = "custo_direto";
    } else if (planoTipo === "despesa_variavel") {
      grupo = "despesa_variavel";
    } else if (planoTipo === "despesa_fixa") {
      grupo = "despesa_fixa";
    } else if (
      l.origem === "compra" ||
      /compra|substrato|insumo|material|papel|tinta|terceir/i.test(catLabel)
    ) {
      grupo = "custo_direto";
    } else if (/comiss|frete|imposto|taxa|embalag|vari[aá]vel/i.test(catLabel)) {
      grupo = "despesa_variavel";
    }

    if (grupo === "custo_direto") custosDiretos += bruto;
    else if (grupo === "despesa_variavel") despesasVariaveis += bruto;
    else despesasFixas += bruto;

    const key = `${grupo}:${catLabel}`;
    const prev = catMap.get(key) ?? {
      categoria: catLabel,
      grupo,
      total: 0,
      quantidade: 0,
    };
    prev.total = round2(prev.total + bruto);
    prev.quantidade += 1;
    catMap.set(key, prev);
  }

  const receitaBrutaR = round2(receitaBruta);
  const taxasR = round2(taxasOperadoras);
  const receitaLiquida = round2(receitaBrutaR - taxasR);
  const custosDiretosR = round2(custosDiretos);
  const despesasVariaveisR = round2(despesasVariaveis);
  const margemContribuicao = round2(receitaLiquida - custosDiretosR - despesasVariaveisR);
  const margemContribuicaoPct =
    receitaLiquida > 0 ? round2((margemContribuicao / receitaLiquida) * 100) : 0;
  const despesasFixasR = round2(despesasFixas);
  const resultadoLiquido = round2(margemContribuicao - despesasFixasR);
  const margemLiquidaPct =
    receitaLiquida > 0 ? round2((resultadoLiquido / receitaLiquida) * 100) : 0;

  const linhasPorCategoria = Array.from(catMap.values()).sort((a, b) => b.total - a.total);

  return {
    receitaBruta: receitaBrutaR,
    taxasOperadoras: taxasR,
    receitaLiquida,
    custosDiretos: custosDiretosR,
    despesasVariaveis: despesasVariaveisR,
    margemContribuicao,
    margemContribuicaoPct,
    despesasFixas: despesasFixasR,
    resultadoLiquido,
    margemLiquidaPct,
    totalLancamentosConsiderados,
    linhasPorCategoria,
  };
}

export function addMonthsClampIso(baseIso: string, addMonths: number): string {
  const parts = baseIso.slice(0, 10).split("-").map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  const targetMonthIndex = month + addMonths;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export function formatarSlugCsvFinanceiro(nomeEmpresa?: string | null): string {
  const slug = (nomeEmpresa ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "empresa";
}
