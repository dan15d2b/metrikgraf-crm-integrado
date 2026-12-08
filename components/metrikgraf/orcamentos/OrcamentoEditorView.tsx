"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Calculator,
  Eye,
  FileCheck2,
  Maximize2,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PainelAcabamentosModal } from "@/components/metrikgraf/orcamentos/PainelAcabamentosModal";
import {
  PainelEstruturaMetalon,
  computarEstruturaMetalon,
} from "@/components/metrikgraf/orcamentos/PainelEstruturaMetalon";
import { PainelVisualInterativo } from "@/components/metrikgraf/orcamentos/PainelVisualInterativo";
import { apiClient } from "@/lib/api/client";
import type { FinishRecord, MachineRecord } from "@/lib/metrikgraf/cadastros/defaults";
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
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularOrcamentoCompleto,
  getMachineDensityModes,
  type CalculatedOrcamentoResult,
  type CalculatedPlanoResult,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  clientRecordToSnapshot,
  createBlankPlanoOrcamento,
  createFinishDraftFromCadastro,
  createOrcamentoItemFromProduto,
  type CondicaoPagamentoConfig,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  FormaPagamentoOrcamento,
  OrcamentoAcabamentoDraft,
  OrcamentoItemDraft,
  OrcamentoPlanoDraft,
  OrcamentoStatus,
} from "@/lib/metrikgraf/validators/orcamentos";

type RightTabId = "acab" | "out" | "obs" | "mem" | "cv";

interface OrcamentoEditorViewProps {
  draft: OrcamentoRecord;
  onChangeDraft: (next: OrcamentoRecord) => void;
  clientes: ClienteRecord[];
  tiposOrcamento: ProdutoTemplateRecord[];
  catalog: CatalogoCalculo;
  configFinanceira: ConfigFinanceiraCompleta;
  podeVerCustos: boolean;
  saving: boolean;
  savingContact?: boolean;
  generatingProposal?: boolean;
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
  onGenerateProposal: () => void;
  onSendWhatsApp?: () => void;
  onOpenPdf: () => void;
  onOpenMemoria: () => void;
  onOpenMultiQtd: (itemIndex: number) => void;
  onCalculatedChange?: (calc: CalculatedOrcamentoResult) => void;
}

function parseLocaleNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  // Se contém vírgula, trata ponto como milhar e vírgula como decimal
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
    if (a.substrate.formato_tipo === "chapa" || (aGram === 0 && bGram === 0 && (aEsp > 0 || bEsp > 0))) {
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

function isGuilhotinaFinish(ac: OrcamentoAcabamentoDraft): boolean {
  const cod = (ac.acabamentoCodigo ?? "").toUpperCase();
  return (
    cod === "GE-372-GUILHOT" ||
    cod === "GUILHOT" ||
    ac.nome.toLowerCase().startsWith("guilhotina")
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
          corteMaqHCm: 48,
          formatoCorteN: 4,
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

/** Miniatura SVG limpa do aproveitamento (sincronizada 100% com FORM, CORTE e MONT do motor). */
function MiniNestingSvg({ plano }: { plano: CalculatedPlanoResult | undefined }) {
  const fmW = plano?.folhaMaeWCm ?? 66;
  const fmH = plano?.folhaMaeHCm ?? 96;
  const fcW = plano?.corteMaqWCm ?? 33;
  const fcH = plano?.corteMaqHCm ?? 48;
  const n = Math.max(1, plano?.formatoCorteN ?? 4);
  const mont = Math.max(1, plano?.pecasPorFolha ?? 1);
  const cols = Math.max(1, plano?.colunas ?? (mont <= 4 ? 2 : 3));
  const rows = Math.max(1, plano?.linhas ?? Math.ceil(mont / cols));
  const apara = plano?.aparaPct ?? 0;

  const isBobina = plano?.substratoTipo === "bobina";
  const cutCols = isBobina ? 1 : n >= 4 ? 2 : n >= 2 ? 2 : 1;
  const cutRows = isBobina ? 1 : Math.max(1, Math.ceil(n / cutCols));

  const sheetX = 6;
  const sheetY = 6;
  const sheetW = 178;
  const sheetH = 104;
  const activeW = sheetW / cutCols;
  const activeH = sheetH / cutRows;

  const pad = 4;
  const gap = 2;
  const cellW = Math.max(4, (activeW - pad * 2 - gap * (cols - 1)) / cols);
  const cellH = Math.max(4, (activeH - pad * 2 - gap * (rows - 1)) / rows);

  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rects.length >= mont) break;
      rects.push({
        x: sheetX + pad + c * (cellW + gap),
        y: sheetY + pad + r * (cellH + gap),
        w: cellW,
        h: cellH,
      });
    }
  }

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 206 126" className="block h-[126px] w-[206px]">
        <rect
          x={sheetX}
          y={sheetY}
          width={sheetW}
          height={sheetH}
          fill="#f8fafc"
          stroke="#94a3b8"
          strokeWidth="1"
        />
        <rect
          x={sheetX}
          y={sheetY}
          width={activeW}
          height={activeH}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="1.3"
        />
        {Array.from({ length: cutCols - 1 }).map((_, idx) => (
          <line
            key={`vc-${idx}`}
            x1={sheetX + activeW * (idx + 1)}
            y1={sheetY}
            x2={sheetX + activeW * (idx + 1)}
            y2={sheetY + sheetH}
            stroke="#64748b"
            strokeWidth="0.9"
            strokeDasharray="3,2"
          />
        ))}
        {Array.from({ length: cutRows - 1 }).map((_, idx) => (
          <line
            key={`hr-${idx}`}
            x1={sheetX}
            y1={sheetY + activeH * (idx + 1)}
            x2={sheetX + sheetW}
            y2={sheetY + activeH * (idx + 1)}
            stroke="#64748b"
            strokeWidth="0.9"
            strokeDasharray="3,2"
          />
        ))}
        <g stroke="#0284c7" strokeWidth="0.9" fill="#f0f9ff">
          {rects.map((rc, i) => (
            <rect key={i} x={rc.x} y={rc.y} width={rc.w} height={rc.h} />
          ))}
        </g>
        <text
          x={sheetX + sheetW / 2}
          y="122"
          fontSize="9"
          fontFamily="Consolas, monospace"
          fill="#475569"
          textAnchor="middle"
        >
          {isBobina ? `BOBINA ${fmW} cm` : `FORM ${fmH} cm`}
        </text>
        <text
          x="196"
          y={sheetY + sheetH / 2}
          fontSize="9"
          fontFamily="Consolas, monospace"
          fill="#475569"
          textAnchor="middle"
          transform={`rotate(-90 196 ${sheetY + sheetH / 2})`}
        >
          {isBobina ? `${(fmH / 100).toFixed(1)}m` : `${fmW} cm`}
        </text>
      </svg>
      <div className="mt-1 font-mono text-[10px] text-slate-600">
        {isBobina
          ? `BOBINA ${fmW} cm • ${mont} col • Apara ${apara.toFixed(1).replace(".", ",")}%`
          : `CORTE ${fcW}×${fcH} (${n}×) • MONT ${cols}×${rows} • Apara ${apara.toFixed(1).replace(".", ",")}%`}
      </div>
    </div>
  );
}

export function OrcamentoEditorView({
  draft,
  onChangeDraft,
  clientes,
  tiposOrcamento,
  catalog,
  configFinanceira,
  podeVerCustos,
  saving,
  savingContact,
  generatingProposal,
  sendingWhatsApp,
  onBackToList,
  onSave,
  onSaveAsContact,
  onGenerateProposal,
  onSendWhatsApp,
  onOpenPdf,
  onOpenMemoria,
  onOpenMultiQtd,
  onCalculatedChange,
}: OrcamentoEditorViewProps) {
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [activePlanoIdx, setActivePlanoIdx] = useState(0);
  const [rightTab, setRightTab] = useState<RightTabId>("acab");
  const [acabPanelOpen, setAcabPanelOpen] = useState(false);
  const [acabQuickSearch, setAcabQuickSearch] = useState("");
  const [nestingExpanded, setNestingExpanded] = useState(false);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [lookingUpCnpj, setLookingUpCnpj] = useState(false);

  // Inputs de texto controlados para edição fluida de Preço de Venda, Unitário e M.REAL
  const [vendaDraftText, setVendaDraftText] = useState<string | null>(null);
  const [unitDraftText, setUnitDraftText] = useState<string | null>(null);
  const [mrealDraftText, setMrealDraftText] = useState<string | null>(null);

  const safeItemIdx = Math.min(activeItemIdx, Math.max(0, draft.itens.length - 1));
  const activeItem = draft.itens[safeItemIdx] ?? draft.itens[0];
  const safePlanoIdx = Math.min(
    activePlanoIdx,
    Math.max(0, (activeItem?.planos.length ?? 1) - 1),
  );
  const activePlano = activeItem?.planos[safePlanoIdx] ?? activeItem?.planos[0];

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

  // Máquinas de impressão compatíveis com o substrato atual
  const compatiblePrinters = useMemo(() => {
    const sub = activePlanoCalc?.substrate;
    return catalog.machines.filter((m) => {
      if (!m.ativo) return false;
      if (m.categoria === "acabamento_equip" || m.categoria === "guilhotina_dobradeira") {
        return false;
      }
      if (!sub) return true;
      if (sub.formato_tipo === "bobina") return m.tipo_alimentacao === "bobina_rolo";
      if (sub.formato_tipo === "chapa") {
        return (
          m.tipo_alimentacao === "mesa_rigida" ||
          m.tipo_alimentacao === "corte_cnc" ||
          m.categoria === "router_cnc" ||
          m.categoria === "laser"
        );
      }
      return m.tipo_alimentacao === "folha_plana";
    });
  }, [activePlanoCalc?.substrate, catalog.machines]);

  const activeDensityModes = useMemo(
    () => (activeMachine ? getMachineDensityModes(activeMachine) : []),
    [activeMachine],
  );

  // Substratos ativos ordenados + agrupados por Família/Material com variações de Gramatura/Espessura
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

  // Clientes filtrados no autocomplete
  const filteredClientes = useMemo(() => {
    const q = (draft.cliente.nomeRazao ?? "").trim().toLowerCase();
    if (!q) return clientes.slice(0, 12);
    return clientes
      .filter(
        (c) =>
          c.nome_razao.toLowerCase().includes(q) ||
          (c.nome_fantasia ?? "").toLowerCase().includes(q) ||
          (c.cpf_cnpj ?? "").includes(q.replace(/\D/g, "")) ||
          (c.telefone_solicitante ?? "").includes(q),
      )
      .slice(0, 12);
  }, [clientes, draft.cliente.nomeRazao]);

  // Helpers de mutação do draft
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
    const prod = tiposOrcamento[0] ?? null;
    const novo: OrcamentoItemDraft = prod
      ? createOrcamentoItemFromProduto(prod, catalog)
      : {
          ...activeItem!,
          id: `item-${Date.now()}`,
          tituloServico: `Item ${String(draft.itens.length + 1).padStart(2, "0")}`,
          planos: [createBlankPlanoOrcamento({ nome: "Plano 01" })],
        };
    onChangeDraft({
      ...draft,
      totalManualOverride: null,
      itens: [...draft.itens, novo],
    });
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
  };

  const handleAddPlano = () => {
    const nextNum = (activeItem?.planos.length ?? 0) + 1;
    const base = createBlankPlanoOrcamento({
      nome: nextNum === 2 ? "Miolo / Plano 02" : `Plano ${String(nextNum).padStart(2, "0")}`,
    });
    const novoPlano: OrcamentoPlanoDraft = {
      ...base,
      larguraCm: activePlano?.larguraCm ?? 10,
      alturaCm: activePlano?.alturaCm ?? 15,
      cores: activePlano?.cores ?? "4x0",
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
    const digits = (draft.cliente.cpfCnpj || draft.cliente.nomeRazao || "").replace(/\D/g, "");
    if (digits.length !== 14) {
      toast.info("Digite um CNPJ com 14 números no campo Cliente ou Documento para buscar.");
      return;
    }
    setLookingUpCnpj(true);
    try {
      const { data } = await apiClient.get<{
        data?: {
          razao_social?: string;
          nome_fantasia?: string;
          telefone?: string;
          email?: string;
          endereco_completo?: string;
        };
      }>(`/api/v1/mg/clientes/cnpj/${digits}`);
      if (data) {
        onChangeDraft({
          ...draft,
          cliente: {
            ...draft.cliente,
            tipoPessoa: "PJ",
            cpfCnpj: digits,
            nomeRazao: data.nome_fantasia || data.razao_social || draft.cliente.nomeRazao,
            nomeFantasia: data.nome_fantasia ?? draft.cliente.nomeFantasia,
            telefoneSolicitante: data.telefone || draft.cliente.telefoneSolicitante,
            email: data.email || draft.cliente.email,
            enderecoCompleto: data.endereco_completo || draft.cliente.enderecoCompleto,
          },
        });
        toast.success("Dados do CNPJ preenchidos.");
      }
    } catch {
      toast.error("Não foi possível consultar este CNPJ agora.");
    } finally {
      setLookingUpCnpj(false);
    }
  };

  // Guilhotina (Corte de entrada + Refile final)
  const guilhotinaDraft = activeItem?.acabamentos.find(isGuilhotinaFinish) ?? null;
  const guilhotinaCalc = guilhotinaDraft
    ? activeItemCalc?.acabamentos.find((a) => a.id === guilhotinaDraft.id) ?? null
    : null;
  const chkCorteEntrada = guilhotinaDraft ? (guilhotinaDraft.incluirCorteEntrada ?? true) : false;
  const chkRefileFinal = guilhotinaDraft ? (guilhotinaDraft.incluirRefileFinal ?? true) : false;

  const toggleGuilhotinaFlag = (flag: "incluirCorteEntrada" | "incluirRefileFinal", checked: boolean) => {
    updateItem((it) => {
      const existing = it.acabamentos.find(isGuilhotinaFinish);
      if (existing) {
        const nextCorte = flag === "incluirCorteEntrada" ? checked : (existing.incluirCorteEntrada ?? true);
        const nextRefile = flag === "incluirRefileFinal" ? checked : (existing.incluirRefileFinal ?? true);
        return {
          ...it,
          acabamentos: it.acabamentos.map((ac) =>
            ac.id === existing.id
              ? {
                  ...ac,
                  checked: nextCorte || nextRefile,
                  incluirCorteEntrada: nextCorte,
                  incluirRefileFinal: nextRefile,
                  custoManualOverride: null,
                }
              : ac,
          ),
        };
      }
      if (!checked) return it;
      const refGuil: FinishRecord | undefined = catalog.finishes.find(
        (f) => (f.preset_origem_codigo ?? "").toUpperCase() === "GE-372-GUILHOT",
      );
      const novoGuil: OrcamentoAcabamentoDraft = refGuil
        ? createFinishDraftFromCadastro(refGuil, catalog.machines)
        : {
            id: `acb-guil-${Date.now()}`,
            acabamentoCodigo: "GE-372-GUILHOT",
            nome: "Guilhotina — Corte + Refile",
            categoria: "corte_guilhotina",
            unidadeCalculo: "golpe",
            checked: true,
            custoInsumoAuto: 0,
            custoHoraRkwAuto: 26.53,
            tempoSetupMinAuto: 10,
            velocidadeHoraAuto: 180,
            exigeOperador: false,
            tempoSetupMinOverride: null,
            velocidadeHoraOverride: null,
            custoManualOverride: null,
            fornecedorObs: "",
          };
      return {
        ...it,
        acabamentos: [
          {
            ...novoGuil,
            incluirCorteEntrada: flag === "incluirCorteEntrada" ? checked : false,
            incluirRefileFinal: flag === "incluirRefileFinal" ? checked : false,
          },
          ...it.acabamentos,
        ],
      };
    });
  };

  // Condição de pagamento ativa (PAGTO -> FIN %)
  const activeCondicaoId = useMemo(() => {
    if (draft.condicaoPagamentoId) return draft.condicaoPagamentoId;
    const byTax = condicoesPagamento.find(
      (c) => Math.abs(c.taxa_fin_pct - calc.taxaPagamentoPct) < 0.05,
    );
    return byTax?.id ?? condicoesPagamento[0]?.id ?? "pix";
  }, [calc.taxaPagamentoPct, condicoesPagamento, draft.condicaoPagamentoId]);

  const handleChangePagto = (condId: string) => {
    const cond = condicoesPagamento.find((c) => c.id === condId);
    if (!cond) return;
    onChangeDraft({
      ...draft,
      condicaoPagamentoId: cond.id,
      formaPagamento: mapCondicaoToForma(cond.forma_pagamento),
      parcelasCredito: Math.max(1, cond.parcelas || 1),
      condicaoPagamentoTexto: cond.nome,
      taxaFinOverridePct: cond.taxa_fin_pct,
      totalManualOverride: null,
    });
  };

  // Commit de Preço de Venda / Preço Unitário / M.REAL (bidirecional!)
  const commitPrecoVenda = (raw: string) => {
    setVendaDraftText(null);
    const val = parseLocaleNumber(raw);
    if (val === null || val < 0) return;
    onChangeDraft({ ...draft, totalManualOverride: round(val, 2) });
  };

  const commitPrecoUnitario = (raw: string) => {
    setUnitDraftText(null);
    const val = parseLocaleNumber(raw);
    if (val === null || val < 0) return;
    const qtd = Math.max(1, activeItem?.quantidade ?? 1);
    const novaVenda = calcularVendaPorUnitario(val, qtd);
    onChangeDraft({ ...draft, totalManualOverride: novaVenda });
  };

  const commitMargemReal = (raw: string) => {
    setMrealDraftText(null);
    const val = parseLocaleNumber(raw.replace("%", ""));
    if (val === null) return;
    const novaVenda = calcularVendaPorMargemReal({
      custoProducaoTotal: calc.custoTotal,
      margemRealDesejadaPct: val,
      impostosPct: calc.impostosAplicadosPct,
      comissaoPct: calc.comissaoAplicadaPct,
      taxaFinPct: calc.taxaPagamentoPct,
    });
    onChangeDraft({ ...draft, totalManualOverride: novaVenda });
  };

  if (!activeItem || !activePlano) return null;

  const qtyTotal = Math.max(1, activeItem.quantidade || 1);
  const precoUnitarioAtual = calc.valorFinalComTaxas / qtyTotal;
  const totalFolhasMae = activeItemCalc?.planos.reduce((s, p) => s + p.folhasInteirasEstoque, 0) ?? 0;
  const totalImpressoes = activeItemCalc?.planos.reduce((s, p) => s + p.folhasBrutasMaquina, 0) ?? 0;
  const baseCompCusto = activePlanoCalc?.custoTotalPlano ?? 0;

  return (
    <div className="min-h-screen bg-[#f1f5f9] text-[12px] leading-[1.35] text-slate-900">
      {/* BARRA SUPERIOR FIXA FINA (ESTILO V3) */}
      <header className="sticky top-0 z-30 flex h-11 items-center justify-between border-b border-slate-950 bg-slate-900 px-3.5 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Orçamentos
          </button>
          <span className="text-[13px] font-semibold">ContCorte — Orçamento</span>
          <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200">
            {draft.codigoExibicao}
          </span>
          <select
            value={draft.status}
            onChange={(e) => onChangeDraft({ ...draft, status: e.target.value as OrcamentoStatus })}
            className="h-7 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-semibold text-slate-100 outline-none"
          >
            <option value="rascunho">Rascunho</option>
            <option value="enviado">Enviado</option>
            <option value="aprovado">Aprovado</option>
            <option value="recusado">Recusado</option>
            <option value="convertido_os">Convertido O.S.</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenMultiQtd(safeItemIdx)}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <Calculator className="h-3.5 w-3.5" />
            Multi-Qtd
          </button>
          <button
            type="button"
            onClick={onOpenPdf}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <Eye className="h-3.5 w-3.5" />
            PDF Orçamento
          </button>
          {onSendWhatsApp && (
            <button
              type="button"
              disabled={sendingWhatsApp}
              onClick={onSendWhatsApp}
              className="inline-flex h-7 items-center gap-1 rounded border border-emerald-800 bg-emerald-700 px-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {sendingWhatsApp ? "Enviando..." : "Enviar WhatsApp"}
            </button>
          )}
          <button
            type="button"
            disabled={generatingProposal}
            onClick={onGenerateProposal}
            className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-60"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            {generatingProposal ? "Gerando..." : "Gerar O.S."}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="inline-flex h-7 items-center gap-1 rounded border border-sky-700 bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Gravando..." : "Gravar"}
          </button>
        </div>
      </header>

      <div className="flex w-full flex-col gap-2 px-3 py-2.5">
        {/* BLOCO 1: CABEÇALHO CLIENTE + ITEM + GRADE DE PLANOS */}
        <section className="rounded border border-slate-300 bg-white">
          {/* 1. Cabeçalho Cliente */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 px-2.5 py-2 md:grid-cols-7">
            <div className="relative md:col-span-2">
              <label className="mb-0.5 flex items-center justify-between text-[10.5px] font-semibold text-slate-600">
                <span>Cliente (Busca CRM / CNPJ)</span>
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={lookingUpCnpj}
                    onClick={() => void handleLookupCnpj()}
                    className="text-[10px] font-semibold text-sky-700 hover:underline"
                  >
                    {lookingUpCnpj ? "Buscando..." : "Buscar CNPJ"}
                  </button>
                  {!draft.contactId && (
                    <button
                      type="button"
                      disabled={savingContact}
                      onClick={onSaveAsContact}
                      title="Salvar este cliente no CRM"
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 hover:text-slate-900"
                    >
                      <UserPlus className="h-3 w-3" />
                      Salvar
                    </button>
                  )}
                </span>
              </label>
              <input
                type="text"
                value={draft.cliente.nomeRazao}
                onFocus={() => setClientDropdownOpen(true)}
                onBlur={() => window.setTimeout(() => setClientDropdownOpen(false), 180)}
                onChange={(e) => {
                  setClientDropdownOpen(true);
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, nomeRazao: e.target.value },
                  });
                }}
                placeholder="Digite nome ou CNPJ do cliente..."
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              />
              {clientDropdownOpen && filteredClientes.length > 0 && (
                <div className="absolute left-0 right-0 top-[48px] z-40 max-h-56 overflow-y-auto rounded border border-slate-300 bg-white shadow-lg">
                  {filteredClientes.map((cli) => (
                    <button
                      key={cli.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const snap = clientRecordToSnapshot(cli);
                        onChangeDraft({
                          ...draft,
                          contactId: cli.id,
                          cliente: snap,
                        });
                        setClientDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-2.5 py-1.5 text-left text-xs hover:bg-sky-50"
                    >
                      <span className="truncate font-semibold text-slate-900">{cli.nome_razao}</span>
                      <span className="ml-2 shrink-0 font-mono text-[10.5px] text-slate-500">
                        {cli.telefone_solicitante || cli.cpf_cnpj || ""}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Contato
              </label>
              <input
                type="text"
                value={draft.cliente.solicitanteNome ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, solicitanteNome: e.target.value },
                  })
                }
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                WhatsApp / Telefone
              </label>
              <input
                type="text"
                value={draft.cliente.telefoneSolicitante ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneSolicitante: e.target.value },
                  })
                }
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                E-mail
              </label>
              <input
                type="text"
                value={draft.cliente.email ?? ""}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, email: e.target.value || null },
                  })
                }
                placeholder="cliente@empresa.com.br"
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Validade (dias)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={draft.validadeDias}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    validadeDias: Math.max(1, parseInt(e.target.value, 10) || 30),
                  })
                }
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Vendedor
              </label>
              <input
                type="text"
                value={draft.vendedorNome}
                onChange={(e) => onChangeDraft({ ...draft, vendedorNome: e.target.value })}
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>
          </div>

          {/* 2. Linha do Item */}
          <div className="flex flex-wrap items-end gap-2 border-y border-slate-200 bg-slate-50 px-2.5 py-2">
            <div className="mr-1 flex items-center gap-1">
              {draft.itens.map((it, idx) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setActiveItemIdx(idx);
                    setActivePlanoIdx(0);
                  }}
                  className={`h-[27px] min-w-[34px] rounded-[3px] border px-2 font-mono text-xs font-bold ${
                    idx === safeItemIdx
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {String(idx + 1).padStart(2, "0")}
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddItem}
                title="Adicionar novo item ao orçamento"
                className="h-[27px] min-w-[28px] rounded-[3px] border border-slate-300 bg-white px-2 font-mono text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                +
              </button>
            </div>

            <div className="w-[105px]">
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Quantidade
              </label>
              <input
                type="number"
                min={1}
                value={activeItem.quantidade}
                onChange={(e) => {
                  const val = Math.max(1, parseFloat(e.target.value) || 1);
                  updateItem((it) => ({ ...it, quantidade: val }));
                }}
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 font-mono text-xs font-semibold text-slate-900 outline-none focus:border-sky-700"
              />
            </div>

            <div className="w-[74px]">
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Unid.
              </label>
              <select
                value={activeItem.unidadeComercial}
                onChange={(e) => updateItem((it) => ({ ...it, unidadeComercial: e.target.value }))}
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-1.5 text-xs text-slate-900 outline-none focus:border-sky-700"
              >
                <option value="Un">Un</option>
                <option value="Mil">Mil</option>
                <option value="m²">m²</option>
                <option value="Kit">Kit</option>
                <option value="Bloco">Bloco</option>
              </select>
            </div>

            <div className="w-[270px]">
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Tipo de Orçamento
              </label>
              <select
                value={activeItem.tipoOrcamentoId ?? ""}
                onChange={(e) => handleSelectTipoOrcamento(e.target.value)}
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              >
                <option value="">Personalizado / Livre</option>
                {tiposOrcamento.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-[240px] flex-1">
              <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-600">
                Título do Serviço (aparece na proposta e O.S.)
              </label>
              <input
                type="text"
                value={activeItem.tituloServico}
                onChange={(e) => updateItem((it) => ({ ...it, tituloServico: e.target.value }))}
                className="h-[27px] w-full rounded-[3px] border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-700"
              />
            </div>
          </div>

          {/* 3. Grade Horizontal de Planos (100% largura + botão '+' abaixo do Plano 01) */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] table-fixed border-collapse">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-200 text-[11px] font-bold text-slate-800">
                  <th className="w-[40px] border-r border-slate-300 px-1.5 py-1.5 text-center">#</th>
                  <th className="w-[15%] border-r border-slate-300 px-2 py-1.5 text-left">Plano</th>
                  <th className="w-[13%] border-r border-slate-300 px-2 py-1.5 text-left">
                    L × A (cm)
                  </th>
                  <th className="w-[6.5%] border-r border-slate-300 px-1.5 py-1.5 text-center">Mont.</th>
                  <th className="w-[6%] border-r border-slate-300 px-1.5 py-1.5 text-center">Págs</th>
                  <th className="w-[8%] border-r border-slate-300 px-2 py-1.5 text-left">Cor</th>
                  <th className="w-[24%] border-r border-slate-300 px-2 py-1.5 text-left">
                    Material (Substrato)
                  </th>
                  <th className="border-r border-slate-300 px-2 py-1.5 text-left">
                    Gram. / Esp.
                  </th>
                  <th className="w-[32px] px-1 py-1.5"></th>
                </tr>
              </thead>
              <tbody>
                {activeItem.planos.map((pl, idx) => {
                  const isSel = idx === safePlanoIdx;
                  const plCalc = activeItemCalc?.planos[idx];
                  const matchedProfile = findProfileForSubstrateCode(
                    substrateProfileGroups,
                    pl.substratoCodigo ?? plCalc?.substrate?.preset_origem_codigo ?? plCalc?.substrate?.id,
                  );
                  const activeGroup =
                    (pl.substratoPerfilKey
                      ? substrateProfileGroups.find((g) => g.profileKey === pl.substratoPerfilKey)
                      : undefined) ??
                    matchedProfile.group ??
                    substrateProfileGroups[0] ??
                    null;
                  const sortedCandidates = activeGroup
                    ? sortVariationCandidates(activeGroup.candidates)
                    : [];
                  const activeCandidate =
                    (matchedProfile.candidate &&
                    activeGroup?.candidates.some((c) => c.key === matchedProfile.candidate?.key)
                      ? matchedProfile.candidate
                      : null) ??
                    (pl.substratoEspecificacao
                      ? sortedCandidates.find((c) => c.especificacao === pl.substratoEspecificacao)
                      : null) ??
                    sortedCandidates[0] ??
                    null;

                  return (
                    <tr
                      key={pl.id}
                      onClick={() => setActivePlanoIdx(idx)}
                      className={`cursor-pointer border-b border-slate-200 ${
                        isSel ? "bg-sky-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="border-r border-slate-200 px-1 py-1 text-center font-mono font-bold text-slate-600">
                        {String(idx + 1).padStart(2, "0")}
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <input
                          type="text"
                          value={pl.nome}
                          onChange={(e) =>
                            updatePlano(idx, (p) => ({ ...p, nome: e.target.value }))
                          }
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1.5 text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        />
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.1"
                            min={0.5}
                            value={pl.larguraCm}
                            onChange={(e) =>
                              updatePlano(idx, (p) => ({
                                ...p,
                                larguraCm: Math.max(0.5, parseFloat(e.target.value) || 1),
                              }))
                            }
                            className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-right font-mono text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                          />
                          <span className="text-slate-400">×</span>
                          <input
                            type="number"
                            step="0.1"
                            min={0.5}
                            value={pl.alturaCm}
                            onChange={(e) =>
                              updatePlano(idx, (p) => ({
                                ...p,
                                alturaCm: Math.max(0.5, parseFloat(e.target.value) || 1),
                              }))
                            }
                            className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-right font-mono text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                          />
                        </div>
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <input
                          type="number"
                          min={1}
                          value={pl.montagemManualOverride ?? plCalc?.pecasPorFolha ?? 1}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            const n = parseInt(raw, 10);
                            updatePlano(idx, (p) => ({
                              ...p,
                              montagemManualOverride:
                                raw === "" || !Number.isFinite(n) || n < 1 ? null : n,
                            }));
                          }}
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-center font-mono text-xs font-semibold text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        />
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <input
                          type="number"
                          min={1}
                          value={pl.paginasOuVias}
                          onChange={(e) =>
                            updatePlano(idx, (p) => ({
                              ...p,
                              paginasOuVias: Math.max(1, parseInt(e.target.value, 10) || 1),
                            }))
                          }
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-center font-mono text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        />
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <select
                          value={pl.cores}
                          onChange={(e) =>
                            updatePlano(idx, (p) => ({ ...p, cores: e.target.value }))
                          }
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        >
                          <option value="4x0">4×0</option>
                          <option value="4x4">4×4</option>
                          <option value="1x0">1×0</option>
                          <option value="1x1">1×1</option>
                          <option value="sem_impressao">Sem impr.</option>
                        </select>
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <select
                          value={activeGroup?.profileKey ?? ""}
                          onChange={(e) => {
                            const grp = substrateProfileGroups.find(
                              (g) => g.profileKey === e.target.value,
                            );
                            if (!grp) return;
                            const firstCand = sortVariationCandidates(grp.candidates)[0];
                            if (!firstCand) return;
                            updatePlano(idx, (p) => ({
                              ...p,
                              substratoPerfilKey: grp.profileKey,
                              substratoEspecificacao: firstCand.especificacao,
                              substratoFormatoModo: "especifico",
                              substratoCodigo: firstCand.key,
                              substratoNome: firstCand.substrate.nome,
                              custoUnitarioSubstratoOverride: null,
                              folhaMaeLarguraCmOverride: null,
                              folhaMaeAlturaCmOverride: null,
                              cutMode: "auto",
                              montagemManualOverride: null,
                            }));
                          }}
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 text-xs text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        >
                          {substrateProfileGroups.map((g) => (
                            <option key={g.profileKey} value={g.profileKey}>
                              {g.profileName}
                              {g.candidates.length > 1 ? ` (${g.candidates.length})` : ""}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="border-r border-slate-200 px-1 py-1">
                        <select
                          value={activeCandidate?.key ?? ""}
                          onChange={(e) => {
                            const cand = sortedCandidates.find((c) => c.key === e.target.value);
                            if (!cand || !activeGroup) return;
                            updatePlano(idx, (p) => ({
                              ...p,
                              substratoPerfilKey: activeGroup.profileKey,
                              substratoEspecificacao: cand.especificacao,
                              substratoFormatoModo: "especifico",
                              substratoCodigo: cand.key,
                              substratoNome: cand.substrate.nome,
                              custoUnitarioSubstratoOverride: null,
                              folhaMaeLarguraCmOverride: null,
                              folhaMaeAlturaCmOverride: null,
                              cutMode: "auto",
                              montagemManualOverride: null,
                            }));
                          }}
                          className="h-[26px] w-full rounded-[2px] border border-transparent bg-transparent px-1 font-mono text-[11.5px] font-semibold text-slate-900 outline-none hover:border-slate-300 hover:bg-white focus:border-sky-700 focus:bg-white"
                        >
                          {sortedCandidates.map((cand) => {
                            const unit = formatVariationShortUnit(cand.substrate.unidade_consumo);
                            return (
                              <option key={cand.key} value={cand.key}>
                                {cand.especificacao} — {formatBRL(cand.substrate.custo_unitario)}/{unit}
                              </option>
                            );
                          })}
                        </select>
                      </td>
                      <td className="px-1 py-1 text-center">
                        {activeItem.planos.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemovePlano(idx);
                            }}
                            title="Remover plano"
                            className="px-1 text-sm font-bold text-slate-400 hover:text-red-600"
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-white">
                  <td className="px-1 py-1 text-center">
                    <button
                      type="button"
                      onClick={handleAddPlano}
                      title="Adicionar novo plano"
                      className="inline-flex h-[22px] w-[24px] items-center justify-center rounded-[3px] border border-sky-200 bg-sky-50 text-sm font-bold text-sky-700 hover:border-sky-700 hover:bg-sky-600 hover:text-white"
                    >
                      +
                    </button>
                  </td>
                  <td colSpan={8} className="px-2 py-1">
                    <button
                      type="button"
                      onClick={handleAddPlano}
                      className="text-[11px] text-slate-500 hover:text-sky-700"
                    >
                      Adicionar novo plano (ex.: Capa, Miolo, Adesivo, Chapa...)
                    </button>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* BLOCO 2: CORPO EM 2 COLUNAS (47% ESQUERDA | 53% DIREITA) */}
        <div className="grid grid-cols-1 items-start gap-2 xl:grid-cols-[47%_1fr]">
          {/* COLUNA ESQUERDA */}
          <section className="rounded border border-slate-300 bg-white">
            {/* DESTAQUE: IMPRES + DENS LIGADOS */}
            <div className="grid grid-cols-1 gap-2 border-b border-slate-300 bg-slate-50 p-2.5 sm:grid-cols-[1.35fr_1fr]">
              <div className="flex flex-col gap-1 rounded-[3px] border border-sky-200 border-l-[3px] border-l-sky-700 bg-white px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-[2px] bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-sky-700">
                    IMPRES
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    RKW {formatBRL(activePlanoCalc?.custoHoraRkwAplicado ?? 0)}/h
                  </span>
                </div>
                <select
                  value={activeMachine?.preset_origem_codigo || activeMachine?.id || ""}
                  onChange={(e) => handleChangeMachine(e.target.value)}
                  className="h-7 w-full cursor-pointer rounded-[3px] border border-slate-200 bg-white px-1.5 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-700"
                >
                  {(compatiblePrinters.length > 0 ? compatiblePrinters : catalog.machines).map(
                    (m) => (
                      <option key={m.id} value={m.preset_origem_codigo || m.id}>
                        {m.nome}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div className="flex flex-col gap-1 rounded-[3px] border border-slate-300 border-l-[3px] border-l-slate-700 bg-white px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-[2px] bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-slate-700">
                    DENS
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {formatBRL(activePlanoCalc?.densidadeCustoUnitario ?? 0)} /{" "}
                    {activePlanoCalc?.densidadeUnidade ?? "clq"}
                  </span>
                </div>
                <select
                  value={
                    activePlano.densidadeModoId ??
                    activePlanoCalc?.densidadeModoId ??
                    activeDensityModes[0]?.id ??
                    ""
                  }
                  onChange={(e) => handleChangeDensity(e.target.value)}
                  className="h-7 w-full cursor-pointer rounded-[3px] border border-slate-200 bg-white px-1.5 text-[12.5px] font-bold text-slate-900 outline-none focus:border-sky-700"
                >
                  {activeDensityModes.length > 0 ? (
                    activeDensityModes.map((dm) => (
                      <option key={dm.id} value={dm.id}>
                        {dm.label} ({formatBRL(dm.custo_unitario)}/{dm.unidade})
                      </option>
                    ))
                  ) : (
                    <option value="">Padrão da máquina</option>
                  )}
                </select>
              </div>
            </div>

            {/* OS 4 INDICADORES ESSENCIAIS — TODOS EDITÁVEIS (V.FL, FORM, CORTE, MONT) */}
            <div className="grid grid-cols-2 border-b border-slate-300 bg-white sm:grid-cols-4">
              {/* V.FL */}
              <div className="border-r border-slate-200 px-2 py-1.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-[2px] bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    V.FL
                  </span>
                  {activePlano.custoUnitarioSubstratoOverride !== null ? (
                    <button
                      type="button"
                      title="Voltar ao preço cadastrado"
                      onClick={() =>
                        updatePlano(safePlanoIdx, (p) => ({
                          ...p,
                          custoUnitarioSubstratoOverride: null,
                        }))
                      }
                      className="text-[10px] text-sky-700 hover:underline"
                    >
                      Auto
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Valor Folha</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <span className="font-mono text-[11px] text-slate-400">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={
                      activePlano.custoUnitarioSubstratoOverride ??
                      activePlanoCalc?.custoUnitarioSubstratoAplicado ??
                      0
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        custoUnitarioSubstratoOverride:
                          Number.isFinite(v) && v >= 0 ? v : null,
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-1 font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                </div>
              </div>

              {/* FORM (Folha Mãe editável) */}
              <div className="border-r border-slate-200 px-2 py-1.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-[2px] bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    FORM
                  </span>
                  {activePlano.folhaMaeLarguraCmOverride || activePlano.folhaMaeAlturaCmOverride ? (
                    <button
                      type="button"
                      onClick={() =>
                        updatePlano(safePlanoIdx, (p) => ({
                          ...p,
                          folhaMaeLarguraCmOverride: null,
                          folhaMaeAlturaCmOverride: null,
                        }))
                      }
                      className="text-[10px] text-sky-700 hover:underline"
                    >
                      Auto
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Folha Mãe</span>
                  )}
                </div>
                <div className="flex items-center gap-0.5">
                  <input
                    type="number"
                    step="1"
                    min={10}
                    value={
                      activePlano.folhaMaeLarguraCmOverride ?? activePlanoCalc?.folhaMaeWCm ?? 66
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        folhaMaeLarguraCmOverride: Number.isFinite(v) && v >= 10 ? v : null,
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-1 text-center font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                  <span className="text-[10px] text-slate-400">×</span>
                  <input
                    type="number"
                    step="1"
                    min={10}
                    value={
                      activePlano.folhaMaeAlturaCmOverride ?? activePlanoCalc?.folhaMaeHCm ?? 96
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        folhaMaeAlturaCmOverride: Number.isFinite(v) && v >= 10 ? v : null,
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-1 text-center font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                </div>
              </div>

              {/* CORTE (Corte Máquina editável W x H = N) */}
              <div className="border-r border-slate-200 px-2 py-1.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-[2px] bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    CORTE
                  </span>
                  {activePlano.cutMode === "manual" ? (
                    <button
                      type="button"
                      onClick={() =>
                        updatePlano(safePlanoIdx, (p) => ({ ...p, cutMode: "auto" }))
                      }
                      className="text-[10px] text-sky-700 hover:underline"
                    >
                      Auto
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Corte Máq.</span>
                  )}
                </div>
                <div className="flex items-center gap-0.5">
                  <input
                    type="number"
                    step="0.5"
                    min={5}
                    value={
                      activePlano.cutMode === "manual"
                        ? activePlano.manualCutWCm
                        : (activePlanoCalc?.corteMaqWCm ?? 33)
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isFinite(v) || v < 5) return;
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        cutMode: "manual",
                        manualCutWCm: v,
                        manualCutHCm:
                          p.cutMode === "manual" ? p.manualCutHCm : (activePlanoCalc?.corteMaqHCm ?? 48),
                        manualCutParts:
                          p.cutMode === "manual" ? p.manualCutParts : (activePlanoCalc?.formatoCorteN ?? 4),
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-0.5 text-center font-mono text-[11px] font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                  <span className="text-[10px] text-slate-400">×</span>
                  <input
                    type="number"
                    step="0.5"
                    min={5}
                    value={
                      activePlano.cutMode === "manual"
                        ? activePlano.manualCutHCm
                        : (activePlanoCalc?.corteMaqHCm ?? 48)
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isFinite(v) || v < 5) return;
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        cutMode: "manual",
                        manualCutHCm: v,
                        manualCutWCm:
                          p.cutMode === "manual" ? p.manualCutWCm : (activePlanoCalc?.corteMaqWCm ?? 33),
                        manualCutParts:
                          p.cutMode === "manual" ? p.manualCutParts : (activePlanoCalc?.formatoCorteN ?? 4),
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-0.5 text-center font-mono text-[11px] font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                  <span className="text-[10px] text-slate-400">=</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={
                      activePlano.cutMode === "manual"
                        ? activePlano.manualCutParts
                        : (activePlanoCalc?.formatoCorteN ?? 4)
                    }
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isFinite(v) || v < 1) return;
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        cutMode: "manual",
                        manualCutParts: v,
                        manualCutWCm:
                          p.cutMode === "manual" ? p.manualCutWCm : (activePlanoCalc?.corteMaqWCm ?? 33),
                        manualCutHCm:
                          p.cutMode === "manual" ? p.manualCutHCm : (activePlanoCalc?.corteMaqHCm ?? 48),
                      }));
                    }}
                    className="h-6 w-8 shrink-0 rounded-[2px] border border-slate-200 bg-white px-0.5 text-center font-mono text-[11px] font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                </div>
              </div>

              {/* MONT (Peças/Folha editável) */}
              <div className="px-2 py-1.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-[2px] bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    MONT
                  </span>
                  {activePlano.montagemManualOverride !== null ? (
                    <button
                      type="button"
                      onClick={() =>
                        updatePlano(safePlanoIdx, (p) => ({ ...p, montagemManualOverride: null }))
                      }
                      className="text-[10px] text-sky-700 hover:underline"
                    >
                      Auto
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Peças/Fl</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={activePlano.montagemManualOverride ?? activePlanoCalc?.pecasPorFolha ?? 1}
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10);
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        montagemManualOverride: Number.isFinite(n) && n >= 1 ? n : null,
                      }));
                    }}
                    className="h-6 w-full rounded-[2px] border border-slate-200 bg-white px-1 text-center font-mono text-xs font-bold text-slate-900 outline-none focus:border-sky-700"
                  />
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">pç/fl</span>
                </div>
              </div>
            </div>

            {/* LINHA COMPACTA DE RESUMO (1 LINHA) */}
            {podeVerCustos && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-2.5 py-1.5 text-[11.5px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Folhas: <strong className="font-mono text-slate-900">{totalFolhasMae} fl</strong>
                  </span>
                  <span>
                    Impr.: <strong className="font-mono text-slate-900">{totalImpressoes}</strong>
                  </span>
                  <span>
                    Custo:{" "}
                    <strong className="font-mono text-slate-900">{formatBRL(calc.custoTotal)}</strong>
                  </span>
                  <span>
                    Lucro:{" "}
                    <strong className="font-mono text-sky-700">
                      {formatBRL(calc.lucroLiquidoReal)}
                    </strong>
                  </span>
                  {(activePlanoCalc?.lombadaMm ?? 0) > 0 && (
                    <span>
                      Lombada:{" "}
                      <strong className="font-mono text-slate-900">
                        {formatNumberBR(activePlanoCalc?.lombadaMm ?? 0, 1, 2)} mm
                      </strong>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setRightTab("mem")}
                  className="text-[11px] font-semibold text-sky-700 underline"
                >
                  Ver memória
                </button>
              </div>
            )}

            {/* ALERTAS TÉCNICOS (GRAMATURA, ESPESSURA, SOLDA, PREÇO VENCIDO, VALOR MÍNIMO) */}
            {(() => {
              const activeTipo = tiposOrcamento.find((t) => t.id === activeItem.tipoOrcamentoId);
              const alerts: string[] = [...(activePlanoCalc?.alertasTecnicos ?? [])];
              const valorMinOrc = configFinanceira.orcamento_config_json?.valor_minimo_orcamento ?? 0;
              const valorMinTipo = activeTipo?.valor_minimo_item ?? 0;
              const minAplicavel = Math.max(valorMinOrc, valorMinTipo);
              if (minAplicavel > 0 && calc.valorFinalComTaxas < minAplicavel) {
                alerts.push(
                  `Valor final (${formatBRL(calc.valorFinalComTaxas)}) abaixo do mínimo configurado (${formatBRL(minAplicavel)})`,
                );
              }
              const tiers = activeTipo?.tabela_precos_qtd ?? [];
              return (
                <>
                  {alerts.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      <div>
                        {alerts.map((msg, i) => (
                          <div key={i} className="font-medium">
                            ⚠ {msg}
                          </div>
                        ))}
                      </div>
                      {minAplicavel > 0 && calc.valorFinalComTaxas < minAplicavel && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeDraft({ ...draft, totalManualOverride: round(minAplicavel, 2) })
                          }
                          className="rounded border border-amber-700 bg-white px-2 py-0.5 text-[10.5px] font-bold text-amber-900 hover:bg-amber-100"
                        >
                          Aplicar mínimo ({formatBRL(minAplicavel)})
                        </button>
                      )}
                    </div>
                  )}
                  {tiers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10.5px]">
                      <span className="font-bold uppercase tracking-wider text-slate-500">
                        Tabela:
                      </span>
                      {tiers.map((tier, ti) => (
                        <button
                          key={ti}
                          type="button"
                          onClick={() => {
                            const nextItens = draft.itens.map((it, idx) =>
                              idx === safeItemIdx ? { ...it, quantidade: tier.quantidade } : it,
                            );
                            onChangeDraft({
                              ...draft,
                              itens: nextItens,
                              totalManualOverride: round(tier.preco_total, 2),
                            });
                          }}
                          className={`rounded border px-2 py-0.5 font-mono font-semibold ${
                            activeItem.quantidade === tier.quantidade
                              ? "border-sky-700 bg-sky-50 text-sky-900"
                              : "border-slate-300 bg-white text-slate-700 hover:border-sky-600"
                          }`}
                        >
                          {tier.quantidade} → {formatBRL(tier.preco_total)}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            {/* BLOCO DE PREÇO + COEFICIENTES (100% EDITÁVEL E BIDIRECIONAL) */}
            <div className="grid grid-cols-1 gap-2 bg-slate-50 p-2.5 sm:grid-cols-[175px_1fr]">
              <div className="flex flex-col gap-1.5">
                <div className="rounded-[3px] border border-cyan-300 bg-cyan-50 px-2 py-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold uppercase text-cyan-800">
                      Preço de Venda
                    </label>
                    {draft.totalManualOverride !== null && (
                      <button
                        type="button"
                        title="Voltar ao preço calculado"
                        onClick={() => onChangeDraft({ ...draft, totalManualOverride: null })}
                        className="text-cyan-800 hover:text-slate-900"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={vendaDraftText ?? formatNumberBR(calc.valorFinalComTaxas, 2)}
                    onFocus={() => setVendaDraftText(formatNumberBR(calc.valorFinalComTaxas, 2))}
                    onChange={(e) => setVendaDraftText(e.target.value)}
                    onBlur={(e) => commitPrecoVenda(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitPrecoVenda(e.currentTarget.value);
                    }}
                    className="w-full border-none bg-transparent text-right font-mono text-[21px] font-extrabold text-slate-900 outline-none"
                  />
                </div>

                <div className="rounded-[3px] border border-slate-300 bg-white px-2 py-1.5">
                  <label className="block text-[10px] font-bold uppercase text-slate-500">
                    Preço Unitário (editável)
                  </label>
                  <input
                    type="text"
                    value={unitDraftText ?? formatNumberBR(precoUnitarioAtual, 2)}
                    onFocus={() => setUnitDraftText(formatNumberBR(precoUnitarioAtual, 4))}
                    onChange={(e) => setUnitDraftText(e.target.value)}
                    onBlur={(e) => commitPrecoUnitario(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitPrecoUnitario(e.currentTarget.value);
                    }}
                    className="w-full border-none bg-transparent text-right font-mono text-[15px] font-bold text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 content-start gap-1.5">
                {/* COM % */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    COM %
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    value={draft.comissaoOverridePct ?? calc.comissaoAplicadaPct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onChangeDraft({
                        ...draft,
                        comissaoOverridePct: Number.isFinite(v) ? v : 0,
                      });
                    }}
                    className="h-full w-full px-1.5 text-right font-mono text-[11.5px] font-semibold text-slate-900 outline-none"
                  />
                </div>

                {/* FIN % (auto-preenchido por PAGTO, editável!) */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    FIN %
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    value={draft.taxaFinOverridePct ?? calc.taxaPagamentoPct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onChangeDraft({
                        ...draft,
                        taxaFinOverridePct: Number.isFinite(v) ? v : 0,
                      });
                    }}
                    className="h-full w-full px-1.5 text-right font-mono text-[11.5px] font-semibold text-slate-900 outline-none"
                  />
                </div>

                {/* IMP % */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    IMP %
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={90}
                    value={draft.impostosOverridePct ?? calc.impostosAplicadosPct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onChangeDraft({
                        ...draft,
                        impostosOverridePct: Number.isFinite(v) ? v : 0,
                      });
                    }}
                    className="h-full w-full px-1.5 text-right font-mono text-[11.5px] font-semibold text-slate-900 outline-none"
                  />
                </div>

                {/* MARG % */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    MARG %
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={-50}
                    max={90}
                    value={draft.margemOverridePct ?? calc.margemConfiguradaPct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onChangeDraft({
                        ...draft,
                        margemOverridePct: Number.isFinite(v) ? v : 0,
                        totalManualOverride: null,
                      });
                    }}
                    className="h-full w-full px-1.5 text-right font-mono text-[11.5px] font-semibold text-slate-900 outline-none"
                  />
                </div>

                {/* M.REAL (editável — recalcula Preço de Venda!) */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-sky-200 bg-sky-50">
                  <span className="flex h-full items-center justify-center border-r border-sky-200 bg-sky-100 font-mono text-[10px] font-bold text-sky-800">
                    M.REAL
                  </span>
                  <input
                    type="text"
                    value={
                      mrealDraftText ?? `${formatNumberBR(calc.margemRealSobreVendaPct, 2)}%`
                    }
                    onFocus={() =>
                      setMrealDraftText(formatNumberBR(calc.margemRealSobreVendaPct, 2))
                    }
                    onChange={(e) => setMrealDraftText(e.target.value)}
                    onBlur={(e) => commitMargemReal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitMargemReal(e.currentTarget.value);
                    }}
                    className="h-full w-full bg-transparent px-1.5 text-right font-mono text-[11.5px] font-bold text-sky-800 outline-none"
                  />
                </div>

                {/* OS (Quantidade de O.S. editável) */}
                <div className="grid h-[26px] grid-cols-[52px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    OS
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={draft.quantidadeOs ?? 1}
                    onChange={(e) =>
                      onChangeDraft({
                        ...draft,
                        quantidadeOs: Math.max(1, parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="h-full w-full px-1.5 text-right font-mono text-[11.5px] font-semibold text-slate-900 outline-none"
                  />
                </div>

                {/* PRAZO */}
                <div className="col-span-3 grid h-[26px] grid-cols-[60px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    PRAZO
                  </span>
                  <input
                    type="text"
                    value={draft.prazoEntregaTexto ?? "Entrega a combinar"}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, prazoEntregaTexto: e.target.value })
                    }
                    className="h-full w-full px-2 text-xs text-slate-900 outline-none"
                  />
                </div>

                {/* PAGTO (puxa taxa FIN % do cadastro financeiro) */}
                <div className="col-span-3 grid h-[26px] grid-cols-[60px_1fr] items-center overflow-hidden rounded-[2px] border border-slate-200 bg-white">
                  <span className="flex h-full items-center justify-center border-r border-slate-200 bg-slate-100 font-mono text-[10px] font-bold text-slate-600">
                    PAGTO
                  </span>
                  <select
                    value={activeCondicaoId}
                    onChange={(e) => handleChangePagto(e.target.value)}
                    className="h-full w-full bg-white px-2 text-xs text-slate-900 outline-none"
                  >
                    {condicoesPagamento.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} ({formatNumberBR(c.taxa_fin_pct, 2)}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* COLUNA DIREITA: ABAS LIMPAS + NESTING + COMPARADOR */}
          <section className="rounded border border-slate-300 bg-white">
            {/* Abas sem atalhos F... */}
            <div className="flex flex-wrap gap-1 border-b border-slate-300 bg-slate-200 px-1.5 pt-1">
              {(
                [
                  { id: "acab", label: "Acabamentos" },
                  { id: "out", label: "Outros Materiais" },
                  { id: "obs", label: "Obs / Entrega" },
                  { id: "mem", label: "Memória" },
                  { id: "cv", label: "CV / Metalon" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`relative top-[1px] h-7 rounded-t-[3px] border border-b-0 px-3 text-[11.5px] font-bold ${
                    rightTab === tab.id
                      ? "border-slate-300 bg-white text-slate-900"
                      : "border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* ABA ACABAMENTOS */}
            {rightTab === "acab" && (
              <div className="min-h-[168px] p-2.5">
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[1.45fr_1fr]">
                  <div className="flex flex-col gap-2">
                    <table className="w-full border-collapse border border-slate-200 text-[11.5px]">
                      <thead>
                        <tr className="border-b border-slate-300 bg-slate-100 text-[10.5px] font-bold text-slate-700">
                          <th className="w-7 px-1.5 py-1 text-left">#</th>
                          <th className="px-1.5 py-1 text-left">Acabamento / Processo</th>
                          <th className="w-12 px-1 py-1 text-center">Pl.</th>
                          <th className="w-24 px-1.5 py-1 text-right">Custo (R$)</th>
                          <th className="w-6 px-1 py-1"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeItem.acabamentos.map((ac, idx) => {
                          const acCalc = activeItemCalc?.acabamentos.find((a) => a.id === ac.id);
                          const planoIdxFound = ac.planoId
                            ? activeItem.planos.findIndex((p) => p.id === ac.planoId)
                            : -1;
                          const planoLabel =
                            planoIdxFound >= 0
                              ? String(planoIdxFound + 1).padStart(2, "0")
                              : "Todos";
                          const custoMostrar =
                            ac.custoManualOverride ?? acCalc?.custoAplicado ?? 0;

                          return (
                            <tr
                              key={ac.id}
                              className={`border-b border-slate-100 ${
                                ac.checked ? "bg-white" : "bg-slate-50 opacity-60"
                              }`}
                            >
                              <td className="px-1.5 py-1 font-mono text-slate-500">
                                {String(idx + 1).padStart(2, "0")}
                              </td>
                              <td className="px-1.5 py-1 font-medium text-slate-900">
                                <div>{ac.nome}</div>
                                {acCalc?.detalhe && (
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {acCalc.detalhe}
                                  </div>
                                )}
                              </td>
                              <td className="px-1 py-1 text-center font-mono text-[11px] text-slate-600">
                                {planoLabel}
                              </td>
                              <td className="px-1 py-1">
                                <input
                                  type="number"
                                  step="0.01"
                                  min={0}
                                  value={round(custoMostrar, 2)}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const val = parseFloat(raw);
                                    updateItem((it) => ({
                                      ...it,
                                      acabamentos: it.acabamentos.map((itemAc) =>
                                        itemAc.id === ac.id
                                          ? {
                                              ...itemAc,
                                              custoManualOverride:
                                                raw === "" || !Number.isFinite(val)
                                                  ? null
                                                  : Math.max(0, val),
                                            }
                                          : itemAc,
                                      ),
                                    }));
                                  }}
                                  className={`h-6 w-full rounded-[2px] border px-1 text-right font-mono text-[11.5px] font-semibold outline-none focus:border-sky-700 ${
                                    ac.custoManualOverride !== null
                                      ? "border-sky-300 bg-sky-50 text-sky-900"
                                      : "border-slate-200 bg-white text-slate-900"
                                  }`}
                                />
                              </td>
                              <td className="px-1 py-1 text-center">
                                <button
                                  type="button"
                                  title="Remover acabamento"
                                  onClick={() =>
                                    updateItem((it) => ({
                                      ...it,
                                      acabamentos: it.acabamentos.filter((a) => a.id !== ac.id),
                                    }))
                                  }
                                  className="text-sm font-bold text-slate-400 hover:text-red-600"
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                        {activeItem.acabamentos.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-center text-xs text-slate-400">
                              Nenhum acabamento incluído ainda. Use o campo abaixo para abrir o painel
                              de acabamentos.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>

                    {/* CAMPO PARA ABRIR O PAINEL COMPLETO DE ACABAMENTOS */}
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={acabQuickSearch}
                          onChange={(e) => setAcabQuickSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setAcabPanelOpen(true);
                          }}
                          placeholder="Pesquisar acabamento (BOPP, Ilhós, Wire-o, Plotter, Router...)"
                          className="h-7 w-full rounded-[3px] border border-slate-300 bg-white pl-7 pr-2 text-xs text-slate-900 outline-none focus:border-sky-700"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setAcabPanelOpen(true)}
                        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[3px] border border-sky-700 bg-sky-600 px-2.5 text-xs font-semibold text-white hover:bg-sky-700"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Abrir painel de acabamentos ({catalog.finishes.filter((f) => f.ativo !== false).length})
                      </button>
                    </div>
                  </div>

                  {/* CÁLCULOS EXTRAS — GUILHOTINA */}
                  <div className="flex flex-col gap-2 rounded-[3px] border border-slate-200 bg-slate-50 p-2.5">
                    <div className="border-b border-slate-200 pb-1 text-[10.5px] font-bold uppercase text-slate-600">
                      Cálculos Extras — Guilhotina
                    </div>
                    <label className="flex cursor-pointer items-center justify-between text-[11.5px] text-slate-800">
                      <span>Corte de entrada (FORM → CORTE)</span>
                      <input
                        type="checkbox"
                        checked={chkCorteEntrada}
                        onChange={(e) =>
                          toggleGuilhotinaFlag("incluirCorteEntrada", e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-sky-700"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between text-[11.5px] text-slate-800">
                      <span>Refile final (Montagem)</span>
                      <input
                        type="checkbox"
                        checked={chkRefileFinal}
                        onChange={(e) => toggleGuilhotinaFlag("incluirRefileFinal", e.target.checked)}
                        className="h-3.5 w-3.5 accent-sky-700"
                      />
                    </label>
                    <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-1.5 text-[11px] text-slate-600">
                      <span>Tempo estimado:</span>
                      <strong className="font-mono text-slate-900">
                        {guilhotinaCalc?.tempoMin
                          ? `${formatNumberBR(guilhotinaCalc.tempoMin / 60, 2)} h (${Math.round(
                              guilhotinaCalc.tempoMin,
                            )} min)`
                          : "0,00 h (0 min)"}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ABA OUTROS MATERIAIS */}
            {rightTab === "out" && (
              <div className="min-h-[168px] p-2.5">
                <table className="w-full border-collapse border border-slate-200 text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-[10.5px] font-bold text-slate-700">
                      <th className="px-2 py-1 text-left">
                        Material avulso, faca especial ou terceirizado
                      </th>
                      <th className="w-20 px-2 py-1 text-right">Qtd</th>
                      <th className="w-24 px-2 py-1 text-right">Unit. (R$)</th>
                      <th className="w-24 px-2 py-1 text-right">Subtotal</th>
                      <th className="w-7"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeItem.insumosAvulsos.map((ins) => (
                      <tr key={ins.id} className="border-b border-slate-100">
                        <td className="px-1.5 py-1">
                          <input
                            type="text"
                            value={ins.nome}
                            onChange={(e) =>
                              updateItem((it) => ({
                                ...it,
                                insumosAvulsos: it.insumosAvulsos.map((x) =>
                                  x.id === ins.id ? { ...x, nome: e.target.value } : x,
                                ),
                              }))
                            }
                            className="h-6 w-full rounded border border-slate-200 px-1.5 text-xs outline-none focus:border-sky-700"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            min={0}
                            value={ins.quantidade}
                            onChange={(e) =>
                              updateItem((it) => ({
                                ...it,
                                insumosAvulsos: it.insumosAvulsos.map((x) =>
                                  x.id === ins.id
                                    ? { ...x, quantidade: Math.max(0, parseFloat(e.target.value) || 0) }
                                    : x,
                                ),
                              }))
                            }
                            className="h-6 w-full rounded border border-slate-200 px-1 text-right font-mono text-xs outline-none focus:border-sky-700"
                          />
                        </td>
                        <td className="px-1.5 py-1">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={ins.custoUnitario}
                            onChange={(e) =>
                              updateItem((it) => ({
                                ...it,
                                insumosAvulsos: it.insumosAvulsos.map((x) =>
                                  x.id === ins.id
                                    ? {
                                        ...x,
                                        custoUnitario: Math.max(0, parseFloat(e.target.value) || 0),
                                      }
                                    : x,
                                ),
                              }))
                            }
                            className="h-6 w-full rounded border border-slate-200 px-1 text-right font-mono text-xs outline-none focus:border-sky-700"
                          />
                        </td>
                        <td className="px-2 py-1 text-right font-mono font-semibold text-slate-900">
                          {formatBRL(ins.quantidade * ins.custoUnitario)}
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateItem((it) => ({
                                ...it,
                                insumosAvulsos: it.insumosAvulsos.filter((x) => x.id !== ins.id),
                              }))
                            }
                            className="font-bold text-slate-400 hover:text-red-600"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button
                  type="button"
                  onClick={() =>
                    updateItem((it) => ({
                      ...it,
                      insumosAvulsos: [
                        ...it.insumosAvulsos,
                        {
                          id: `ins-${Date.now()}`,
                          nome: "Insumo / Terceirizado",
                          quantidade: 1,
                          unidade: "un",
                          custoUnitario: 0,
                        },
                      ],
                    }))
                  }
                  className="mt-2 inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar material / terceirizado
                </button>
              </div>
            )}

            {/* ABA OBS / ENTREGA */}
            {rightTab === "obs" && (
              <div className="min-h-[168px] space-y-2.5 p-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Observações para a Proposta / WhatsApp
                  </label>
                  <textarea
                    rows={2}
                    value={draft.observacoesComerciais ?? ""}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, observacoesComerciais: e.target.value })
                    }
                    className="w-full rounded-[3px] border border-slate-300 bg-white p-2 text-xs text-slate-900 outline-none focus:border-sky-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Observações Internas da Ordem de Serviço (O.S.)
                  </label>
                  <textarea
                    rows={2}
                    value={draft.instrucoesTecnicasInternas ?? ""}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, instrucoesTecnicasInternas: e.target.value })
                    }
                    className="w-full rounded-[3px] border border-slate-300 bg-white p-2 text-xs text-slate-900 outline-none focus:border-sky-700"
                  />
                </div>
              </div>
            )}

            {/* ABA MEMÓRIA COMPLETA */}
            {rightTab === "mem" && (
              <div className="min-h-[168px] p-2.5">
                {podeVerCustos ? (
                  <>
                    <table className="w-full border-collapse border border-slate-200 text-xs">
                      <thead>
                        <tr className="border-b border-slate-300 bg-slate-100 text-[10.5px] font-bold text-slate-700">
                          <th className="px-2 py-1 text-left">
                            Memória de Cálculo (Motor ContCorte / RKW)
                          </th>
                          <th className="w-28 px-2 py-1 text-right">Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeItemCalc?.rkwRows.map((row, i) => (
                          <tr key={i} className="border-b border-slate-100">
                            <td className="px-2 py-1 text-slate-800">
                              <span className="font-semibold">{row.componente}:</span>{" "}
                              <span className="text-slate-500">{row.detalhe}</span>
                            </td>
                            <td className="px-2 py-1 text-right font-mono font-semibold text-slate-900">
                              {formatBRL(row.custo)}
                            </td>
                          </tr>
                        ))}
                        <tr className="border-b border-slate-200 bg-slate-50 font-bold">
                          <td className="px-2 py-1">Custo Total de Produção</td>
                          <td className="px-2 py-1 text-right font-mono">
                            {formatBRL(calc.custoTotal)}
                          </td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td className="px-2 py-1 text-slate-700">
                            Imposto ({formatNumberBR(calc.impostosAplicadosPct, 1)}%) + Comissão (
                            {formatNumberBR(calc.comissaoAplicadaPct, 1)}%) + Financeiro (
                            {formatNumberBR(calc.taxaPagamentoPct, 2)}%)
                          </td>
                          <td className="px-2 py-1 text-right font-mono text-slate-900">
                            {formatBRL(
                              (calc.valorFinalComTaxas *
                                (calc.impostosAplicadosPct +
                                  calc.comissaoAplicadaPct +
                                  calc.taxaPagamentoPct)) /
                                100,
                            )}
                          </td>
                        </tr>
                        <tr className="bg-sky-50 font-bold text-sky-800">
                          <td className="px-2 py-1">
                            Lucro Líquido Real (M.REAL {formatNumberBR(calc.margemRealSobreVendaPct, 2)}
                            %)
                          </td>
                          <td className="px-2 py-1 text-right font-mono">
                            {formatBRL(calc.lucroLiquidoReal)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={onOpenMemoria}
                        className="text-[11px] font-semibold text-sky-700 underline"
                      >
                        Abrir relatório completo da memória
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Seu perfil não tem permissão para visualizar custos internos.
                  </p>
                )}
              </div>
            )}

            {/* ABA CV / METALON */}
            {rightTab === "cv" && (() => {
              const metalonCfg = activePlano.metalonConfig ?? {
                enabled: false,
                perfilLarguraMm: 20,
                perfilAlturaMm: 20,
                profundidadeCm: 0,
                espacamentoVerticalMaxCm: 100,
                montantesOverride: null,
                custoPorBarra: 54,
                pesoPorMetroKg: 1.03,
                recuoPerimetralCm: 0,
              };
              const metalonRes = computarEstruturaMetalon(
                activePlano.larguraCm,
                activePlano.alturaCm,
                activeItem.quantidade,
                metalonCfg,
              );
              return (
                <div className="min-h-[168px] p-2.5">
                  <PainelEstruturaMetalon
                    larguraCm={activePlano.larguraCm}
                    alturaCm={activePlano.alturaCm}
                    quantidade={activeItem.quantidade}
                    config={metalonCfg}
                    resultado={metalonRes}
                    podeVerCustos={podeVerCustos}
                    onChangeConfig={(patch) =>
                      updatePlano(safePlanoIdx, (p) => ({
                        ...p,
                        metalonConfig: { ...metalonCfg, ...patch },
                      }))
                    }
                  />
                </div>
              );
            })()}

            {/* RODAPÉ DIREITO: NESTING 2D + COMPARADOR DE MÁQUINAS */}
            <div className="grid grid-cols-1 items-start gap-2.5 border-t border-slate-300 bg-slate-50 p-2.5 lg:grid-cols-[225px_1fr]">
              <div className="relative rounded-[3px] border border-slate-300 bg-white p-1.5 text-center">
                <button
                  type="button"
                  onClick={() => setNestingExpanded(true)}
                  title="Ampliar visualizador de aproveitamento"
                  className="absolute right-1.5 top-1.5 rounded border border-slate-200 bg-white p-0.5 text-slate-500 hover:border-sky-600 hover:text-sky-700"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
                <MiniNestingSvg plano={activePlanoCalc} />
              </div>

              <div>
                <div className="mb-1 text-[10.5px] font-bold uppercase text-slate-600">
                  Comparador de Máquinas (clique para trocar IMPRES)
                </div>
                <table className="w-full border-collapse border border-slate-200 bg-white text-[11.5px]">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-[10.5px] font-bold text-slate-700">
                      <th className="w-20 px-1.5 py-1 text-left">CORTE</th>
                      <th className="w-12 px-1.5 py-1 text-center">MONT</th>
                      <th className="px-1.5 py-1 text-left">MÁQUINA (IMPRES)</th>
                      <th className="w-20 px-1.5 py-1 text-right">CUSTO</th>
                      <th className="w-20 px-1.5 py-1 text-right">DIF.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activePlanoCalc?.comparadorMaquinas ?? []).map((row) => {
                      const dif = row.planCost - baseCompCusto;
                      const corteShort = row.formatLabel
                        .replace(/^Formato \d+\s*\(/i, "")
                        .replace(/\s*cm\)$/i, "")
                        .replace(/\s*x\s*/i, "×");
                      const montShort = row.nestingText.replace(/\s*pçs\/fl/i, "");
                      return (
                        <tr
                          key={row.maquinaCodigo}
                          onClick={() => handleChangeMachine(row.maquinaCodigo)}
                          className={`cursor-pointer border-b border-slate-100 ${
                            row.selected
                              ? "bg-sky-50 font-bold text-slate-900"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="px-1.5 py-1 font-mono text-[11px]">{corteShort}</td>
                          <td className="px-1.5 py-1 text-center font-mono text-[11px]">
                            {montShort}
                          </td>
                          <td className="px-1.5 py-1">{row.machineName}</td>
                          <td className="px-1.5 py-1 text-right font-mono">
                            {podeVerCustos ? formatBRL(row.planCost) : "—"}
                          </td>
                          <td
                            className={`px-1.5 py-1 text-right font-mono text-[11px] ${
                              row.selected
                                ? "text-slate-400"
                                : dif < 0
                                  ? "text-emerald-700"
                                  : "text-red-700"
                            }`}
                          >
                            {row.selected || !podeVerCustos
                              ? "—"
                              : `${dif < 0 ? "-" : "+"}${formatBRL(Math.abs(dif))}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* MODAL: PAINEL COMPLETO DE ACABAMENTOS */}
      <PainelAcabamentosModal
        open={acabPanelOpen}
        onClose={() => setAcabPanelOpen(false)}
        finishes={catalog.finishes}
        machines={catalog.machines}
        planos={activeItem.planos}
        initialSearch={acabQuickSearch}
        activePlanoId={activePlano.id}
        onInclude={(novoAcab) => {
          updateItem((it) => ({
            ...it,
            acabamentos: [...it.acabamentos, novoAcab],
          }));
          setAcabQuickSearch("");
        }}
      />

      {/* MODAL: VISUALIZADOR AMPLIADO DO NESTING 2D */}
      {nestingExpanded && activePlanoCalc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setNestingExpanded(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded border border-slate-300 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-300 bg-slate-900 px-4 py-2 text-white">
              <span className="text-xs font-semibold">
                Aproveitamento Técnico — {activePlano.nome}
              </span>
              <button
                type="button"
                onClick={() => setNestingExpanded(false)}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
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
