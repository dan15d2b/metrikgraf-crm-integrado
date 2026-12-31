"use client";

import React, { useMemo, useState } from "react";
import { Check, Search, Star, X } from "lucide-react";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import type { SubstrateProfileGroup } from "@/lib/metrikgraf/catalog/substrateVariations";
import type { TipoMotorUiProfile } from "@/lib/metrikgraf/cadastros/tipoOrcamentoProfile";
import {
  defaultCorteChapaConfig,
  DIAMETROS_FRESA_MM,
  FRESA_ROUTER_OPCOES,
  resolveCorteChapaSpacingMm,
} from "@/lib/metrikgraf/orcamentos/corteChapaHelper";
import type {
  AdesivoConfig,
  BannerConfig,
  BlocoCapaContracapaConfig,
  BobinaNestingConfig,
  ChapaAcmConfig,
  CorteChapaConfig,
  CorteChapaModo,
  EditorialConfig,
  EstruturaMetalonConfig,
  FitaDuplaFaceConfig,
  LonaIlhosConfig,
  SobraAcabamentoConfig,
} from "@/lib/metrikgraf/validators/orcamentos";
import type { FinishRecord } from "./types";

export interface TipoOrcamentoExtraConfig {
  materiais_mais_usados_keys?: string[];
  acabamentos_padrao_codigos?: string[];
  sobra_acabamento_padrao?: SobraAcabamentoConfig | null;
  bobina_nesting_padrao?: BobinaNestingConfig | null;
  corte_chapa_padrao?: CorteChapaConfig | null;
  chapa_modo_cobranca_padrao?: "auto" | "fracao_m2" | "chapa_inteira";
  metalon_config_padrao?: EstruturaMetalonConfig | null;
  bloco_capa_contracapa_padrao?: BlocoCapaContracapaConfig | null;
  banner_config?: BannerConfig | null;
  lona_ilhos_config?: LonaIlhosConfig | null;
  adesivo_config?: AdesivoConfig | null;
  fita_dupla_face_config?: FitaDuplaFaceConfig | null;
  editorial_config?: EditorialConfig | null;
  chapa_config?: ChapaAcmConfig | null;
  num_vias_padrao?: number;
  folhas_por_bloco_padrao?: number;
  paginas_por_caderno?: number;
}

interface Props {
  profile: TipoMotorUiProfile;
  cfg: TipoOrcamentoExtraConfig;
  compatibleSubstrateGroups: SubstrateProfileGroup[];
  allSubstrateGroups: SubstrateProfileGroup[];
  finishes: FinishRecord[];
  onPatchCfg: (patch: Partial<TipoOrcamentoExtraConfig>) => void;
}

const PERFIS_METALON_PRESETS = [
  { label: "20×20 mm", w: 20, h: 20, barra: 54, kgM: 1.03 },
  { label: "25×25 mm", w: 25, h: 25, barra: 64, kgM: 1.32 },
  { label: "30×20 mm", w: 30, h: 20, barra: 66, kgM: 1.35 },
  { label: "30×30 mm", w: 30, h: 30, barra: 78, kgM: 1.62 },
  { label: "40×20 mm", w: 40, h: 20, barra: 82, kgM: 1.68 },
  { label: "40×40 mm", w: 40, h: 40, barra: 108, kgM: 2.2 },
];

export function TipoOrcamentoConfigEspecifica({
  profile,
  cfg,
  compatibleSubstrateGroups,
  allSubstrateGroups,
  finishes,
  onPatchCfg,
}: Props) {
  const [matSearch, setMatSearch] = useState("");
  const [showAllMats, setShowAllMats] = useState(false);
  const [acabSearch, setAcabSearch] = useState("");

  const selectedMatKeys = useMemo(
    () => cfg.materiais_mais_usados_keys ?? [],
    [cfg.materiais_mais_usados_keys],
  );
  const selectedMatSet = useMemo(() => new Set(selectedMatKeys), [selectedMatKeys]);

  const poolGroups = showAllMats ? allSubstrateGroups : compatibleSubstrateGroups;
  const filteredMatGroups = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (!q) return poolGroups;
    return poolGroups.filter(
      (g) =>
        g.profileName.toLowerCase().includes(q) ||
        g.categoria.toLowerCase().includes(q) ||
        g.especificacoes.some((e) => e.toLowerCase().includes(q)),
    );
  }, [poolGroups, matSearch]);

  const selectedMatObjs = useMemo(
    () =>
      selectedMatKeys
        .map((k) => allSubstrateGroups.find((g) => g.profileKey === k))
        .filter((g): g is SubstrateProfileGroup => Boolean(g)),
    [selectedMatKeys, allSubstrateGroups],
  );

  const toggleMatKey = (key: string) => {
    const next = selectedMatSet.has(key)
      ? selectedMatKeys.filter((k) => k !== key)
      : [...selectedMatKeys, key];
    onPatchCfg({ materiais_mais_usados_keys: next });
  };

  const activeFinishes = useMemo(
    () => finishes.filter((f) => f.ativo !== false),
    [finishes],
  );
  const selectedAcabCodes = useMemo(
    () => cfg.acabamentos_padrao_codigos ?? [],
    [cfg.acabamentos_padrao_codigos],
  );
  const selectedAcabSet = useMemo(() => new Set(selectedAcabCodes), [selectedAcabCodes]);
  const filteredFinishes = useMemo(() => {
    const q = acabSearch.trim().toLowerCase();
    if (!q) return activeFinishes;
    return activeFinishes.filter(
      (f) =>
        f.nome.toLowerCase().includes(q) ||
        (f.categoria ?? "").toLowerCase().includes(q) ||
        (f.preset_origem_codigo ?? "").toLowerCase().includes(q),
    );
  }, [activeFinishes, acabSearch]);

  const toggleAcabCode = (code: string) => {
    const next = selectedAcabSet.has(code)
      ? selectedAcabCodes.filter((c) => c !== code)
      : [...selectedAcabCodes, code];
    onPatchCfg({ acabamentos_padrao_codigos: next });
  };

  // Defaults seguros dos blocos contextuais
  const sobraCfg: SobraAcabamentoConfig = cfg.sobra_acabamento_padrao ?? {
    enabled: false,
    tipoSobra: undefined,
    modo: profile.motor === "digital_lona" ? "todos_4" : "cima_baixo",
    valorCm: profile.motor === "digital_lona" ? 5 : 12,
    ladoUnico: "cima",
    cimaCm: 0,
    baixoCm: 0,
    esquerdaCm: 0,
    direitaCm: 0,
  };
  const sobraTipoAtivo: "bolsa" | "bainha" | null = !sobraCfg.enabled
    ? null
    : sobraCfg.tipoSobra ?? (sobraCfg.modo === "todos_4" ? "bainha" : "bolsa");

  const bobCfg: BobinaNestingConfig = cfg.bobina_nesting_padrao ?? {
    margemRoletesCm: 2,
    espacamentoPecasMm: 10,
  };

  const corteChapaCfg: CorteChapaConfig =
    cfg.corte_chapa_padrao ??
    defaultCorteChapaConfig(
      profile.motor === "fachada_acm" || profile.motor === "placas_cnc"
        ? "router_cnc"
        : "padrao_serra",
    );
  const corteSpacing = resolveCorteChapaSpacingMm(corteChapaCfg);

  const metalonCfg: EstruturaMetalonConfig = cfg.metalon_config_padrao ?? {
    enabled: false,
    perfilLarguraMm: 25,
    perfilAlturaMm: 25,
    profundidadeCm: 0,
    espacamentoVerticalMaxCm: 100,
    montantesOverride: null,
    custoPorBarra: 64,
    pesoPorMetroKg: 1.32,
    recuoPerimetralCm: 0,
  };

  const bannerCfg: BannerConfig = cfg.banner_config ?? {
    enabled: false,
    tipoBolsa: "cima_baixo",
    sobraBolsaCm: 12,
    incluirBastao: true,
    tipoBastao: "madeira",
    custoBastaoMetro: 1.2,
    incluirCordao: true,
    custoCordaoMetro: 0.4,
    incluirPonteiras: true,
    custoPonteiraPar: 0.8,
  };

  const lonaCfg: LonaIlhosConfig = cfg.lona_ilhos_config ?? {
    enabled: false,
    reforcoBainha: true,
    sobraBainhaCm: 5,
    incluirCordaoReforco: true,
    custoCordaoMetro: 0.4,
    modoIlhos: "espacamento",
    espacamentoCm: 30,
    quantidadeManual: 4,
    custoIlhosUnitario: 0.08,
    incluirAbracadeiras: false,
    custoAbracadeiraUnitario: 0.15,
  };

  const adesivoCfg: AdesivoConfig = cfg.adesivo_config ?? {
    enabled: false,
    tipoCorte: "meio_corte_digital",
    laminacao: "sem_laminacao",
    custoLaminacaoM2: 8.5,
    depilacaoManual: false,
    custoDepilacaoM2: 6,
    mascaraTransferencia: false,
    custoMascaraM2: 9,
    instalacaoLocal: false,
    custoInstalacaoM2: 25,
  };

  const fitaCfg: FitaDuplaFaceConfig = cfg.fita_dupla_face_config ?? {
    enabled: false,
    modo: "perimetro",
    espacamentoTirasCm: 30,
    metragemManual: 0,
    custoMetroLinear: 1.8,
  };

  const chapaAcmCfg: ChapaAcmConfig = cfg.chapa_config ?? {
    tipoServico: profile.motor === "fachada_acm" ? "bandeja_acm" : "chapa_plana",
    fatiamentoModo: "automatico",
    colunasManuais: 1,
    linhasManuais: 1,
    dobraUniforme: true,
    dobraSuperiorCm: 3.5,
    dobraInferiorCm: 3.5,
    dobraEsquerdaCm: 3.5,
    dobraDireitaCm: 3.5,
    retornoDobraCm: 0,
    juntaDilatacaoCm: 1,
    profundidadeTotemCm: 25,
    facesTotem: 2,
    diametroFresaMm: 6,
    distanciaEntrePecasMm: 10,
    margemBordaChapaMm: 15,
  };

  const blocoCapaCfg: BlocoCapaContracapaConfig = cfg.bloco_capa_contracapa_padrao ?? {
    incluirCapa: false,
    descricaoCapa: "Capa Offset/Kraft 180g",
    custoUnitarioCapa: 0.45,
    incluirContracapa: false,
    descricaoContracapa: "Contracapa Cartão Duplex/Paraná",
    custoUnitarioContracapa: 0.65,
  };

  const editorialCfg: EditorialConfig = cfg.editorial_config ?? {
    enabled: true,
    tipoPublicacao: profile.motor === "revistas" ? "revista" : "livro",
    paginasMiolo: 64,
    papelMioloNome: "Papel Offset 75g",
    espessuraFolhaMm: 0.095,
    orelhasQtd: "0",
    larguraOrelhaCm: 7,
    tipoEncadernacao: profile.motor === "revistas" ? "grampo_cavalo" : "lombada_quadrada",
    laminacaoCapa: "bopp_fosco",
    vernizUvLocalizado: false,
    refileTrilateral: true,
    numDobras: 1,
    exigeVinco: false,
  };

  const hasAnySpecificSection =
    profile.mostrarBolsaBainha ||
    profile.mostrarPlotterRoletes ||
    profile.mostrarBannerAcessorios ||
    profile.mostrarLonaIlhos ||
    profile.mostrarAdesivoOpcoes ||
    profile.mostrarCorteChapa ||
    profile.mostrarBandejaAcm ||
    profile.mostrarMetalon ||
    profile.mostrarFitaDuplaFace ||
    profile.mostrarBlocosOpcoes ||
    profile.mostrarEditorialOpcoes;

  return (
    <div className="space-y-3">
      {/* 1. MATERIAIS MAIS USADOS NESTE SERVIÇO (TODOS OS TIPOS) */}
      <div
        data-testid="tipo-materiais-mais-usados"
        className="rounded-xl border p-3.5 space-y-2.5"
        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-foreground">
              <Star className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
              Materiais mais usados neste serviço ({selectedMatKeys.length})
            </div>
            <p className="text-[11px] text-muted-foreground">
              No orçamento, estes materiais aparecem no topo da lista e os demais compatíveis logo abaixo.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <input
              type="checkbox"
              checked={showAllMats}
              onChange={(e) => setShowAllMats(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
            />
            Mostrar outros formatos
          </label>
        </div>

        {selectedMatObjs.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selectedMatObjs.map((g) => (
              <span
                key={g.profileKey}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: "var(--crm-accent-soft)",
                  borderColor: "var(--crm-accent)",
                  color: "var(--crm-accent)",
                }}
              >
                {g.profileName}
                <button
                  type="button"
                  onClick={() => toggleMatKey(g.profileKey)}
                  className="rounded-full p-0.5 hover:opacity-75"
                  title="Remover dos mais usados"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div
          className="flex h-8 items-center gap-2 rounded-lg border px-2.5"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={matSearch}
            onChange={(e) => setMatSearch(e.target.value)}
            placeholder="Buscar material para marcar como mais usado..."
            className="w-full bg-transparent text-xs outline-hidden"
          />
        </div>

        <div
          className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          {filteredMatGroups.length === 0 ? (
            <div className="col-span-full py-2 text-center text-xs text-muted-foreground">
              Nenhum material encontrado para este filtro.
            </div>
          ) : (
            filteredMatGroups.slice(0, 60).map((g) => {
              const checked = selectedMatSet.has(g.profileKey);
              return (
                <button
                  key={g.profileKey}
                  type="button"
                  onClick={() => toggleMatKey(g.profileKey)}
                  className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition"
                  style={{
                    backgroundColor: checked ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                    borderColor: checked ? "var(--crm-accent)" : "var(--crm-border)",
                    color: checked ? "var(--crm-accent)" : "var(--crm-text)",
                  }}
                >
                  <span className="truncate font-semibold">{g.profileName}</span>
                  <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                    {g.candidates.length} var.
                    {checked && <Check className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 2. CONFIGURAÇÕES ESPECÍFICAS DO TIPO / MOTOR */}
      {hasAnySpecificSection && (
        <div
          data-testid="tipo-config-especifica-motor"
          className="rounded-xl border p-3.5 space-y-3"
          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-foreground">
            Configurações Padrão deste Serviço (carregadas automaticamente no Orçamento)
          </div>

          {/* BOLSA / BAINHA (Banner e Lona) */}
          {profile.mostrarBolsaBainha && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-xs font-bold text-foreground">Acabamento de borda:</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    data-testid="tipo-toggle-bolsa"
                    checked={sobraTipoAtivo === "bolsa"}
                    onChange={(e) => {
                      if (e.target.checked) {
                        onPatchCfg({
                          sobra_acabamento_padrao: {
                            ...sobraCfg,
                            enabled: true,
                            tipoSobra: "bolsa",
                            modo: sobraCfg.tipoSobra === "bolsa" ? sobraCfg.modo : "cima_baixo",
                            valorCm: sobraCfg.tipoSobra === "bolsa" ? sobraCfg.valorCm : 12,
                          },
                        });
                      } else {
                        onPatchCfg({
                          sobra_acabamento_padrao: { ...sobraCfg, enabled: false, tipoSobra: undefined },
                        });
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  Bolsa
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    data-testid="tipo-toggle-bainha"
                    checked={sobraTipoAtivo === "bainha"}
                    onChange={(e) => {
                      if (e.target.checked) {
                        onPatchCfg({
                          sobra_acabamento_padrao: {
                            ...sobraCfg,
                            enabled: true,
                            tipoSobra: "bainha",
                            modo: sobraCfg.tipoSobra === "bainha" ? sobraCfg.modo : "todos_4",
                            valorCm: sobraCfg.tipoSobra === "bainha" ? sobraCfg.valorCm : 5,
                          },
                        });
                      } else {
                        onPatchCfg({
                          sobra_acabamento_padrao: { ...sobraCfg, enabled: false, tipoSobra: undefined },
                        });
                      }
                    }}
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  Bainha
                </label>
              </div>

              {sobraCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Posição da {sobraTipoAtivo === "bainha" ? "bainha" : "bolsa"}
                    </span>
                    <select
                      value={sobraCfg.modo}
                      onChange={(e) =>
                        onPatchCfg({
                          sobra_acabamento_padrao: {
                            ...sobraCfg,
                            modo: e.target.value as SobraAcabamentoConfig["modo"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="cima_baixo">2 lados — Cima e Baixo</option>
                      <option value="laterais">2 lados — Laterais (Esq./Dir.)</option>
                      <option value="todos_4">4 lados — Todos os lados (Ilhós)</option>
                      <option value="menor_2">2 lados menores (automático)</option>
                      <option value="maior_2">2 lados maiores (automático)</option>
                      <option value="um_lado">Apenas 1 lado</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Tamanho por lado (cm)
                    </span>
                    <NumericInput
                      min={0}
                      max={200}
                      step={0.5}
                      value={sobraCfg.valorCm}
                      onValueChange={(val) =>
                        onPatchCfg({
                          sobra_acabamento_padrao: { ...sobraCfg, valorCm: Math.max(0, val) },
                        })
                      }
                      className="h-8 w-24 rounded-lg border px-2 text-xs font-mono font-bold outline-hidden"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* PLOTTER / BOBINA (Roletes & Espaçamento) */}
          {profile.mostrarPlotterRoletes && (
            <div
              className="flex flex-wrap items-end gap-3 rounded-lg border p-2.5"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <span className="text-xs font-bold text-foreground self-center">Plotter / Bobina:</span>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-muted-foreground">Margem Roletes (cm/lado)</span>
                <NumericInput
                  min={0}
                  max={20}
                  step={0.5}
                  value={bobCfg.margemRoletesCm}
                  onValueChange={(v) =>
                    onPatchCfg({ bobina_nesting_padrao: { ...bobCfg, margemRoletesCm: Math.max(0, v) } })
                  }
                  className="h-8 w-24 rounded-lg border px-2 text-xs font-mono outline-hidden"
                  style={{ borderColor: "var(--crm-border-strong)" }}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-muted-foreground">Espaço entre peças (mm)</span>
                <NumericInput
                  min={0}
                  max={200}
                  step={1}
                  value={bobCfg.espacamentoPecasMm}
                  onValueChange={(v) =>
                    onPatchCfg({ bobina_nesting_padrao: { ...bobCfg, espacamentoPecasMm: Math.max(0, v) } })
                  }
                  className="h-8 w-24 rounded-lg border px-2 text-xs font-mono outline-hidden"
                  style={{ borderColor: "var(--crm-border-strong)" }}
                />
              </label>
            </div>
          )}

          {/* ACESSÓRIOS DE BANNER */}
          {profile.mostrarBannerAcessorios && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={bannerCfg.enabled}
                  onChange={(e) =>
                    onPatchCfg({ banner_config: { ...bannerCfg, enabled: e.target.checked } })
                  }
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                Incluir Acessórios de Banner (Bastão, Cordão e Ponteiras)
              </label>
              {bannerCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={bannerCfg.incluirBastao}
                      onChange={(e) =>
                        onPatchCfg({ banner_config: { ...bannerCfg, incluirBastao: e.target.checked } })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Bastão
                  </label>
                  {bannerCfg.incluirBastao && (
                    <>
                      <select
                        value={bannerCfg.tipoBastao}
                        onChange={(e) =>
                          onPatchCfg({
                            banner_config: {
                              ...bannerCfg,
                              tipoBastao: e.target.value as "madeira" | "aluminio",
                            },
                          })
                        }
                        className="h-8 rounded-lg border px-2 text-xs font-semibold"
                        style={{ borderColor: "var(--crm-border-strong)" }}
                      >
                        <option value="madeira">Madeira</option>
                        <option value="aluminio">Alumínio</option>
                      </select>
                      <label className="flex items-center gap-1 text-xs">
                        <span className="text-muted-foreground">R$/m</span>
                        <NumericInput
                          min={0}
                          step={0.1}
                          value={bannerCfg.custoBastaoMetro}
                          onValueChange={(v) =>
                            onPatchCfg({ banner_config: { ...bannerCfg, custoBastaoMetro: v } })
                          }
                          className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                          style={{ borderColor: "var(--crm-border-strong)" }}
                        />
                      </label>
                    </>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={bannerCfg.incluirCordao}
                      onChange={(e) =>
                        onPatchCfg({ banner_config: { ...bannerCfg, incluirCordao: e.target.checked } })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Cordão
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={bannerCfg.incluirPonteiras}
                      onChange={(e) =>
                        onPatchCfg({ banner_config: { ...bannerCfg, incluirPonteiras: e.target.checked } })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Ponteiras
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ILHÓS E REFORÇO DE LONA */}
          {profile.mostrarLonaIlhos && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={lonaCfg.enabled}
                  onChange={(e) =>
                    onPatchCfg({ lona_ilhos_config: { ...lonaCfg, enabled: e.target.checked } })
                  }
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                Incluir Ilhós e Reforço de Lona
              </label>
              {lonaCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Distribuição</span>
                    <select
                      value={lonaCfg.modoIlhos}
                      onChange={(e) =>
                        onPatchCfg({
                          lona_ilhos_config: {
                            ...lonaCfg,
                            modoIlhos: e.target.value as LonaIlhosConfig["modoIlhos"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="espacamento">Por espaçamento (cm)</option>
                      <option value="cantos">Somente nos 4 cantos</option>
                      <option value="manual">Quantidade manual</option>
                    </select>
                  </label>
                  {lonaCfg.modoIlhos === "espacamento" && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[11px] font-semibold text-muted-foreground">A cada (cm)</span>
                      <NumericInput
                        min={10}
                        max={200}
                        value={lonaCfg.espacamentoCm}
                        onValueChange={(v) =>
                          onPatchCfg({ lona_ilhos_config: { ...lonaCfg, espacamentoCm: v } })
                        }
                        className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                        style={{ borderColor: "var(--crm-border-strong)" }}
                      />
                    </label>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                    <input
                      type="checkbox"
                      checked={lonaCfg.incluirCordaoReforco}
                      onChange={(e) =>
                        onPatchCfg({
                          lona_ilhos_config: { ...lonaCfg, incluirCordaoReforco: e.target.checked },
                        })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Cordão reforço
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                    <input
                      type="checkbox"
                      checked={lonaCfg.incluirAbracadeiras}
                      onChange={(e) =>
                        onPatchCfg({
                          lona_ilhos_config: { ...lonaCfg, incluirAbracadeiras: e.target.checked },
                        })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Abraçadeiras
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ADESIVO / VINIL / RECORTE */}
          {profile.mostrarAdesivoOpcoes && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={adesivoCfg.enabled}
                  onChange={(e) =>
                    onPatchCfg({ adesivo_config: { ...adesivoCfg, enabled: e.target.checked } })
                  }
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                Pré-configurar Recorte, Laminação e Máscara do Adesivo
              </label>
              {adesivoCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Tipo de Corte</span>
                    <select
                      value={adesivoCfg.tipoCorte}
                      onChange={(e) =>
                        onPatchCfg({
                          adesivo_config: {
                            ...adesivoCfg,
                            tipoCorte: e.target.value as AdesivoConfig["tipoCorte"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="sem_corte">Sem corte especial</option>
                      <option value="meio_corte_digital">Meio-corte digital</option>
                      <option value="recorte_eletronico">Recorte eletrônico</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Laminação</span>
                    <select
                      value={adesivoCfg.laminacao}
                      onChange={(e) =>
                        onPatchCfg({
                          adesivo_config: {
                            ...adesivoCfg,
                            laminacao: e.target.value as AdesivoConfig["laminacao"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="sem_laminacao">Sem laminação</option>
                      <option value="bopp_brilho">BOPP Brilho</option>
                      <option value="bopp_fosco">BOPP Fosco</option>
                      <option value="cristal_liquido">Cristal Líquido / UV</option>
                    </select>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                    <input
                      type="checkbox"
                      checked={adesivoCfg.depilacaoManual}
                      onChange={(e) =>
                        onPatchCfg({ adesivo_config: { ...adesivoCfg, depilacaoManual: e.target.checked } })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Depilação
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                    <input
                      type="checkbox"
                      checked={adesivoCfg.mascaraTransferencia}
                      onChange={(e) =>
                        onPatchCfg({
                          adesivo_config: { ...adesivoCfg, mascaraTransferencia: e.target.checked },
                        })
                      }
                      className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                    />
                    Máscara transferência
                  </label>
                </div>
              )}
            </div>
          )}

          {/* CORTE DE CHAPA RÍGIDA (Serra / Router CNC / Laser) */}
          {profile.mostrarCorteChapa && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold">Corte / Nesting Padrão da Chapa:</span>
                  <div className="inline-flex rounded-md border p-0.5 text-xs" style={{ borderColor: "var(--crm-border-strong)" }}>
                    {(
                      [
                        { id: "padrao_serra", label: "Padrão / Serra" },
                        { id: "router_cnc", label: "Router CNC" },
                        { id: "laser", label: "Corte a Laser" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const base = defaultCorteChapaConfig(opt.id as CorteChapaModo);
                          onPatchCfg({
                            corte_chapa_padrao: { ...corteChapaCfg, ...base, modoCorte: opt.id },
                          });
                        }}
                        className="rounded-md px-2 py-0.5 font-semibold transition"
                        style={{
                          backgroundColor:
                            corteChapaCfg.modoCorte === opt.id ? "var(--crm-accent)" : "transparent",
                          color:
                            corteChapaCfg.modoCorte === opt.id ? "var(--crm-accent-fg)" : "var(--crm-text)",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-muted-foreground">Cobrança:</span>
                  <select
                    value={cfg.chapa_modo_cobranca_padrao ?? "auto"}
                    onChange={(e) =>
                      onPatchCfg({
                        chapa_modo_cobranca_padrao: e.target.value as
                          | "auto"
                          | "fracao_m2"
                          | "chapa_inteira",
                      })
                    }
                    className="h-7 rounded-md border px-2 text-xs font-semibold"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="auto">Padrão do material</option>
                    <option value="fracao_m2">Fração m² (retalho)</option>
                    <option value="chapa_inteira">Chapa inteira</option>
                  </select>
                </label>
              </div>

              {corteChapaCfg.modoCorte === "padrao_serra" && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Espaçamento corte (mm)</span>
                    <NumericInput
                      min={0}
                      max={50}
                      value={corteChapaCfg.espacamentoPadraoMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, espacamentoPadraoMm: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Margem borda (mm)</span>
                    <NumericInput
                      min={0}
                      max={100}
                      value={corteChapaCfg.margemBordaMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, margemBordaMm: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                </div>
              )}

              {corteChapaCfg.modoCorte === "router_cnc" && (
                <div className="flex flex-wrap items-end gap-2.5 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Fresa</span>
                    <select
                      value={corteChapaCfg.tipoFresa}
                      onChange={(e) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, tipoFresa: e.target.value } })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      {FRESA_ROUTER_OPCOES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Ø Fresa (mm)</span>
                    <select
                      value={corteChapaCfg.diametroFresaMm}
                      onChange={(e) =>
                        onPatchCfg({
                          corte_chapa_padrao: {
                            ...corteChapaCfg,
                            diametroFresaMm: Number(e.target.value),
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 font-mono text-xs font-bold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      {DIAMETROS_FRESA_MM.map((d) => (
                        <option key={d} value={d}>
                          {d} mm
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Folga seg. (mm)</span>
                    <NumericInput
                      min={0}
                      max={50}
                      value={corteChapaCfg.folgaSegurancaMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, folgaSegurancaMm: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Borda (mm)</span>
                    <NumericInput
                      min={0}
                      max={100}
                      value={corteChapaCfg.margemBordaMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, margemBordaMm: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Passes Z</span>
                    <NumericInput
                      min={1}
                      max={20}
                      value={corteChapaCfg.passesZ}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, passesZ: Math.max(1, Math.round(v)) } })
                      }
                      className="h-8 w-16 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <span className="mb-1 rounded-md bg-info-bg px-2 py-1 font-mono text-[11px] font-bold text-info-fg">
                    Espaço real: {corteSpacing.totalMm} mm
                  </span>
                </div>
              )}

              {corteChapaCfg.modoCorte === "laser" && (
                <div className="flex flex-wrap items-end gap-2.5 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Operação</span>
                    <select
                      value={corteChapaCfg.operacaoLaser}
                      onChange={(e) =>
                        onPatchCfg({
                          corte_chapa_padrao: {
                            ...corteChapaCfg,
                            operacaoLaser: e.target.value as CorteChapaConfig["operacaoLaser"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="corte">Corte</option>
                      <option value="gravacao">Gravação</option>
                      <option value="corte_gravacao">Corte + Gravação</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Potência (%)</span>
                    <NumericInput
                      min={1}
                      max={100}
                      value={corteChapaCfg.potenciaPct}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, potenciaPct: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Vel. (mm/s)</span>
                    <NumericInput
                      min={1}
                      max={1000}
                      value={corteChapaCfg.velocidadeMmS}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, velocidadeMmS: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Passes</span>
                    <NumericInput
                      min={1}
                      max={20}
                      value={corteChapaCfg.passesLaser}
                      onValueChange={(v) =>
                        onPatchCfg({
                          corte_chapa_padrao: { ...corteChapaCfg, passesLaser: Math.max(1, Math.round(v)) },
                        })
                      }
                      className="h-8 w-16 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Kerf (mm)</span>
                    <NumericInput
                      min={0}
                      max={5}
                      step={0.1}
                      value={corteChapaCfg.kerfMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, kerfMm: v } })
                      }
                      className="h-8 w-18 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Folga (mm)</span>
                    <NumericInput
                      min={0}
                      max={30}
                      step={0.1}
                      value={corteChapaCfg.folgaLaserMm}
                      onValueChange={(v) =>
                        onPatchCfg({ corte_chapa_padrao: { ...corteChapaCfg, folgaLaserMm: v } })
                      }
                      className="h-8 w-18 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* BANDEJA ACM / DOBRAS (Fachada ACM) */}
          {profile.mostrarBandejaAcm && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <div className="text-xs font-bold">Bandeja ACM / Dobras Padrão</div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Formato</span>
                  <select
                    value={chapaAcmCfg.tipoServico}
                    onChange={(e) =>
                      onPatchCfg({
                        chapa_config: {
                          ...chapaAcmCfg,
                          tipoServico: e.target.value as ChapaAcmConfig["tipoServico"],
                        },
                      })
                    }
                    className="h-8 rounded-lg border px-2 text-xs font-semibold"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="bandeja_acm">Bandeja ACM Dobrada</option>
                    <option value="chapa_plana">Chapa Plana</option>
                    <option value="totem">Totem</option>
                  </select>
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Dobra padrão (cm)</span>
                  <NumericInput
                    min={0}
                    max={30}
                    step={0.5}
                    value={chapaAcmCfg.dobraSuperiorCm}
                    onValueChange={(v) =>
                      onPatchCfg({
                        chapa_config: {
                          ...chapaAcmCfg,
                          dobraUniforme: true,
                          dobraSuperiorCm: v,
                          dobraInferiorCm: v,
                          dobraEsquerdaCm: v,
                          dobraDireitaCm: v,
                        },
                      })
                    }
                    className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Junta dilatação (cm)</span>
                  <NumericInput
                    min={0}
                    max={10}
                    step={0.5}
                    value={chapaAcmCfg.juntaDilatacaoCm}
                    onValueChange={(v) =>
                      onPatchCfg({ chapa_config: { ...chapaAcmCfg, juntaDilatacaoCm: v } })
                    }
                    className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* ESTRUTURA METÁLICA (METALON) */}
          {profile.mostrarMetalon && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  data-testid="tipo-toggle-metalon"
                  checked={metalonCfg.enabled}
                  onChange={(e) =>
                    onPatchCfg({
                      metalon_config_padrao: { ...metalonCfg, enabled: e.target.checked },
                    })
                  }
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                Usar Estrutura Metálica (Metalon) por padrão
              </label>
              {metalonCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Perfil Metalon</span>
                    <select
                      value={`${metalonCfg.perfilLarguraMm}x${metalonCfg.perfilAlturaMm}`}
                      onChange={(e) => {
                        const found = PERFIS_METALON_PRESETS.find(
                          (p) => `${p.w}x${p.h}` === e.target.value,
                        );
                        if (!found) return;
                        onPatchCfg({
                          metalon_config_padrao: {
                            ...metalonCfg,
                            perfilLarguraMm: found.w,
                            perfilAlturaMm: found.h,
                            custoPorBarra: found.barra,
                            pesoPorMetroKg: found.kgM,
                          },
                        });
                      }}
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      {PERFIS_METALON_PRESETS.map((p) => (
                        <option key={p.label} value={`${p.w}x${p.h}`}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Travessas a cada (cm)</span>
                    <NumericInput
                      min={20}
                      max={300}
                      value={metalonCfg.espacamentoVerticalMaxCm}
                      onValueChange={(v) =>
                        onPatchCfg({
                          metalon_config_padrao: { ...metalonCfg, espacamentoVerticalMaxCm: v },
                        })
                      }
                      className="h-8 w-24 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Custo barra 6m (R$)</span>
                    <NumericInput
                      min={0}
                      step={1}
                      value={metalonCfg.custoPorBarra}
                      onValueChange={(v) =>
                        onPatchCfg({ metalon_config_padrao: { ...metalonCfg, custoPorBarra: v } })
                      }
                      className="h-8 w-24 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* FITA DUPLA FACE (Placas CNC) */}
          {profile.mostrarFitaDuplaFace && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={fitaCfg.enabled}
                  onChange={(e) =>
                    onPatchCfg({ fita_dupla_face_config: { ...fitaCfg, enabled: e.target.checked } })
                  }
                  className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                />
                Incluir Fita Dupla Face VHB por padrão
              </label>
              {fitaCfg.enabled && (
                <div className="flex flex-wrap items-end gap-3 border-t pt-2" style={{ borderColor: "var(--crm-border)" }}>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Aplicação</span>
                    <select
                      value={fitaCfg.modo}
                      onChange={(e) =>
                        onPatchCfg({
                          fita_dupla_face_config: {
                            ...fitaCfg,
                            modo: e.target.value as FitaDuplaFaceConfig["modo"],
                          },
                        })
                      }
                      className="h-8 rounded-lg border px-2 text-xs font-semibold"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    >
                      <option value="perimetro">Perímetro completo</option>
                      <option value="tiras_verticais">Tiras verticais</option>
                      <option value="topo_base">Topo e base</option>
                      <option value="manual">Metragem manual</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Custo (R$/m)</span>
                    <NumericInput
                      min={0}
                      step={0.1}
                      value={fitaCfg.custoMetroLinear}
                      onValueChange={(v) =>
                        onPatchCfg({ fita_dupla_face_config: { ...fitaCfg, custoMetroLinear: v } })
                      }
                      className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                      style={{ borderColor: "var(--crm-border-strong)" }}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* BLOCOS & TALÕES */}
          {profile.mostrarBlocosOpcoes && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <div className="text-xs font-bold">Configuração Padrão de Bloco / Talão</div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Vias padrão</span>
                  <NumericInput
                    min={1}
                    max={20}
                    value={cfg.num_vias_padrao ?? 2}
                    onValueChange={(v) => onPatchCfg({ num_vias_padrao: Math.max(1, Math.round(v)) })}
                    className="h-8 w-20 rounded-lg border px-2 font-mono text-xs"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Folhas / Jogos por bloco</span>
                  <NumericInput
                    min={1}
                    max={500}
                    value={cfg.folhas_por_bloco_padrao ?? 50}
                    onValueChange={(v) =>
                      onPatchCfg({ folhas_por_bloco_padrao: Math.max(1, Math.round(v)) })
                    }
                    className="h-8 w-24 rounded-lg border px-2 font-mono text-xs"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                  <input
                    type="checkbox"
                    checked={blocoCapaCfg.incluirCapa}
                    onChange={(e) =>
                      onPatchCfg({
                        bloco_capa_contracapa_padrao: { ...blocoCapaCfg, incluirCapa: e.target.checked },
                      })
                    }
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  Capa
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                  <input
                    type="checkbox"
                    checked={blocoCapaCfg.incluirContracapa}
                    onChange={(e) =>
                      onPatchCfg({
                        bloco_capa_contracapa_padrao: {
                          ...blocoCapaCfg,
                          incluirContracapa: e.target.checked,
                        },
                      })
                    }
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  Contracapa
                </label>
              </div>
            </div>
          )}

          {/* EDITORIAL (Revistas & Livros) */}
          {profile.mostrarEditorialOpcoes && (
            <div
              className="rounded-lg border p-2.5 space-y-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
            >
              <div className="text-xs font-bold">Configuração Padrão de Editorial / Cadernos</div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Págs / Caderno</span>
                  <select
                    value={cfg.paginas_por_caderno ?? 16}
                    onChange={(e) =>
                      onPatchCfg({ paginas_por_caderno: parseInt(e.target.value, 10) || 16 })
                    }
                    className="h-8 rounded-lg border px-2 text-xs font-semibold"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value={4}>4 págs</option>
                    <option value={8}>8 págs</option>
                    <option value={16}>16 págs</option>
                    <option value={32}>32 págs</option>
                  </select>
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Encadernação</span>
                  <select
                    value={editorialCfg.tipoEncadernacao}
                    onChange={(e) =>
                      onPatchCfg({
                        editorial_config: {
                          ...editorialCfg,
                          enabled: true,
                          tipoEncadernacao: e.target.value as EditorialConfig["tipoEncadernacao"],
                        },
                      })
                    }
                    className="h-8 rounded-lg border px-2 text-xs font-semibold"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="grampo_cavalo">Grampo Cavalo</option>
                    <option value="lombada_quadrada">Lombada Quadrada (PUR / Hot-Melt)</option>
                    <option value="wire_o">Wire-o / Espiral</option>
                    <option value="dobra_simples">Dobra Simples</option>
                  </select>
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">Laminação Capa</span>
                  <select
                    value={editorialCfg.laminacaoCapa}
                    onChange={(e) =>
                      onPatchCfg({
                        editorial_config: {
                          ...editorialCfg,
                          enabled: true,
                          laminacaoCapa: e.target.value as EditorialConfig["laminacaoCapa"],
                        },
                      })
                    }
                    className="h-8 rounded-lg border px-2 text-xs font-semibold"
                    style={{ borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="sem_laminacao">Sem laminação</option>
                    <option value="bopp_fosco">BOPP Fosco</option>
                    <option value="bopp_brilho">BOPP Brilho</option>
                  </select>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold pb-1.5">
                  <input
                    type="checkbox"
                    checked={editorialCfg.refileTrilateral}
                    onChange={(e) =>
                      onPatchCfg({
                        editorial_config: {
                          ...editorialCfg,
                          enabled: true,
                          refileTrilateral: e.target.checked,
                        },
                      })
                    }
                    className="h-3.5 w-3.5 accent-[var(--crm-accent)]"
                  />
                  Refile trilateral
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. ACABAMENTOS PADRÃO DESTE SERVIÇO (TODOS OS TIPOS) */}
      {activeFinishes.length > 0 && (
        <div
          className="rounded-xl border p-3.5 space-y-2.5"
          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-foreground">
              Acabamentos padrão deste serviço ({selectedAcabCodes.length})
            </div>
            <div
              className="flex h-7 w-full max-w-xs items-center gap-1.5 rounded-lg border px-2"
              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
            >
              <Search className="h-3 w-3 shrink-0 text-muted-foreground" />
              <input
                type="text"
                value={acabSearch}
                onChange={(e) => setAcabSearch(e.target.value)}
                placeholder="Filtrar acabamentos..."
                className="w-full bg-transparent text-xs outline-hidden"
              />
            </div>
          </div>

          <div
            className="grid max-h-32 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2"
            style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
          >
            {filteredFinishes.slice(0, 60).map((f) => {
              const code = f.preset_origem_codigo || f.id;
              const checked = selectedAcabSet.has(code);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleAcabCode(code)}
                  className="flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-left text-xs transition"
                  style={{
                    backgroundColor: checked ? "var(--crm-accent-soft)" : "var(--crm-surface)",
                    borderColor: checked ? "var(--crm-accent)" : "var(--crm-border)",
                    color: checked ? "var(--crm-accent)" : "var(--crm-text)",
                  }}
                >
                  <span className="truncate font-semibold">{f.nome}</span>
                  {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
