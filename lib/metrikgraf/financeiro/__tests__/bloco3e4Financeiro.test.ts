import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@/lib/audit", () => ({
  audit: vi.fn().mockResolvedValue(undefined),
}));

import {
  calcularMetricasFinanceiras,
  type LeadFinanceiro,
} from "@/lib/financeiro/metricas";
import {
  addMonthsClampIso,
  calcularMiniDre,
  calcularResumoFinanceiro,
  calcularSaldosPorConta,
  formatarSlugCsvFinanceiro,
} from "@/lib/metrikgraf/financeiro/calculos";
import {
  atualizarLancamentoFinanceiroOrg,
  criarLancamentoFinanceiroOrg,
  excluirLancamentoFinanceiroOrg,
} from "@/lib/metrikgraf/financeiro/repo";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const CONTA_ID = "33333333-3333-4333-8333-333333333333";
const PLANO_ID = "44444444-4444-4444-8444-444444444444";
const LANC_ID = "55555555-5555-4555-8555-555555555555";
const OS_ID = "66666666-6666-4666-8666-666666666666";
const OS_PAG_ID = "77777777-7777-4777-8777-777777777777";

type Row = Record<string, unknown>;

function makeInMemoryDb(seed: Partial<Record<string, Row[]>> = {}) {
  let seq = 1;
  const tables: Record<string, Row[]> = {
    mg_financeiro_lancamentos: [],
    mg_financeiro_contas: [{ id: CONTA_ID, organization_id: ORG_ID, saldo_inicial: 500, ativo: true }],
    mg_financeiro_plano_contas: [{ id: PLANO_ID, organization_id: ORG_ID, codigo: "1.01", nome: "Vendas", tipo: "receita", ativo: true }],
    mg_os_pagamentos: [],
    mg_ordens_servico: [{ id: OS_ID, organization_id: ORG_ID, codigo_exibicao: "OS-1001", ativo: true }],
    ...seed,
  };

  function makeChain(tableName: string) {
    const filters: Array<(r: Row) => boolean> = [];
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    let singleMode: "none" | "single" | "maybeSingle" = "none";

    const match = () => (tables[tableName] ?? []).filter((r) => filters.every((f) => f(r)));

    const execute = async () => {
      const list = (tables[tableName] ??= []);
      if (op === "insert" && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => {
          const row: Row = {
            id: item.id ?? `aaaaaaaa-bbbb-4ccc-8ddd-${String(seq++).padStart(12, "0")}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item,
          };
          list.push(row);
          return row;
        });
        if (singleMode === "single" || singleMode === "maybeSingle") {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: inserted, error: null };
      }
      if (op === "update" && payload && !Array.isArray(payload)) {
        const matched = match();
        for (const r of matched) Object.assign(r, payload);
        if (singleMode === "single" || singleMode === "maybeSingle") {
          return { data: matched[0] ?? null, error: null };
        }
        return { data: matched, error: null };
      }
      if (op === "delete") {
        const matched = new Set(match());
        tables[tableName] = list.filter((r) => !matched.has(r));
        return { data: [...matched], error: null };
      }
      const res = match();
      if (singleMode === "maybeSingle") return { data: res[0] ?? null, error: null };
      if (singleMode === "single") {
        return res[0] ? { data: res[0], error: null } : { data: null, error: { message: "not found" } };
      }
      return { data: res, error: null };
    };

    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (d: Row | Row[]) => {
        op = "insert";
        payload = d;
        return chain;
      },
      update: (d: Row) => {
        op = "update";
        payload = d;
        return chain;
      },
      delete: () => {
        op = "delete";
        return chain;
      },
      eq: (col: string, val: unknown) => {
        filters.push((r) => r[col] === val);
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      single: () => {
        singleMode = "single";
        return execute();
      },
      maybeSingle: () => {
        singleMode = "maybeSingle";
        return execute();
      },
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => execute().then(res, rej),
    };
    return chain;
  }

  return {
    tables,
    supabase: { from: (t: string) => makeChain(t) } as unknown as SupabaseClient,
  };
}

describe("Blocos 3 e 4 — Financeiro, Saldos Reais, Sync O.S., Mini DRE e Vendas por Período", () => {
  it("1. Regra A4: resumo usa valor_liquido em Contas a Receber aberto, preserva bruto, inclui inadimplência e bate 100% com Fluxo de Caixa", () => {
    const refDate = new Date(2026, 11, 20, 12, 0, 0); // 20/12/2026
    const lancamentos = [
      // Recebimento pago com taxa 5% (Bruto 1000 -> Líq 950)
      {
        tipo: "receber" as const,
        status: "pago" as const,
        valor_bruto: 1000,
        valor_liquido: 950,
        data_vencimento: "2026-12-10",
        conta_id: CONTA_ID,
      },
      // Recebimento em aberto VENCIDO com taxa 4% (Bruto 500 -> Líq 480)
      {
        tipo: "receber" as const,
        status: "pendente" as const,
        valor_bruto: 500,
        valor_liquido: 480,
        data_vencimento: "2026-12-15",
        conta_id: CONTA_ID,
      },
      // Conta a pagar paga
      {
        tipo: "pagar" as const,
        status: "pago" as const,
        valor_bruto: 300,
        valor_liquido: 300,
        data_vencimento: "2026-12-12",
        conta_id: CONTA_ID,
      },
      // Conta a pagar pendente vencendo amanhã (dentro da janela de 3 dias)
      {
        tipo: "pagar" as const,
        status: "pendente" as const,
        valor_bruto: 200,
        valor_liquido: 200,
        data_vencimento: "2026-12-21",
        conta_id: CONTA_ID,
      },
      // Cancelado ignorado
      {
        tipo: "receber" as const,
        status: "cancelado" as const,
        valor_bruto: 9999,
        valor_liquido: 9999,
        data_vencimento: "2026-12-01",
        conta_id: CONTA_ID,
      },
    ];

    const { saldosPorConta, saldoInicialTotal } = calcularSaldosPorConta(
      [{ id: CONTA_ID, saldo_inicial: 500 }],
      lancamentos,
    );
    expect(saldoInicialTotal).toBe(500);
    // Saldo real da conta = 500 + 950 - 300 = 1150 (pendentes não alteram saldo atual da conta)
    expect(saldosPorConta[CONTA_ID]).toBe(1150);

    const resumo = calcularResumoFinanceiro(lancamentos, 3, saldoInicialTotal, refDate);
    expect(resumo.receberAberto).toBe(480); // líquido (Regra A4)
    expect(resumo.receberAbertoBruto).toBe(500); // bruto como detalhe
    expect(resumo.saldoRealizado).toBe(1150); // 500 + 950 - 300
    expect(resumo.saldoProjetado).toBe(1430); // 1150 + 480 - 200
    expect(resumo.pagarAlertasCount).toBe(1);
    expect(resumo.receberVencidosCount).toBe(1);
    expect(resumo.alertasCount).toBe(2);

    // Simulação do Fluxo de Caixa iniciando do saldo inicial deve bater no centavo com saldoProjetado
    const fluxoFinal = lancamentos
      .filter((l) => l.status !== "cancelado")
      .reduce((acc, l) => acc + (l.tipo === "receber" ? l.valor_liquido : -l.valor_bruto), saldoInicialTotal);
    expect(Math.round(fluxoFinal * 100) / 100).toBe(resumo.saldoProjetado);
  });

  it("2. criarLancamentoFinanceiroOrg gera parcelamento mensal com ajuste exato de centavos e clamp de fim de mês", async () => {
    const db = makeInMemoryDb();
    const res = await criarLancamentoFinanceiroOrg(db.supabase, ORG_ID, USER_ID, {
      tipo: "pagar",
      descricao: "Compra Chapa ACM",
      valor_bruto: 100,
      taxa_pct: 0,
      parcelas: 3,
      data_vencimento: "2026-01-31",
      status: "pago",
      conta_id: CONTA_ID,
      plano_conta_id: PLANO_ID,
    });

    expect(res.parcelas_criadas).toHaveLength(3);
    const valores = (res.parcelas_criadas ?? []).map((p) => p.valor_bruto);
    expect(valores).toEqual([33.33, 33.33, 33.34]);
    expect(valores.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 2);

    const vencimentos = (res.parcelas_criadas ?? []).map((p) => p.data_vencimento);
    expect(vencimentos).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
    // Quando marcado "Já Pago" em parcelado, apenas a 1ª parcela entra liquidada
    expect(res.parcelas_criadas?.[0]?.status).toBe("pago");
    expect(res.parcelas_criadas?.[1]?.status).toBe("pendente");
    expect(res.parcelas_criadas?.[2]?.status).toBe("pendente");
    expect(addMonthsClampIso("2024-01-31", 1)).toBe("2024-02-29");
  });

  it("3. atualizarLancamentoFinanceiroOrg preserva taxa_pct ao mudar valor, recalcula ao mudar só taxa e sincroniza com mg_os_pagamentos", async () => {
    const db = makeInMemoryDb({
      mg_os_pagamentos: [
        {
          id: OS_PAG_ID,
          organization_id: ORG_ID,
          os_id: OS_ID,
          valor_bruto: 1000,
          taxa_pct: 5,
          valor_liquido: 950,
          forma_pagamento: "Cartão de Crédito",
          data_vencimento: "2026-12-20",
        },
      ],
      mg_financeiro_lancamentos: [
        {
          id: LANC_ID,
          organization_id: ORG_ID,
          tipo: "receber",
          origem: "os_pagamento",
          os_id: OS_ID,
          os_pagamento_id: OS_PAG_ID,
          descricao: "OS-1001 — Entrada",
          categoria: "Ordens de Serviço",
          forma_pagamento: "Cartão de Crédito",
          valor_bruto: 1000,
          taxa_pct: 5,
          valor_liquido: 950,
          data_emissao: "2026-12-10",
          data_vencimento: "2026-12-20",
          status: "pendente",
        },
      ],
    });

    // Edita somente taxa_pct -> deve recalcular valor_liquido mantendo valor_bruto = 1000
    const upd1 = await atualizarLancamentoFinanceiroOrg(db.supabase, ORG_ID, USER_ID, LANC_ID, {
      taxa_pct: 10,
    });
    expect(upd1.valor_bruto).toBe(1000);
    expect(upd1.taxa_pct).toBe(10);
    expect(upd1.valor_liquido).toBe(900);
    expect(db.tables.mg_os_pagamentos?.[0]?.taxa_pct).toBe(10);
    expect(db.tables.mg_os_pagamentos?.[0]?.valor_liquido).toBe(900);

    // Edita somente valor_bruto -> deve preservar taxa_pct = 10% (nunca zerar!)
    const upd2 = await atualizarLancamentoFinanceiroOrg(db.supabase, ORG_ID, USER_ID, LANC_ID, {
      valor_bruto: 2000,
    });
    expect(upd2.valor_bruto).toBe(2000);
    expect(upd2.taxa_pct).toBe(10);
    expect(upd2.valor_liquido).toBe(1800);
    expect(db.tables.mg_os_pagamentos?.[0]?.valor_bruto).toBe(2000);
    expect(db.tables.mg_os_pagamentos?.[0]?.valor_liquido).toBe(1800);

    // Excluir lançamento vinculado remove também mg_os_pagamentos
    const delRes = await excluirLancamentoFinanceiroOrg(db.supabase, ORG_ID, USER_ID, LANC_ID);
    expect(delRes.deleted).toBe(true);
    expect(delRes.osPagamentoRemovido).toBe(true);
    expect(db.tables.mg_os_pagamentos).toHaveLength(0);
  });

  it("4. calcularMiniDre apura Receita Bruta, Taxas, Custos Diretos, Despesas Fixas e Resultado Líquido por regime e mês", () => {
    const planoContas = [
      { id: "p-rec", tipo: "receita" },
      { id: "p-cd", tipo: "custo_direto" },
      { id: "p-dv", tipo: "despesa_variavel" },
      { id: "p-df", tipo: "despesa_fixa" },
      { id: "p-tr", tipo: "transferencia" },
    ];
    const lancamentos = [
      {
        tipo: "receber" as const,
        status: "pago" as const,
        categoria: "Vendas O.S.",
        plano_conta_id: "p-rec",
        valor_bruto: 10000,
        valor_liquido: 9600,
        data_vencimento: "2026-12-05",
        pago_em: "2026-12-05T14:00:00Z",
      },
      {
        tipo: "receber" as const,
        status: "pendente" as const,
        categoria: "Vendas O.S.",
        plano_conta_id: "p-rec",
        valor_bruto: 2000,
        valor_liquido: 2000,
        data_vencimento: "2026-12-28",
        pago_em: null,
      },
      {
        tipo: "pagar" as const,
        status: "pago" as const,
        categoria: "Substratos",
        plano_conta_id: "p-cd",
        valor_bruto: 3000,
        valor_liquido: 3000,
        data_vencimento: "2026-12-08",
        pago_em: "2026-12-08T10:00:00Z",
      },
      {
        tipo: "pagar" as const,
        status: "pago" as const,
        categoria: "Comissão",
        plano_conta_id: "p-dv",
        valor_bruto: 600,
        valor_liquido: 600,
        data_vencimento: "2026-12-10",
        pago_em: "2026-12-10T10:00:00Z",
      },
      {
        tipo: "pagar" as const,
        status: "pago" as const,
        categoria: "Aluguel RKW",
        plano_conta_id: "p-df",
        valor_bruto: 2500,
        valor_liquido: 2500,
        data_vencimento: "2026-12-10",
        pago_em: "2026-12-10T10:00:00Z",
      },
      // Transferência entre contas não entra na DRE
      {
        tipo: "pagar" as const,
        status: "pago" as const,
        categoria: "Transferência",
        plano_conta_id: "p-tr",
        valor_bruto: 5000,
        valor_liquido: 5000,
        data_vencimento: "2026-12-12",
        pago_em: "2026-12-12T10:00:00Z",
      },
    ];

    const dreCaixa = calcularMiniDre(lancamentos, planoContas, {
      regime: "caixa",
      mesFiltro: "2026-12",
    });
    expect(dreCaixa.receitaBruta).toBe(10000);
    expect(dreCaixa.taxasOperadoras).toBe(400);
    expect(dreCaixa.receitaLiquida).toBe(9600);
    expect(dreCaixa.custosDiretos).toBe(3000);
    expect(dreCaixa.despesasVariaveis).toBe(600);
    expect(dreCaixa.margemContribuicao).toBe(6000);
    expect(dreCaixa.despesasFixas).toBe(2500);
    expect(dreCaixa.resultadoLiquido).toBe(3500);

    const dreComp = calcularMiniDre(lancamentos, planoContas, {
      regime: "competencia",
      mesFiltro: "2026-12",
    });
    expect(dreComp.receitaBruta).toBe(12000);
    expect(dreComp.resultadoLiquido).toBe(5500);
  });

  it("5. calcularMetricasFinanceiras recalcula KPIs, comparativo e categorias para mes_atual, ultimos_3_meses, ultimos_6_meses e ano_atual", () => {
    const ref = new Date("2026-11-16T12:00:00Z");
    const leads: LeadFinanceiro[] = [
      {
        id: "l-nov",
        title: "Fachada ACM 4x1m",
        value_cents: 500000,
        stage_id: "s-won",
        is_won: true,
        status: "won",
        created_at: "2026-11-05T10:00:00Z",
        updated_at: "2026-11-05T10:00:00Z",
        stage_changed_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "l-set",
        title: "Banner Lona 3x1m",
        value_cents: 200000,
        stage_id: "s-won",
        is_won: true,
        status: "won",
        created_at: "2026-09-12T10:00:00Z",
        updated_at: "2026-09-12T10:00:00Z",
        stage_changed_at: "2026-09-12T10:00:00Z",
      },
      {
        id: "l-jul",
        title: "Cartão de visita 1000un",
        value_cents: 100000,
        stage_id: "s-won",
        is_won: true,
        status: "won",
        created_at: "2026-07-15T10:00:00Z",
        updated_at: "2026-07-15T10:00:00Z",
        stage_changed_at: "2026-07-15T10:00:00Z",
      },
      {
        id: "l-fev",
        title: "Adesivo vinil vitrine",
        value_cents: 300000,
        stage_id: "s-won",
        is_won: true,
        status: "won",
        created_at: "2026-02-10T10:00:00Z",
        updated_at: "2026-02-10T10:00:00Z",
        stage_changed_at: "2026-02-10T10:00:00Z",
      },
    ];

    const mMes = calcularMetricasFinanceiras(leads, ref, "mes_atual");
    expect(mMes.faturamentoMesAtualCents).toBe(500000);
    expect(mMes.pedidosFechadosMesAtualCount).toBe(1);
    expect(mMes.comparativoMensal).toHaveLength(6);

    const m3 = calcularMetricasFinanceiras(leads, ref, "ultimos_3_meses");
    expect(m3.faturamentoMesAtualCents).toBe(700000); // Nov + Set
    expect(m3.pedidosFechadosMesAtualCount).toBe(2);
    expect(m3.comparativoMensal).toHaveLength(3);

    const m6 = calcularMetricasFinanceiras(leads, ref, "ultimos_6_meses");
    expect(m6.faturamentoMesAtualCents).toBe(800000); // Nov + Set + Jul
    expect(m6.pedidosFechadosMesAtualCount).toBe(3);
    expect(m6.comparativoMensal).toHaveLength(6);

    const mAno = calcularMetricasFinanceiras(leads, ref, "ano_atual");
    expect(mAno.faturamentoMesAtualCents).toBe(1100000); // Nov + Set + Jul + Fev
    expect(mAno.pedidosFechadosMesAtualCount).toBe(4);
    expect(mAno.comparativoMensal).toHaveLength(11); // Jan..Nov
  });

  it("6. formatarSlugCsvFinanceiro gera nome de arquivo white-label seguro sem marca fixa", () => {
    expect(formatarSlugCsvFinanceiro("Gráfica Exemplo & Cia")).toBe("grafica-exemplo-cia");
    expect(formatarSlugCsvFinanceiro("")).toBe("empresa");
    expect(formatarSlugCsvFinanceiro(null)).toBe("empresa");
  });
});
