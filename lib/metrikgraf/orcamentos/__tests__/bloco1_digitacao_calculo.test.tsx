import React, { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import {
  flushActiveSafeInputs,
  SafeLiveInput,
} from "@/components/metrikgraf/orcamentos/SafeNumericInput";
import { apiClient } from "@/lib/api/client";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  createBlankOrcamento,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  formatUnidadeComercialLabel,
  getFatorUnidadeComercial,
  isIncompleteNumericInput,
  parseLocaleNumber,
  resolveQuantidadeProducao,
} from "@/lib/metrikgraf/orcamentos/numberFormat";

const SUB_COUCHE: SubstrateRecord = {
  id: "sub-couche-300",
  preset_origem_codigo: "SUB-CB300",
  nome: "Papel Couché Brilho 300g",
  categoria: "papeis",
  origem: "Nacional",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 300,
  espessura_mm: 0.255,
  peso_kg: 0,
  sentido_fibra: "longa",
  unidade_compra: "folha",
  unidade_consumo: "folha",
  fator_conversao: 1,
  custo_unitario: 1.45,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: true,
  retalho_min_w_mm: 150,
  retalho_min_h_mm: 210,
  regras_calculo_json: {},
  ativo: true,
};

const MAQ_DIGITAL: MachineRecord = {
  id: "maq-dig-1",
  preset_origem_codigo: "IMP-DIG-001",
  rkw_centro_custo_id: null,
  nome: "Impressora Digital Color",
  fabricante: "Xerox",
  modelo: "Versant 180",
  categoria: "digital_folha",
  grupo_maquina: "impressao",
  tipo_alimentacao: "folha_plana",
  tipos_midia_json: ["folha"],
  perfis_velocidade_json: [],
  operador_tempo_integral: true,
  formato_max_w_mm: 330,
  formato_max_h_mm: 488,
  formato_min_w_mm: 100,
  formato_min_h_mm: 140,
  pinca_mm: 5,
  contrapinca_mm: 0,
  margem_lateral_mm: 2.5,
  kerf_mm: 0,
  cores_suportadas_json: ["4x4", "4x0", "4x1", "1x1", "1x0"],
  modos_impressao_json: [
    { id: "media", label: "Médio", custo_unitario: 0.45, unidade: "clq", velocidade_nominal: 1800 },
  ],
  velocidade_nominal: 1800,
  unidade_velocidade: "folhas_h",
  fator_eficiencia: 1,
  consumo_kwh: 3,
  valor_equipamento: 150000,
  valor_residual: 20000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 0,
  tempo_acerto_min: 5,
  perda_acerto_fixa: 5,
  perda_variavel_pct: 2,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 45,
  custo_insumo_json: { tipo: "clique_digital", pb: 0.25, cor_traco: 0.35, cor_media: 0.45, cor_pesada: 0.65 },
  parametros_especificos_json: {},
  ativo: true,
};

const CATALOG = {
  substrates: [SUB_COUCHE],
  machines: [MAQ_DIGITAL],
  finishes: [],
};

function makePricedDraft(): OrcamentoRecord {
  const base = createBlankOrcamento({
    nextNumeroSeq: 1200,
    cliente: null,
    produto: null,
    catalog: CATALOG,
  });
  const firstItem = base.itens[0]!;
  const firstPlano = firstItem.planos[0]!;
  return {
    ...base,
    id: "22222222-2222-4222-8222-222222222222",
    isNew: false,
    comissaoOverridePct: 1,
    cvPct: 3, // comissão detalhada nos Avançados (testa bug A8)
    itens: [
      {
        ...firstItem,
        tituloServico: "Cartão de Visita 9x5",
        quantidade: 1000,
        unidadeComercial: "Un",
        valorManualOverride: 999.99, // trava manual pré-existente (testa bug A3)
        planos: [
          {
            ...firstPlano,
            larguraCm: 9,
            alturaCm: 5,
            cores: "4x4",
            substratoCodigo: SUB_COUCHE.id,
            substratoNome: SUB_COUCHE.nome,
            substratoFormatoModo: "especifico",
            maquinaCodigo: MAQ_DIGITAL.preset_origem_codigo ?? null,
            maquinaNome: MAQ_DIGITAL.nome,
          },
        ],
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Bloco 1 — Parser PT-BR de milhar e decimal (Bug A2)", () => {
  it("interpreta corretamente milhar brasileiro sem vírgula (1.500 -> 1500, nunca 1.5)", () => {
    expect(parseLocaleNumber("1.500", { integerOnly: true })).toBe(1500);
    expect(parseLocaleNumber("2.500", { integerOnly: true })).toBe(2500);
    expect(parseLocaleNumber("10.000", { integerOnly: true })).toBe(10000);
    // Ao apagar um zero de "1.000" -> "1.00" em campo inteiro, vira 100 (e não 1)
    expect(parseLocaleNumber("1.00", { integerOnly: true })).toBe(100);
    // Em campo monetário sem vírgula: "1.500" -> 1500; "1.500,50" -> 1500.5
    expect(parseLocaleNumber("1.500")).toBe(1500);
    expect(parseLocaleNumber("1.500,50")).toBe(1500.5);
    expect(parseLocaleNumber("R$ 1.250,00")).toBe(1250);
    expect(parseLocaleNumber("1.000.000")).toBe(1000000);
  });

  it("continua aceitando decimais com vírgula ou ponto do teclado numérico", () => {
    expect(parseLocaleNumber("29,7")).toBe(29.7);
    expect(parseLocaleNumber("29.7")).toBe(29.7);
    expect(parseLocaleNumber("12.50")).toBe(12.5);
    expect(parseLocaleNumber("0.125")).toBe(0.125);
    expect(parseLocaleNumber("0,125")).toBe(0.125);
    // Preço unitário (3 casas decimais): allowThousandDot=false preserva 1.250 como 1.25
    expect(parseLocaleNumber("1.250", { allowThousandDot: false })).toBe(1.25);
    expect(parseLocaleNumber("1.250,00", { allowThousandDot: false })).toBe(1250);
    expect(parseLocaleNumber("11,8 %")).toBe(11.8);
    expect(parseLocaleNumber("")).toBeNull();
    expect(parseLocaleNumber("abc")).toBeNull();
  });

  it("identifica entradas incompletas durante digitação ao vivo", () => {
    expect(isIncompleteNumericInput("12,")).toBe(true);
    expect(isIncompleteNumericInput("1.")).toBe(true);
    expect(isIncompleteNumericInput("10x")).toBe(true);
    expect(isIncompleteNumericInput("4x")).toBe(true);
    expect(isIncompleteNumericInput("-")).toBe(true);
    expect(isIncompleteNumericInput("10x15")).toBe(false);
    expect(isIncompleteNumericInput("1.500")).toBe(false);
    expect(isIncompleteNumericInput("12,50")).toBe(false);
  });
});

describe("Bloco 1 — Multiplicador de Unidade Comercial Ct e Ml (Bug A7)", () => {
  it("calcula 5 Ml com o mesmo custo/preço total de 5.000 Un e preço unitário por milheiro", () => {
    const draftUn = makePricedDraft();
    draftUn.itens[0]!.valorManualOverride = null;
    draftUn.itens[0]!.quantidade = 5000;
    draftUn.itens[0]!.unidadeComercial = "Un";

    const draftMl = makePricedDraft();
    draftMl.itens[0]!.valorManualOverride = null;
    draftMl.itens[0]!.quantidade = 5;
    draftMl.itens[0]!.unidadeComercial = "Ml";

    const resUn = calcularOrcamentoCompleto(draftUn, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const resMl = calcularOrcamentoCompleto(draftMl, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    expect(getFatorUnidadeComercial("Ml")).toBe(1000);
    expect(getFatorUnidadeComercial("Ct")).toBe(100);
    expect(resolveQuantidadeProducao(5, "Ml")).toBe(5000);
    expect(resolveQuantidadeProducao(2, "Ct")).toBe(200);
    expect(formatUnidadeComercialLabel("Ml")).toBe("Preço / Ml");
    expect(formatUnidadeComercialLabel("Ct")).toBe("Preço / Ct");

    expect(resMl.custoTotal).toBeCloseTo(resUn.custoTotal, 2);
    expect(resMl.valorFinalComTaxas).toBeCloseTo(resUn.valorFinalComTaxas, 2);
    expect(resMl.itens[0]!.valorUnitarioFinal).toBeCloseTo(resMl.valorFinalComTaxas / 5, 2);
  });

  it("calcula 2 Ct com o mesmo custo/preço total de 200 Un", () => {
    const draftUn = makePricedDraft();
    draftUn.itens[0]!.valorManualOverride = null;
    draftUn.itens[0]!.quantidade = 200;
    draftUn.itens[0]!.unidadeComercial = "Un";

    const draftCt = makePricedDraft();
    draftCt.itens[0]!.valorManualOverride = null;
    draftCt.itens[0]!.quantidade = 2;
    draftCt.itens[0]!.unidadeComercial = "Ct";

    const resUn = calcularOrcamentoCompleto(draftUn, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const resCt = calcularOrcamentoCompleto(draftCt, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    expect(resCt.custoTotal).toBeCloseTo(resUn.custoTotal, 2);
    expect(resCt.valorFinalComTaxas).toBeCloseTo(resUn.valorFinalComTaxas, 2);
  });
});

describe("Bloco 1 — SafeLiveInput: recálculo ao digitar e flush antes de atalhos (Bug A1)", () => {
  it("dispara onCommit automaticamente ao digitar sem sair do campo e faz flush imediato", () => {
    vi.useFakeTimers();
    const onCommit = vi.fn();

    render(<SafeLiveInput value="1.000" onCommit={onCommit} debounceMs={180} />);
    const input = screen.getByRole("textbox");

    // Focar e sair sem editar NÃO dispara onCommit
    fireEvent.focus(input);
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();

    // Digitar "1.500" dispara automaticamente após debounce sem blur
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "1.500" } });
    expect(onCommit).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith("1.500");

    // Digitar "2.000" e acionar flushActiveSafeInputs() (ex.: F2) dispara imediatamente sem esperar debounce
    fireEvent.change(input, { target: { value: "2.000" } });
    expect(onCommit).toHaveBeenCalledTimes(1);
    act(() => {
      flushActiveSafeInputs();
    });
    expect(onCommit).toHaveBeenCalledTimes(2);
    expect(onCommit).toHaveBeenLastCalledWith("2.000");

    vi.useRealTimers();
  });
});

describe("Bloco 1 — Destravamento de preço manual, Comissão e Atendente (Bugs A3, A4, A8)", () => {
  function EditorHarness({
    initialDraft,
    podeVerCustos = true,
  }: {
    initialDraft: OrcamentoRecord;
    podeVerCustos?: boolean;
  }) {
    const [draft, setDraft] = useState(initialDraft);
    return (
      <OrcamentoEditorView
        draft={draft}
        onChangeDraft={setDraft}
        clientes={[]}
        tiposOrcamento={[]}
        catalog={CATALOG}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
        podeVerCustos={podeVerCustos}
        saving={false}
        onBackToList={vi.fn()}
        onSave={vi.fn()}
        onSaveAsContact={vi.fn()}
        onGenerateProposal={vi.fn()}
        onOpenPdf={vi.fn()}
        onOpenMemoria={vi.fn()}
        onOpenMultiQtd={vi.fn()}
      />
    );
  }

  it("destrava valorManualOverride ao alterar Quantidade e ao editar Comissão (limpando cvPct)", async () => {
    const initial = makePricedDraft();
    render(<EditorHarness initialDraft={initial} podeVerCustos={true} />);

    // Começa com preço manual 999,99 e selo de preço manual visível
    const precoInput = screen.getByTitle("Preço de venda do item (editável — recalculado ao digitar)") as HTMLInputElement;
    expect(precoInput.value).toBe("999,99");
    expect(screen.getByText(/Preço manual/i)).toBeTruthy();

    // Alterar Quantidade de 1.000 para 2.000 deve destravar o preço manual e recalcular na hora
    const qtdInput = screen.getByDisplayValue("1.000") as HTMLInputElement;
    fireEvent.focus(qtdInput);
    fireEvent.change(qtdInput, { target: { value: "2.000" } });
    fireEvent.blur(qtdInput);

    await waitFor(() => {
      expect(precoInput.value).not.toBe("999,99");
      expect(screen.queryByText(/Preço manual/i)).toBeNull();
    });
    const precoComCv3 = precoInput.value;

    // Agora editar Comissão principal de 3,0 % (cvPct=3) para 10,0 % deve limpar cvPct e atualizar o preço
    const comissaoLabel = screen.getByText("Comissão").closest("label")!;
    const comissaoInput = comissaoLabel.querySelector("input") as HTMLInputElement;
    expect(comissaoInput.value).toBe("3,0 %");

    fireEvent.focus(comissaoInput);
    fireEvent.change(comissaoInput, { target: { value: "10" } });
    fireEvent.blur(comissaoInput);

    await waitFor(() => {
      expect(comissaoInput.value).toBe("10,0 %");
      expect(precoInput.value).not.toBe(precoComCv3);
    });
  });

  it("perfil atendente (podeVerCustos=false) chama /api/v1/mg/orcamentos/calcular e exibe o preço retornado", async () => {
    const initial = makePricedDraft();
    initial.itens[0]!.valorManualOverride = null;
    const serverCalc = calcularOrcamentoCompleto(
      { ...initial, totalManualOverride: 777 },
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    vi.mocked(apiClient.post).mockResolvedValue({ data: { calculated: serverCalc } });

    render(<EditorHarness initialDraft={initial} podeVerCustos={false} />);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/v1/mg/orcamentos/calcular", initial);
    });
    await waitFor(() => {
      expect(screen.getByTestId("total-venda-somente-leitura").textContent).toContain("777,00");
    });
    // Campos sensíveis (Margem, Imposto, Comissão) não aparecem para o atendente
    expect(screen.queryByText("Margem")).toBeNull();
    expect(screen.queryByText("Imposto")).toBeNull();
  });
});
