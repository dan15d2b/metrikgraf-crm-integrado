"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  Link2,
  MessageCircle,
  Package,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Stamp,
  Trash2,
  User,
  UserPlus,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  PainelEstruturaMetalon,
  computarEstruturaMetalon,
} from "@/components/metrikgraf/orcamentos/PainelEstruturaMetalon";
import { PainelVisualInterativo } from "@/components/metrikgraf/orcamentos/PainelVisualInterativo";
import { PainelTelemetriaGe } from "@/components/metrikgraf/orcamentos/PainelTelemetriaGe";
import { PillNav } from "@/components/metrikgraf/ui/MotionPrimitives";
import { NumericInput } from "@/components/metrikgraf/ui/NumericInput";
import { SearchableSelect } from "@/components/metrikgraf/ui/SearchableSelect";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  MACHINE_FAMILIES,
  SUBSTRATE_FAMILIES,
  getFinishCategoryLabel,
  resolveMachineFamily,
  resolveSubstrateFamily,
} from "@/lib/metrikgraf/catalog/categories";
import {
  filtrarMaquinasCompativeis,
  filtrarSubstratosCompativeis,
  resolverMotorOrcamento,
} from "@/lib/metrikgraf/orcamentos/compatibilidade";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import { formatBRL, formatNumberBR } from "@/lib/metrikgraf/format";
import {
  calcularOrcamentoCompleto,
  type CalculatedOrcamentoResult,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  CONDICAO_PAGAMENTO_OPTIONS,
  FORMAS_PAGAMENTO_OPTIONS,
  STATUS_ORCAMENTO_META,
  clientRecordToSnapshot,
  createBlankPlanoOrcamento,
  createFinishDraftFromCadastro,
  createInstalacaoFinishDraft,
  createOrcamentoItemFromProduto,
  formatCondicaoPagamentoTexto,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  CondicaoPagamentoTipo,
  FormaPagamentoOrcamento,
  OrcamentoItemDraft,
  OrcamentoPlanoDraft,
  OrcamentoStatus,
} from "@/lib/metrikgraf/validators/orcamentos";

type OpTabId = "materiais" | "matrizes" | "obs";

interface CrmContactSearchRow {
  id: string;
  name: string | null;
  display_name: string | null;
  email: string | null;
  phone_number: string | null;
  cpf_cnpj?: string | null;
}

const FORMA_LABELS: Record<FormaPagamentoOrcamento, string> = {
  Pix: "PIX",
  Dinheiro: "Dinheiro",
  CartaoDebito: "Débito",
  CartaoCredito: "Crédito",
  BoletoPJ: "Boleto / Faturado",
} as const;

const CONDICAO_LABELS: Record<CondicaoPagamentoTipo, string> = {
  a_vista: "À Vista (100% Integral)",
  sinal_50_50: "50% Entrada + 50% Entrega",
  faturado: "Faturado (Sem entrada)",
  entrada_personalizada: "Entrada Personalizada (%)",
  parcelado: "Parcelado (Cartão)",
} as const;

const SEMAFORO_META_TEXT = {
  indigo_saudavel: "Saudável",
  ambar_atencao: "Atenção",
  coral_abaixo_minimo: "Crítica",
} as const;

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
            gripperMm: 12,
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
    margemConfiguradaPct: 0,
    taxaPagamentoPct: 0,
    valorVendaAvista: total,
    valorCalculadoComTaxas: total,
    valorFinalComTaxas: total,
    valorParcela:
      draft.formaPagamento === "CartaoCredito" && draft.parcelasCredito > 1
        ? total / draft.parcelasCredito
        : total,
    exigeEntrada:
      draft.condicaoPagamento === "sinal_50_50" ||
      draft.condicaoPagamento === "entrada_personalizada",
    valorEntrada:
      draft.condicaoPagamento === "sinal_50_50"
        ? total * 0.5
        : draft.condicaoPagamento === "entrada_personalizada"
          ? total * ((draft.entradaPct || 30) / 100)
          : 0,
    valorSaldo:
      draft.condicaoPagamento === "sinal_50_50"
        ? total * 0.5
        : draft.condicaoPagamento === "entrada_personalizada"
          ? total * (1 - (draft.entradaPct || 30) / 100)
          : total,
    lucroLiquidoReal: 0,
    margemRealSobreVendaPct: 0,
    semaforoMargem: draft.semaforoMargem ?? "indigo_saudavel",
    hasTotalManualOverride: false,
    overridesDetectados: [],
  };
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
  savingContact = false,
  generatingProposal = false,
  sendingWhatsApp = false,
  whatsAppSyncInfo = null,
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
  const t = useT();
  const locale = useTagDeIdioma();
  const [clientExpanded, setClientExpanded] = useState(
    Boolean(draft.isNew || !draft.cliente.nomeRazao),
  );
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [activePlanoIdx, setActivePlanoIdx] = useState(0);
  const [opTab, setOpTab] = useState<OpTabId>("obs");
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [hoverMachineName, setHoverMachineName] = useState<string | null>(null);
  const [comparadorOpen, setComparadorOpen] = useState(false);
  const [showAllComparator, setShowAllComparator] = useState(false);

  const [editingManualSubstrato, setEditingManualSubstrato] = useState(false);
  const [editingManualRkw, setEditingManualRkw] = useState(false);
  const [editingManualFinishId, setEditingManualFinishId] = useState<string | null>(null);

  const [crmSearchQ, setCrmSearchQ] = useState("");
  const [crmResults, setCrmResults] = useState<CrmContactSearchRow[]>([]);
  const [searchingCrm, setSearchingCrm] = useState(false);

  const [serverCalc, setServerCalc] = useState<CalculatedOrcamentoResult | null>(null);
  const [calculatingServer, setCalculatingServer] = useState(false);
  const onCalculatedChangeRef = useRef(onCalculatedChange);

  useEffect(() => {
    onCalculatedChangeRef.current = onCalculatedChange;
  }, [onCalculatedChange]);

  // Atalhos de teclado estilo GE4 (F2 Gravar | F5 Memória de Cálculo | F8 Outros Materiais | F9 Obs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        onSave?.();
      } else if (e.key === "F5") {
        e.preventDefault();
        onOpenMemoria?.();
      } else if (e.key === "F8" && podeVerCustos) {
        e.preventDefault();
        setExtrasOpen(true);
        setOpTab("materiais");
      } else if (e.key === "F9") {
        e.preventDefault();
        setExtrasOpen(true);
        setOpTab("obs");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSave, onOpenMemoria, podeVerCustos]);

  const safeItemIdx = Math.min(activeItemIdx, Math.max(0, draft.itens.length - 1));
  const activeItem = draft.itens[safeItemIdx]!;
  const safePlanoIdx = Math.min(activePlanoIdx, Math.max(0, activeItem.planos.length - 1));
  const activePlano = activeItem.planos[safePlanoIdx]!;

  const localCalculado = useMemo(
    () => (podeVerCustos ? calcularOrcamentoCompleto(draft, catalog, configFinanceira) : null),
    [podeVerCustos, draft, catalog, configFinanceira],
  );

  // Para agent/viewer (!podeVerCustos), o servidor calcula preços finais de venda e imposição
  // sem jamais devolver custos RKW, lucros ou % de margem para o browser.
  useEffect(() => {
    if (podeVerCustos) {
      if (localCalculado) onCalculatedChangeRef.current?.(localCalculado);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setCalculatingServer(true);
      apiClient
        .post<{ data: { calculated?: CalculatedOrcamentoResult } }>(
          "/api/v1/mg/orcamentos/calcular",
          draft,
        )
        .then((res) => {
          const calcRes = res?.data?.calculated;
          if (!cancelled && calcRes) {
            setServerCalc(calcRes);
            onCalculatedChangeRef.current?.(calcRes);
          }
        })
        .catch(() => {
          // Mantém última resposta válida ou fallback sem spammar toast durante digitação rápida
        })
        .finally(() => {
          if (!cancelled) setCalculatingServer(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [podeVerCustos, draft, localCalculado]);

  // Autocomplete sob demanda na rota oficial de Contatos do CRM (?search=)
  useEffect(() => {
    const q = crmSearchQ.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setSearchingCrm(true);
      apiClient
        .get<{ data: CrmContactSearchRow[] }>(
          `/api/v1/contacts?search=${encodeURIComponent(q)}&limit=8`,
        )
        .then((res) => {
          if (!cancelled) {
            const rows = res?.data;
            setCrmResults(Array.isArray(rows) ? rows : []);
          }
        })
        .catch(() => {
          if (!cancelled) setCrmResults([]);
        })
        .finally(() => {
          if (!cancelled) setCalculatingCrmEnd();
        });
    }, 220);

    function setCalculatingCrmEnd() {
      setSearchingCrm(false);
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [crmSearchQ]);

  const fallbackCalc = useMemo(() => buildFallbackCalculated(draft), [draft]);
  const calculado = podeVerCustos ? (localCalculado ?? fallbackCalc) : (serverCalc ?? fallbackCalc);

  const activeCalcItem = calculado.itens[safeItemIdx] ?? calculado.itens[0];
  const activeCalcPlano = activeCalcItem?.planos[safePlanoIdx] ?? activeCalcItem?.planos[0];

  const activeProdutoTipo = useMemo(
    () => tiposOrcamento.find((p) => p.id === activeItem.tipoOrcamentoId) ?? null,
    [tiposOrcamento, activeItem.tipoOrcamentoId],
  );

  const activeRegraMotor = useMemo(
    () =>
      resolverMotorOrcamento({
        motorExplicito:
          (activeProdutoTipo as unknown as { motor_calculo?: string } | null)?.motor_calculo ?? null,
        categoria:
          (activeProdutoTipo as unknown as { categoria?: string } | null)?.categoria ?? null,
        nomeProduto: activeProdutoTipo?.nome ?? null,
        tituloServico: activeItem.tituloServico,
      }),
    [activeProdutoTipo, activeItem.tituloServico],
  );

  const compatibleSubstrates = useMemo(
    () => filtrarSubstratosCompativeis(catalog.substrates, activeRegraMotor),
    [catalog.substrates, activeRegraMotor],
  );

  const substrateGroups = useMemo(
    () => buildSubstrateProfileGroups(compatibleSubstrates),
    [compatibleSubstrates],
  );

  const activeSubResolution = useMemo(() => {
    const codeRes = findProfileForSubstrateCode(substrateGroups, activePlano.substratoCodigo);
    const group =
      (activePlano.substratoPerfilKey
        ? substrateGroups.find((g) => g.profileKey === activePlano.substratoPerfilKey)
        : undefined) ?? codeRes.group ?? substrateGroups[0] ?? null;

    const spec =
      activePlano.substratoEspecificacao &&
      group?.especificacoes.includes(activePlano.substratoEspecificacao)
        ? activePlano.substratoEspecificacao
        : (codeRes.candidate?.especificacao ?? group?.especificacoes[0] ?? null);

    const formatsForSpec = group
      ? group.candidates.filter((c) => !spec || c.especificacao === spec)
      : [];

    return { group, spec, formatsForSpec };
  }, [
    substrateGroups,
    activePlano.substratoCodigo,
    activePlano.substratoPerfilKey,
    activePlano.substratoEspecificacao,
  ]);

  const updateItemAt = (
    index: number,
    updater: (prev: OrcamentoItemDraft) => OrcamentoItemDraft,
  ) => {
    onChangeDraft({
      ...draft,
      itens: draft.itens.map((it, idx) => (idx === index ? updater(it) : it)),
    });
  };

  const updateActivePlano = (patch: Partial<OrcamentoPlanoDraft>) => {
    updateItemAt(safeItemIdx, (item) => ({
      ...item,
      planos: item.planos.map((pl, pIdx) => (pIdx === safePlanoIdx ? { ...pl, ...patch } : pl)),
    }));
  };

  const handleSelectClient = (cliId: string) => {
    if (!cliId) return;
    const found = clientes.find((c) => c.id === cliId);
    if (!found) return;
    onChangeDraft({
      ...draft,
      contactId: found.id,
      cliente: clientRecordToSnapshot(found),
    });
  };

  const handleBindSearchedContact = (c: CrmContactSearchRow) => {
    const displayName = (c.display_name || c.name || "").trim();
    const doc = c.cpf_cnpj ? c.cpf_cnpj : draft.cliente.cpfCnpj;
    onChangeDraft({
      ...draft,
      contactId: c.id,
      cliente: {
        ...draft.cliente,
        clienteId: c.id,
        nomeRazao: displayName || draft.cliente.nomeRazao,
        solicitanteNome: c.name ?? displayName ?? draft.cliente.solicitanteNome,
        telefoneSolicitante: c.phone_number || draft.cliente.telefoneSolicitante,
        email: c.email ?? draft.cliente.email,
        cpfCnpj: doc ?? null,
      },
    });
    setCrmSearchQ("");
    setCrmResults([]);
    toast.success(t("Contato do CRM vinculado ao orçamento."));
  };

  const handleUnlinkContact = () => {
    onChangeDraft({
      ...draft,
      contactId: null,
      cliente: {
        ...draft.cliente,
        clienteId: null,
      },
    });
    toast.info(t("Vínculo com contato removido (modo digitável na hora)."));
  };

  const handleApplyTipoOrcamento = (produtoId: string) => {
    if (!produtoId) return;
    const prod = tiposOrcamento.find((p) => p.id === produtoId);
    if (!prod) return;
    const templateItem = createOrcamentoItemFromProduto(prod, catalog, safeItemIdx + 1);
    updateItemAt(safeItemIdx, (curr) => ({
      ...templateItem,
      id: curr.id,
      quantidade: curr.quantidade > 0 ? curr.quantidade : templateItem.quantidade,
    }));
    setActivePlanoIdx(0);
    toast.success(t("Modelo do produto carregado no item ativo."));
  };

  const handleAddItem = () => {
    const newItem = createOrcamentoItemFromProduto(
      tiposOrcamento[0] ?? null,
      catalog,
      draft.itens.length + 1,
    );
    onChangeDraft({
      ...draft,
      itens: [...draft.itens, newItem],
    });
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
  };

  const handleDuplicateItem = (index: number) => {
    const src = draft.itens[index];
    if (!src) return;
    const clone: OrcamentoItemDraft = {
      ...structuredClone(src),
      id: `itm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tituloServico: `${src.tituloServico} (${t("Cópia")})`,
    };
    onChangeDraft({
      ...draft,
      itens: [...draft.itens, clone],
    });
    setActiveItemIdx(draft.itens.length);
    setActivePlanoIdx(0);
  };

  const handleRemoveItem = (index: number) => {
    if (draft.itens.length <= 1) {
      toast.warning(t("O orçamento precisa ter pelo menos 1 item."));
      return;
    }
    const next = draft.itens.filter((_, i) => i !== index);
    onChangeDraft({ ...draft, itens: next });
    setActiveItemIdx(Math.max(0, index - 1));
    setActivePlanoIdx(0);
  };

  const handleAddPlano = () => {
    const nextIdx = activeItem.planos.length + 1;
    const blank = createBlankPlanoOrcamento({
      nome: `${t("Plano")} #${nextIdx}`,
      substratoPerfilKey: activePlano.substratoPerfilKey,
      substratoEspecificacao: activePlano.substratoEspecificacao,
      substratoFormatoModo: activePlano.substratoFormatoModo ?? "auto_melhor",
      substratoCodigo: activePlano.substratoCodigo,
      substratoNome: activePlano.substratoNome,
      maquinaCodigo: activePlano.maquinaCodigo,
      maquinaNome: activePlano.maquinaNome,
    });
    updateItemAt(safeItemIdx, (item) => ({
      ...item,
      planos: [...item.planos, blank],
    }));
    setActivePlanoIdx(activeItem.planos.length);
  };

  const handleRemovePlano = (pIdx: number) => {
    if (activeItem.planos.length <= 1) {
      toast.warning(t("O item precisa ter pelo menos 1 plano de produção."));
      return;
    }
    updateItemAt(safeItemIdx, (item) => ({
      ...item,
      planos: item.planos.filter((_, idx) => idx !== pIdx),
    }));
    setActivePlanoIdx(Math.max(0, pIdx - 1));
  };

  const applySubstrateGroupSelection = (profileKey: string, specOverride?: string | null) => {
    const grp = substrateGroups.find((g) => g.profileKey === profileKey);
    if (!grp) return;
    const nextSpec =
      specOverride && grp.especificacoes.includes(specOverride)
        ? specOverride
        : (grp.especificacoes[0] ?? null);
    const matchingCand =
      grp.candidates.find((c) => !nextSpec || c.especificacao === nextSpec) ?? grp.candidates[0];
    const isChapa = grp.formatoTipo === "chapa";
    const isAcm = isChapa && grp.profileName.toLowerCase().includes("acm");

    updateActivePlano({
      substratoPerfilKey: grp.profileKey,
      substratoEspecificacao: nextSpec,
      substratoFormatoModo: "auto_melhor",
      substratoCodigo: matchingCand?.key ?? null,
      substratoNome: matchingCand?.substrate.nome ?? grp.profileName,
      custoUnitarioSubstratoOverride: null,
      chapaConfig: isChapa
        ? activePlano.chapaConfig ?? {
            tipoServico: isAcm ? "bandeja_acm" : "chapa_plana",
            fatiamentoModo: "automatico",
            colunasManuais: 1,
            linhasManuais: 1,
            dobraUniforme: true,
            dobraSuperiorCm: isAcm ? 3.5 : 0,
            dobraInferiorCm: isAcm ? 3.5 : 0,
            dobraEsquerdaCm: isAcm ? 3.5 : 0,
            dobraDireitaCm: isAcm ? 3.5 : 0,
            retornoDobraCm: 0,
            juntaDilatacaoCm: isAcm ? 1 : 0,
            profundidadeTotemCm: 25,
            facesTotem: 2,
            diametroFresaMm: 6,
            distanciaEntrePecasMm: 10,
            margemBordaChapaMm: 15,
          }
        : undefined,
    });
  };

  const handleSelectFormatoSubstrato = (val: string) => {
    if (val === "__auto__") {
      updateActivePlano({ substratoFormatoModo: "auto_melhor" });
      return;
    }
    const cand = activeSubResolution.formatsForSpec.find((c) => c.key === val);
    updateActivePlano({
      substratoFormatoModo: "especifico",
      substratoCodigo: val,
      substratoNome: cand?.substrate.nome ?? activePlano.substratoNome,
    });
  };

  const handleSelectMachine = (codigo: string) => {
    if (!codigo) {
      updateActivePlano({
        maquinaCodigo: null,
        maquinaNome: null,
        custoHoraRkwOverride: null,
        perfilVelocidadeId: null,
        perfilVelocidadeLabel: null,
        velocidadeNominalOverride: null,
        tempoAcertoMinOverride: null,
      });
      return;
    }
    const found = catalog.machines.find(
      (m) => m.preset_origem_codigo === codigo || m.id === codigo,
    );
    const defaultProfile =
      found?.perfis_velocidade_json?.find((p) => p.padrao) ?? found?.perfis_velocidade_json?.[0];
    updateActivePlano({
      maquinaCodigo: codigo,
      maquinaNome: found?.nome ?? codigo,
      custoHoraRkwOverride: null,
      perfilVelocidadeId: defaultProfile?.id ?? null,
      perfilVelocidadeLabel: defaultProfile?.label ?? null,
      velocidadeNominalOverride: null,
      tempoAcertoMinOverride: null,
    });
  };

  const handleSendWhatsApp = () => {
    if (onSendWhatsApp) {
      onSendWhatsApp();
      return;
    }
    toast.info(t("Salve ou informe o nome do cliente antes de enviar pelo WhatsApp."));
  };

  const updatePaymentSelection = (next: {
    formaPagamento?: FormaPagamentoOrcamento;
    condicaoPagamento?: CondicaoPagamentoTipo;
    entradaPct?: number;
    prazoFaturamentoDias?: number;
    parcelasCredito?: number;
  }) => {
    const forma = next.formaPagamento ?? draft.formaPagamento;
    let cond = next.condicaoPagamento ?? draft.condicaoPagamento ?? "a_vista";

    if (next.formaPagamento && !next.condicaoPagamento) {
      if (forma === "BoletoPJ") cond = "faturado";
      else if (forma === "CartaoCredito") cond = "parcelado";
      else if (cond === "faturado" || cond === "parcelado") cond = "a_vista";
    }

    const entradaPct =
      next.entradaPct !== undefined
        ? next.entradaPct
        : cond === "sinal_50_50"
          ? 50
          : cond === "entrada_personalizada"
            ? Math.max(10, draft.entradaPct || 30)
            : 0;
    const prazoDias = next.prazoFaturamentoDias ?? draft.prazoFaturamentoDias ?? 30;
    const parcelas = next.parcelasCredito ?? draft.parcelasCredito ?? 1;

    const texto = formatCondicaoPagamentoTexto({
      formaPagamento: forma,
      condicaoPagamento: cond,
      entradaPct,
      prazoFaturamentoDias: prazoDias,
      parcelasCredito: parcelas,
    });

    onChangeDraft({
      ...draft,
      formaPagamento: forma,
      condicaoPagamento: cond,
      entradaPct,
      prazoFaturamentoDias: prazoDias,
      parcelasCredito: parcelas,
      condicaoPagamentoTexto: texto,
    });
  };

  const clientOptions = useMemo(
    () =>
      clientes
        .filter((c) => c.ativo)
        .map((c) => ({
          value: c.id,
          label: c.nome_razao,
          group: t("Contatos do CRM"),
          subtitle: c.solicitante_nome ?? undefined,
          rightText: c.telefone_solicitante,
          searchText: `${c.cpf_cnpj ?? ""} ${c.nome_fantasia ?? ""}`,
        })),
    [clientes, t],
  );

  const tipoOptions = useMemo(
    () =>
      tiposOrcamento
        .filter((tp) => tp.ativo)
        .map((tp) => ({
          value: tp.id,
          label: tp.nome,
          rightText:
            podeVerCustos && tp.margem_padrao_pct !== null && tp.margem_padrao_pct !== undefined
              ? `${formatNumberBR(tp.margem_padrao_pct, 0, 1)}%`
              : undefined,
        })),
    [tiposOrcamento, podeVerCustos],
  );

  const substrateProfileOptions = useMemo(() => {
    const familyLabelById = new Map(SUBSTRATE_FAMILIES.map((f) => [f.id, f.label]));
    return substrateGroups.map((g) => ({
      value: g.profileKey,
      label: g.profileName,
      group: familyLabelById.get(resolveSubstrateFamily(g.categoria)) ?? t("Outros"),
      rightText: `${g.especificacoes.length} var.`,
    }));
  }, [substrateGroups, t]);

  const machineOptions = useMemo(() => {
    const familyLabelById = new Map(MACHINE_FAMILIES.map((f) => [f.id, f.label]));
    const activeMachines = catalog.machines.filter((m) => m.ativo);
    const compatible = filtrarMaquinasCompativeis(
      activeMachines,
      activeRegraMotor,
      activeCalcPlano?.substratoTipo ?? null,
    );
    return compatible.map((m) => ({
      value: m.preset_origem_codigo || m.id,
      label: m.nome,
      group: familyLabelById.get(resolveMachineFamily(m.categoria)) ?? t("Outros"),
      rightText: podeVerCustos ? `${formatBRL(m.custo_hora_rkw_efetivo ?? 0)}/h` : undefined,
    }));
  }, [catalog.machines, activeRegraMotor, activeCalcPlano?.substratoTipo, podeVerCustos, t]);

  const finishOptions = useMemo(
    () =>
      catalog.finishes
        .filter((f) => f.ativo)
        .map((f) => ({
          value: f.preset_origem_codigo || f.id,
          label: f.nome,
          group: getFinishCategoryLabel(f.categoria),
          rightText: podeVerCustos
            ? `${formatBRL(f.custo_insumo_unitario ?? 0)}/${f.unidade_calculo}`
            : f.unidade_calculo,
        })),
    [catalog.finishes, podeVerCustos],
  );

  const semaphoreColor =
    calculado.semaforoMargem === "coral_abaixo_minimo"
      ? {
          bg: "var(--crm-coral-soft)",
          text: "var(--crm-coral-fg)",
          dot: "#EF4444",
          label: t(SEMAFORO_META_TEXT.coral_abaixo_minimo),
        }
      : calculado.semaforoMargem === "ambar_atencao"
        ? {
            bg: "var(--crm-amber-soft)",
            text: "var(--crm-amber-fg)",
            dot: "#F59E0B",
            label: t(SEMAFORO_META_TEXT.ambar_atencao),
          }
        : {
            bg: "var(--crm-accent-soft)",
            text: "var(--crm-accent)",
            dot: "var(--crm-accent)",
            label: t(SEMAFORO_META_TEXT.indigo_saudavel),
          };

  const compRows = activeCalcPlano?.comparadorMaquinas ?? [];
  const visibleCompRows = showAllComparator ? compRows : compRows.slice(0, 5);

  const visibleOpTab: OpTabId =
    !podeVerCustos && (opTab === "materiais" || opTab === "matrizes")
      ? "obs"
      : opTab;

  return (
    <div className="mx-auto w-full max-w-[1780px] px-2 sm:px-4 md:px-6 space-y-4 pb-6">
      {/* Barra Superior do Editor */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:opacity-85"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface-muted)",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("Voltar")}
          </button>

          <span
            className="rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold"
            style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
          >
            {draft.isNew ? t("Novo Orçamento") : `#${draft.codigoExibicao}`}
          </span>

          <select
            value={draft.status}
            onChange={(e) =>
              onChangeDraft({ ...draft, status: e.target.value as OrcamentoStatus })
            }
            className="h-8 rounded-lg border px-2 text-xs font-bold outline-none"
            style={{
              backgroundColor: STATUS_ORCAMENTO_META[draft.status]?.bg ?? "var(--crm-surface-muted)",
              color: STATUS_ORCAMENTO_META[draft.status]?.color ?? "var(--crm-text)",
              borderColor: "var(--crm-border-strong)",
            }}
          >
            <option value="rascunho">{t("Rascunho")}</option>
            <option value="enviado">{t("Enviado ao Cliente")}</option>
            <option value="aprovado">{t("Aprovado")}</option>
            <option value="recusado">{t("Recusado")}</option>
            <option value="convertido_os">{t("Convertido O.S.")}</option>
          </select>

          {podeVerCustos && calculado.overridesDetectados.length > 0 && (
            <button
              type="button"
              onClick={onOpenMemoria}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
              style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
            >
              <AlertTriangle className="h-3 w-3" />
              {calculado.overridesDetectados.length} {t("Override(s)")}
            </button>
          )}

          {(draft.enviadoWhatsappEm || whatsAppSyncInfo?.enviadoEm) && (
            <span
              data-testid="whatsapp-enviado-badge"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              <CheckCircle2 className="h-3 w-3" />
              {t("Enviado no WhatsApp em")}{" "}
              {new Date(
                whatsAppSyncInfo?.enviadoEm ?? draft.enviadoWhatsappEm ?? "",
              ).toLocaleDateString(locale)}
            </span>
          )}

          {whatsAppSyncInfo?.simulado && (
            <span
              data-testid="whatsapp-simulado-badge"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
              style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
            >
              {t("Envio Simulado (Dev)")}
            </span>
          )}

          {whatsAppSyncInfo?.avancouEtapa && (
            <span
              data-testid="whatsapp-etapa-badge"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              {t("Card avançou para Acompanhar Proposta")}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span style={{ color: "var(--crm-text-subtle)" }}>{t("Val.:")}</span>
            <NumericInput
              integer
              min={1}
              max={365}
              value={draft.validadeDias}
              onValueChange={(validadeDias) => onChangeDraft({ ...draft, validadeDias })}
              className="h-8 w-12 rounded-lg border px-1.5 text-center text-xs font-bold outline-none"
              style={{
                backgroundColor: "var(--crm-surface-muted)",
                borderColor: "var(--crm-border-strong)",
              }}
            />
            <span className="text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
              d
            </span>
          </div>

          <input
            type="text"
            value={draft.vendedorNome}
            onChange={(e) => onChangeDraft({ ...draft, vendedorNome: e.target.value })}
            placeholder={t("Atendimento...")}
            title={t("Atendimento / Vendedor")}
            className="h-8 w-32 rounded-lg border px-2 text-xs font-semibold outline-none"
            style={{
              backgroundColor: "var(--crm-surface-muted)",
              borderColor: "var(--crm-border-strong)",
            }}
          />

          <button
            type="button"
            onClick={onOpenPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-85"
            style={{
              borderColor: "var(--crm-accent)",
              backgroundColor: "var(--crm-accent-soft)",
              color: "var(--crm-accent)",
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            {t("PDF A4")}
          </button>

          {!draft.isNew && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave(true)}
              title={t("Salva nova revisão (.02, .03...)")}
              className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:opacity-85"
              style={{
                borderColor: "var(--crm-border-strong)",
                backgroundColor: "var(--crm-surface)",
              }}
            >
              {t("Nova Rev.")}
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-90"
            style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? t("Gravando...") : t("Gravar")}
          </button>

          <button
            type="button"
            disabled={saving || generatingProposal}
            onClick={onGenerateProposal}
            data-testid="gerar-proposta-btn"
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-85"
            style={{
              borderColor: "var(--crm-accent)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-accent)",
            }}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            {generatingProposal
              ? t("Gerando Proposta...")
              : draft.proposalId
                ? t("Atualizar Proposta Comercial")
                : t("Gerar Proposta Comercial")}
          </button>

          {draft.proposalId && (
            <Link
              href={`/app/proposals/${draft.proposalId}`}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold underline"
              style={{ color: "var(--crm-accent)" }}
            >
              {t("Abrir Proposta")}
            </Link>
          )}

          <button
            type="button"
            disabled={saving || sendingWhatsApp}
            onClick={handleSendWhatsApp}
            data-testid="enviar-whatsapp-btn"
            title={t("Enviar orçamento pelo WhatsApp oficial e avançar negócio para Acompanhar Proposta")}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-85 disabled:opacity-50"
            style={{
              borderColor: "var(--crm-border-strong)",
              backgroundColor: "var(--crm-surface)",
              color: "var(--crm-text)",
            }}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            {sendingWhatsApp ? t("Enviando WhatsApp...") : t("Enviar via WhatsApp")}
          </button>
        </div>
      </div>

      {/* BLOCO CLIENTE & SOLICITANTE (DIGITÁVEL NA HORA + AUTOCOMPLETE CRM OPCIONAL) */}
      <section
        className="rounded-2xl border shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setClientExpanded((v) => !v)}
            className="flex flex-wrap items-center gap-2 text-left"
          >
            <User className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <span className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--crm-text-muted)" }}>
              {t("Cliente & Solicitante")}
            </span>
            <span className="text-xs font-bold">
              {draft.cliente.nomeRazao || t("(Digite o nome do cliente)")}
            </span>
            {draft.cliente.telefoneSolicitante && (
              <span className="text-xs font-semibold" style={{ color: "var(--crm-accent)" }}>
                • {draft.cliente.telefoneSolicitante}
              </span>
            )}
            {draft.contactId ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
              >
                <Link2 className="h-3 w-3" /> {t("Contato CRM")}
              </span>
            ) : (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-subtle)" }}
              >
                {t("Cliente Avulso")}
              </span>
            )}
            {clientExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          <div className="flex items-center gap-2">
            {draft.contactId ? (
              <button
                type="button"
                onClick={handleUnlinkContact}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-85"
                style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-muted)" }}
              >
                {t("Desvincular contato")}
              </button>
            ) : (
              <button
                type="button"
                disabled={savingContact || draft.cliente.nomeRazao.trim().length < 2}
                onClick={onSaveAsContact}
                data-testid="salvar-como-contato-btn"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition hover:opacity-85 disabled:opacity-50"
                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {savingContact ? t("Salvando contato...") : t("Salvar como contato")}
              </button>
            )}
          </div>
        </div>

        {clientExpanded && (
          <div
            className="grid grid-cols-1 gap-3 border-t px-4 py-3 text-xs md:grid-cols-12"
            style={{ borderColor: "var(--crm-border)" }}
          >
            {/* Nome do cliente digitável diretamente na hora */}
            <div className="md:col-span-4">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Nome do cliente")} *
              </label>
              <input
                type="text"
                value={draft.cliente.nomeRazao}
                placeholder={t("Digite o nome do cliente na hora...")}
                data-testid="cliente-nome-input"
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, nomeRazao: e.target.value },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs font-semibold outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("WhatsApp / Telefone")}
              </label>
              <input
                type="text"
                value={draft.cliente.telefoneSolicitante}
                placeholder="(61) 99999-0000"
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, telefoneSolicitante: e.target.value },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs tabular-nums outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border-strong)",
                }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("CPF / CNPJ")}
              </label>
              <input
                type="text"
                value={draft.cliente.cpfCnpj ?? ""}
                placeholder={t("Opcional")}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, cpfCnpj: e.target.value || null },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs tabular-nums outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                }}
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Buscar Contato no CRM (Opcional)")}
              </label>
              <div className="relative">
                <div
                  className="flex h-10 items-center gap-1.5 rounded-lg border px-2.5"
                  style={{
                    backgroundColor: "var(--crm-surface-muted)",
                    borderColor: "var(--crm-border)",
                  }}
                >
                  <Search className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--crm-text-subtle)" }} />
                  <input
                    type="text"
                    value={crmSearchQ}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCrmSearchQ(val);
                      if (val.trim().length < 2) setCrmResults([]);
                    }}
                    placeholder={t("Digite 2+ letras para buscar contato...")}
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
                {(crmResults.length > 0 || searchingCrm) && crmSearchQ.trim().length >= 2 && (
                  <div
                    className="absolute left-0 right-0 top-11 z-30 max-h-48 overflow-y-auto rounded-xl border p-1 shadow-lg"
                    style={{
                      backgroundColor: "var(--crm-surface)",
                      borderColor: "var(--crm-border-strong)",
                    }}
                  >
                    {searchingCrm && crmResults.length === 0 ? (
                      <div className="px-3 py-2 text-[11px]" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Buscando contatos...")}
                      </div>
                    ) : (
                      crmResults.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleBindSearchedContact(c)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-[var(--crm-surface-muted)]"
                        >
                          <span className="truncate font-semibold">
                            {c.display_name || c.name || t("Contato")}
                          </span>
                          <span className="ml-2 shrink-0 text-[10.5px] tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                            {c.phone_number || c.email || ""}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Selecionar da Lista CRM")}
              </label>
              <SearchableSelect
                value={draft.contactId ?? ""}
                onChange={handleSelectClient}
                placeholder={t("Selecionar contato...")}
                searchPlaceholder={t("Filtrar contatos...")}
                options={clientOptions}
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("E-mail")}
              </label>
              <input
                type="email"
                value={draft.cliente.email ?? ""}
                placeholder={t("Opcional")}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, email: e.target.value || null },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Solicitante")}
              </label>
              <input
                type="text"
                value={draft.cliente.solicitanteNome ?? ""}
                placeholder={t("Quem aprova")}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, solicitanteNome: e.target.value || null },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                }}
              />
            </div>

            <div className="md:col-span-4">
              <label className="mb-1 block text-[10.5px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Endereço Completo")}
              </label>
              <input
                type="text"
                value={draft.cliente.enderecoCompleto ?? ""}
                placeholder={t("Opcional")}
                onChange={(e) =>
                  onChangeDraft({
                    ...draft,
                    cliente: { ...draft.cliente, enderecoCompleto: e.target.value || null },
                  })
                }
                className="h-10 w-full rounded-lg border px-3 text-xs outline-none"
                style={{
                  backgroundColor: "var(--crm-surface-muted)",
                  borderColor: "var(--crm-border)",
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* BLOCO DE ITENS + PLANO + PREVIEW SVG */}
      <section
        className="space-y-3.5 rounded-2xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          style={{ borderColor: "var(--crm-border)" }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {draft.itens.map((it, idx) => {
              const active = idx === safeItemIdx;
              const itCalc = calculado.itens[idx];
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setActiveItemIdx(idx);
                    setActivePlanoIdx(0);
                  }}
                  className="flex flex-col items-start rounded-xl border px-3 py-1.5 text-left transition"
                  style={{
                    backgroundColor: active ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                    borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                  }}
                >
                  <span
                    className="text-[11px] font-extrabold"
                    style={{ color: active ? "var(--crm-accent)" : "var(--crm-text)" }}
                  >
                    {t("Item")} {String(idx + 1).padStart(2, "0")} •{" "}
                    {formatBRL(itCalc?.valorVendaItemComTaxas ?? 0)}
                  </span>
                  <span className="max-w-[180px] truncate text-[10px]" style={{ color: "var(--crm-text-muted)" }}>
                    {it.tituloServico} ({it.quantidade} {it.unidadeComercial})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleDuplicateItem(safeItemIdx)}
              title={t("Duplicar Item Ativo")}
              className="rounded-xl border p-2 transition hover:opacity-85"
              style={{ borderColor: "var(--crm-border)" }}
            >
              <Copy className="h-3.5 w-3.5" style={{ color: "var(--crm-text-muted)" }} />
            </button>
            {draft.itens.length > 1 && (
              <button
                type="button"
                onClick={() => handleRemoveItem(safeItemIdx)}
                title={t("Remover Item Ativo")}
                className="rounded-xl border p-2 transition hover:opacity-85"
                style={{ borderColor: "var(--crm-border)" }}
              >
                <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--crm-coral-fg)" }} />
              </button>
            )}
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold shadow-xs"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Adicionar Item")}
            </button>
          </div>
        </div>

        {/* Comando do Item Ativo */}
        <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-12">
          <div className="col-span-1 sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Quantidade")}
            </label>
            <NumericInput
              min={1}
              value={activeItem.quantidade}
              onValueChange={(quantidade) =>
                updateItemAt(safeItemIdx, (it) => ({ ...it, quantidade: Math.max(1, quantidade) }))
              }
              className="h-10 w-full rounded-lg border px-3 text-sm font-extrabold tabular-nums outline-none"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Unid.")}
            </label>
            <select
              value={activeItem.unidadeComercial}
              onChange={(e) =>
                updateItemAt(safeItemIdx, (it) => ({ ...it, unidadeComercial: e.target.value }))
              }
              className="h-10 w-full rounded-lg border px-2.5 text-sm font-semibold outline-none"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            >
              <option value="Un">Un</option>
              <option value="Conj">{t("Conj")}</option>
              <option value="Bl">{t("Bloco")}</option>
              <option value="Kit">{t("Kit")}</option>
              <option value="m²">m²</option>
            </select>
          </div>

          <div className="col-span-2 sm:col-span-5">
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Tipo de Orçamento")}
              </label>
              <span
                className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
              >
                {activeRegraMotor.labelMotor}
              </span>
            </div>
            <SearchableSelect
              value={activeItem.tipoOrcamentoId ?? ""}
              onChange={handleApplyTipoOrcamento}
              placeholder={t("Selecionar tipo de orçamento...")}
              searchPlaceholder={t("Buscar tipo de orçamento pelo nome...")}
              options={tipoOptions}
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <span className="mb-1 hidden text-xs sm:block">&nbsp;</span>
            <button
              type="button"
              onClick={() => onOpenMultiQtd(safeItemIdx)}
              className="h-10 w-full rounded-lg border border-transparent px-3 text-sm font-bold transition hover:opacity-90"
              style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
            >
              {t("Simular Multi-Qtd")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-12">
          <div className="col-span-2 sm:col-span-8">
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Título do Serviço (Impresso no PDF)")} *
            </label>
            <input
              type="text"
              value={activeItem.tituloServico}
              onChange={(e) =>
                updateItemAt(safeItemIdx, (it) => ({ ...it, tituloServico: e.target.value }))
              }
              className="h-10 w-full rounded-lg border px-3 text-sm font-bold outline-none"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Prazo (dias úteis)")}
            </label>
            <NumericInput
              integer
              min={1}
              value={activeItem.prazoDiasUteis}
              onValueChange={(prazoDiasUteis) =>
                updateItemAt(safeItemIdx, (it) => ({
                  ...it,
                  prazoDiasUteis: Math.max(1, prazoDiasUteis),
                }))
              }
              className="h-10 w-full rounded-lg border px-2.5 text-sm font-bold tabular-nums outline-none"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            />
          </div>

          <div className="col-span-1 sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-accent)" }}>
              {t("Sangria (mm)")}
            </label>
            <NumericInput
              step={0.5}
              min={0}
              value={activeItem.sangriaMm}
              onValueChange={(sangriaMm) =>
                updateItemAt(safeItemIdx, (it) => ({ ...it, sangriaMm }))
              }
              className="h-10 w-full rounded-lg border px-2.5 text-sm font-bold tabular-nums outline-none"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
            />
          </div>
        </div>

        {/* PLANOS DO SERVIÇO — LADO A LADO COM SVG COMPACTO */}
        <div className="border-t pt-3" style={{ borderColor: "var(--crm-border)" }}>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--crm-text-muted)" }}>
                {t("Planos:")}
              </span>
              {activeItem.planos.map((pl, pIdx) => {
                const active = pIdx === safePlanoIdx;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => setActivePlanoIdx(pIdx)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
                    style={{
                      borderColor: active ? "var(--crm-accent)" : "var(--crm-border)",
                      backgroundColor: active ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                      color: active ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                    }}
                  >
                    {pl.nome}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {activeItem.planos.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemovePlano(safePlanoIdx)}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{ borderColor: "var(--crm-border)", color: "var(--crm-coral-fg)" }}
                >
                  {t("Remover Plano")}
                </button>
              )}
              <button
                type="button"
                onClick={handleAddPlano}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
              >
                <Plus className="h-3 w-3" />
                {t("Adicionar Plano")}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.02fr)_minmax(420px,0.98fr)] xl:grid-cols-[minmax(0,1fr)_minmax(480px,1fr)]">
            <div
              className="space-y-3.5 rounded-xl border p-4"
              style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
            >
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-12">
                <div className={activeRegraMotor.exibirPaginas ? "col-span-2 sm:col-span-4" : "col-span-2 sm:col-span-6"}>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Nome do Plano")}
                  </label>
                  <input
                    type="text"
                    value={activePlano.nome}
                    onChange={(e) => updateActivePlano({ nome: e.target.value })}
                    className="h-10 w-full rounded-lg border px-3 text-sm font-bold outline-none"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  />
                </div>
                <div className={activeRegraMotor.exibirPaginas ? "col-span-2 sm:col-span-4" : "col-span-2 sm:col-span-6"}>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Largura × Altura (cm)")}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <NumericInput
                      min={0.5}
                      step={0.1}
                      value={activePlano.larguraCm}
                      onValueChange={(larguraCm) => updateActivePlano({ larguraCm: Math.max(0.5, larguraCm) })}
                      className="h-10 w-full rounded-lg border px-2.5 text-sm font-bold tabular-nums outline-none"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                      aria-label={t("Largura (cm)")}
                    />
                    <span className="text-sm font-bold" style={{ color: "var(--crm-text-subtle)" }}>×</span>
                    <NumericInput
                      min={0.5}
                      step={0.1}
                      value={activePlano.alturaCm}
                      onValueChange={(alturaCm) => updateActivePlano({ alturaCm: Math.max(0.5, alturaCm) })}
                      className="h-10 w-full rounded-lg border px-2.5 text-sm font-bold tabular-nums outline-none"
                      style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                      aria-label={t("Altura (cm)")}
                    />
                  </div>
                </div>
                {activeRegraMotor.exibirPaginas && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Págs / Vias")}
                      </label>
                      <NumericInput
                        integer
                        min={1}
                        value={activePlano.paginasOuVias}
                        onValueChange={(paginasOuVias) =>
                          updateActivePlano({ paginasOuVias: Math.max(1, paginasOuVias) })
                        }
                        className="h-10 w-full rounded-lg border px-2.5 text-sm font-bold tabular-nums outline-none"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                      />
                    </div>
                    <div className="flex items-end sm:col-span-2">
                      <label
                        className="flex h-10 w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      >
                        <input
                          type="checkbox"
                          checked={activePlano.ehPaginado}
                          onChange={(e) => updateActivePlano({ ehPaginado: e.target.checked })}
                          className="accent-[var(--crm-accent)]"
                        />
                        {t("Paginado")}
                      </label>
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Substrato / Material (Busca pelo nome)")}
                  </label>
                  <SearchableSelect
                    value={activeSubResolution.group?.profileKey ?? ""}
                    onChange={(profileKey) => applySubstrateGroupSelection(profileKey)}
                    placeholder={t("Selecionar substrato...")}
                    searchPlaceholder={t("Buscar material pelo nome...")}
                    options={substrateProfileOptions}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Gramatura / Variação")}
                  </label>
                  <select
                    value={activeSubResolution.spec ?? ""}
                    onChange={(e) => {
                      if (activeSubResolution.group) {
                        applySubstrateGroupSelection(
                          activeSubResolution.group.profileKey,
                          e.target.value,
                        );
                      }
                    }}
                    className="h-10 w-full rounded-lg border px-2 text-xs font-bold outline-none"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  >
                    {(activeSubResolution.group?.especificacoes ?? [t("Padrão")]).map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <div className="mb-0.5 flex items-center justify-between text-[10px]">
                    <span className="font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Formato / Estoque")}
                    </span>
                    {podeVerCustos && (
                      <button
                        type="button"
                        onClick={() => setEditingManualSubstrato((v) => !v)}
                        className="font-bold hover:underline"
                        style={{
                          color:
                            activePlano.custoUnitarioSubstratoOverride !== null
                              ? "var(--crm-amber-fg)"
                              : "var(--crm-accent)",
                        }}
                      >
                        {formatBRL(activeCalcPlano?.custoUnitarioSubstratoAplicado ?? 0)}
                      </button>
                    )}
                  </div>
                  <select
                    value={
                      activePlano.substratoFormatoModo === "especifico" && activePlano.substratoCodigo
                        ? activePlano.substratoCodigo
                        : "__auto__"
                    }
                    onChange={(e) => handleSelectFormatoSubstrato(e.target.value)}
                    className="h-10 w-full rounded-lg border px-2 text-xs font-semibold outline-none"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="__auto__">
                      {t("Auto")}: {activeCalcPlano?.substratoAutoEscolhidoLabel ?? t("Melhor Nesting")}
                    </option>
                    {activeSubResolution.formatsForSpec.map((cand) => (
                      <option key={cand.key} value={cand.key}>
                        {podeVerCustos
                          ? `${cand.formatoLabel} — ${formatBRL(cand.substrate.custo_unitario ?? 0)}`
                          : cand.formatoLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {podeVerCustos &&
                (editingManualSubstrato ||
                  activePlano.custoUnitarioSubstratoOverride !== null) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border p-2" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-amber)" }}>
                    <span className="text-[10.5px] font-bold" style={{ color: "var(--crm-amber-fg)" }}>
                      {t("Preço Unit. Manual do Substrato (R$):")}
                    </span>
                    <NumericInput
                      step={0.1}
                      min={0}
                      value={
                        activePlano.custoUnitarioSubstratoOverride ??
                        activeCalcPlano?.custoUnitarioSubstratoAuto ??
                        0
                      }
                      onValueChange={(val) =>
                        updateActivePlano({ custoUnitarioSubstratoOverride: val })
                      }
                      className="h-8 w-28 rounded-lg border px-2 text-xs font-bold outline-none"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                    />
                    {activePlano.custoUnitarioSubstratoOverride !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          updateActivePlano({ custoUnitarioSubstratoOverride: null });
                          setEditingManualSubstrato(false);
                        }}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold"
                        style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                      >
                        <RotateCcw className="h-3 w-3" /> {t("Auto")}
                      </button>
                    )}
                  </div>
                )}

              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Cores")}
                  </label>
                  <select
                    value={activePlano.cores}
                    onChange={(e) => updateActivePlano({ cores: e.target.value })}
                    className="h-10 w-full rounded-lg border px-2 text-xs font-semibold outline-none"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="4x4">4×4 Color</option>
                    <option value="4x0">4×0 Color</option>
                    <option value="1x1">1×1 P&amp;B</option>
                    <option value="1x0">1×0 P&amp;B</option>
                    <option value="4x1">{t("4×1 Misto")}</option>
                    <option value="sem_impressao">{t("Sem Impressão")}</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-0.5 block text-[10px] font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                    {t("Qualidade / Cobertura")}
                  </label>
                  <select
                    value={activePlano.densidade}
                    onChange={(e) =>
                      updateActivePlano({
                        densidade: e.target.value as OrcamentoPlanoDraft["densidade"],
                      })
                    }
                    className="h-10 w-full rounded-lg border px-2 text-xs font-semibold outline-none"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border-strong)" }}
                  >
                    <option value="Traco">{t("Leve (Traço)")}</option>
                    <option value="Media">{t("Média (Padrão)")}</option>
                    <option value="Pesada">{t("HQ / Pesada")}</option>
                    <option value="Chapado">{t("HQ+ Chapado")}</option>
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-6">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                      {t("Máquina de Impressão")}
                    </span>
                    {podeVerCustos && (
                      <button
                        type="button"
                        onClick={() => setEditingManualRkw((v) => !v)}
                        className="font-bold hover:underline"
                        style={{
                          color:
                            activePlano.custoHoraRkwOverride !== null ||
                            activePlano.horasMaquinaOverride !== null
                              ? "var(--crm-amber-fg)"
                              : "var(--crm-accent)",
                        }}
                      >
                        {activePlano.custoHoraRkwOverride !== null
                          ? `RKW Manual: ${formatBRL(activePlano.custoHoraRkwOverride)}/h`
                          : `RKW/h: ${formatBRL(activeCalcPlano?.custoHoraRkwAuto ?? 0)}`}
                      </button>
                    )}
                  </div>
                  <SearchableSelect
                    value={activePlano.maquinaCodigo ?? ""}
                    onChange={handleSelectMachine}
                    allowClear
                    clearLabel={t("Automático (Melhor Custo)")}
                    placeholder={t("Selecionar máquina...")}
                    searchPlaceholder={t("Buscar máquina pelo nome...")}
                    options={machineOptions}
                  />
                </div>
              </div>

              {/* Perfis de Velocidade, Produtividade e Tempo da Máquina (editáveis direto no cálculo) */}
              {(() => {
                const maqAtiva = activeCalcPlano?.machine;
                const perfis = maqAtiva?.perfis_velocidade_json ?? [];
                const unitVel = maqAtiva?.unidade_velocidade ?? "fls/h";
                const velAtual =
                  activePlano.velocidadeNominalOverride ??
                  activeCalcPlano?.velocidadeNominalAplicada ??
                  maqAtiva?.velocidade_nominal ??
                  100;
                const setupAtual =
                  activePlano.tempoAcertoMinOverride ??
                  activeCalcPlano?.tempoAcertoMinAplicado ??
                  maqAtiva?.tempo_acerto_min ??
                  0;
                const temAjusteVel =
                  activePlano.velocidadeNominalOverride !== null ||
                  activePlano.tempoAcertoMinOverride !== null;

                return (
                  <div
                    className="grid grid-cols-1 gap-2.5 rounded-xl border p-3 text-xs sm:grid-cols-12"
                    style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                  >
                    {perfis.length > 0 && (
                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                          {t("Modo / Qualidade")}
                        </label>
                        <select
                          value={activePlano.perfilVelocidadeId ?? perfis.find((p) => p.padrao)?.id ?? perfis[0]?.id ?? ""}
                          onChange={(e) => {
                            const sel = perfis.find((p) => p.id === e.target.value);
                            updateActivePlano({
                              perfilVelocidadeId: sel?.id ?? null,
                              perfilVelocidadeLabel: sel?.label ?? null,
                              velocidadeNominalOverride: null,
                            });
                          }}
                          className="h-9 w-full rounded-lg border px-2 text-xs font-semibold outline-none"
                          style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                        >
                          {perfis.map((pf) => (
                            <option key={pf.id} value={pf.id}>
                              {pf.label} ({pf.velocidade_nominal} {unitVel})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className={perfis.length > 0 ? "sm:col-span-3" : "sm:col-span-4"}>
                      <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Produtividade")} ({unitVel})
                      </label>
                      <NumericInput
                        step={10}
                        min={1}
                        value={velAtual}
                        onValueChange={(val) =>
                          updateActivePlano({ velocidadeNominalOverride: val > 0 ? val : null })
                        }
                        className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-none"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor:
                            activePlano.velocidadeNominalOverride !== null
                              ? "var(--crm-amber)"
                              : "var(--crm-border-strong)",
                        }}
                      />
                    </div>

                    <div className={perfis.length > 0 ? "sm:col-span-2" : "sm:col-span-3"}>
                      <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                        {t("Setup (min)")}
                      </label>
                      <NumericInput
                        step={1}
                        min={0}
                        value={setupAtual}
                        onValueChange={(val) =>
                          updateActivePlano({ tempoAcertoMinOverride: val >= 0 ? val : null })
                        }
                        className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-none"
                        style={{
                          backgroundColor: "var(--crm-surface-muted)",
                          borderColor:
                            activePlano.tempoAcertoMinOverride !== null
                              ? "var(--crm-amber)"
                              : "var(--crm-border-strong)",
                        }}
                      />
                    </div>

                    <div className={perfis.length > 0 ? "sm:col-span-3 flex flex-col justify-end" : "sm:col-span-5 flex flex-col justify-end"}>
                      <div className="flex h-9 items-center justify-between gap-2 rounded-lg border px-2.5" style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}>
                        <span className="font-semibold" style={{ color: "var(--crm-text-muted)" }}>
                          {t("Tempo:")}{" "}
                          <strong style={{ color: "var(--crm-text)" }}>
                            {Math.round(activeCalcPlano?.tempoMinAplicado ?? 0)} min
                          </strong>
                        </span>
                        {podeVerCustos && (
                          <span className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
                            +{formatBRL(activeCalcPlano?.custoHoraHomem ?? 0)}
                          </span>
                        )}
                        {temAjusteVel && (
                          <button
                            type="button"
                            onClick={() =>
                              updateActivePlano({
                                velocidadeNominalOverride: null,
                                tempoAcertoMinOverride: null,
                              })
                            }
                            title={t("Voltar ao padrão da máquina")}
                            className="rounded px-1.5 py-0.5 text-xs font-bold"
                            style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                          >
                            {t("Auto")}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {podeVerCustos &&
                (editingManualRkw ||
                  activePlano.custoHoraRkwOverride !== null ||
                  activePlano.horasMaquinaOverride !== null) && (
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border p-2" style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-amber)" }}>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] font-bold" style={{ color: "var(--crm-amber-fg)" }}>
                        {t("RKW Manual (R$/h):")}
                      </span>
                      <NumericInput
                        step={5}
                        min={0}
                        value={
                          activePlano.custoHoraRkwOverride ??
                          activeCalcPlano?.custoHoraRkwAuto ??
                          0
                        }
                        onValueChange={(val) => updateActivePlano({ custoHoraRkwOverride: val })}
                        className="h-8 w-24 rounded-lg border px-2 text-xs font-bold outline-none"
                        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] font-bold" style={{ color: "var(--crm-amber-fg)" }}>
                        {t("Horas Manual (h):")}
                      </span>
                      <NumericInput
                        step={0.1}
                        min={0.05}
                        value={
                          activePlano.horasMaquinaOverride ??
                          Number(((activeCalcPlano?.tempoMinCalculado ?? 30) / 60).toFixed(2))
                        }
                        onValueChange={(val) =>
                          updateActivePlano({ horasMaquinaOverride: val > 0 ? val : null })
                        }
                        className="h-8 w-20 rounded-lg border px-2 text-xs font-bold outline-none"
                        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateActivePlano({
                          custoHoraRkwOverride: null,
                          horasMaquinaOverride: null,
                        });
                        setEditingManualRkw(false);
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold"
                      style={{ backgroundColor: "var(--crm-surface-muted)", color: "var(--crm-text-muted)" }}
                    >
                      <RotateCcw className="h-3 w-3" /> {t("Auto")}
                    </button>
                  </div>
                )}

              {activeRegraMotor.exibirMetalon && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: activePlano.metalonConfig?.enabled
                    ? "var(--crm-accent-soft)"
                    : "var(--crm-surface-muted)",
                  borderColor: activePlano.metalonConfig?.enabled
                    ? "var(--crm-accent)"
                    : "var(--crm-border)",
                }}
              >
                <label className="flex cursor-pointer items-center gap-2 font-bold" style={{ color: "var(--crm-text)" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activePlano.metalonConfig?.enabled)}
                    onChange={(e) => {
                      const prev = activePlano.metalonConfig ?? {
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
                      updateActivePlano({
                        metalonConfig: { ...prev, enabled: e.target.checked },
                      });
                    }}
                    className="h-4 w-4 rounded accent-[var(--crm-accent)]"
                  />
                  {t("Estrutura Metálica (Metalon)")}
                </label>
                {activePlano.metalonConfig?.enabled && activeCalcPlano && (
                  <span className="font-mono text-xs font-bold" style={{ color: "var(--crm-accent)" }}>
                    {activeCalcPlano.barrasMetalon} {t("brs 6m")} •{" "}
                    {formatNumberBR(activeCalcPlano.pesoMetalonKg ?? 0, 1, 1)} kg
                    {podeVerCustos ? ` • ${formatBRL(activeCalcPlano.custoMetalon ?? 0)}` : ""}
                  </span>
                )}
              </div>
              )}
            </div>

            <div className="min-w-0">
              {activeCalcPlano && (
                <PainelVisualInterativo
                  podeVerCustos={podeVerCustos}
                  input={activeCalcPlano.painelInput}
                  cutMode={activePlano.cutMode}
                  manualCutParts={activePlano.manualCutParts}
                  manualCutWCm={activePlano.manualCutWCm}
                  manualCutHCm={activePlano.manualCutHCm}
                  rotatedManual={activePlano.rotatedManual}
                  onCutModeChange={(cutMode) => updateActivePlano({ cutMode })}
                  onManualCutChange={(next) =>
                    updateActivePlano({
                      manualCutParts: next.parts ?? activePlano.manualCutParts,
                      manualCutWCm: next.wCm ?? activePlano.manualCutWCm,
                      manualCutHCm: next.hCm ?? activePlano.manualCutHCm,
                    })
                  }
                  onToggleRotate90={() =>
                    updateActivePlano({ rotatedManual: !activePlano.rotatedManual })
                  }
                  chapaConfig={
                    activeCalcPlano.substratoTipo === "chapa" ? activePlano.chapaConfig : undefined
                  }
                  onChapaConfigChange={
                    activeCalcPlano.substratoTipo === "chapa"
                      ? (patch) =>
                          updateActivePlano({
                            chapaConfig: {
                              ...(activePlano.chapaConfig ?? {
                                tipoServico: "chapa_plana",
                                fatiamentoModo: "automatico",
                                colunasManuais: 1,
                                linhasManuais: 1,
                                dobraUniforme: true,
                                dobraSuperiorCm: 0,
                                dobraInferiorCm: 0,
                                dobraEsquerdaCm: 0,
                                dobraDireitaCm: 0,
                                retornoDobraCm: 0,
                                juntaDilatacaoCm: 0,
                                profundidadeTotemCm: 25,
                                facesTotem: 2,
                                diametroFresaMm: 6,
                                distanciaEntrePecasMm: 10,
                                margemBordaChapaMm: 15,
                              }),
                              ...patch,
                            },
                          })
                      : undefined
                  }
                  metalonConfig={activePlano.metalonConfig}
                  onMetalonConfigChange={(patch) =>
                    updateActivePlano({
                      metalonConfig: {
                        ...(activePlano.metalonConfig ?? {
                          enabled: false,
                          perfilLarguraMm: 25,
                          perfilAlturaMm: 25,
                          profundidadeCm: 0,
                          espacamentoVerticalMaxCm: 100,
                          montantesOverride: null,
                          custoPorBarra: 64,
                          pesoPorMetroKg: 1.32,
                          recuoPerimetralCm: 0,
                        }),
                        ...patch,
                      },
                    })
                  }
                  hoverMachineName={hoverMachineName}
                />
              )}
            </div>
          </div>

          {podeVerCustos && activeCalcPlano && (
            <div className="mt-4">
              <PainelTelemetriaGe
                plano={activeCalcPlano}
                cores={activePlano.cores}
                densidade={activePlano.densidade}
                sangriaMm={activeItem.sangriaMm}
                margemRealPct={calculado.margemRealSobreVendaPct}
                margemAlvoPct={draft.margemOverridePct ?? configFinanceira.margem_lucro_padrao_pct}
                impostosPct={calculado.impostosAplicadosPct}
                taxaPagamentoPct={calculado.taxaPagamentoPct}
                comparadorRows={compRows}
                onSelectMachine={(maquinaCodigo) => {
                  const found = catalog.machines.find(
                    (m) => m.preset_origem_codigo === maquinaCodigo || m.id === maquinaCodigo,
                  );
                  updateActivePlano({
                    maquinaCodigo,
                    maquinaNome: found?.nome ?? null,
                    custoHoraRkwOverride: null,
                  });
                }}
              />
            </div>
          )}

          {activePlano.metalonConfig?.enabled && (() => {
            const metalonRes = computarEstruturaMetalon(
              activePlano.larguraCm,
              activePlano.alturaCm,
              activeItem.quantidade,
              activePlano.metalonConfig,
            );
            return (
              <div className="mt-4">
                <PainelEstruturaMetalon
                  larguraCm={activePlano.larguraCm}
                  alturaCm={activePlano.alturaCm}
                  quantidade={activeItem.quantidade}
                  config={activePlano.metalonConfig}
                  podeVerCustos={podeVerCustos}
                  onChangeConfig={(patch) =>
                    updateActivePlano({
                      metalonConfig: {
                        ...activePlano.metalonConfig!,
                        ...patch,
                      },
                    })
                  }
                  resultado={metalonRes}
                />
              </div>
            );
          })()}
        </div>
      </section>

      {/* BLOCO 3: ACABAMENTOS & SERVIÇOS (INCLUI INSTALAÇÃO, TEMPO & HORA-HOMEM) */}
      <section
        className="space-y-3 rounded-2xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scissors className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--crm-text)" }}>
              {t("Acabamentos & Serviços")}
            </h3>
            <span className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
              {t("Produtividade, setup e Hora-Homem calculados no item")}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              updateItemAt(safeItemIdx, (it) => ({
                ...it,
                acabamentos: [...it.acabamentos, createInstalacaoFinishDraft()],
              }))
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-85"
            style={{
              borderColor: "var(--crm-accent)",
              backgroundColor: "var(--crm-accent-soft)",
              color: "var(--crm-accent)",
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Adicionar Instalação")}
          </button>
        </div>

        <SearchableSelect
          value=""
          resetOnSelect
          placeholder={t("+ Adicionar acabamento ou serviço...")}
          searchPlaceholder={t("Buscar acabamento pelo nome...")}
          options={finishOptions}
          onChange={(code) => {
            const found = catalog.finishes.find(
              (f) => f.preset_origem_codigo === code || f.id === code,
            );
            if (!found) return;
            const nextFinish = createFinishDraftFromCadastro(found, catalog.machines);
            updateItemAt(safeItemIdx, (it) => ({
              ...it,
              acabamentos: [...it.acabamentos, nextFinish],
            }));
          }}
        />

        {activeItem.acabamentos.length === 0 ? (
          <div
            className="rounded-xl border border-dashed py-5 text-center text-xs"
            style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}
          >
            {t("Nenhum acabamento ou serviço vinculado neste item.")}
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeItem.acabamentos.map((ac, aIdx) => {
              const calcAc = activeCalcItem?.acabamentos[aIdx];
              const isManual = ac.custoManualOverride !== null;
              const isEditingRow = editingManualFinishId === ac.id;
              const velAtual = ac.velocidadeHoraOverride ?? calcAc?.velocidadeHoraAplicada ?? ac.velocidadeHoraAuto;
              const setupAtual = ac.tempoSetupMinOverride ?? calcAc?.tempoSetupMinAplicado ?? ac.tempoSetupMinAuto;
              const temAjusteTempo =
                (ac.velocidadeHoraOverride !== null && ac.velocidadeHoraOverride !== undefined) ||
                (ac.tempoSetupMinOverride !== null && ac.tempoSetupMinOverride !== undefined);

              return (
                <div
                  key={ac.id}
                  className="space-y-2 rounded-xl border p-3"
                  style={{
                    backgroundColor: ac.checked ? "var(--crm-surface-muted)" : "transparent",
                    borderColor: podeVerCustos && isManual ? "var(--crm-amber)" : "var(--crm-border)",
                    opacity: ac.checked ? 1 : 0.65,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={ac.checked}
                        onChange={(e) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            acabamentos: it.acabamentos.map((row, idx) =>
                              idx === aIdx ? { ...row, checked: e.target.checked } : row,
                            ),
                          }))
                        }
                        className="accent-[var(--crm-accent)]"
                      />
                      <span className="truncate text-sm font-bold">{ac.nome}</span>
                      <span
                        className="rounded-md px-2 py-0.5 text-xs font-semibold"
                        style={{ backgroundColor: "var(--crm-surface)", color: "var(--crm-text-muted)" }}
                      >
                        {ac.unidadeCalculo}
                      </span>
                      {podeVerCustos && isManual && (
                        <span
                          className="rounded-md px-2 py-0.5 text-xs font-bold"
                          style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                        >
                          {t("Preço Manual")}
                        </span>
                      )}
                    </label>

                    <div className="flex shrink-0 items-center gap-2">
                      {podeVerCustos && (
                        isEditingRow || isManual ? (
                          <div className="flex items-center gap-1.5">
                            <NumericInput
                              step={1}
                              min={0}
                              value={ac.custoManualOverride ?? calcAc?.custoAutomatico ?? 0}
                              onValueChange={(val) =>
                                updateItemAt(safeItemIdx, (it) => ({
                                  ...it,
                                  acabamentos: it.acabamentos.map((row, idx) =>
                                    idx === aIdx ? { ...row, custoManualOverride: val } : row,
                                  ),
                                }))
                              }
                              className="h-9 w-24 rounded-lg border px-2 text-right text-xs font-bold outline-none"
                              style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-amber)" }}
                            />
                            <button
                              type="button"
                              title={t("Voltar ao preço automático")}
                              onClick={() => {
                                updateItemAt(safeItemIdx, (it) => ({
                                  ...it,
                                  acabamentos: it.acabamentos.map((row, idx) =>
                                    idx === aIdx ? { ...row, custoManualOverride: null } : row,
                                  ),
                                }));
                                setEditingManualFinishId(null);
                              }}
                              className="rounded-lg border p-2"
                              style={{ borderColor: "var(--crm-border)", backgroundColor: "var(--crm-surface)" }}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            title={t("Definir preço manual nesta proposta")}
                            onClick={() => setEditingManualFinishId(ac.id)}
                            className="rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition hover:opacity-85"
                            style={{ borderColor: "var(--crm-border-strong)", backgroundColor: "var(--crm-surface)" }}
                          >
                            {formatBRL(calcAc?.custoAplicado ?? 0)}
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            acabamentos: it.acabamentos.filter((_, idx) => idx !== aIdx),
                          }))
                        }
                        className="rounded-lg p-1.5 transition hover:opacity-75"
                        style={{ color: "var(--crm-coral-fg)" }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {ac.checked && (
                    <div className="grid grid-cols-2 items-end gap-2.5 border-t pt-2.5 text-xs sm:grid-cols-12" style={{ borderColor: "var(--crm-border)" }}>
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                          {ac.unidadeCalculo === "hora"
                            ? t("Horas Estimadas (h)")
                            : `${t("Produtividade")} (${ac.unidadeCalculo}/h)`}
                        </label>
                        <NumericInput
                          step={ac.unidadeCalculo === "hora" ? 0.5 : 10}
                          min={0}
                          value={velAtual}
                          onValueChange={(val) =>
                            updateItemAt(safeItemIdx, (it) => ({
                              ...it,
                              acabamentos: it.acabamentos.map((row, idx) =>
                                idx === aIdx ? { ...row, velocidadeHoraOverride: val } : row,
                              ),
                            }))
                          }
                          className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-none"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor:
                              ac.velocidadeHoraOverride !== null && ac.velocidadeHoraOverride !== undefined
                                ? "var(--crm-amber)"
                                : "var(--crm-border-strong)",
                          }}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--crm-text-subtle)" }}>
                          {t("Setup (min)")}
                        </label>
                        <NumericInput
                          step={1}
                          min={0}
                          value={setupAtual}
                          onValueChange={(val) =>
                            updateItemAt(safeItemIdx, (it) => ({
                              ...it,
                              acabamentos: it.acabamentos.map((row, idx) =>
                                idx === aIdx ? { ...row, tempoSetupMinOverride: val } : row,
                              ),
                            }))
                          }
                          className="h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums outline-none"
                          style={{
                            backgroundColor: "var(--crm-surface)",
                            borderColor:
                              ac.tempoSetupMinOverride !== null && ac.tempoSetupMinOverride !== undefined
                                ? "var(--crm-amber)"
                                : "var(--crm-border-strong)",
                          }}
                        />
                      </div>

                      <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 sm:col-span-7">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs" style={{ color: "var(--crm-text-muted)" }}>
                          <span>
                            {t("Tempo:")}{" "}
                            <strong style={{ color: "var(--crm-text)" }}>
                              {Math.round(calcAc?.tempoMin ?? 0)} min
                            </strong>
                          </span>
                          {podeVerCustos && (calcAc?.custoMaoDeObra ?? 0) > 0 && (
                            <span>
                              {t("Hora-Homem:")}{" "}
                              <strong style={{ color: "var(--crm-accent)" }}>
                                {formatBRL(calcAc?.custoMaoDeObra ?? 0)}
                              </strong>
                            </span>
                          )}
                          {podeVerCustos && (calcAc?.custoMaquina ?? 0) > 0 && (
                            <span>
                              {t("Máq.:")} <strong>{formatBRL(calcAc?.custoMaquina ?? 0)}</strong>
                            </span>
                          )}
                          {podeVerCustos && (calcAc?.custoMaterial ?? 0) > 0 && (
                            <span>
                              {t("Mat.:")} <strong>{formatBRL(calcAc?.custoMaterial ?? 0)}</strong>
                            </span>
                          )}
                        </div>

                        {temAjusteTempo && (
                          <button
                            type="button"
                            onClick={() =>
                              updateItemAt(safeItemIdx, (it) => ({
                                ...it,
                                acabamentos: it.acabamentos.map((row, idx) =>
                                  idx === aIdx
                                    ? {
                                        ...row,
                                        velocidadeHoraOverride: null,
                                        tempoSetupMinOverride: null,
                                      }
                                    : row,
                                ),
                              }))
                            }
                            className="rounded-lg px-2 py-1 text-xs font-bold"
                            style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                          >
                            {t("Auto")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* RECURSOS EXTRAS (RECOLHIDO POR PADRÃO: MATRIZES/FACAS, INSUMOS AVULSOS E OBSERVAÇÕES) */}
      <section
        className="overflow-hidden rounded-2xl border shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <button
          type="button"
          onClick={() => setExtrasOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-[var(--crm-surface-muted)]/60"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Stamp className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <span className="text-xs font-bold uppercase tracking-wide">
              {t("Facas / Matrizes, Insumos Avulsos e Observações")}
            </span>
            {(activeItem.matriz.ativo || activeItem.insumosAvulsos.length > 0 || activeItem.instalacao.ativo) && (
              <span
                className="rounded-full px-2 py-0.5 text-xs font-bold"
                style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
              >
                {t("Configurado")}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: "var(--crm-accent)" }}>
            {extrasOpen ? t("Fechar") : t("Abrir")}
            {extrasOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {extrasOpen && (
          <div className="border-t" style={{ borderColor: "var(--crm-border)" }}>
            <PillNav<OpTabId>
              variant="underline"
              size="xs"
              ariaLabel={t("Recursos extras do item")}
              value={visibleOpTab}
              onChange={setOpTab}
              className="px-3 pt-2"
              items={[
                { id: "obs", label: t("Observações / O.S."), icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
                ...(podeVerCustos
                  ? [
                      { id: "matrizes" as const, label: t("Matrizes / Facas"), icon: <Stamp className="h-3.5 w-3.5" /> },
                      { id: "materiais" as const, label: t("Insumos Avulsos"), icon: <Package className="h-3.5 w-3.5" /> },
                    ]
                  : []),
              ]}
            />

            <div className="p-4 text-xs">
              {podeVerCustos && visibleOpTab === "materiais" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span style={{ color: "var(--crm-text-muted)" }}>
                      {t("Embalagem, fita, parafusos e materiais auxiliares:")}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateItemAt(safeItemIdx, (it) => ({
                          ...it,
                          insumosAvulsos: [
                            ...it.insumosAvulsos,
                            {
                              id: `ins-${Date.now()}`,
                              nome: t("Embalagem / Insumo"),
                              quantidade: 1,
                              unidade: "un",
                              custoUnitario: 0,
                            },
                          ],
                        }))
                      }
                      className="rounded-lg px-3 py-1.5 text-xs font-bold"
                      style={{ backgroundColor: "var(--crm-accent-soft)", color: "var(--crm-accent)" }}
                    >
                      + {t("Insumo Avulso")}
                    </button>
                  </div>

                  {activeItem.insumosAvulsos.map((ins, idx) => (
                    <div
                      key={ins.id}
                      className="grid grid-cols-12 items-center gap-2 rounded-xl border p-2.5"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                    >
                      <input
                        type="text"
                        value={ins.nome}
                        onChange={(e) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            insumosAvulsos: it.insumosAvulsos.map((row, rIdx) =>
                              rIdx === idx ? { ...row, nome: e.target.value } : row,
                            ),
                          }))
                        }
                        className="col-span-5 h-9 rounded-lg border px-2.5 text-xs font-semibold outline-none"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                      <NumericInput
                        min={0}
                        value={ins.quantidade}
                        onValueChange={(quantidade) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            insumosAvulsos: it.insumosAvulsos.map((row, rIdx) =>
                              rIdx === idx ? { ...row, quantidade } : row,
                            ),
                          }))
                        }
                        className="col-span-2 h-9 rounded-lg border px-2 text-xs font-bold outline-none"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                      <NumericInput
                        step={0.5}
                        min={0}
                        value={ins.custoUnitario}
                        onValueChange={(custoUnitario) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            insumosAvulsos: it.insumosAvulsos.map((row, rIdx) =>
                              rIdx === idx ? { ...row, custoUnitario } : row,
                            ),
                          }))
                        }
                        className="col-span-3 h-9 rounded-lg border px-2 text-xs font-bold outline-none"
                        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
                      />
                      <div className="col-span-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateItemAt(safeItemIdx, (it) => ({
                              ...it,
                              insumosAvulsos: it.insumosAvulsos.filter((_, rIdx) => rIdx !== idx),
                            }))
                          }
                          className="p-1"
                          style={{ color: "var(--crm-coral-fg)" }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {podeVerCustos && visibleOpTab === "matrizes" && (
                <div className="space-y-3">
                  <label className="flex cursor-pointer items-center gap-2 font-bold">
                    <input
                      type="checkbox"
                      checked={activeItem.matriz.ativo}
                      onChange={(e) =>
                        updateItemAt(safeItemIdx, (it) => ({
                          ...it,
                          matriz: { ...it.matriz, ativo: e.target.checked },
                        }))
                      }
                      className="accent-[var(--crm-accent)]"
                    />
                    {t("Utiliza Faca Especial / Clichê / Matriz CNC")}
                  </label>
                  {activeItem.matriz.ativo && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={activeItem.matriz.descricao}
                        onChange={(e) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            matriz: { ...it.matriz, descricao: e.target.value },
                          }))
                        }
                        className="h-9 rounded-lg border px-2.5 text-xs outline-none sm:col-span-2"
                        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                      />
                      <NumericInput
                        step={10}
                        min={0}
                        value={activeItem.matriz.custoConfeccao}
                        onValueChange={(custoConfeccao) =>
                          updateItemAt(safeItemIdx, (it) => ({
                            ...it,
                            matriz: { ...it.matriz, custoConfeccao },
                          }))
                        }
                        className="h-9 rounded-lg border px-2.5 text-xs font-bold outline-none"
                        style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                      />
                      <div className="flex gap-2 sm:col-span-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateItemAt(safeItemIdx, (it) => ({
                              ...it,
                              matriz: { ...it.matriz, reaproveitar: false },
                            }))
                          }
                          className="rounded-lg border px-3 py-1.5 text-xs font-bold"
                          style={{
                            borderColor: !activeItem.matriz.reaproveitar ? "var(--crm-accent)" : "var(--crm-border)",
                            backgroundColor: !activeItem.matriz.reaproveitar ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                            color: !activeItem.matriz.reaproveitar ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                          }}
                        >
                          {t("Matriz Nova")} ({formatBRL(activeItem.matriz.custoConfeccao)})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateItemAt(safeItemIdx, (it) => ({
                              ...it,
                              matriz: { ...it.matriz, reaproveitar: true },
                            }))
                          }
                          className="rounded-lg border px-3 py-1.5 text-xs font-bold"
                          style={{
                            borderColor: activeItem.matriz.reaproveitar ? "var(--crm-accent)" : "var(--crm-border)",
                            backgroundColor: activeItem.matriz.reaproveitar ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                            color: activeItem.matriz.reaproveitar ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                          }}
                        >
                          {t("Reaproveitar Matriz (R$ 0,00)")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {visibleOpTab === "obs" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold" style={{ color: "var(--crm-text-muted)" }}>
                      {t("Observações Comerciais do Item (PDF)")}
                    </label>
                    <textarea
                      rows={2}
                      value={activeItem.observacoesComerciais ?? ""}
                      onChange={(e) =>
                        updateItemAt(safeItemIdx, (it) => ({
                          ...it,
                          observacoesComerciais: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border p-2.5 text-xs outline-none"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold" style={{ color: "var(--crm-amber-fg)" }}>
                      {t("Instruções Técnicas Internas (Exclusivo O.S.)")}
                    </label>
                    <textarea
                      rows={2}
                      value={activeItem.instrucoesTecnicasInternas ?? ""}
                      onChange={(e) =>
                        updateItemAt(safeItemIdx, (it) => ({
                          ...it,
                          instrucoesTecnicasInternas: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border p-2.5 text-xs outline-none"
                      style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* FORMA DE PAGAMENTO & CONDIÇÃO */}
      <section
        className="space-y-3 rounded-2xl border p-4 shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
            <h3 className="text-xs font-bold uppercase tracking-wide">
              {t("Forma & Condição de Pagamento")}
              {podeVerCustos
                ? ` (${t("Taxas")}: ${formatNumberBR(calculado.taxaPagamentoPct ?? 0, 1, 2)}%)`
                : ""}
            </h3>
          </div>
          <input
            type="text"
            value={draft.condicaoPagamentoTexto}
            onChange={(e) => onChangeDraft({ ...draft, condicaoPagamentoTexto: e.target.value })}
            placeholder={t("Descrição impressa no PDF...")}
            className="h-8 w-80 max-w-full rounded-lg border px-2.5 text-[11px] font-semibold outline-none"
            style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
          {FORMAS_PAGAMENTO_OPTIONS.map((opt) => {
            const on = draft.formaPagamento === opt.id;
            const subLabel = !podeVerCustos
              ? opt.id === "CartaoCredito"
                ? `${draft.parcelasCredito}×`
                : opt.id === "BoletoPJ"
                  ? t("Faturado")
                  : t("À Vista")
              : opt.id === "Dinheiro"
                ? `${t("Taxa")} ${formatNumberBR(configFinanceira.taxa_dinheiro_pct ?? 0, 1, 2)}%`
                : opt.id === "Pix"
                  ? `${t("Taxa")} ${formatNumberBR(configFinanceira.taxa_pix_pct ?? 0, 1, 2)}%`
                  : opt.id === "CartaoDebito"
                    ? `+${formatNumberBR(configFinanceira.taxa_debito_pct ?? 0, 1, 2)}%`
                    : opt.id === "CartaoCredito"
                      ? `${draft.parcelasCredito}× (${formatNumberBR(
                          configFinanceira.taxas_credito_parcelas_json?.[draft.parcelasCredito] ?? 0,
                          1,
                          2,
                        )}%)`
                      : t("Cobrança faturada");

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePaymentSelection({ formaPagamento: opt.id })}
                className="rounded-xl border p-2 text-left transition"
                style={{
                  backgroundColor: on ? "var(--crm-accent-soft)" : "var(--crm-surface-muted)",
                  borderColor: on ? "var(--crm-accent)" : "var(--crm-border)",
                }}
              >
                <div className="font-bold" style={{ color: on ? "var(--crm-accent)" : "var(--crm-text)" }}>
                  {t(FORMA_LABELS[opt.id])}
                </div>
                <div className="text-[10px]" style={{ color: "var(--crm-text-muted)" }}>
                  {subLabel}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-2.5 text-xs" style={{ borderColor: "var(--crm-border)" }}>
          <span className="text-[11px] font-bold" style={{ color: "var(--crm-text-muted)" }}>
            {t("Condição:")}
          </span>
          {CONDICAO_PAGAMENTO_OPTIONS.map((cOpt) => {
            const on = (draft.condicaoPagamento ?? "a_vista") === cOpt.id;
            return (
              <button
                key={cOpt.id}
                type="button"
                onClick={() => updatePaymentSelection({ condicaoPagamento: cOpt.id })}
                className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
                style={{
                  borderColor: on ? "var(--crm-accent)" : "var(--crm-border)",
                  backgroundColor: on ? "var(--crm-accent)" : "var(--crm-surface-muted)",
                  color: on ? "var(--crm-accent-fg)" : "var(--crm-text-muted)",
                }}
              >
                {t(CONDICAO_LABELS[cOpt.id])}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          {draft.condicaoPagamento === "faturado" && (
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--crm-text-muted)" }}>{t("Prazo faturamento (sem entrada):")}</span>
              <NumericInput
                integer
                min={1}
                max={180}
                value={draft.prazoFaturamentoDias ?? 30}
                onValueChange={(prazoFaturamentoDias) =>
                  updatePaymentSelection({ prazoFaturamentoDias })
                }
                className="h-8 w-16 rounded-lg border px-2 text-center text-xs font-bold outline-none"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
              />
              <span>{t("dias")}</span>
            </div>
          )}

          {draft.condicaoPagamento === "entrada_personalizada" && (
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--crm-text-muted)" }}>{t("% de Entrada:")}</span>
              <NumericInput
                min={1}
                max={99}
                value={draft.entradaPct ?? 30}
                onValueChange={(entradaPct) => updatePaymentSelection({ entradaPct })}
                className="h-8 w-16 rounded-lg border px-2 text-center text-xs font-bold outline-none"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
              />
              <span>%</span>
            </div>
          )}

          {(draft.formaPagamento === "CartaoCredito" || draft.condicaoPagamento === "parcelado") && (
            <div className="flex items-center gap-2">
              <span style={{ color: "var(--crm-text-muted)" }}>{t("Parcelas Cartão:")}</span>
              <select
                value={draft.parcelasCredito}
                onChange={(e) =>
                  updatePaymentSelection({ parcelasCredito: Number(e.target.value) || 1 })
                }
                className="h-8 rounded-lg border px-2 text-xs font-bold outline-none"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border-strong)" }}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>
                    {podeVerCustos
                      ? `${p}× (${formatNumberBR(configFinanceira.taxas_credito_parcelas_json?.[p] ?? 0, 2, 2)}%)`
                      : `${p}×`}
                  </option>
                ))}
              </select>
              <span className="font-mono font-bold" style={{ color: "var(--crm-accent)" }}>
                {draft.parcelasCredito}× {t("de")} {formatBRL(calculado.valorParcela)}
              </span>
            </div>
          )}

          {calculado.exigeEntrada && (
            <div className="font-mono text-xs font-semibold" style={{ color: "var(--crm-accent)" }}>
              {t("Entrada:")} <strong>{formatBRL(calculado.valorEntrada)}</strong> • {t("Saldo na entrega:")}{" "}
              <strong>{formatBRL(calculado.valorSaldo)}</strong>
            </div>
          )}
        </div>
      </section>

      {/* COMPOSIÇÃO TRANSPARENTE DE CUSTOS (MEMÓRIA RKW — EXCLUSIVO MANAGER+) */}
      {podeVerCustos && (
        <section
          className="rounded-2xl border p-4 shadow-xs"
          style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4" style={{ color: "var(--crm-accent)" }} />
              <h3 className="text-xs font-bold">{t("Composição Transparente de Custos (Memória RKW)")}</h3>
            </div>
            <span className="font-mono text-xs font-bold" style={{ color: "var(--crm-accent)" }}>
              {t("Custo Item:")} {formatBRL(activeCalcItem?.custoTotalItem ?? 0)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-[10px] uppercase" style={{ borderColor: "var(--crm-border)", color: "var(--crm-text-subtle)" }}>
                  <th className="py-1.5 pr-3">{t("Componente")}</th>
                  <th className="py-1.5 pr-3">{t("Detalhamento Técnico")}</th>
                  <th className="py-1.5 pr-3 text-right">{t("Custo")}</th>
                  <th className="py-1.5 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {(activeCalcItem?.rkwRows ?? []).map((row) => (
                  <tr key={row.componente} className="border-b last:border-b-0" style={{ borderColor: "var(--crm-border)" }}>
                    <td className="py-2 pr-3 font-bold">
                      {row.componente}
                      {row.override && (
                        <span
                          className="ml-1.5 rounded px-1.5 py-0.5 text-[9.5px]"
                          style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                        >
                          {t("Manual")}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3" style={{ color: "var(--crm-text-muted)" }}>
                      {row.detalhe}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums">
                      {formatBRL(row.custo)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums" style={{ color: "var(--crm-text-subtle)" }}>
                      {row.pct}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* COMPARADOR DE MÁQUINAS (PLANO ATIVO) */}
      <section
        className="overflow-hidden rounded-2xl border shadow-xs"
        style={{ backgroundColor: "var(--crm-surface)", borderColor: "var(--crm-border)" }}
      >
        <button
          type="button"
          onClick={() => setComparadorOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-[var(--crm-surface-muted)]/60"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Wrench className="h-3.5 w-3.5" style={{ color: "var(--crm-accent)" }} />
            <span className="text-xs font-bold uppercase tracking-wide">
              {t("Comparador de Máquinas (Plano Ativo)")}
            </span>
            <span className="text-xs font-medium" style={{ color: "var(--crm-text-muted)" }}>
              • {t("Atual:")} <strong>{activeCalcPlano?.machine?.nome ?? t("Automática")}</strong>
              {podeVerCustos ? ` (${formatBRL(activeCalcPlano?.custoTotalPlano ?? 0)})` : ""}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: "var(--crm-accent)" }}>
            {comparadorOpen ? t("Fechar") : `${t("Abrir")} (${compRows.length})`}
            {comparadorOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div
          className="crm-accordion"
          data-open={comparadorOpen ? "true" : "false"}
          aria-hidden={!comparadorOpen}
        >
          <div className="crm-accordion-inner">
            <div className="space-y-2 border-t p-4" style={{ borderColor: "var(--crm-border)" }}>
              {compRows.length > 5 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAllComparator((v) => !v)}
                    className="text-[11px] font-bold hover:underline"
                    style={{ color: "var(--crm-accent)" }}
                  >
                    {showAllComparator ? t("Mostrar top 5") : `${t("Ver todas")} (${compRows.length})`}
                  </button>
                </div>
              )}

              <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--crm-border)" }}>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr
                      className="border-b text-[10px] font-semibold uppercase"
                      style={{
                        backgroundColor: "var(--crm-surface-muted)",
                        borderColor: "var(--crm-border)",
                        color: "var(--crm-text-subtle)",
                      }}
                    >
                      <th className="px-3 py-1.5">{t("Máquina")}</th>
                      <th className="px-2.5 py-1.5">{t("Nesting")}</th>
                      <th className="px-2.5 py-1.5">{t("Tempo")}</th>
                      {podeVerCustos && <th className="px-3 py-1.5 text-right">{t("Custo")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCompRows.map((row) => (
                      <tr
                        key={row.maquinaCodigo}
                        onMouseEnter={() => setHoverMachineName(row.machineName)}
                        onMouseLeave={() => setHoverMachineName(null)}
                        onClick={() => handleSelectMachine(row.maquinaCodigo)}
                        className="cursor-pointer border-b transition last:border-b-0 hover:bg-[var(--crm-surface-muted)]/60"
                        style={{
                          borderColor: "var(--crm-border)",
                          backgroundColor: row.selected ? "var(--crm-accent-soft)" : "transparent",
                        }}
                      >
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold">
                            {row.selected && <Check className="h-3 w-3 shrink-0" style={{ color: "var(--crm-accent)" }} />}
                            <span>{row.machineName}</span>
                            {row.badge && (podeVerCustos || row.badge === "Mais Rápida") && (
                              <span
                                className="rounded px-1.5 py-0.5 text-[9.5px] font-bold"
                                style={{
                                  backgroundColor:
                                    row.badge === "Menor Custo" ? "var(--crm-accent)" : "var(--crm-amber-soft)",
                                  color:
                                    row.badge === "Menor Custo" ? "var(--crm-accent-fg)" : "var(--crm-amber-fg)",
                                }}
                              >
                                {row.badge === "Menor Custo" ? t("Menor Custo") : t("Mais Rápida")}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px]" style={{ color: "var(--crm-text-muted)" }}>
                            {row.formatLabel}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 font-semibold tabular-nums">{row.nestingText}</td>
                        <td className="px-2.5 py-2 tabular-nums" style={{ color: "var(--crm-text-muted)" }}>
                          {Math.round(row.tempoMin)} min
                        </td>
                        {podeVerCustos && (
                          <td className="px-3 py-2 text-right font-mono font-extrabold tabular-nums">
                            {formatBRL(row.planCost ?? 0)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RODAPÉ FIXO DE FECHAMENTO FINANCEIRO (espaçado e sem sobreposição) */}
      <footer
        className="sticky bottom-0 z-30 flex flex-col gap-3 rounded-t-2xl border-t-2 border-x px-5 py-3.5 shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: "var(--crm-surface)",
          borderColor: "var(--crm-accent)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            {podeVerCustos && (
              <>
                <span className="rounded-lg px-2.5 py-1 font-semibold" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  {t("Material:")} <strong>{formatBRL(calculado.custoMaterialTotal)}</strong>
                </span>
                <span className="rounded-lg px-2.5 py-1 font-semibold" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  {t("Máquina + H/H:")} <strong>{formatBRL(calculado.custoMaquinaRkwTotal)}</strong>
                </span>
                <span className="rounded-lg px-2.5 py-1 font-semibold" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                  {t("Acab. / Serv.:")} <strong>{formatBRL(calculado.custoAcabamentosTotal)}</strong>
                </span>
                {calculado.custoInstalacaoTotal > 0 && (
                  <span className="rounded-lg px-2.5 py-1 font-semibold" style={{ backgroundColor: "var(--crm-surface-muted)" }}>
                    {t("Instalação:")} <strong>{formatBRL(calculado.custoInstalacaoTotal)}</strong>
                  </span>
                )}
              </>
            )}

            <div
              className="flex items-center gap-2 rounded-xl border px-3 py-1 font-bold"
              style={{
                backgroundColor: semaphoreColor.bg,
                borderColor: semaphoreColor.dot,
                color: semaphoreColor.text,
              }}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: semaphoreColor.dot }} />
              {podeVerCustos ? (
                <>
                  <span className="text-xs">{t("Margem (%):")}</span>
                  <NumericInput
                    min={-50}
                    max={90}
                    step={0.5}
                    value={
                      calculado.hasTotalManualOverride
                        ? calculado.margemRealSobreVendaPct
                        : calculado.margemConfiguradaPct
                    }
                    onValueChange={(val) =>
                      onChangeDraft({
                        ...draft,
                        margemOverridePct: val,
                        totalManualOverride: null,
                      })
                    }
                    className="h-7 w-16 rounded-md border px-1.5 text-right text-xs font-extrabold outline-none"
                    style={{
                      backgroundColor: "var(--crm-surface)",
                      borderColor: "var(--crm-border-strong)",
                      color: "var(--crm-text)",
                    }}
                  />
                  <span className="text-xs">{semaphoreColor.label}</span>
                </>
              ) : (
                <span className="text-xs" data-testid="semaforo-margem-pill">
                  {t("Semáforo")}: {semaphoreColor.label}
                </span>
              )}
            </div>

            {!podeVerCustos && calculatingServer && (
              <span className="text-xs" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Atualizando valores...")}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-2.5" style={{ borderColor: "var(--crm-border)" }}>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase" style={{ color: "var(--crm-text-subtle)" }}>
                {t("Total")} ({draft.itens.length} {draft.itens.length === 1 ? t("item") : t("itens")})
              </span>
              {podeVerCustos && calculado.hasTotalManualOverride && (
                <button
                  type="button"
                  onClick={() => onChangeDraft({ ...draft, totalManualOverride: null })}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold"
                  style={{ backgroundColor: "var(--crm-amber-soft)", color: "var(--crm-amber-fg)" }}
                >
                  <RotateCcw className="h-3 w-3" /> {t("Auto")}
                </button>
              )}
              {podeVerCustos ? (
                <NumericInput
                  step={1}
                  min={0}
                  value={calculado.valorFinalComTaxas}
                  onValueChange={(val) =>
                    onChangeDraft({ ...draft, totalManualOverride: val })
                  }
                  className="h-9 w-32 rounded-lg border px-2.5 text-right font-mono text-base font-extrabold outline-none"
                  style={{
                    backgroundColor: calculado.hasTotalManualOverride
                      ? "var(--crm-amber-soft)"
                      : "var(--crm-surface-muted)",
                    borderColor: calculado.hasTotalManualOverride
                      ? "var(--crm-amber)"
                      : "var(--crm-border-strong)",
                    color: calculado.hasTotalManualOverride
                      ? "var(--crm-amber-fg)"
                      : "var(--crm-accent)",
                  }}
                />
              ) : (
                <div
                  className="font-mono text-lg font-extrabold"
                  style={{ color: "var(--crm-accent)" }}
                  data-testid="total-venda-somente-leitura"
                >
                  {formatBRL(calculado.valorFinalComTaxas)}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: "var(--crm-text-muted)" }}>
              {podeVerCustos && (
                <span>
                  {t("Lucro:")} <strong style={{ color: "var(--crm-text)" }}>{formatBRL(calculado.lucroLiquidoReal)}</strong>
                </span>
              )}
              <span>
                {t("Unitário:")} <strong style={{ color: "var(--crm-text)" }}>{formatBRL(activeCalcItem?.valorUnitarioFinal ?? 0)}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {podeVerCustos && (
              <button
                type="button"
                onClick={onOpenMemoria}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold transition hover:opacity-85"
                style={{ backgroundColor: "var(--crm-surface-muted)", borderColor: "var(--crm-border)" }}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{t("Memória")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold transition hover:opacity-85"
              style={{ borderColor: "var(--crm-accent)", color: "var(--crm-accent)" }}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{t("Visualizar")}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave(false)}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold shadow-xs"
              style={{ backgroundColor: "var(--crm-accent)", color: "var(--crm-accent-fg)" }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t("Gravar")}</span>
            </button>
            <button
              type="button"
              disabled={saving || generatingProposal}
              onClick={onGenerateProposal}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-bold transition hover:opacity-85"
              style={{ borderColor: "var(--crm-accent)", color: "var(--crm-accent)" }}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>{draft.proposalId ? t("Atualizar Proposta") : t("Gerar Proposta")}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
