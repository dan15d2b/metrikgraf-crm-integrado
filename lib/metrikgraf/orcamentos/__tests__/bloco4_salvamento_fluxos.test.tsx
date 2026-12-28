import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));

import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import {
  isOrcamentoVencido,
  OrcamentosListView,
} from "@/components/metrikgraf/orcamentos/OrcamentosListView";
import {
  OrcamentosWorkspaceView,
  validateDraftBeforePersist,
} from "@/components/metrikgraf/orcamentos/OrcamentosWorkspaceView";
import {
  matchesFinishCategory,
  PainelAcabamentosModal,
} from "@/components/metrikgraf/orcamentos/PainelAcabamentosModal";
import type { FinishRecord } from "@/lib/metrikgraf/cadastros/defaults";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import { mapOrcamentoRow } from "@/lib/metrikgraf/orcamentos/repo";
import { OrcamentoCreateInputSchema } from "@/lib/metrikgraf/validators/orcamentos";

const EMPTY_CATALOG = { machines: [], substrates: [], finishes: [] };
const identityT = (s: string) => s;

function makeFinish(partial: Partial<FinishRecord> & { id: string; nome: string; categoria: string }): FinishRecord {
  return {
    id: partial.id,
    nome: partial.nome,
    categoria: partial.categoria,
    tipo_aplicacao: partial.tipo_aplicacao ?? "maquina",
    escala_tiragem: partial.escala_tiragem ?? "ambas",
    unidade_calculo: partial.unidade_calculo ?? "unidade",
    custo_insumo_unitario: partial.custo_insumo_unitario ?? 0.5,
    maquina_id: null,
    custo_hora_rkw: partial.custo_hora_rkw ?? 60,
    tempo_setup_min: partial.tempo_setup_min ?? 10,
    velocidade_hora: partial.velocidade_hora ?? 500,
    quebra_variavel_pct: partial.quebra_variavel_pct ?? 0,
    exige_operador: true,
    parametros_json: partial.parametros_json ?? {},
    preset_origem_codigo: partial.preset_origem_codigo ?? null,
    ativo: true,
  };
}

function makeValidProductionDraft(overrides?: Partial<OrcamentoRecord>): OrcamentoRecord {
  const blank = createBlankOrcamento({
    nextNumeroSeq: 1200,
    cliente: null,
    produto: null,
    catalog: EMPTY_CATALOG,
  });
  return {
    ...blank,
    id: "22222222-2222-4222-8222-222222222222",
    isNew: false,
    cliente: {
      ...blank.cliente,
      nomeRazao: "Gráfica Modelo Ltda",
      solicitanteNome: "Carlos",
      telefoneSolicitante: "(11) 99999-0000",
    },
    itens: [
      {
        ...blank.itens[0]!,
        tituloServico: "Cartão de Visita 300g",
        quantidade: 1000,
        planos: [
          createBlankPlanoOrcamento({
            nome: "Plano #1",
            larguraCm: 9,
            alturaCm: 5,
            substratoCodigo: "SUB-COUCHE-300",
            substratoNome: "Couché 300g",
            cores: "4x4",
          }),
        ],
      },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("Bloco 4 — Bug B1: Persistência completa no mapOrcamentoRow", () => {
  it("preserva todos os 22 campos comerciais/financeiros/fiscais ao recarregar do banco (caminho principal e fallback)", () => {
    const base = makeValidProductionDraft({
      agenciaNome: "Agência Atlas",
      orcamentoPara: "A Agência",
      dataRespostaPrevista: "2026-06-20",
      tjPct: 2.5,
      cvPct: 3.1,
      caPct: 4.2,
      cePct: 1.8,
      ciPct: 0.9,
      ovPct: 1.5,
      issPct: 5,
      icmPct: 12,
      ipiPct: 4,
      isvPct: 2,
      freteValor: 85.5,
      descontoTipo: "percent",
      descontoValor: 7.5,
      acrescimoValor: 30,
      tipoMapaRkw: "ms1",
      tempoProducaoDias: 6,
      atrasoMedioDias: 2,
      arredondarPrecoGe4: false,
      exibirValorTotalProposta: false,
    });

    const dbRow: Record<string, unknown> = {
      id: base.id,
      numero_sequencial: 1200,
      revisao: 2,
      codigo_exibicao: "001200.02",
      status: "enviado",
      vendedor_nome: "Daniel",
      validade_dias: 15,
      prazo_entrega_texto: "4 dias úteis",
      forma_pagamento: "Pix",
      parcelas_credito: 1,
      condicao_pagamento: "sinal_50_50",
      margem_lucro_pct: 30,
      impostos_pct: 11.8,
      comissao_pct: 1,
      observacoes_gerais: "Obs teste",
      ativo: true,
      created_at: "2026-06-01T10:00:00.000Z",
      updated_at: "2026-06-02T10:00:00.000Z",
      cliente_snapshot_json: base.cliente,
      payload_json: base,
    };

    const mapped = mapOrcamentoRow(dbRow);
    expect(mapped.agenciaNome).toBe("Agência Atlas");
    expect(mapped.orcamentoPara).toBe("A Agência");
    expect(mapped.dataRespostaPrevista).toBe("2026-06-20");
    expect(mapped.tjPct).toBe(2.5);
    expect(mapped.cvPct).toBe(3.1);
    expect(mapped.caPct).toBe(4.2);
    expect(mapped.cePct).toBe(1.8);
    expect(mapped.ciPct).toBe(0.9);
    expect(mapped.ovPct).toBe(1.5);
    expect(mapped.issPct).toBe(5);
    expect(mapped.icmPct).toBe(12);
    expect(mapped.ipiPct).toBe(4);
    expect(mapped.isvPct).toBe(2);
    expect(mapped.freteValor).toBe(85.5);
    expect(mapped.descontoTipo).toBe("percent");
    expect(mapped.descontoValor).toBe(7.5);
    expect(mapped.acrescimoValor).toBe(30);
    expect(mapped.tipoMapaRkw).toBe("ms1");
    expect(mapped.tempoProducaoDias).toBe(6);
    expect(mapped.atrasoMedioDias).toBe(2);
    expect(mapped.arredondarPrecoGe4).toBe(false);
    expect(mapped.exibirValorTotalProposta).toBe(false);

    // Força o caminho de fallback (margem_lucro_pct fora do schema Zod) e garante mesma fidelidade
    const fallbackRow = { ...dbRow, margem_lucro_pct: 999 };
    const mappedFallback = mapOrcamentoRow(fallbackRow);
    expect(mappedFallback.agenciaNome).toBe("Agência Atlas");
    expect(mappedFallback.freteValor).toBe(85.5);
    expect(mappedFallback.descontoTipo).toBe("percent");
    expect(mappedFallback.descontoValor).toBe(7.5);
    expect(mappedFallback.acrescimoValor).toBe(30);
    expect(mappedFallback.tipoMapaRkw).toBe("ms1");
    expect(mappedFallback.exibirValorTotalProposta).toBe(false);
  });
});

describe("Bloco 4 — Bug B2 & B6: Validação unificada e modo Terceirizado", () => {
  it("permite salvar orçamento Terceirizado sem substrato e com dimensões 0x0 no Zod e no frontend", () => {
    const tercDraft = makeValidProductionDraft({
      itens: [
        {
          ...makeValidProductionDraft().itens[0]!,
          tituloServico: "Totem Acrílico Fornecedor Externo",
          quantidade: 2,
          ehTerceirizado: true,
          custoTerceirizado: 450,
          planos: [
            createBlankPlanoOrcamento({
              nome: "Plano #1",
              larguraCm: 0,
              alturaCm: 0,
              substratoCodigo: null,
              substratoPerfilKey: null,
              substratoNome: null,
              cores: "",
            }),
          ],
        },
      ],
    });

    expect(validateDraftBeforePersist(tercDraft, identityT)).toBeNull();
    const zodRes = OrcamentoCreateInputSchema.safeParse(tercDraft);
    expect(zodRes.success).toBe(true);
  });

  it("rejeita item de produção interna com dimensões 0x0 ou sem substrato no Zod e no frontend", () => {
    const invalidProd = makeValidProductionDraft({
      itens: [
        {
          ...makeValidProductionDraft().itens[0]!,
          ehTerceirizado: false,
          planos: [
            createBlankPlanoOrcamento({
              nome: "Plano #1",
              larguraCm: 0,
              alturaCm: 0,
              substratoCodigo: null,
              substratoPerfilKey: null,
              cores: "4x0",
            }),
          ],
        },
      ],
    });

    const frontErr = validateDraftBeforePersist(invalidProd, identityT);
    expect(frontErr).toMatch(/dimensões|substrato/i);
    const zodRes = OrcamentoCreateInputSchema.safeParse(invalidProd);
    expect(zodRes.success).toBe(false);
  });

  it("bloqueia Proposta, WhatsApp e Gerar O.S. quando o rascunho tem quantidade 0 ou título vazio", async () => {
    const invalidDraft = makeValidProductionDraft({
      itens: [
        {
          ...makeValidProductionDraft().itens[0]!,
          tituloServico: "",
          quantidade: 0,
        },
      ],
    });

    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        orcamentos: [invalidDraft],
        tenantEmpresa: DEFAULT_TENANT_EMPRESA,
        configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
        clientes: [],
        tiposOrcamento: [],
        machines: [],
        substrates: [],
        finishes: [],
        podeVerCustos: true,
      },
    });

    render(<OrcamentosWorkspaceView podeVerCustos={true} />);
    await screen.findByText("Gráfica Modelo Ltda");
    fireEvent.click(screen.getByText("001200.01"));
    await screen.findByTestId("gerar-proposta-btn");

    fireEvent.click(screen.getByTestId("gerar-proposta-btn"));
    fireEvent.click(screen.getByRole("button", { name: /WhatsApp/i }));
    fireEvent.click(screen.getByRole("button", { name: /Gerar O\.S\./i }));

    expect(toast.error).toHaveBeenCalledTimes(3);
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(apiClient.patch).not.toHaveBeenCalled();
  });
});

describe("Bloco 4 — Bug B3: Blindagem contra tela branca quando itens estiver vazio/corrompido", () => {
  it("mapOrcamentoRow nunca devolve itens: [] mesmo com payload legado quebrado", () => {
    const brokenRow: Record<string, unknown> = {
      id: "33333333-3333-4333-8333-333333333333",
      numero_sequencial: 1201,
      revisao: 1,
      codigo_exibicao: "001201.01",
      status: "rascunho",
      cliente_nome: "Cliente Legado",
      payload_json: {
        itens: [{ tituloServico: "Adesivo Antigo", quantidade: "quebrado", planos: [] }],
      },
    };
    const mapped = mapOrcamentoRow(brokenRow);
    expect(mapped.itens.length).toBeGreaterThanOrEqual(1);
    expect(mapped.itens[0]!.planos.length).toBeGreaterThanOrEqual(1);
    expect(mapped.itens[0]!.tituloServico).toBe("Adesivo Antigo");
  });

  it("OrcamentoEditorView renderiza tela de recuperação com botão funcional quando itens está vazio", () => {
    const emptyDraft = makeValidProductionDraft({ itens: [] });
    const onChangeDraft = vi.fn();
    const onBackToList = vi.fn();

    render(
      <OrcamentoEditorView
        draft={emptyDraft}
        onChangeDraft={onChangeDraft}
        clientes={[]}
        tiposOrcamento={[]}
        catalog={EMPTY_CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={true}
        saving={false}
        onBackToList={onBackToList}
        onSave={vi.fn()}
        onSaveAsContact={vi.fn()}
        onGenerateProposal={vi.fn()}
        onOpenPdf={vi.fn()}
        onOpenMemoria={vi.fn()}
        onOpenMultiQtd={vi.fn()}
      />,
    );

    expect(screen.getByTestId("orcamento-recovery-empty")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Restaurar item em branco/i }));
    expect(onChangeDraft).toHaveBeenCalledTimes(1);
    const updated = onChangeDraft.mock.calls[0]![0] as OrcamentoRecord;
    expect(updated.itens.length).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: /Voltar para Orçamentos/i }));
    expect(onBackToList).toHaveBeenCalledTimes(1);
  });
});

describe("Bloco 4 — Bug B4: PainelAcabamentosModal (botão +, filtros de categoria e reset)", () => {
  const finishes: FinishRecord[] = [
    makeFinish({
      id: "fin-1",
      nome: "Corte e Vinco Especial",
      categoria: "corte_dobra_vinco",
      parametros_json: { par1_label: "Cortes", sigla: "CV" },
    }),
    makeFinish({
      id: "fin-2",
      nome: "Laminação BOPP Fosco",
      categoria: "bopp",
      parametros_json: { sigla: "BOPP" },
    }),
    makeFinish({
      id: "fin-3",
      nome: "Ilhós Latonado Lona",
      categoria: "acabamento_lona",
      parametros_json: { sigla: "ILHOS" },
    }),
    makeFinish({
      id: "fin-4",
      nome: "Serviço Externo Laser",
      categoria: "terceirizado",
      parametros_json: { sigla: "TERC" },
    }),
  ];

  it("casa aliases de categoria reais do banco nos filtros do painel", () => {
    expect(matchesFinishCategory(finishes[0]!, "corte_guilhotina")).toBe(true);
    expect(matchesFinishCategory(finishes[0]!, "dobra_vinco_encadernacao")).toBe(true);
    expect(matchesFinishCategory(finishes[1]!, "laminacao_bopp")).toBe(true);
    expect(matchesFinishCategory(finishes[2]!, "comunicacao_visual")).toBe(true);
    expect(matchesFinishCategory(finishes[3]!, "instalacao_terceiros")).toBe(true);
  });

  it("botão + da linha 2 usa os padrões do próprio acabamento (nunca herda parâmetros da linha 1) e reabrir reseta estado", () => {
    const onInclude = vi.fn();
    const onClose = vi.fn();
    const planos = [createBlankPlanoOrcamento({ id: "pln-1", nome: "Capa" })];

    const { rerender } = render(
      <PainelAcabamentosModal
        open={true}
        onClose={onClose}
        finishes={finishes}
        machines={[]}
        planos={planos}
        activePlanoId="pln-1"
        onInclude={onInclude}
      />,
    );

    // Seleciona linha 1 e preenche par1 + custo manual
    fireEvent.click(screen.getAllByText("Corte e Vinco Especial")[0]!);
    const par1Input = screen.getByPlaceholderText("0");
    fireEvent.change(par1Input, { target: { value: "99" } });
    const custoInput = screen.getByPlaceholderText(/Automático \(fórmula \/ RKW\)/i);
    fireEvent.change(custoInput, { target: { value: "500" } });

    // Clica no botão + diretamente na linha 2 ("Laminação BOPP Fosco")
    fireEvent.click(screen.getByRole("button", { name: "Incluir Laminação BOPP Fosco" }));

    expect(onInclude).toHaveBeenCalledTimes(1);
    const included = onInclude.mock.calls[0]![0];
    expect(included.nome).toBe("Laminação BOPP Fosco");
    expect(included.custoManualOverride).toBeNull();
    expect(included.par1).toBeNull();

    // Suja busca e filtro de categoria antes de fechar
    const searchBeforeClose = screen.getByPlaceholderText(/Buscar por nome ou código/i) as HTMLInputElement;
    fireEvent.change(searchBeforeClose, { target: { value: "BOPP" } });
    fireEvent.click(screen.getByRole("button", { name: "Laminação / BOPP" }));
    expect(searchBeforeClose.value).toBe("BOPP");

    // Fecha e reabre -> estado volta limpo
    rerender(
      <PainelAcabamentosModal
        open={false}
        onClose={onClose}
        finishes={finishes}
        machines={[]}
        planos={planos}
        activePlanoId="pln-1"
        onInclude={onInclude}
      />,
    );
    rerender(
      <PainelAcabamentosModal
        open={true}
        onClose={onClose}
        finishes={finishes}
        machines={[]}
        planos={planos}
        activePlanoId="pln-1"
        onInclude={onInclude}
      />,
    );

    const searchAfterReopen = screen.getByPlaceholderText(/Buscar por nome ou código/i) as HTMLInputElement;
    expect(searchAfterReopen.value).toBe("");
    expect(screen.getByText("4 de 4 cadastrados")).toBeTruthy();
  });
});

describe("Bloco 4 — Bugs B7, B8 e Vencimento Visual na lista e no editor", () => {
  it("OrcamentosListView exibe filtro Convertido O.S., selo Vencido e modal de confirmação antes de inativar", () => {
    const oldDate = new Date(Date.now() - 35 * 86_400_000).toISOString();
    const expiredQuote = makeValidProductionDraft({
      id: "orc-exp",
      codigoExibicao: "001300.01",
      status: "enviado",
      validadeDias: 15,
      criadoEm: oldDate,
      atualizadoEm: oldDate,
      cliente: {
        ...makeValidProductionDraft().cliente,
        nomeRazao: "Cliente Vencido",
      },
    });
    const convertedQuote = makeValidProductionDraft({
      id: "orc-os",
      codigoExibicao: "001301.01",
      status: "convertido_os",
      validadeDias: 15,
      criadoEm: oldDate,
      atualizadoEm: oldDate,
      cliente: {
        ...makeValidProductionDraft().cliente,
        nomeRazao: "Cliente Convertido OS",
      },
    });

    expect(isOrcamentoVencido(expiredQuote, Date.now())).toBe(true);
    expect(isOrcamentoVencido(convertedQuote, Date.now())).toBe(false);

    const onInactivate = vi.fn();
    render(
      <OrcamentosListView
        orcamentos={[expiredQuote, convertedQuote]}
        loading={false}
        showInactive={false}
        margemMinimaAlertaPct={10}
        podeVerCustos={true}
        onToggleInactive={vi.fn()}
        onRefresh={vi.fn()}
        onNewOrcamento={vi.fn()}
        onOpenEditor={vi.fn()}
        onDuplicate={vi.fn()}
        onPreviewPdf={vi.fn()}
        onChangeStatus={vi.fn()}
        onInactivate={onInactivate}
      />,
    );

    // Selo Vencido apenas no orçamento expirado
    expect(screen.getByTestId("badge-vencido-orc-exp")).toBeTruthy();
    expect(screen.queryByTestId("badge-vencido-orc-os")).toBeNull();

    // Confirmação antes de inativar (Bug B7)
    const trashBtns = screen.getAllByRole("button", { name: "Inativar Orçamento" });
    fireEvent.click(trashBtns[0]!);
    expect(onInactivate).not.toHaveBeenCalled();
    expect(screen.getByText("Inativar orçamento?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar inativação" }));
    expect(onInactivate).toHaveBeenCalledTimes(1);
    expect(onInactivate).toHaveBeenCalledWith(expiredQuote);

    // Filtro Convertido O.S. (Bug B8)
    fireEvent.click(screen.getByRole("tab", { name: "Convertido O.S." }));
    expect(screen.getByText("Cliente Convertido OS")).toBeTruthy();
    expect(screen.queryByText("Cliente Vencido")).toBeNull();
  });

  it("OrcamentosWorkspaceView alerta ao tentar sair com alterações não salvas (badge Não salvo + modal Sair sem salvar)", async () => {
    const sample = makeValidProductionDraft();

    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        orcamentos: [sample],
        tenantEmpresa: DEFAULT_TENANT_EMPRESA,
        configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
        clientes: [],
        tiposOrcamento: [],
        machines: [],
        substrates: [],
        finishes: [],
        podeVerCustos: true,
      },
    });

    render(<OrcamentosWorkspaceView podeVerCustos={true} />);
    await screen.findByText("Gráfica Modelo Ltda");
    fireEvent.click(screen.getByText("001200.01"));
    await screen.findByTestId("gerar-proposta-btn");

    // Sem edição ainda: não mostra badge "Não salvo"
    expect(screen.queryByTestId("unsaved-changes-badge")).toBeNull();

    // Edita nome do cliente -> fica sujo e exibe badge "Não salvo"
    const clienteInput = screen.getByPlaceholderText("Nome, Razão Social ou CNPJ...");
    fireEvent.change(clienteInput, { target: { value: "Gráfica Modelo Editada" } });
    expect(await screen.findByTestId("unsaved-changes-badge")).toBeTruthy();

    // Clica em "Orçamentos" (voltar) -> abre modal de confirmação em vez de descartar silenciosamente
    fireEvent.click(screen.getByRole("button", { name: /Orçamentos/i }));
    expect(await screen.findByText("Sair sem salvar?")).toBeTruthy();

    // Clicar em "Descartar alterações" fecha o editor e volta para a lista
    fireEvent.click(screen.getByRole("button", { name: "Descartar alterações" }));
    await waitFor(() => expect(screen.queryByText("Sair sem salvar?")).toBeNull());
    await screen.findByText("Gráfica Modelo Ltda");
  });
});
