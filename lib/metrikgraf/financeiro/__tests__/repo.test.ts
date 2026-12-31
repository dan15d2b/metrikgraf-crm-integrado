import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listarFinanceiroOrg } from "@/lib/metrikgraf/financeiro/repo";

function makeQueryMock(response: { data: unknown; error: null }) {
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.order.mockReturnValue(chain);
  chain.limit.mockResolvedValue(response);
  chain.maybeSingle.mockResolvedValue(response);
  return chain;
}

describe("listarFinanceiroOrg", () => {
  it("não seleciona coluna inexistente os_codigo em mg_financeiro_lancamentos e preenche os_codigo via mg_ordens_servico", async () => {
    const lancMock = makeQueryMock({
      data: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          organization_id: "org-1",
          tipo: "receber",
          origem: "os_pagamento",
          os_id: "22222222-2222-4222-8222-222222222222",
          os_pagamento_id: "33333333-3333-4333-8333-333333333333",
          descricao: "OS-2026-0694 — Sinal — Pix",
          categoria: "Vendas",
          forma_pagamento: "Pix",
          valor_bruto: 220,
          taxa_pct: 0,
          valor_liquido: 220,
          data_emissao: "2026-12-16",
          data_vencimento: "2026-12-16",
          pago_em: "2026-12-16T12:00:00.000Z",
          status: "pago",
          created_at: "2026-12-16T12:00:00.000Z",
        },
      ],
      error: null,
    });
    const docMock = makeQueryMock({ data: [], error: null });
    const cfgMock = makeQueryMock({ data: { alerta_vencimento_dias: 5 }, error: null });
    const osMock = makeQueryMock({
      data: [{ id: "22222222-2222-4222-8222-222222222222", codigo_exibicao: "OS-2026-0694" }],
      error: null,
    });
    const contasMock = makeQueryMock({
      data: [{ id: "44444444-4444-4444-8444-444444444444", saldo_inicial: 1000 }],
      error: null,
    });

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "mg_financeiro_lancamentos") return lancMock;
        if (table === "mg_documentos_fiscais") return docMock;
        if (table === "mg_config_financeira") return cfgMock;
        if (table === "mg_ordens_servico") return osMock;
        if (table === "mg_financeiro_contas") return contasMock;
        throw new Error(`Tabela inesperada: ${table}`);
      }),
    } as unknown as SupabaseClient;

    const result = await listarFinanceiroOrg(supabase, "org-1");

    const selectedCols = String(lancMock.select.mock.calls[0]?.[0] ?? "");
    expect(selectedCols).not.toContain("os_codigo");
    expect(result.lancamentos).toHaveLength(1);
    expect(result.lancamentos[0]?.os_codigo).toBe("OS-2026-0694");
    expect(result.resumo.receberPago).toBe(220);
    expect(result.resumo.saldoInicialContas).toBe(1000);
    expect(result.resumo.saldoRealizado).toBe(1220);
    expect(result.alertaVencimentoDias).toBe(5);
  });
});
