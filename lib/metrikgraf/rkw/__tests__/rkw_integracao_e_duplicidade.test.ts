import { describe, expect, it } from "vitest";
import { MG_PRESETS_MAQUINAS } from "@/lib/metrikgraf/presets/catalogData";
import { buildLocalMachinesFromCatalog } from "@/lib/metrikgraf/cadastros/defaults";
import {
  applyCalculatedCostToMachine,
  inferCostInputFromMachine,
  type LaserCostInput,
  type PlotterCostInput,
} from "@/lib/metrikgraf/cadastros/machineCostCalculator";
import {
  calcularCustoMensalFuncionario,
  calcularTotaisOrigemRkw,
  computeRkwState,
  DEFAULT_RKW_INTEGRACAO,
  detectarAlertasDuplicidadeRkw,
  type RkwCentroRecord,
  type RkwDespesaRecord,
  type RkwFuncionarioRecord,
  type RkwImobilizadoRecord,
  type RkwMaquinaRecord,
} from "@/lib/metrikgraf/rkw/defaults";

const CENTROS: RkwCentroRecord[] = [
  {
    id: "cc-dig",
    codigo: "CC-DIG",
    nome: "Impressão Digital",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 200,
    eficiencia_operacional_pct: 50, // 100h efetivas p/ conta exata
    horas_produtivas_mes: 100,
    area_m2: 50,
    consumo_kwh_instalado: 10,
    numero_funcionarios: 1,
    peso_rateio_indireto: 50,
    custo_direto_mensal: 0,
    custo_indireto_rateado: 0,
    custo_hora_rkw_calculado: 0,
    ativo: true,
  },
  {
    id: "cc-acb",
    codigo: "CC-ACB",
    nome: "Acabamento",
    tipo_centro: "produtivo",
    horas_disponiveis_mes: 200,
    eficiencia_operacional_pct: 50, // 100h efetivas
    horas_produtivas_mes: 100,
    area_m2: 50,
    consumo_kwh_instalado: 10,
    numero_funcionarios: 1,
    peso_rateio_indireto: 50,
    custo_direto_mensal: 0,
    custo_indireto_rateado: 0,
    custo_hora_rkw_calculado: 0,
    ativo: true,
  },
];

const DESPESAS: RkwDespesaRecord[] = [
  {
    id: "d-aluguel",
    centro_custo_id: null,
    categoria: "Aluguel e Condomínio",
    descricao: "Galpão",
    valor_mensal: 4000,
    criterio_rateio: "area_m2",
    ratear_entre_produtivos: true,
    ativo: true,
  },
];

const MAQUINAS: RkwMaquinaRecord[] = [
  {
    id: "maq-laser",
    nome: "Xerox Versant 180",
    categoria: "digital_folha",
    rkw_centro_custo_id: "cc-dig",
    valor_equipamento: 100000,
    valor_residual: 4000,
    vida_util_meses: 60,
    horas_mes_referencia: 160, // (96000 / 9600) = R$ 10/h
    depreciacao_hora: 10,
    custo_hora_rkw_manual: null,
    custo_hora_rkw_efetivo: 0,
    custos_diretos_especificos_hora: 0,
    depreciacao_embutida_no_insumo: false,
  },
];

const FUNCIONARIOS: RkwFuncionarioRecord[] = [
  {
    id: "f-1",
    codigo: "F01",
    nome: "Carlos Operador",
    cargo: "Operador Digital",
    salario_bruto: 2000,
    encargos_clt_pct: 50, // +1000 = 3000
    vt_dia: 10,
    vr_dia: 15,
    dias_uteis_mes: 20, // +500 = 3500
    beneficios_extras_mensal: 500, // +500 = 4000 total
    cc1_id: "cc-dig",
    cc1_pct: 75, // R$ 3.000
    cc2_id: "cc-acb",
    cc2_pct: 25, // R$ 1.000
    cc3_id: null,
    cc3_pct: 0,
    observacoes: "",
    ativo: true,
  },
];

const IMOBILIZADO: RkwImobilizadoRecord[] = [
  {
    id: "imob-pc",
    codigo: "TI-01",
    nome: "Computador Arte + RIP",
    categoria: "informatica",
    centro_custo_id: "cc-dig",
    maquina_id: null,
    valor_reposicao: 6000,
    valor_residual: 0,
    vida_util_meses: 60, // R$ 100/mês
    depreciacao_mensal: 100,
    observacoes: "",
    ativo: true,
  },
  {
    id: "imob-xerox-dup",
    codigo: "MQ-01",
    nome: "Xerox Versant (Registro Patrimonial)",
    categoria: "equipamento",
    centro_custo_id: "cc-dig",
    maquina_id: "maq-laser", // vinculada à máquina — NÃO deve somar de novo!
    valor_reposicao: 100000,
    valor_residual: 4000,
    vida_util_meses: 60,
    depreciacao_mensal: 1600,
    observacoes: "",
    ativo: true,
  },
];

describe("Integração Completa RKW: Funcionários, Imobilizado, Cenários e Travas Anti-Duplicidade", () => {
  it("soma folha de funcionários rateada em múltiplos setores e ignora imobilizado já vinculado à máquina", () => {
    expect(calcularCustoMensalFuncionario(FUNCIONARIOS[0]!).total).toBe(4000);

    const totais = calcularTotaisOrigemRkw(CENTROS, DESPESAS, MAQUINAS, {
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: DEFAULT_RKW_INTEGRACAO,
    });

    expect(totais.despesasManuaisMensal).toBe(4000);
    expect(totais.folhaFuncionariosMensal).toBe(4000);
    expect(totais.depreciacaoImobilizadoMensal).toBe(100); // só o PC; Xerox duplicada foi ignorada!
    expect(totais.imobilizadoIgnoradoPorMaquinaQtd).toBe(1);
    expect(totais.totalMensalIntegrado).toBe(8100);

    const res = computeRkwState(CENTROS, DESPESAS, MAQUINAS, {
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: DEFAULT_RKW_INTEGRACAO,
    });

    const dig = res.centros.find((c) => c.id === "cc-dig")!;
    const acb = res.centros.find((c) => c.id === "cc-acb")!;
    // CC-DIG: 3000 (func 75%) + 100 (PC) direto + 2000 (50% aluguel) = 5100 / 100h = R$ 51,00/h
    expect(dig.custoDiretoMensal).toBe(3100);
    expect(dig.custoIndiretoRateado).toBe(2000);
    expect(dig.custoHoraBaseSetorReal).toBe(51);
    expect(dig.custoHoraBaseSetor).toBe(51);
    // CC-ACB: 1000 (func 25%) direto + 2000 (50% aluguel) = 3000 / 100h = R$ 30,00/h
    expect(acb.custoHoraBaseSetor).toBe(30);

    const maqRes = res.maquinas[0]!;
    // Base setor (51) + depreciação máquina (10) = 61/h
    expect(maqRes.depreciacaoHora).toBe(10);
    expect(maqRes.custoHoraRkwEfetivo).toBe(61);
  });

  it("aplica o cenário escolhido (Segurança +15% e Volume -10%) ao custo-hora publicado", () => {
    const seg = computeRkwState(CENTROS, DESPESAS, MAQUINAS, {
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: { ...DEFAULT_RKW_INTEGRACAO, cenario_ativo: "ms1", ms1_pct: 20 },
    });
    const digSeg = seg.centros.find((c) => c.id === "cc-dig")!;
    expect(digSeg.custoHoraBaseSetorReal).toBe(51);
    expect(digSeg.custoHoraBaseSetor).toBe(61.2); // 51 * 1.20
    expect(seg.maquinas[0]!.custoHoraRkwEfetivo).toBe(71.2); // 61.2 + 10 dep

    const vol = computeRkwState(CENTROS, DESPESAS, MAQUINAS, {
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: { ...DEFAULT_RKW_INTEGRACAO, cenario_ativo: "ms2", ms2_pct: -10 },
    });
    const digVol = vol.centros.find((c) => c.id === "cc-dig")!;
    expect(digVol.custoHoraBaseSetor).toBe(45.9); // 51 * 0.90
  });

  it("zera depreciação/hora no RKW e na Calculadora quando a depreciação já está embutida no clique ou m²", () => {
    const maqProtegida: RkwMaquinaRecord[] = [
      { ...MAQUINAS[0]!, depreciacao_embutida_no_insumo: true },
    ];
    const res = computeRkwState(CENTROS, DESPESAS, maqProtegida, {
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: DEFAULT_RKW_INTEGRACAO,
    });
    expect(res.maquinas[0]!.depreciacaoHora).toBe(0);
    expect(res.maquinas[0]!.depreciacaoSuprimidaPorInsumo).toBe(true);
    expect(res.maquinas[0]!.custoHoraRkwEfetivo).toBe(51); // só base setor, sem duplicar os R$ 10/h

    // Valida também applyCalculatedCostToMachine (laser e plotter)
    const machines = buildLocalMachinesFromCatalog(
      MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>,
    );
    const digital = machines.find((m) => m.categoria === "digital_folha")!;
    const plotter = machines.find((m) => m.categoria === "grande_formato")!;

    const laserIn = { ...(inferCostInputFromMachine(digital) as LaserCostInput), incluirDepreciacaoNoClique: true };
    const updatedLaser = applyCalculatedCostToMachine(digital, laserIn);
    expect(updatedLaser.depreciacao_hora).toBe(0);

    const plotterIn = { ...(inferCostInputFromMachine(plotter) as PlotterCostInput), incluirDepreciacaoNoM2: true };
    const updatedPlotter = applyCalculatedCostToMachine(plotter, plotterIn);
    expect(updatedPlotter.depreciacao_hora).toBe(0);
  });

  it("detecta alertas de duplicidade (Folha × Hora-Homem, Folha × Despesa Manual e proteções ativas)", () => {
    const despesasComFolhaManual: RkwDespesaRecord[] = [
      ...DESPESAS,
      {
        id: "d-sal-manual",
        centro_custo_id: "cc-dig",
        categoria: "Salários e Encargos",
        descricao: "Folha Operadores",
        valor_mensal: 3500,
        criterio_rateio: "direto_cc",
        ratear_entre_produtivos: false,
        ativo: true,
      },
    ];

    const alertas = detectarAlertasDuplicidadeRkw({
      centros: CENTROS,
      despesas: despesasComFolhaManual,
      maquinas: [{ ...MAQUINAS[0]!, depreciacao_embutida_no_insumo: true }],
      funcionarios: FUNCIONARIOS,
      imobilizado: IMOBILIZADO,
      integracao: DEFAULT_RKW_INTEGRACAO,
      custoHoraHomemPadrao: 35,
    });

    expect(alertas.some((a) => a.tipo === "folha_x_hora_homem" && a.acaoSugerida === "zerar_hora_homem")).toBe(true);
    expect(alertas.some((a) => a.tipo === "folha_x_despesa_manual")).toBe(true);
    expect(alertas.some((a) => a.tipo === "depreciacao_dupla")).toBe(true);
    expect(alertas.some((a) => a.tipo === "imobilizado_x_maquina")).toBe(true);

    // Ao zerar Hora-Homem, o alerta crítico some
    const alertasSemHoraHomem = detectarAlertasDuplicidadeRkw({
      centros: CENTROS,
      despesas: DESPESAS,
      maquinas: MAQUINAS,
      funcionarios: FUNCIONARIOS,
      imobilizado: [],
      integracao: DEFAULT_RKW_INTEGRACAO,
      custoHoraHomemPadrao: 0,
    });
    expect(alertasSemHoraHomem.some((a) => a.tipo === "folha_x_hora_homem")).toBe(false);
    expect(alertasSemHoraHomem.some((a) => a.tipo === "folha_x_despesa_manual")).toBe(false);
  });
});
