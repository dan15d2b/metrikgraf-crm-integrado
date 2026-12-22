import { describe, expect, it } from "vitest";

import { montarDashboardOverview, resolverIntervaloPeriodo } from "./overview";

describe("Dashboard Executiva — agregação de métricas reais da gráfica", () => {
  const agora = new Date(2026, 11, 22, 12, 0, 0); // 22/12/2026

  it("calcula intervalo de mês atual contra mês anterior", () => {
    const r = resolverIntervaloPeriodo("mes_atual", agora);
    expect(r.de).toBe("2026-12-01");
    expect(r.ate).toBe("2026-12-22");
    expect(r.prevDe).toBe("2026-11-01");
    expect(r.prevAte).toBe("2026-11-30");
  });

  it("agrega financeiro, orçamentos, produção, anúncios e 6 meses de evolução com sparklines", () => {
    const payload = montarDashboardOverview({
      periodo: "mes_atual",
      agora,
      metaConectado: true,
      googleConectado: false,
      orcamentos: [
        {
          id: "o1",
          status: "aprovado",
          valor_total: 2500,
          custo_total: 1500,
          lucro_liquido: 1000,
          created_at: "2026-12-05T10:00:00Z",
        },
        {
          id: "o2",
          status: "enviado",
          valor_total: 1200,
          custo_total: 700,
          lucro_liquido: 500,
          created_at: "2026-12-10T10:00:00Z",
        },
        {
          id: "o3",
          status: "convertido_os",
          valor_total: 1500,
          custo_total: 900,
          lucro_liquido: 600,
          created_at: "2026-11-15T10:00:00Z",
        },
      ],
      ordens: [
        {
          id: "os1",
          codigo_exibicao: "OS-101",
          titulo_servico: "Banner Lona 440g",
          cliente_nome: "Padaria Central",
          etapa_kanban: "em_producao",
          prazo_entrega: "2026-12-18",
          valor_total: 800,
          created_at: "2026-12-12T09:00:00Z",
          updated_at: "2026-12-12T09:00:00Z",
        },
        {
          id: "os2",
          codigo_exibicao: "OS-102",
          titulo_servico: "Cartões de Visita",
          cliente_nome: "Clínica Vida",
          etapa_kanban: "pronto_retirada",
          prazo_entrega: "2026-12-28",
          valor_total: 450,
          created_at: "2026-12-15T09:00:00Z",
          updated_at: "2026-12-16T09:00:00Z",
        },
        {
          id: "os3",
          codigo_exibicao: "OS-100",
          titulo_servico: "Adesivo Vitrine",
          cliente_nome: "Loja Sol",
          etapa_kanban: "entregue",
          prazo_entrega: "2026-12-10",
          valor_total: 600,
          created_at: "2026-12-03T09:00:00Z",
          updated_at: "2026-12-10T14:00:00Z",
        },
      ],
      lancamentos: [
        {
          id: "f1",
          tipo: "receber",
          status: "pago",
          valor_bruto: 3000,
          valor_liquido: 3000,
          data_emissao: "2026-12-02",
          data_vencimento: "2026-12-05",
          pago_em: "2026-12-05",
        },
        {
          id: "f2",
          tipo: "receber",
          status: "aberto",
          valor_bruto: 1000,
          valor_liquido: 1000,
          data_emissao: "2026-12-10",
          data_vencimento: "2026-12-22",
          pago_em: null,
        },
        {
          id: "f3",
          tipo: "pagar",
          status: "pago",
          valor_bruto: 1200,
          valor_liquido: 1200,
          data_emissao: "2026-12-01",
          data_vencimento: "2026-12-08",
          pago_em: "2026-12-08",
        },
        {
          id: "f4",
          tipo: "receber",
          status: "pago",
          valor_bruto: 2000,
          valor_liquido: 2000,
          data_emissao: "2026-11-05",
          data_vencimento: "2026-11-10",
          pago_em: "2026-11-10",
        },
      ],
      leads: [
        { id: "l1", source: "meta_ads", created_at: "2026-12-06T12:00:00Z" },
        { id: "l2", source: "whatsapp", created_at: "2026-12-07T12:00:00Z" },
      ],
    });

    expect(payload.kpis.faturamento.atual).toBe(4000);
    expect(payload.kpis.faturamento.anterior).toBe(2000);
    expect(payload.kpis.faturamento.deltaPct).toBe(100);
    expect(payload.kpis.caixa.recebido).toBe(3000);
    expect(payload.kpis.caixa.aReceberAberto).toBe(1000);
    expect(payload.kpis.caixa.saldo).toBe(1800);
    expect(payload.kpis.orcamentos.total).toBe(2);
    expect(payload.kpis.orcamentos.aprovados).toBe(1);
    expect(payload.kpis.orcamentos.taxaConversaoPct).toBe(50);
    expect(payload.kpis.producao.ativas).toBe(2);
    expect(payload.kpis.producao.atrasadas).toBe(1);
    expect(payload.kpis.producao.prontasRetirada).toBe(1);
    expect(payload.kpis.producao.entreguesPeriodo).toBe(1);
    expect(payload.kpis.anuncios.leadsAnunciosPeriodo).toBe(1);
    expect(payload.alertas.vencendoHojeCount).toBe(1);
    expect(payload.alertas.osAtrasadas).toHaveLength(1);
    expect(payload.evolucaoMensal).toHaveLength(6);
    expect(payload.evolucaoMensal[5]?.competencia).toBe("2026-12");
    expect(payload.evolucaoMensal[5]?.sparkline).toHaveLength(4);
  });
});
