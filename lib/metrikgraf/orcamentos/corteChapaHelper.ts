import type {
  BobinaNestingConfig,
  CorteChapaConfig,
  CorteChapaModo,
  SobraAcabamentoConfig,
} from "@/lib/metrikgraf/validators/orcamentos";
import { calcularSobrasAcabamentoCm } from "@/lib/metrikgraf/orcamentos/cvRules";

export const FRESA_ROUTER_OPCOES = [
  "Helicoidal 1 Corte Upcut",
  "Helicoidal 2 Cortes",
  "Reta Metal Duro",
  "V-Bit ACM 90°",
  "Fresa Downcut (MDF)",
] as const;

export const DIAMETROS_FRESA_MM = [2, 3, 4, 6, 8, 10] as const;

function norm(v: string | null | undefined): string {
  return (v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Infere automaticamente o modo de corte da chapa com base na máquina selecionada.
 */
export function inferirModoCorteChapa(
  machine?: {
    categoria?: string | null;
    nome?: string | null;
    preset_origem_codigo?: string | null;
  } | null,
): CorteChapaModo {
  if (!machine) return "padrao_serra";
  const cat = norm(machine.categoria);
  const nome = norm(`${machine.nome ?? ""} ${machine.preset_origem_codigo ?? ""}`);

  if (cat === "router_cnc" || /\b(router|cnc|fresa|fresadora|tupia)\b/.test(nome)) {
    return "router_cnc";
  }
  if (cat === "laser" || /\blaser\b/.test(nome)) {
    return "laser";
  }
  return "padrao_serra";
}

/**
 * Retorna a configuração técnica padrão realista para cada modo de corte de chapa rígida.
 */
export function defaultCorteChapaConfig(modo: CorteChapaModo = "padrao_serra"): CorteChapaConfig {
  if (modo === "router_cnc") {
    return {
      modoCorte: "router_cnc",
      espacamentoPadraoMm: 8,
      diametroFresaMm: 6,
      folgaSegurancaMm: 2,
      tipoFresa: "Helicoidal 1 Corte Upcut",
      passesZ: 2,
      kerfMm: 0.3,
      folgaLaserMm: 1.7,
      potenciaPct: 75,
      velocidadeMmS: 18,
      passesLaser: 1,
      operacaoLaser: "corte",
      margemBordaMm: 15,
    };
  }
  if (modo === "laser") {
    return {
      modoCorte: "laser",
      espacamentoPadraoMm: 8,
      diametroFresaMm: 6,
      folgaSegurancaMm: 2,
      tipoFresa: "Helicoidal 1 Corte Upcut",
      passesZ: 2,
      kerfMm: 0.3,
      folgaLaserMm: 1.7,
      potenciaPct: 75,
      velocidadeMmS: 18,
      passesLaser: 1,
      operacaoLaser: "corte",
      margemBordaMm: 10,
    };
  }
  return {
    modoCorte: "padrao_serra",
    espacamentoPadraoMm: 8,
    diametroFresaMm: 6,
    folgaSegurancaMm: 2,
    tipoFresa: "Helicoidal 1 Corte Upcut",
    passesZ: 2,
    kerfMm: 0.3,
    folgaLaserMm: 1.7,
    potenciaPct: 75,
    velocidadeMmS: 18,
    passesLaser: 1,
    operacaoLaser: "corte",
    margemBordaMm: 10,
  };
}

/**
 * Converte a configuração ativa de corte em parâmetros reais de espaçamento (mm)
 * consumidos pelo motor `calcularNestingChapaAcm`.
 */
export function resolveCorteChapaSpacingMm(cfg: CorteChapaConfig): {
  fresaOuKerfMm: number;
  folgaMm: number;
  totalMm: number;
  bordaMm: number;
} {
  const bordaMm = Math.max(0, Number(cfg.margemBordaMm ?? 10) || 0);
  if (cfg.modoCorte === "router_cnc") {
    const fresa = Math.max(0.5, Number(cfg.diametroFresaMm ?? 6) || 0);
    const folga = Math.max(0, Number(cfg.folgaSegurancaMm ?? 2) || 0);
    return {
      fresaOuKerfMm: fresa,
      folgaMm: folga,
      totalMm: Math.round((fresa + folga) * 100) / 100,
      bordaMm,
    };
  }
  if (cfg.modoCorte === "laser") {
    const kerf = Math.max(0, Number(cfg.kerfMm ?? 0.3) || 0);
    const folga = Math.max(0, Number(cfg.folgaLaserMm ?? 1.7) || 0);
    return {
      fresaOuKerfMm: kerf,
      folgaMm: folga,
      totalMm: Math.round((kerf + folga) * 100) / 100,
      bordaMm,
    };
  }
  const esp = Math.max(0, Number(cfg.espacamentoPadraoMm ?? 8) || 0);
  return {
    fresaOuKerfMm: 0,
    folgaMm: esp,
    totalMm: Math.round(esp * 100) / 100,
    bordaMm,
  };
}

/**
 * Detecta se o substrato contém PVC (que não deve ser cortado em Laser CO2 por liberar gás cloro).
 */
export function isPvcMaterialName(nome?: string | null): boolean {
  const txt = norm(nome);
  if (!txt) return false;
  return /\bpvc\b|policloreto/.test(txt);
}

export function formatCorteChapaModoLabel(modo: CorteChapaModo): string {
  if (modo === "router_cnc") return "Router CNC";
  if (modo === "laser") return "Corte a Laser";
  return "Corte Padrão / Serra";
}

export function formatOperacaoLaserLabel(op: CorteChapaConfig["operacaoLaser"]): string {
  if (op === "gravacao") return "Gravação";
  if (op === "corte_gravacao") return "Corte + Gravação";
  return "Corte";
}

function fmtPt(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");
}

/**
 * Resumo operacional pronto para a Ordem de Serviço (Almoxarifado / Roteiro / Impressão A4).
 */
export function formatCorteChapaResumoOs(cfg?: CorteChapaConfig | null): string {
  if (!cfg) return "";
  const sp = resolveCorteChapaSpacingMm(cfg);
  if (cfg.modoCorte === "router_cnc") {
    return `Router CNC • Fresa Ø${fmtPt(sp.fresaOuKerfMm)}mm (${cfg.tipoFresa || "Helicoidal"}) + folga ${fmtPt(sp.folgaMm)}mm = ${fmtPt(sp.totalMm)}mm entre peças • Borda ${fmtPt(sp.bordaMm)}mm • ${cfg.passesZ} passe(s) Z`;
  }
  if (cfg.modoCorte === "laser") {
    return `Corte a Laser (${formatOperacaoLaserLabel(cfg.operacaoLaser)}) • Potência ${fmtPt(cfg.potenciaPct)}% • Vel. ${fmtPt(cfg.velocidadeMmS)} mm/s • ${cfg.passesLaser} passe(s) • Kerf ${fmtPt(sp.fresaOuKerfMm)} + folga ${fmtPt(sp.folgaMm)} = ${fmtPt(sp.totalMm)}mm • Borda ${fmtPt(sp.bordaMm)}mm`;
  }
  return `Corte Padrão / Serra • Espaçamento ${fmtPt(sp.totalMm)}mm entre peças • Margem borda ${fmtPt(sp.bordaMm)}mm`;
}

/**
 * Resumo de Bolsa/Bainha e Plotter pronto para a O.S.
 */
export function formatBobinaSetupResumoOs(
  bobCfg?: BobinaNestingConfig | null,
  sobraCfg?: SobraAcabamentoConfig | null,
  larguraCm = 0,
  alturaCm = 0,
): string {
  const parts: string[] = [];
  if (bobCfg) {
    parts.push(
      `Roletes ${fmtPt(bobCfg.margemRoletesCm)}cm/lado • Espaço pçs ${fmtPt(bobCfg.espacamentoPecasMm)}mm`,
    );
  }
  if (sobraCfg?.enabled) {
    const res = calcularSobrasAcabamentoCm(larguraCm, alturaCm, sobraCfg);
    const tipo =
      sobraCfg.tipoSobra === "bainha" || (!sobraCfg.tipoSobra && sobraCfg.modo === "todos_4")
        ? "Bainha"
        : "Bolsa";
    if (res.resumo) {
      parts.push(`${tipo}: ${res.resumo}`);
    }
  }
  return parts.join(" • ");
}
