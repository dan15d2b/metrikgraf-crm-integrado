import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG_FINANCEIRA_COMPLETA } from "@/lib/metrikgraf/orcamentos/defaults";
import {
  computeOsFinanceiro,
  computeValorLiquidoPagamento,
  formatFormaPagamentoLabel,
  planejarPagamentosIniciaisOs,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import { inativarOsOrg } from "@/lib/metrikgraf/ordens-servico/repo";
import { sincronizarEtapasEMateriaisOs } from "@/lib/metrikgraf/ordens-servico/syncDetalhes";
import { FormaPagamentoOrcamentoEnum } from "@/lib/metrikgraf/validators/orcamentos";
import { OrdemServicoCreateSchema } from "@/lib/metrikgraf/validators/ordensServico";

vi.mock("@/lib/audit", () => ({
  audit: vi.fn().mockResolvedValue(undefined),
}));

describe("Bloco 2 — Produção (O.S.), Pagamentos Iniciais, Cancelamento e Link Público", () => {
  it("planeja 50% entrada paga + 50% saldo pendente na data de entrega com taxa real de cartão", () => {
    const cfg = {
      ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      taxas_credito_parcelas_json: {
        ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxas_credito_parcelas_json,
        1: 3.19,
        6: 8.5,
      },
    };

    const planos = planejarPagamentosIniciaisOs({
      valorTotal: 1000,
      valorEntrada: 500,
      marcarEntradaPaga: true,
      formaPagamento: "CartaoCredito",
      parcelas: 6,
      condicaoPagamento: "sinal_50_50",
      prazoEntregaIso: "2026-12-30T17:00:00.000Z",
      configFinanceira: cfg,
      nowIso: "2026-12-28T14:00:00.000Z",
    });

    expect(planos).toHaveLength(2);
    expect(planos[0]).toMatchObject({
      valorBruto: 500,
      status: "pago",
      taxaPct: 3.19,
      dataVencimento: "2026-12-28",
    });
    expect(planos[1]).toMatchObject({
      valorBruto: 500,
      status: "pendente",
      parcelas: 6,
      taxaPct: 8.5,
      dataVencimento: "2026-12-30",
    });
    expect(computeValorLiquidoPagamento(500, 8.5, false)).toBeCloseTo(457.5, 2);
  });

  it("planeja 100% pendente no vencimento quando a O.S. é Faturada ou Paga na Retirada (sem entrada)", () => {
    const faturado = planejarPagamentosIniciaisOs({
      valorTotal: 850,
      valorEntrada: 0,
      marcarEntradaPaga: false,
      formaPagamento: "BoletoPJ",
      condicaoPagamento: "faturado",
      prazoFaturamentoDias: 30,
      prazoEntregaIso: "2026-12-30T17:00:00.000Z",
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      nowIso: "2026-12-01T12:00:00.000Z",
    });

    expect(faturado).toHaveLength(1);
    expect(faturado[0]).toMatchObject({
      valorBruto: 850,
      status: "pendente",
      formaPagamento: "BoletoPJ",
      dataVencimento: "2026-12-31",
    });

    const naRetirada = planejarPagamentosIniciaisOs({
      valorTotal: 400,
      valorEntrada: 0,
      marcarEntradaPaga: false,
      formaPagamento: "NaRetirada",
      condicaoPagamento: "faturado",
      prazoEntregaIso: "2026-12-30T17:00:00.000Z",
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      nowIso: "2026-12-28T12:00:00.000Z",
    });

    expect(naRetirada).toHaveLength(1);
    expect(naRetirada[0]).toMatchObject({
      valorBruto: 400,
      status: "pendente",
      formaPagamento: "NaRetirada",
      dataVencimento: "2026-12-30",
    });
  });

  it("aceita Transferencia e NaRetirada no enum oficial e formata os rótulos sem cair em PIX", () => {
    expect(FormaPagamentoOrcamentoEnum.safeParse("Transferencia").success).toBe(true);
    expect(FormaPagamentoOrcamentoEnum.safeParse("NaRetirada").success).toBe(true);
    expect(formatFormaPagamentoLabel("Transferencia")).toBe("Transferência");
    expect(formatFormaPagamentoLabel("NaRetirada")).toBe("Na Retirada");

    const fin = computeOsFinanceiro({
      valorTotal: 500,
      valorEntradaPrevisto: 0,
      condicaoPagamento: "faturado",
      formaPagamentoPrevista: "Transferencia",
      pagamentos: [],
    });
    expect(fin.resumoFormas).toBe("Transferência");
  });

  it("usa vendedor padrão genérico (sem nome pessoal hardcoded) no schema de criação de O.S.", () => {
    const parsed = OrdemServicoCreateSchema.parse({
      cliente: {
        nomeRazao: "Empresa Teste",
        telefoneSolicitante: "11999990000",
      },
      tituloServico: "Banner Lona 440g",
      prazoEntrega: "2026-12-30T17:00:00.000Z",
      valorTotal: 250,
    });
    expect(parsed.vendedorNome).toBe("Atendimento Comercial");
    expect(parsed.vendedorNome.toLowerCase()).not.toContain("daniel");
  });

  it("inativarOsOrg cancela apenas parcelas pendentes e preserva valores já pagos no Financeiro", async () => {
    const osId = "11111111-1111-4111-8111-111111111111";
    const orgId = "22222222-2222-4222-8222-222222222222";
    const userId = "33333333-3333-4333-8333-333333333333";

    const updatedCalls: Array<{ table: string; payload: Record<string, unknown> }> = [];

    const mockSupabase = {
      from(table: string) {
        if (table === "mg_ordens_servico") {
          return {
            update(payload: Record<string, unknown>) {
              updatedCalls.push({ table, payload });
              return {
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => ({
                        data: { id: osId, codigo_exibicao: "OS-2026-0042" },
                        error: null,
                      }),
                    }),
                  }),
                }),
              };
            },
          };
        }
        if (table === "mg_os_pagamentos") {
          return {
            select() {
              return {
                eq: () => ({
                  eq: async () => ({
                    data: [
                      { id: "pag-1", status: "pago", valor_bruto: 300 },
                      { id: "pag-2", status: "pendente", valor_bruto: 300 },
                    ],
                    error: null,
                  }),
                }),
              };
            },
            update(payload: Record<string, unknown>) {
              updatedCalls.push({ table, payload });
              return {
                eq: () => ({
                  eq: () => ({
                    in: async () => ({ error: null }),
                  }),
                }),
              };
            },
          };
        }
        if (table === "mg_financeiro_lancamentos") {
          return {
            update(payload: Record<string, unknown>) {
              updatedCalls.push({ table, payload });
              return {
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      select: async () => ({
                        data: [{ id: "fin-2" }],
                        error: null,
                      }),
                    }),
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    } as unknown as SupabaseClient;

    const res = await inativarOsOrg(mockSupabase, orgId, userId, osId);

    expect(res).toEqual({
      id: osId,
      ativo: false,
      parcelasPendentesCanceladas: 1,
      valorPagoMantido: 300,
    });
    expect(
      updatedCalls.some(
        (c) => c.table === "mg_os_pagamentos" && c.payload.status === "estornado",
      ),
    ).toBe(true);
    expect(
      updatedCalls.some(
        (c) => c.table === "mg_financeiro_lancamentos" && c.payload.status === "cancelado",
      ),
    ).toBe(true);
  });

  it("sincronizarEtapasEMateriaisOs popula etapas e materiais quando vazios e respeita idempotência", async () => {
    const inserted: Record<string, unknown[]> = { mg_os_etapas: [], mg_os_materiais: [] };
    const mockSupabase = {
      from(table: string) {
        return {
          select() {
            return {
              eq: () => ({
                eq: async () => ({ count: inserted[table]?.length ?? 0, error: null }),
              }),
            };
          },
          insert: async (rows: unknown[]) => {
            inserted[table] = [...(inserted[table] ?? []), ...rows];
            return { error: null };
          },
        };
      },
    } as unknown as SupabaseClient;

    const snap = {
      itens: [],
      planos: [
        {
          planoId: "p1",
          nome: "Miolo",
          cores: "4x4",
          densidade: "Media",
          substratoId: null,
          substratoVariationId: null,
          substratoNome: "Couché 150g",
          substratoTipo: "folha" as const,
          substratoLarguraCm: 66,
          substratoAlturaCm: 96,
          comercialWCm: 21,
          comercialHCm: 29.7,
          prodWCm: 21.6,
          prodHCm: 30.3,
          sangriaMm: 3,
          paginasOuVias: 1,
          ehPaginado: false,
          formatoCorteLabel: "33x48",
          folhasInteirasEstoque: 50,
          folhasBrutasMaquina: 200,
          cutParts: 4,
          cutWCm: 33,
          cutHCm: 48,
          feedWCm: 33,
          feedHCm: 48,
          cols: 2,
          rows: 1,
          effectiveUp: 2,
          rotated: false,
          gripperMm: 12,
          maquinaNome: "Xerox C75",
          machineVelocidadeLabel: "",
          tempoMin: 25,
          metrosLinearesBobina: 0,
          metrosQuadradosTotais: 0,
          instrucaoAlmoxarifado: "Retirar 50 folhas",
          estruturaMetalon: null,
        },
      ],
      roteiro: [
        {
          id: "r1",
          etapa: "Impressão",
          planoNome: "Miolo",
          equipamentoProcesso: "Xerox C75",
          tiragemText: "200 fls",
          tempoMin: 25,
          parametros: "4x4",
        },
      ],
      insumosExtras: [{ nome: "Ilhós Nº 0", quantidade: 12, unidade: "un" }],
    };

    const first = await sincronizarEtapasEMateriaisOs(mockSupabase, "org-1", "os-1", snap);
    expect(first).toEqual({ etapasInseridas: 1, materiaisInseridos: 2 });

    const second = await sincronizarEtapasEMateriaisOs(mockSupabase, "org-1", "os-1", snap);
    expect(second).toEqual({ etapasInseridas: 0, materiaisInseridos: 0 });
  });

  it("página pública /pedido/[token] consulta cliente_snapshot_json e mapeia etapa pronto corretamente", () => {
    const src = readFileSync(resolve(process.cwd(), "app/pedido/[token]/page.tsx"), "utf8");
    expect(src).toContain("cliente_snapshot_json");
    expect(src).not.toMatch(/\bcliente_json\b/);
    expect(src).toMatch(/\bpronto:\s*4\b/);
    expect(src).toContain("America/Sao_Paulo");
  });
});
