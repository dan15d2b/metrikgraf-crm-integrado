import React, { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));

import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import { OrcamentoPdfA4Modal } from "@/components/metrikgraf/orcamentos/OrcamentoPdfA4Modal";
import { MemoriaCalculoModal } from "@/components/metrikgraf/orcamentos/OrcamentoModals";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import {
  calcularOrcamentoCompleto,
  calcularSimulacaoMultiQtd,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  createBlankOrcamento,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  avaliarSemaforoMargem,
  calcularFechamentoFinanceiro,
  getSemaforoMargemInfo,
} from "@/lib/metrikgraf/orcamentos/fechamento";
import { mapOrcamentoRow } from "@/lib/metrikgraf/orcamentos/repo";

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

function makeQuote(overrides: Partial<OrcamentoRecord> = {}): OrcamentoRecord {
  const base = createBlankOrcamento({
    nextNumeroSeq: 1250,
    cliente: null,
    produto: null,
    catalog: CATALOG,
  });
  const firstItem = base.itens[0]!;
  const firstPlano = firstItem.planos[0]!;
  return {
    ...base,
    id: "33333333-3333-4333-8333-333333333333",
    isNew: false,
    cliente: { ...base.cliente, nomeRazao: "Gráfica Modelo Ltda" },
    itens: [
      {
        ...firstItem,
        tituloServico: "Cartão de Visita Couché 300g",
        quantidade: 1000,
        unidadeComercial: "Un",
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
    ...overrides,
  };
}

describe("Bloco 2 — Semáforo de Margem (Verde >= 25%, Amarelo 10-25%, Vermelho < 10%)", () => {
  it("classifica exatamente nos limites 10% e 25%", () => {
    expect(avaliarSemaforoMargem(9.99)).toBe("coral_abaixo_minimo");
    expect(avaliarSemaforoMargem(0)).toBe("coral_abaixo_minimo");
    expect(avaliarSemaforoMargem(-5)).toBe("coral_abaixo_minimo");
    expect(avaliarSemaforoMargem(10)).toBe("ambar_atencao");
    expect(avaliarSemaforoMargem(24.99)).toBe("ambar_atencao");
    expect(avaliarSemaforoMargem(25)).toBe("indigo_saudavel");
    expect(avaliarSemaforoMargem(35)).toBe("indigo_saudavel");

    expect(getSemaforoMargemInfo(8).shortLabel).toBe("Crítica");
    expect(getSemaforoMargemInfo(18).shortLabel).toBe("Atenção");
    expect(getSemaforoMargemInfo(30).shortLabel).toBe("Saudável");
  });
});

describe("Bloco 2 — Frete Embutido, Desconto (% e R$) e Acréscimo (Bug A5)", () => {
  it("calcula Subtotal - Desconto + Acréscimo + Frete sem misturar frete no item nem inflar lucro", () => {
    const semFrete = calcularOrcamentoCompleto(
      makeQuote({ freteValor: 0, descontoValor: 0, acrescimoValor: 0 }),
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const comFreteEDesconto = calcularOrcamentoCompleto(
      makeQuote({
        freteValor: 100,
        descontoTipo: "percent",
        descontoValor: 10,
        acrescimoValor: 25,
      }),
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );

    // Item 01 mantém preço puro (sem frete embutido no item -> evita duplicação no PDF!)
    expect(comFreteEDesconto.itens[0]!.valorVendaItemComTaxas).toBeCloseTo(
      semFrete.itens[0]!.valorVendaItemComTaxas,
      2,
    );

    const esperadoFech = calcularFechamentoFinanceiro({
      subtotalItens: semFrete.itens[0]!.valorVendaItemComTaxas,
      descontoTipo: "percent",
      descontoValor: 10,
      acrescimoValor: 25,
      freteValor: 100,
    });
    expect(comFreteEDesconto.valorFinalComTaxas).toBeCloseTo(esperadoFech.totalFinal, 2);
    expect(comFreteEDesconto.freteAplicado).toBe(100);
    expect(comFreteEDesconto.descontoValorAplicado).toBeCloseTo(esperadoFech.descontoValorAplicado, 2);
    expect(comFreteEDesconto.acrescimoValorAplicado).toBe(25);

    // Frete embutido na nota NÃO pode aumentar lucro líquido (paga imposto + desconta repasse do frete!)
    const soComFrete = calcularOrcamentoCompleto(
      makeQuote({ freteValor: 100, descontoValor: 0, acrescimoValor: 0 }),
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    expect(soComFrete.valorFinalComTaxas).toBeCloseTo(semFrete.valorFinalComTaxas + 100, 2);
    expect(soComFrete.lucroLiquidoReal).toBeLessThanOrEqual(semFrete.lucroLiquidoReal);
  });

  it("não duplica o frete no PDF A4 em orçamento de 1 item e exibe breakdown correto", () => {
    const quote = makeQuote({
      freteValor: 50,
      descontoTipo: "valor",
      descontoValor: 20,
      acrescimoValor: 10,
    });
    const calc = calcularOrcamentoCompleto(quote, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    render(
      <OrcamentoPdfA4Modal
        open={true}
        onClose={vi.fn()}
        orcamento={quote}
        calculado={calc}
        empresa={DEFAULT_TENANT_EMPRESA}
        configFinanceira={DEFAULT_CONFIG_FINANCEIRA_COMPLETA}
      />,
    );

    // Total exibido no PDF deve bater exatamente com calc.valorFinalComTaxas (sem somar +50 duas vezes!)
    const expectedFormatted = calc.valorFinalComTaxas.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    expect(screen.getAllByText(new RegExp(expectedFormatted.replace(".", "\\."))).length).toBeGreaterThan(0);
    expect(screen.getByText("Subtotal dos itens")).toBeTruthy();
    expect(screen.getByText("Desconto")).toBeTruthy();
    expect(screen.getByText("Acréscimo")).toBeTruthy();
    expect(screen.getByText("Frete")).toBeTruthy();
  });
});

describe("Bloco 2 — Multi-Quantidades (F1), F5-Cálculos e Memória de Cálculo (Bugs A9, A13)", () => {
  it("Multi-Qtd (F1) bate no centavo com a tela principal quando há comissão, desconto, frete e arredondamento", () => {
    const quote = makeQuote({
      comissaoOverridePct: 5,
      impostosOverridePct: 12,
      freteValor: 40,
      descontoTipo: "percent",
      descontoValor: 5,
      arredondarPrecoGe4: true,
    });
    const calc = calcularOrcamentoCompleto(quote, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const rows = calcularSimulacaoMultiQtd(
      quote,
      0,
      [500, 1000, 2000],
      CATALOG,
      DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    );
    const currentRow = rows.find((r) => r.isCurrent)!;
    expect(currentRow).toBeTruthy();
    expect(currentRow.valorVendaTotal).toBeCloseTo(calc.valorFinalComTaxas, 2);
    expect(currentRow.margemRealPct).toBeCloseTo(calc.margemRealSobreVendaPct, 1);
  });

  it("F5-Cálculos inclui Faca/Matriz e Instalação para fechar com custoTotalItem", () => {
    const quote = makeQuote();
    quote.itens[0]!.matriz = {
      ativo: true,
      descricao: "Faca Especial",
      reaproveitar: false,
      custoConfeccao: 180,
    };
    quote.itens[0]!.instalacao = {
      ativo: true,
      equipeDescricao: "Equipe Campo",
      horasCampo: 2,
      valorHoraEquipe: 150,
      deslocamentoKm: 20,
      valorKm: 2,
      custoInfraEstrutura: 0,
      adicionalNoturnoShopping: false,
    };
    const calc = calcularOrcamentoCompleto(quote, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);
    const it = calc.itens[0]!;
    const somaF5 =
      (it.f5Resumo?.materiaPrima ?? 0) +
      (it.f5Resumo?.servicos3os ?? 0) +
      (it.f5Resumo?.producao ?? 0);
    expect(somaF5).toBeCloseTo(it.custoTotalItem, 1);
  });

  it("Memória de Cálculo inclui Comissão na fórmula e exibe breakdown de desconto/frete", () => {
    const quote = makeQuote({
      comissaoOverridePct: 4,
      descontoTipo: "percent",
      descontoValor: 10,
      freteValor: 35,
    });
    const calc = calcularOrcamentoCompleto(quote, CATALOG, DEFAULT_CONFIG_FINANCEIRA_COMPLETA);

    render(
      <MemoriaCalculoModal
        open={true}
        onClose={vi.fn()}
        orcamento={quote}
        calculado={calc}
        podeVerCustos={true}
      />,
    );
    expect(screen.getAllByText(/Comissão/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Frete \(embutido na nota\)/i)).toBeTruthy();
    expect(screen.getByText(/Lucro Líquido Real/i)).toBeTruthy();
  });
});

describe("Bloco 2 — Persistência de Frete/Desconto/Acréscimo e UI no Editor", () => {
  it("mapOrcamentoRow preserva freteValor, descontoTipo, descontoValor e acrescimoValor ao recarregar do banco", () => {
    const quote = makeQuote({
      freteValor: 75.5,
      descontoTipo: "valor",
      descontoValor: 30,
      acrescimoValor: 15,
    });
    const mapped = mapOrcamentoRow({
      id: quote.id,
      numero_sequencial: 1250,
      revisao: 1,
      codigo_exibicao: "001250.01",
      status: "rascunho",
      validade_dias: 30,
      cliente_nome: "Gráfica Modelo Ltda",
      forma_pagamento: "Pix",
      parcelas_credito: 1,
      condicao_pagamento_texto: "PIX — À Vista",
      custo_total: 100,
      valor_total: 250,
      lucro_liquido: 80,
      margem_lucro_pct: 22,
      payload_json: quote,
    });

    expect(mapped.freteValor).toBe(75.5);
    expect(mapped.descontoTipo).toBe("valor");
    expect(mapped.descontoValor).toBe(30);
    expect(mapped.acrescimoValor).toBe(15);
    expect(mapped.semaforoMargem).toBe("ambar_atencao");
  });

  it("Editor mostra Total Geral e semáforo no rodapé ao digitar desconto e frete", async () => {
    function Harness() {
      const [draft, setDraft] = useState(() => makeQuote({ freteValor: 0, descontoValor: 0 }));
      return (
        <OrcamentoEditorView
          draft={draft}
          onChangeDraft={setDraft}
          clientes={[]}
          tiposOrcamento={[]}
          catalog={CATALOG}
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
        />
      );
    }

    render(<Harness />);

    // Semáforo aparece no rodapé (saudável >= 25%)
    expect(screen.getByTestId("semaforo-margem-rodape").textContent).toContain("Saudável");

    // Digitar Frete de 50 faz Total Geral aparecer no rodapé imediatamente
    const freteLabel = screen.getByText(/Frete \(embutido R\$\)/i).closest("label")!;
    const freteInput = freteLabel.querySelector("input") as HTMLInputElement;
    fireEvent.focus(freteInput);
    fireEvent.change(freteInput, { target: { value: "50" } });
    fireEvent.blur(freteInput);

    await waitFor(() => {
      expect(screen.getByTestId("rodape-total-geral")).toBeTruthy();
      expect(screen.getByText(/\+R\$ 50,00 frete/)).toBeTruthy();
    });
  });
});
