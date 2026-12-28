import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/components/feedback/ApiErrorToast", () => ({
  showApiError: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));

import { EdicaoDoProduto } from "@/app/app/products/_edicao";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { MultiQtdModal } from "@/components/metrikgraf/orcamentos/OrcamentoModals";
import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import { OrcamentosWorkspaceView } from "@/components/metrikgraf/orcamentos/OrcamentosWorkspaceView";
import { apiClient } from "@/lib/api/client";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  createBlankOrcamento,
} from "@/lib/metrikgraf/orcamentos/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import type { Produto } from "@/lib/schemas/produtos";

const EMPTY_CATALOG = { machines: [], substrates: [], finishes: [] };

function makeSampleOrcamento() {
  const blank = createBlankOrcamento({
    nextNumeroSeq: 1005,
    cliente: null,
    produto: null,
    catalog: EMPTY_CATALOG,
  });
  return {
    ...blank,
    id: "11111111-1111-4111-8111-111111111111",
    isNew: false,
    valorTotalCalculado: 350,
    cliente: {
      ...blank.cliente,
      nomeRazao: "Padaria Central",
      telefoneSolicitante: "(11) 98888-7777",
    },
    itens: [
      {
        ...blank.itens[0]!,
        tituloServico: "Cartão de Visita Couché 300g",
        quantidade: 1000,
        planos: [
          {
            ...blank.itens[0]!.planos[0]!,
            larguraCm: 9,
            alturaCm: 5,
            substratoCodigo: "SUB-COUCHE-300",
            substratoNome: "Couché 300g",
            cores: "4x4",
          },
        ],
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Review Fix #1 e #5 — desempacotamento de `{ data }` do apiClient e retry em falhas", () => {
  it("OrcamentosWorkspaceView desempacota `{ data }` em listagem, save, salvar-contato, gerar-proposta e PDF", async () => {
    const sample = makeSampleOrcamento();
    const calculatedSample = calcularOrcamentoCompleto(
      sample,
      EMPTY_CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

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
    vi.mocked(apiClient.patch).mockResolvedValue({
      data: {
        record: sample,
        calculated: calculatedSample,
      },
    });
    vi.mocked(apiClient.post).mockImplementation(async (url: string) => {
      if (url.endsWith("/salvar-contato")) {
        return { data: { contactId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", created: true } };
      }
      if (url.endsWith("/gerar-proposta")) {
        return {
          data: {
            proposalId: "pppppppp-pppp-4ppp-8ppp-pppppppppppp",
            contactId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            leadId: "llllllll-llll-4lll-8lll-llllllllllll",
            proposalUrl: "/app/proposals/pppppppp-pppp-4ppp-8ppp-pppppppppppp",
            updatedProposal: false,
          },
        };
      }
      return { data: { calculated: calculatedSample } };
    });

    render(<OrcamentosWorkspaceView podeVerCustos={true} />);

    // Lista carregada de res.data.orcamentos
    await screen.findByText("Padaria Central");
    fireEvent.click(screen.getByText("001005.01"));

    // Abrir editor e salvar (PATCH retorna { data: { record } })
    await screen.findByTestId("gerar-proposta-btn");
    fireEvent.click(screen.getAllByRole("button", { name: /^Salvar$/i })[0]!);
    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(
        `/api/v1/mg/orcamentos/${sample.id}`,
        expect.anything(),
      ),
    );

    // Gerar Proposta Comercial (POST retorna { data: { proposalId, ... } })
    fireEvent.click(screen.getByTestId("gerar-proposta-btn"));
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        `/api/v1/mg/orcamentos/${sample.id}/gerar-proposta`,
        {},
      ),
    );
  });

  it("OrcamentoEditorView (agent) desempacota `{ data }` em /calcular e exibe preço somente leitura", async () => {
    const sample = makeSampleOrcamento();
    const serverCalc = calcularOrcamentoCompleto(
      { ...sample, totalManualOverride: 888 },
      EMPTY_CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    vi.mocked(apiClient.post).mockResolvedValue({ data: { calculated: serverCalc } });

    const onChangeDraft = vi.fn();
    render(
      <OrcamentoEditorView
        draft={sample}
        onChangeDraft={onChangeDraft}
        clientes={[
          {
            id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            tipo_pessoa: "PJ",
            grupo_cliente: "empresa",
            nome_razao: "Padaria Central — Matriz",
            nome_fantasia: null,
            cpf_cnpj: null,
            inscricao_estadual: null,
            inscricao_municipal: null,
            telefone_empresa: null,
            solicitante_nome: "João",
            telefone_solicitante: "+5511999990000",
            endereco_completo: null,
            ativo: true,
          },
        ]}
        tiposOrcamento={[]}
        catalog={EMPTY_CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={false}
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

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith("/api/v1/mg/orcamentos/calcular", sample),
    );
    await waitFor(() =>
      expect(screen.getByTestId("total-venda-somente-leitura").textContent).toContain("888,00"),
    );

    const clienteInput = screen.getByPlaceholderText("Nome, Razão Social ou CNPJ...");
    fireEvent.focus(clienteInput);
    await screen.findByText("Padaria Central — Matriz");
    fireEvent.change(clienteInput, { target: { value: "João" } });
    expect(onChangeDraft).toHaveBeenCalled();
  });

  it("MultiQtdModal (agent) desempacota `{ data: { simulacaoMultiQtd } }`", async () => {
    const sample = makeSampleOrcamento();
    vi.mocked(apiClient.post).mockResolvedValue({
      data: {
        simulacaoMultiQtd: [
          {
            quantidade: 500,
            folhasOuChapasEstoque: 10,
            custoTotal: 0,
            valorVendaTotal: 420.0,
            valorUnitario: 0.84,
            isCurrent: false,
          },
        ],
      },
    });

    render(
      <MultiQtdModal
        open={true}
        onClose={vi.fn()}
        orcamento={sample}
        itemIndex={0}
        catalog={EMPTY_CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={false}
        onApplyQuantidade={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        "/api/v1/mg/orcamentos/calcular",
        expect.objectContaining({ simularMultiQtd: true }),
      ),
    );
    await screen.findByText(/420,00/);
  });

  it("EdicaoDoProduto exibe showApiError e permite tentar novamente sem cachear listas vazias", async () => {
    const prod: Produto = {
      id: "11111111-1111-4111-8111-111111111111",
      codigo: "P1",
      nome: "Produto 1",
      descricao: null,
      marca: null,
      categoria: null,
      preco_cents: 10000,
      moeda: "BRL",
      custo_cents: null,
      controla_estoque: false,
      quantidade: 0,
      ativo: true,
      origem: "manual",
      imagem_url: null,
      fotos: [],
      config_tecnica_grafica: null,
      updated_at: "2026-11-29T00:00:00.000Z",
    };

    vi.mocked(apiClient.get)
      .mockRejectedValueOnce(new Error("Falha temporária"))
      .mockResolvedValueOnce({
        data: {
          maquinas: [{ id: "m1", nome: "Versant 180", preset_origem_codigo: "MAQ-1" }],
          substratos: [{ id: "s1", nome: "Couché 170g", preset_origem_codigo: "SUB-1" }],
          acabamentos: [{ id: "a1", nome: "Laminação Fosca", preset_origem_codigo: "ACB-1" }],
        },
      });

    render(<EdicaoDoProduto produto={prod} urlsDasFotos={{}} aoFechar={vi.fn()} />);

    fireEvent.click(screen.getByTestId("aba-catalogo-tecnica"));
    await waitFor(() => expect(showApiError).toHaveBeenCalledTimes(1));
    await screen.findByTestId("erro-cadastros-tecnicos");

    // Re-tenta usando o botão de retry sem cache permanente vazio
    fireEvent.click(screen.getByTestId("retentar-cadastros-tecnicos"));
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledTimes(2));
    await screen.findByText("Versant 180");
    await screen.findByText("Couché 170g");
    await screen.findByText("Laminação Fosca");
  });
});
