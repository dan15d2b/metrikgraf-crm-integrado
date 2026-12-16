import { resolveMachineFamily } from "@/lib/metrikgraf/catalog/categories";
import type { MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { parseCoresFrenteVerso } from "@/lib/metrikgraf/engine/consumo";

export type CapacidadeCorMaquina = "somente_pb" | "cmyk" | "multicor";
export type DuplexModoMaquina =
  | "auto_ate_gramatura"
  | "auto_sem_limite"
  | "manual_2_passadas"
  | "somente_frente";

const FINISHING_CATEGORIES = new Set([
  "acabamento_equip",
  "guilhotina_dobradeira",
  "laminadora",
  "plotter_recorte",
  "router_cnc",
  "laser",
]);

function readBool(obj: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const v = obj[key];
  return typeof v === "boolean" ? v : fallback;
}

function readNum(obj: Record<string, unknown>, key: string): number {
  const v = obj[key];
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Verdadeiro quando o equipamento pertence exclusivamente a acabamento, corte/vinco, CNC, laser
 * ou laminação — nunca deve aparecer como impressora quando o plano exige impressão.
 */
export function isFinishingOrCutMachine(machine: MachineRecord): boolean {
  if (machine.grupo_maquina === "acabamento" || machine.grupo_maquina === "corte_cnc") {
    return true;
  }
  if (FINISHING_CATEGORIES.has(machine.categoria)) {
    return true;
  }
  const fam = resolveMachineFamily(machine.categoria);
  if (FINISHING_CATEGORIES.has(fam)) {
    return true;
  }
  if (machine.tipo_alimentacao === "corte_cnc") {
    return true;
  }
  if (machine.nome.toLowerCase().includes("router")) {
    return true;
  }
  return false;
}

/** Resolve capacidade de cor real da máquina (P&B Mono vs Colorida CMYK vs Offset Multicor). */
export function resolveMachineColorCapability(machine: MachineRecord): CapacidadeCorMaquina {
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const insumo = (machine.custo_insumo_json ?? {}) as Record<string, unknown>;

  const rawCap = typeof params.capacidade_cor === "string" ? params.capacidade_cor : "";
  if (rawCap === "somente_pb" || rawCap === "cmyk" || rawCap === "multicor") {
    return rawCap;
  }
  if (insumo.somente_pb === true || params.modo_cor === "pb") {
    return "somente_pb";
  }

  const coresList = (machine.cores_suportadas_json ?? []).map((c) => c.toLowerCase().trim());
  if (coresList.length > 0) {
    const hasColor = coresList.some(
      (c) =>
        c.includes("4") ||
        c.includes("5") ||
        c.includes("6") ||
        c.includes("2x") ||
        c.includes("cmyk"),
    );
    if (!hasColor) {
      return "somente_pb";
    }
    const hasMulti = coresList.some((c) => c.includes("5") || c.includes("6") || c.includes("verniz"));
    if (hasMulti) return "multicor";
  }

  const fam = resolveMachineFamily(machine.categoria);
  if (fam === "offset" && readNum(params, "numero_torres") > 4) {
    return "multicor";
  }
  return "cmyk";
}

/** Verifica compatibilidade de cor entre o plano (`4x4`, `4x0`, `1x1`, `1x0`, `sem_impressao`) e a máquina. */
export function isMachineColorCompatible(
  machine: MachineRecord,
  cores: string | null | undefined,
): { ok: boolean; motivo?: string } {
  const { ncf, ncv } = parseCoresFrenteVerso(cores ?? "4x0");
  if (ncf === 0 && ncv === 0) {
    return { ok: true };
  }

  const cap = resolveMachineColorCapability(machine);
  const exigeCor = ncf > 1 || ncv > 1;
  if (exigeCor && cap === "somente_pb") {
    return {
      ok: false,
      motivo: `Máquina "${machine.nome}" é Preto e Branco — não imprime colorido (${cores})`,
    };
  }

  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const fam = resolveMachineFamily(machine.categoria);
  if (fam === "offset") {
    const torres = readNum(params, "numero_torres");
    const maxReq = Math.max(ncf, ncv);
    if (torres > 0 && maxReq > torres) {
      return {
        ok: false,
        motivo: `Máquina possui ${torres} torre(s), insuficiente para ${cores}`,
      };
    }
  }

  return { ok: true };
}

/** Unifica chaves legadas (`gramatura_min_g`/`grmin`, `gramatura_max_g`/`grmax`). */
export function resolveMachineWeightBounds(machine: MachineRecord): {
  grmin: number;
  grmax: number;
  altmax: number;
} {
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const grmin = readNum(params, "grmin") || readNum(params, "gramatura_min_g");
  const grmax = readNum(params, "grmax") || readNum(params, "gramatura_max_g");
  const altmax = readNum(params, "altmax") || readNum(params, "espessura_max_mm");
  return { grmin, grmax, altmax };
}

/** Resolve regras de frente e verso (duplex) e gramatura limite de duplex automático. */
export function resolveMachineDuplexConfig(machine: MachineRecord): {
  modo: DuplexModoMaquina;
  duplexAuto: boolean;
  gramaturaMaxDuplexG: number;
} {
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const fam = resolveMachineFamily(machine.categoria);
  const rawModo = typeof params.duplex_modo === "string" ? params.duplex_modo : "";
  const gramMaxDuplex = readNum(params, "duplex_gramatura_max_g");

  if (
    rawModo === "auto_ate_gramatura" ||
    rawModo === "auto_sem_limite" ||
    rawModo === "manual_2_passadas" ||
    rawModo === "somente_frente"
  ) {
    return {
      modo: rawModo,
      duplexAuto: rawModo === "auto_ate_gramatura" || rawModo === "auto_sem_limite",
      gramaturaMaxDuplexG: gramMaxDuplex,
    };
  }

  const explicitDuplexBool =
    typeof params.duplex_auto === "boolean"
      ? params.duplex_auto
      : machine.modos_impressao_json.includes("duplex_auto");

  if (fam === "grande_formato") {
    const coresList = (machine.cores_suportadas_json ?? []).map((c) => c.toLowerCase());
    const hasDuplex = explicitDuplexBool || coresList.some((c) => c.endsWith("4") || c.endsWith("1"));
    return {
      modo: hasDuplex ? "manual_2_passadas" : "somente_frente",
      duplexAuto: false,
      gramaturaMaxDuplexG: gramMaxDuplex,
    };
  }

  if (fam === "offset") {
    return {
      modo: "manual_2_passadas",
      duplexAuto: false,
      gramaturaMaxDuplexG: gramMaxDuplex,
    };
  }

  if (!explicitDuplexBool && typeof params.duplex_auto === "boolean") {
    return {
      modo: "manual_2_passadas",
      duplexAuto: false,
      gramaturaMaxDuplexG: gramMaxDuplex,
    };
  }

  return {
    modo: gramMaxDuplex > 0 ? "auto_ate_gramatura" : "auto_sem_limite",
    duplexAuto: true,
    gramaturaMaxDuplexG: gramMaxDuplex,
  };
}

/** Resolve capacidade de formato Banner e gramatura limite em Banner (ex.: 210g em copiadoras). */
export function resolveMachineBannerConfig(machine: MachineRecord): {
  aceitaBanner: boolean;
  bannerMaxWMm: number;
  bannerMaxHMm: number;
  bannerGramaturaMaxG: number;
} {
  const params = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
  const fam = resolveMachineFamily(machine.categoria);
  const arr = Array.isArray(params.formato_banner_mm) ? (params.formato_banner_mm as unknown[]) : [];
  const rawW = Number(arr[0] ?? 0) || 0;
  const rawH = Number(arr[1] ?? 0) || 0;
  const stdMax = Math.max(machine.formato_max_w_mm || 0, machine.formato_max_h_mm || 0);

  const inferredAceita = fam === "digital_folha" && (rawW > stdMax || rawH > stdMax);
  const aceitaBanner = readBool(params, "aceita_banner", inferredAceita);

  const bannerMaxWMm = rawW > 0 ? rawW : machine.formato_max_w_mm || 330;
  const bannerMaxHMm = rawH > 0 ? rawH : machine.formato_max_h_mm || 488;
  const hasExplicitBannerGram = params.banner_gramatura_max_g !== undefined;
  const bannerGramaturaMaxG = hasExplicitBannerGram
    ? Math.max(0, Number(params.banner_gramatura_max_g ?? 0) || 0)
    : fam === "digital_folha" && aceitaBanner
      ? 210
      : 0;

  return {
    aceitaBanner,
    bannerMaxWMm,
    bannerMaxHMm,
    bannerGramaturaMaxG,
  };
}

/** Verifica compatibilidade completa de uma máquina candidata para filtro de dropdown e seleção automática. */
export function isMachineCompatibleWithPlano(params: {
  machine: MachineRecord;
  substrate?: SubstrateRecord | null;
  cores?: string | null;
  larguraCm?: number;
  alturaCm?: number;
  allowFinishingWhenNoPrint?: boolean;
}): { ok: boolean; motivo?: string } {
  const {
    machine,
    substrate,
    cores,
    larguraCm = 0,
    alturaCm = 0,
    allowFinishingWhenNoPrint = false,
  } = params;
  if (!machine.ativo) {
    return { ok: false, motivo: "Máquina inativa" };
  }

  const { ncf, ncv } = parseCoresFrenteVerso(cores ?? "4x0");
  const semImpr = ncf === 0 && ncv === 0;

  if (isFinishingOrCutMachine(machine) && !(semImpr && allowFinishingWhenNoPrint)) {
    return { ok: false, motivo: "Equipamento exclusivo de acabamento/corte" };
  }

  if (!semImpr) {
    const corCheck = isMachineColorCompatible(machine, cores);
    if (!corCheck.ok) return corCheck;
  }

  if (ncv > 0 && !semImpr) {
    const duplex = resolveMachineDuplexConfig(machine);
    if (duplex.modo === "somente_frente") {
      return {
        ok: false,
        motivo: `Máquina "${machine.nome}" configurada apenas para Só Frente`,
      };
    }
  }

  if (substrate) {
    if (substrate.formato_tipo === "bobina" && machine.tipo_alimentacao !== "bobina_rolo") {
      return { ok: false, motivo: "Incompatível com substrato em bobina" };
    }
    if (substrate.formato_tipo === "chapa" && machine.tipo_alimentacao !== "mesa_rigida") {
      if (!semImpr || machine.tipo_alimentacao !== "corte_cnc") {
        return { ok: false, motivo: "Incompatível com chapa rígida" };
      }
    }
    if (substrate.formato_tipo === "folha" && machine.tipo_alimentacao !== "folha_plana") {
      return { ok: false, motivo: "Incompatível com substrato em folha" };
    }

    const { grmin, grmax, altmax } = resolveMachineWeightBounds(machine);
    const machineParams = (machine.parametros_especificos_json ?? {}) as Record<string, unknown>;
    const subRegras = (substrate.regras_calculo_json ?? {}) as Record<string, unknown>;
    if (machineParams.checmed !== false && subRegras.checgr !== false && substrate.gramatura_g > 0) {
      if (grmin > 0 && substrate.gramatura_g < grmin) {
        return {
          ok: false,
          motivo: `Gramatura ${substrate.gramatura_g}g abaixo do mínimo da máquina (${grmin}g)`,
        };
      }
      if (grmax > 0 && substrate.gramatura_g > grmax) {
        return {
          ok: false,
          motivo: `Gramatura ${substrate.gramatura_g}g acima do máximo da máquina (${grmax}g)`,
        };
      }
    }

    if (machineParams.checmed !== false && altmax > 0 && substrate.espessura_mm > altmax) {
      return {
        ok: false,
        motivo: `Espessura ${substrate.espessura_mm}mm excede o máximo da máquina (${altmax}mm)`,
      };
    }

    if (substrate.formato_tipo === "folha" && larguraCm > 0 && alturaCm > 0 && !semImpr) {
      const pW = larguraCm * 10;
      const pH = alturaCm * 10;
      const pMin = Math.min(pW, pH);
      const pMax = Math.max(pW, pH);
      const stdW = Math.max(100, machine.formato_max_w_mm || 330);
      const stdH = Math.max(100, machine.formato_max_h_mm || 488);
      const stdSmall = Math.min(stdW, stdH);
      const stdLarge = Math.max(stdW, stdH);

      const fitsStandard = pMin <= stdSmall + 0.5 && pMax <= stdLarge + 0.5;
      if (!fitsStandard) {
        const banner = resolveMachineBannerConfig(machine);
        const bannerSmall = Math.min(banner.bannerMaxWMm, banner.bannerMaxHMm);
        const bannerLarge = Math.max(banner.bannerMaxWMm, banner.bannerMaxHMm);
        const fitsBanner = banner.aceitaBanner && pMin <= bannerSmall + 0.5 && pMax <= bannerLarge + 0.5;
        if (!fitsBanner) {
          return {
            ok: false,
            motivo: `Peça (${larguraCm}×${alturaCm}cm) excede o formato máximo da máquina`,
          };
        }
        if (
          banner.bannerGramaturaMaxG > 0 &&
          substrate.gramatura_g > 0 &&
          substrate.gramatura_g > banner.bannerGramaturaMaxG
        ) {
          return {
            ok: false,
            motivo: `Formato Banner nesta máquina aceita até ${banner.bannerGramaturaMaxG}g (papel atual: ${substrate.gramatura_g}g)`,
          };
        }
      }
    }
  }

  return { ok: true };
}
