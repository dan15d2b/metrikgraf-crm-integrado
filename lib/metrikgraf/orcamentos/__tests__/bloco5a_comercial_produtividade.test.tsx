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

import { apiClient } from "@/lib/api/client";
import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import { isOrcamentoVencido } from "@/components/metrikgraf/orcamentos/OrcamentosListView";
import { OrcamentosWorkspaceView } from "@/components/metrikgraf/orcamentos/OrcamentosWorkspaceView";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  collectDraftFieldErrors,
  filterOrcamentosDoCliente,
} from "@/lib/metrikgraf/orcamentos/validation";

const EMPTY_CATALOG = { machines: [], substrates: [], finishes: [] };

function makeQuote(overrides?: Partial<OrcamentoRecord>): OrcamentoRecord {
  const blank = createBlankOrcamento({
    nextNumeroSeq: 1500,
    cliente: null,
    produto: null,
    catalog: EMPTY_CATALOG,
  });
  return {
    ...blank,
    id: "55555555-5555-4555-8555-555555555555",
    isNew: false,
    valorTotalCalculado: 480,
    cliente: {
      ...blank.cliente,
      clienteId: "cli-alpha",
      nomeRazao: "Alpha Print Comunicação",
      cpfCnpj: "12.345.678/0001-99",
      solicitanteNome: "Marina",
      telefoneSolicitante: "(11) 98888-1111",
    },
    contactId: "cli-alpha",
    itens: [
      {
        ...blank.itens[0]!,
        id: "itm-a1",
        tituloServico: "Banner Lona 440g",
        quantidade: 2,
        planos: [
          createBlankPlanoOrcamento({
            id: "pln-a1",
            nome: "Plano #1",
            larguraCm: 80,
            alturaCm: 120,
            substratoCodigo: "SUB-LONA-440",
            substratoNome: "Lona Front 440g",
            cores: "4x0",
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

describe("Bloco 5A — Validação visual campo a campo", () => {
  it("collectDraftFieldErrors aponta exatamente cliente, título, quantidade, LxA e substrato faltando", () => {
    const broken = makeQuote({
      cliente: {
        ...makeQuote().cliente,
        nomeRazao: "A",
      },
      itens: [
        {
          ...makeQuote().itens[0]!,
          id: "itm-err",
          tituloServico: "",
          quantidade: 0,
          ehTerceirizado: false,
          planos: [
            createBlankPlanoOrcamento({
              id: "pln-err",
              larguraCm: 0,
              alturaCm: 0,
              substratoCodigo: null,
              substratoPerfilKey: null,
            }),
          ],
        },
      ],
    });

    const errs = collectDraftFieldErrors(broken);
    expect(errs.hasErrors).toBe(true);
    expect(errs.clienteNome).toBeTruthy();
    expect(errs.itens["itm-err"]?.tituloServico).toBeTruthy();
    expect(errs.itens["itm-err"]?.quantidade).toBeTruthy();
    expect(errs.itens["itm-err"]?.planos["pln-err"]?.dimensoes).toBeTruthy();
    expect(errs.itens["itm-err"]?.planos["pln-err"]?.substrato).toBeTruthy();
  });

  it("exibe destaque vermelho ao clicar em Salvar com campos vazios e limpa imediatamente ao preencher", async () => {
    const incomplete = makeQuote({
      itens: [
        {
          ...makeQuote().itens[0]!,
          tituloServico: "",
          quantidade: 0,
        },
      ],
    });

    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        orcamentos: [incomplete],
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
    await screen.findByText("Alpha Print Comunicação");
    fireEvent.click(screen.getByText("001500.01"));
    await screen.findByTestId("gerar-proposta-btn");

    // Sem clicar em Salvar ainda, não exibe erro em vermelho
    expect(screen.queryByTestId("err-item-titulo")).toBeNull();

    fireEvent.click(screen.getAllByRole("button", { name: /^Salvar$/i })[0]!);
    expect(await screen.findByTestId("err-item-titulo")).toBeTruthy();
    expect(screen.getByTestId("err-item-quantidade")).toBeTruthy();

    // Preencher o título limpa o erro daquele campo em tempo real
    const tituloInput = screen.getByPlaceholderText(/Cartão de Visita Couché/i);
    fireEvent.change(tituloInput, { target: { value: "Cartaz A3 Couché" } });
    await waitFor(() => expect(screen.queryByTestId("err-item-titulo")).toBeNull());
  });
});

describe("Bloco 5A — Aba Geral (Visão Geral Multi-Itens)", () => {
  it("exibe tabela comparando todos os itens, permite alternar inclusão na proposta e abrir item para edição", () => {
    const base = makeQuote({
      descontoTipo: "percent",
      descontoValor: 10,
      freteValor: 50,
      itens: [
        makeQuote().itens[0]!,
        {
          ...makeQuote().itens[0]!,
          id: "itm-a2",
          tituloServico: "Cartão de Visita 300g",
          quantidade: 1000,
          valorManualOverride: 220,
        },
      ],
    });

    const onChangeDraft = vi.fn();
    render(
      <OrcamentoEditorView
        draft={base}
        onChangeDraft={onChangeDraft}
        clientes={[]}
        tiposOrcamento={[]}
        catalog={EMPTY_CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={true}
        saving={false}
        onBackToList={vi.fn()}
        onSave={vi.fn()}
        onSaveAsContact={vi.fn()}
        onGenerateProposal={vi.fn()}
        onOpenPdf={vi.fn()}
        onOpenMemoria={vi.fn()}
        onOpenMultiQtd={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId("tab-visao-geral-itens"));
    expect(screen.getByTestId("visao-geral-itens-panel")).toBeTruthy();
    expect(screen.getByText("Visão Geral dos Itens do Orçamento")).toBeTruthy();
    expect(screen.getAllByText("Banner Lona 440g").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Cartão de Visita 300g").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Total Geral da Proposta")).toBeTruthy();

    // Desmarcar item 2 na visão geral
    fireEvent.click(screen.getByLabelText("Incluir item 2 na proposta (visão geral)"));
    expect(onChangeDraft).toHaveBeenCalledTimes(1);
    const updated = onChangeDraft.mock.calls[0]![0] as OrcamentoRecord;
    expect(updated.itens[1]!.incluirNaProposta).toBe(false);

    // Clicar em Editar item 2 fecha a Visão Geral e volta para o editor do item
    fireEvent.click(screen.getByLabelText("Editar item 2"));
    expect(screen.queryByTestId("visao-geral-itens-panel")).toBeNull();
  });
});

describe("Bloco 5A — Histórico Rápido do Cliente dentro do Editor", () => {
  it("filtra apenas orçamentos do mesmo cliente, reaproveita item em 1 clique e carrega O.S. com retry", async () => {
    const current = makeQuote({ id: "orc-current" });
    const pastSameClient = makeQuote({
      id: "orc-past-1",
      codigoExibicao: "001410.01",
      valorTotalCalculado: 890,
      itens: [
        {
          ...makeQuote().itens[0]!,
          id: "itm-old",
          tituloServico: "Adesivo Vitrine Recorte",
          quantidade: 4,
        },
      ],
    });
    const otherClient = makeQuote({
      id: "orc-other",
      codigoExibicao: "001420.01",
      contactId: "cli-other",
      cliente: {
        ...makeQuote().cliente,
        clienteId: "cli-other",
        nomeRazao: "Padaria Outro Cliente",
        cpfCnpj: "99.999.999/0001-00",
      },
    });

    const filtered = filterOrcamentosDoCliente(
      [current, pastSameClient, otherClient],
      current.cliente,
      current.contactId,
      current.id,
    );
    expect(filtered.map((x) => x.id)).toEqual(["orc-past-1"]);

    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        ordens: [
          {
            id: "os-1",
            codigoExibicao: "OS-0455",
            etapaKanban: "em_producao",
            tituloServico: "Faixa Promocional 3x1m",
            valorTotal: 320,
            contactId: "cli-alpha",
            cliente: { nomeRazao: "Alpha Print Comunicação", clienteId: "cli-alpha" },
          },
        ],
      },
    });

    const onChangeDraft = vi.fn();
    render(
      <OrcamentoEditorView
        draft={current}
        onChangeDraft={onChangeDraft}
        clientes={[]}
        tiposOrcamento={[]}
        catalog={EMPTY_CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={true}
        saving={false}
        orcamentosHistorico={[current, pastSameClient, otherClient]}
        onBackToList={vi.fn()}
        onSave={vi.fn()}
        onSaveAsContact={vi.fn()}
        onGenerateProposal={vi.fn()}
        onOpenPdf={vi.fn()}
        onOpenMemoria={vi.fn()}
        onOpenMultiQtd={vi.fn()}
      />,
    );

    const histBtn = screen.getByTestId("btn-historico-cliente");
    expect(histBtn.textContent).toContain("1");
    fireEvent.click(histBtn);

    expect(await screen.findByTestId("cliente-historico-modal")).toBeTruthy();
    expect(screen.getByText("#001410.01")).toBeTruthy();
    expect(screen.getByText("Adesivo Vitrine Recorte")).toBeTruthy();
    expect(screen.queryByText("#001420.01")).toBeNull();

    // Testa aba de Ordens de Serviço (carregamento sob demanda)
    fireEvent.click(screen.getByRole("button", { name: /Ordens de Serviço/i }));
    expect(await screen.findByText("OS-0455")).toBeTruthy();
    expect(screen.getByText("Faixa Promocional 3x1m")).toBeTruthy();

    // Volta para aba Orçamentos e clica em Reaproveitar item
    fireEvent.click(screen.getByRole("button", { name: /Orçamentos \(1\)/i }));
    fireEvent.click(screen.getByRole("button", { name: /Reaproveitar item/i }));

    expect(onChangeDraft).toHaveBeenCalledTimes(1);
    const updated = onChangeDraft.mock.calls[0]![0] as OrcamentoRecord;
    expect(updated.itens.length).toBe(2);
    expect(updated.itens[1]!.tituloServico).toBe("Adesivo Vitrine Recorte");
    expect(updated.itens[1]!.id).not.toBe("itm-old");
  });
});

describe("Bloco 5A — Botão Revalidar em Orçamentos Vencidos", () => {
  it("revalida orçamento vencido via PATCH { revalidar: true } e remove o selo Vencido na hora", async () => {
    const oldDate = new Date(Date.now() - 40 * 86_400_000).toISOString();
    const expired = makeQuote({
      id: "orc-exp-5a",
      codigoExibicao: "001510.01",
      status: "enviado",
      validadeDias: 15,
      criadoEm: oldDate,
      atualizadoEm: oldDate,
      revalidadoEm: null,
    });
    const revalidated: OrcamentoRecord = {
      ...expired,
      revalidadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    };

    expect(isOrcamentoVencido(expired, Date.now())).toBe(true);
    expect(isOrcamentoVencido(revalidated, Date.now())).toBe(false);

    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        orcamentos: [expired],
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
    vi.mocked(apiClient.patch).mockResolvedValue({
      data: { record: revalidated },
    });

    render(<OrcamentosWorkspaceView podeVerCustos={true} />);
    await screen.findByTestId("badge-vencido-orc-exp-5a");

    fireEvent.click(screen.getByTestId("btn-revalidar-orc-exp-5a"));
    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(
        "/api/v1/mg/orcamentos/orc-exp-5a",
        { revalidar: true },
      ),
    );
    await waitFor(() => expect(screen.queryByTestId("badge-vencido-orc-exp-5a")).toBeNull());
  });
});
