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
import { isPublicPath } from "@/lib/auth/public-paths";
import { OrcamentoPublicoClient } from "@/components/metrikgraf/orcamentos/OrcamentoPublicoClient";
import { OrcamentosWorkspaceView } from "@/components/metrikgraf/orcamentos/OrcamentosWorkspaceView";
import { buildCustomerSafeWhatsAppMessage } from "@/lib/metrikgraf/integracao/whatsappOrcamento";
import {
  createBlankOrcamento,
  createBlankPlanoOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  buildOrcamentoPublicoProjection,
  type OrcamentoPublicoView,
} from "@/lib/metrikgraf/orcamentos/publicApproval";
import {
  gerarTokenPublicoOrcamento,
  montarUrlPublicaOrcamento,
  validarTokenPublicoOrcamento,
} from "@/lib/metrikgraf/orcamentos/publicToken";

const SAMPLE_UUID = "66666666-6666-4666-8666-666666666666";

function makePublicView(overrides?: Partial<OrcamentoPublicoView["orcamento"]>): OrcamentoPublicoView {
  return {
    empresa: {
      nomeFantasia: "Gráfica Modelo",
      logoUrl: null,
      accentHex: "#0f52ba",
      endereco: "Av. Central, 100 — Centro",
      horario: "Seg a Sex 08h às 18h",
      mapaUrl: "",
      whatsappHref: "https://wa.me/5511999990000",
    },
    orcamento: {
      id: SAMPLE_UUID,
      codigoExibicao: "001600.01",
      status: "enviado",
      dataEmissao: "28/12/2026",
      validadeDias: 15,
      vencido: false,
      clienteNome: "Restaurante Sabor",
      solicitanteNome: "Ana Paula",
      condicaoPagamentoTexto: "PIX — 50% entrada + 50% na entrega",
      prazoEntregaTexto: "3 dias úteis após aprovação",
      observacoesComerciais: "Arte final conferida em PDF.",
      exibirValorTotal: true,
      subtotalItens: 500,
      descontoTipo: "percent",
      descontoValorInput: 10,
      descontoValorAplicado: 50,
      acrescimoValorAplicado: 0,
      freteAplicado: 30,
      valorTotal: 480,
      itens: [
        {
          numero: "01",
          titulo: "Cardápio Plastificado A4",
          quantidade: 50,
          unidade: "Un",
          medidasLabel: "21 × 29,7 cm",
          coresLabel: "4×4",
          prazoDiasUteis: 3,
          condicaoItem: null,
          valorUnitario: 10,
          valorTotal: 500,
          observacoes: "Couché 300g com laminação fosca",
        },
      ],
      decisaoCliente: null,
      ...overrides,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Bloco 5B — Token HMAC público e rotas de borda (public-paths)", () => {
  it("gera, valida e rejeita token adulterado + ancora rotas públicas exatamente", () => {
    const token = gerarTokenPublicoOrcamento(SAMPLE_UUID);
    expect(validarTokenPublicoOrcamento(token)).toBe(SAMPLE_UUID);

    // Adultera 1 caractere da assinatura
    const lastChar = token.slice(-1);
    const tampered = token.slice(0, -1) + (lastChar === "a" ? "b" : "a");
    expect(validarTokenPublicoOrcamento(tampered)).toBeNull();

    const url = montarUrlPublicaOrcamento(SAMPLE_UUID, "https://crm.grafica.com.br");
    expect(url).toBe(`https://crm.grafica.com.br/orcamento/${token}`);

    expect(isPublicPath(`/orcamento/${token}`)).toBe(true);
    expect(isPublicPath(`/api/v1/orcamento-publico/${token}`)).toBe(true);
    expect(isPublicPath(`/api/v1/orcamento-publico/${token}/decidir`)).toBe(true);
    expect(isPublicPath(`/api/v1/orcamento-publico/${token}/admin`)).toBe(false);
  });
});

describe("Bloco 5B — Projeção segura ao cliente e link na mensagem do WhatsApp", () => {
  it("remove terceirização, oculta itens desmarcados e não expõe custos internos", () => {
    const view = buildOrcamentoPublicoProjection({
      orcRow: {
        id: SAMPLE_UUID,
        codigo_exibicao: "001601.01",
        status: "enviado",
        validade_dias: 15,
        valor_total: 420,
        custo_total: 180,
        margem_lucro_pct: 42,
        cliente_nome: "Loja Exemplo",
        condicao_pagamento_texto: "PIX — À vista",
        payload_json: {
          descontoTipo: "valor",
          descontoValor: 30,
          freteValor: 50,
          exibirValorTotalProposta: true,
        },
        created_at: new Date().toISOString(),
      },
      itensRows: [
        {
          titulo_servico: "Terceirização Totem ACM",
          quantidade: 1,
          unidade_comercial: "Un",
          prazo_dias_uteis: 5,
          valor_total: 400,
          dados_json: { incluirNaProposta: true, custoTerceirizado: 180, ehTerceirizado: true },
        },
        {
          titulo_servico: "Item Oculto Comparativo",
          quantidade: 100,
          unidade_comercial: "Un",
          prazo_dias_uteis: 2,
          valor_total: 200,
          dados_json: { incluirNaProposta: false },
        },
      ],
      empresa: makePublicView().empresa,
    });

    expect(view.orcamento.itens.length).toBe(1);
    const serialized = JSON.stringify(view).toLowerCase();
    expect(serialized).not.toContain("terceiriza");
    expect(serialized).not.toContain("custo_total");
    expect(serialized).not.toContain("margem_lucro");
    expect(view.orcamento.descontoValorAplicado).toBe(30);
    expect(view.orcamento.freteAplicado).toBe(50);
  });

  it("inclui link público na mensagem de resumo do WhatsApp", () => {
    const link = "https://crm.grafica.com.br/orcamento/abc_123";
    const msg = buildCustomerSafeWhatsAppMessage(
      {
        id: SAMPLE_UUID,
        codigo_exibicao: "001602.01",
        cliente_nome: "Padaria Sol",
        valor_total: 250,
        validade_dias: 15,
        condicao_pagamento_texto: "PIX",
        payload_json: {},
      },
      [
        {
          titulo_servico: "Panfleto A5",
          quantidade: 1000,
          unidade_comercial: "Un",
          prazo_dias_uteis: 3,
          valor_total: 250,
          dados_json: {},
        },
      ],
      link,
    );

    expect(msg).toContain("Para conferir os detalhes e aprovar online, acesse:");
    expect(msg).toContain(link);
  });
});

describe("Bloco 5B — Página Pública estilo App (Direção B): Pedir Ajuste e Aprovar", () => {
  it("valida comentário ao pedir ajuste, registra ajuste e depois permite aprovar online", async () => {
    const token = gerarTokenPublicoOrcamento(SAMPLE_UUID);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<OrcamentoPublicoClient token={token} initialData={makePublicView()} />);

    expect(screen.getAllByText("Gráfica Modelo").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Cardápio Plastificado A4")).toBeTruthy();
    expect(screen.getByTestId("public-status-badge").textContent).toBe("Aguardando aprovação");

    // 1. Pedir ajuste sem comentário -> bloqueia no cliente com erro amigável
    fireEvent.click(screen.getByTestId("public-btn-pedir-ajuste"));
    fireEvent.click(screen.getByTestId("public-btn-confirm-decision"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    // 2. Preenche comentário e envia solicitação de ajuste
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          status: "enviado",
          decisaoCliente: {
            acao: "pedir_ajuste",
            decididoEm: new Date().toISOString(),
            nomeQuemDecidiu: "Ana Paula",
            comentario: "Alterar para 100 unidades",
          },
        },
      }),
    });

    const textarea = screen.getByPlaceholderText(/Gostaria de alterar para 500/i);
    fireEvent.change(textarea, { target: { value: "Alterar para 100 unidades" } });
    fireEvent.click(screen.getByTestId("public-btn-confirm-decision"));

    expect(await screen.findByTestId("public-adjustment-banner")).toBeTruthy();
    expect(screen.getByTestId("public-status-badge").textContent).toBe("Ajuste solicitado");
    expect(screen.getByText(/Alterar para 100 unidades/)).toBeTruthy();

    // 3. Depois o cliente decide Aprovar
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          status: "aprovado",
          decisaoCliente: {
            acao: "aprovado",
            decididoEm: new Date().toISOString(),
            nomeQuemDecidiu: "Ana Paula",
            comentario: null,
          },
        },
      }),
    });

    fireEvent.click(screen.getByTestId("public-btn-aprovar"));
    fireEvent.click(screen.getByTestId("public-btn-confirm-decision"));

    expect(await screen.findByTestId("public-approved-banner")).toBeTruthy();
    expect(screen.getByTestId("public-status-badge").textContent).toBe("Aprovado");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Bloco 5B — Botão Copiar Link e Banner de Decisão no Editor", () => {
  it("exibe banner de ajuste solicitado e copia link público via API no editor", async () => {
    const blank = createBlankOrcamento({
      nextNumeroSeq: 1610,
      cliente: null,
      produto: null,
      catalog: { machines: [], substrates: [], finishes: [] },
    });
    const sample: OrcamentoRecord = {
      ...blank,
      id: SAMPLE_UUID,
      isNew: false,
      cliente: {
        ...blank.cliente,
        nomeRazao: "Clínica Vida",
      },
      decisaoCliente: {
        acao: "pedir_ajuste",
        decididoEm: new Date().toISOString(),
        nomeQuemDecidiu: "Dra. Carla",
        comentario: "Incluir mais 200 pastas",
      },
      itens: [
        {
          ...blank.itens[0]!,
          tituloServico: "Receituário A5",
          quantidade: 500,
          planos: [
            createBlankPlanoOrcamento({
              larguraCm: 15,
              alturaCm: 21,
              substratoCodigo: "SUB-OFF-90",
              substratoNome: "Offset 90g",
              cores: "4x0",
            }),
          ],
        },
      ],
    };

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
      if (url.endsWith("/link-publico")) {
        return {
          data: {
            orcamento_id: SAMPLE_UUID,
            codigo_exibicao: "001610.01",
            token: "tok_123",
            url: "https://crm.grafica.com.br/orcamento/tok_123",
          },
        };
      }
      return {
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
      };
    });

    render(<OrcamentosWorkspaceView podeVerCustos={true} />);
    await screen.findByText("Clínica Vida");
    // Badge de ajuste aparece na lista
    expect(screen.getByText("Ajuste solicitado")).toBeTruthy();

    fireEvent.click(screen.getByText("001610.01"));
    // Banner de ajuste aparece no editor
    const banner = await screen.findByTestId("banner-decisao-cliente-editor");
    expect(banner.textContent).toContain("Incluir mais 200 pastas");

    // Clica em Copiar Link
    fireEvent.click(screen.getByTestId("btn-copiar-link-publico"));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith(
        `/api/v1/mg/orcamentos/${SAMPLE_UUID}/link-publico`,
      ),
    );
    await waitFor(() =>
      expect(writeTextMock).toHaveBeenCalledWith(
        "https://crm.grafica.com.br/orcamento/tok_123",
      ),
    );
  });
});
