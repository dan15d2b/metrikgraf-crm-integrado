import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  TabTiposOrcamento,
  type TipoOrcamentoItem,
} from "@/components/metrikgraf/cadastros/TabTiposOrcamento";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { getTipoMotorProfile } from "@/lib/metrikgraf/cadastros/tipoOrcamentoProfile";
import { createOrcamentoItemFromProduto } from "@/lib/metrikgraf/orcamentos/defaults";
import { mapCatalogProductRowToTemplate } from "@/lib/metrikgraf/orcamentos/repo";

const patchMock = vi.fn().mockResolvedValue({});
const postMock = vi.fn().mockResolvedValue({});

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    patch: (...args: unknown[]) => patchMock(...args),
    post: (...args: unknown[]) => postMock(...args),
  },
}));

vi.mock("@/hooks/i18n/useT", () => ({
  useT: () => (s: string) => s,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const SUB_LONA: SubstrateRecord = {
  id: "sub-lona-340",
  preset_origem_codigo: "SUB-LONA-340",
  nome: "Lona Frontlight 340g Brilho",
  categoria: "lonas",
  origem: "Nacional",
  formato_tipo: "bobina",
  largura_mm: 1500,
  altura_mm: 50000,
  gramatura_g: 340,
  espessura_mm: 0.34,
  peso_kg: 0,
  sentido_fibra: "livre",
  unidade_compra: "m2",
  unidade_consumo: "m2",
  fator_conversao: 1,
  custo_unitario: 11.5,
  perda_tecnica_pct: 0,
  estoque_atual: 0,
  estoque_minimo: 0,
  aceita_retalho_util: false,
  retalho_min_w_mm: 0,
  retalho_min_h_mm: 0,
  regras_calculo_json: {},
  ativo: true,
};

const SUB_PAPEL: SubstrateRecord = {
  ...SUB_LONA,
  id: "sub-couche-300",
  preset_origem_codigo: "SUB-COUCHE-300",
  nome: "Papel Couché Brilho 300g",
  categoria: "papeis",
  formato_tipo: "folha",
  largura_mm: 660,
  altura_mm: 960,
  gramatura_g: 300,
  unidade_compra: "folha",
  unidade_consumo: "folha",
  custo_unitario: 2.1,
};

const MAQ_PLOTTER: MachineRecord = {
  id: "maq-plotter",
  preset_origem_codigo: "PLOTTER-160",
  rkw_centro_custo_id: null,
  nome: "Plotter Roland 160",
  fabricante: "Roland",
  modelo: "RF-640",
  categoria: "grande_formato",
  grupo_maquina: "impressao",
  tipo_alimentacao: "bobina_rolo",
  tipos_midia_json: ["bobina"],
  perfis_velocidade_json: [],
  operador_tempo_integral: true,
  formato_max_w_mm: 1600,
  formato_max_h_mm: 50000,
  formato_min_w_mm: 100,
  formato_min_h_mm: 100,
  pinca_mm: 0,
  contrapinca_mm: 0,
  margem_lateral_mm: 10,
  kerf_mm: 0,
  cores_suportadas_json: ["4x0"],
  modos_impressao_json: [],
  tempo_acerto_min: 10,
  perda_acerto_fixa: 0,
  perda_variavel_pct: 0,
  velocidade_nominal: 20,
  unidade_velocidade: "m2/h",
  fator_eficiencia: 1,
  consumo_kwh: 2,
  valor_equipamento: 80000,
  valor_residual: 10000,
  vida_util_meses: 60,
  horas_mes_referencia: 160,
  depreciacao_hora: 0,
  custo_hora_rkw_manual: null,
  custo_hora_rkw_efetivo: 60,
  custo_insumo_json: { tipo: "tinta_m2", custo_tinta_m2: 7 },
  parametros_especificos_json: {},
  ativo: true,
};

const FINISH_ILHOS: FinishRecord = {
  id: "fin-ilhos",
  preset_origem_codigo: "ACAB-ILHOS",
  nome: "Aplicação de Ilhós",
  categoria: "acabamento_cv",
  unidade_calculo: "unidade",
  tempo_setup_min: 5,
  velocidade_hora: 120,
  custo_insumo_unitario: 0.15,
  custo_hora_rkw: 45,
  exige_operador: true,
  regras_json: {},
  ativo: true,
};

describe("Tipos de Orçamento contextuais (todos os motores) + Materiais Mais Usados + PATCH API", () => {
  it("cada motor expõe apenas seus próprios campos e oculta campos de outros segmentos", () => {
    const banner = getTipoMotorProfile("digital_banner");
    expect(banner.mostrarBolsaBainha).toBe(true);
    expect(banner.mostrarBannerAcessorios).toBe(true);
    expect(banner.mostrarPaginasNoPlano).toBe(false);
    expect(banner.mostrarCheckPaginado).toBe(false);
    expect(banner.mostrarCheckVias).toBe(false);
    expect(banner.mostrarCheckTravaFibra).toBe(false);
    expect(banner.mostrarSolda).toBe(true);
    expect(banner.mostrarRefile).toBe(false);
    expect(banner.processosDisponiveis.some((p) => p.value === "plotter_bobina")).toBe(true);

    const lona = getTipoMotorProfile("digital_lona");
    expect(lona.mostrarBolsaBainha).toBe(true);
    expect(lona.mostrarLonaIlhos).toBe(true);
    expect(lona.mostrarMetalon).toBe(true);

    const placas = getTipoMotorProfile("placas_cnc");
    expect(placas.mostrarCorteChapa).toBe(true);
    expect(placas.mostrarMetalon).toBe(true);
    expect(placas.mostrarFitaDuplaFace).toBe(true);
    expect(placas.mostrarBolsaBainha).toBe(false);
    expect(placas.processosDisponiveis.some((p) => p.value === "router_cnc")).toBe(true);
    expect(placas.processosDisponiveis.some((p) => p.value === "laser_co2")).toBe(true);

    const impressos = getTipoMotorProfile("impressos");
    expect(impressos.mostrarPaginasNoPlano).toBe(false);
    expect(impressos.mostrarBolsaBainha).toBe(false);
    expect(impressos.mostrarSolda).toBe(false);
    expect(impressos.mostrarAbaDobra).toBe(false);
    expect(impressos.mostrarRefile).toBe(true);
    expect(impressos.mostrarCheckTravaFibra).toBe(true);

    const blocos = getTipoMotorProfile("blocos");
    expect(blocos.mostrarPaginasNoPlano).toBe(true);
    expect(blocos.labelPaginasNoPlano).toBe("Vias");
    expect(blocos.mostrarBlocosOpcoes).toBe(true);
    expect(blocos.mostrarCheckVias).toBe(true);
    expect(blocos.mostrarCheckPaginado).toBe(false);
  });

  it("Banner no modal exibe Materiais Mais Usados + Bolsa/Bainha, oculta Págs/Travar Fibra e salva via PATCH", async () => {
    patchMock.mockClear();
    const bannerItem: TipoOrcamentoItem = {
      id: "prod-banner-1",
      codigo: "PROD-BANNER",
      nome: "Banner",
      categoria: "comunicacao_visual",
      ativo: true,
      config_tecnica_grafica: {
        motor_calculo: "digital_banner",
        largura_padrao_cm: 80,
        altura_padrao_cm: 120,
        planos_padrao_json: [
          {
            nome: "",
            aplicacao: "comunicacao_visual",
            largura_mm: 800,
            altura_mm: 1200,
            cores: "4x0",
            familia_maquina: "grande_formato",
            familia_substrato: "bobinas_vinis",
          },
        ],
      },
    };

    render(
      <TabTiposOrcamento
        items={[bannerItem]}
        machines={[MAQ_PLOTTER]}
        substrates={[SUB_LONA, SUB_PAPEL]}
        finishes={[FINISH_ILHOS]}
        onRefresh={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText("Editar"));

    // Aba 1: Processo Principal já traz Plotter/Bobina (e não só Offset)
    const procSelect = screen.getByTestId("tipo-select-processo") as HTMLSelectElement;
    expect(procSelect.value).toBe("plotter_bobina");

    // Aba 2: Planos & Materiais mostra Materiais Mais Usados e Bolsa/Bainha, sem Págs
    fireEvent.click(screen.getByText(/2\. Planos & Materiais/i));
    expect(screen.getByTestId("tipo-materiais-mais-usados")).toBeTruthy();
    expect(screen.getByTestId("tipo-toggle-bolsa")).toBeTruthy();
    expect(screen.getByTestId("tipo-toggle-bainha")).toBeTruthy();
    expect(screen.queryByText("Págs")).toBeNull();

    // Marca Lona como material mais usado e ativa Bolsa
    const matBox = screen.getByTestId("tipo-materiais-mais-usados");
    fireEvent.click(within(matBox).getByRole("button", { name: /Lona Frontlight/i }));
    fireEvent.click(screen.getByTestId("tipo-toggle-bolsa"));

    // Aba 3: não exibe campos de gráfica/papel (Paginado, Vias, Travar fibra)
    fireEvent.click(screen.getByText(/3\. Comercial, Fiscal & Tabela/i));
    expect(screen.queryByText(/Paginado \/ Cadernos/i)).toBeNull();
    expect(screen.queryByText(/Vias \/ Blocagem/i)).toBeNull();
    expect(screen.queryByText(/Travar sentido da fibra/i)).toBeNull();

    // Salva modelo -> deve chamar PATCH (não PUT) com materiais_mais_usados_keys e sobra_acabamento_padrao
    fireEvent.click(screen.getByText("Salvar Modelo"));
    await waitFor(() => expect(patchMock).toHaveBeenCalledTimes(1));

    const [url, body] = patchMock.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe("/api/v1/products/prod-banner-1");
    const savedCfg = body.config_tecnica_grafica as Record<string, unknown>;
    expect(Array.isArray(savedCfg.materiais_mais_usados_keys)).toBe(true);
    expect((savedCfg.materiais_mais_usados_keys as string[]).length).toBe(1);
    expect((savedCfg.sobra_acabamento_padrao as Record<string, unknown>).enabled).toBe(true);
  });

  it("mapCatalogProductRowToTemplate + createOrcamentoItemFromProduto propagam Bolsa, Metalon, Corte Chapa e Materiais Mais Usados", () => {
    const template = mapCatalogProductRowToTemplate(
      {
        id: "prod-lona-1",
        codigo: "LONA-EST",
        nome: "Lona com Estrutura",
        categoria: "comunicacao_visual",
        ativo: true,
        config_tecnica_grafica: {
          motor_calculo: "digital_lona",
          materiais_mais_usados_keys: ["lona frontlight 340g brilho"],
          sobra_acabamento_padrao: {
            enabled: true,
            tipoSobra: "bainha",
            modo: "todos_4",
            valorCm: 7,
            ladoUnico: "cima",
            cimaCm: 7,
            baixoCm: 7,
            esquerdaCm: 7,
            direitaCm: 7,
          },
          metalon_config_padrao: {
            enabled: true,
            perfilLarguraMm: 30,
            perfilAlturaMm: 20,
            profundidadeCm: 0,
            espacamentoVerticalMaxCm: 90,
            montantesOverride: null,
            custoPorBarra: 66,
            pesoPorMetroKg: 1.35,
            recuoPerimetralCm: 0,
          },
          acabamentos_padrao_codigos: ["ACAB-ILHOS"],
        },
      },
      { machines: [MAQ_PLOTTER], substrates: [SUB_LONA], finishes: [FINISH_ILHOS] },
    );

    expect(template.materiais_mais_usados_keys).toEqual(["lona frontlight 340g brilho"]);
    expect(template.sobra_acabamento_padrao?.valorCm).toBe(7);
    expect(template.metalon_config_padrao?.enabled).toBe(true);

    const item = createOrcamentoItemFromProduto(
      template,
      { machines: [MAQ_PLOTTER], substrates: [SUB_LONA], finishes: [FINISH_ILHOS] },
      1,
      { prefillMedidaEMaquina: false },
    );

    expect(item.planos[0]!.sobraAcabamentoConfig?.enabled).toBe(true);
    expect(item.planos[0]!.sobraAcabamentoConfig?.valorCm).toBe(7);
    expect(item.planos[0]!.metalonConfig?.enabled).toBe(true);
    expect(item.planos[0]!.metalonConfig?.perfilLarguraMm).toBe(30);
    expect(item.acabamentos.some((a) => a.acabamentoCodigo === "ACAB-ILHOS")).toBe(true);
  });
});
