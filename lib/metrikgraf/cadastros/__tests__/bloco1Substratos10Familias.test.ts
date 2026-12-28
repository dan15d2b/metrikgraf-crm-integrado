import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createSubstrateDefaultsForFamily } from "@/lib/metrikgraf/cadastros/defaults";
import {
  mapPresetToSubstratePayload,
  resolveSubstrateFamily,
  SUBSTRATE_FAMILIES,
  SUBSTRATE_FORMAT_OPTIONS,
} from "@/lib/metrikgraf/catalog/categories";
import { formatDimensionsLabel } from "@/lib/metrikgraf/catalog/substrateVariations";
import { baixarEstoqueAoLiberarOs } from "@/lib/metrikgraf/estoque/baixaOs";
import type { OrdemServicoRecord } from "@/lib/metrikgraf/ordens-servico/defaults";
import { MG_PRESETS_SUBSTRATOS } from "@/lib/metrikgraf/presets/catalogData";
import { SubstrateSchema } from "@/lib/metrikgraf/validators/cadastros";

describe("Bloco 1 — 10 Famílias, 6 Formatos de Estoque, Metalon e Catálogo Enriquecido", () => {
  it("expõe exatamente 10 famílias profissionais e 6 formatos de estoque reais", () => {
    expect(SUBSTRATE_FAMILIES).toHaveLength(10);
    expect(SUBSTRATE_FORMAT_OPTIONS.map((o) => o.value)).toEqual([
      "folha",
      "bobina",
      "chapa",
      "barra",
      "liquido",
      "unidade",
    ]);

    for (const fam of SUBSTRATE_FAMILIES) {
      const def = createSubstrateDefaultsForFamily(fam.id);
      const check = SubstrateSchema.safeParse(def);
      expect(check.success, `Default inválido para família ${fam.id}`).toBe(true);
    }
  });

  it("reclassifica registros legados sem quebrar compatibilidade (Metalon, ACM, Lona, Vinil, Tinta, LED)", () => {
    expect(resolveSubstrateFamily("fachada_metal", "Barra Metalon 20x20mm 6m", "barra")).toBe(
      "perfis_metalon",
    );
    expect(resolveSubstrateFamily("fachadas_metalon", "Tubo Metalon 30x20", "folha")).toBe(
      "perfis_metalon",
    );
    expect(resolveSubstrateFamily("chapa_acm", "Chapa ACM 3mm 1,22x5m", "chapa")).toBe(
      "fachadas_acm",
    );
    expect(resolveSubstrateFamily("lona", "Lona Frontlit 440g", "bobina")).toBe("lonas_banners");
    expect(resolveSubstrateFamily("bobinas_vinis", "Lona 340g Brilho", "bobina")).toBe(
      "lonas_banners",
    );
    expect(resolveSubstrateFamily("adesivo_vinil", "Vinil DigiMax Branco", "bobina")).toBe(
      "vinis_adesivos",
    );
    expect(resolveSubstrateFamily("tecidos_outros", "Tinta Eco-Solvente 1L", "liquido")).toBe(
      "tintas_quimicos",
    );
    expect(resolveSubstrateFamily("tecidos_outros", "Módulo LED IP67 12V", "unidade")).toBe(
      "led_acessorios",
    );
  });

  it("mapPresetToSubstratePayload mantém Metalon como barra linear 6m (nunca mais cai em folha plana)", () => {
    const metalonPreset = MG_PRESETS_SUBSTRATOS.find((p) => p.codigo === "SUB-FAC-METALON2020")!;
    expect(metalonPreset).toBeDefined();

    const mapped = mapPresetToSubstratePayload(metalonPreset);
    expect(mapped.categoria).toBe("perfis_metalon");
    expect(mapped.formato_tipo).toBe("barra");
    expect(mapped.unidade_compra).toBe("barra");
    expect(mapped.unidade_consumo).toBe("metro_linear");
    expect(mapped.fator_conversao).toBe(6);
    expect(mapped.regras_calculo_json.secao_largura_mm).toBe(20);
    expect(mapped.regras_calculo_json.secao_altura_mm).toBe(20);
    expect(mapped.regras_calculo_json.comprimento_barra_mm).toBe(6000);

    expect(
      formatDimensionsLabel({
        formatoTipo: "barra",
        larguraMm: mapped.largura_mm,
        alturaMm: mapped.altura_mm,
        secaoLarguraMm: 20,
        secaoAlturaMm: 20,
      }),
    ).toBe("20×20mm • Barra 6,00 m");
  });

  it("valida todos os presets do catálogo mestre e garante cobertura de todas as 10 famílias (incl. Lona 340g, Metalon, Tintas e LED)", () => {
    const familiesCovered = new Set<string>();
    for (const raw of MG_PRESETS_SUBSTRATOS) {
      const payload = mapPresetToSubstratePayload(raw);
      const parsed = SubstrateSchema.safeParse(payload);
      expect(parsed.success, `Preset ${raw.codigo} falhou na validação`).toBe(true);
      familiesCovered.add(payload.categoria);
    }

    for (const fam of SUBSTRATE_FAMILIES) {
      expect(familiesCovered.has(fam.id), `Faltou preset para a família ${fam.id}`).toBe(true);
    }

    expect(MG_PRESETS_SUBSTRATOS.some((p) => p.codigo === "SUB-LONA-340G")).toBe(true);
    expect(MG_PRESETS_SUBSTRATOS.some((p) => p.codigo === "SUB-FAC-ACM3-150500")).toBe(true);
    expect(MG_PRESETS_SUBSTRATOS.some((p) => p.codigo === "SUB-TIN-ECOSOLV-1L")).toBe(true);
    expect(MG_PRESETS_SUBSTRATOS.some((p) => p.codigo === "SUB-LED-MODULO-IP67")).toBe(true);
  });

  it("SubstrateSchema aceita liquido e unidade com largura_mm = 0, mas exige largura > 0 em folha/chapa/bobina/barra", () => {
    const ink = createSubstrateDefaultsForFamily("tintas_quimicos");
    expect(SubstrateSchema.safeParse({ ...ink, largura_mm: 0, altura_mm: 0 }).success).toBe(true);

    const led = createSubstrateDefaultsForFamily("led_acessorios");
    expect(SubstrateSchema.safeParse({ ...led, largura_mm: 0, altura_mm: 0 }).success).toBe(true);

    const paper = createSubstrateDefaultsForFamily("papeis");
    expect(SubstrateSchema.safeParse({ ...paper, largura_mm: 0 }).success).toBe(false);
  });

  it("baixa automática de O.S. abate barras de Metalon cadastradas em mg_substratos (perfis_metalon)", () => {
    const metalonSub = {
      id: "sub-met-2020",
      ...createSubstrateDefaultsForFamily("perfis_metalon"),
      estoque_atual: 60, // 60 metros lineares (10 barras de 6m)
      estoque_minimo: 12,
    };

    const fakeOs = {
      id: "os-fachada-1",
      codigoExibicao: "OS-2026-0100",
      estoqueBaixadoEm: null,
      snapshotProducao: {
        itens: [],
        planos: [
          {
            planoId: "pl-1",
            nome: "Fachada ACM",
            cores: "sem_impressao",
            densidade: "Media",
            substratoId: null,
            substratoVariationId: null,
            substratoNome: "Chapa ACM 3mm",
            substratoTipo: "chapa" as const,
            substratoLarguraCm: 122,
            substratoAlturaCm: 500,
            comercialWCm: 300,
            comercialHCm: 100,
            prodWCm: 300,
            prodHCm: 100,
            sangriaMm: 0,
            paginasOuVias: 1,
            ehPaginado: false,
            formatoCorteLabel: "Chapa",
            folhasInteirasEstoque: 1,
            folhasBrutasMaquina: 1,
            cutParts: 1,
            cutWCm: 122,
            cutHCm: 500,
            feedWCm: 122,
            feedHCm: 500,
            cols: 1,
            rows: 1,
            effectiveUp: 1,
            rotated: false,
            gripperMm: 0,
            maquinaNome: "Router CNC",
            machineVelocidadeLabel: "",
            tempoMin: 30,
            metrosLinearesBobina: 0,
            metrosQuadradosTotais: 3,
            instrucaoAlmoxarifado: "",
            estruturaMetalon: {
              perfilLabel: "20x20",
              larguraCm: 300,
              alturaCm: 100,
              larguraPlacaCm: 300,
              alturaPlacaCm: 100,
              profundidadeCm: 4,
              recuoPerimetralCm: 2,
              totalMontantesVerticaisPorQuadro: 4,
              comprimentoMontanteCm: 96,
              posicoesVerticaisCm: [0, 100, 200, 300],
              posicoesHorizontaisCm: [0, 100],
              vaoVerticalCm: 100,
              metrosLinearesTotais: 14.5,
              pesoTotalKg: 11,
              totalBarrasEstoque: 3,
              aproveitamentoBarrasPct: 80.5,
              custoMaterialMetalon: 162,
              barrasPlanoCorte: [],
            },
          },
        ],
        roteiro: [],
        insumosExtras: [],
      },
    } as unknown as OrdemServicoRecord;

    const res = baixarEstoqueAoLiberarOs({
      os: fakeOs,
      substrates: [metalonSub],
      insumos: [],
    });

    expect(res.baixadoAgora).toBe(true);
    expect(res.substrates[0]!.estoque_atual).toBeCloseTo(45.5, 2);
    expect(res.movimentacoes).toHaveLength(1);
    expect(res.movimentacoes[0]!.entidade_tipo).toBe("substrato");
  });

  it("remove todos os resquícios de texto '100% Editável/Editáveis' das telas de Cadastros", () => {
    const files = [
      "components/metrikgraf/cadastros/CadastrosShared.tsx",
      "components/metrikgraf/cadastros/CadastrosWorkspaceView.tsx",
      "components/metrikgraf/cadastros/PresetPickerModal.tsx",
      "components/metrikgraf/cadastros/FichaSubstrato.tsx",
    ];
    for (const f of files) {
      const src = readFileSync(resolve(process.cwd(), f), "utf8");
      expect(src, `Texto '100% Editáv...' ainda presente em ${f}`).not.toMatch(/100%\s*edit[áa]v/i);
    }
  });
});
