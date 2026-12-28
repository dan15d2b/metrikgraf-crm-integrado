import { round } from "@/lib/metrikgraf/engine";
import { resolveQuantidadeProducao } from "@/lib/metrikgraf/orcamentos/numberFormat";
import type { OrcamentoInsumoAvulso } from "@/lib/metrikgraf/validators/orcamentos";

export type KitF8Id =
  | "kit_banner"
  | "kit_lona_ilhos"
  | "kit_placa_dupla_face"
  | "kit_fachada_acm"
  | "kit_embalagem";

export interface KitF8Definicao {
  id: KitF8Id;
  nome: string;
  shortLabel: string;
  descricao: string;
}

export const KITS_INSUMOS_F8: KitF8Definicao[] = [
  {
    id: "kit_banner",
    nome: "Kit Banner Completo",
    shortLabel: "Kit Banner",
    descricao: "Bastão (2× largura) + 4 ponteiras + cordinha por unidade",
  },
  {
    id: "kit_lona_ilhos",
    nome: "Kit Lona c/ Ilhós e Fixação",
    shortLabel: "Kit Lona c/ Ilhós",
    descricao: "Ilhós a cada 30 cm + abraçadeiras nylon + corda perimetral",
  },
  {
    id: "kit_placa_dupla_face",
    nome: "Kit Placa Dupla Face 3M",
    shortLabel: "Kit Placa Dupla Face",
    descricao: "Fita VHB 19mm no perímetro + primer/limpeza por m²",
  },
  {
    id: "kit_fachada_acm",
    nome: "Kit Fachada ACM (Fixação)",
    shortLabel: "Kit Fachada ACM",
    descricao: "Rebites pop a cada 25 cm + silicone PU40 + cantoneira alumínio",
  },
  {
    id: "kit_embalagem",
    nome: "Kit Embalagem & Entrega",
    shortLabel: "Kit Embalagem",
    descricao: "Caixa/tubo protetor + filme stretch/bolha + etiqueta de identificação",
  },
];

export interface KitF8CalcContext {
  quantidade: number;
  unidadeComercial?: string | null;
  larguraCm: number;
  alturaCm: number;
  perimetroPorPecaM?: number | null;
}

/**
 * Gera os itens de insumo avulso (F8) a partir de um kit pronto,
 * calculando automaticamente quantidades conforme peça, área (m²) e perímetro (m).
 */
export function buildInsumosFromKitF8(
  kitId: KitF8Id,
  ctx: KitF8CalcContext,
): OrcamentoInsumoAvulso[] {
  const qtd = Math.max(
    1,
    resolveQuantidadeProducao(Math.max(1, ctx.quantidade || 1), ctx.unidadeComercial),
  );
  const largM = Math.max(0.05, (ctx.larguraCm || 0) / 100);
  const altM = Math.max(0.05, (ctx.alturaCm || 0) / 100);
  const areaPecaM2 = largM * altM;
  const perimetroPecaM =
    ctx.perimetroPorPecaM && ctx.perimetroPorPecaM > 0
      ? ctx.perimetroPorPecaM
      : (largM + altM) * 2;
  const stamp = Date.now();

  if (kitId === "kit_banner") {
    const bastaoM = round(largM * 2 * qtd, 2);
    return [
      {
        id: `ins-${stamp}-bast`,
        nome: "Bastão Madeira/Alumínio (2× largura)",
        unidade: "m",
        quantidade: bastaoM,
        custoUnitario: 4.5,
      },
      {
        id: `ins-${stamp}-pont`,
        nome: "Ponteiras Plásticas p/ Bastão",
        unidade: "un",
        quantidade: qtd * 4,
        custoUnitario: 0.35,
      },
      {
        id: `ins-${stamp}-cord`,
        nome: "Cordinha / Estirante p/ Banner",
        unidade: "un",
        quantidade: qtd,
        custoUnitario: 0.6,
      },
    ];
  }

  if (kitId === "kit_lona_ilhos") {
    const ilhosPorPeca = Math.max(4, Math.ceil(perimetroPecaM / 0.3));
    const totalIlhos = ilhosPorPeca * qtd;
    const totalCordaM = round(perimetroPecaM * qtd, 2);
    return [
      {
        id: `ins-${stamp}-ilh`,
        nome: "Ilhós Latonado nº 54 (a cada 30 cm)",
        unidade: "un",
        quantidade: totalIlhos,
        custoUnitario: 0.25,
      },
      {
        id: `ins-${stamp}-abr`,
        nome: "Abraçadeira Nylon (Enforca Gato)",
        unidade: "un",
        quantidade: totalIlhos,
        custoUnitario: 0.18,
      },
      {
        id: `ins-${stamp}-cor`,
        nome: "Corda Trançada 4mm p/ Amarração",
        unidade: "m",
        quantidade: totalCordaM,
        custoUnitario: 0.9,
      },
    ];
  }

  if (kitId === "kit_placa_dupla_face") {
    const fitaM = round(perimetroPecaM * qtd, 2);
    const areaTotalM2 = round(Math.max(0.1, areaPecaM2 * qtd), 2);
    return [
      {
        id: `ins-${stamp}-vhb`,
        nome: "Fita Dupla Face VHB 19mm",
        unidade: "m",
        quantidade: fitaM,
        custoUnitario: 3.2,
      },
      {
        id: `ins-${stamp}-pri`,
        nome: "Primer / Álcool Isopropílico p/ Aplicação",
        unidade: "m²",
        quantidade: areaTotalM2,
        custoUnitario: 1.5,
      },
    ];
  }

  if (kitId === "kit_fachada_acm") {
    const rebites = Math.max(8, Math.ceil(perimetroPecaM / 0.25)) * qtd;
    const tubosPu = Math.max(1, Math.ceil((perimetroPecaM * qtd) / 10));
    const cantoneiraM = round(perimetroPecaM * qtd, 2);
    return [
      {
        id: `ins-${stamp}-reb`,
        nome: "Rebite Pop Alumínio 4×12 (a cada 25 cm)",
        unidade: "un",
        quantidade: rebites,
        custoUnitario: 0.22,
      },
      {
        id: `ins-${stamp}-pu`,
        nome: "Silicone Estrutural / PU40 (Tubo 400g)",
        unidade: "un",
        quantidade: tubosPu,
        custoUnitario: 26,
      },
      {
        id: `ins-${stamp}-cant`,
        nome: "Cantoneira de Acabamento Alumínio",
        unidade: "m",
        quantidade: cantoneiraM,
        custoUnitario: 8.5,
      },
    ];
  }

  // kit_embalagem
  const caixas = Math.max(1, Math.ceil(qtd / 500));
  const stretchM = round(Math.max(1, areaPecaM2 * qtd * 1.5), 1);
  return [
    {
      id: `ins-${stamp}-cx`,
      nome: "Caixa Papelão / Tubo Protetor",
      unidade: "un",
      quantidade: caixas,
      custoUnitario: 6.5,
    },
    {
      id: `ins-${stamp}-str`,
      nome: "Filme Stretch / Plástico Bolha",
      unidade: "m",
      quantidade: stretchM,
      custoUnitario: 1.8,
    },
    {
      id: `ins-${stamp}-etq`,
      nome: "Etiqueta de Identificação do Pedido",
      unidade: "un",
      quantidade: caixas,
      custoUnitario: 0.4,
    },
  ];
}
