"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  Calculator,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Eye,
  FileCheck2,
  History,
  LayoutGrid,
  Link2,
  MessageCircle,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ClienteHistoricoModal } from "@/components/metrikgraf/orcamentos/ClienteHistoricoModal";
import {
  Ge4PainelDireito,
  type Ge4RightTabId,
} from "@/components/metrikgraf/orcamentos/Ge4PainelDireito";
import { Ge4PlanoTechGrid } from "@/components/metrikgraf/orcamentos/Ge4PlanoTechGrid";
import { PainelAcabamentosModal } from "@/components/metrikgraf/orcamentos/PainelAcabamentosModal";
import { VisaoGeralItensPanel } from "@/components/metrikgraf/orcamentos/VisaoGeralItensPanel";
import {
  QuickCadastroModal,
  type QuickCadastroKind,
} from "@/components/metrikgraf/orcamentos/QuickCadastroModal";
import { PainelCvEstruturaAcm } from "@/components/metrikgraf/orcamentos/PainelCvEstruturaAcm";
import { PainelVisualInterativo } from "@/components/metrikgraf/orcamentos/PainelVisualInterativo";
import {
  flushActiveSafeInputs,
  SafeLiveInput,
} from "@/components/metrikgraf/orcamentos/SafeNumericInput";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { isMachineCompatibleWithPlano } from "@/lib/metrikgraf/orcamentos/machineRules";
import {
  formatUnidadeComercialLabel,
  getFatorUnidadeComercial,
  parseLocaleNumber,
  resolveQuantidadeProducao,
} from "@/lib/metrikgraf/orcamentos/numberFormat";
import {
  getSemaforoMargemInfo,
  type DescontoTipoOrcamento,
} from "@/lib/metrikgraf/orcamentos/fechamento";
import {
  collectDraftFieldErrors,
  filterOrcamentosDoCliente,
} from "@/lib/metrikgraf/orcamentos/validation";
import { apiClient } from "@/lib/api/client";
import { focusOrOpenInboxConversation } from "@/lib/ui/workspace-tabs";
import type {
  FinishRecord,
  MachineRecord,
  SubstrateRecord,
} from "@/lib/metrikgraf/cadastros/defaults";
import {
  filtrarSubstratosCompativeis,
  resolverMotorOrcamento,
} from "@/lib/metrikgraf/orcamentos/compatibilidade";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
  inferSubstrateSpec,
  type SubstrateVariationCandidate,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import {
  calcularVendaPorMargemReal,
  calcularVendaPorUnitario,
  round,
} from "@/lib/metrikgraf/engine";
import { formatNumberBR } from "@/lib/metrikgraf/format";
import { parseGe4MontagemInput } from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import {
  calcularOrcamentoCompleto,
  getMachineDensityModes,
  type CalculatedOrcamentoResult,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  avaliarElegibilidadeCv,
  formatCoresLabel,
  isImpressaoTerceiros,
  isTipoTerceirizacao,
  MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
  normalizeCoresInput,
} from "@/lib/metrikgraf/orcamentos/cvRules";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  TIPO_TERCEIRIZACAO_FALLBACK_ID,
  clientRecordToSnapshot,
  createBlankPlanoOrcamento,
  createFinishDraftFromCadastro,
  createOrcamentoItemFromProduto,
  inferDefaultPlanoForAcabamento,
  type CondicaoPagamentoConfig,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  FormaPagamentoOrcamento,
  OrcamentoItemDraft,
  OrcamentoPlanoDraft,
  OrcamentoStatus,
} from "@/lib/metrikgraf/validators/orcamentos";

export interface OrcamentoEditorViewProps {
  draft: OrcamentoRecord;
  empresaNome?: string;
  onChangeDraft: (next: OrcamentoRecord) => void;
  clientes: ClienteRecord[];
  tiposOrcamento: ProdutoTemplateRecord[];
  catalog: CatalogoCalculo;
  configFinanceira: ConfigFinanceiraCompleta;
  podeVerCustos: boolean;
  saving: boolean;
  hasUnsavedChanges?: boolean;
  showValidationErrors?: boolean;
  orcamentosHistorico?: OrcamentoRecord[];
  onOpenOtherOrcamento?: (orc: OrcamentoRecord) => void;
  savingContact?: boolean;
  generatingProposal?: boolean;
  generatingOs?: boolean;
  sendingWhatsApp?: boolean;
  copyingLink?: boolean;
  whatsAppSyncInfo?: {
    enviadoEm: string | null;
    avancouEtapa: boolean;
    etapaNome?: string | null;
    simulado?: boolean;
  } | null;
  onBackToList: () => void;
  onSave: (asNewRevision?: boolean) => void;
  onSaveAsContact: () => void;
  onOpenNewClientModal?: () => void;
  onGenerateProposal: () => void;
  onGenerateOs?: () => void;
  onSendWhatsApp?: () => void;
  onCopyPublicLink?: () => void;
  onOpenPdf: () => void;
  onOpenMemoria: () => void;
  onOpenMultiQtd: (itemIndex: number) => void;
  onCalculatedChange?: (calc: CalculatedOrcamentoResult) => void;
  onCatalogAddSubstrato?: (saved: SubstrateRecord) => void;
  onCatalogAddAcabamento?: (saved: FinishRecord) => void;
  onCatalogAddMaquina?: (saved: MachineRecord) => void;
}

function mapCondicaoToForma(forma: string): FormaPagamentoOrcamento {
  const f = forma.toLowerCase();
  if (f.includes("dinheiro")) return "Dinheiro";
  if (f.includes("deb")) return "CartaoDebito";
  if (f.includes("cred")) return "CartaoCredito";
  if (f.includes("boleto") || f.includes("fatur")) return "BoletoPJ";
  return "Pix";
}

function sortVariationCandidates(
  candidates: SubstrateVariationCandidate[],
): SubstrateVariationCandidate[] {
  return [...candidates].sort((a, b) => {
    const aGram = a.substrate.gramatura_g || 0;
    const bGram = b.substrate.gramatura_g || 0;
    const aEsp = a.substrate.espessura_mm || 0;
    const bEsp = b.substrate.espessura_mm || 0;
    if (
      a.substrate.formato_tipo === "chapa" ||
      (aGram === 0 && bGram === 0 && (aEsp > 0 || bEsp > 0))
    ) {
      if (aEsp !== bEsp) return aEsp - bEsp;
    } else if (aGram !== bGram) {
      return aGram - bGram;
    }
    if (a.substrate.largura_mm !== b.substrate.largura_mm) {
      return a.substrate.largura_mm - b.substrate.largura_mm;
    }
    return a.especificacao.localeCompare(b.especificacao, "pt-BR", { numeric: true });
  });
}

function formatVariationShortUnit(unit: string): string {
  const u = (unit || "").toLowerCase();
  if (u === "folha") return "fl";
  if (u === "m2" || u === "m²") return "m²";
  if (u === "chapa") return "ch";
  if (u === "barra") return "br";
  return u || "un";
}

function formatDateBrShort(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yy}-${hh}:${mi}`;
}

/** Input inteiro livre para dias úteis (permite apagar com Backspace e digitar normalmente). */
function PrazoDiasInput({
  value,
  min = 1,
  max = 365,
  onChangeValue,
  className = "",
}: {
  value: number;
  min?: number;
  max?: number;
  onChangeValue: (n: number) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(value));

  const commit = () => {
    setEditing(false);
    const digits = text.replace(/\D+/g, "");
    if (!digits) {
      setText(String(value));
      return;
    }
    const parsed = parseInt(digits, 10);
    if (!Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setText(String(clamped));
    if (clamped !== value) {
      onChangeValue(clamped);
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={editing ? text : String(value)}
      onFocus={(e) => {
        setText(String(value));
        setEditing(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const onlyDigits = e.target.value.replace(/\D+/g, "").slice(0, 3);
        setText(onlyDigits);
        if (onlyDigits) {
          const parsed = parseInt(onlyDigits, 10);
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max && parsed !== value) {
            onChangeValue(parsed);
          }
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setText(String(value));
          setEditing(false);
          e.currentTarget.blur();
        }
      }}
      className={className}
    />
  );
}

/** Input controlado com recálculo ao vivo (nunca trava Backspace nem perde dígitos ao salvar). */
function SafeTextInput({
  value,
  onCommit,
  placeholder,
  title,
  className = "",
  align = "left",
  live = true,
  debounceMs = 180,
  liveCommitEmpty = false,
  inputMode,
}: {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
  title?: string;
  className?: string;
  align?: "left" | "right" | "center";
  live?: boolean;
  debounceMs?: number;
  liveCommitEmpty?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <SafeLiveInput
      value={value}
      onCommit={onCommit}
      placeholder={placeholder}
      title={title}
      className={className}
      align={align}
      live={live}
      debounceMs={debounceMs}
      liveCommitEmpty={liveCommitEmpty}
      inputMode={inputMode}
    />
  );
}

function buildFallbackCalculated(draft: OrcamentoRecord): CalculatedOrcamentoResult {
  const total = draft.valorTotalCalculado ?? 0;
  return {
    itens: draft.itens.map((it, idx) => {
      const itemTotal = draft.itens.length === 1 && idx === 0 ? total : 0;
      const qty = Math.max(1, it.quantidade || 1);
      return {
        itemId: it.id,
        tituloServico: it.tituloServico,
        quantidade: it.quantidade,
        unidadeComercial: it.unidadeComercial,
        prazoDiasUteis: it.prazoDiasUteis,
        planos: it.planos.map((pl) => ({
          planoId: pl.id,
          planoNome: pl.nome,
          substrate: null,
          machine: null,
          substratoTipo: "folha",
          custoHoraRkwAuto: 0,
          custoHoraRkwAplicado: 0,
          custoUnitarioSubstratoAuto: 0,
          custoUnitarioSubstratoAplicado: 0,
          pecasPorFolha: 1,
          folhasLiquidasMaquina: 1,
          folhasBrutasMaquina: 1,
          folhasInteirasEstoque: 1,
          folhaMaeWCm: 66,
          folhaMaeHCm: 96,
          corteMaqWCm: 33,
          corteMaqHCm: 32,
          formatoCorteN: 6,
          colunas: 1,
          linhas: 1,
          aparaPct: 0,
          pesoEstimadoKg: 0,
          metrosLinearesBobina: 0,
          metrosQuadradosTotais: 0,
          tempoMinCalculado: 0,
          tempoMinAplicado: 0,
          formatoCorteLabel: "Automático",
          insumoDetalhe: "",
          machineVelocidadeLabel: "",
          custoSubstrato: 0,
          custoImpressaoInsumos: 0,
          custoMaquinaRkw: 0,
          custoMetalon: 0,
          barrasMetalon: 0,
          pesoMetalonKg: 0,
          custoTotalPlano: 0,
          substratoAutoEscolhidoLabel: "Automático",
          substratoOpcoesTestadas: [],
          comparadorMaquinas: [],
          painelInput: {
            itemLabel: it.tituloServico,
            planoNome: pl.nome,
            substratoNome: pl.substratoNome ?? "Substrato padrão",
            substratoTipo: "folha",
            stockWidthCm: 66,
            stockHeightCm: 96,
            comercialWidthCm: pl.larguraCm,
            comercialHeightCm: pl.alturaCm,
            bleedMm: it.sangriaMm,
            gripperMm: 5,
            machineMaxWCm: 33,
            machineMaxHCm: 48.8,
            tiragem: it.quantidade,
            paginasOuVias: pl.paginasOuVias,
            isDuplex: pl.cores.includes("x4") || pl.cores.includes("x1"),
          },
        })),
        acabamentos: [],
        custoSubstratoTotal: 0,
        custoImpressaoTotal: 0,
        custoMaquinaRkwTotal: 0,
        custoMetalonTotal: 0,
        custoAcabamentosTotal: 0,
        custoInsumosAvulsosTotal: 0,
        custoInstalacaoTotal: 0,
        custoMatrizesTotal: 0,
        custoTotalItem: 0,
        rkwRows: [],
        f5Linhas: [],
        areaTotalM2: 0,
        perimetroTotalM: 0,
        folhasBrutasTotal: 0,
        valorVendaItemComTaxas: itemTotal,
        valorUnitarioFinal: itemTotal / qty,
      };
    }),
    custoMaterialTotal: 0,
    custoMaquinaRkwTotal: 0,
    custoAcabamentosTotal: 0,
    custoInstalacaoTotal: 0,
    custoMatrizesInsumosTotal: 0,
    custoTotal: 0,
    impostosAplicadosPct: 0,
    comissaoAplicadaPct: 0,
    margemConfiguradaPct: 0,
    taxaPagamentoPct: 0,
    valorVendaAvista: total,
    valorCalculadoComTaxas: total,
    valorFinalComTaxas: total,
    valorParcela: total,
    exigeEntrada: false,
    valorEntrada: 0,
    valorSaldo: total,
    lucroLiquidoReal: 0,
    margemRealSobreVendaPct: 0,
    semaforoMargem: draft.semaforoMargem ?? "indigo_saudavel",
    hasTotalManualOverride: false,
    overridesDetectados: [],
  };
}

export function OrcamentoEditorView({
  draft,
  empresaNome,
  onChangeDraft,
  clientes,
  tiposOrcamento,
  catalog,
  configFinanceira,
  podeVerCustos,
  saving,
  hasUnsavedChanges = false,
  showValidationErrors = false,
  orcamentosHistorico,
  onOpenOtherOrcamento,
  savingContact,
  generatingProposal,
  generatingOs,
  sendingWhatsApp,
  copyingLink,
  onBackToList,
  onSave,
  onSaveAsContact,
  onOpenNewClientModal,
  onGenerateProposal,
  onGenerateOs,
  onSendWhatsApp,
  onCopyPublicLink,
  onOpenPdf,
  onOpenMemoria,
  onOpenMultiQtd,
  onCalculatedChange,
  onCatalogAddSubstrato,
  onCatalogAddAcabamento,
  onCatalogAddMaquina,
}: OrcamentoEditorViewProps) {
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [activePlanoIdx, setActivePlanoIdx] = useState(0);
  const [visaoGeralOpen, setVisaoGeralOpen] = useState(false);
  const [historicoOpen, setHistoricoOpen] = useState(false);
  const [rightTab, setRightTab] = useState<Ge4RightTabId>("acab");
  const [acabPanelOpen, setAcabPanelOpen] = useState(false);
  const [quickCadastro, setQuickCadastro] = useState<{
    kind: QuickCadastroKind;
    initialName?: string;
    targetPlanoIdx?: number;
  } | null>(null);
  const [nestingExpanded, setNestingExpanded] = useState(false);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);
  const [advancedFinOpen, setAdvancedFinOpen] = useState(false);
  const [serverCalc, setServerCalc] = useState<CalculatedOrcamentoResult | null>(null);
  const [calculatingServer, setCalculatingServer] = useState(false);
  const serverCalcSeqRef = useRef(0);
  const serverCalcMountedRef = useRef(false);
  const condicoesSectionRef = useRef<HTMLElement | null>(null);

  const safeItemIdx = Math.min(activeItemIdx, Math.max(0, draft.itens.length - 1));
  const activeItem = draft.itens[safeItemIdx] ?? draft.itens[0];
  const safePlanoIdx = Math.min(
    activePlanoIdx,
    Math.max(0, (activeItem?.planos.length ?? 1) - 1),
  );
  const activePlano = activeItem?.planos[safePlanoIdx] ?? activeItem?.planos[0];

  const activeTipo = useMemo(
    () =>
      tiposOrcamento.find(
        (t) =>
          (activeItem?.tipoOrcamentoId && t.id === activeItem.tipoOrcamentoId) ||
          (activeItem?.tipoOrcamentoNome &&
            t.nome.toLowerCase() === activeItem.tipoOrcamentoNome.toLowerCase()),
      ),
    [activeItem, tiposOrcamento],
  );

  const fieldErrors = useMemo(
    () => (showValidationErrors ? collectDraftFieldErrors(draft) : null),
    [showValidationErrors, draft],
  );
  const activeItemErrors = activeItem ? fieldErrors?.itens[activeItem.id] : undefined;

  const orcamentosDoCliente = useMemo(
    () =>
      filterOrcamentosDoCliente(
        orcamentosHistorico ?? [],
        draft.cliente,
        draft.contactId,
        draft.id,
      ),
    [orcamentosHistorico, draft.cliente, draft.contactId, draft.id],
  );

  const focusFirstErrorIfAny = () => {
    const errs = collectDraftFieldErrors(draft);
    if (errs.hasErrors) {
      setVisaoGeralOpen(false);
      if (errs.firstInvalidItemIdx !== null) {
        setActiveItemIdx(errs.firstInvalidItemIdx);
        setActivePlanoIdx(0);
      }
    }
  };

  // Atalhos de teclado GE4 (F1, F2, F5, F7, F8, F9, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (nestingExpanded) {
          setNestingExpanded(false);
          return;
        }
        if (clientDropdownOpen) {
          setClientDropdownOpen(false);
        }
        return;
      }
      if (e.key === "F1") {
        e.preventDefault();
        flushActiveSafeInputs();
        onOpenMultiQtd(safeItemIdx);
      } else if (e.key === "F2") {
        e.preventDefault();
        flushActiveSafeInputs();
        if (!saving) onSave(false);
      } else if (e.key === "F5") {
        e.preventDefault();
        flushActiveSafeInputs();
        setRightTab("mem");
      } else if (e.key === "F7") {
        e.preventDefault();
        setRightTab("acab");
      } else if (e.key === "F8") {
        e.preventDefault();
        setRightTab("out");
      } else if (e.key === "F9") {
        e.preventDefault();
        setRightTab("obs");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clientDropdownOpen, nestingExpanded, onOpenMultiQtd, onSave, safeItemIdx, saving]);

  const condicoesPagamento: CondicaoPagamentoConfig[] = useMemo(() => {
    if (
      Array.isArray(configFinanceira.condicoes_pagamento_json) &&
      configFinanceira.condicoes_pagamento_json.length > 0
    ) {
      return configFinanceira.condicoes_pagamento_json;
    }
    return DEFAULT_CONFIG_FINANCEIRA_COMPLETA.condicoes_pagamento_json ?? [];
  }, [configFinanceira.condicoes_pagamento_json]);

  // Perfil sem acesso a custos (atendente/vendedor): solicita recálculo seguro ao servidor
  useEffect(() => {
    if (podeVerCustos) return;
    let cancelled = false;
    const seq = ++serverCalcSeqRef.current;
    const delayMs = serverCalcMountedRef.current ? 220 : 0;
    serverCalcMountedRef.current = true;

    const run = async () => {
      setCalculatingServer(true);
      try {
        const res = await apiClient.post<{
          data?: { calculated?: CalculatedOrcamentoResult };
        }>("/api/v1/mg/orcamentos/calcular", draft);
        if (!cancelled && seq === serverCalcSeqRef.current && res?.data?.calculated) {
          setServerCalc(res.data.calculated);
        }
      } catch {
        // mantém último cálculo exibido em caso de erro de rede temporário
      } finally {
        if (!cancelled && seq === serverCalcSeqRef.current) {
          setCalculatingServer(false);
        }
      }
    };

    if (delayMs === 0) {
      void run();
      return () => {
        cancelled = true;
      };
    }
    const timer = setTimeout(() => {
      void run();
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [draft, podeVerCustos]);

  const calc: CalculatedOrcamentoResult = useMemo(() => {
    if (!podeVerCustos) return serverCalc ?? buildFallbackCalculated(draft);
    return calcularOrcamentoCompleto(
      {
        itens: draft.itens,
        formaPagamento: draft.formaPagamento,
        parcelasCredito: draft.parcelasCredito,
        margemOverridePct: draft.margemOverridePct,
        impostosOverridePct: draft.impostosOverridePct,
        comissaoOverridePct: draft.comissaoOverridePct ?? null,
        taxaFinOverridePct: draft.taxaFinOverridePct ?? null,
        totalManualOverride: draft.totalManualOverride,
        condicaoPagamento: draft.condicaoPagamento,
        entradaPct: draft.entradaPct,
        entradaValorOverride: draft.entradaValorOverride ?? null,
        tjPct: draft.tjPct ?? null,
        cvPct: draft.cvPct ?? null,
        caPct: draft.caPct ?? null,
        cePct: draft.cePct ?? null,
        ciPct: draft.ciPct ?? null,
        ovPct: draft.ovPct ?? null,
        issPct: draft.issPct ?? null,
        icmPct: draft.icmPct ?? null,
        ipiPct: draft.ipiPct ?? null,
        isvPct: draft.isvPct ?? null,
        freteValor: draft.freteValor ?? 0,
        descontoTipo: draft.descontoTipo ?? "percent",
        descontoValor: draft.descontoValor ?? 0,
        acrescimoValor: draft.acrescimoValor ?? 0,
        arredondarPrecoGe4: draft.arredondarPrecoGe4 ?? true,
      },
      catalog,
      configFinanceira,
    );
  }, [catalog, configFinanceira, draft, podeVerCustos, serverCalc]);

  useEffect(() => {
    onCalculatedChange?.(calc);
  }, [calc, onCalculatedChange]);

  const activeItemCalc = calc.itens[safeItemIdx] ?? calc.itens[0];
  const activePlanoCalc = activeItemCalc?.planos[safePlanoIdx] ?? activeItemCalc?.planos[0];
  const activeMachine: MachineRecord | null = activePlanoCalc?.machine ?? null;

  const compatiblePrinters = useMemo(() => {
    const sub = activePlano?.substratoCodigo || activePlano?.substratoPerfilKey
      ? activePlanoCalc?.substrate
      : null;
    return catalog.machines.filter(
      (m) =>
        isMachineCompatibleWithPlano({
          machine: m,
          substrate: sub,
          cores: activePlano?.cores,
          larguraCm: activePlano?.larguraCm,
          alturaCm: activePlano?.alturaCm,
          allowFinishingWhenNoPrint: true,
        }).ok,
    );
  }, [
    activePlano?.alturaCm,
    activePlano?.cores,
    activePlano?.larguraCm,
    activePlano?.substratoCodigo,
    activePlano?.substratoPerfilKey,
    activePlanoCalc?.substrate,
    catalog.machines,
  ]);

  const activeDensityModes = useMemo(
    () => (activeMachine ? getMachineDensityModes(activeMachine) : []),
    [activeMachine],
  );

  const activeSubstrates = useMemo(
    () => catalog.substrates.filter((s) => s.ativo !== false),
    [catalog.substrates],
  );

  const substrateProfileGroups = useMemo(
    () =>
      buildSubstrateProfileGroups(activeSubstrates).sort((a, b) =>
        a.profileName.localeCompare(b.profileName, "pt-BR"),
      ),
    [activeSubstrates],
  );

  const filteredClientes = useMemo(() => {
    const normalizeText = (v: string | null | undefined) =>
      (v ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const qRaw = (draft.cliente.nomeRazao ?? "").trim();
    const qNorm = normalizeText(qRaw);
    const qDigits = qRaw.replace(/\D/g, "");

    if (!qNorm && !qDigits) {
      // Sem filtro digitado: exibe primeiro clientes com CNPJ/documento cadastrado, depois contatos recentes
      const ordered = [...clientes].sort((a, b) => {
        const aHasDoc = Boolean(a.cpf_cnpj && a.cpf_cnpj.replace(/\D/g, "").length >= 11);
        const bHasDoc = Boolean(b.cpf_cnpj && b.cpf_cnpj.replace(/\D/g, "").length >= 11);
        if (aHasDoc !== bHasDoc) return aHasDoc ? -1 : 1;
        return 0;
      });
      return ordered.slice(0, 40);
    }

    return clientes
      .filter((c) => {
        const matchText =
          qNorm.length > 0 &&
          (normalizeText(c.nome_razao).includes(qNorm) ||
            normalizeText(c.nome_fantasia).includes(qNorm) ||
            normalizeText(c.solicitante_nome).includes(qNorm));
        const docDigits = (c.cpf_cnpj ?? "").replace(/\D/g, "");
        const matchDoc = qDigits.length > 0 && docDigits.length > 0 && docDigits.includes(qDigits);
        const telDigits = `${c.telefone_solicitante ?? ""} ${c.telefone_empresa ?? ""}`.replace(/\D/g, "");
        const matchTel = qDigits.length >= 3 && telDigits.includes(qDigits);
        return matchText || matchDoc || matchTel;
      })
      .slice(0, 40);
  }, [clientes, draft.cliente.nomeRazao]);

  const clearItemsManualOverride = (
    itens: OrcamentoItemDraft[],
    onlyActiveItem = false,
  ): OrcamentoItemDraft[] =>
    itens.map((it, idx) =>
      !onlyActiveItem || idx === safeItemIdx
        ? { ...it, valorManualOverride: null }
        : it,
    );

  const updateItem = (
    updater: (it: OrcamentoItemDraft) => OrcamentoItemDraft,
    opts?: { preserveManualOverride?: boolean },
  ) => {
    const nextItens = draft.itens.map((it, idx) => {
      if (idx !== safeItemIdx) return it;
      const updated = updater(it);
      if (opts?.preserveManualOverride) return updated;
      return { ...updated, valorManualOverride: null };
    });
    onChangeDraft({
      ...draft,
      ...(opts?.preserveManualOverride ? {} : { totalManualOverride: null }),
      itens: nextItens,
    });
  };

  const updatePlano = (
    planoIdx: number,
    updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft,
    opts?: { preserveManualOverride?: boolean },
  ) => {
    updateItem(
      (it) => ({
        ...it,
        planos: it.planos.map((pl, idx) => (idx === planoIdx ? updater(pl) : pl)),
      }),
      opts,
    );
  };

  const handleAddItem = () => {
    const novo = createOrcamentoItemFromProduto(null, catalog, draft.itens.length + 1, {
      prefillMedidaEMaquina: false,
    });
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: [...draft.itens, novo],
    });
    setVisaoGeralOpen(false);
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
  };

  const handleDuplicateItemByIdx = (sourceIdx: number) => {
    const src = draft.itens[sourceIdx];
    if (!src) return;
    const stamp = Date.now();
    const cloned = structuredClone(src);
    const idMap = new Map<string, string>();
    cloned.id = `itm-${stamp}-${draft.itens.length + 1}`;
    cloned.valorManualOverride = null;
    cloned.incluirNaProposta = true;
    cloned.planos = cloned.planos.map((pl, pIdx) => {
      const nextId = `pln-${stamp}-${pIdx + 1}`;
      idMap.set(pl.id, nextId);
      return { ...pl, id: nextId };
    });
    cloned.acabamentos = cloned.acabamentos.map((ac, aIdx) => ({
      ...ac,
      id: `acb-${stamp}-${aIdx + 1}`,
      planoId: ac.planoId ? (idMap.get(ac.planoId) ?? ac.planoId) : ac.planoId,
      planoIds: Array.isArray(ac.planoIds)
        ? ac.planoIds.map((pid) => idMap.get(pid) ?? pid)
        : ac.planoIds,
    }));
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: [...draft.itens, cloned],
    });
    setVisaoGeralOpen(false);
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
    toast.success(`Item ${String(sourceIdx + 1).padStart(2, "0")} duplicado — ajuste a quantidade ou margem.`);
  };

  const handleDuplicateItem = () => handleDuplicateItemByIdx(safeItemIdx);

  const handleCopyItemFromHistory = (srcItem: OrcamentoItemDraft) => {
    const stamp = Date.now();
    const cloned = structuredClone(srcItem);
    const idMap = new Map<string, string>();
    cloned.id = `itm-hist-${stamp}-${draft.itens.length + 1}`;
    cloned.valorManualOverride = null;
    cloned.incluirNaProposta = true;
    cloned.planos = cloned.planos.map((pl, pIdx) => {
      const nextId = `pln-hist-${stamp}-${pIdx + 1}`;
      idMap.set(pl.id, nextId);
      return { ...pl, id: nextId };
    });
    cloned.acabamentos = cloned.acabamentos.map((ac, aIdx) => ({
      ...ac,
      id: `acb-hist-${stamp}-${aIdx + 1}`,
      planoId: ac.planoId ? (idMap.get(ac.planoId) ?? ac.planoId) : ac.planoId,
      planoIds: Array.isArray(ac.planoIds)
        ? ac.planoIds.map((pid) => idMap.get(pid) ?? pid)
        : ac.planoIds,
    }));
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: [...draft.itens, cloned],
    });
    setVisaoGeralOpen(false);
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
    toast.success(`Item "${cloned.tituloServico || "Anterior"}" reaproveitado neste orçamento.`);
  };

  const handleRemoveItem = (idx: number) => {
    if (draft.itens.length <= 1) return;
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: draft.itens.filter((_, i) => i !== idx),
    });
    setActiveItemIdx(Math.max(0, idx - 1));
    setActivePlanoIdx(0);
  };

  const handleAddPlano = () => {
    const nextNum = (activeItem?.planos.length ?? 0) + 1;
    const base = createBlankPlanoOrcamento({
      nome: nextNum === 2 ? "Miolo / Plano 02" : `Plano ${String(nextNum).padStart(2, "0")}`,
    });
    const novoPlano: OrcamentoPlanoDraft = {
      ...base,
      larguraCm: activePlano?.larguraCm ?? 0,
      alturaCm: activePlano?.alturaCm ?? 0,
      cores: "",
      substratoPerfilKey: null,
      substratoEspecificacao: null,
      substratoCodigo: null,
      substratoNome: null,
      maquinaCodigo: null,
      maquinaNome: null,
      substratoFormatoModo: "auto_melhor",
    };
    updateItem((it) => ({ ...it, planos: [...it.planos, novoPlano] }));
    setActivePlanoIdx(nextNum - 1);
  };

  const handleRemovePlano = (idx: number) => {
    if (!activeItem || activeItem.planos.length <= 1) return;
    updateItem((it) => ({
      ...it,
      planos: it.planos.filter((_, i) => i !== idx),
    }));
    setActivePlanoIdx(Math.max(0, idx - 1));
  };

  const handleSelectTipoOrcamento = (tipoId: string) => {
    if (!tipoId) {
      const zeroed = createOrcamentoItemFromProduto(null, catalog, safeItemIdx + 1, {
        prefillMedidaEMaquina: false,
      });
      updateItem((it) => ({
        ...zeroed,
        id: it.id,
        tituloServico: it.tituloServico,
        prazoDiasUteis: it.prazoDiasUteis,
        formaPagamentoItem: it.formaPagamentoItem,
        parcelasCreditoItem: it.parcelasCreditoItem,
        condicaoPagamentoItem: it.condicaoPagamentoItem,
        condicaoPagamentoIdItem: it.condicaoPagamentoIdItem,
        condicaoPagamentoTextoItem: it.condicaoPagamentoTextoItem,
        entradaPctItem: it.entradaPctItem,
        entradaValorItemOverride: it.entradaValorItemOverride,
        taxaFinItemPct: it.taxaFinItemPct,
      }));
      setActivePlanoIdx(0);
      return;
    }
    if (tipoId === TIPO_TERCEIRIZACAO_FALLBACK_ID) {
      const fakeProd: ProdutoTemplateRecord = {
        id: TIPO_TERCEIRIZACAO_FALLBACK_ID,
        codigo: "TERC",
        nome: "Terceirização (Medida + Custo)",
        categoria: "terceirizado",
        motor_calculo: "terceirizado",
        unidade_padrao: "Un",
        sangria_padrao_mm: 0,
        exige_paginas: false,
        exige_vias: false,
        trava_fibra: false,
        margem_padrao_pct: null,
        impostos_padrao_pct: null,
        planos_padrao_json: [],
        acabamentos_comuns_json: [],
        ativo: true,
      };
      const tercItem = createOrcamentoItemFromProduto(fakeProd, catalog, safeItemIdx + 1, {
        prefillMedidaEMaquina: false,
      });
      updateItem((it) => ({
        ...tercItem,
        id: it.id,
        tituloServico: it.tituloServico || "",
        quantidade: it.quantidade > 0 ? it.quantidade : 1,
        prazoDiasUteis: it.prazoDiasUteis,
        formaPagamentoItem: it.formaPagamentoItem,
        parcelasCreditoItem: it.parcelasCreditoItem,
        condicaoPagamentoItem: it.condicaoPagamentoItem,
        condicaoPagamentoIdItem: it.condicaoPagamentoIdItem,
        condicaoPagamentoTextoItem: it.condicaoPagamentoTextoItem,
        entradaPctItem: it.entradaPctItem,
        entradaValorItemOverride: it.entradaValorItemOverride,
        taxaFinItemPct: it.taxaFinItemPct,
      }));
      setActivePlanoIdx(0);
      return;
    }
    const prod = tiposOrcamento.find((t) => t.id === tipoId);
    if (!prod) return;
    // Não pré-preenche medida nem máquina: o operador digita a medida e o motor escolhe a máquina mais barata compatível
    const templateItem = createOrcamentoItemFromProduto(prod, catalog, safeItemIdx + 1, {
      prefillMedidaEMaquina: false,
    });
    const ehTerc = Boolean(templateItem.ehTerceirizado);
    updateItem((it) => ({
      ...templateItem,
      id: it.id,
      tituloServico: ehTerc
        ? it.tituloServico || ""
        : it.tituloServico || templateItem.tituloServico,
      quantidade: it.quantidade > 0 ? it.quantidade : templateItem.quantidade,
      prazoDiasUteis: it.prazoDiasUteis || templateItem.prazoDiasUteis,
      formaPagamentoItem: it.formaPagamentoItem,
      parcelasCreditoItem: it.parcelasCreditoItem,
      condicaoPagamentoItem: it.condicaoPagamentoItem,
      condicaoPagamentoIdItem: it.condicaoPagamentoIdItem,
      condicaoPagamentoTextoItem: it.condicaoPagamentoTextoItem,
      entradaPctItem: it.entradaPctItem,
      taxaFinItemPct: it.taxaFinItemPct,
    }));
    setActivePlanoIdx(0);
  };

  const handleChangeMachine = (machineCodeOrId: string) => {
    if (!machineCodeOrId || machineCodeOrId === "__none__" || machineCodeOrId === "__auto__") {
      updatePlano(safePlanoIdx, (pl) => ({
        ...pl,
        maquinaCodigo: null,
        maquinaNome: null,
        densidadeModoId: null,
        custoHoraRkwOverride: null,
        custoImpressaoTerceiros: null,
      }));
      return;
    }
    if (isImpressaoTerceiros(machineCodeOrId)) {
      updatePlano(safePlanoIdx, (pl) => ({
        ...pl,
        maquinaCodigo: MAQUINA_IMPRESSAO_TERCEIROS_CODIGO,
        maquinaNome: "Impressão de Terceiros",
        densidadeModoId: null,
        custoHoraRkwOverride: null,
      }));
      return;
    }
    const maq = catalog.machines.find(
      (m) => m.preset_origem_codigo === machineCodeOrId || m.id === machineCodeOrId,
    );
    const modes = maq ? getMachineDensityModes(maq) : [];
    const defaultMode = modes[Math.min(1, Math.max(0, modes.length - 1))] ?? modes[0] ?? null;
    updatePlano(safePlanoIdx, (pl) => ({
      ...pl,
      maquinaCodigo: maq ? maq.preset_origem_codigo || maq.id : machineCodeOrId,
      maquinaNome: maq?.nome ?? pl.maquinaNome,
      densidadeModoId: defaultMode?.id ?? null,
      custoHoraRkwOverride: null,
      custoImpressaoTerceiros: null,
    }));
  };

  const handleChangeDensity = (densId: string) => {
    const mode = activeDensityModes.find((m) => m.id === densId);
    const mappedDens =
      densId.includes("leve") || densId === "4p" || densId === "720dpi"
        ? "Traco"
        : densId.includes("hq") || densId.includes("pesad") || densId === "8p" || densId === "1440dpi"
          ? "Pesada"
          : "Media";
    updatePlano(safePlanoIdx, (pl) => ({
      ...pl,
      densidadeModoId: densId,
      densidade: mappedDens,
      perfilVelocidadeLabel: mode?.label ?? pl.perfilVelocidadeLabel,
    }));
  };

  const handleLookupCnpj = async () => {
    const fromNome = (draft.cliente.nomeRazao || "").replace(/\D/g, "");
    const fromDoc = (draft.cliente.cpfCnpj || "").replace(/\D/g, "");
    const digits = fromNome.length === 14 ? fromNome : fromDoc;
    if (digits.length !== 14) {
      toast.info("Digite um CNPJ com 14 números no campo Cliente para consultar.");
      return;
    }
    setLookingUpCnpj(true);
    try {
      const { data } = await apiClient.get<{
        data?: {
          cnpj?: string;
          razao_social?: string;
          nome_fantasia?: string | null;
          telefone?: string | null;
          email?: string | null;
          inscricao_estadual?: string | null;
          endereco_completo?: string | null;
        };
      }>(`/api/v1/mg/clientes/cnpj/${digits}`);
      if (data) {
        onChangeDraft({
          ...draft,
          cliente: {
            ...draft.cliente,
            tipoPessoa: "PJ",
            cpfCnpj: data.cnpj || digits,
            nomeRazao: data.razao_social || data.nome_fantasia || draft.cliente.nomeRazao,
            nomeFantasia: data.nome_fantasia ?? draft.cliente.nomeFantasia,
            inscricaoEstadual: data.inscricao_estadual || draft.cliente.inscricaoEstadual,
            telefoneEmpresa: data.telefone || draft.cliente.telefoneEmpresa,
            telefoneSolicitante: draft.cliente.telefoneSolicitante || data.telefone || "",
            email: data.email || draft.cliente.email,
            enderecoCompleto: data.endereco_completo || draft.cliente.enderecoCompleto,
          },
        });
        toast.success(`Dados do CNPJ preenchidos: ${data.nome_fantasia || data.razao_social}`);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : "Não foi possível consultar este CNPJ agora.";
      toast.error(msg);
    } finally {
      setLookingUpCnpj(false);
    }
  };

  const activeCondicaoId = useMemo(() => {
    if (activeItem?.condicaoPagamentoIdItem) return activeItem.condicaoPagamentoIdItem;
    if (draft.condicaoPagamentoId) return draft.condicaoPagamentoId;
    const byTax = condicoesPagamento.find(
      (c) => Math.abs(c.taxa_fin_pct - calc.taxaPagamentoPct) < 0.05,
    );
    return byTax?.id ?? condicoesPagamento[0]?.id ?? "pix";
  }, [activeItem, calc.taxaPagamentoPct, condicoesPagamento, draft.condicaoPagamentoId]);

  const buildPagtoTexto = (
    baseNome: string,
    modoEntrada: "sinal_50_50" | "a_vista" | "faturado",
  ) => {
    const limpo = baseNome.replace(/\s*—\s*(50% entrada.*|100% integral|Faturado.*)$/i, "").trim();
    if (modoEntrada === "sinal_50_50") return `${limpo} — 50% entrada + 50% na entrega`;
    if (modoEntrada === "faturado") return `${limpo} — Faturado (sem entrada)`;
    return `${limpo} — 100% integral`;
  };

  const effCondicaoItem = activeItem?.condicaoPagamentoItem ?? draft.condicaoPagamento;
  const effEntradaPctItem = activeItem?.entradaPctItem ?? draft.entradaPct;
  const effEntradaValorOverride =
    activeItem?.entradaValorItemOverride ?? draft.entradaValorOverride ?? null;
  const activeEntradaModo: "sinal_50_50" | "a_vista" | "faturado" | "entrada_personalizada" =
    effCondicaoItem === "entrada_personalizada"
      ? "entrada_personalizada"
      : effCondicaoItem === "sinal_50_50" || effEntradaPctItem === 50
        ? "sinal_50_50"
        : effCondicaoItem === "faturado"
          ? "faturado"
          : "a_vista";

  const activeItemVendaBase =
    draft.itens.length <= 1
      ? calc.valorFinalComTaxas
      : (calc.itens[safeItemIdx]?.valorVendaItemComTaxas ?? calc.valorFinalComTaxas);
  const activeEntradaValorAtual =
    activeEntradaModo === "entrada_personalizada"
      ? effEntradaValorOverride != null && Number.isFinite(effEntradaValorOverride)
        ? round(Math.min(activeItemVendaBase, Math.max(0, effEntradaValorOverride)), 2)
        : round(activeItemVendaBase * (Math.max(0, Math.min(100, effEntradaPctItem ?? 0)) / 100), 2)
      : activeEntradaModo === "sinal_50_50"
        ? round(activeItemVendaBase * 0.5, 2)
        : activeEntradaModo === "faturado"
          ? 0
          : round(activeItemVendaBase, 2);

  const handleChangeEntradaModo = (modo: "sinal_50_50" | "a_vista" | "faturado") => {
    const cond = condicoesPagamento.find((c) => c.id === activeCondicaoId);
    const baseNome =
      cond?.nome || activeItem?.condicaoPagamentoTextoItem || draft.condicaoPagamentoTexto || "À vista / PIX";
    const nextTexto = buildPagtoTexto(baseNome, modo);
    const nextEntPct = modo === "sinal_50_50" ? 50 : modo === "faturado" ? 0 : 100;
    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx
        ? {
            ...it,
            condicaoPagamentoItem: modo,
            entradaPctItem: nextEntPct,
            entradaValorItemOverride: null,
            condicaoPagamentoTextoItem: nextTexto,
          }
        : it,
    );
    onChangeDraft({
      ...draft,
      itens: nextItens,
      ...(safeItemIdx === 0 || draft.itens.length === 1
        ? {
            condicaoPagamento: modo,
            entradaPct: nextEntPct,
            entradaValorOverride: null,
            condicaoPagamentoTexto: nextTexto,
          }
        : {}),
    });
  };

  const handleChangeEntradaValorCustom = (valorDigitado: number) => {
    const clamped = round(Math.min(activeItemValorVenda, Math.max(0, valorDigitado)), 2);
    const saldo = round(Math.max(0, activeItemValorVenda - clamped), 2);
    const cond = condicoesPagamento.find((c) => c.id === activeCondicaoId);
    const baseNome = (
      cond?.nome ||
      activeItem?.condicaoPagamentoTextoItem ||
      draft.condicaoPagamentoTexto ||
      "À vista / PIX"
    )
      .replace(/\s*—.*$/g, "")
      .trim();

    if (clamped <= 0) {
      handleChangeEntradaModo("faturado");
      return;
    }
    if (activeItemValorVenda > 0 && Math.abs(clamped - activeItemValorVenda) < 0.01) {
      handleChangeEntradaModo("a_vista");
      return;
    }

    const nextPct =
      activeItemValorVenda > 0
        ? round(Math.min(100, Math.max(0, (clamped / activeItemValorVenda) * 100)), 2)
        : 0;
    const nextTexto = `${baseNome} — Entrada R$ ${formatNumberBR(clamped, 2)} + Saldo R$ ${formatNumberBR(saldo, 2)}`;

    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx
        ? {
            ...it,
            condicaoPagamentoItem: "entrada_personalizada" as const,
            entradaPctItem: nextPct,
            entradaValorItemOverride: clamped,
            condicaoPagamentoTextoItem: nextTexto,
          }
        : it,
    );
    onChangeDraft({
      ...draft,
      itens: nextItens,
      ...(safeItemIdx === 0 || draft.itens.length === 1
        ? {
            condicaoPagamento: "entrada_personalizada" as const,
            entradaPct: nextPct,
            entradaValorOverride: clamped,
            condicaoPagamentoTexto: nextTexto,
          }
        : {}),
    });
  };

  const handleChangePagto = (condId: string) => {
    const cond = condicoesPagamento.find((c) => c.id === condId);
    if (!cond) return;
    const forma = mapCondicaoToForma(cond.forma_pagamento);
    const isBoletoFaturado =
      forma === "BoletoPJ" || /boleto|faturad/i.test(cond.nome);
    const nextModo: "sinal_50_50" | "a_vista" | "faturado" | "entrada_personalizada" = isBoletoFaturado
      ? "faturado"
      : activeEntradaModo === "faturado"
        ? "a_vista"
        : activeEntradaModo;
    const nextEntPct =
      nextModo === "entrada_personalizada"
        ? effEntradaPctItem ?? 0
        : nextModo === "sinal_50_50"
          ? 50
          : nextModo === "faturado"
            ? 0
            : 100;
    const nextTexto =
      nextModo === "entrada_personalizada"
        ? `${cond.nome.replace(/\s*—.*$/g, "").trim()} — Entrada R$ ${formatNumberBR(activeEntradaValorAtual, 2)} + Saldo R$ ${formatNumberBR(round(Math.max(0, activeItemValorVenda - activeEntradaValorAtual), 2), 2)}`
        : buildPagtoTexto(cond.nome, nextModo);
    const nextParc = Math.max(1, cond.parcelas || 1);
    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx
        ? {
            ...it,
            condicaoPagamentoIdItem: cond.id,
            formaPagamentoItem: forma,
            parcelasCreditoItem: nextParc,
            condicaoPagamentoItem: nextModo,
            entradaPctItem: nextEntPct,
            condicaoPagamentoTextoItem: nextTexto,
            taxaFinItemPct: cond.taxa_fin_pct,
            valorManualOverride: null,
          }
        : it,
    );
    onChangeDraft({
      ...draft,
      itens: nextItens,
      totalManualOverride: null,
      ...(safeItemIdx === 0 || draft.itens.length === 1
        ? {
            condicaoPagamentoId: cond.id,
            formaPagamento: forma,
            parcelasCredito: nextParc,
            condicaoPagamento: nextModo,
            entradaPct: nextEntPct,
            condicaoPagamentoTexto: nextTexto,
            taxaFinOverridePct: cond.taxa_fin_pct,
          }
        : {}),
    });
  };

  const commitPrecoVenda = (raw: string) => {
    const val = parseLocaleNumber(raw);
    if (val === null || val < 0) return;
    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx ? { ...it, valorManualOverride: round(val, 2) } : it,
    );
    onChangeDraft({ ...draft, totalManualOverride: null, itens: nextItens });
  };

  const commitPrecoUnitario = (raw: string) => {
    const val = parseLocaleNumber(raw, { allowThousandDot: false });
    if (val === null || val < 0) return;
    const qtd = Math.max(1, activeItem?.quantidade ?? 1);
    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx
        ? { ...it, valorManualOverride: calcularVendaPorUnitario(val, qtd) }
        : it,
    );
    onChangeDraft({ ...draft, totalManualOverride: null, itens: nextItens });
  };

  const commitMargemReal = (raw: string) => {
    const val = parseLocaleNumber(raw.replace("%", ""));
    if (val === null) return;
    const itemCusto = activeItemCalc?.custoTotalItem ?? calc.custoTotal;
    const itemTaxaFin = activeItemCalc?.taxaPagamentoAplicadaItemPct ?? calc.taxaPagamentoPct;
    const novaVenda = calcularVendaPorMargemReal({
      custoProducaoTotal: itemCusto,
      margemRealDesejadaPct: val,
      impostosPct: calc.impostosAplicadosPct,
      comissaoPct: calc.comissaoAplicadaPct,
      taxaFinPct: itemTaxaFin,
    });
    const nextItens = draft.itens.map((it, idx) =>
      idx === safeItemIdx ? { ...it, valorManualOverride: novaVenda } : it,
    );
    onChangeDraft({ ...draft, totalManualOverride: null, itens: nextItens });
  };

  const handleToggleItemInProposta = (idx: number) => {
    const currentIncluded = draft.itens.filter((it) => it.incluirNaProposta !== false).length;
    const target = draft.itens[idx];
    if (!target) return;
    const currentlyChecked = target.incluirNaProposta !== false;
    if (currentlyChecked && currentIncluded <= 1) {
      toast.info("Mantenha pelo menos 1 item marcado para a proposta.");
      return;
    }
    const nextItens = draft.itens.map((it, i) =>
      i === idx ? { ...it, incluirNaProposta: !currentlyChecked } : it,
    );
    onChangeDraft({ ...draft, totalManualOverride: null, itens: nextItens });
  };

  const handleChangePlanoDim = (planoIdx: number, raw: string) => {
    const cleaned = raw.trim();
    const m = /^(\d+(?:[.,]\d+)?)\s*[xX×*]\s*(\d+(?:[.,]\d+)?)$/.exec(cleaned);
    if (!m) return;
    const w = parseLocaleNumber(m[1]!);
    const h = parseLocaleNumber(m[2]!);
    if (w && h && w >= 0.5 && h >= 0.5) {
      updatePlano(planoIdx, (pl) => ({ ...pl, larguraCm: w, alturaCm: h }));
    }
  };

  const handleChangePlanoMont = (planoIdx: number, raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) {
      updatePlano(planoIdx, (pl) => ({
        ...pl,
        montagemManualOverride: null,
        montagemTexto: null,
        tiroRetiro: false,
      }));
      return;
    }
    const parsed = parseGe4MontagemInput(cleaned);
    if (parsed.montagemTotal && parsed.montagemTotal >= 1) {
      updatePlano(planoIdx, (pl) => ({
        ...pl,
        montagemManualOverride: parsed.montagemTotal,
        montagemTexto: parsed.textoNormalizado,
        tiroRetiro: parsed.tiroRetiro,
      }));
    }
  };

  const handleChangePlanoProfile = (planoIdx: number, profileKey: string) => {
    const group = substrateProfileGroups.find((g) => g.profileKey === profileKey);
    if (!group) return;
    const sorted = sortVariationCandidates(group.candidates);
    const first = sorted[0];
    if (!first) return;
    const isBobinaGroup = group.candidates.some((c) => c.substrate.formato_tipo === "bobina");
    updatePlano(planoIdx, (pl) => ({
      ...pl,
      substratoPerfilKey: group.profileKey,
      substratoEspecificacao: isBobinaGroup ? null : first.especificacao,
      substratoFormatoModo: isBobinaGroup ? "auto_melhor" : "especifico",
      substratoCodigo: first.key,
      substratoNome: first.substrate.nome,
      custoUnitarioSubstratoOverride: null,
      cutMode: "auto",
      bobinaRotacaoModo: isBobinaGroup ? "auto" : pl.bobinaRotacaoModo,
    }));
  };

  const handleChangePlanoVariation = (planoIdx: number, variationKey: string) => {
    if (variationKey === "__auto_bobina__") {
      updatePlano(planoIdx, (pl) => ({
        ...pl,
        substratoEspecificacao: null,
        substratoFormatoModo: "auto_melhor",
        custoUnitarioSubstratoOverride: null,
        cutMode: "auto",
      }));
      return;
    }
    const match = findProfileForSubstrateCode(substrateProfileGroups, variationKey);
    if (!match.candidate) return;
    updatePlano(planoIdx, (pl) => ({
      ...pl,
      substratoPerfilKey: match.group?.profileKey ?? pl.substratoPerfilKey,
      substratoEspecificacao: match.candidate!.especificacao,
      substratoFormatoModo: "especifico",
      substratoCodigo: match.candidate!.key,
      substratoNome: match.candidate!.substrate.nome,
      custoUnitarioSubstratoOverride: null,
      cutMode: "auto",
    }));
  };

  const tipoOrcamentoOptions = useMemo(() => {
    const hasTercInDb = tiposOrcamento.some((t) =>
      isTipoTerceirizacao({
        tipoNome: t.nome,
        tipoCategoria: t.categoria,
        tipoSigla: t.ge4_sigla,
        motorCalculo: t.motor_calculo,
      }),
    );
    const base = tiposOrcamento.map((t) => {
      const normalizedNome = t.nome.replace(/\bImpressã\b/gi, "Impressão");
      return {
        value: t.id,
        label: normalizedNome,
        subtitle: t.categoria || undefined,
        rightText: t.codigo || undefined,
        searchText: `${normalizedNome} ${t.nome} ${t.codigo ?? ""} ${t.ge4_sigla ?? ""} ${t.categoria ?? ""}`,
      };
    });
    if (!hasTercInDb) {
      base.unshift({
        value: TIPO_TERCEIRIZACAO_FALLBACK_ID,
        label: "Terceirização (Medida + Valor de Custo)",
        subtitle: "Apenas medida e custo • sem aparecer terceirização na proposta/O.S.",
        rightText: "EXTERNO",
        searchText: "terceirizacao terceirizado externo fornecedor medida custo",
      });
    }
    return base;
  }, [tiposOrcamento]);

  const substrateProfileOptions = useMemo(() => {
    const favKeys = activeTipo?.materiais_mais_usados_keys ?? [];
    const favSet = new Set(favKeys);

    // Quando há Tipo de Orçamento selecionado, coloca "Mais usados" no topo e os demais compatíveis logo abaixo
    let baseGroups = substrateProfileGroups;
    if (activeTipo) {
      const regra = resolverMotorOrcamento({
        motorExplicito: activeTipo.motor_calculo ?? null,
        categoria: activeTipo.categoria ?? null,
        nomeProduto: activeTipo.nome ?? null,
      });
      const compatSubs = filtrarSubstratosCompativeis(activeSubstrates, regra);
      const compatKeys = new Set(buildSubstrateProfileGroups(compatSubs).map((g) => g.profileKey));
      const selectedPlanKeys = new Set(
        (activeItem?.planos ?? [])
          .map((p) => p.substratoPerfilKey)
          .filter((k): k is string => Boolean(k)),
      );
      const filtered = substrateProfileGroups.filter(
        (g) => favSet.has(g.profileKey) || compatKeys.has(g.profileKey) || selectedPlanKeys.has(g.profileKey),
      );
      if (filtered.length > 0) baseGroups = filtered;
    }

    const favoritos = baseGroups.filter((g) => favSet.has(g.profileKey));
    const demais = baseGroups.filter((g) => !favSet.has(g.profileKey));

    return [
      ...favoritos.map((g) => ({
        value: g.profileKey,
        label: g.profileName,
        group: "★ Mais usados neste serviço",
        rightText: `${g.candidates.length} ${g.candidates.length === 1 ? "medida" : "medidas"}`,
        searchText: `mais usados favorito ${g.profileName} ${g.categoria} ${g.especificacoes.join(" ")}`,
      })),
      ...demais.map((g) => ({
        value: g.profileKey,
        label: g.profileName,
        group: g.categoria,
        rightText: `${g.candidates.length} ${g.candidates.length === 1 ? "medida" : "medidas"}`,
        searchText: `${g.profileName} ${g.categoria} ${g.especificacoes.join(" ")}`,
      })),
    ];
  }, [substrateProfileGroups, activeTipo, activeSubstrates, activeItem?.planos]);

  if (!activeItem || !activePlano) {
    return (
      <div
        data-testid="orcamento-recovery-empty"
        className="mx-auto my-6 max-w-lg rounded-xl border border-border-strong bg-surface p-6 text-center shadow-sm"
      >
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-warning-bg text-warning-fg">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-bold text-foreground">
          Este orçamento está sem itens configurados
        </h2>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Os itens salvos anteriormente não puderam ser carregados ou foram removidos. Você pode
          restaurar um item em branco agora ou voltar para a lista de orçamentos.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-semibold text-foreground transition hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Orçamentos
          </button>
          <button
            type="button"
            onClick={() => {
              if (!activeItem) {
                handleAddItem();
              } else {
                updateItem((it) => ({
                  ...it,
                  planos: [
                    createBlankPlanoOrcamento({
                      nome: "Plano #1",
                      larguraCm: 0,
                      alturaCm: 0,
                      cores: "",
                    }),
                  ],
                }));
                setActivePlanoIdx(0);
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--crm-accent)] px-3.5 text-xs font-semibold text-[var(--crm-accent-fg)] transition hover:brightness-95"
          >
            <Plus className="h-3.5 w-3.5" />
            Restaurar item em branco
          </button>
        </div>
      </div>
    );
  }

  const qtyTotal = Math.max(1, activeItem.quantidade || 1);
  const activeItemValorVenda = activeItemCalc?.valorVendaItemComTaxas ?? calc.valorFinalComTaxas;
  const activeItemCustoTotal = activeItemCalc?.custoTotalItem ?? calc.custoTotal;
  const activeItemHasManualOverride =
    Boolean(activeItemCalc?.hasManualOverride) ||
    (activeItem.valorManualOverride !== null && activeItem.valorManualOverride !== undefined) ||
    (draft.totalManualOverride !== null && draft.totalManualOverride !== undefined);
  const activeItemTaxaPagtoPct =
    activeItemCalc?.taxaPagamentoAplicadaItemPct ?? calc.taxaPagamentoPct;
  const activeItemDeducoes =
    activeItemValorVenda *
    ((calc.impostosAplicadosPct + calc.comissaoAplicadaPct + activeItemTaxaPagtoPct) / 100);
  const activeItemMargemRealPct =
    draft.itens.length <= 1
      ? calc.margemRealSobreVendaPct
      : activeItemValorVenda > 0
        ? round(
            ((activeItemValorVenda - activeItemCustoTotal - activeItemDeducoes) /
              activeItemValorVenda) *
              100,
            2,
          )
        : 0;
  const precoUnitarioAtual = activeItemValorVenda / qtyTotal;
  const includedItemsCount = draft.itens.filter((it) => it.incluirNaProposta !== false).length;
  const f5Resumo = activeItemCalc?.f5Resumo;
  const cmSobreCfPct = f5Resumo ? f5Resumo.contribuicaoMarginalPct : 0;
  const descontoTipoAtual: DescontoTipoOrcamento =
    draft.descontoTipo === "valor" ? "valor" : "percent";
  const descontoAplicadoAtual = calc.descontoValorAplicado ?? 0;
  const acrescimoAplicadoAtual = calc.acrescimoValorAplicado ?? 0;
  const freteAplicadoAtual = calc.freteAplicado ?? 0;
  const hasFechamentoExtra =
    draft.itens.length > 1 ||
    descontoAplicadoAtual > 0 ||
    acrescimoAplicadoAtual > 0 ||
    freteAplicadoAtual > 0;
  const margemSemaforoInfo = getSemaforoMargemInfo(calc.margemRealSobreVendaPct);

  const activeMotor =
    activeTipo?.motor_calculo ??
    (activeTipo?.ge4_sigla?.toUpperCase() === "BLOCO"
      ? "blocos"
      : activeTipo?.ge4_sigla?.toUpperCase() === "REVISTA"
        ? "revistas"
        : activeTipo?.ge4_sigla?.toUpperCase() === "LIVRO" ||
            activeTipo?.ge4_sigla?.toUpperCase() === "APOSTILA"
          ? "livros"
          : null);

  const cvEligibility = avaliarElegibilidadeCv({
    tipoNome: activeTipo?.nome ?? activeItem.tipoOrcamentoNome,
    tipoCategoria: activeTipo?.categoria,
    tipoSigla: activeTipo?.ge4_sigla,
    tituloServico: activeItem.tituloServico,
    substratoNome: activePlanoCalc?.substrate?.nome ?? activePlano.substratoNome,
    substratoCategoria: activePlanoCalc?.substrate?.categoria,
    substratoFormatoTipo: activePlanoCalc?.substrate?.formato_tipo,
    permiteBandejaAcmSubstrato: Boolean(
      (activePlanoCalc?.substrate?.regras_calculo_json as Record<string, unknown> | undefined)
        ?.permite_bandeja_acm,
    ),
  });
  const pendenciasAcab = activeItemCalc?.acabamentosComPendencia ?? [];
  const empresaLabel = empresaNome?.trim() || "Gráfica";

  const handleOpenConversaCliente = async () => {
    if (draft.conversationId) {
      focusOrOpenInboxConversation(draft.conversationId, draft.cliente.nomeRazao);
      return;
    }
    let convId: string | null = null;
    const contactId = draft.contactId ?? draft.cliente.clienteId ?? null;
    if (contactId) {
      const res = await apiClient
        .get<{ data?: Array<{ id: string }>; items?: Array<{ id: string }> }>(
          `/api/v1/conversations?contact_id=${encodeURIComponent(contactId)}&limit=1`,
        )
        .catch(() => null);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
      convId = list[0]?.id ?? null;
    }
    if (!convId) {
      const digits = (draft.cliente.telefoneSolicitante || "").replace(/\D+/g, "");
      const q = digits.length >= 8 ? digits.slice(-8) : draft.cliente.nomeRazao.trim();
      if (q.length >= 2) {
        const res = await apiClient
          .get<{ data?: Array<{ id: string }>; items?: Array<{ id: string }> }>(
            `/api/v1/conversations?search=${encodeURIComponent(q)}&limit=1`,
          )
          .catch(() => null);
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
        convId = list[0]?.id ?? null;
      }
    }
    if (convId) {
      focusOrOpenInboxConversation(convId, draft.cliente.nomeRazao);
    } else {
      toast.info("Nenhuma conversa aberta localizada para este cliente — abrindo o Inbox.");
      focusOrOpenInboxConversation(null);
    }
  };

  return (
    <div
      className="flex min-h-[calc(100dvh-5rem)] flex-col rounded-xl border text-[14px] leading-[1.4] shadow-xs"
      style={{
        backgroundColor: "var(--crm-bg)",
        borderColor: "var(--crm-border)",
        color: "var(--crm-text)",
      }}
    >
      {/* BARRA SUPERIOR FIXA NO TOPO DO DOCUMENTO (SOMENTE O RODAPÉ FLUTUA) */}
      <header
        className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b px-3 py-2 shadow-xs xl:flex-nowrap"
        style={{
          backgroundColor: "var(--crm-surface)",
          borderColor: "var(--crm-border)",
          color: "var(--crm-text)",
        }}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Orçamentos
          </button>
          <span className="text-[14px] font-bold tracking-tight whitespace-nowrap" style={{ color: "var(--crm-text)" }}>
            Orçamento
          </span>
          <span
            className="rounded-lg border px-2.5 py-0.5 text-xs font-bold tabular-nums whitespace-nowrap"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface-muted)",
              color: "var(--crm-accent)",
            }}
            title="Número do Orçamento e Item ativo"
          >
            {draft.codigoExibicao}/{String(safeItemIdx + 1).padStart(2, "0")}
          </span>
          <select
            value={draft.status}
            onChange={(e) => onChangeDraft({ ...draft, status: e.target.value as OrcamentoStatus })}
            className="h-8 rounded-lg border px-2 text-xs font-semibold outline-hidden"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <option value="rascunho">Rascunho</option>
            <option value="enviado">Enviado</option>
            <option value="aprovado">Aprovado</option>
            <option value="recusado">Recusado</option>
            <option value="convertido_os">Convertido O.S.</option>
          </select>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {/* Nível 3 — Utilitários discretos */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleOpenConversaCliente()}
              title="Abrir conversa deste cliente na aba do Inbox"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,border-color,transform] duration-150 hover:border-border hover:bg-surface-elevated hover:text-foreground active:scale-[0.97]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Conversa
            </button>
            {onCopyPublicLink && (
              <button
                type="button"
                data-testid="btn-copiar-link-publico"
                disabled={copyingLink || saving}
                onClick={() => {
                  flushActiveSafeInputs();
                  focusFirstErrorIfAny();
                  onCopyPublicLink();
                }}
                title="Copiar link público para o cliente ver e aprovar o orçamento no celular"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,border-color,transform] duration-150 hover:border-border hover:bg-surface-elevated hover:text-foreground active:scale-[0.97] disabled:opacity-50"
              >
                <Link2 className="h-3.5 w-3.5" />
                {copyingLink ? "Copiando..." : "Link"}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                flushActiveSafeInputs();
                focusFirstErrorIfAny();
                onSave(true);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-muted-foreground transition-[background-color,color,border-color,transform] duration-150 hover:border-border hover:bg-surface-elevated hover:text-foreground active:scale-[0.97] disabled:opacity-50"
              title="Salvar como nova revisão"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Rev.
            </button>
          </div>

          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />

          {/* Nível 2 — Envio & Documentos */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                flushActiveSafeInputs();
                onOpenPdf();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-[border-color,color,transform] duration-150 hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] active:scale-[0.97]"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
                color: "var(--crm-text)",
              }}
            >
              <Eye className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              data-testid="gerar-proposta-btn"
              disabled={generatingProposal}
              onClick={() => {
                flushActiveSafeInputs();
                focusFirstErrorIfAny();
                onGenerateProposal();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-[border-color,color,transform] duration-150 hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] active:scale-[0.97] disabled:opacity-50"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
                color: "var(--crm-text)",
              }}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              {generatingProposal ? "Gerando..." : "Proposta"}
            </button>
            {onSendWhatsApp && (
              <button
                type="button"
                disabled={sendingWhatsApp}
                onClick={() => {
                  flushActiveSafeInputs();
                  focusFirstErrorIfAny();
                  onSendWhatsApp();
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-600/40 bg-emerald-600 px-2.5 text-xs font-semibold text-white shadow-2xs transition-[background-color,transform] duration-150 hover:bg-emerald-700 active:scale-[0.97] disabled:opacity-50"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {sendingWhatsApp ? "Enviando..." : "WhatsApp"}
              </button>
            )}
          </div>

          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />

          {/* Nível 1 — Ações principais (Gerar O.S. + Salvar) */}
          <div className="flex items-center gap-1.5">
            {onGenerateOs && (
              <button
                type="button"
                disabled={generatingOs || saving}
                onClick={() => {
                  flushActiveSafeInputs();
                  focusFirstErrorIfAny();
                  onGenerateOs();
                }}
                title={
                  draft.status === "convertido_os"
                    ? "Abrir Ordem de Serviço na Produção"
                    : "Salvar e gerar Ordem de Serviço (O.S.) na Produção"
                }
                className="inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.97] disabled:opacity-50"
                style={{
                  borderColor: "var(--crm-accent)",
                  backgroundColor: "var(--crm-accent-soft)",
                  color: "var(--crm-accent)",
                }}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                {generatingOs
                  ? "Gerando O.S...."
                  : draft.status === "convertido_os"
                    ? "Abrir O.S."
                    : "Gerar O.S."}
              </button>
            )}
            {hasUnsavedChanges && (
              <span
                data-testid="unsaved-changes-badge"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-warning/40 bg-warning-bg px-2.5 text-[11px] font-semibold text-warning-fg whitespace-nowrap"
                title="Há alterações pendentes que ainda não foram salvas"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-warning-fg" />
                Não salvo
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                flushActiveSafeInputs();
                focusFirstErrorIfAny();
                onSave(false);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold shadow-xs transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97] disabled:opacity-50"
              style={{
                backgroundColor: "var(--crm-accent)",
                color: "var(--crm-accent-fg)",
              }}
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3.5 p-3.5 pb-28 sm:p-4 sm:pb-28">
        {draft.decisaoCliente && (
          <div
            data-testid="banner-decisao-cliente-editor"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
              draft.decisaoCliente.acao === "aprovado"
                ? "border-emerald-500/40 bg-success-bg text-success-fg"
                : "border-amber-500/40 bg-warning-bg text-warning-fg"
            }`}
          >
            <div className="min-w-0 flex-1">
              <strong>
                {draft.decisaoCliente.acao === "aprovado"
                  ? "Cliente aprovou online pelo link público"
                  : "Cliente solicitou ajuste pelo link público"}
              </strong>
              {draft.decisaoCliente.nomeQuemDecidiu
                ? ` (${draft.decisaoCliente.nomeQuemDecidiu})`
                : ""}
              {draft.decisaoCliente.comentario
                ? ` — "${draft.decisaoCliente.comentario}"`
                : ""}
            </div>
            {draft.decisaoCliente.acao === "aprovado" &&
              onGenerateOs &&
              draft.status !== "convertido_os" && (
                <button
                  type="button"
                  onClick={() => {
                    flushActiveSafeInputs();
                    focusFirstErrorIfAny();
                    onGenerateOs();
                  }}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2.5 text-xs font-bold shadow-2xs transition hover:brightness-95"
                  style={{
                    backgroundColor: "var(--crm-accent)",
                    color: "var(--crm-accent-fg)",
                  }}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Gerar O.S. agora
                </button>
              )}
          </div>
        )}
        {/* CABEÇALHO DE DADOS DO CLIENTE */}
        <section className="rounded-xl border border-border-strong bg-surface p-3.5 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Dados do Cliente &amp; Orçamento
            </span>
            <span className="text-[11px] text-text-subtle">
              Campos em branco são editáveis • Campos em cinza são automáticos
            </span>
          </div>
          {/* Linha 1: Cliente | Contato | Fone | Celular/Whats | e-Mail */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_1fr_1.5fr]">
            <div className="relative flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <label className="text-xs font-semibold text-foreground">
                  Cliente {draft.cliente.cpfCnpj ? `(${draft.cliente.cpfCnpj})` : ""}
                </label>
                {fieldErrors?.clienteNome && (
                  <span
                    data-testid="err-cliente-nome"
                    className="text-[11px] font-semibold text-error-fg"
                  >
                    {fieldErrors.clienteNome}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  aria-invalid={Boolean(fieldErrors?.clienteNome)}
                  value={draft.cliente.nomeRazao}
                  onFocus={() => setClientDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setClientDropdownOpen(false), 180)}
                  onChange={(e) => {
                    onChangeDraft({
                      ...draft,
                      cliente: { ...draft.cliente, nomeRazao: e.target.value },
                    });
                    setClientDropdownOpen(true);
                  }}
                  placeholder="Nome, Razão Social ou CNPJ..."
                  className={`h-8 min-w-0 flex-1 rounded-md border bg-surface px-2 text-[13.5px] font-semibold text-foreground outline-hidden focus:border-primary ${
                    fieldErrors?.clienteNome
                      ? "border-error ring-1 ring-error/40"
                      : "border-border-strong"
                  }`}
                />
                <button
                  type="button"
                  disabled={lookingUpCnpj}
                  onClick={handleLookupCnpj}
                  title="Buscar dados por CNPJ"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={savingContact}
                  onClick={() => {
                    if (onOpenNewClientModal) {
                      onOpenNewClientModal();
                    } else {
                      onSaveAsContact();
                    }
                  }}
                  title="Cadastrar novo cliente"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="btn-historico-cliente"
                  disabled={!draft.contactId && draft.cliente.nomeRazao.trim().length < 2}
                  onClick={() => setHistoricoOpen(true)}
                  title="Ver histórico de orçamentos e O.S. deste cliente"
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border-strong bg-surface px-2 text-xs font-semibold text-foreground transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)] disabled:opacity-45"
                >
                  <History className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Histórico</span>
                  {orcamentosDoCliente.length > 0 && (
                    <span className="rounded-full bg-info-bg px-1.5 py-0.2 font-mono text-[10.5px] font-bold text-info-fg">
                      {orcamentosDoCliente.length}
                    </span>
                  )}
                </button>
              </div>
              {clientDropdownOpen && (
                <div
                  className="crm-popover-panel absolute left-0 top-full z-40 mt-0.5 flex max-h-64 w-full flex-col overflow-hidden rounded-md border border-border-strong bg-surface shadow-lg"
                  style={{ "--popover-origin": "top left" } as React.CSSProperties}
                >
                  <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-2 py-1 text-[10px] text-muted-foreground">
                    <span>
                      {filteredClientes.length > 0
                        ? `Mostrando ${filteredClientes.length} de ${clientes.length} clientes`
                        : "Nenhum cliente encontrado"}
                    </span>
                    <span className="text-text-subtle">Digite nome, CNPJ ou fone</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredClientes.map((cli) => (
                      <button
                        key={cli.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onChangeDraft({
                            ...draft,
                            contactId: cli.id,
                            cliente: clientRecordToSnapshot(cli),
                          });
                          setClientDropdownOpen(false);
                        }}
                        className="flex w-full flex-col border-b border-border px-2 py-1.5 text-left hover:bg-info-bg"
                      >
                        <span className="truncate text-[11px] font-semibold text-foreground">
                          {cli.nome_razao}
                        </span>
                        <span className="truncate text-[10px] text-muted-foreground">
                          {[
                            cli.nome_fantasia && cli.nome_fantasia !== cli.nome_razao
                              ? cli.nome_fantasia
                              : null,
                            cli.cpf_cnpj || "S/ doc",
                            cli.telefone_solicitante || cli.telefone_empresa || "Sem fone",
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </span>
                      </button>
                    ))}
                  </div>
                  {onOpenNewClientModal && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setClientDropdownOpen(false);
                        onOpenNewClientModal();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 border-t border-border bg-success-bg px-2 py-1.5 text-[11px] font-semibold text-success-fg hover:bg-success-bg"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Cadastrar novo cliente
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Contato</label>
              <input
                type="text"
                value={draft.cliente.solicitanteNome ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, solicitanteNome: e.target.value },
                  })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13.5px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Fone</label>
              <input
                type="text"
                value={draft.cliente.telefoneEmpresa ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneEmpresa: e.target.value },
                  })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 font-mono text-[13px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Celular/Whats</label>
              <input
                type="text"
                value={draft.cliente.telefoneSolicitante ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneSolicitante: e.target.value },
                  })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 font-mono text-[13px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">e-Mail</label>
              <input
                type="email"
                value={draft.cliente.email ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, email: e.target.value },
                  })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13.5px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>
          </div>

            {/* Linha 2: Vendedor | Agência | Dt.resposta | Validade | Empresa | Orçamento para | Inclusão | Últ.movimento */}
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-[1.4fr_1.1fr_1fr_92px_130px_135px_135px_135px]">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Vendedor</label>
              <input
                type="text"
                value={draft.vendedorNome ?? ""}
                onChange={(e) => onChangeDraft({ ...draft, vendedorNome: e.target.value })}
                placeholder="Sem vendedor (0% com.)"
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Agência</label>
              <input
                type="text"
                value={draft.agenciaNome ?? ""}
                onChange={(e) =>
                  onChangeDraft({ ...draft, agenciaNome: e.target.value || null })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13px] font-medium text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Dt. resposta</label>
              <input
                type="text"
                value={draft.dataRespostaPrevista ?? ""}
                onChange={(e) =>
                  onChangeDraft({ ...draft, dataRespostaPrevista: e.target.value || null })
                }
                placeholder="DD/MM/AAAA"
                className="h-8 rounded-md border border-border-strong bg-surface px-2 font-mono text-[13px] text-foreground outline-hidden focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Validade</label>
              <div className="flex h-8 items-center rounded-md border border-border-strong bg-surface px-2">
                <SafeTextInput
                  value={String(draft.validadeDias ?? 30)}
                  align="right"
                  className="w-9 bg-transparent font-mono text-[13px] font-semibold outline-hidden"
                  onCommit={(raw) => {
                    const n = parseInt(raw, 10);
                    if (Number.isFinite(n) && n >= 1 && n <= 365) {
                      onChangeDraft({ ...draft, validadeDias: n });
                    }
                  }}
                />
                <span className="ml-1 text-xs font-medium text-muted-foreground">dias</span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted-foreground">Empresa</label>
              <div
                className="flex h-8 cursor-default select-none items-center truncate rounded-md border border-border bg-surface-elevated/85 px-2 text-[12.5px] font-medium text-muted-foreground"
                title={empresaLabel}
              >
                {empresaLabel}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">Orçamento para</label>
              <select
                value={draft.orcamentoPara ?? "Cliente"}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    orcamentoPara: e.target.value as "Cliente" | "Agencia" | "Revenda",
                  })
                }
                className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[13px] font-medium text-foreground outline-hidden focus:border-[var(--crm-accent)] focus:ring-2 focus:ring-[var(--crm-accent)]/20"
              >
                <option value="Cliente">Cliente Final</option>
                <option value="Agencia">Agência</option>
                <option value="Revenda">Revenda</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted-foreground">Inclusão</label>
              <div className="flex h-8 cursor-default select-none items-center rounded-md border border-border bg-surface-elevated/85 px-2 font-mono text-[12px] font-medium text-muted-foreground">
                {formatDateBrShort(draft.criadoEm)}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted-foreground">Últ. movimento</label>
              <div className="flex h-8 cursor-default select-none items-center rounded-md border border-border bg-surface-elevated/85 px-2 font-mono text-[12px] font-medium text-muted-foreground">
                {formatDateBrShort(draft.atualizadoEm)}
              </div>
            </div>
          </div>
        </section>

        {/* ABAS DE ITENS (Geral, 01, 02, +) + BARRA DO ITEM (Quantidade | Tipo de orçamento | Título | Nº Orç) */}
        <section className="rounded-xl border border-border-strong bg-surface p-3.5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Detalhes do Item
              </span>
              <button
                type="button"
                data-testid="tab-visao-geral-itens"
                onClick={() => setVisaoGeralOpen((v) => !v)}
                title="Ver tabela resumo comparando todos os itens e o total geral do orçamento"
                className={`inline-flex h-7 items-center gap-1 rounded-t border px-2.5 text-[11px] font-bold transition-colors ${
                  visaoGeralOpen
                    ? "border-[var(--crm-accent)] bg-surface text-[var(--crm-accent)] shadow-2xs"
                    : "border-border-strong bg-surface-elevated text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Geral ({draft.itens.length})
              </button>
              {draft.itens.map((it, idx) => {
                const itCalc = calc.itens[idx];
                const isIncluded = it.incluirNaProposta !== false;
                const itPreco = itCalc?.valorVendaItemComTaxas ?? 0;
                const hasItemErr = Boolean(fieldErrors?.itens[it.id]);
                return (
                  <div
                    key={it.id}
                    className={`flex items-center gap-1.5 rounded-t border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      !visaoGeralOpen && idx === safeItemIdx
                        ? "border-border-strong bg-surface text-foreground shadow-2xs"
                        : "border-border-strong bg-surface-elevated text-muted-foreground hover:bg-surface-elevated"
                    } ${!isIncluded ? "opacity-60" : ""} ${hasItemErr ? "border-error" : ""}`}
                  >
                    {draft.itens.length > 1 && (
                      <input
                        type="checkbox"
                        checked={isIncluded}
                        onChange={() => handleToggleItemInProposta(idx)}
                        title={
                          isIncluded
                            ? "Item incluído na proposta / PDF (clique para retirar)"
                            : "Item fora da proposta / PDF (clique para incluir)"
                        }
                        aria-label={`Incluir item ${idx + 1} na proposta`}
                        className="h-3.5 w-3.5 cursor-pointer accent-sky-600"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setVisaoGeralOpen(false);
                        setActiveItemIdx(idx);
                        setActivePlanoIdx(0);
                      }}
                      className="no-press flex items-center gap-1.5"
                    >
                      {hasItemErr && (
                        <span
                          className="h-2 w-2 rounded-full bg-red-500"
                          title="Item com campos obrigatórios pendentes"
                        />
                      )}
                      <span className="font-mono tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {draft.itens.length > 1 && (
                        <>
                          <span
                            className={`max-w-[140px] truncate font-medium ${
                              !isIncluded ? "line-through text-text-subtle" : "text-foreground"
                            }`}
                          >
                            {it.tituloServico || "Novo item"}
                          </span>
                          <span className="font-mono text-[10.5px] font-bold tabular-nums text-info-fg">
                            R$ {formatNumberBR(itPreco, 2)}
                          </span>
                        </>
                      )}
                    </button>
                    {draft.itens.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-error-bg text-error-fg transition hover:bg-error-bg hover:text-error-fg"
                        title="Remover item"
                        aria-label="Remover item"
                      >
                        <X className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={handleDuplicateItem}
                title="Duplicar item atual (copia todos os dados para alterar apenas quantidade ou margem)"
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-info/35 bg-info-bg px-2.5 text-xs font-semibold text-info-fg hover:bg-info-bg"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicar
              </button>
              <button
                type="button"
                onClick={handleAddItem}
                title="Adicionar novo item em branco"
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground hover:bg-surface-elevated"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo item
              </button>
            </div>

            {draft.itens.length > 1 && (
              <div
                className="flex items-center gap-2 rounded-lg border border-info/30 bg-info-bg px-3 py-1 text-xs"
                title="Soma dos itens marcados para emissão na proposta comercial e PDF"
              >
                <span className="font-semibold text-info-fg">
                  Total Proposta ({includedItemsCount}/{draft.itens.length}{" "}
                  {includedItemsCount === 1 ? "item" : "itens"}):
                </span>
                <span className="font-mono text-sm font-extrabold tabular-nums text-info-fg">
                  R$ {formatNumberBR(calc.valorFinalComTaxas, 2)}
                </span>
              </div>
            )}
          </div>

          {!visaoGeralOpen && (
          <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[170px_320px_1fr]">
            {/* Quantidade + Unidade */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <label className="text-xs font-semibold text-foreground">Quantidade</label>
                {activeItemErrors?.quantidade ? (
                  <span
                    data-testid="err-item-quantidade"
                    className="text-[10.5px] font-bold text-error-fg"
                  >
                    {activeItemErrors.quantidade}
                  </span>
                ) : (
                  getFatorUnidadeComercial(activeItem.unidadeComercial) > 1 &&
                  activeItem.quantidade > 0 && (
                    <span
                      className="rounded-md bg-info-bg px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-info-fg tabular-nums"
                      title="Quantidade física total considerada na produção"
                    >
                      = {formatNumberBR(resolveQuantidadeProducao(activeItem.quantidade, activeItem.unidadeComercial), 0)} un
                    </span>
                  )
                )}
              </div>
              <div className="flex h-9 items-center gap-1">
                <SafeTextInput
                  value={activeItem.quantidade > 0 ? formatNumberBR(activeItem.quantidade, 0) : ""}
                  placeholder="0"
                  align="right"
                  inputMode="numeric"
                  liveCommitEmpty
                  className={`h-9 min-w-0 flex-1 rounded-lg border-2 bg-surface px-2.5 font-mono text-[15px] font-extrabold text-foreground shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] outline-hidden placeholder:text-text-subtle focus:border-[var(--crm-accent)] focus:ring-2 focus:ring-[var(--crm-accent)]/20 ${
                    activeItemErrors?.quantidade
                      ? "border-error ring-1 ring-error/40"
                      : "border-border-strong"
                  }`}
                  onCommit={(raw) => {
                    const cleaned = raw.trim();
                    if (!cleaned) {
                      updateItem((it) => ({ ...it, quantidade: 0 }));
                      return;
                    }
                    const n = parseLocaleNumber(cleaned, { integerOnly: true });
                    if (n !== null && n >= 0) {
                      updateItem((it) => ({ ...it, quantidade: n }));
                    }
                  }}
                />
                <select
                  value={activeItem.unidadeComercial}
                  onChange={(e) =>
                    updateItem((it) => ({ ...it, unidadeComercial: e.target.value }))
                  }
                  className="h-9 w-16 rounded-lg border border-border-strong bg-surface px-1.5 text-xs font-semibold outline-hidden"
                  title="Unidade comercial (Ct = x100 peças, Ml = x1.000 peças)"
                >
                  <option value="Un">Un</option>
                  <option value="Ct">Ct</option>
                  <option value="Ml">Ml</option>
                  <option value="M²">M²</option>
                  <option value="Conj">Conj</option>
                </select>
              </div>
            </div>

            {/* Tipo de orçamento (Busca instantânea — nunca aparece na proposta do cliente) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground">
                  Tipo de serviço (interno)
                </label>
                {activeItem.ehTerceirizado ? (
                  <span className="inline-flex items-center rounded-md bg-warning-bg px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-warning-fg">
                    Medida + Custo
                  </span>
                ) : activeTipo?.codigo ? (
                  <span className="inline-flex items-center rounded-md bg-info-bg px-1.5 py-0.5 font-mono text-[10.5px] font-bold leading-none text-info-fg">
                    {activeTipo.codigo}
                  </span>
                ) : null}
              </div>
              <SearchableSelect
                value={activeItem.tipoOrcamentoId ?? ""}
                onChange={handleSelectTipoOrcamento}
                options={tipoOrcamentoOptions}
                placeholder="Selecionar tipo de serviço..."
                searchPlaceholder="Digite o tipo (ex: Terceirização, Cartão, Lona, Fachada...)"
                allowClear
                clearLabel="Serviço Personalizado (Limpar)"
                hideIcon
                minMenuWidth={340}
                ariaLabel="Tipo de serviço"
                triggerClassName="flex h-9 w-full items-center justify-between gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 text-left text-[13px] font-semibold text-foreground outline-hidden transition hover:border-sky-400 focus:border-primary"
                triggerStyle={{}}
              />
            </div>

            {/* Título / Descrição do serviço (é o que aparece na proposta do cliente) */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground">
                  Descrição / Título do item (exibido na proposta)
                </label>
                {activeItemErrors?.tituloServico && (
                  <span
                    data-testid="err-item-titulo"
                    className="text-[11px] font-semibold text-error-fg"
                  >
                    {activeItemErrors.tituloServico}
                  </span>
                )}
              </div>
              <input
                type="text"
                aria-invalid={Boolean(activeItemErrors?.tituloServico)}
                value={activeItem.tituloServico}
                placeholder="Ex.: Cartão de Visita Couché 300g, Placa ACM, Adesivo Vinil..."
                onChange={(e) =>
                  updateItem(
                    (it) => ({ ...it, tituloServico: e.target.value }),
                    { preserveManualOverride: true },
                  )
                }
                className={`h-9 rounded-lg border bg-surface px-3 text-[13px] font-medium outline-hidden placeholder:text-text-subtle focus:border-primary ${
                  activeItemErrors?.tituloServico
                    ? "border-error ring-1 ring-error/40"
                    : "border-border-strong"
                }`}
              />
            </div>
          </div>

          {/* Ações rápidas compactas (Lombada + Multi-Qtds + Exibir total) sem atrapalhar a quantidade */}
          {(activeItemCalc?.lombadaMm ?? 0) > 0 && (
            <div className="mt-2 flex items-center gap-2 text-xs text-foreground">
              <span className="font-semibold text-muted-foreground">Lombada Estimada:</span>
              <span className="font-bold text-foreground">
                {formatNumberBR(activeItemCalc?.lombadaMm ?? 0, 1)} mm
                {activeItemCalc?.wireoBitolaSugerida
                  ? ` • Wire-o ${activeItemCalc.wireoBitolaSugerida}`
                  : ""}
              </span>
            </div>
          )}

          {pendenciasAcab.length > 0 && !activeItem.ehTerceirizado && (
            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning-bg px-3 py-2 text-xs font-semibold text-warning-fg">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning-fg" />
              <span>
                Atenção: configure os parâmetros obrigatórios (tempo, medida ou dificuldade) para calcular:{" "}
                <strong>{pendenciasAcab.join(", ")}</strong>.
              </span>
            </div>
          )}
          </>
          )}
        </section>

        {/* CORPO PRINCIPAL — VISÃO GERAL MULTI-ITENS, MODO TERCEIRIZAÇÃO OU PRODUÇÃO INTERNA 2 COLUNAS */}
        {visaoGeralOpen ? (
          <VisaoGeralItensPanel
            draft={draft}
            calc={calc}
            podeVerCustos={podeVerCustos}
            onSelectItem={(idx) => {
              setActiveItemIdx(idx);
              setActivePlanoIdx(0);
              setVisaoGeralOpen(false);
            }}
            onToggleInclude={handleToggleItemInProposta}
            onDuplicateItem={handleDuplicateItemByIdx}
            onRemoveItem={handleRemoveItem}
            onAddItem={handleAddItem}
          />
        ) : activeItem.ehTerceirizado ? (
          <section className="rounded-xl border border-border-strong bg-surface p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Cálculo Simplificado (Medida e Custo)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Informe apenas a medida final e o valor de custo do fornecedor. Na proposta ao cliente e na O.S. aparece apenas a descrição do item e a medida — nunca &quot;terceirização&quot;.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-foreground">Largura (cm)</label>
                <SafeTextInput
                  value={activePlano.larguraCm > 0 ? formatNumberBR(activePlano.larguraCm, 0, 2) : ""}
                  placeholder="Ex.: 21"
                  align="right"
                  className="h-10 rounded-lg border border-border-strong bg-surface px-3 font-mono text-sm font-bold text-foreground outline-hidden focus:border-primary"
                  onCommit={(raw) => {
                    const n = parseLocaleNumber(raw);
                    updatePlano(0, (pl) => ({ ...pl, larguraCm: n !== null && n >= 0 ? n : 0 }));
                  }}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-foreground">Altura (cm)</label>
                <SafeTextInput
                  value={activePlano.alturaCm > 0 ? formatNumberBR(activePlano.alturaCm, 0, 2) : ""}
                  placeholder="Ex.: 29,7"
                  align="right"
                  className="h-10 rounded-lg border border-border-strong bg-surface px-3 font-mono text-sm font-bold text-foreground outline-hidden focus:border-primary"
                  onCommit={(raw) => {
                    const n = parseLocaleNumber(raw);
                    updatePlano(0, (pl) => ({ ...pl, alturaCm: n !== null && n >= 0 ? n : 0 }));
                  }}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-foreground">
                  Valor de Custo Total (R$)
                </label>
                <SafeTextInput
                  value={
                    activeItem.custoTerceirizado && activeItem.custoTerceirizado > 0
                      ? formatNumberBR(activeItem.custoTerceirizado, 2)
                      : ""
                  }
                  placeholder="0,00"
                  align="right"
                  className="h-10 rounded-lg border border-warning/60 bg-warning-bg/60 px-3 font-mono text-base font-extrabold text-foreground outline-hidden focus:border-primary"
                  onCommit={(raw) => {
                    const n = parseLocaleNumber(raw);
                    updateItem((it) => ({
                      ...it,
                      custoTerceirizado: n !== null && n >= 0 ? round(n, 2) : 0,
                      valorManualOverride: null,
                    }));
                  }}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-1">
              <label className="text-xs font-semibold text-foreground">
                Observações comerciais do item (exibidas na proposta)
              </label>
              <textarea
                rows={2}
                value={activeItem.observacoesComerciais ?? ""}
                onChange={(e) =>
                  updateItem(
                    (it) => ({ ...it, observacoesComerciais: e.target.value }),
                    { preserveManualOverride: true },
                  )
                }
                placeholder="Detalhes de acabamento, entrega ou especificações..."
                className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-foreground outline-hidden focus:border-primary"
              />
            </div>
          </section>
        ) : (
        <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 2xl:grid-cols-[minmax(580px,56%)_1fr]">
          {/* COLUNA ESQUERDA */}
          <div className="flex min-w-0 flex-col gap-2">
            {/* A) GRADE DE PLANOS */}
            <div className="overflow-hidden rounded-xl border border-border-strong bg-surface shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-elevated/60 px-3 py-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Planos, Medidas &amp; Substratos
                </span>
                <span className="text-[10.5px] text-text-subtle">
                  Clique em qualquer célula branca para editar
                </span>
              </div>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border-strong bg-surface-elevated text-xs font-semibold text-foreground">
                    <th className="w-8 border-r border-border-strong px-1 py-1.5 text-center">#</th>
                    <th className="w-28 border-r border-border-strong px-2 py-1.5 text-left">
                      Plano
                    </th>
                    <th className="w-[92px] border-r border-border-strong px-1.5 py-1.5 text-center">
                      Formato (cm)
                    </th>
                    <th className="w-16 border-r border-border-strong px-1 py-1.5 text-center">
                      Mont.
                    </th>
                    <th className="w-14 border-r border-border-strong px-1 py-1.5 text-center">
                      {activeTipo?.exige_vias || activeMotor === "blocos" ? "Vias" : "Págs"}
                    </th>
                    <th className="w-[82px] border-r border-border-strong px-1 py-1.5 text-center">Cores</th>
                    <th className="min-w-[150px] border-r border-border-strong px-2 py-1.5 text-left">
                      <div className="flex items-center justify-between gap-1">
                        <span>Material (Substrato)</span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickCadastro({
                              kind: "substrato",
                              initialName: "",
                              targetPlanoIdx: safePlanoIdx,
                            })
                          }
                          title="Cadastrar novo substrato / material"
                          className="inline-flex h-5 items-center gap-0.5 rounded-md border border-border-strong bg-surface px-1.5 text-[10.5px] font-semibold text-foreground transition hover:border-border-strong hover:bg-surface-elevated hover:text-foreground"
                        >
                          <Plus className="h-3 w-3" />
                          Novo
                        </button>
                      </div>
                    </th>
                    <th className="w-40 border-r border-border-strong px-2 py-1.5 text-left">
                      Gram. / Esp.
                    </th>
                    <th className="w-8 px-1 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={handleAddPlano}
                        title="Adicionar novo plano (ex.: Capa, Miolo...)"
                        className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] hover:brightness-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {activeItem.planos.map((pl, pIdx) => {
                    const isSel = pIdx === safePlanoIdx;
                    const pCalc = activeItemCalc?.planos[pIdx];
                    const hasExplicitSub = Boolean(pl.substratoPerfilKey || pl.substratoCodigo);
                    const resolvedMatch = hasExplicitSub
                      ? findProfileForSubstrateCode(substrateProfileGroups, pl.substratoCodigo)
                      : { group: undefined, candidate: undefined };
                    const selGroup = hasExplicitSub
                      ? substrateProfileGroups.find((g) => g.profileKey === pl.substratoPerfilKey) ??
                        resolvedMatch.group
                      : undefined;
                    const variations = selGroup ? sortVariationCandidates(selGroup.candidates) : [];
                    const isBobinaGroup = variations.some((v) => v.substrate.formato_tipo === "bobina");
                    const isAutoBobina = isBobinaGroup && pl.substratoFormatoModo !== "especifico";
                    const selVarKey = isAutoBobina
                      ? "__auto_bobina__"
                      : (resolvedMatch.candidate?.key ??
                        (hasExplicitSub ? (variations[0]?.key ?? pl.substratoCodigo ?? "") : ""));

                    const variationOptions = [
                      ...(isBobinaGroup
                        ? [
                            {
                              value: "__auto_bobina__",
                              label: pCalc?.folhaMaeWCm
                                ? `Auto • ${formatNumberBR(pCalc.folhaMaeWCm / 100, 2)}m`
                                : "Auto (melhor largura)",
                              rightText: "Nesting",
                              searchText: "auto automatica melhor largura nesting bobina",
                            },
                          ]
                        : []),
                      ...variations.map((v) => {
                        const un = formatVariationShortUnit(v.substrate.unidade_consumo);
                        const pr = formatNumberBR(v.substrate.custo_unitario, 2);
                        const gramNum = v.substrate.gramatura_g ? String(v.substrate.gramatura_g) : "";
                        const largM =
                          v.substrate.formato_tipo === "bobina" && v.substrate.largura_mm > 0
                            ? `${(v.substrate.largura_mm / 1000).toFixed(2)}m`
                            : "";
                        return {
                          value: v.key,
                          label: `${v.especificacao} (${v.formatoLabel})`,
                          rightText: `R$ ${pr}/${un}`,
                          searchText: `${gramNum} ${v.especificacao} ${largM} ${v.formatoLabel} ${v.substrate.nome}`,
                        };
                      }),
                    ];

                    const dimStr =
                      pl.larguraCm > 0 && pl.alturaCm > 0
                        ? `${formatNumberBR(pl.larguraCm, pl.larguraCm % 1 === 0 ? 0 : 1)}x${formatNumberBR(pl.alturaCm, pl.alturaCm % 1 === 0 ? 0 : 1)}`
                        : "";
                    const montStr =
                      pl.montagemTexto ??
                      (pl.montagemManualOverride ? String(pl.montagemManualOverride) : "");
                    const plErr = activeItemErrors?.planos[pl.id];

                    return (
                      <tr
                        key={pl.id}
                        onClick={() => setActivePlanoIdx(pIdx)}
                        className={
                          isSel
                            ? "border-l-[3px] border-l-[var(--crm-accent)] bg-surface"
                            : "bg-surface hover:bg-surface-elevated/40"
                        }
                      >
                        <td className="border-r border-border bg-surface-elevated/80 px-1 py-1 text-center font-mono text-xs font-bold text-muted-foreground select-none">
                          {String(pIdx + 1).padStart(2, "0")}
                        </td>
                        <td className="border-r border-border bg-surface p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30">
                          <input
                            type="text"
                            value={pl.nome}
                            onChange={(e) =>
                              updatePlano(
                                pIdx,
                                (p) => ({ ...p, nome: e.target.value }),
                                { preserveManualOverride: true },
                              )
                            }
                            className="h-9 w-full bg-transparent px-2 text-[13px] font-medium text-foreground outline-hidden focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                          />
                        </td>
                        <td
                          className={`border-r border-border p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30 ${
                            plErr?.dimensoes ? "bg-error-bg/60 ring-1 ring-inset ring-error" : "bg-surface"
                          }`}
                        >
                          <SafeTextInput
                            value={dimStr}
                            placeholder={plErr?.dimensoes ?? "LxA"}
                            align="center"
                            title={
                              plErr?.dimensoes ??
                              "Largura × Altura em cm (ex.: 9x5 ou 21x29,7)"
                            }
                            className="h-9 w-full bg-transparent px-1 font-mono text-[13.5px] font-extrabold text-foreground outline-hidden placeholder:font-normal placeholder:text-text-subtle focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                            onCommit={(raw) => handleChangePlanoDim(pIdx, raw)}
                          />
                        </td>
                        <td className="border-r border-border bg-surface p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30">
                          <SafeTextInput
                            value={montStr}
                            align="center"
                            placeholder={String(pCalc?.pecasPorFolha ?? "")}
                            title="Montagem (ex.: 9TR, 18 ou vazio para automático)"
                            className="h-9 w-full bg-transparent px-1 font-mono text-[13px] font-semibold text-foreground outline-hidden placeholder:text-text-subtle focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                            onCommit={(raw) => handleChangePlanoMont(pIdx, raw)}
                          />
                        </td>
                        <td className="border-r border-border bg-surface p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30">
                          {activeTipo?.exige_vias || activeMotor === "blocos" ? (
                            <SafeTextInput
                              value={String(pl.numVias ?? 1)}
                              align="center"
                              inputMode="numeric"
                              title="Número de vias do bloco (sincronizado com o painel de Blocos abaixo)"
                              className="h-9 w-full bg-transparent px-1 font-mono text-[13px] font-semibold outline-hidden focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                              onCommit={(raw) => {
                                const n = parseLocaleNumber(raw, { integerOnly: true });
                                if (n !== null && n >= 1 && n <= 20) {
                                  updatePlano(pIdx, (p) => ({
                                    ...p,
                                    numVias: n,
                                  }));
                                }
                              }}
                            />
                          ) : (
                            <SafeTextInput
                              value={String(pl.paginasOuVias || 1)}
                              align="center"
                              inputMode="numeric"
                              className="h-9 w-full bg-transparent px-1 font-mono text-[13px] font-semibold outline-hidden focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                              onCommit={(raw) => {
                                const n = parseLocaleNumber(raw, { integerOnly: true });
                                if (n !== null && n >= 1 && n <= 2000) {
                                  updatePlano(pIdx, (p) => ({
                                    ...p,
                                    paginasOuVias: n,
                                    ehPaginado: n > 1,
                                  }));
                                }
                              }}
                            />
                          )}
                        </td>
                        <td className="border-r border-border bg-surface p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30">
                          <SafeTextInput
                            value={pl.cores ? formatCoresLabel(pl.cores) : ""}
                            placeholder="Ex: 4x0"
                            align="center"
                            title="Digite a cor (ex.: 4x0, 4x4, 1x0, 1x1 ou Sem impressão)"
                            className="h-9 w-full bg-transparent px-1.5 font-mono text-[13.5px] font-extrabold text-foreground outline-hidden placeholder:font-normal placeholder:text-text-subtle focus:bg-warning-bg/70 focus:ring-2 focus:ring-inset focus:ring-[var(--crm-accent)]/40"
                            onCommit={(raw) =>
                              updatePlano(pIdx, (p) => ({ ...p, cores: normalizeCoresInput(raw) }))
                            }
                          />
                        </td>
                        <td
                          className={`border-r border-border p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30 ${
                            plErr?.substrato ? "bg-error-bg/60 ring-1 ring-inset ring-error" : "bg-surface"
                          }`}
                        >
                          <SearchableSelect
                            value={selGroup?.profileKey ?? ""}
                            onChange={(val) => handleChangePlanoProfile(pIdx, val)}
                            options={substrateProfileOptions}
                            placeholder={plErr?.substrato ?? "Digite o substrato..."}
                            searchPlaceholder="Digite o substrato (ex: Couché, Lona 340, Adesivo...)"
                            hideIcon
                            inlineSearch
                            minMenuWidth={310}
                            ariaLabel="Material (Substrato)"
                            footerAction={{
                              label: "Novo substrato",
                              onClick: (typed) =>
                                setQuickCadastro({
                                  kind: "substrato",
                                  initialName: typed,
                                  targetPlanoIdx: pIdx,
                                }),
                            }}
                            triggerClassName="flex h-9 w-full items-center justify-between gap-1 bg-transparent px-2 text-left text-[13px] font-semibold text-foreground outline-hidden hover:bg-[var(--crm-accent-soft)]/30 focus-within:bg-warning-bg/70 focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--crm-accent)]/40"
                            triggerStyle={{}}
                          />
                        </td>
                        <td className="border-r border-border bg-surface p-0 transition-colors hover:bg-[var(--crm-accent-soft)]/30">
                          <SearchableSelect
                            value={selVarKey}
                            onChange={(val) => handleChangePlanoVariation(pIdx, val)}
                            options={variationOptions}
                            placeholder={
                              selGroup
                                ? isBobinaGroup
                                  ? "Auto (largura)"
                                  : "Digite gram. (ex: 300)..."
                                : "—"
                            }
                            searchPlaceholder="Digite gramatura ou largura (ex: 300, 115, 1.50...)"
                            disabled={!selGroup || variationOptions.length === 0}
                            hideIcon
                            inlineSearch
                            minMenuWidth={300}
                            ariaLabel="Gramatura / Espessura / Medida"
                            triggerClassName="flex h-9 w-full items-center justify-between gap-1 bg-transparent px-2 text-left font-mono text-[12.5px] font-semibold text-foreground outline-hidden hover:bg-[var(--crm-accent-soft)]/30 focus-within:bg-warning-bg/70 focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--crm-accent)]/40 disabled:bg-surface-elevated/60 disabled:opacity-55"
                            triggerStyle={{}}
                          />
                        </td>
                        <td className="bg-surface-elevated/40 px-1 text-center">
                          {activeItem.planos.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemovePlano(pIdx);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-error-bg text-error-fg transition hover:brightness-95 active:scale-[0.95]"
                              title="Remover plano"
                              aria-label="Remover plano"
                            >
                              <X className="h-4 w-4 stroke-[2.5]" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </div>

            {/* Strip de seleção rápida do Plano ativo — só aparece quando há 2+ planos ou alerta técnico */}
            {(activeItem.planos.length > 1 ||
              (activePlanoCalc?.alertasTecnicos && activePlanoCalc.alertasTecnicos.length > 0)) && (
              <div className="flex items-center justify-between px-0.5">
                {activeItem.planos.length > 1 ? (
                  <div className="flex items-center gap-1">
                    {activeItem.planos.map((pl, idx) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => setActivePlanoIdx(idx)}
                        className={`no-press rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums transition-[background-color,color] duration-[140ms] ease-[var(--ease-out)] ${
                          idx === safePlanoIdx
                            ? "border-[var(--crm-accent)] bg-[var(--crm-accent-soft)] text-[var(--crm-accent)]"
                            : "border-border-strong bg-surface-elevated text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")} • {pl.nome}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span />
                )}
                {activePlanoCalc?.alertasTecnicos && activePlanoCalc.alertasTecnicos.length > 0 && (
                  <span className="truncate text-[11px] font-medium text-warning-fg">
                    ⚠ {activePlanoCalc.alertasTecnicos[0]}
                  </span>
                )}
              </div>
            )}

            {/* B) FICHA TÉCNICA COMPLETA DO PLANO */}
            <Ge4PlanoTechGrid
              plano={activePlano}
              planoCalc={activePlanoCalc}
              sangriaMm={activeItem.sangriaMm}
              matrizAtiva={activeItem.matriz.ativo}
              compatiblePrinters={compatiblePrinters}
              activeDensityModes={activeDensityModes}
              motor={activeMotor}
              exigeVias={Boolean(activeTipo?.exige_vias)}
              exigePaginas={Boolean(activeTipo?.exige_paginas)}
              quantidadeItem={resolveQuantidadeProducao(
                activeItem.quantidade,
                activeItem.unidadeComercial,
              )}
              onChangePlano={(updater) => updatePlano(safePlanoIdx, updater)}
              onChangeSangriaMm={(nextMm) =>
                updateItem((it) => ({ ...it, sangriaMm: nextMm }))
              }
              onChangeMachine={handleChangeMachine}
              onChangeDensity={handleChangeDensity}
              onOpenNewMachine={(typed) =>
                setQuickCadastro({
                  kind: "maquina",
                  initialName: typed ?? "",
                  targetPlanoIdx: safePlanoIdx,
                })
              }
              onToggleMatriz={() =>
                updateItem((it) => ({
                  ...it,
                  matriz: { ...it.matriz, ativo: !it.matriz.ativo },
                }))
              }
            />

          </div>

          {/* COLUNA DIREITA: Acabamentos | Outros Mat. | Observações | Cálculos + Folha Mãe SVG */}
          <Ge4PainelDireito
            rightTab={rightTab}
            onChangeRightTab={setRightTab}
            draft={draft}
            activeItem={activeItem}
            activePlano={activePlano}
            activeItemCalc={activeItemCalc}
            activePlanoCalc={activePlanoCalc}
            activeTipo={activeTipo}
            catalog={catalog}
            podeVerCustos={podeVerCustos}
            saving={saving}
            onSave={onSave}
            onUpdateItem={updateItem}
            onUpdatePlano={(updater) => updatePlano(safePlanoIdx, updater)}
            onUpdateDraft={onChangeDraft}
            onOpenAcabPanel={() => setAcabPanelOpen(true)}
            onOpenNewFinish={(typed) =>
              setQuickCadastro({
                kind: "acabamento",
                initialName: typed ?? "",
              })
            }
            onExpandNesting={() => setNestingExpanded(true)}
            onOpenMemoria={onOpenMemoria}
          />
        </div>

        {/* PAINEL VISUAL FULL-WIDTH ABAIXO: ESTRUTURA METÁLICA & BANDEJA ACM (SOMENTE PARA TIPOS CV ELEGÍVEIS) */}
        {cvEligibility.mostrarCvPainel && (
          <PainelCvEstruturaAcm
            plano={activePlano}
            quantidade={activeItem.quantidade}
            permiteEstruturaMetalica={cvEligibility.permiteEstruturaMetalica}
            permiteBandejaAcm={cvEligibility.permiteBandejaAcm}
            espessuraSubstratoMm={activePlanoCalc?.substrate?.espessura_mm}
            podeVerCustos={podeVerCustos}
            onUpdatePlano={(updater) => updatePlano(safePlanoIdx, updater)}
            onExpandVisual={() => setNestingExpanded(true)}
          />
        )}
        </div>
        )}

        {/* CONDIÇÕES COMERCIAIS, MARGEM & PAGAMENTO (BLOCO NORMAL NO FINAL DO ORÇAMENTO) */}
        <section
          ref={condicoesSectionRef}
          aria-label="Condições comerciais e financeiras"
          className="scroll-mb-28 rounded-xl border border-border-strong bg-surface p-3.5 shadow-xs"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Condições Comerciais, Margem &amp; Pagamento
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {!activeItem.ehTerceirizado && (
                <button
                  type="button"
                  onClick={() => onOpenMultiQtd(safeItemIdx)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition hover:border-[var(--crm-accent)] hover:text-[var(--crm-accent)]"
                  style={{
                    borderColor: "var(--crm-border-strong)",
                    backgroundColor: "var(--crm-surface)",
                    color: "var(--crm-text)",
                  }}
                  title="Simular preços para múltiplas quantidades deste item"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  Simular Multi-Qtds
                </button>
              )}

              <label
                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground select-none"
                title="Desmarque para propostas comparativas (ex.: 100 / 200 / 300 un.) sem somar os itens"
              >
                <input
                  type="checkbox"
                  checked={draft.exibirValorTotalProposta !== false}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, exibirValorTotalProposta: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--crm-accent)]"
                />
                Exibir total na proposta
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            {/* Esquerda: Parâmetros financeiros essenciais */}
            <div className="flex flex-wrap items-end gap-2.5">
              {podeVerCustos && (
                <>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-foreground">Margem</span>
                    <SafeTextInput
                      value={`${formatNumberBR(calc.margemConfiguradaPct, 1)} %`}
                      align="right"
                      className="h-9 w-20 rounded-lg border border-border-strong bg-surface px-2 text-[13px] font-bold text-foreground outline-hidden focus:border-primary"
                      onCommit={(raw) => {
                        const n = parseLocaleNumber(raw.replace("%", ""));
                        onChangeDraft({
                          ...draft,
                          margemOverridePct: n !== null && n >= 0 && n < 90 ? n : null,
                          totalManualOverride: null,
                          itens: clearItemsManualOverride(draft.itens),
                        });
                      }}
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-foreground">Marg. Real</span>
                    <SafeTextInput
                      value={`${formatNumberBR(activeItemMargemRealPct, 2)} %`}
                      align="right"
                      className="h-9 w-22 rounded-lg border border-border-strong bg-surface-elevated px-2 text-[13px] font-bold text-foreground outline-hidden focus:border-primary"
                      onCommit={commitMargemReal}
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Imposto</span>
                    <SafeTextInput
                      value={`${formatNumberBR(calc.impostosAplicadosPct, 1)} %`}
                      align="right"
                      className="h-9 w-20 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                      onCommit={(raw) => {
                        const n = parseLocaleNumber(raw.replace("%", ""));
                        onChangeDraft({
                          ...draft,
                          impostosOverridePct: n !== null && n >= 0 && n < 80 ? n : null,
                          isvPct: null,
                          issPct: null,
                          icmPct: null,
                          ipiPct: null,
                          totalManualOverride: null,
                          itens: clearItemsManualOverride(draft.itens),
                        });
                      }}
                    />
                  </label>

                  <label className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">Comissão</span>
                    <SafeTextInput
                      value={`${formatNumberBR(calc.comissaoAplicadaPct, 1)} %`}
                      align="right"
                      className="h-9 w-20 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                      onCommit={(raw) => {
                        const n = parseLocaleNumber(raw.replace("%", ""));
                        onChangeDraft({
                          ...draft,
                          comissaoOverridePct: n !== null && n >= 0 ? n : null,
                          cvPct: null,
                          caPct: null,
                          cePct: null,
                          ciPct: null,
                          ovPct: null,
                          totalManualOverride: null,
                          itens: clearItemsManualOverride(draft.itens),
                        });
                      }}
                    />
                  </label>
                </>
              )}

              {/* Desconto (% ou R$) */}
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-muted-foreground">Desconto</span>
                  {descontoAplicadoAtual > 0 && (
                    <span className="font-mono text-[10px] font-bold text-error-fg tabular-nums">
                      −R$ {formatNumberBR(descontoAplicadoAtual, 2)}
                    </span>
                  )}
                </div>
                <div className="flex h-9 items-center overflow-hidden rounded-lg border border-border-strong bg-surface focus-within:border-primary">
                  <div className="flex h-full border-r border-border bg-surface-elevated p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft({
                          ...draft,
                          descontoTipo: "percent",
                          descontoValor: 0,
                          totalManualOverride: null,
                        })
                      }
                      className={`h-full rounded-md px-1.5 text-[11px] font-bold transition ${
                        descontoTipoAtual === "percent"
                          ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      title="Desconto em percentual (%)"
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft({
                          ...draft,
                          descontoTipo: "valor",
                          descontoValor: 0,
                          totalManualOverride: null,
                        })
                      }
                      className={`h-full rounded-md px-1.5 text-[11px] font-bold transition ${
                        descontoTipoAtual === "valor"
                          ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)]"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      title="Desconto em reais (R$)"
                    >
                      R$
                    </button>
                  </div>
                  <SafeTextInput
                    value={
                      draft.descontoValor && draft.descontoValor > 0
                        ? formatNumberBR(draft.descontoValor, descontoTipoAtual === "percent" ? 1 : 2)
                        : ""
                    }
                    placeholder={descontoTipoAtual === "percent" ? "0,0" : "0,00"}
                    align="right"
                    liveCommitEmpty
                    className="h-full w-18 bg-transparent px-2 font-mono text-xs font-semibold text-foreground outline-hidden"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      const nextVal =
                        n !== null && n > 0
                          ? descontoTipoAtual === "percent"
                            ? Math.min(100, n)
                            : n
                          : 0;
                      onChangeDraft({
                        ...draft,
                        descontoValor: nextVal,
                        totalManualOverride: null,
                      });
                    }}
                  />
                </div>
              </div>

              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold text-muted-foreground">Acréscimo (R$)</span>
                <SafeTextInput
                  value={draft.acrescimoValor ? formatNumberBR(draft.acrescimoValor, 2) : ""}
                  placeholder="0,00"
                  align="right"
                  liveCommitEmpty
                  className="h-9 w-22 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                  onCommit={(raw) => {
                    const n = parseLocaleNumber(raw);
                    onChangeDraft({
                      ...draft,
                      acrescimoValor: n !== null && n >= 0 ? n : 0,
                      totalManualOverride: null,
                    });
                  }}
                />
              </label>

              <label className="flex flex-col gap-0.5">
                <span
                  className="text-[11px] font-semibold text-muted-foreground"
                  title="Frete embutido na nota fiscal (entra no Total Geral e na base de impostos)"
                >
                  Frete (embutido R$)
                </span>
                <SafeTextInput
                  value={draft.freteValor ? formatNumberBR(draft.freteValor, 2) : ""}
                  placeholder="0,00"
                  align="right"
                  liveCommitEmpty
                  className="h-9 w-22 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                  onCommit={(raw) => {
                    const n = parseLocaleNumber(raw);
                    onChangeDraft({
                      ...draft,
                      freteValor: n !== null && n >= 0 ? n : 0,
                      totalManualOverride: null,
                    });
                  }}
                />
              </label>

              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-foreground">
                  Prazo {draft.itens.length > 1 ? `Item ${String(safeItemIdx + 1).padStart(2, "0")}` : "Entrega"}
                </span>
                <div className="flex h-9 items-center rounded-lg border border-border-strong bg-surface px-2">
                  <PrazoDiasInput
                    value={activeItem.prazoDiasUteis ?? 4}
                    min={1}
                    max={365}
                    onChangeValue={(n) => {
                      const nextItens = draft.itens.map((it, idx) =>
                        idx === safeItemIdx ? { ...it, prazoDiasUteis: n } : it,
                      );
                      const included = nextItens.filter((it) => it.incluirNaProposta !== false);
                      const source = included.length > 0 ? included : nextItens;
                      const prazos = Array.from(
                        new Set(source.map((it) => Math.max(1, it.prazoDiasUteis ?? n))),
                      ).sort((a, b) => a - b);
                      const prazoTexto =
                        prazos.length === 1
                          ? `${prazos[0]} ${prazos[0] === 1 ? "dia útil" : "dias úteis"}, após aprovação da arte.`
                          : prazos.length > 1
                            ? `Conforme cada item (${prazos[0]} a ${prazos[prazos.length - 1]} dias úteis, após aprovação da arte).`
                            : `${n} ${n === 1 ? "dia útil" : "dias úteis"}, após aprovação da arte.`;
                      onChangeDraft({
                        ...draft,
                        itens: nextItens,
                        prazoEntregaTexto: prazoTexto,
                      });
                    }}
                    className="w-11 bg-transparent text-right font-mono text-xs font-bold text-foreground outline-hidden"
                  />
                  <span className="ml-1 text-[11px] text-muted-foreground">
                    {(activeItem.prazoDiasUteis ?? 4) === 1 ? "dia útil" : "dias úteis"}
                  </span>
                </div>
              </label>
            </div>

            {/* Direita: Pagamento individual do item + Entrada 50% / 100% / 0% + Arredondar + Avançados */}
            <div className="flex flex-wrap items-end gap-2.5">
              <label className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-foreground">
                  Pagamento {draft.itens.length > 1 ? `Item ${String(safeItemIdx + 1).padStart(2, "0")}` : ""}
                </span>
                <select
                  value={activeCondicaoId}
                  onChange={(e) => handleChangePagto(e.target.value)}
                  className="h-9 min-w-[155px] rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-semibold text-foreground outline-hidden focus:border-primary"
                >
                  {condicoesPagamento.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-foreground">
                  Entrada{" "}
                  <span className="font-mono font-normal text-muted-foreground">
                    {activeEntradaModo === "entrada_personalizada"
                      ? `(R$ ${formatNumberBR(activeEntradaValorAtual, 2)} + Saldo R$ ${formatNumberBR(round(Math.max(0, activeItemValorVenda - activeEntradaValorAtual), 2), 2)})`
                      : activeEntradaModo === "sinal_50_50"
                        ? `(R$ ${formatNumberBR(round(activeItemValorVenda * 0.5, 2), 2)} + R$ ${formatNumberBR(round(activeItemValorVenda * 0.5, 2), 2)})`
                        : activeEntradaModo === "faturado"
                          ? "(Sem entrada)"
                          : `(100% — R$ ${formatNumberBR(activeItemValorVenda, 2)})`}
                  </span>
                </span>
                <div className="flex h-9 items-center gap-1 rounded-lg border border-border bg-surface-elevated p-1">
                  <button
                    type="button"
                    onClick={() => handleChangeEntradaModo("sinal_50_50")}
                    className={`h-7 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                      activeEntradaModo === "sinal_50_50"
                        ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-2xs"
                        : "bg-surface text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeEntradaModo("a_vista")}
                    className={`h-7 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                      activeEntradaModo === "a_vista"
                        ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-2xs"
                        : "bg-surface text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    100%
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeEntradaModo("faturado")}
                    className={`h-7 rounded-md px-2 text-xs font-semibold transition-colors ${
                      activeEntradaModo === "faturado"
                        ? "bg-[var(--crm-accent)] text-[var(--crm-accent-fg)] shadow-2xs"
                        : "bg-surface text-muted-foreground hover:bg-surface-elevated"
                    }`}
                    title="Sem entrada (Boleto / Faturado)"
                  >
                    0%
                  </button>
                  <div
                    className={`flex h-7 items-center rounded-md border px-1.5 ${
                      activeEntradaModo === "entrada_personalizada"
                        ? "border-[var(--crm-accent)] bg-surface ring-1 ring-[var(--crm-accent)]/30"
                        : "border-border-strong bg-surface"
                    }`}
                    title="Digite outro valor de entrada em R$"
                  >
                    <span className="mr-1 text-[10px] font-bold text-muted-foreground">R$</span>
                    <SafeTextInput
                      value={
                        activeEntradaModo === "entrada_personalizada"
                          ? formatNumberBR(activeEntradaValorAtual, 2)
                          : ""
                      }
                      placeholder="Outro valor"
                      align="right"
                      className="w-[74px] bg-transparent font-mono text-xs font-bold text-foreground outline-hidden placeholder:font-sans placeholder:text-[10.5px] placeholder:font-normal placeholder:text-text-subtle"
                      onCommit={(raw) => {
                        const trimmed = raw.trim();
                        if (!trimmed) return;
                        const parsed = parseLocaleNumber(trimmed);
                        if (parsed !== null && parsed >= 0) {
                          handleChangeEntradaValorCustom(parsed);
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-semibold text-foreground select-none">
                <input
                  type="checkbox"
                  checked={draft.arredondarPrecoGe4 ?? true}
                  onChange={(e) => {
                    const nextItens = draft.itens.map((it, idx) =>
                      idx === safeItemIdx ? { ...it, valorManualOverride: null } : it,
                    );
                    onChangeDraft({
                      ...draft,
                      arredondarPrecoGe4: e.target.checked,
                      totalManualOverride: null,
                      itens: nextItens,
                    });
                  }}
                  className="h-4 w-4 accent-[var(--crm-accent)]"
                />
                Arredondar
              </label>

              {podeVerCustos && (
                <button
                  type="button"
                  onClick={() => setAdvancedFinOpen((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                    advancedFinOpen
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border-strong bg-surface text-foreground hover:bg-surface-elevated"
                  }`}
                  title="Abrir campos avançados de comissões, tributos e RKW"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Avançados
                  {advancedFinOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {podeVerCustos && advancedFinOpen && (
            <div className="mt-3 rounded-xl border border-border bg-surface-elevated p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                  Ajustes Avançados (Comissões Detalhadas, Tributos, Mapa RKW e O.S.)
                </span>
                <button
                  type="button"
                  onClick={() => setAdvancedFinOpen(false)}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Recolher
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Com. Vendedor (%)</span>
                  <SafeTextInput
                    value={draft.cvPct ? formatNumberBR(draft.cvPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        cvPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Com. Agência (%)</span>
                  <SafeTextInput
                    value={draft.caPct ? formatNumberBR(draft.caPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        caPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Com. Externa (%)</span>
                  <SafeTextInput
                    value={draft.cePct ? formatNumberBR(draft.cePct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        cePct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Com. Interna (%)</span>
                  <SafeTextInput
                    value={draft.ciPct ? formatNumberBR(draft.ciPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        ciPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Outras Taxas (%)</span>
                  <SafeTextInput
                    value={draft.ovPct ? formatNumberBR(draft.ovPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        ovPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Tx. Financeira (%)</span>
                  <SafeTextInput
                    value={`${formatNumberBR(calc.taxaPagamentoPct, 1)} %`}
                    align="right"
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        taxaFinOverridePct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">ISS (%)</span>
                  <SafeTextInput
                    value={draft.issPct ? formatNumberBR(draft.issPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        issPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">ICMS (%)</span>
                  <SafeTextInput
                    value={draft.icmPct ? formatNumberBR(draft.icmPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        icmPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">IPI (%)</span>
                  <SafeTextInput
                    value={draft.ipiPct ? formatNumberBR(draft.ipiPct, 1) : ""}
                    placeholder="0,0"
                    align="right"
                    liveCommitEmpty
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 font-mono text-xs outline-hidden focus:border-primary"
                    onCommit={(raw) => {
                      const n = parseLocaleNumber(raw.replace("%", ""));
                      onChangeDraft({
                        ...draft,
                        ipiPct: n !== null && n >= 0 ? n : null,
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      });
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Mapa RKW</span>
                  <select
                    value={draft.tipoMapaRkw ?? "real"}
                    onChange={(e) =>
                      onChangeDraft({
                        ...draft,
                        tipoMapaRkw: e.target.value as "real" | "ms1" | "ms2",
                        totalManualOverride: null,
                        itens: clearItemsManualOverride(draft.itens),
                      })
                    }
                    className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs font-semibold outline-hidden focus:border-primary"
                  >
                    <option value="real">Custo Real</option>
                    <option value="ms1">Cenário Segurança</option>
                    <option value="ms2">Cenário Volume</option>
                  </select>
                </label>
                <div className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Itens O.S. / Prod.</span>
                  <div className="flex h-8 items-center rounded-lg border border-border bg-surface-elevated px-2 font-mono text-xs text-foreground">
                    {draft.itens.length} OS • {draft.tempoProducaoDias ?? 0}/{draft.atrasoMedioDias ?? 0}d
                  </div>
                </div>
                <div className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-muted-foreground">Contrib. Marginal</span>
                  <div className="flex h-8 items-center justify-end rounded-lg border border-border bg-surface-elevated px-2 font-mono text-xs text-foreground">
                    {formatNumberBR(cmSobreCfPct, 1)} %
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* BARRA FIXA COMPACTA: APENAS PREÇO DE VENDA, UNITÁRIO, CUSTO E ATALHO PARA CONDIÇÕES */}
      <footer className="sticky bottom-0 z-20 mt-auto border-t border-border-strong bg-surface/95 px-4 py-2 shadow-[0_-4px_16px_rgba(15,23,42,0.10)] backdrop-blur-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                    {draft.itens.length > 1
                      ? `Preço Item ${String(safeItemIdx + 1).padStart(2, "0")}`
                      : "Preço de Venda"}
                  </span>
                  {podeVerCustos && activeItemHasManualOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDraft({
                          ...draft,
                          totalManualOverride: null,
                          itens: clearItemsManualOverride(draft.itens, true),
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning-bg px-1.5 py-0.5 text-[10.5px] font-bold text-warning-fg transition hover:brightness-95"
                      title="Preço ajustado manualmente — clique para voltar ao cálculo automático"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Preço manual • Auto
                    </button>
                  )}
                  {!podeVerCustos && calculatingServer && (
                    <span className="text-[10.5px] font-semibold text-muted-foreground">
                      Atualizando...
                    </span>
                  )}
                </div>
                {podeVerCustos ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-muted-foreground">R$</span>
                    <SafeTextInput
                      value={formatNumberBR(activeItemValorVenda, 2)}
                      align="right"
                      title="Preço de venda do item (editável — recalculado ao digitar)"
                      className={`h-9 w-36 rounded-lg border-2 px-2.5 text-base font-extrabold tabular-nums shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] outline-hidden focus:border-[var(--crm-accent)] focus:ring-2 focus:ring-[var(--crm-accent)]/25 ${
                        activeItemHasManualOverride
                          ? "border-amber-500 bg-warning-bg text-warning-fg"
                          : "border-[var(--crm-accent)]/60 bg-surface text-foreground"
                      }`}
                      onCommit={commitPrecoVenda}
                    />
                  </div>
                ) : (
                  <div
                    data-testid="total-venda-somente-leitura"
                    className="flex h-8 min-w-[8rem] items-center justify-end rounded-lg border border-border-strong bg-surface-elevated px-2.5 font-mono text-base font-extrabold tabular-nums text-foreground"
                  >
                    R$ {formatNumberBR(draft.itens.length <= 1 ? calc.valorFinalComTaxas : activeItemValorVenda, 2)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                  {formatUnidadeComercialLabel(activeItem.unidadeComercial)}
                </span>
                {getFatorUnidadeComercial(activeItem.unidadeComercial) > 1 &&
                  activeItemValorVenda > 0 &&
                  resolveQuantidadeProducao(activeItem.quantidade, activeItem.unidadeComercial) > 0 && (
                    <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                      (R${" "}
                      {formatNumberBR(
                        activeItemValorVenda /
                          resolveQuantidadeProducao(
                            activeItem.quantidade,
                            activeItem.unidadeComercial,
                          ),
                        3,
                        3,
                      )}
                      /un)
                    </span>
                  )}
              </div>
              {podeVerCustos ? (
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-muted-foreground">R$</span>
                  <SafeTextInput
                    value={formatNumberBR(precoUnitarioAtual, 3, 3)}
                    align="right"
                    title="Preço unitário do item (editável — recalculado ao digitar)"
                    className="h-9 w-28 rounded-lg border border-border-strong bg-surface px-2.5 text-sm font-bold tabular-nums text-foreground outline-hidden focus:border-[var(--crm-accent)] focus:ring-2 focus:ring-[var(--crm-accent)]/20"
                    onCommit={commitPrecoUnitario}
                  />
                </div>
              ) : (
                <div className="flex h-8 min-w-[6rem] items-center justify-end rounded-lg border border-border-strong bg-surface-elevated px-2 font-mono text-sm font-bold tabular-nums text-foreground">
                  R$ {formatNumberBR(precoUnitarioAtual, 3, 3)}
                </div>
              )}
            </div>

            {podeVerCustos && (
              <div className="flex flex-col border-l border-border-strong pl-4">
                <span className="text-[11px] font-semibold text-muted-foreground">Custo do Item</span>
                <span className="text-sm font-bold tabular-nums text-foreground">
                  R$ {formatNumberBR(activeItemCustoTotal, 2)}
                </span>
              </div>
            )}

            {hasFechamentoExtra && (
              <div className="flex flex-col border-l border-border-strong pl-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                    Total Geral
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {[
                      descontoAplicadoAtual > 0
                        ? `−R$ ${formatNumberBR(descontoAplicadoAtual, 2)} desc.`
                        : null,
                      acrescimoAplicadoAtual > 0
                        ? `+R$ ${formatNumberBR(acrescimoAplicadoAtual, 2)} acr.`
                        : null,
                      freteAplicadoAtual > 0
                        ? `+R$ ${formatNumberBR(freteAplicadoAtual, 2)} frete`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <span
                  data-testid="rodape-total-geral"
                  className="font-mono text-base font-extrabold tabular-nums"
                  style={{ color: "var(--crm-accent)" }}
                >
                  R$ {formatNumberBR(calc.valorFinalComTaxas, 2)}
                </span>
              </div>
            )}

            {podeVerCustos && calc.valorFinalComTaxas > 0 && (
              <div
                data-testid="semaforo-margem-rodape"
                title={margemSemaforoInfo.label}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold tabular-nums ${margemSemaforoInfo.badgeClass}`}
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${margemSemaforoInfo.dotClass}`} />
                <span>{formatNumberBR(calc.margemRealSobreVendaPct, 1)}%</span>
                <span className="hidden text-[10.5px] font-semibold sm:inline">
                  {margemSemaforoInfo.shortLabel}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              condicoesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-2.5 text-xs font-semibold text-muted-foreground transition hover:border-[var(--crm-accent)] hover:text-foreground"
            title="Descer para Margem, Imposto, Prazo e Condições de Pagamento"
          >
            Condições
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>
      {/* MODAL: PAINEL COMPLETO DE ACABAMENTOS (156 ACABAMENTOS) */}
      <PainelAcabamentosModal
        open={acabPanelOpen}
        onClose={() => setAcabPanelOpen(false)}
        finishes={catalog.finishes}
        machines={catalog.machines}
        planos={activeItem.planos}
        initialSearch=""
        activePlanoId={activePlano.id}
        onOpenNewFinish={(typed) =>
          setQuickCadastro({
            kind: "acabamento",
            initialName: typed ?? "",
          })
        }
        onInclude={(novoAcab) => {
          updateItem((it) => {
            const hasExplicit = Boolean(
              novoAcab.planoId || (novoAcab.planoIds && novoAcab.planoIds.length > 0),
            );
            const inferred = hasExplicit
              ? {}
              : inferDefaultPlanoForAcabamento(novoAcab, it.planos);
            const finalAcab = inferred.planoId ? { ...novoAcab, ...inferred } : novoAcab;
            return {
              ...it,
              acabamentos: [...it.acabamentos, finalAcab],
            };
          });
        }}
      />

      {/* MODAL: CADASTRO RÁPIDO DE SUBSTRATO / ACABAMENTO / MÁQUINA */}
      {quickCadastro && (
        <QuickCadastroModal
          key={`${quickCadastro.kind}-${quickCadastro.initialName ?? ""}`}
          open={Boolean(quickCadastro)}
          kind={quickCadastro.kind}
          initialName={quickCadastro.initialName}
          catalog={catalog}
          onClose={() => setQuickCadastro(null)}
          onCreatedSubstrato={(saved) => {
            onCatalogAddSubstrato?.(saved);
            const pIdx = quickCadastro.targetPlanoIdx ?? safePlanoIdx;
            const profileKey = buildSubstrateProfileGroups([saved])[0]?.profileKey ?? saved.id;
            const spec = inferSubstrateSpec(saved);
            updatePlano(pIdx, (p) => ({
              ...p,
              substratoCodigo: saved.preset_origem_codigo || saved.id,
              substratoNome: saved.nome,
              substratoPerfilKey: profileKey,
              substratoEspecificacao: spec,
              substratoFormatoModo: saved.formato_tipo === "bobina" ? "auto_melhor" : "especifico",
              custoUnitarioSubstratoOverride: null,
              folhaMaeLarguraCmOverride: null,
              folhaMaeAlturaCmOverride: null,
            }));
          }}
          onCreatedMaquina={(saved) => {
            onCatalogAddMaquina?.(saved);
            const pIdx = quickCadastro.targetPlanoIdx ?? safePlanoIdx;
            updatePlano(pIdx, (p) => ({
              ...p,
              maquinaCodigo: saved.preset_origem_codigo || saved.id,
              maquinaNome: saved.nome,
              densidadeModoId: null,
              custoHoraRkwOverride: null,
              custoImpressaoTerceiros: null,
            }));
          }}
          onCreatedAcabamento={(saved) => {
            onCatalogAddAcabamento?.(saved);
            const draftBase = createFinishDraftFromCadastro(saved, catalog.machines);
            const inferred = inferDefaultPlanoForAcabamento(draftBase, activeItem.planos);
            const finalAcab = inferred.planoId ? { ...draftBase, ...inferred } : draftBase;
            updateItem((it) => ({
              ...it,
              acabamentos: [...it.acabamentos, finalAcab],
            }));
          }}
        />
      )}

      {/* MODAL: HISTÓRICO DO CLIENTE (ORÇAMENTOS ANTERIORES & O.S.) */}
      <ClienteHistoricoModal
        open={historicoOpen}
        onClose={() => setHistoricoOpen(false)}
        clienteNome={draft.cliente.nomeRazao}
        contactId={draft.contactId ?? draft.cliente.clienteId}
        orcamentosDoCliente={orcamentosDoCliente}
        onOpenOrcamento={(orc) => {
          onOpenOtherOrcamento?.(orc);
        }}
        onCopyItemToCurrent={handleCopyItemFromHistory}
      />

      {/* MODAL: VISUALIZADOR AMPLIADO DO NESTING 2D */}
      {nestingExpanded && activePlanoCalc && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
          onClick={() => setNestingExpanded(false)}
        >
          <div
            className="crm-modal-panel max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-border-strong bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-4 py-2.5 text-foreground">
              <span className="text-xs font-semibold">
                Aproveitamento Técnico — {activePlano.nome}
              </span>
              <button
                type="button"
                onClick={() => setNestingExpanded(false)}
                className="rounded-md p-1 text-muted-foreground transition-colors duration-[140ms] hover:bg-surface hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <PainelVisualInterativo
                input={activePlanoCalc.painelInput}
                cutMode={activePlano.cutMode}
                manualCutParts={activePlano.manualCutParts}
                manualCutWCm={activePlano.manualCutWCm}
                manualCutHCm={activePlano.manualCutHCm}
                rotatedManual={activePlano.rotatedManual}
                podeVerCustos={podeVerCustos}
                onCutModeChange={(m) => updatePlano(safePlanoIdx, (p) => ({ ...p, cutMode: m }))}
                onManualCutChange={(next) =>
                  updatePlano(safePlanoIdx, (p) => ({
                    ...p,
                    cutMode: "manual",
                    manualCutParts: next.parts ?? p.manualCutParts,
                    manualCutWCm: next.wCm ?? p.manualCutWCm,
                    manualCutHCm: next.hCm ?? p.manualCutHCm,
                  }))
                }
                onToggleRotate90={() =>
                  updatePlano(safePlanoIdx, (p) => ({ ...p, rotatedManual: !p.rotatedManual }))
                }
                chapaConfig={cvEligibility.permiteBandejaAcm ? activePlano.chapaConfig : undefined}
                onChapaConfigChange={
                  cvEligibility.permiteBandejaAcm
                    ? (patch) =>
                        updatePlano(safePlanoIdx, (p) => ({
                          ...p,
                          chapaConfig: {
                            tipoServico: "bandeja_acm",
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
                            ...(p.chapaConfig ?? {}),
                            ...patch,
                          },
                        }))
                    : undefined
                }
                metalonConfig={
                  cvEligibility.permiteEstruturaMetalica ? activePlano.metalonConfig : undefined
                }
                onMetalonConfigChange={
                  cvEligibility.permiteEstruturaMetalica
                    ? (patch) =>
                        updatePlano(safePlanoIdx, (p) => ({
                          ...p,
                          metalonConfig: {
                            enabled: true,
                            perfilLarguraMm: 25,
                            perfilAlturaMm: 25,
                            profundidadeCm: 0,
                            espacamentoVerticalMaxCm: 100,
                            montantesOverride: null,
                            custoPorBarra: 64,
                            pesoPorMetroKg: 1.32,
                            ...(p.metalonConfig ?? {}),
                            ...patch,
                            recuoPerimetralCm:
                              patch.recuoPerimetralCm ?? p.metalonConfig?.recuoPerimetralCm ?? 0,
                          },
                        }))
                    : undefined
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
