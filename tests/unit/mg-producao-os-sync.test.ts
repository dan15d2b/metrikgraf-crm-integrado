import React from "react";
import { NextRequest } from "next/server";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { moveLeadHandler as MoveLeadHandlerFn } from "@/app/api/v1/leads/_handler";

const hoisted = vi.hoisted(() => ({
  requireRole: vi.fn(),
  requireSupportWrite: vi.fn(),
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  audit: vi.fn(),
  moveLeadSpy: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastWarning: vi.fn(),
  toastInfo: vi.fn(),
  apiClientGet: vi.fn(),
  apiClientPost: vi.fn(),
  apiClientPatch: vi.fn(),
  apiClientDelete: vi.fn(),
}));

vi.mock("@/lib/auth/require-role", () => ({ requireRole: hoisted.requireRole }));
vi.mock("@/lib/impersonate/support", () => ({
  requireSupportWrite: hoisted.requireSupportWrite,
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: hoisted.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: hoisted.createAdminClient }));
vi.mock("@/lib/audit", () => ({ audit: hoisted.audit }));
vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/app/api/v1/leads/_handler", async (importOriginal) => {
  const actual = await importOriginal<{ moveLeadHandler: typeof MoveLeadHandlerFn }>();
  return {
    ...actual,
    moveLeadHandler: vi.fn(async (...args: Parameters<typeof MoveLeadHandlerFn>) => {
      hoisted.moveLeadSpy(...args);
      return {
        id: args[2],
        stage_id: args[3].to_stage_id,
        updated_at: "2026-11-29T15:00:00.000Z",
      };
    }),
  };
});
vi.mock("sonner", () => ({
  toast: {
    success: hoisted.toastSuccess,
    error: hoisted.toastError,
    warning: hoisted.toastWarning,
    info: hoisted.toastInfo,
  },
}));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: hoisted.apiClientGet,
    post: hoisted.apiClientPost,
    patch: hoisted.apiClientPatch,
    delete: hoisted.apiClientDelete,
  },
}));

import { executarBaixaEstoqueOs } from "@/lib/metrikgraf/estoque/baixaOs";
import {
  atualizarOsOrg,
  criarOsDeOrcamento,
  listarOrdensServicoOrg,
  moverColunaOs,
  registrarPagamentoOsOrg,
  removerPagamentoOsOrg,
} from "@/lib/metrikgraf/ordens-servico/repo";
import type { OrdemServicoRecord } from "@/lib/metrikgraf/ordens-servico/defaults";
import { RegistrarPagamentoModal } from "@/components/metrikgraf/ordens-servico/OsCreateAndPaymentModals";
import { OsPdfA4Modal } from "@/components/metrikgraf/ordens-servico/OsPdfA4Modal";
import { OsWorkspaceView } from "@/components/metrikgraf/ordens-servico/OsWorkspaceView";
import { ProducaoOsClient } from "@/app/app/producao/_client";
import {
  GET as getOrdensRoute,
  POST as postOrdensRoute,
} from "@/app/api/v1/mg/ordens-servico/route";
import {
  PATCH as patchOrdemRoute,
} from "@/app/api/v1/mg/ordens-servico/[id]/route";
import {
  DELETE as deletePagamentoRoute,
  POST as postPagamentoRoute,
} from "@/app/api/v1/mg/ordens-servico/[id]/pagamentos/route";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ORG_ID = "99999999-9999-4999-8999-999999999999";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PIPELINE_ID = "33333333-3333-4333-8333-333333333333";
const STAGE_PROD_ID = "44444444-4444-4444-8444-444444444401";
const STAGE_ACAB_ID = "44444444-4444-4444-8444-444444444402";
const STAGE_GANHO_ID = "44444444-4444-4444-8444-444444444403";
const LEAD_ID = "55555555-5555-4555-8555-555555555555";
const CONTACT_ID = "66666666-6666-4666-8666-666666666666";
const SUBSTRATO_ID = "77777777-7777-4777-8777-777777777777";
const INSUMO_METALON_ID = "88888888-8888-4888-8888-888888888888";
const OS_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORC_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Row = Record<string, unknown>;

function criarBancoEmMemoria(seed?: Partial<Record<string, Row[]>>) {
  const tables: Record<string, Row[]> = {
    organizations: [{ id: ORG_ID, legal_name: "Gráfica Teste Ltda", display_name: "Gráfica Teste", cnpj: "11.222.333/0001-81" }],
    contacts: [{ id: CONTACT_ID, organization_id: ORG_ID, name: "Cliente Teste", display_name: "Cliente Teste", phone_number: "61999990000", email: "cli@teste.com", is_blocked: false, is_personal: false, is_merged_into: null }],
    catalog_products: [],
    crm_pipelines: [{ id: PIPELINE_ID, organization_id: ORG_ID, name: "Comercial", is_archived: false }],
    crm_stages: [
      { id: STAGE_PROD_ID, organization_id: ORG_ID, pipeline_id: PIPELINE_ID, name: "Em Produção", slug: "em_producao", position: 3, is_won: false, is_lost: false, is_archived: false },
      { id: STAGE_ACAB_ID, organization_id: ORG_ID, pipeline_id: PIPELINE_ID, name: "Acabamento & Expedição", slug: "acabamento", position: 4, is_won: false, is_lost: false, is_archived: false },
      { id: STAGE_GANHO_ID, organization_id: ORG_ID, pipeline_id: PIPELINE_ID, name: "Concluído / Entregue", slug: "ganho", position: 5, is_won: true, is_lost: false, is_archived: false },
    ],
    crm_leads: [
      { id: LEAD_ID, organization_id: ORG_ID, pipeline_id: PIPELINE_ID, stage_id: STAGE_PROD_ID, contact_id: CONTACT_ID, status: "open", title: "Folder 1000un", updated_at: "2026-11-29T10:00:00.000Z" },
    ],
    mg_config_financeira: [],
    mg_integracoes: [
      {
        organization_id: ORG_ID,
        mapa_etapas_os: {
          acabamento: STAGE_ACAB_ID,
        },
      },
    ],
    mg_maquinas: [],
    mg_acabamentos: [],
    mg_substratos: [
      {
        id: SUBSTRATO_ID,
        organization_id: ORG_ID,
        preset_origem_codigo: "SUB-PAP-COUCHE170-6696",
        nome: "Couchê 170g 66x96",
        categoria: "papeis",
        origem: "Nacional",
        formato_tipo: "folha",
        largura_mm: 660,
        altura_mm: 960,
        gramatura_g: 170,
        espessura_mm: 0.15,
        peso_kg: 0,
        sentido_fibra: "livre",
        unidade_compra: "folha",
        unidade_consumo: "folha",
        fator_conversao: 1,
        custo_unitario: 1.5,
        perda_tecnica_pct: 2,
        estoque_atual: 50,
        estoque_minimo: 20,
        aceita_retalho_util: true,
        retalho_min_w_mm: 150,
        retalho_min_h_mm: 210,
        regras_calculo_json: {},
        ativo: true,
      },
    ],
    mg_insumos_estoque: [
      {
        id: INSUMO_METALON_ID,
        organization_id: ORG_ID,
        codigo: "INS-MET-2020",
        nome: "Barra Metalon 20x20 6m",
        categoria: "estrutura_metalica",
        unidade: "barra",
        estoque_atual: 5,
        estoque_minimo: 2,
        custo_unitario: 54,
        ativo: true,
      },
    ],
    mg_estoque_movimentacoes: [],
    mg_orcamentos: [
      {
        id: ORC_ID,
        organization_id: ORG_ID,
        numero_sequencial: 1001,
        revisao: 1,
        codigo_exibicao: "001001.01",
        contact_id: CONTACT_ID,
        lead_id: LEAD_ID,
        cliente_nome: "Cliente Teste Ltda",
        cliente_telefone: "(61) 99999-0000",
        cliente_snapshot_json: { nomeRazao: "Cliente Teste Ltda", telefoneSolicitante: "(61) 99999-0000" },
        status: "aprovado",
        forma_pagamento: "Pix",
        condicao_pagamento_texto: "PIX 50/50",
        valor_total: 1200,
        payload_json: {
          itens: [
            {
              id: "itm-1",
              tituloServico: "Folder Institucional A4",
              quantidade: 1000,
              unidadeComercial: "Un",
              prazoDiasUteis: 4,
              sangriaMm: 3,
              planos: [],
              acabamentos: [],
              insumosAvulsos: [],
            },
          ],
        },
        ativo: true,
        created_at: "2026-11-29T10:00:00.000Z",
        updated_at: "2026-11-29T10:00:00.000Z",
      },
    ],
    mg_orcamento_itens: [],
    mg_orcamento_planos: [],
    mg_ordens_servico: [
      {
        id: OS_ID,
        organization_id: ORG_ID,
        numero_sequencial: 1082,
        codigo_exibicao: "OS-1082",
        orcamento_id: ORC_ID,
        orcamento_codigo: "001001.01",
        orcamento_item_id: "itm-1",
        lead_id: LEAD_ID,
        contact_id: CONTACT_ID,
        cliente_snapshot_json: {
          clienteId: CONTACT_ID,
          tipoPessoa: "PJ",
          grupoCliente: "empresa",
          nomeRazao: "Cliente Teste Ltda",
          telefoneSolicitante: "(61) 99999-0000",
        },
        vendedor_nome: "Daniel Brito",
        titulo_servico: "Folder Institucional A4",
        tipo_orcamento_nome: "Panfleto / Folder Comercial",
        quantidade: 1000,
        unidade_comercial: "Un",
        prazo_entrega: "2026-12-03T17:00:00.000Z",
        modalidade_entrega: "Retirada no Balcão",
        local_entrega: null,
        etapa_kanban: "pre_impressao",
        status_arte: "aprovada",
        bloquear_producao_sem_sinal: false,
        alerta_negocio_perdido: false,
        estoque_baixado_em: null,
        condicao_pagamento: "sinal_50_50",
        condicao_pagamento_texto: "PIX (50% sinal + 50% entrega)",
        forma_pagamento_prevista: "Pix",
        valor_total: 1200,
        valor_entrada_previsto: 600,
        instrucoes_tecnicas: "",
        checklist_json: [
          { id: "chk-1", texto: "Conferir arte", concluido: false },
        ],
        snapshot_producao_json: {
          planos: [
            {
              planoId: "pl-1",
              nome: "Folder A4",
              cores: "4x4",
              densidade: "Media",
              substratoId: SUBSTRATO_ID,
              substratoVariationId: null,
              substratoNome: "Couchê 170g 66x96",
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
              formatoCorteLabel: "4× SRA3",
              folhasInteirasEstoque: 80,
              folhasBrutasMaquina: 320,
              cutParts: 4,
              cutWCm: 33,
              cutHCm: 48,
              feedWCm: 33,
              feedHCm: 48,
              cols: 1,
              rows: 2,
              effectiveUp: 2,
              rotated: false,
              gripperMm: 12,
              maquinaNome: "Xerox Versant 180",
              maquinaCodigo: null,
              machineVelocidadeLabel: "2200 fls/h",
              tempoMin: 20,
              metrosLinearesBobina: 0,
              metrosQuadradosTotais: 0,
              instrucaoAlmoxarifado: "Retirar 80 folhas inteiras",
              estruturaMetalon: {
                perfilLabel: "Metalon 20x20",
                larguraCm: 100,
                alturaCm: 100,
                larguraPlacaCm: 100,
                alturaPlacaCm: 100,
                profundidadeCm: 0,
                recuoPerimetralCm: 0,
                totalMontantesVerticaisPorQuadro: 2,
                comprimentoMontanteCm: 100,
                posicoesVerticaisCm: [0, 100],
                posicoesHorizontaisCm: [0, 100],
                vaoVerticalCm: 100,
                metrosLinearesTotais: 4,
                pesoTotalKg: 4.1,
                totalBarrasEstoque: 2,
                aproveitamentoBarrasPct: 85,
                custoMaterialMetalon: 108,
                barrasPlanoCorte: [],
              },
            },
          ],
          roteiro: [],
          insumosExtras: [],
        },
        ordem_coluna: 0,
        ativo: true,
        created_at: "2026-11-29T10:00:00.000Z",
        updated_at: "2026-11-29T10:00:00.000Z",
      },
    ],
    mg_os_pagamentos: [],
    mg_financeiro_lancamentos: [],
    mg_documentos_fiscais: [],
    ...seed,
  };

  let idSeq = 1;

  function makeBuilder(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    const orders: Array<{ col: string; asc: boolean }> = [];
    let limitN: number | null = null;
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: unknown = null;

    const applyFilters = (rows: Row[]) => rows.filter((r) => filters.every((fn) => fn(r)));

    const execute = async (): Promise<{ data: unknown; error: null }> => {
      const list = (tables[table] ??= []);

      if (op === "insert") {
        const items = (Array.isArray(payload) ? payload : [payload]) as Row[];
        const inserted = items.map((item) => {
          const row: Row = {
            id: (item.id as string) ?? `00000000-0000-4000-8000-${String(idSeq++).padStart(12, "0")}`,
            created_at: item.created_at ?? new Date().toISOString(),
            updated_at: item.updated_at ?? new Date().toISOString(),
            ...item,
          };
          list.push(row);
          return { ...row };
        });
        return { data: Array.isArray(payload) ? inserted : inserted[0], error: null };
      }

      if (op === "update") {
        const matched = applyFilters(list);
        const patch = (payload ?? {}) as Row;
        const updatedRows: Row[] = [];
        for (const r of matched) {
          Object.assign(r, patch);
          updatedRows.push({ ...r });
        }
        return { data: updatedRows, error: null };
      }

      if (op === "delete") {
        const matchedSet = new Set(applyFilters(list));
        const deleted = [...matchedSet].map((r) => ({ ...r }));
        tables[table] = list.filter((r) => !matchedSet.has(r));
        return { data: deleted, error: null };
      }

      let out = applyFilters(list).map((r) => ({ ...r }));
      if (orders.length > 0) {
        out.sort((a, b) => {
          for (const o of orders) {
            const av = a[o.col];
            const bv = b[o.col];
            if (av === bv) continue;
            if (av == null) return o.asc ? -1 : 1;
            if (bv == null) return o.asc ? 1 : -1;
            if (av < bv) return o.asc ? -1 : 1;
            if (av > bv) return o.asc ? 1 : -1;
          }
          return 0;
        });
      }
      if (limitN !== null) out = out.slice(0, limitN);
      return { data: out, error: null };
    };

    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: (v: unknown) => {
        op = "insert";
        payload = v;
        return builder;
      },
      update: (v: unknown) => {
        op = "update";
        payload = v;
        return builder;
      },
      delete: () => {
        op = "delete";
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push((r) => r[col] === val);
        return builder;
      },
      neq: (col: string, val: unknown) => {
        filters.push((r) => r[col] !== val);
        return builder;
      },
      is: (col: string, val: unknown) => {
        filters.push((r) => (val === null ? r[col] == null : r[col] === val));
        return builder;
      },
      not: (col: string, operator: string, val: unknown) => {
        if (operator === "is" && val === null) {
          filters.push((r) => r[col] !== null && r[col] !== undefined);
        }
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      order: (col: string, opts?: { ascending?: boolean }) => {
        orders.push({ col, asc: opts?.ascending !== false });
        return builder;
      },
      limit: (n: number) => {
        limitN = n;
        return builder;
      },
      maybeSingle: async () => {
        const res = await execute();
        const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        return { data: first, error: null };
      },
      single: async () => {
        const res = await execute();
        const first = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        if (!first) {
          return { data: null, error: { code: "PGRST116", message: "No rows" } };
        }
        return { data: first, error: null };
      },
      then: (
        onFulfilled?: (v: { data: unknown; error: null }) => unknown,
        onRejected?: (e: unknown) => unknown,
      ) => execute().then(onFulfilled, onRejected),
    };

    return builder;
  }

  const db = {
    tables,
    from: (table: string) => makeBuilder(table),
  };
  hoisted.createAdminClient.mockReturnValue(db);
  return db;
}

function buildSampleOs(overrides: Partial<OrdemServicoRecord> = {}): OrdemServicoRecord {
  return {
    id: OS_ID,
    numeroSequencial: 1082,
    codigoExibicao: "OS-1082",
    orcamentoId: ORC_ID,
    orcamentoCodigo: "001001.01",
    orcamentoItemId: "itm-1",
    leadId: LEAD_ID,
    contactId: CONTACT_ID,
    alertaNegocioPerdido: false,
    cliente: {
      clienteId: CONTACT_ID,
      tipoPessoa: "PJ",
      grupoCliente: "empresa",
      nomeRazao: "Cliente Teste Ltda",
      nomeFantasia: null,
      cpfCnpj: "11.222.333/0001-81",
      inscricaoEstadual: "ISENTO",
      inscricaoMunicipal: null,
      telefoneEmpresa: null,
      solicitanteNome: "Maria",
      telefoneSolicitante: "(61) 99999-0000",
      email: "cli@teste.com",
      enderecoCompleto: null,
    },
    vendedorNome: "Daniel Brito",
    tituloServico: "Folder Institucional A4",
    tipoOrcamentoNome: "Panfleto / Folder Comercial",
    quantidade: 1000,
    unidadeComercial: "Un",
    prazoEntrega: "2026-12-03T17:00:00.000Z",
    modalidadeEntrega: "Retirada no Balcão",
    localEntrega: null,
    etapaKanban: "pre_impressao",
    statusArte: "aprovada",
    bloquearProducaoSemSinal: false,
    condicaoPagamento: "sinal_50_50",
    condicaoPagamentoTexto: "PIX (50% sinal + 50% entrega)",
    formaPagamentoPrevista: "Pix",
    valorTotal: 1200,
    valorEntradaPrevisto: 600,
    instrucoesTecnicas: "",
    checklist: [{ id: "chk-1", texto: "Conferir arte", concluido: false }],
    estoqueBaixadoEm: null,
    snapshotProducao: {
      planos: [
        {
          planoId: "pl-1",
          nome: "Folder A4",
          cores: "4x4",
          densidade: "Media",
          substratoId: SUBSTRATO_ID,
          substratoVariationId: null,
          substratoNome: "Couchê 170g 66x96",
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
          formatoCorteLabel: "4× SRA3",
          folhasInteirasEstoque: 80,
          folhasBrutasMaquina: 320,
          cutParts: 4,
          cutWCm: 33,
          cutHCm: 48,
          feedWCm: 33,
          feedHCm: 48,
          cols: 1,
          rows: 2,
          effectiveUp: 2,
          rotated: false,
          gripperMm: 12,
          maquinaNome: "Xerox Versant 180",
          maquinaCodigo: null,
          machineVelocidadeLabel: "2200 fls/h",
          tempoMin: 20,
          metrosLinearesBobina: 0,
          metrosQuadradosTotais: 0,
          instrucaoAlmoxarifado: "Retirar 80 folhas inteiras",
          estruturaMetalon: null,
        },
      ],
      roteiro: [],
      insumosExtras: [],
    },
    pagamentos: [],
    documentosFiscais: [],
    ordemColuna: 0,
    ativo: true,
    criadoEm: "2026-11-29T10:00:00.000Z",
    atualizadoEm: "2026-11-29T10:00:00.000Z",
    ...overrides,
  };
}

describe("Task 6 — Produção Unificada, Imposição A4, Baixa Idempotente e Sync Funil", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.requireSupportWrite.mockResolvedValue(null);
    hoisted.requireRole.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "op@grafica.com", full_name: "Operador", idioma: "pt-BR", is_platform_admin: false, support: false },
      org: { orgId: ORG_ID, role: "manager" },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("1. Transição para impressao_corte executa baixa_os exatamente uma vez (idempotência e concorrência)", async () => {
    const db = criarBancoEmMemoria({
      mg_substratos: [
        {
          id: SUBSTRATO_ID,
          organization_id: ORG_ID,
          nome: "Couchê 170g 66x96",
          categoria: "papeis",
          formato_tipo: "folha",
          largura_mm: 660,
          altura_mm: 960,
          unidade_compra: "folha",
          unidade_consumo: "folha",
          fator_conversao: 1,
          custo_unitario: 1.5,
          estoque_atual: 100,
          estoque_minimo: 10,
          regras_calculo_json: {},
          ativo: true,
        },
      ],
    });

    const first = await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "impressao_corte", {
      requestId: "req-baixa-1",
      usuarioNome: "Operador",
    });

    expect(first.baixaExecutada).toBe(true);
    expect(first.os.estoqueBaixadoEm).toBeTruthy();
    expect(db.tables.mg_ordens_servico?.[0]?.estoque_baixado_em).toBeTruthy();
    expect(db.tables.mg_substratos?.[0]?.estoque_atual).toBe(20);
    expect(db.tables.mg_insumos_estoque?.[0]?.estoque_atual).toBe(3);
    expect(db.tables.mg_estoque_movimentacoes).toHaveLength(2);
    expect(db.tables.mg_estoque_movimentacoes?.[0]?.tipo).toBe("baixa_os");

    // Segunda transição envolvendo impressao_corte NÃO pode debitar novamente
    await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "acabamento", {
      requestId: "req-baixa-2",
    });
    const second = await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "impressao_corte", {
      requestId: "req-baixa-3",
      usuarioNome: "Operador",
    });

    expect(second.baixaExecutada).toBe(false);
    expect(db.tables.mg_substratos?.[0]?.estoque_atual).toBe(20);
    expect(db.tables.mg_insumos_estoque?.[0]?.estoque_atual).toBe(3);
    expect(db.tables.mg_estoque_movimentacoes).toHaveLength(2);

    // Concorrência paralela (WHERE estoque_baixado_em IS NULL atômico)
    const dbRace = criarBancoEmMemoria({
      mg_substratos: [
        {
          id: SUBSTRATO_ID,
          organization_id: ORG_ID,
          nome: "Couchê 170g 66x96",
          categoria: "papeis",
          formato_tipo: "folha",
          largura_mm: 660,
          altura_mm: 960,
          unidade_compra: "folha",
          unidade_consumo: "folha",
          fator_conversao: 1,
          custo_unitario: 1.5,
          estoque_atual: 100,
          estoque_minimo: 10,
          regras_calculo_json: {},
          ativo: true,
        },
      ],
    });
    const [r1, r2] = await Promise.all([
      executarBaixaEstoqueOs(dbRace as never, ORG_ID, USER_ID, dbRace.tables.mg_ordens_servico![0]!),
      executarBaixaEstoqueOs(dbRace as never, ORG_ID, USER_ID, dbRace.tables.mg_ordens_servico![0]!),
    ]);
    expect([r1.baixaExecutada, r2.baixaExecutada].filter(Boolean)).toHaveLength(1);
    expect(dbRace.tables.mg_substratos?.[0]?.estoque_atual).toBe(20);
  });

  it("2. Saldo negativo é permitido retornando aviso de estoque negativo sem lançar erro", async () => {
    const db = criarBancoEmMemoria(); // estoque_atual: 50, consumo: 80 => -30

    const res = await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "impressao_corte", {
      requestId: "req-neg-1",
      usuarioNome: "Operador",
    });

    expect(res.baixaExecutada).toBe(true);
    expect(db.tables.mg_substratos?.[0]?.estoque_atual).toBe(-30);
    expect(res.avisosEstoque.length).toBeGreaterThan(0);
    expect(res.avisosEstoque.join(" ")).toMatch(/Saldo negativo/i);
  });

  it("3. Transição para entregue move crm_leads vinculado para etapa is_won com origem_sincronizacao='metrikgraf_sync' (e usa mapa_etapas_os)", async () => {
    const db = criarBancoEmMemoria();

    // Etapa intermediária via mg_integracoes.mapa_etapas_os
    await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "acabamento", {
      requestId: "req-acab",
    });
    expect(hoisted.moveLeadSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ organization_id: ORG_ID }),
      LEAD_ID,
      expect.objectContaining({
        to_stage_id: STAGE_ACAB_ID,
        origem_sincronizacao: "metrikgraf_sync",
      }),
    );

    hoisted.moveLeadSpy.mockClear();

    // Transição para etapa final 'entregue' -> is_won
    const delivered = await moverColunaOs(db as never, ORG_ID, USER_ID, OS_ID, "entregue", {
      requestId: "req-entregue",
    });
    expect(delivered.os.etapaKanban).toBe("entregue");
    expect(delivered.leadSincronizado).toBe(true);
    expect(hoisted.moveLeadSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ organization_id: ORG_ID }),
      LEAD_ID,
      expect.objectContaining({
        to_stage_id: STAGE_GANHO_ID,
        origem_sincronizacao: "metrikgraf_sync",
      }),
    );
  });

  it("4. registrarPagamentoOsOrg insere em mg_os_pagamentos e gera lançamento receber/pago em mg_financeiro_lancamentos", async () => {
    const db = criarBancoEmMemoria();

    const res = await registrarPagamentoOsOrg(db as never, ORG_ID, USER_ID, OS_ID, {
      descricao: "Sinal 50% — PIX",
      formaPagamento: "Pix",
      parcelas: 1,
      valorBruto: 600,
      taxaPct: 0,
      taxaRepassada: false,
      status: "pago",
      dataVencimento: "2026-11-29",
    });

    expect(db.tables.mg_os_pagamentos).toHaveLength(1);
    expect(db.tables.mg_os_pagamentos?.[0]).toMatchObject({
      organization_id: ORG_ID,
      os_id: OS_ID,
      valor_bruto: 600,
      status: "pago",
    });

    expect(db.tables.mg_financeiro_lancamentos).toHaveLength(1);
    expect(db.tables.mg_financeiro_lancamentos?.[0]).toMatchObject({
      organization_id: ORG_ID,
      tipo: "receber",
      origem: "os_pagamento",
      os_id: OS_ID,
      os_pagamento_id: res.pagamentoId,
      status: "pago",
      valor_bruto: 600,
      valor_liquido: 600,
    });

    expect(res.os.pagamentos).toHaveLength(1);
    expect(res.financeiro.totalPagoBruto).toBe(600);
    expect(res.financeiro.saldoRestante).toBe(600);
  });

  it("5. OsWorkspaceView e ProducaoOsClient NÃO contêm coluna 'Sem O.S.', exibem alerta de negócio perdido, SVG duplo e desempacotam apiClient.data", async () => {
    const osAlertada = buildSampleOs({
      alertaNegocioPerdido: true,
      etapaKanban: "impressao_corte",
    });

    const onOpenPrintA4 = vi.fn();
    render(
      React.createElement(OsWorkspaceView, {
        ordens: [osAlertada],
        dbOnline: true,
        loading: false,
        selectedOsId: osAlertada.id,
        onSelectOs: vi.fn(),
        onRefresh: vi.fn(),
        onOpenNewOs: vi.fn(),
        onMoveEtapa: vi.fn(),
        onChangeArte: vi.fn(),
        onToggleBloquearSemSinal: vi.fn(),
        onToggleChecklist: vi.fn(),
        onUpdateEntregaObs: vi.fn(),
        onDismissAlertaPerdido: vi.fn(),
        onOpenRegistrarPagamento: vi.fn(),
        onDarBaixaPagamento: vi.fn(),
        onDeletePagamento: vi.fn(),
        onOpenPrintA4,
        onInactivateOs: vi.fn(),
      }),
    );

    expect(screen.queryByText(/Sem O\.S\./i)).toBeNull();
    expect(
      screen.getAllByText(/Negócio perdido no funil — confirmar cancelamento ou prosseguir/i).length,
    ).toBeGreaterThan(0);

    // Botões de emissão direta na O.S. (prontos para Task 7)
    expect(screen.getByRole("button", { name: /Emitir NF-e/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Emitir NFS-e/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Gerar Boleto/i })).toBeTruthy();

    // Aba Corte & Check mostra os dois gráficos técnicos de imposição lado a lado
    fireEvent.click(screen.getByRole("tab", { name: /Corte & Check/i }));
    await waitFor(() => {
      expect(screen.getByText(/Folha Inteira Estoque:/i)).toBeTruthy();
      expect(screen.getByText(/Imposição:/i)).toBeTruthy();
    });

    // Modal A4 também exibe os dois gráficos técnicos lado a lado
    render(
      React.createElement(OsPdfA4Modal, {
        open: true,
        onClose: vi.fn(),
        os: osAlertada,
        empresa: {
          id: ORG_ID,
          nomeFantasia: "Gráfica Teste",
          razaoSocial: "Gráfica Teste Ltda",
          cnpj: "11.222.333/0001-81",
          inscricaoEstadual: "ISENTO",
          telefoneWhatsapp: "(61) 99999-0000",
          enderecoCompleto: "Brasília/DF",
          logoUrl: null,
        },
        via: "completa",
        onChangeVia: vi.fn(),
      }),
    );
    expect(screen.getByText(/Corte Estoque \/ Guilhotina \(Folha Inteira\)/i)).toBeTruthy();
    expect(screen.getByText(/Imposição em Máquina \(Pinça & Peças\)/i)).toBeTruthy();

    // ProducaoOsClient consome apiClient desempacotando { data }
    hoisted.apiClientGet.mockResolvedValue({
      data: {
        ordens: [osAlertada],
        orcamentosParaConverter: [],
        clientes: [],
        tiposOrcamento: [],
        machines: [],
        substrates: [],
        finishes: [],
        tenantEmpresa: {
          id: ORG_ID,
          nomeFantasia: "Gráfica Teste",
          razaoSocial: "Gráfica Teste Ltda",
          cnpj: "11.222.333/0001-81",
          inscricaoEstadual: "ISENTO",
          telefoneWhatsapp: "(61) 99999-0000",
          enderecoCompleto: "Brasília/DF",
          logoUrl: null,
        },
        configFinanceira: {
          margem_lucro_padrao_pct: 35,
          margem_minima_alerta_pct: 20,
          impostos_padrao_pct: 14.7,
          taxa_pix_pct: 0,
          taxa_dinheiro_pct: 0,
          taxa_debito_pct: 1.49,
          taxas_credito_parcelas_json: { 1: 3.19 },
        },
      },
    });
    hoisted.apiClientPatch.mockResolvedValue({
      data: {
        record: { ...osAlertada, etapaKanban: "acabamento" },
        baixaExecutada: false,
        avisosEstoque: [],
      },
    });

    render(
      React.createElement(ProducaoOsClient, {
        role: "manager",
        usuarioNome: "Operador",
      }),
    );

    await waitFor(() => {
      expect(hoisted.apiClientGet).toHaveBeenCalledWith("/api/v1/mg/ordens-servico");
    });

    expect(screen.queryByText(/Sem O\.S\./i)).toBeNull();
  });

  it("6. Rotas /api/v1/mg/ordens-servico*, trava de sinal, documentos fiscais em listarOrdensServicoOrg e isolamento multi-tenant", async () => {
    const db = criarBancoEmMemoria({
      mg_documentos_fiscais: [
        {
          id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          organization_id: ORG_ID,
          tipo_documento: "nfe",
          os_id: OS_ID,
          os_codigo: "OS-1082",
          cliente_nome: "Cliente Teste Ltda",
          provedor: "sefaz_a1_direto",
          ambiente: "homologacao",
          numero: 42,
          serie: "1",
          valor_total: 1200,
          status: "homologacao_emitida",
          mensagem_retorno: "Emitida em homologação",
          emitido_por: "Operador",
          created_at: "2026-11-29T12:00:00.000Z",
        },
      ],
    });
    hoisted.createClient.mockResolvedValue(db);

    const listed = await listarOrdensServicoOrg(db as never, ORG_ID);
    expect(listed.ordens).toHaveLength(1);
    expect(listed.ordens[0]?.documentosFiscais).toHaveLength(1);
    expect(listed.orcamentosParaConverter).toHaveLength(1);

    // GET route
    const getRes = await getOrdensRoute(new NextRequest("http://localhost/api/v1/mg/ordens-servico"));
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as { data: { ordens: OrdemServicoRecord[] } };
    expect(getJson.data.ordens).toHaveLength(1);

    // POST /pagamentos route
    const payRes = await postPagamentoRoute(
      new NextRequest(`http://localhost/api/v1/mg/ordens-servico/${OS_ID}/pagamentos`, {
        method: "POST",
        body: JSON.stringify({
          descricao: "Sinal PIX",
          formaPagamento: "Pix",
          parcelas: 1,
          valorBruto: 600,
          taxaPct: 0,
          taxaRepassada: false,
          status: "pago",
        }),
      }),
      { params: Promise.resolve({ id: OS_ID }) },
    );
    expect(payRes.status).toBe(201);

    // PATCH route movendo para impressao_corte
    const patchRes = await patchOrdemRoute(
      new NextRequest(`http://localhost/api/v1/mg/ordens-servico/${OS_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ etapaKanban: "impressao_corte" }),
      }),
      { params: Promise.resolve({ id: OS_ID }) },
    );
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { data: { baixaExecutada: boolean; avisosEstoque: string[] } };
    expect(patchJson.data.baixaExecutada).toBe(true);
    expect(patchJson.data.avisosEstoque.length).toBeGreaterThan(0);

    // Dispensar alerta_negocio_perdido via atualizarOsOrg
    db.tables.mg_ordens_servico![0]!.alerta_negocio_perdido = true;
    const updated = await atualizarOsOrg(db as never, ORG_ID, USER_ID, OS_ID, {
      alertaNegocioPerdido: false,
    });
    expect(updated.alertaNegocioPerdido).toBe(false);

    // Isolamento cross-tenant: POST O.S. manual com contactId de outra org retorna 404
    db.tables.contacts!.push({
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      organization_id: OTHER_ORG_ID,
      name: "Outro Tenant",
    });
    const crossTenantRes = await postOrdensRoute(
      new NextRequest("http://localhost/api/v1/mg/ordens-servico", {
        method: "POST",
        body: JSON.stringify({
          orcamentoId: null,
          cliente: {
            clienteId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            nomeRazao: "Outro Tenant",
            telefoneSolicitante: "",
          },
          tituloServico: "Serviço Invasor",
          prazoEntrega: "2026-12-05T17:00:00.000Z",
          valorTotal: 100,
        }),
      }),
    );
    expect(crossTenantRes.status).toBe(404);
  });

  it("7. [Fix 1] removerPagamentoOsOrg valida vínculo (os_id, pagamentoId) antes de cancelar mg_financeiro_lancamentos", async () => {
    const OS_B_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const db = criarBancoEmMemoria();
    db.tables.mg_ordens_servico!.push({
      ...db.tables.mg_ordens_servico![0]!,
      id: OS_B_ID,
      numero_sequencial: 1083,
      codigo_exibicao: "OS-1083",
    });

    const pagB = await registrarPagamentoOsOrg(db as never, ORG_ID, USER_ID, OS_B_ID, {
      descricao: "Sinal O.S. B",
      formaPagamento: "Pix",
      parcelas: 1,
      valorBruto: 400,
      taxaPct: 0,
      taxaRepassada: false,
      status: "pago",
    });

    // Tentar remover pagamento da O.S. B usando a URL/osId da O.S. A deve retornar 404 SEM cancelar o financeiro da O.S. B
    await expect(
      removerPagamentoOsOrg(db as never, ORG_ID, USER_ID, OS_ID, pagB.pagamentoId),
    ).rejects.toMatchObject({ status: 404, code: "not_found" });

    hoisted.createClient.mockResolvedValue(db);
    const delMismatchRes = await deletePagamentoRoute(
      new NextRequest(
        `http://localhost/api/v1/mg/ordens-servico/${OS_ID}/pagamentos?pagamentoId=${pagB.pagamentoId}`,
        { method: "DELETE" },
      ),
      { params: Promise.resolve({ id: OS_ID }) },
    );
    expect(delMismatchRes.status).toBe(404);
    expect(db.tables.mg_os_pagamentos).toHaveLength(1);
    expect(db.tables.mg_financeiro_lancamentos?.[0]?.status).toBe("pago");

    // Remover pelo osId correto (O.S. B) remove pagamento e cancela somente o lançamento correspondente
    const afterRemove = await removerPagamentoOsOrg(db as never, ORG_ID, USER_ID, OS_B_ID, pagB.pagamentoId);
    expect(afterRemove.pagamentos).toHaveLength(0);
    expect(db.tables.mg_os_pagamentos).toHaveLength(0);
    expect(db.tables.mg_financeiro_lancamentos?.[0]?.status).toBe("cancelado");
  });

  it("8. [Fix 2] GET /api/v1/mg/ordens-servico para agent oculta custoMaterialMetalon (Regra 4a) e preserva taxasPagamento para o caixa", async () => {
    const db = criarBancoEmMemoria({
      mg_config_financeira: [
        {
          organization_id: ORG_ID,
          margem_lucro_padrao_pct: 42,
          margem_minima_alerta_pct: 25,
          impostos_padrao_pct: 16,
          taxa_pix_pct: 0.79,
          taxa_dinheiro_pct: 0,
          taxa_debito_pct: 1.99,
          taxas_credito_parcelas_json: { "1": 3.79, "3": 6.45 },
          alerta_vencimento_dias: 3,
        },
      ],
    });
    hoisted.createClient.mockResolvedValue(db);
    hoisted.requireRole.mockResolvedValue({
      ok: true,
      user: { id: USER_ID, email: "agent@grafica.com", full_name: "Atendente", idioma: "pt-BR", is_platform_admin: false, support: false },
      org: { orgId: ORG_ID, role: "agent" },
    });

    const res = await getOrdensRoute(new NextRequest("http://localhost/api/v1/mg/ordens-servico"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: {
        ordens: Array<{
          snapshotProducao: { planos: Array<{ estruturaMetalon?: Record<string, unknown> | null }> };
        }>;
        configFinanceira: Record<string, unknown>;
        taxasPagamento: {
          taxa_pix_pct: number;
          taxa_dinheiro_pct: number;
          taxa_debito_pct: number;
          taxas_credito_parcelas_json: Record<number, number>;
        };
      };
    };

    const metalon = body.data.ordens[0]?.snapshotProducao.planos[0]?.estruturaMetalon;
    expect(metalon).toBeTruthy();
    expect(metalon).not.toHaveProperty("custoMaterialMetalon");
    expect(body.data.configFinanceira).not.toHaveProperty("margem_lucro_padrao_pct");
    expect(body.data.taxasPagamento).toMatchObject({
      taxa_pix_pct: 0.79,
      taxa_debito_pct: 1.99,
    });
    expect(body.data.taxasPagamento.taxas_credito_parcelas_json[3]).toBe(6.45);

    // ProducaoOsClient repassa taxasPagamento recebidas ao RegistrarPagamentoModal mesmo para papel agent
    hoisted.apiClientGet.mockResolvedValueOnce({ data: body.data });
    const osSample = buildSampleOs();
    render(
      React.createElement(RegistrarPagamentoModal, {
        open: true,
        onClose: vi.fn(),
        os: osSample,
        configFinanceira: {
          margem_lucro_padrao_pct: 0,
          margem_minima_alerta_pct: 0,
          impostos_padrao_pct: 0,
          custo_hora_homem_padrao: 35,
          ...body.data.taxasPagamento,
        },
        onSubmit: vi.fn(),
      }),
    );

    expect(screen.getByText(/0,79%/i)).toBeTruthy();
  });

  it("9. [Fix 3] criarOsDeOrcamento + POST /api/v1/mg/ordens-servico calcula telemetria real (folhas, corte, dimensões, Metalon) e respeita itemIndex", async () => {
    const ACM_SUB_ID = "77777777-7777-4777-8777-777777777702";
    const CNC_MAQ_ID = "77777777-7777-4777-8777-777777777703";
    const DIG_MAQ_ID = "77777777-7777-4777-8777-777777777704";

    const db = criarBancoEmMemoria({
      mg_maquinas: [
        {
          id: DIG_MAQ_ID,
          organization_id: ORG_ID,
          preset_origem_codigo: "MAQ-DIG-VERSANT180",
          nome: "Xerox Versant 180",
          categoria: "digital_folha",
          tipo_alimentacao: "folha_plana",
          formato_max_w_mm: 330,
          formato_max_h_mm: 488,
          formato_min_w_mm: 100,
          formato_min_h_mm: 148,
          pinca_mm: 4,
          contrapinca_mm: 4,
          margem_lateral_mm: 4,
          kerf_mm: 0,
          cores_suportadas_json: ["4x4", "4x0"],
          modos_impressao_json: ["duplex_auto"],
          tempo_acerto_min: 5,
          perda_acerto_fixa: 3,
          perda_variavel_pct: 1,
          velocidade_nominal: 2200,
          unidade_velocidade: "fls/h",
          fator_eficiencia: 0.85,
          custo_hora_rkw_efetivo: 84.5,
          custo_insumo_json: { tipo: "clique_digital", pb: 0.06, cor_media: 0.28 },
          parametros_especificos_json: {},
          ativo: true,
        },
        {
          id: CNC_MAQ_ID,
          organization_id: ORG_ID,
          preset_origem_codigo: "MAQ-CNC-ROUTER1325",
          nome: "Router CNC 1325",
          categoria: "router_cnc",
          tipo_alimentacao: "mesa_rigida",
          formato_max_w_mm: 1300,
          formato_max_h_mm: 2500,
          formato_min_w_mm: 100,
          formato_min_h_mm: 100,
          pinca_mm: 0,
          contrapinca_mm: 0,
          margem_lateral_mm: 15,
          kerf_mm: 6,
          cores_suportadas_json: ["sem_impressao"],
          modos_impressao_json: [],
          tempo_acerto_min: 15,
          perda_acerto_fixa: 0,
          perda_variavel_pct: 2,
          velocidade_nominal: 15,
          unidade_velocidade: "m2/h",
          fator_eficiencia: 0.85,
          custo_hora_rkw_efetivo: 110,
          custo_insumo_json: {},
          parametros_especificos_json: {},
          ativo: true,
        },
      ],
      mg_substratos: [
        {
          id: SUBSTRATO_ID,
          organization_id: ORG_ID,
          preset_origem_codigo: "SUB-PAP-COUCHE170-6696",
          nome: "Papel Couché 170g (66x96)",
          categoria: "papeis",
          origem: "Nacional",
          formato_tipo: "folha",
          largura_mm: 660,
          altura_mm: 960,
          gramatura_g: 170,
          espessura_mm: 0.15,
          peso_kg: 0,
          sentido_fibra: "livre",
          unidade_compra: "folha",
          unidade_consumo: "folha",
          fator_conversao: 1,
          custo_unitario: 1.4,
          perda_tecnica_pct: 2,
          estoque_atual: 500,
          estoque_minimo: 20,
          aceita_retalho_util: true,
          retalho_min_w_mm: 150,
          retalho_min_h_mm: 210,
          regras_calculo_json: {},
          ativo: true,
        },
        {
          id: ACM_SUB_ID,
          organization_id: ORG_ID,
          preset_origem_codigo: "SUB-CHP-ACM3-500122",
          nome: "Chapa ACM 3mm (5,00 x 1,22 m)",
          categoria: "fachadas_metalon",
          origem: "Nacional",
          formato_tipo: "chapa",
          largura_mm: 1220,
          altura_mm: 5000,
          gramatura_g: 0,
          espessura_mm: 3,
          peso_kg: 18.5,
          sentido_fibra: "livre",
          unidade_compra: "chapa",
          unidade_consumo: "chapa",
          fator_conversao: 1,
          custo_unitario: 480,
          perda_tecnica_pct: 3,
          estoque_atual: 10,
          estoque_minimo: 2,
          aceita_retalho_util: true,
          retalho_min_w_mm: 300,
          retalho_min_h_mm: 300,
          regras_calculo_json: { permite_bandeja_acm: true },
          ativo: true,
        },
      ],
      mg_orcamentos: [
        {
          id: ORC_ID,
          organization_id: ORG_ID,
          numero_sequencial: 1005,
          revisao: 1,
          codigo_exibicao: "001005.01",
          contact_id: CONTACT_ID,
          lead_id: LEAD_ID,
          cliente_nome: "Cliente Real Ltda",
          cliente_telefone: "(61) 99999-0000",
          cliente_snapshot_json: {
            clienteId: CONTACT_ID,
            tipoPessoa: "PJ",
            grupoCliente: "empresa",
            nomeRazao: "Cliente Real Ltda",
            telefoneSolicitante: "(61) 99999-0000",
          },
          vendedor_nome: "Daniel Brito",
          status: "aprovado",
          forma_pagamento: "Pix",
          condicao_pagamento_texto: "PIX 50/50",
          valor_total: 4200,
          payload_json: {
            condicaoPagamento: "sinal_50_50",
            entradaPct: 50,
            formaPagamento: "Pix",
            itens: [
              {
                id: "itm-folder",
                tituloServico: "Folder A4 1000un",
                quantidade: 1000,
                unidadeComercial: "Un",
                prazoDiasUteis: 3,
                sangriaMm: 3,
                planos: [
                  {
                    id: "pln-folder",
                    nome: "Miolo",
                    substratoCodigo: "SUB-PAP-COUCHE170-6696",
                    substratoNome: "Papel Couché 170g (66x96)",
                    maquinaCodigo: "MAQ-DIG-VERSANT180",
                    maquinaNome: "Xerox Versant 180",
                    larguraCm: 21,
                    alturaCm: 29.7,
                    paginasOuVias: 1,
                    cores: "4x4",
                  },
                ],
                acabamentos: [],
                insumosAvulsos: [],
              },
              {
                id: "itm-fachada",
                tituloServico: "Fachada ACM + Metalon",
                quantidade: 1,
                unidadeComercial: "Un",
                prazoDiasUteis: 7,
                sangriaMm: 40,
                planos: [
                  {
                    id: "pln-fachada",
                    nome: "Bandeja ACM + Estrutura",
                    substratoCodigo: "SUB-CHP-ACM3-500122",
                    substratoNome: "Chapa ACM 3mm (5,00 x 1,22 m)",
                    maquinaCodigo: "MAQ-CNC-ROUTER1325",
                    maquinaNome: "Router CNC 1325",
                    larguraCm: 400,
                    alturaCm: 120,
                    paginasOuVias: 1,
                    cores: "sem_impressao",
                    metalonConfig: {
                      enabled: true,
                      perfilLarguraMm: 20,
                      perfilAlturaMm: 20,
                      profundidadeCm: 0,
                      espacamentoVerticalMaxCm: 100,
                      montantesOverride: null,
                      custoPorBarra: 54,
                      pesoPorMetroKg: 1.03,
                      recuoPerimetralCm: 0,
                    },
                  },
                ],
                acabamentos: [],
                insumosAvulsos: [],
              },
            ],
          },
          ativo: true,
        },
      ],
      mg_ordens_servico: [],
    });

    // 1. Conversão do itemIndex=1 (Fachada ACM + Metalon) via POST route
    hoisted.createClient.mockResolvedValue(db);
    const postFachadaRes = await postOrdensRoute(
      new NextRequest("http://localhost/api/v1/mg/ordens-servico", {
        method: "POST",
        body: JSON.stringify({
          orcamentoId: ORC_ID,
          itemIndex: 1,
        }),
      }),
    );
    expect(postFachadaRes.status).toBe(201);
    const postFachadaJson = (await postFachadaRes.json()) as {
      data: { record: OrdemServicoRecord; created: boolean };
    };
    const osFachada = postFachadaJson.data.record;
    expect(osFachada.tituloServico).toBe("Fachada ACM + Metalon");
    expect(osFachada.orcamentoItemId).toBe("itm-fachada");
    const planoFachada = osFachada.snapshotProducao.planos[0]!;
    expect(planoFachada.substratoTipo).toBe("chapa");
    expect(planoFachada.substratoLarguraCm).toBe(122);
    expect(planoFachada.substratoAlturaCm).toBe(500);
    expect(planoFachada.folhasInteirasEstoque).toBeGreaterThan(0);
    expect(planoFachada.estruturaMetalon).not.toBeNull();
    expect(planoFachada.estruturaMetalon!.totalBarrasEstoque).toBeGreaterThanOrEqual(2);
    expect(osFachada.snapshotProducao.roteiro.some((r) => r.etapa.includes("Serralheria"))).toBe(true);

    // 2. Conversão direta do itemIndex=0 (Folder A4) verifica folhas/corte reais (não 0 / 1 stub)
    db.tables.mg_ordens_servico = [];
    const folderRes = await criarOsDeOrcamento(db as never, ORG_ID, USER_ID, ORC_ID, {
      itemIndex: 0,
    });
    const folderRow = db.tables.mg_ordens_servico.find((r) => r.id === folderRes.osId)!;
    const folderSnap = folderRow.snapshot_producao_json as OrdemServicoRecord["snapshotProducao"];
    const planoFolder = folderSnap.planos[0]!;
    expect(folderRow.titulo_servico).toBe("Folder A4 1000un");
    expect(planoFolder.folhasInteirasEstoque).toBeGreaterThan(10);
    expect(planoFolder.folhasBrutasMaquina).toBeGreaterThan(100);
    expect(planoFolder.cutParts).toBeGreaterThanOrEqual(4);
    expect(planoFolder.effectiveUp).toBeGreaterThanOrEqual(2);
  });
});
