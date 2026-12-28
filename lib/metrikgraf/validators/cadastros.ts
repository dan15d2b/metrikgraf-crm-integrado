import { z } from "zod";
import { parseFormulaAst, VARIAVEIS_PADRAO_FORMULA } from "@/lib/metrikgraf/engine";

const nonNegNum = z.number().finite().min(0);
const posNum = z.number().finite().positive();

export const MachineGroupEnum = z.enum(["impressao", "acabamento", "corte_cnc"]);
export type MachineGroupId = z.infer<typeof MachineGroupEnum>;

export const MachineSpeedProfileSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1, "Nome do perfil de velocidade é obrigatório").max(80),
  velocidade_nominal: posNum,
  unidade_velocidade: z.string().trim().min(1).max(30).optional(),
  fator_eficiencia: z.number().finite().min(0.1).max(1).optional(),
  padrao: z.boolean().optional().default(false),
});
export type MachineSpeedProfile = z.infer<typeof MachineSpeedProfileSchema>;

export const MachineDensityModeSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(100),
  custo_unitario: nonNegNum,
  unidade: z.string().trim().min(1).max(20).default("clq"),
  velocidade_nominal: posNum.optional(),
  /** Tabela GE4 VTB[1..6] de cliques digitais: [A4 PB, A3 PB, Banner PB, A4 Cor, A3 Cor, Banner Cor]. */
  vtb: z.array(nonNegNum).optional(),
  ge4_maq_num: z.string().trim().max(20).optional(),
  ge4_sigla: z.string().trim().max(40).optional(),
  ge4_click_num: z.string().trim().max(20).optional(),
  rendimento_m2_l: posNum.optional(),
});
export type MachineDensityMode = z.infer<typeof MachineDensityModeSchema>;

export const MachineSchema = z.object({
  preset_origem_codigo: z.string().trim().max(80).nullable().optional(),
  rkw_centro_custo_id: z.string().uuid().nullable().optional(),
  nome: z.string().trim().min(2, "Nome da máquina é obrigatório").max(160),
  fabricante: z.string().trim().max(100).optional().default(""),
  modelo: z.string().trim().max(100).optional().default(""),
  categoria: z.string().trim().min(2).max(60),
  grupo_maquina: MachineGroupEnum.optional(),
  tipos_midia_json: z.array(z.string().trim().min(1)).default([]),
  perfis_velocidade_json: z.array(MachineSpeedProfileSchema).default([]),
  operador_tempo_integral: z.boolean().default(true),
  tipo_alimentacao: z.enum(["folha_plana", "bobina_rolo", "mesa_rigida", "corte_cnc"]),
  formato_max_w_mm: nonNegNum,
  formato_max_h_mm: nonNegNum,
  formato_min_w_mm: nonNegNum.default(0),
  formato_min_h_mm: nonNegNum.default(0),
  pinca_mm: nonNegNum.default(0),
  contrapinca_mm: nonNegNum.default(0),
  margem_lateral_mm: nonNegNum.default(0),
  kerf_mm: nonNegNum.default(0),
  cores_suportadas_json: z.array(z.string()).default([]),
  modos_impressao_json: z.array(z.union([z.string(), MachineDensityModeSchema])).default([]),
  tempo_acerto_min: nonNegNum.default(0),
  perda_acerto_fixa: nonNegNum.default(0),
  perda_variavel_pct: z.number().finite().min(0).max(100).default(0),
  velocidade_nominal: posNum.default(1),
  unidade_velocidade: z.string().trim().min(1).max(30).default("fls/h"),
  fator_eficiencia: z.number().finite().min(0.1).max(1).default(0.85),
  consumo_kwh: nonNegNum.default(0),
  valor_equipamento: nonNegNum.default(0),
  valor_residual: nonNegNum.default(0),
  vida_util_meses: z.number().int().min(1).max(600).default(60),
  horas_mes_referencia: z.number().finite().min(1).max(744).default(160),
  depreciacao_hora: nonNegNum.default(0),
  custo_hora_rkw_manual: nonNegNum.nullable().optional(),
  custo_hora_rkw_efetivo: nonNegNum.default(0),
  custo_insumo_json: z.record(z.string(), z.unknown()).default({}),
  parametros_especificos_json: z.record(z.string(), z.unknown()).default({}),
  ativo: z.boolean().default(true),
});

export const SubstrateFormatEnum = z.enum([
  "folha",
  "chapa",
  "bobina",
  "barra",
  "liquido",
  "unidade",
]);
export type SubstrateFormatTipo = z.infer<typeof SubstrateFormatEnum>;

export const SubstrateSchema = z
  .object({
    preset_origem_codigo: z.string().trim().max(80).nullable().optional(),
    nome: z.string().trim().min(2, "Nome do substrato é obrigatório").max(160),
    categoria: z.string().trim().min(2).max(60),
    origem: z.string().trim().max(40).default("Nacional"),
    formato_tipo: SubstrateFormatEnum,
    largura_mm: nonNegNum.default(0),
    altura_mm: nonNegNum.default(0),
    gramatura_g: nonNegNum.default(0),
    espessura_mm: nonNegNum.default(0),
    peso_kg: nonNegNum.default(0),
    sentido_fibra: z.enum(["longa", "curta", "livre"]).default("livre"),
    unidade_compra: z.string().trim().min(1).max(30),
    unidade_consumo: z.string().trim().min(1).max(30).default("folha"),
    fator_conversao: posNum.default(1),
    custo_unitario: nonNegNum,
    perda_tecnica_pct: z.number().finite().min(0).max(100).default(0),
    estoque_atual: nonNegNum.default(0),
    estoque_minimo: nonNegNum.default(0),
    aceita_retalho_util: z.boolean().default(true),
    retalho_min_w_mm: nonNegNum.default(150),
    retalho_min_h_mm: nonNegNum.default(210),
    regras_calculo_json: z.record(z.string(), z.unknown()).default({}),
    ativo: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (
      (data.formato_tipo === "folha" ||
        data.formato_tipo === "chapa" ||
        data.formato_tipo === "bobina" ||
        data.formato_tipo === "barra") &&
      data.largura_mm <= 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["largura_mm"],
        message: "Informe uma largura/dimensão maior que zero para este formato de estoque.",
      });
    }
  });

export const FinishSchema = z.object({
  preset_origem_codigo: z.string().trim().max(80).nullable().optional(),
  maquina_id: z.string().uuid().nullable().optional(),
  formula_id: z.string().uuid().nullable().optional(),
  nome: z.string().trim().min(2, "Nome do acabamento é obrigatório").max(160),
  categoria: z.string().trim().min(2).max(60),
  tipo_aplicacao: z.string().trim().min(2).max(40).default("grafico"),
  escala_tiragem: z.enum(["pequena", "grande", "ambas"]).default("ambas"),
  unidade_calculo: z.string().trim().min(1).max(30),
  custo_insumo_unitario: nonNegNum.default(0),
  tempo_setup_min: nonNegNum.default(0),
  velocidade_hora: nonNegNum.default(0),
  custo_hora_rkw: nonNegNum.default(0),
  exige_operador: z.boolean().default(true),
  quebra_variavel_pct: z.number().finite().min(0).max(100).default(0),
  parametros_json: z.record(z.string(), z.unknown()).default({}),
  ativo: z.boolean().default(true),
});

export const FormulaSchema = z
  .object({
    codigo: z
      .string()
      .trim()
      .min(2, "Código da fórmula é obrigatório")
      .max(60)
      .regex(/^[A-Za-z0-9_-]+$/, "Código deve usar apenas letras, números, '-' ou '_'"),
    nome: z.string().trim().min(2, "Nome da fórmula é obrigatório").max(160),
    escopo: z.enum(["substrato", "maquina", "acabamento", "preco"]),
    expressao: z.string().trim().min(1, "Expressão não pode ser vazia").max(800),
    variaveis_aceitas_json: z
      .array(z.string().trim().min(1))
      .default([...VARIAVEIS_PADRAO_FORMULA]),
    descricao: z.string().trim().max(400).nullable().optional(),
    ativo: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    try {
      const permitidas =
        data.variaveis_aceitas_json.length > 0
          ? data.variaveis_aceitas_json
          : VARIAVEIS_PADRAO_FORMULA;
      parseFormulaAst(data.expressao, permitidas);
    } catch (err) {
      ctx.addIssue({
        code: "custom",
        path: ["expressao"],
        message: err instanceof Error ? err.message : "Erro de sintaxe na expressão AST.",
      });
    }
  });

export type MachinePayload = z.infer<typeof MachineSchema>;
export type SubstratePayload = z.infer<typeof SubstrateSchema>;
export type FinishPayload = z.infer<typeof FinishSchema>;
export type FormulaPayload = z.infer<typeof FormulaSchema>;
