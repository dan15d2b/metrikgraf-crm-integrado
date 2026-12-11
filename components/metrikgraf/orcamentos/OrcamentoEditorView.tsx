"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Calculator,
  ClipboardCheck,
  Eye,
  FileCheck2,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Ge4PainelDireito,
  type Ge4RightTabId,
} from "@/components/metrikgraf/orcamentos/Ge4PainelDireito";
import { Ge4PlanoTechGrid } from "@/components/metrikgraf/orcamentos/Ge4PlanoTechGrid";
import { PainelAcabamentosModal } from "@/components/metrikgraf/orcamentos/PainelAcabamentosModal";
import { PainelVisualInterativo } from "@/components/metrikgraf/orcamentos/PainelVisualInterativo";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { apiClient } from "@/lib/api/client";
import type { MachineRecord } from "@/lib/metrikgraf/cadastros/defaults";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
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
  type PlanoComparadorMaquinaRow,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  clientRecordToSnapshot,
  createBlankPlanoOrcamento,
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
  savingContact?: boolean;
  generatingProposal?: boolean;
  generatingOs?: boolean;
  sendingWhatsApp?: boolean;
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
  onOpenPdf: () => void;
  onOpenMemoria: () => void;
  onOpenMultiQtd: (itemIndex: number) => void;
  onCalculatedChange?: (calc: CalculatedOrcamentoResult) => void;
}

function parseLocaleNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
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

/** Input controlado por string local (nunca trava Backspace nem concatena números). */
function SafeTextInput({
  value,
  onCommit,
  placeholder,
  title,
  className = "",
  align = "left",
}: {
  value: string;
  onCommit: (raw: string) => void;
  placeholder?: string;
  title?: string;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);

  const commit = () => {
    setEditing(false);
    if (text !== value) onCommit(text);
  };

  return (
    <input
      type="text"
      value={editing ? text : value}
      placeholder={placeholder}
      title={title}
      onFocus={(e) => {
        setText(value);
        setEditing(true);
        e.currentTarget.select();
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setText(value);
          setEditing(false);
          e.currentTarget.blur();
        }
      }}
      className={`${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      } ${className}`}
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
  savingContact,
  generatingProposal,
  generatingOs,
  sendingWhatsApp,
  onBackToList,
  onSave,
  onSaveAsContact,
  onOpenNewClientModal,
  onGenerateProposal,
  onGenerateOs,
  onSendWhatsApp,
  onOpenPdf,
  onOpenMemoria,
  onOpenMultiQtd,
  onCalculatedChange,
}: OrcamentoEditorViewProps) {
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [activePlanoIdx, setActivePlanoIdx] = useState(0);
  const [rightTab, setRightTab] = useState<Ge4RightTabId>("acab");
  const [acabPanelOpen, setAcabPanelOpen] = useState(false);
  const [nestingExpanded, setNestingExpanded] = useState(false);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);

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
        onOpenMultiQtd(safeItemIdx);
      } else if (e.key === "F2") {
        e.preventDefault();
        if (!saving) onSave(false);
      } else if (e.key === "F5") {
        e.preventDefault();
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

  const calc: CalculatedOrcamentoResult = useMemo(() => {
    if (!podeVerCustos) return buildFallbackCalculated(draft);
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
        arredondarPrecoGe4: draft.arredondarPrecoGe4 ?? true,
      },
      catalog,
      configFinanceira,
    );
  }, [catalog, configFinanceira, draft, podeVerCustos]);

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
    return catalog.machines.filter((m) => {
      if (!m.ativo) return false;
      if (
        m.categoria === "acabamento_equip" ||
        m.categoria === "guilhotina_dobradeira" ||
        m.categoria === "router_cnc" ||
        m.categoria === "laser" ||
        m.tipo_alimentacao === "corte_cnc" ||
        m.nome.toLowerCase().includes("router")
      ) {
        return false;
      }
      if (!sub) return true;
      if (sub.formato_tipo === "bobina") return m.tipo_alimentacao === "bobina_rolo";
      if (sub.formato_tipo === "chapa") {
        return m.tipo_alimentacao === "mesa_rigida";
      }
      return m.tipo_alimentacao === "folha_plana";
    });
  }, [activePlano?.substratoCodigo, activePlano?.substratoPerfilKey, activePlanoCalc?.substrate, catalog.machines]);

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

  const updateItem = (updater: (it: OrcamentoItemDraft) => OrcamentoItemDraft) => {
    const nextItens = draft.itens.map((it, idx) => (idx === safeItemIdx ? updater(it) : it));
    onChangeDraft({ ...draft, itens: nextItens });
  };

  const updatePlano = (
    planoIdx: number,
    updater: (pl: OrcamentoPlanoDraft) => OrcamentoPlanoDraft,
  ) => {
    updateItem((it) => ({
      ...it,
      planos: it.planos.map((pl, idx) => (idx === planoIdx ? updater(pl) : pl)),
    }));
  };

  const handleAddItem = () => {
    const novo = createOrcamentoItemFromProduto(null, catalog, draft.itens.length + 1);
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: [...draft.itens, novo],
    });
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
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
      cores: activePlano?.cores ?? "4x0",
      substratoPerfilKey: null,
      substratoEspecificacao: null,
      substratoCodigo: null,
      substratoNome: null,
      maquinaCodigo: null,
      maquinaNome: null,
      substratoFormatoModo: "especifico",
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
      const zeroed = createOrcamentoItemFromProduto(null, catalog);
      updateItem((it) => ({
        ...zeroed,
        id: it.id,
      }));
      setActivePlanoIdx(0);
      return;
    }
    const prod = tiposOrcamento.find((t) => t.id === tipoId);
    if (!prod) return;
    const templateItem = createOrcamentoItemFromProduto(prod, catalog);
    updateItem((it) => ({
      ...templateItem,
      id: it.id,
      quantidade: it.quantidade > 0 ? it.quantidade : templateItem.quantidade,
    }));
    setActivePlanoIdx(0);
  };

  const handleChangeMachine = (machineCodeOrId: string) => {
    if (!machineCodeOrId || machineCodeOrId === "__none__") {
      updatePlano(safePlanoIdx, (pl) => ({
        ...pl,
        maquinaCodigo: null,
        maquinaNome: "Sem impressão direta",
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
    }));
  };

  const handleSelectComparatorRow = (row: PlanoComparadorMaquinaRow) => {
    const maq = catalog.machines.find(
      (m) => m.preset_origem_codigo === row.maquinaCodigo || m.id === row.maquinaCodigo,
    );
    const modes = maq ? getMachineDensityModes(maq) : [];
    const keepSameMaq =
      maq &&
      (maq.preset_origem_codigo === activePlano?.maquinaCodigo || maq.id === activePlano?.maquinaCodigo);
    const defaultMode = keepSameMaq
      ? activeDensityModes.find((m) => m.id === activePlano?.densidadeModoId) ?? modes[0] ?? null
      : modes[Math.min(1, Math.max(0, modes.length - 1))] ?? modes[0] ?? null;

    updatePlano(safePlanoIdx, (pl) => ({
      ...pl,
      maquinaCodigo: maq ? maq.preset_origem_codigo || maq.id : row.maquinaCodigo,
      maquinaNome: maq?.nome ?? row.machineName,
      densidadeModoId: defaultMode?.id ?? pl.densidadeModoId ?? null,
      cutMode: row.corteWCm && row.corteHCm ? "manual" : "auto",
      manualCutWCm: row.corteWCm ?? pl.manualCutWCm,
      manualCutHCm: row.corteHCm ?? pl.manualCutHCm,
      manualCutParts: row.formatoCorteN ?? pl.manualCutParts,
      montagemManualOverride: null,
      montagemTexto: null,
      custoHoraRkwOverride: null,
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
    if (draft.condicaoPagamentoId) return draft.condicaoPagamentoId;
    const byTax = condicoesPagamento.find(
      (c) => Math.abs(c.taxa_fin_pct - calc.taxaPagamentoPct) < 0.05,
    );
    return byTax?.id ?? condicoesPagamento[0]?.id ?? "pix";
  }, [calc.taxaPagamentoPct, condicoesPagamento, draft.condicaoPagamentoId]);

  const buildPagtoTexto = (
    baseNome: string,
    modoEntrada: "sinal_50_50" | "a_vista" | "faturado",
  ) => {
    const limpo = baseNome.replace(/\s*—\s*(50% entrada.*|100% integral|Faturado.*)$/i, "").trim();
    if (modoEntrada === "sinal_50_50") return `${limpo} — 50% entrada + 50% na entrega`;
    if (modoEntrada === "faturado") return `${limpo} — Faturado (sem entrada)`;
    return `${limpo} — 100% integral`;
  };

  const activeEntradaModo: "sinal_50_50" | "a_vista" | "faturado" =
    draft.condicaoPagamento === "sinal_50_50" || draft.entradaPct === 50
      ? "sinal_50_50"
      : draft.condicaoPagamento === "faturado"
        ? "faturado"
        : "a_vista";

  const handleChangeEntradaModo = (modo: "sinal_50_50" | "a_vista" | "faturado") => {
    const cond = condicoesPagamento.find((c) => c.id === activeCondicaoId);
    const baseNome = cond?.nome || draft.condicaoPagamentoTexto || "À vista / PIX";
    onChangeDraft({
      ...draft,
      condicaoPagamento: modo,
      entradaPct: modo === "sinal_50_50" ? 50 : modo === "faturado" ? 0 : 100,
      condicaoPagamentoTexto: buildPagtoTexto(baseNome, modo),
    });
  };

  const handleChangePagto = (condId: string) => {
    const cond = condicoesPagamento.find((c) => c.id === condId);
    if (!cond) return;
    const forma = mapCondicaoToForma(cond.forma_pagamento);
    const isBoletoFaturado =
      forma === "BoletoPJ" || /boleto|faturad/i.test(cond.nome);
    const nextModo: "sinal_50_50" | "a_vista" | "faturado" = isBoletoFaturado
      ? "faturado"
      : activeEntradaModo === "faturado"
        ? "a_vista"
        : activeEntradaModo;
    onChangeDraft({
      ...draft,
      condicaoPagamentoId: cond.id,
      formaPagamento: forma,
      parcelasCredito: Math.max(1, cond.parcelas || 1),
      condicaoPagamento: nextModo,
      entradaPct: nextModo === "sinal_50_50" ? 50 : nextModo === "faturado" ? 0 : 100,
      condicaoPagamentoTexto: buildPagtoTexto(cond.nome, nextModo),
      taxaFinOverridePct: cond.taxa_fin_pct,
      totalManualOverride: null,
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
    const val = parseLocaleNumber(raw);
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
    const novaVenda = calcularVendaPorMargemReal({
      custoProducaoTotal: itemCusto,
      margemRealDesejadaPct: val,
      impostosPct: calc.impostosAplicadosPct,
      comissaoPct: calc.comissaoAplicadaPct,
      taxaFinPct: calc.taxaPagamentoPct,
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
    updatePlano(planoIdx, (pl) => ({
      ...pl,
      substratoPerfilKey: group.profileKey,
      substratoEspecificacao: first.especificacao,
      substratoFormatoModo: "especifico",
      substratoCodigo: first.key,
      substratoNome: first.substrate.nome,
      custoUnitarioSubstratoOverride: null,
      cutMode: "auto",
    }));
  };

  const handleChangePlanoVariation = (planoIdx: number, variationKey: string) => {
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

  const tipoOrcamentoOptions = useMemo(
    () =>
      tiposOrcamento.map((t) => ({
        value: t.id,
        label: t.nome,
        subtitle: t.categoria || undefined,
        rightText: t.codigo || undefined,
        searchText: `${t.nome} ${t.codigo ?? ""} ${t.ge4_sigla ?? ""} ${t.categoria ?? ""}`,
      })),
    [tiposOrcamento],
  );

  const substrateProfileOptions = useMemo(
    () =>
      substrateProfileGroups.map((g) => ({
        value: g.profileKey,
        label: g.profileName,
        group: g.categoria,
        rightText: `${g.candidates.length} ${g.candidates.length === 1 ? "medida" : "medidas"}`,
        searchText: `${g.profileName} ${g.categoria} ${g.especificacoes.join(" ")}`,
      })),
    [substrateProfileGroups],
  );

  if (!activeItem || !activePlano) return null;

  const qtyTotal = Math.max(1, activeItem.quantidade || 1);
  const activeItemValorVenda = activeItemCalc?.valorVendaItemComTaxas ?? calc.valorFinalComTaxas;
  const activeItemCustoTotal = activeItemCalc?.custoTotalItem ?? calc.custoTotal;
  const activeItemHasManualOverride =
    Boolean(activeItemCalc?.hasManualOverride) ||
    (activeItem.valorManualOverride !== null && activeItem.valorManualOverride !== undefined) ||
    (draft.totalManualOverride !== null && draft.totalManualOverride !== undefined);
  const activeItemDeducoes =
    activeItemValorVenda *
    ((calc.impostosAplicadosPct + calc.comissaoAplicadaPct + calc.taxaPagamentoPct) / 100);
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
  const cmSobreCfPct =
    f5Resumo && f5Resumo.cfAtingidoValor > 0
      ? round((f5Resumo.contribuicaoMarginalValor / 46800) * 100, 2)
      : 0;

  const finLblCls =
    "border-b border-r border-slate-200 bg-[#edf7ea] px-1.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap select-none";
  const finValCls =
    "border-b border-r border-slate-200 bg-white p-0 font-mono text-[11.5px] text-slate-900";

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

  const empresaLabel = empresaNome?.trim() || "Gráfica";

  return (
    <div className="-m-4 min-h-[calc(100dvh-3.5rem)] bg-[#e9eff6] text-[12px] leading-[1.3] text-slate-900 sm:-m-6">
      {/* BARRA SUPERIOR FIXA COMPACTA */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-slate-950 bg-slate-900 px-3 py-1.5 text-white shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-semibold text-slate-100 transition-[background-color,border-color,color] duration-[140ms] ease-[var(--ease-out)] hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Orçamentos
          </button>
          <span className="text-[12.5px] font-semibold tracking-tight text-white">
            {empresaLabel} — Orçamento
          </span>
          <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs tabular-nums text-amber-300">
            {draft.codigoExibicao}
          </span>
          <select
            value={draft.status}
            onChange={(e) => onChangeDraft({ ...draft, status: e.target.value as OrcamentoStatus })}
            className="h-7 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-semibold text-slate-100 outline-none transition-[border-color] duration-[140ms] focus:border-sky-400"
          >
            <option value="rascunho">Rascunho</option>
            <option value="enviado">Enviado</option>
            <option value="aprovado">Aprovado</option>
            <option value="recusado">Recusado</option>
            <option value="convertido_os">Convertido O.S.</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPdf}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-medium text-slate-100 transition-[background-color,border-color] duration-[140ms] ease-[var(--ease-out)] hover:bg-slate-700"
          >
            <Eye className="h-3.5 w-3.5" />
            PDF
          </button>
          {onSendWhatsApp && (
            <button
              type="button"
              disabled={sendingWhatsApp}
              onClick={onSendWhatsApp}
              className="inline-flex h-7 items-center gap-1 rounded border border-emerald-700 bg-emerald-800/80 px-2 text-xs font-medium text-white transition-[background-color,opacity] duration-[140ms] ease-[var(--ease-out)] hover:bg-emerald-700 disabled:opacity-50"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {sendingWhatsApp ? "Enviando..." : "WhatsApp"}
            </button>
          )}
          <button
            type="button"
            disabled={generatingProposal}
            onClick={onGenerateProposal}
            className="inline-flex h-7 items-center gap-1 rounded border border-sky-700 bg-sky-800 px-2 text-xs font-medium text-white transition-[background-color,opacity] duration-[140ms] ease-[var(--ease-out)] hover:bg-sky-700 disabled:opacity-50"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            {generatingProposal ? "Gerando..." : "Proposta"}
          </button>
          {onGenerateOs && (
            <button
              type="button"
              disabled={generatingOs || saving}
              onClick={onGenerateOs}
              title={
                draft.status === "convertido_os"
                  ? "Abrir Ordem de Serviço na Produção"
                  : "Salvar e gerar Ordem de Serviço (O.S.) na Produção"
              }
              className="inline-flex h-7 items-center gap-1 rounded border border-indigo-500 bg-indigo-600 px-2.5 text-xs font-semibold text-white transition-[background-color,opacity] duration-[140ms] ease-[var(--ease-out)] hover:bg-indigo-500 disabled:opacity-50"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {generatingOs
                ? "Gerando O.S...."
                : draft.status === "convertido_os"
                  ? "Abrir O.S."
                  : "Gerar O.S."}
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(true)}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-medium text-slate-200 transition-[background-color,opacity] duration-[140ms] ease-[var(--ease-out)] hover:bg-slate-700 disabled:opacity-50"
            title="Salvar como nova revisão"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Rev.
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="inline-flex h-7 items-center gap-1 rounded bg-[#e85d22] px-2.5 text-xs font-semibold text-white transition-[background-color,opacity] duration-[140ms] ease-[var(--ease-out)] hover:bg-orange-600 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1680px] flex-col gap-1.5 p-2">
        {/* CABEÇALHO GE4 EM 2 LINHAS (1:1 com Print #1) */}
        <section className="rounded border border-slate-300 bg-[#f4f7fb] p-1.5 shadow-2xs">
          {/* Linha 1: Cliente | Contato | Fone | Celular/Whats | e-Mail */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1fr_1fr_1.5fr]">
            <div className="relative flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">
                Cliente {draft.cliente.cpfCnpj ? `(${draft.cliente.cpfCnpj})` : ""}
              </label>
              <div className="flex items-center gap-0.5">
                <input
                  type="text"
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
                  className="h-6 min-w-0 flex-1 rounded-sm border border-slate-300 bg-white px-1.5 text-[11.5px] font-semibold text-slate-900 outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  disabled={lookingUpCnpj}
                  onClick={handleLookupCnpj}
                  title="Buscar dados por CNPJ"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-slate-300 bg-white text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                >
                  <Search className="h-3 w-3" />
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
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-slate-300 bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  <UserPlus className="h-3 w-3" />
                </button>
              </div>
              {clientDropdownOpen && (
                <div
                  className="crm-popover-panel absolute left-0 top-full z-40 mt-0.5 flex max-h-64 w-full flex-col overflow-hidden rounded border border-slate-300 bg-white shadow-lg"
                  style={{ "--popover-origin": "top left" } as React.CSSProperties}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-2 py-1 text-[10px] text-slate-500">
                    <span>
                      {filteredClientes.length > 0
                        ? `Mostrando ${filteredClientes.length} de ${clientes.length} clientes`
                        : "Nenhum cliente encontrado"}
                    </span>
                    <span className="text-slate-400">Digite nome, CNPJ ou fone</span>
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
                        className="flex w-full flex-col border-b border-slate-100 px-2 py-1.5 text-left hover:bg-sky-50"
                      >
                        <span className="truncate text-[11px] font-semibold text-slate-900">
                          {cli.nome_razao}
                        </span>
                        <span className="truncate text-[10px] text-slate-500">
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
                      className="flex w-full items-center justify-center gap-1.5 border-t border-slate-200 bg-emerald-50/70 px-2 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Cadastrar novo cliente
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Contato</label>
              <input
                type="text"
                value={draft.cliente.solicitanteNome ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, solicitanteNome: e.target.value },
                  })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 text-[11.5px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Fone</label>
              <input
                type="text"
                value={draft.cliente.telefoneEmpresa ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneEmpresa: e.target.value },
                  })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 font-mono text-[11px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Celular/Whats</label>
              <input
                type="text"
                value={draft.cliente.telefoneSolicitante ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneSolicitante: e.target.value },
                  })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 font-mono text-[11px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">e-Mail</label>
              <input
                type="email"
                value={draft.cliente.email ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, email: e.target.value },
                  })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 text-[11.5px] outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Linha 2: Vendedor | Agência | Dt.resposta | Validade | Empresa | Orçamento para | Inclusão | Últ.movimento */}
          <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-[1.5fr_1.2fr_1.1fr_76px_110px_115px_125px_125px]">
            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Vendedor</label>
              <input
                type="text"
                value={draft.vendedorNome ?? ""}
                onChange={(e) => onChangeDraft({ ...draft, vendedorNome: e.target.value })}
                placeholder="Sem vendedor (0% com.)"
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 text-[11px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Agência</label>
              <input
                type="text"
                value={draft.agenciaNome ?? ""}
                onChange={(e) =>
                  onChangeDraft({ ...draft, agenciaNome: e.target.value || null })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 text-[11px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Dt. resposta</label>
              <input
                type="text"
                value={draft.dataRespostaPrevista ?? ""}
                onChange={(e) =>
                  onChangeDraft({ ...draft, dataRespostaPrevista: e.target.value || null })
                }
                placeholder="DD/MM/AAAA"
                className="h-6 rounded-sm border border-slate-300 bg-white px-1.5 font-mono text-[10.5px] outline-none focus:border-sky-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Validade</label>
              <div className="flex h-6 items-center rounded-sm border border-slate-300 bg-white px-1">
                <SafeTextInput
                  value={String(draft.validadeDias ?? 30)}
                  align="right"
                  className="w-8 bg-transparent font-mono text-[11px] outline-none"
                  onCommit={(raw) => {
                    const n = parseInt(raw, 10);
                    if (Number.isFinite(n) && n >= 1 && n <= 365) {
                      onChangeDraft({ ...draft, validadeDias: n });
                    }
                  }}
                />
                <span className="ml-0.5 text-[10px] text-slate-500">dias</span>
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Empresa</label>
              <div
                className="flex h-6 items-center truncate rounded-sm border border-slate-200 bg-slate-100 px-1.5 text-[11px] font-medium text-slate-700"
                title={empresaLabel}
              >
                0 {empresaLabel}
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Orçamento para</label>
              <select
                value={draft.orcamentoPara ?? "Cliente"}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    orcamentoPara: e.target.value as "Cliente" | "Agencia" | "Revenda",
                  })
                }
                className="h-6 rounded-sm border border-slate-300 bg-white px-1 text-[11px] outline-none focus:border-sky-500"
              >
                <option value="Cliente">C Cliente</option>
                <option value="Agencia">A Agência</option>
                <option value="Revenda">R Revenda</option>
              </select>
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Inclusão</label>
              <div className="flex h-6 items-center rounded-sm border border-slate-200 bg-slate-100 px-1.5 font-mono text-[10px] text-slate-600">
                {formatDateBrShort(draft.criadoEm)}
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-[10px] font-semibold text-slate-600">Últ. movimento</label>
              <div className="flex h-6 items-center rounded-sm border border-slate-200 bg-slate-100 px-1.5 font-mono text-[10px] text-slate-600">
                {formatDateBrShort(draft.atualizadoEm)}
              </div>
            </div>
          </div>
        </section>

        {/* ABAS DE ITENS (01, 02, +) + BARRA DO ITEM (Quantidade | Tipo de orçamento | Título | Nº Orç) */}
        <section className="rounded border border-slate-300 bg-[#f4f7fb] p-1.5 shadow-2xs">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-300 pb-1">
            <div className="flex flex-wrap items-center gap-1">
              {draft.itens.map((it, idx) => {
                const itCalc = calc.itens[idx];
                const isIncluded = it.incluirNaProposta !== false;
                const itPreco = itCalc?.valorVendaItemComTaxas ?? 0;
                return (
                  <div
                    key={it.id}
                    className={`flex items-center gap-1.5 rounded-t border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      idx === safeItemIdx
                        ? "border-slate-400 bg-white text-slate-950 shadow-2xs"
                        : "border-slate-300 bg-slate-200/70 text-slate-600 hover:bg-slate-100"
                    } ${!isIncluded ? "opacity-60" : ""}`}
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
                        setActiveItemIdx(idx);
                        setActivePlanoIdx(0);
                      }}
                      className="no-press flex items-center gap-1.5"
                    >
                      <span className="font-mono tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {draft.itens.length > 1 && (
                        <>
                          <span
                            className={`max-w-[140px] truncate font-medium ${
                              !isIncluded ? "line-through text-slate-400" : "text-slate-700"
                            }`}
                          >
                            {it.tituloServico || "Novo item"}
                          </span>
                          <span className="font-mono text-[10.5px] font-bold tabular-nums text-sky-800">
                            R$ {formatNumberBR(itPreco, 2)}
                          </span>
                        </>
                      )}
                    </button>
                    {draft.itens.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Remover item"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={handleAddItem}
                title="Adicionar novo item ao orçamento"
                className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-sky-50 hover:text-sky-700"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {draft.itens.length > 1 && (
              <div
                className="flex items-center gap-2 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px]"
                title="Soma dos itens marcados para emissão na proposta comercial e PDF"
              >
                <span className="font-semibold text-sky-900">
                  Total Proposta ({includedItemsCount}/{draft.itens.length}{" "}
                  {includedItemsCount === 1 ? "item" : "itens"}):
                </span>
                <span className="font-mono text-[12px] font-extrabold tabular-nums text-sky-950">
                  R$ {formatNumberBR(calc.valorFinalComTaxas, 2)}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-[155px_295px_1fr_115px]">
            {/* Quantidade + Unidade */}
            <div className="flex flex-col">
              <label className="text-[11px] font-semibold text-slate-600">Quantidade</label>
              <div className="flex h-7 items-center gap-0.5">
                <SafeTextInput
                  value={activeItem.quantidade > 0 ? formatNumberBR(activeItem.quantidade, 0) : ""}
                  placeholder="0"
                  align="right"
                  className="h-7 min-w-0 flex-1 rounded-sm border border-slate-300 bg-white px-2 font-mono text-[12.5px] font-bold text-slate-950 outline-none placeholder:text-slate-400 focus:border-sky-500"
                  onCommit={(raw) => {
                    const cleaned = raw.trim();
                    if (!cleaned) {
                      updateItem((it) => ({ ...it, quantidade: 0 }));
                      return;
                    }
                    const n = parseLocaleNumber(cleaned);
                    if (n !== null && n >= 0) {
                      updateItem((it) => ({ ...it, quantidade: Math.round(n) }));
                    }
                  }}
                />
                <select
                  value={activeItem.unidadeComercial}
                  onChange={(e) =>
                    updateItem((it) => ({ ...it, unidadeComercial: e.target.value }))
                  }
                  className="h-7 w-13 rounded-sm border border-slate-300 bg-white px-1 text-[11.5px] font-medium outline-none"
                >
                  <option value="Un">Un</option>
                  <option value="Ct">Ct</option>
                  <option value="Ml">Ml</option>
                  <option value="M²">M²</option>
                  <option value="Conj">Conj</option>
                </select>
              </div>
            </div>

            {/* Tipo de orçamento (Busca instantânea) */}
            <div className="flex flex-col">
              <label className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Tipo de orçamento</span>
                {activeTipo?.codigo && (
                  <span className="font-mono text-[10px] font-bold text-sky-700">
                    {activeTipo.codigo}
                  </span>
                )}
              </label>
              <SearchableSelect
                value={activeItem.tipoOrcamentoId ?? ""}
                onChange={handleSelectTipoOrcamento}
                options={tipoOrcamentoOptions}
                placeholder="Buscar tipo de orçamento..."
                searchPlaceholder="Digite o tipo (ex: Cartão, Bloco, Revista, Lona...)"
                allowClear
                clearLabel="Serviço Personalizado (Limpar)"
                hideIcon
                minMenuWidth={320}
                ariaLabel="Tipo de orçamento"
                triggerClassName="flex h-7 w-full items-center justify-between gap-1 rounded-sm border border-slate-300 bg-white px-2 text-left text-[12px] font-semibold text-slate-900 outline-none transition hover:border-sky-400 focus:border-sky-500"
                triggerStyle={{}}
              />
            </div>

            {/* Título do serviço */}
            <div className="flex flex-col">
              <label className="text-[11px] font-semibold text-slate-600">Título do serviço</label>
              <input
                type="text"
                value={activeItem.tituloServico}
                placeholder="Descreva o serviço..."
                onChange={(e) =>
                  updateItem((it) => ({ ...it, tituloServico: e.target.value }))
                }
                className="h-7 rounded-sm border border-slate-300 bg-white px-2 text-[12px] outline-none placeholder:text-slate-400 focus:border-sky-500"
              />
            </div>

            {/* Nº Orç.+Item */}
            <div className="flex flex-col">
              <label className="text-[11px] font-semibold text-slate-600">Nº Orç.+Item</label>
              <div className="flex h-7 items-center justify-center rounded-sm border border-slate-200 bg-slate-100 font-mono text-[11.5px] font-semibold text-slate-700">
                {draft.codigoExibicao}/{String(safeItemIdx + 1).padStart(2, "0")}
              </div>
            </div>
          </div>
        </section>

        {/* CORPO PRINCIPAL 2 COLUNAS */}
        <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-[minmax(600px,51%)_1fr]">
          {/* COLUNA ESQUERDA */}
          <div className="flex flex-col gap-2">
            {/* A) GRADE DE PLANOS */}
            <div className="overflow-x-auto rounded border border-slate-300 bg-white shadow-2xs">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-slate-300 bg-[#dce6f2] text-[11.5px] font-semibold text-slate-800">
                    <th className="w-7 border-r border-slate-300 px-1 py-1 text-center">#</th>
                    <th className="w-24 border-r border-slate-300 px-1.5 py-1 text-left">
                      Plano
                    </th>
                    <th className="w-[84px] border-r border-slate-300 px-1.5 py-1 text-left">
                      Formato (cm)
                    </th>
                    <th className="w-16 border-r border-slate-300 px-1 py-1 text-center">
                      Montagem
                    </th>
                    <th className="w-12 border-r border-slate-300 px-1 py-1 text-center">
                      {activeTipo?.exige_vias || activeMotor === "blocos" ? "Vias" : "Págs"}
                    </th>
                    <th className="w-14 border-r border-slate-300 px-1 py-1 text-center">Cores</th>
                    <th className="border-r border-slate-300 px-1.5 py-1 text-left">
                      Material (Substrato)
                    </th>
                    <th className="w-36 border-r border-slate-300 px-1.5 py-1 text-left">
                      Gram. / Esp.
                    </th>
                    <th className="w-7 px-0.5 py-1 text-center">
                      <button
                        type="button"
                        onClick={handleAddPlano}
                        title="Adicionar novo plano (ex.: Capa, Miolo...)"
                        className="inline-flex h-4 w-4 items-center justify-center rounded bg-sky-700 text-white hover:bg-sky-800"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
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
                    const selVarKey =
                      resolvedMatch.candidate?.key ??
                      (hasExplicitSub ? variations[0]?.key ?? pl.substratoCodigo ?? "" : "");

                    const variationOptions = variations.map((v) => {
                      const un = formatVariationShortUnit(v.substrate.unidade_consumo);
                      const pr = formatNumberBR(v.substrate.custo_unitario, 2);
                      return {
                        value: v.key,
                        label: `${v.especificacao} (${v.formatoLabel})`,
                        rightText: `R$ ${pr}/${un}`,
                        searchText: `${v.especificacao} ${v.formatoLabel} ${v.substrate.nome}`,
                      };
                    });

                    const dimStr =
                      pl.larguraCm > 0 && pl.alturaCm > 0
                        ? `${formatNumberBR(pl.larguraCm, pl.larguraCm % 1 === 0 ? 0 : 1)}x${formatNumberBR(pl.alturaCm, pl.alturaCm % 1 === 0 ? 0 : 1)}`
                        : "";
                    const montStr =
                      pl.montagemTexto ??
                      (pl.montagemManualOverride ? String(pl.montagemManualOverride) : "");

                    return (
                      <tr
                        key={pl.id}
                        onClick={() => setActivePlanoIdx(pIdx)}
                        className={isSel ? "bg-sky-50/70" : "bg-white hover:bg-slate-50"}
                      >
                        <td className="border-r border-slate-200 px-1 py-0.5 text-center font-mono text-[11px] font-semibold text-slate-600">
                          {String(pIdx + 1).padStart(2, "0")}
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <input
                            type="text"
                            value={pl.nome}
                            onChange={(e) =>
                              updatePlano(pIdx, (p) => ({ ...p, nome: e.target.value }))
                            }
                            className="h-7 w-full bg-transparent px-1.5 text-[12px] outline-none focus:bg-amber-50"
                          />
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <SafeTextInput
                            value={dimStr}
                            placeholder="LxA"
                            align="center"
                            title="Largura × Altura em cm (ex.: 9x5 ou 21x29,7)"
                            className="h-7 w-full bg-transparent px-1 font-mono text-[12px] font-semibold outline-none placeholder:text-slate-400 focus:bg-amber-50"
                            onCommit={(raw) => handleChangePlanoDim(pIdx, raw)}
                          />
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <SafeTextInput
                            value={montStr}
                            align="center"
                            placeholder={String(pCalc?.pecasPorFolha ?? "")}
                            title="Montagem (ex.: 9TR, 18 ou vazio para automático)"
                            className="h-6 w-full bg-transparent px-1 font-mono text-[11px] font-semibold text-slate-900 outline-none placeholder:text-slate-400 focus:bg-amber-50"
                            onCommit={(raw) => handleChangePlanoMont(pIdx, raw)}
                          />
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <SafeTextInput
                            value={String(pl.paginasOuVias || 1)}
                            align="center"
                            className="h-6 w-full bg-transparent px-0.5 font-mono text-[11px] outline-none focus:bg-amber-50"
                            onCommit={(raw) => {
                              const n = parseInt(raw, 10);
                              if (Number.isFinite(n) && n >= 1 && n <= 2000) {
                                updatePlano(pIdx, (p) => ({
                                  ...p,
                                  paginasOuVias: n,
                                  ehPaginado: n > 1,
                                }));
                              }
                            }}
                          />
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <select
                            value={pl.cores}
                            onChange={(e) =>
                              updatePlano(pIdx, (p) => ({ ...p, cores: e.target.value }))
                            }
                            className="h-6 w-full bg-transparent px-0.5 font-mono text-[10.5px] font-semibold outline-none focus:bg-amber-50"
                          >
                            <option value="4x4">4×4</option>
                            <option value="4x0">4×0</option>
                            <option value="4x1">4×1</option>
                            <option value="1x1">1×1</option>
                            <option value="1x0">1×0</option>
                            <option value="0x0">0×0</option>
                          </select>
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <SearchableSelect
                            value={selGroup?.profileKey ?? ""}
                            onChange={(val) => handleChangePlanoProfile(pIdx, val)}
                            options={substrateProfileOptions}
                            placeholder="Selecionar substrato..."
                            searchPlaceholder="Digite o substrato (ex: Couché, Lona 340, Adesivo...)"
                            hideIcon
                            minMenuWidth={310}
                            ariaLabel="Material (Substrato)"
                            triggerClassName="flex h-7 w-full items-center justify-between gap-1 bg-transparent px-1.5 text-left text-[12px] font-medium text-slate-900 outline-none hover:bg-amber-50/70 focus:bg-amber-50"
                            triggerStyle={{}}
                          />
                        </td>
                        <td className="border-r border-slate-200 p-0">
                          <SearchableSelect
                            value={selVarKey}
                            onChange={(val) => handleChangePlanoVariation(pIdx, val)}
                            options={variationOptions}
                            placeholder={selGroup ? "Medida/Gram..." : "—"}
                            searchPlaceholder="Digite gramatura ou medida (ex: 300g, 1.52, 66x96...)"
                            disabled={!selGroup || variationOptions.length === 0}
                            hideIcon
                            minMenuWidth={300}
                            ariaLabel="Gramatura / Espessura / Medida"
                            triggerClassName="flex h-7 w-full items-center justify-between gap-1 bg-transparent px-1.5 text-left font-mono text-[11.5px] text-slate-900 outline-none hover:bg-amber-50/70 focus:bg-amber-50 disabled:opacity-50"
                            triggerStyle={{}}
                          />
                        </td>
                        <td className="px-0.5 text-center">
                          {activeItem.planos.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemovePlano(pIdx);
                              }}
                              className="text-slate-400 hover:text-rose-600"
                              title="Remover plano"
                            >
                              ×
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Strip de seleção rápida do Plano ativo (01, 02...) */}
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1">
                {activeItem.planos.map((pl, idx) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setActivePlanoIdx(idx)}
                    className={`no-press rounded-t border border-b-0 px-2 py-0.5 font-mono text-[10.5px] font-bold tabular-nums transition-[background-color,color] duration-[140ms] ease-[var(--ease-out)] ${
                      idx === safePlanoIdx
                        ? "border-slate-400 bg-white text-slate-950"
                        : "border-slate-300 bg-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </button>
                ))}
              </div>
              {activePlanoCalc?.alertasTecnicos && activePlanoCalc.alertasTecnicos.length > 0 && (
                <span className="truncate text-[10px] font-medium text-amber-800">
                  ⚠ {activePlanoCalc.alertasTecnicos[0]}
                </span>
              )}
            </div>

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
              quantidadeItem={activeItem.quantidade}
              onChangePlano={(updater) => updatePlano(safePlanoIdx, updater)}
              onChangeSangriaMm={(nextMm) =>
                updateItem((it) => ({ ...it, sangriaMm: nextMm }))
              }
              onChangeMachine={handleChangeMachine}
              onChangeDensity={handleChangeDensity}
              onToggleMatriz={() =>
                updateItem((it) => ({
                  ...it,
                  matriz: { ...it.matriz, ativo: !it.matriz.ativo },
                }))
              }
            />

            {/* C) BLOCO INFERIOR ESQUERDO: PREÇO DE VENDA + PARÂMETROS FINANCEIROS */}
            <div className="grid grid-cols-1 gap-2 rounded border border-slate-300 bg-[#f4f7fb] p-2 sm:grid-cols-[185px_1fr]">
              {/* Esquerda: Botão F1 + Preço de venda + Preço unitário + Arredondar */}
              <div className="flex flex-col justify-between gap-1 rounded border border-slate-300 bg-[#dce6f2]/60 p-1.5">
                <div className="flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenMultiQtd(safeItemIdx)}
                    title="Simular múltiplas quantidades"
                    className="flex w-9 shrink-0 flex-col items-center justify-center rounded border border-slate-400 bg-slate-200 text-[10px] font-bold text-slate-800 hover:bg-sky-700 hover:text-white"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>Qtds</span>
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-col">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-900">
                          {draft.itens.length > 1
                            ? `Venda Item ${String(safeItemIdx + 1).padStart(2, "0")}`
                            : "Preço de venda"}
                        </span>
                        {activeItemHasManualOverride && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextItens = draft.itens.map((it, idx) =>
                                idx === safeItemIdx ? { ...it, valorManualOverride: null } : it,
                              );
                              onChangeDraft({
                                ...draft,
                                totalManualOverride: null,
                                itens: nextItens,
                              });
                            }}
                            className="text-[10.5px] font-semibold text-sky-700 underline"
                            title="Voltar para preço calculado automaticamente"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                      <SafeTextInput
                        value={formatNumberBR(activeItemValorVenda, 2)}
                        align="right"
                        title={
                          draft.itens.length > 1
                            ? `Preço de venda do Item ${String(safeItemIdx + 1).padStart(2, "0")} (editável)`
                            : "Preço de venda total (editável)"
                        }
                        className={`h-8 w-full rounded-sm border px-1.5 font-mono text-[15px] font-bold tabular-nums outline-none focus:border-sky-600 focus:bg-amber-50 ${
                          activeItemHasManualOverride
                            ? "border-amber-500 bg-amber-50 text-amber-950"
                            : "border-slate-400 bg-white text-slate-950"
                        }`}
                        onCommit={commitPrecoVenda}
                      />
                    </div>

                    <div className="flex flex-col">
                      <span className="text-[11px] font-bold text-blue-900">
                        Preço unitário
                      </span>
                      <SafeTextInput
                        value={formatNumberBR(precoUnitarioAtual, 3, 3)}
                        align="right"
                        title="Preço unitário do item (3 casas decimais — editável)"
                        className="h-7 w-full rounded-sm border border-slate-400 bg-white px-1.5 font-mono text-[13px] font-bold tabular-nums text-slate-900 outline-none focus:border-sky-600 focus:bg-amber-50"
                        onCommit={commitPrecoUnitario}
                      />
                    </div>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between pt-0.5 text-[11px] text-slate-700">
                  <span className="flex items-center gap-1.5">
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
                      className="h-3.5 w-3.5 accent-orange-600"
                    />
                    Arredondar preço
                  </span>
                  {podeVerCustos && (
                    <span className="font-mono text-[11px] tabular-nums text-slate-600">
                      C: {formatNumberBR(activeItemCustoTotal, 2)}
                    </span>
                  )}
                </label>
              </div>

              {/* Direita: Parâmetros Financeiros */}
              <div className="overflow-x-auto rounded border border-slate-300 bg-white">
                <table className="w-full min-w-[440px] table-fixed border-collapse text-[11.5px]">
                  <colgroup>
                    <col className="w-[62px]" />
                    <col className="w-[58px]" />
                    <col className="w-[58px]" />
                    <col className="w-[46px]" />
                    <col className="w-[56px]" />
                    <col className="w-[54px]" />
                    <col className="w-[58px]" />
                    <col />
                  </colgroup>
                  <tbody>
                    {/* Linha 1 */}
                    <tr>
                      <td className={finLblCls} title="Comissão Total (%)">
                        Comissão
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={`${formatNumberBR(calc.comissaoAplicadaPct, 1)} %`}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              comissaoOverridePct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Comissão Vendedor (%)">
                        Com.Vend
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.cvPct ? formatNumberBR(draft.cvPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              cvPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="ISS (%)">
                        ISS
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.issPct ? formatNumberBR(draft.issPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              issPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Número de Itens / O.S.">
                        Itens OS
                      </td>
                      <td className="border-b border-slate-200 bg-slate-50 px-1.5 font-mono text-[11.5px] text-slate-700">
                        {draft.itens.length} OS
                      </td>
                    </tr>

                    {/* Linha 2 */}
                    <tr>
                      <td className={finLblCls} title="Taxa Financeira / Juros (%)">
                        Tx.Fin.
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={`${formatNumberBR(calc.taxaPagamentoPct, 1)} %`}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              taxaFinOverridePct: n !== null && n >= 0 ? n : null,
                              tjPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Comissão Agência (%)">
                        Com.Ag.
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.caPct ? formatNumberBR(draft.caPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              caPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="ICMS (%)">
                        ICMS
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.icmPct ? formatNumberBR(draft.icmPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              icmPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Frete (R$)">
                        Frete R$
                      </td>
                      <td className="border-b border-slate-200 bg-white p-0">
                        <SafeTextInput
                          value={draft.freteValor ? formatNumberBR(draft.freteValor, 2) : ""}
                          align="right"
                          placeholder="0,00"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw);
                            onChangeDraft({
                              ...draft,
                              freteValor: n !== null && n >= 0 ? n : 0,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                    </tr>

                    {/* Linha 3 */}
                    <tr>
                      <td className={`${finLblCls} !text-blue-800`} title="Margem de Lucro Alvo (%)">
                        Margem
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={`${formatNumberBR(calc.margemConfiguradaPct, 1)} %`}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] font-bold text-blue-900 outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            const nextItens = draft.itens.map((it, idx) =>
                              idx === safeItemIdx ? { ...it, valorManualOverride: null } : it,
                            );
                            onChangeDraft({
                              ...draft,
                              margemOverridePct: n !== null && n >= 0 && n < 90 ? n : null,
                              totalManualOverride: null,
                              itens: nextItens,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Comissão Externa (%)">
                        Com.Ext.
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.cePct ? formatNumberBR(draft.cePct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              cePct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="IPI (%)">
                        IPI
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.ipiPct ? formatNumberBR(draft.ipiPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              ipiPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Tempo Produção / Atraso (dias)">
                        Prod/At.
                      </td>
                      <td className="border-b border-slate-200 bg-slate-50 px-1.5 font-mono text-[11px] text-slate-700">
                        {`${draft.tempoProducaoDias ?? 0} / ${draft.atrasoMedioDias ?? 0} dias`}
                      </td>
                    </tr>

                    {/* Linha 4 */}
                    <tr>
                      <td className={finLblCls} title="Margem Real Efetiva (%) — editável">
                        Marg.Real
                      </td>
                      <td className="border-b border-r border-slate-200 bg-sky-50/70 p-0">
                        <SafeTextInput
                          value={`${formatNumberBR(activeItemMargemRealPct, 2)} %`}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] font-bold text-slate-900 outline-none focus:bg-amber-50"
                          onCommit={commitMargemReal}
                        />
                      </td>
                      <td className={finLblCls} title="Comissão Interna (%)">
                        Com.Int.
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={draft.ciPct ? formatNumberBR(draft.ciPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              ciPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Impostos sobre Venda / Simples (%)">
                        Imposto
                      </td>
                      <td className={finValCls}>
                        <SafeTextInput
                          value={`${formatNumberBR(draft.isvPct ?? calc.impostosAplicadosPct, 1)} %`}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              isvPct: n !== null && n >= 0 ? n : null,
                              impostosOverridePct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Prazo de Entrega (dias úteis)">
                        Prazo
                      </td>
                      <td className="border-b border-slate-200 bg-white p-0">
                        <SafeTextInput
                          value={`${activeItem.prazoDiasUteis} dias úteis`}
                          className="h-6 w-full bg-transparent px-1.5 text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const m = /(\d+)/.exec(raw);
                            if (m) {
                              updateItem((it) => ({
                                ...it,
                                prazoDiasUteis: Math.max(0, parseInt(m[1]!, 10)),
                              }));
                            }
                          }}
                        />
                      </td>
                    </tr>

                    {/* Linha 5 */}
                    <tr>
                      <td className={finLblCls} title="Contribuição Marginal sobre Custo Fixo (%)">
                        Contrib.CF
                      </td>
                      <td className="border-r border-slate-200 bg-slate-50 px-1.5 text-right font-mono text-[11px] text-slate-700">
                        {`${formatNumberBR(cmSobreCfPct, 2)} %`}
                      </td>
                      <td className={finLblCls} title="Outras Despesas Variáveis (%)">
                        Outras
                      </td>
                      <td className="border-r border-slate-200 bg-white p-0">
                        <SafeTextInput
                          value={draft.ovPct ? formatNumberBR(draft.ovPct, 1) : ""}
                          align="right"
                          className="h-6 w-full bg-transparent px-1 font-mono text-[11.5px] outline-none focus:bg-amber-50"
                          onCommit={(raw) => {
                            const n = parseLocaleNumber(raw.replace("%", ""));
                            onChangeDraft({
                              ...draft,
                              ovPct: n !== null && n >= 0 ? n : null,
                              totalManualOverride: null,
                            });
                          }}
                        />
                      </td>
                      <td className={finLblCls} title="Tipo de Mapa de Custos">
                        Mapa
                      </td>
                      <td className="border-r border-slate-200 bg-white p-0">
                        <select
                          value={draft.tipoMapaRkw ?? "real"}
                          onChange={(e) =>
                            onChangeDraft({
                              ...draft,
                              tipoMapaRkw: e.target.value as "real" | "ms1" | "ms2",
                            })
                          }
                          className="h-6 w-full bg-transparent px-1 text-[11px] outline-none"
                        >
                          <option value="real">Real</option>
                          <option value="ms1">MS1</option>
                          <option value="ms2">MS2</option>
                        </select>
                      </td>
                      <td className={finLblCls} title="Prazo / Condição de Pagamento">
                        Pagto
                      </td>
                      <td className="border-b border-slate-200 bg-white p-0">
                        <select
                          value={activeCondicaoId}
                          onChange={(e) => handleChangePagto(e.target.value)}
                          className="h-6 w-full bg-transparent px-1.5 text-[11.5px] outline-none focus:bg-amber-50"
                        >
                          {condicoesPagamento.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>

                    {/* Linha 6: Condição de Entrada (50% Entrada vs 100% Integral vs Faturado) */}
                    <tr>
                      <td
                        colSpan={6}
                        className="border-r border-slate-200 bg-slate-50/70 px-2 py-1 text-[10.5px] text-slate-600"
                      >
                        {activeEntradaModo === "sinal_50_50" ? (
                          <span>
                            Sinal 50%:{" "}
                            <strong className="font-mono text-slate-900">
                              R$ {formatNumberBR(round(calc.valorFinalComTaxas * 0.5, 2), 2)}
                            </strong>{" "}
                            entrada +{" "}
                            <strong className="font-mono text-slate-900">
                              R$ {formatNumberBR(round(calc.valorFinalComTaxas * 0.5, 2), 2)}
                            </strong>{" "}
                            na entrega
                          </span>
                        ) : activeEntradaModo === "faturado" ? (
                          <span>Pagamento faturado sem exigência de entrada.</span>
                        ) : (
                          <span>
                            Pagamento integral:{" "}
                            <strong className="font-mono text-slate-900">
                              100% (R$ {formatNumberBR(calc.valorFinalComTaxas, 2)})
                            </strong>
                          </span>
                        )}
                      </td>
                      <td className="border-r border-slate-200 bg-[#edf7ea] px-1.5 py-1 text-[11px] font-semibold text-slate-700 whitespace-nowrap select-none">
                        Entrada
                      </td>
                      <td className="bg-white px-1 py-0.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleChangeEntradaModo("sinal_50_50")}
                            className={`h-5 flex-1 rounded px-1.5 text-[10.5px] font-semibold transition-colors ${
                              activeEntradaModo === "sinal_50_50"
                                ? "bg-sky-600 text-white"
                                : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-sky-50"
                            }`}
                          >
                            50% Entrada
                          </button>
                          <button
                            type="button"
                            onClick={() => handleChangeEntradaModo("a_vista")}
                            className={`h-5 flex-1 rounded px-1.5 text-[10.5px] font-semibold transition-colors ${
                              activeEntradaModo === "a_vista"
                                ? "bg-emerald-600 text-white"
                                : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-emerald-50"
                            }`}
                          >
                            100%
                          </button>
                          <button
                            type="button"
                            onClick={() => handleChangeEntradaModo("faturado")}
                            className={`h-5 rounded px-1.5 text-[10px] font-semibold transition-colors ${
                              activeEntradaModo === "faturado"
                                ? "bg-slate-700 text-white"
                                : "border border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                            title="Sem entrada (Boleto / Faturado)"
                          >
                            0%
                          </button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* COLUNA DIREITA: F7-AC/MO | F8-O.Mat | F9-OA/Obs | F5-Cálculos | F2-Gravar + SVG + Comparador */}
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
            onExpandNesting={() => setNestingExpanded(true)}
            onSelectComparatorRow={handleSelectComparatorRow}
            onOpenMemoria={onOpenMemoria}
          />
        </div>
      </div>

      {/* MODAL: PAINEL COMPLETO DE ACABAMENTOS (156 ACABAMENTOS) */}
      <PainelAcabamentosModal
        open={acabPanelOpen}
        onClose={() => setAcabPanelOpen(false)}
        finishes={catalog.finishes}
        machines={catalog.machines}
        planos={activeItem.planos}
        initialSearch=""
        activePlanoId={activePlano.id}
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

      {/* MODAL: VISUALIZADOR AMPLIADO DO NESTING 2D */}
      {nestingExpanded && activePlanoCalc && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]"
          onClick={() => setNestingExpanded(false)}
        >
          <div
            className="crm-modal-panel max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-300 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-300 bg-slate-900 px-4 py-2 text-white">
              <span className="text-xs font-semibold">
                Aproveitamento Técnico — {activePlano.nome}
              </span>
              <button
                type="button"
                onClick={() => setNestingExpanded(false)}
                className="rounded p-1 text-slate-300 transition-colors duration-[140ms] hover:bg-slate-800 hover:text-white"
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
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
