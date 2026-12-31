import {
  buildDefaultSpeedProfiles,
  calcularDepreciacaoHora,
  resolveMachineFamily,
} from "@/lib/metrikgraf/catalog/categories";
import { getMachineDensityModes } from "@/lib/metrikgraf/orcamentos/calculator";
import type { MachineDensityMode } from "@/lib/metrikgraf/validators/cadastros";
import type { MachineRecord } from "./defaults";

export type MachineCostKind = "laser_digital" | "plotter_grande_formato";

export interface LaserWearPart {
  id: string;
  nome: string;
  custoBrl: number;
  vidaUtilPaginasA4: number;
  aplicaPb: boolean;
  aplicaColor: boolean;
}

export interface PlotterWearPart {
  id: string;
  nome: string;
  quantidade: number;
  custoUnitarioBrl: number;
  modoVidaUtil: "m2" | "meses";
  vidaUtilValor: number;
}

export interface LaserCostInput {
  kind: "laser_digital";
  presetId?: string | null;
  modeloReferencia: string;
  paginasA4Mes: number;
  velocidadeA4Hora: number;
  precoTonerPretoBrl: number;
  rendimentoTonerPreto5Pct: number;
  precoKitTonerCmyBrl: number;
  rendimentoTonerCmy5Pct: number;
  perdaSetupCalibracaoPct: number;
  fatorA3SobreA4Pecas: number;
  fatorA3SobreA4Toner: number;
  coberturaPbPct: number;
  coberturaCorLevePct: number;
  coberturaCorMediaPct: number;
  coberturaCorPesadaPct: number;
  coberturaCorChapadoPct: number;
  consumoKwOperacao: number;
  tarifaKwhBrl: number;
  valorEquipamentoBrl: number;
  valorResidualBrl: number;
  vidaUtilMeses: number;
  manutencaoPreventivaMesBrl: number;
  incluirDepreciacaoNoClique: boolean;
  pecas: LaserWearPart[];
}

export interface PlotterCostInput {
  kind: "plotter_grande_formato";
  presetId?: string | null;
  modeloReferencia: string;
  tecnologiaTinta: string;
  metrosQuadradosMes: number;
  precoTintaCmykLitroBrl: number;
  mlPorM2Producao: number;
  mlPorM2Qualidade: number;
  mlPorM2Alta: number;
  velocidadeM2hProducao: number;
  velocidadeM2hQualidade: number;
  velocidadeM2hAlta: number;
  perdaPurgaLimpezaPct: number;
  solucaoLimpezaMesBrl: number;
  usaTintaBranca: boolean;
  precoTintaBrancaLitroBrl: number;
  mlBrancoPorM2: number;
  consumoKwOperacao: number;
  tarifaKwhBrl: number;
  valorEquipamentoBrl: number;
  valorResidualBrl: number;
  vidaUtilMeses: number;
  manutencaoPreventivaMesBrl: number;
  incluirDepreciacaoNoM2: boolean;
  pecas: PlotterWearPart[];
}

export type MachineCostCalculatorInput = LaserCostInput | PlotterCostInput;

export interface LaserCoverageBreakdown {
  id: "pb" | "cor_traco" | "cor_media" | "cor_pesada" | "cor_chapado";
  label: string;
  coberturaPct: number;
  tonerA4Brl: number;
  pecasA4Brl: number;
  energiaA4Brl: number;
  depreciacaoA4Brl: number;
  totalA4Brl: number;
  totalA3Brl: number;
}

export interface LaserCostResult {
  kind: "laser_digital";
  pecasPbPorA4Brl: number;
  pecasCorPorA4Brl: number;
  energiaPorA4Brl: number;
  depreciacaoPorA4Brl: number;
  depreciacaoHoraBrl: number;
  manutencaoPorA4Brl: number;
  faixas: LaserCoverageBreakdown[];
  custoMensalEstimadoBrl: number;
}

export interface PlotterModeBreakdown {
  id: "4p" | "6p" | "8p";
  label: string;
  mlPorM2Nominal: number;
  mlPorM2ComPurga: number;
  velocidadeM2h: number;
  tintaM2Brl: number;
  limpezaM2Brl: number;
  cabecasEPecasM2Brl: number;
  energiaM2Brl: number;
  depreciacaoM2Brl: number;
  totalM2Brl: number;
  adicionalBrancoM2Brl: number;
  rendimentoEfetivoM2PorLitro: number;
}

export interface PlotterWearPartDetail {
  id: string;
  nome: string;
  custoTotalTrocaBrl: number;
  vidaUtilM2Equivalente: number;
  custoPorM2Brl: number;
}

export interface PlotterCostResult {
  kind: "plotter_grande_formato";
  limpezaM2Brl: number;
  manutencaoPreventivaM2Brl: number;
  cabecasEPecasM2Brl: number;
  depreciacaoM2Brl: number;
  depreciacaoHoraBrl: number;
  adicionalBrancoM2Brl: number;
  modos: PlotterModeBreakdown[];
  detalhePecas: PlotterWearPartDetail[];
  custoMensalInsumosPecasBrl: number;
}

export interface MachineCostPreset {
  id: string;
  kind: MachineCostKind;
  nome: string;
  subtitulo: string;
  input: MachineCostCalculatorInput;
}

function round4(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export const MACHINE_COST_PRESETS: MachineCostPreset[] = [
  {
    id: "konica_accuriopress_c3070",
    kind: "laser_digital",
    nome: "Konica Minolta AccurioPress (C3070 / C4070 / C2060)",
    subtitulo: "Produção gráfica CMYK · toner alta capacidade + DU/DV + fusor",
    input: {
      kind: "laser_digital",
      presetId: "konica_accuriopress_c3070",
      modeloReferencia: "Konica Minolta AccurioPress C3070 / C4070",
      paginasA4Mes: 35000,
      velocidadeA4Hora: 4200,
      precoTonerPretoBrl: 690,
      rendimentoTonerPreto5Pct: 66500,
      precoKitTonerCmyBrl: 2370,
      rendimentoTonerCmy5Pct: 60000,
      perdaSetupCalibracaoPct: 4,
      fatorA3SobreA4Pecas: 1.8,
      fatorA3SobreA4Toner: 2.0,
      coberturaPbPct: 8,
      coberturaCorLevePct: 12,
      coberturaCorMediaPct: 28,
      coberturaCorPesadaPct: 55,
      coberturaCorChapadoPct: 85,
      consumoKwOperacao: 2.6,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 165000,
      valorResidualBrl: 35000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 450,
      incluirDepreciacaoNoClique: false,
      pecas: [
        { id: "cil_k", nome: "Cilindro / Unidade Imagem Preto (DU)", custoBrl: 3600, vidaUtilPaginasA4: 180000, aplicaPb: true, aplicaColor: true },
        { id: "cil_cmy", nome: "Cilindros / Unidades Imagem CMY (3 cores)", custoBrl: 10800, vidaUtilPaginasA4: 150000, aplicaPb: false, aplicaColor: true },
        { id: "rev_4", nome: "Revelador (Developer K + CMY)", custoBrl: 3800, vidaUtilPaginasA4: 300000, aplicaPb: true, aplicaColor: true },
        { id: "fusor", nome: "Kit Fusor (Belt Fusão + Rolo Pressão + Limpeza)", custoBrl: 4200, vidaUtilPaginasA4: 300000, aplicaPb: true, aplicaColor: true },
        { id: "itb", nome: "Correia de Transferência (ITB) + 2ª Transf.", custoBrl: 2600, vidaUtilPaginasA4: 250000, aplicaPb: true, aplicaColor: true },
        { id: "roletes", nome: "Roletes Alimentação / Waste Toner", custoBrl: 750, vidaUtilPaginasA4: 120000, aplicaPb: true, aplicaColor: true },
      ],
    },
  },
  {
    id: "xerox_versant_180",
    kind: "laser_digital",
    nome: "Xerox Versant (180 / 280 Press)",
    subtitulo: "Produção gráfica CMYK · toner + cilindros OPC + ITB + módulo fusor",
    input: {
      kind: "laser_digital",
      presetId: "xerox_versant_180",
      modeloReferencia: "Xerox Versant 180 Press",
      paginasA4Mes: 30000,
      velocidadeA4Hora: 4800,
      precoTonerPretoBrl: 640,
      rendimentoTonerPreto5Pct: 45000,
      precoKitTonerCmyBrl: 2100,
      rendimentoTonerCmy5Pct: 38000,
      perdaSetupCalibracaoPct: 4,
      fatorA3SobreA4Pecas: 1.8,
      fatorA3SobreA4Toner: 2.0,
      coberturaPbPct: 8,
      coberturaCorLevePct: 12,
      coberturaCorMediaPct: 28,
      coberturaCorPesadaPct: 55,
      coberturaCorChapadoPct: 85,
      consumoKwOperacao: 2.8,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 145000,
      valorResidualBrl: 30000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 500,
      incluirDepreciacaoNoClique: false,
      pecas: [
        { id: "cil_k", nome: "Cartucho Cilindro / Tambor Preto", custoBrl: 1250, vidaUtilPaginasA4: 110000, aplicaPb: true, aplicaColor: true },
        { id: "cil_cmy", nome: "Cilindros CMY (3 unidades)", custoBrl: 3750, vidaUtilPaginasA4: 95000, aplicaPb: false, aplicaColor: true },
        { id: "fusor", nome: "Conjunto / Kit Reforma Fusor", custoBrl: 4800, vidaUtilPaginasA4: 250000, aplicaPb: true, aplicaColor: true },
        { id: "itb", nome: "Correia de Transferência (IBT Belt)", custoBrl: 1850, vidaUtilPaginasA4: 180000, aplicaPb: true, aplicaColor: true },
        { id: "corotron", nome: "Corotron / Roletes / Caixa Resíduo", custoBrl: 900, vidaUtilPaginasA4: 100000, aplicaPb: true, aplicaColor: true },
      ],
    },
  },
  {
    id: "laser_corporativa_a3",
    kind: "laser_digital",
    nome: "Laser A3 Médio Porte (Bizhub C258 / C368 / Ricoh)",
    subtitulo: "Gráfica rápida / escritório A3 · kit toner + peças compatíveis/OEM",
    input: {
      kind: "laser_digital",
      presetId: "laser_corporativa_a3",
      modeloReferencia: "Multifuncional Laser A3 Média",
      paginasA4Mes: 12000,
      velocidadeA4Hora: 2100,
      precoTonerPretoBrl: 320,
      rendimentoTonerPreto5Pct: 28000,
      precoKitTonerCmyBrl: 1120,
      rendimentoTonerCmy5Pct: 25000,
      perdaSetupCalibracaoPct: 3,
      fatorA3SobreA4Pecas: 1.75,
      fatorA3SobreA4Toner: 2.0,
      coberturaPbPct: 8,
      coberturaCorLevePct: 12,
      coberturaCorMediaPct: 25,
      coberturaCorPesadaPct: 50,
      coberturaCorChapadoPct: 80,
      consumoKwOperacao: 1.5,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 38000,
      valorResidualBrl: 8000,
      vidaUtilMeses: 48,
      manutencaoPreventivaMesBrl: 220,
      incluirDepreciacaoNoClique: false,
      pecas: [
        { id: "cil_4", nome: "Jogo 4 Cilindros OPC + Lâminas", custoBrl: 1200, vidaUtilPaginasA4: 75000, aplicaPb: true, aplicaColor: true },
        { id: "rev_4", nome: "Jogo Reveladores (4 cores)", custoBrl: 1000, vidaUtilPaginasA4: 200000, aplicaPb: true, aplicaColor: true },
        { id: "itb", nome: "Belt de Transferência (ITB)", custoBrl: 1050, vidaUtilPaginasA4: 150000, aplicaPb: true, aplicaColor: true },
        { id: "fusor", nome: "Película / Kit Fusor Completo", custoBrl: 1350, vidaUtilPaginasA4: 200000, aplicaPb: true, aplicaColor: true },
      ],
    },
  },
  {
    id: "plotter_eco_i3200",
    kind: "plotter_grande_formato",
    nome: "Plotter Eco-Solvente Epson i3200 / DX5 (1,60m – 1,80m)",
    subtitulo: "Comunicação visual lonas/adesivos · cabeça i3200 + dampers + cap + wiper",
    input: {
      kind: "plotter_grande_formato",
      presetId: "plotter_eco_i3200",
      modeloReferencia: "Plotter Eco-Solvente i3200 (1,60m)",
      tecnologiaTinta: "Eco-Solvente",
      metrosQuadradosMes: 700,
      precoTintaCmykLitroBrl: 185,
      mlPorM2Producao: 8.5,
      mlPorM2Qualidade: 11.5,
      mlPorM2Alta: 15.0,
      velocidadeM2hProducao: 26,
      velocidadeM2hQualidade: 16,
      velocidadeM2hAlta: 10,
      perdaPurgaLimpezaPct: 10,
      solucaoLimpezaMesBrl: 95,
      usaTintaBranca: false,
      precoTintaBrancaLitroBrl: 0,
      mlBrancoPorM2: 0,
      consumoKwOperacao: 2.2,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 65000,
      valorResidualBrl: 15000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 250,
      incluirDepreciacaoNoM2: false,
      pecas: [
        { id: "cabeca", nome: "Cabeça de Impressão i3200-E1", quantidade: 1, custoUnitarioBrl: 10200, modoVidaUtil: "m2", vidaUtilValor: 14000 },
        { id: "dampers", nome: "Kit Dampers (8 unid.)", quantidade: 1, custoUnitarioBrl: 140, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "captop", nome: "Cap Top / Estação Limpeza", quantidade: 1, custoUnitarioBrl: 130, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "wiper", nome: "Wiper (Lâmina de Limpeza)", quantidade: 1, custoUnitarioBrl: 55, modoVidaUtil: "meses", vidaUtilValor: 4 },
        { id: "bomba_filtros", nome: "Bomba / Filtros / Fita Encoder", quantidade: 1, custoUnitarioBrl: 220, modoVidaUtil: "meses", vidaUtilValor: 12 },
      ],
    },
  },
  {
    id: "plotter_eco_mimaki_cjv150",
    kind: "plotter_grande_formato",
    nome: "Plotter Eco-Solvente Mimaki CJV150 / JV150 (1,60m)",
    subtitulo: "Tinta OEM/homologada + cabeça DX7 + peças periódicas Mimaki",
    input: {
      kind: "plotter_grande_formato",
      presetId: "plotter_eco_mimaki_cjv150",
      modeloReferencia: "Mimaki CJV150-160",
      tecnologiaTinta: "Eco-Solvente",
      metrosQuadradosMes: 600,
      precoTintaCmykLitroBrl: 340,
      mlPorM2Producao: 9.0,
      mlPorM2Qualidade: 12.0,
      mlPorM2Alta: 15.5,
      velocidadeM2hProducao: 20,
      velocidadeM2hQualidade: 12,
      velocidadeM2hAlta: 8,
      perdaPurgaLimpezaPct: 10,
      solucaoLimpezaMesBrl: 140,
      usaTintaBranca: false,
      precoTintaBrancaLitroBrl: 0,
      mlBrancoPorM2: 0,
      consumoKwOperacao: 1.9,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 78000,
      valorResidualBrl: 20000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 280,
      incluirDepreciacaoNoM2: false,
      pecas: [
        { id: "cabeca", nome: "Cabeça Mimaki DX7 / Conector Verde", quantidade: 1, custoUnitarioBrl: 10800, modoVidaUtil: "m2", vidaUtilValor: 12000 },
        { id: "dampers", nome: "Jogo Dampers Originais (4/8 unid.)", quantidade: 1, custoUnitarioBrl: 320, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "captop", nome: "Cap Top Original", quantidade: 1, custoUnitarioBrl: 240, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "wiper", nome: "Kit Wiper Original", quantidade: 1, custoUnitarioBrl: 95, modoVidaUtil: "meses", vidaUtilValor: 4 },
        { id: "lamina_corte", nome: "Lâmina Print & Cut + Teflon", quantidade: 1, custoUnitarioBrl: 120, modoVidaUtil: "meses", vidaUtilValor: 3 },
      ],
    },
  },
  {
    id: "plotter_uv_led",
    kind: "plotter_grande_formato",
    nome: "Plotter UV LED (Rolo / Mesa Flatbed · CMYK + Branco)",
    subtitulo: "Impressão direta em rígidos/adesivos · cabeças UV + lâmpadas LED + filtros",
    input: {
      kind: "plotter_grande_formato",
      presetId: "plotter_uv_led",
      modeloReferencia: "Plotter UV LED Híbrida / Flatbed",
      tecnologiaTinta: "UV LED",
      metrosQuadradosMes: 500,
      precoTintaCmykLitroBrl: 390,
      mlPorM2Producao: 9.5,
      mlPorM2Qualidade: 13.0,
      mlPorM2Alta: 17.0,
      velocidadeM2hProducao: 18,
      velocidadeM2hQualidade: 11,
      velocidadeM2hAlta: 7,
      perdaPurgaLimpezaPct: 12,
      solucaoLimpezaMesBrl: 160,
      usaTintaBranca: true,
      precoTintaBrancaLitroBrl: 450,
      mlBrancoPorM2: 11,
      consumoKwOperacao: 3.4,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 140000,
      valorResidualBrl: 30000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 450,
      incluirDepreciacaoNoM2: false,
      pecas: [
        { id: "cabeca", nome: "Cabeças UV (CMYK + Branco)", quantidade: 2, custoUnitarioBrl: 11500, modoVidaUtil: "m2", vidaUtilValor: 13000 },
        { id: "filtros", nome: "Filtros UV + Dampers + Subtanque", quantidade: 1, custoUnitarioBrl: 480, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "cap_wiper", nome: "Cap / Wiper / Espuma Limpeza UV", quantidade: 1, custoUnitarioBrl: 260, modoVidaUtil: "meses", vidaUtilValor: 4 },
        { id: "lamp_uv", nome: "Módulo LED UV / Vidro Proteção", quantidade: 1, custoUnitarioBrl: 3200, modoVidaUtil: "meses", vidaUtilValor: 24 },
      ],
    },
  },
  {
    id: "plotter_sublimatica_i3200",
    kind: "plotter_grande_formato",
    nome: "Plotter Sublimática Alta Velocidade (i3200 · 1,60m)",
    subtitulo: "Tecidos / brindes · tinta sublimática econômica + manutenção leve",
    input: {
      kind: "plotter_grande_formato",
      presetId: "plotter_sublimatica_i3200",
      modeloReferencia: "Plotter Sublimática i3200",
      tecnologiaTinta: "Sublimação",
      metrosQuadradosMes: 1200,
      precoTintaCmykLitroBrl: 115,
      mlPorM2Producao: 7.5,
      mlPorM2Qualidade: 10.0,
      mlPorM2Alta: 13.0,
      velocidadeM2hProducao: 42,
      velocidadeM2hQualidade: 26,
      velocidadeM2hAlta: 16,
      perdaPurgaLimpezaPct: 7,
      solucaoLimpezaMesBrl: 60,
      usaTintaBranca: false,
      precoTintaBrancaLitroBrl: 0,
      mlBrancoPorM2: 0,
      consumoKwOperacao: 1.6,
      tarifaKwhBrl: 0.95,
      valorEquipamentoBrl: 52000,
      valorResidualBrl: 12000,
      vidaUtilMeses: 60,
      manutencaoPreventivaMesBrl: 180,
      incluirDepreciacaoNoM2: false,
      pecas: [
        { id: "cabeca", nome: "Cabeça Epson i3200-A1", quantidade: 1, custoUnitarioBrl: 9200, modoVidaUtil: "m2", vidaUtilValor: 22000 },
        { id: "dampers", nome: "Kit Dampers", quantidade: 1, custoUnitarioBrl: 120, modoVidaUtil: "meses", vidaUtilValor: 6 },
        { id: "cap_wiper", nome: "Cap Top + Wiper", quantidade: 1, custoUnitarioBrl: 145, modoVidaUtil: "meses", vidaUtilValor: 5 },
      ],
    },
  },
];

export function calculateLaserMachineCost(input: LaserCostInput): LaserCostResult {
  const pagMes = Math.max(100, input.paginasA4Mes);
  const velA4h = Math.max(100, input.velocidadeA4Hora);
  const fatorPerda = 1 + Math.max(0, input.perdaSetupCalibracaoPct) / 100;

  let pecasPbPorA4 = 0;
  let pecasCorPorA4 = 0;
  for (const p of input.pecas) {
    const custoUnit = p.vidaUtilPaginasA4 > 0 ? p.custoBrl / p.vidaUtilPaginasA4 : 0;
    if (p.aplicaPb) pecasPbPorA4 += custoUnit;
    if (p.aplicaColor) pecasCorPorA4 += custoUnit;
  }

  const manutPorA4 = Math.max(0, input.manutencaoPreventivaMesBrl) / pagMes;
  pecasPbPorA4 += manutPorA4;
  pecasCorPorA4 += manutPorA4;

  const energiaPorA4 = (Math.max(0, input.consumoKwOperacao) * Math.max(0, input.tarifaKwhBrl)) / velA4h;

  const vidaMeses = Math.max(1, input.vidaUtilMeses);
  const depMensal = Math.max(0, input.valorEquipamentoBrl - input.valorResidualBrl) / vidaMeses;
  const depPorA4 = depMensal / pagMes;
  const horasMesEquiv = Math.max(1, pagMes / velA4h);
  const depHora = depMensal / horasMesEquiv;

  const tonerKPor1Pct =
    input.rendimentoTonerPreto5Pct > 0
      ? input.precoTonerPretoBrl / input.rendimentoTonerPreto5Pct / 5
      : 0;
  const tonerCmyPor1Pct =
    input.rendimentoTonerCmy5Pct > 0
      ? input.precoKitTonerCmyBrl / input.rendimentoTonerCmy5Pct / 5
      : 0;

  const buildFaixa = (
    id: LaserCoverageBreakdown["id"],
    label: string,
    coberturaPct: number,
    isColor: boolean,
  ): LaserCoverageBreakdown => {
    // Em impressão CMYK gráfica, parte da cobertura (~25%) usa Preto (K) e ~75% divide entre CMY
    const tonerBaseA4 = isColor
      ? (tonerKPor1Pct * (coberturaPct * 0.28) + tonerCmyPor1Pct * (coberturaPct * 0.72)) * fatorPerda
      : tonerKPor1Pct * coberturaPct * fatorPerda;
    const pecasA4 = isColor ? pecasCorPorA4 : pecasPbPorA4;
    const depExtra = input.incluirDepreciacaoNoClique ? depPorA4 : 0;
    const totalA4 = tonerBaseA4 + pecasA4 + energiaPorA4 + depExtra;
    const totalA3 =
      tonerBaseA4 * Math.max(1, input.fatorA3SobreA4Toner) +
      (pecasA4 + energiaPorA4 + depExtra) * Math.max(1, input.fatorA3SobreA4Pecas);

    return {
      id,
      label,
      coberturaPct,
      tonerA4Brl: round4(tonerBaseA4),
      pecasA4Brl: round4(pecasA4),
      energiaA4Brl: round4(energiaPorA4),
      depreciacaoA4Brl: round4(depPorA4),
      totalA4Brl: round4(totalA4),
      totalA3Brl: round4(totalA3),
    };
  };

  const faixas: LaserCoverageBreakdown[] = [
    buildFaixa("pb", "P&B (Texto / Baixa)", input.coberturaPbPct, false),
    buildFaixa("cor_traco", "Cor Leve / Traço", input.coberturaCorLevePct, true),
    buildFaixa("cor_media", "Cor Média (Comercial)", input.coberturaCorMediaPct, true),
    buildFaixa("cor_pesada", "Cor Pesada (Fotográfica)", input.coberturaCorPesadaPct, true),
    buildFaixa("cor_chapado", "Cor Chapado (Cobertura Alta)", input.coberturaCorChapadoPct, true),
  ];

  const faixaMedia = faixas[2]!;
  return {
    kind: "laser_digital",
    pecasPbPorA4Brl: round4(pecasPbPorA4),
    pecasCorPorA4Brl: round4(pecasCorPorA4),
    energiaPorA4Brl: round4(energiaPorA4),
    depreciacaoPorA4Brl: round4(depPorA4),
    depreciacaoHoraBrl: round2(depHora),
    manutencaoPorA4Brl: round4(manutPorA4),
    faixas,
    custoMensalEstimadoBrl: round2(faixaMedia.totalA4Brl * pagMes),
  };
}

export function calculatePlotterMachineCost(input: PlotterCostInput): PlotterCostResult {
  const m2Mes = Math.max(10, input.metrosQuadradosMes);
  const fatorPurga = 1 + Math.max(0, input.perdaPurgaLimpezaPct) / 100;
  const custoPorMlCmyk = Math.max(0, input.precoTintaCmykLitroBrl) / 1000;
  const limpezaM2Brl = Math.max(0, input.solucaoLimpezaMesBrl) / m2Mes;
  const manutPreventivaM2Brl = Math.max(0, input.manutencaoPreventivaMesBrl) / m2Mes;

  const detalhePecas: PlotterWearPartDetail[] = input.pecas.map((p) => {
    const custoTotalTrocaBrl = Math.max(1, p.quantidade) * Math.max(0, p.custoUnitarioBrl);
    const vidaM2 =
      p.modoVidaUtil === "m2"
        ? Math.max(10, p.vidaUtilValor)
        : Math.max(0.5, p.vidaUtilValor) * m2Mes;
    return {
      id: p.id,
      nome: p.nome,
      custoTotalTrocaBrl: round2(custoTotalTrocaBrl),
      vidaUtilM2Equivalente: round2(vidaM2),
      custoPorM2Brl: round4(custoTotalTrocaBrl / vidaM2),
    };
  });

  const cabecasEPecasM2Brl =
    detalhePecas.reduce((acc, p) => acc + p.custoPorM2Brl, 0) + manutPreventivaM2Brl;

  const vidaMeses = Math.max(1, input.vidaUtilMeses);
  const depMensal = Math.max(0, input.valorEquipamentoBrl - input.valorResidualBrl) / vidaMeses;
  const depM2Brl = depMensal / m2Mes;
  const horasMesEquiv = Math.max(1, m2Mes / Math.max(1, input.velocidadeM2hQualidade));
  const depHoraBrl = depMensal / horasMesEquiv;

  const adicionalBrancoM2Brl = input.usaTintaBranca
    ? (Math.max(0, input.precoTintaBrancaLitroBrl) / 1000) *
      Math.max(0, input.mlBrancoPorM2) *
      fatorPurga
    : 0;

  const buildModo = (
    id: PlotterModeBreakdown["id"],
    label: string,
    mlM2: number,
    velM2h: number,
  ): PlotterModeBreakdown => {
    const mlComPurga = Math.max(0.5, mlM2) * fatorPurga;
    const tintaM2 = mlComPurga * custoPorMlCmyk;
    const energiaM2 =
      (Math.max(0, input.consumoKwOperacao) * Math.max(0, input.tarifaKwhBrl)) /
      Math.max(0.5, velM2h);
    const depExtra = input.incluirDepreciacaoNoM2 ? depM2Brl : 0;
    const totalM2 = tintaM2 + limpezaM2Brl + cabecasEPecasM2Brl + energiaM2 + depExtra;
    const rendimentoEfetivo = 1000 / Math.max(0.1, mlComPurga);

    return {
      id,
      label,
      mlPorM2Nominal: mlM2,
      mlPorM2ComPurga: round2(mlComPurga),
      velocidadeM2h: velM2h,
      tintaM2Brl: round4(tintaM2),
      limpezaM2Brl: round4(limpezaM2Brl),
      cabecasEPecasM2Brl: round4(cabecasEPecasM2Brl),
      energiaM2Brl: round4(energiaM2),
      depreciacaoM2Brl: round4(depM2Brl),
      totalM2Brl: round4(totalM2),
      adicionalBrancoM2Brl: round4(adicionalBrancoM2Brl),
      rendimentoEfetivoM2PorLitro: round2(rendimentoEfetivo),
    };
  };

  const modos: PlotterModeBreakdown[] = [
    buildModo("4p", "4 Passadas (Produção)", input.mlPorM2Producao, input.velocidadeM2hProducao),
    buildModo("6p", "6 Passadas (Qualidade)", input.mlPorM2Qualidade, input.velocidadeM2hQualidade),
    buildModo("8p", "8 Passadas (Alta Densidade)", input.mlPorM2Alta, input.velocidadeM2hAlta),
  ];

  const modoRef = modos[1]!;
  return {
    kind: "plotter_grande_formato",
    limpezaM2Brl: round4(limpezaM2Brl),
    manutencaoPreventivaM2Brl: round4(manutPreventivaM2Brl),
    cabecasEPecasM2Brl: round4(cabecasEPecasM2Brl),
    depreciacaoM2Brl: round4(depM2Brl),
    depreciacaoHoraBrl: round2(depHoraBrl),
    adicionalBrancoM2Brl: round4(adicionalBrancoM2Brl),
    modos,
    detalhePecas,
    custoMensalInsumosPecasBrl: round2(modoRef.totalM2Brl * m2Mes),
  };
}

export function inferCostInputFromMachine(machine: MachineRecord | null): MachineCostCalculatorInput {
  if (!machine) {
    return structuredClone(MACHINE_COST_PRESETS[3]!.input);
  }
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const saved = params.calculadora_custo_json as MachineCostCalculatorInput | undefined;
  const familia = resolveMachineFamily(machine.categoria);

  if (saved && (saved.kind === "laser_digital" || saved.kind === "plotter_grande_formato")) {
    return structuredClone(saved);
  }

  if (familia === "digital_folha") {
    const basePreset = structuredClone(
      (machine.nome.toLowerCase().includes("xerox") || machine.nome.toLowerCase().includes("versant")
        ? MACHINE_COST_PRESETS[1]
        : MACHINE_COST_PRESETS[0])!.input,
    ) as LaserCostInput;
    if (machine.valor_equipamento > 0) basePreset.valorEquipamentoBrl = machine.valor_equipamento;
    if (machine.valor_residual > 0) basePreset.valorResidualBrl = machine.valor_residual;
    if (machine.vida_util_meses > 0) basePreset.vidaUtilMeses = machine.vida_util_meses;
    if (machine.consumo_kwh > 0) basePreset.consumoKwOperacao = machine.consumo_kwh;
    basePreset.modeloReferencia = machine.nome;
    return basePreset;
  }

  const tipoTinta = String(params.tipo_tinta ?? "").toLowerCase();
  const basePlotter = structuredClone(
    (tipoTinta.includes("uv")
      ? MACHINE_COST_PRESETS[5]
      : tipoTinta.includes("sublim")
        ? MACHINE_COST_PRESETS[6]
        : machine.nome.toLowerCase().includes("mimaki")
          ? MACHINE_COST_PRESETS[4]
          : MACHINE_COST_PRESETS[3])!.input,
  ) as PlotterCostInput;
  if (machine.valor_equipamento > 0) basePlotter.valorEquipamentoBrl = machine.valor_equipamento;
  if (machine.valor_residual > 0) basePlotter.valorResidualBrl = machine.valor_residual;
  if (machine.vida_util_meses > 0) basePlotter.vidaUtilMeses = machine.vida_util_meses;
  if (machine.consumo_kwh > 0) basePlotter.consumoKwOperacao = machine.consumo_kwh;
  basePlotter.modeloReferencia = machine.nome;
  return basePlotter;
}

export function applyCalculatedCostToMachine(
  machine: MachineRecord,
  input: MachineCostCalculatorInput,
): MachineRecord {
  const existingInsumo = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;
  const existingParams = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const existingModes = getMachineDensityModes(machine);

  if (input.kind === "laser_digital") {
    const res = calculateLaserMachineCost(input);
    const fPb = res.faixas.find((f) => f.id === "pb")!;
    const fLeve = res.faixas.find((f) => f.id === "cor_traco")!;
    const fMedia = res.faixas.find((f) => f.id === "cor_media")!;
    const fPesada = res.faixas.find((f) => f.id === "cor_pesada")!;
    const fChap = res.faixas.find((f) => f.id === "cor_chapado")!;

    const baseClique = String(existingParams.base_clique ?? "folha_maquina");
    const usaA3ComoFolhaMaquina = baseClique !== "equivalente_a4";
    const pickPrice = (f: LaserCoverageBreakdown) =>
      round2(usaA3ComoFolhaMaquina ? f.totalA3Brl : f.totalA4Brl);

    const nextInsumo: Record<string, unknown> = {
      ...existingInsumo,
      tipo: "clique_digital",
      pb: pickPrice(fPb),
      cor_traco: pickPrice(fLeve),
      cor_media: pickPrice(fMedia),
      cor_pesada: pickPrice(fPesada),
      cor_chapado: pickPrice(fChap),
      click_a4_pb: round2(fPb.totalA4Brl),
      click_a3_pb: round2(fPb.totalA3Brl),
      click_a4_color: round2(fMedia.totalA4Brl),
      click_a3_color: round2(fMedia.totalA3Brl),
    };

    const upsertMode = (
      id: string,
      label: string,
      f: LaserCoverageBreakdown,
      vtb: number[],
    ): MachineDensityMode => {
      const prev = existingModes.find((m) => m.id === id);
      return {
        ...prev,
        id,
        label: prev?.label || label,
        custo_unitario: pickPrice(f),
        unidade: "clq",
        velocidade_nominal: prev?.velocidade_nominal ?? machine.velocidade_nominal,
        vtb,
      };
    };

    const nextModes: MachineDensityMode[] = [
      upsertMode("leve", "Leve (Traço / Texto)", fLeve, [
        round2(fPb.totalA4Brl * 0.7),
        round2(fPb.totalA3Brl * 0.7),
        round2(fPb.totalA3Brl * 0.9),
        round2(fLeve.totalA4Brl),
        round2(fLeve.totalA3Brl),
        round2(fLeve.totalA3Brl * 1.25),
      ]),
      upsertMode("media", "Média (Comercial)", fMedia, [
        round2(fPb.totalA4Brl),
        round2(fPb.totalA3Brl),
        round2(fPb.totalA3Brl * 1.25),
        round2(fMedia.totalA4Brl),
        round2(fMedia.totalA3Brl),
        round2(fMedia.totalA3Brl * 1.25),
      ]),
      upsertMode("hq", "HQ / Pesada", fPesada, [
        round2(fPb.totalA4Brl * 1.25),
        round2(fPb.totalA3Brl * 1.25),
        round2(fPb.totalA3Brl * 1.55),
        round2(fPesada.totalA4Brl),
        round2(fPesada.totalA3Brl),
        round2(fChap.totalA3Brl),
      ]),
    ];

    const depHora = input.incluirDepreciacaoNoClique
      ? 0
      : calcularDepreciacaoHora(
          input.valorEquipamentoBrl,
          input.valorResidualBrl,
          input.vidaUtilMeses,
          machine.horas_mes_referencia || 160,
        );

    return {
      ...machine,
      consumo_kwh: input.consumoKwOperacao,
      valor_equipamento: input.valorEquipamentoBrl,
      valor_residual: input.valorResidualBrl,
      vida_util_meses: input.vidaUtilMeses,
      depreciacao_hora: depHora,
      custo_insumo_json: nextInsumo,
      modos_impressao_json: nextModes,
      parametros_especificos_json: {
        ...existingParams,
        calculadora_custo_json: input,
      },
    };
  }

  // plotter_grande_formato
  const res = calculatePlotterMachineCost(input);
  const m4 = res.modos.find((m) => m.id === "4p")!;
  const m6 = res.modos.find((m) => m.id === "6p")!;
  const m8 = res.modos.find((m) => m.id === "8p")!;

  const nextInsumo: Record<string, unknown> = {
    ...existingInsumo,
    tipo: "tinta_m2",
    preco_litro: input.precoTintaCmykLitroBrl,
    rendimento_m2_l: m6.rendimentoEfetivoM2PorLitro,
    custo_tinta_m2: round2(m6.totalM2Brl),
    custo_m2_medio: round2(m6.totalM2Brl),
    adicional_branco_m2: round2(res.adicionalBrancoM2Brl),
  };

  const nextModes: MachineDensityMode[] = res.modos.map((m) => {
    const prev = existingModes.find((em) => em.id === m.id);
    return {
      ...prev,
      id: m.id,
      label: prev?.label || m.label,
      custo_unitario: round2(m.totalM2Brl),
      unidade: "m2",
      velocidade_nominal: m.velocidadeM2h,
      rendimento_m2_l: m.rendimentoEfetivoM2PorLitro,
    };
  });

  const nextSpeedProfiles = buildDefaultSpeedProfiles({
    familia: "grande_formato",
    velocidadeNominal: m6.velocidadeM2h,
    unidadeVelocidade: machine.unidade_velocidade || "m2/h",
  });

  const depHora = input.incluirDepreciacaoNoM2
    ? 0
    : calcularDepreciacaoHora(
        input.valorEquipamentoBrl,
        input.valorResidualBrl,
        input.vidaUtilMeses,
        machine.horas_mes_referencia || 160,
      );

  return {
    ...machine,
    velocidade_nominal: m4.velocidadeM2h,
    consumo_kwh: input.consumoKwOperacao,
    valor_equipamento: input.valorEquipamentoBrl,
    valor_residual: input.valorResidualBrl,
    vida_util_meses: input.vidaUtilMeses,
    depreciacao_hora: depHora,
    custo_insumo_json: nextInsumo,
    modos_impressao_json: nextModes,
    perfis_velocidade_json: nextSpeedProfiles,
    parametros_especificos_json: {
      ...existingParams,
      tipo_tinta: input.tecnologiaTinta,
      calculadora_custo_json: input,
      custo_real_4p_m2: round2(m4.totalM2Brl),
      custo_real_6p_m2: round2(m6.totalM2Brl),
      custo_real_8p_m2: round2(m8.totalM2Brl),
    },
  };
}
