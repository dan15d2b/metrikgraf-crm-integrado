"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GerarOsModal, type GerarOsFormValues } from "@/components/metrikgraf/orcamentos/GerarOsModal";
import { NovoClienteModal } from "@/components/metrikgraf/orcamentos/NovoClienteModal";
import { OrcamentoEditorView } from "@/components/metrikgraf/orcamentos/OrcamentoEditorView";
import {
  MemoriaCalculoModal,
  MultiQtdModal,
} from "@/components/metrikgraf/orcamentos/OrcamentoModals";
import { OrcamentoPdfA4Modal } from "@/components/metrikgraf/orcamentos/OrcamentoPdfA4Modal";
import { OrcamentosListView } from "@/components/metrikgraf/orcamentos/OrcamentosListView";
import { flushActiveSafeInputs } from "@/components/metrikgraf/orcamentos/SafeNumericInput";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import {
  focusOrOpenProducaoOs,
  subscribeWorkspaceTabCommands,
  updateCurrentWorkspaceTabMeta,
} from "@/lib/ui/workspace-tabs";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import {
  DEFAULT_ORCAMENTO_GERAL_CONFIG,
  renderPropostaTemplate,
} from "@/lib/metrikgraf/config-geral/defaults";
import {
  calcularOrcamentoCompleto,
  type CalculatedOrcamentoResult,
  type CatalogoCalculo,
} from "@/lib/metrikgraf/orcamentos/calculator";
import {
  clientRecordToSnapshot,
  createBlankOrcamento,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  formatCodigoOrcamento,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
  type TenantEmpresaInfo,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type { OrcamentoStatus } from "@/lib/metrikgraf/validators/orcamentos";
import { validateDraftBeforePersist } from "@/lib/metrikgraf/orcamentos/validation";

export { validateDraftBeforePersist };

function serializeDraftSnapshot(draft: OrcamentoRecord | null): string {
  if (!draft) return "";
  try {
    return JSON.stringify(draft);
  } catch {
    return "";
  }
}

interface OrcamentosBootstrapResponse {
  orcamentos: OrcamentoRecord[];
  tenantEmpresa: TenantEmpresaInfo;
  configFinanceira: ConfigFinanceiraCompleta;
  clientes: ClienteRecord[];
  selectedCliente?: ClienteRecord | null;
  tiposOrcamento: ProdutoTemplateRecord[];
  machines: MachineRecord[];
  substrates: SubstrateRecord[];
  finishes: FinishRecord[];
  podeVerCustos?: boolean;
}

interface OrcamentosWorkspaceViewProps {
  podeVerCustos: boolean;
  usuarioNome?: string | null;
  initialParams?: {
    leadId?: string;
    contactId?: string;
    conversationId?: string;
    orcamentoId?: string;
    clienteNome?: string;
    clienteEmail?: string;
    assunto?: string;
  };
}

export function OrcamentosWorkspaceView({
  podeVerCustos,
  usuarioNome,
  initialParams,
}: OrcamentosWorkspaceViewProps) {
  const vendedorPadrao = usuarioNome?.trim() || "Atendimento Comercial";
  const t = useT();
  const locale = useTagDeIdioma();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [generatingProposal, setGeneratingProposal] = useState(false);
  const [generatingOs, setGeneratingOs] = useState(false);
  const [generatingOsId, setGeneratingOsId] = useState<string | null>(null);
  const [revalidatingId, setRevalidatingId] = useState<string | null>(null);
  const [copyingLinkId, setCopyingLinkId] = useState<string | null>(null);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [whatsAppSyncById, setWhatsAppSyncById] = useState<
    Record<
      string,
      {
        enviadoEm: string | null;
        avancouEtapa: boolean;
        etapaNome?: string | null;
        simulado?: boolean;
      }
    >
  >({});
  const [showInactive, setShowInactive] = useState(false);

  const [orcamentos, setOrcamentos] = useState<OrcamentoRecord[]>([]);
  const [tenantEmpresa, setTenantEmpresa] = useState<TenantEmpresaInfo>(DEFAULT_TENANT_EMPRESA);
  const [configFinanceira, setConfigFinanceira] = useState<ConfigFinanceiraCompleta>(
    DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  );
  const [clientes, setClientes] = useState<ClienteRecord[]>([]);
  const [tiposOrcamento, setTiposOrcamento] = useState<ProdutoTemplateRecord[]>([]);
  const [machines, setMachines] = useState<MachineRecord[]>([]);
  const [substrates, setSubstrates] = useState<SubstrateRecord[]>([]);
  const [finishes, setFinishes] = useState<FinishRecord[]>([]);

  const [activeDraft, setActiveDraftState] = useState<OrcamentoRecord | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [unsavedExitModalOpen, setUnsavedExitModalOpen] = useState(false);
  const [pendingNextDraft, setPendingNextDraft] = useState<OrcamentoRecord | null>(null);
  const activeDraftRef = useRef<OrcamentoRecord | null>(null);
  const setActiveDraft = useCallback(
    (
      next:
        | OrcamentoRecord
        | null
        | ((prev: OrcamentoRecord | null) => OrcamentoRecord | null),
    ) => {
      if (typeof next === "function") {
        setActiveDraftState((prev) => {
          const resolved = next(prev);
          activeDraftRef.current = resolved;
          return resolved;
        });
      } else {
        activeDraftRef.current = next;
        setActiveDraftState(next);
      }
    },
    [],
  );

  const openDraftClean = useCallback(
    (draft: OrcamentoRecord | null) => {
      setActiveDraft(draft);
      setSavedSnapshot(serializeDraftSnapshot(draft));
      setShowValidationErrors(false);
      setUnsavedExitModalOpen(false);
      setPendingNextDraft(null);
    },
    [setActiveDraft],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!activeDraft || !savedSnapshot) return false;
    return serializeDraftSnapshot(activeDraft) !== savedSnapshot;
  }, [activeDraft, savedSnapshot]);

  const hasUnsavedChangesRef = useRef(false);
  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedChanges]);
  const [latestServerCalc, setLatestServerCalc] = useState<CalculatedOrcamentoResult | null>(null);
  const [pdfPreviewTarget, setPdfPreviewTarget] = useState<OrcamentoRecord | null>(null);
  const [pdfServerCalc, setPdfServerCalc] = useState<CalculatedOrcamentoResult | null>(null);
  const [memoriaOpen, setMemoriaOpen] = useState(false);
  const [multiQtdItemIdx, setMultiQtdItemIdx] = useState<number | null>(null);
  const [newClientModalOpen, setNewClientModalOpen] = useState(false);
  const [gerarOsTarget, setGerarOsTarget] = useState<{
    orcamento: OrcamentoRecord;
    fromEditor: boolean;
  } | null>(null);

  const deepLinkAppliedRef = useRef(false);

  const catalog: CatalogoCalculo = useMemo(
    () => ({ machines, substrates, finishes }),
    [machines, substrates, finishes],
  );

  const fetchData = useCallback(
    async (withInactive: boolean) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("includeInactive", withInactive ? "true" : "false");
        if (initialParams?.contactId) qs.set("selectedContactId", initialParams.contactId);
        if (initialParams?.conversationId) qs.set("selectedConversationId", initialParams.conversationId);
        if (initialParams?.leadId) qs.set("selectedLeadId", initialParams.leadId);
        const { data: res } = await apiClient.get<{ data: OrcamentosBootstrapResponse }>(
          `/api/v1/mg/orcamentos?${qs.toString()}`,
        );
        const list = Array.isArray(res.orcamentos) ? res.orcamentos : [];
        setOrcamentos(list);
        if (res.tenantEmpresa) setTenantEmpresa(res.tenantEmpresa);
        if (res.configFinanceira) setConfigFinanceira(res.configFinanceira);
        if (Array.isArray(res.clientes)) setClientes(res.clientes);
        if (Array.isArray(res.tiposOrcamento)) setTiposOrcamento(res.tiposOrcamento);
        if (Array.isArray(res.machines)) setMachines(res.machines);
        if (Array.isArray(res.substrates)) setSubstrates(res.substrates);
        if (Array.isArray(res.finishes)) setFinishes(res.finishes);

        if (!deepLinkAppliedRef.current && initialParams) {
          deepLinkAppliedRef.current = true;
          if (initialParams.orcamentoId) {
            const match = list.find((o) => o.id === initialParams.orcamentoId);
            if (match) {
              openDraftClean(structuredClone(match));
              return;
            }
          }
          const wantsBlankNew =
            typeof window !== "undefined" &&
            new URLSearchParams(window.location.search).get("novo") === "1";
          if (
            wantsBlankNew ||
            initialParams.leadId ||
            initialParams.contactId ||
            initialParams.conversationId ||
            initialParams.clienteNome ||
            initialParams.clienteEmail
          ) {
            const validSeqs = list
              .map((o) => o.numeroSequencial)
              .filter((n) => Number.isFinite(n) && n < 9000);
            const nextSeq = validSeqs.reduce((m, n) => Math.max(m, n), 1000) + 1;
            const linkedClient =
              res.selectedCliente ??
              (initialParams.contactId
                ? (res.clientes ?? []).find((c) => c.id === initialParams.contactId) ?? null
                : initialParams.clienteNome
                  ? (res.clientes ?? []).find((c) => {
                      const target = initialParams.clienteNome!.trim().toLowerCase();
                      return (
                        c.nome_razao.trim().toLowerCase() === target ||
                        (c.solicitante_nome ?? "").trim().toLowerCase() === target
                      );
                    }) ?? null
                  : null);
            const blank = createBlankOrcamento({
              nextNumeroSeq: nextSeq,
              cliente: linkedClient,
              produto: null,
              vendedorNome: vendedorPadrao,
              catalog: {
                machines: res.machines ?? [],
                substrates: res.substrates ?? [],
                finishes: res.finishes ?? [],
              },
            });
            const orcCfg =
              res.configFinanceira?.orcamento_config_json ?? DEFAULT_ORCAMENTO_GERAL_CONFIG;
            const prazoDias = blank.itens[0]?.prazoDiasUteis ?? 3;
            const prefilledCliente = linkedClient
              ? blank.cliente
              : {
                  ...blank.cliente,
                  nomeRazao: initialParams.clienteNome?.trim() || blank.cliente.nomeRazao,
                  solicitanteNome: initialParams.clienteNome?.trim() || blank.cliente.solicitanteNome,
                  email: initialParams.clienteEmail?.trim() || blank.cliente.email,
                };
            const prefilledItens =
              initialParams.assunto?.trim() && blank.itens[0]
                ? blank.itens.map((it, idx) =>
                    idx === 0 ? { ...it, tituloServico: initialParams.assunto!.trim().slice(0, 120) } : it,
                  )
                : blank.itens;
            openDraftClean({
              ...blank,
              cliente: prefilledCliente,
              itens: prefilledItens,
              validadeDias: orcCfg.validade_padrao_dias || blank.validadeDias,
              prazoEntregaTexto:
                renderPropostaTemplate(orcCfg.prazo_padrao_texto || "", {
                  prazoDiasUteis: prazoDias,
                }) || blank.prazoEntregaTexto,
              contactId: initialParams.contactId ?? linkedClient?.id ?? null,
              leadId: initialParams.leadId ?? null,
              conversationId: initialParams.conversationId ?? null,
            });
          }
        }
      } catch (err) {
        toast.error(extractMgApiError(err, t("Erro ao carregar orçamentos técnicos.")));
      } finally {
        setLoading(false);
      }
    },
    [initialParams, openDraftClean, t, vendedorPadrao],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchData(showInactive);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchData, showInactive]);

  useEffect(() => {
    return subscribeWorkspaceTabCommands((cmd) => {
      if (cmd.type === "navigate-root") {
        if (hasUnsavedChangesRef.current) {
          setUnsavedExitModalOpen(true);
          return;
        }
        openDraftClean(null);
        setLatestServerCalc(null);
        setPdfPreviewTarget(null);
        setMemoriaOpen(false);
        setMultiQtdItemIdx(null);
        updateCurrentWorkspaceTabMeta({ title: "Orçamentos", href: "/app/orcamentos" });
      }
    });
  }, [openDraftClean]);

  useEffect(() => {
    if (!activeDraft) {
      // Enquanto ainda está carregando ou aguardando aplicar deep-link de conversa/lead,
      // não sobrescreve o título da aba nem envia href que possa interferir na abertura.
      const hasDeepLink = Boolean(
        initialParams?.leadId ||
          initialParams?.contactId ||
          initialParams?.conversationId ||
          initialParams?.orcamentoId,
      );
      if (loading || (hasDeepLink && !deepLinkAppliedRef.current)) return;
      updateCurrentWorkspaceTabMeta({ title: "Orçamentos" });
      return;
    }
    const nome = activeDraft.cliente.nomeRazao?.trim();
    const label = nome
      ? `Orç. • ${nome.slice(0, 18)}`
      : activeDraft.codigoExibicao
        ? `Orç. #${activeDraft.codigoExibicao}`
        : "Novo Orçamento";
    updateCurrentWorkspaceTabMeta({ title: label });
  }, [
    activeDraft,
    loading,
    initialParams?.leadId,
    initialParams?.contactId,
    initialParams?.conversationId,
    initialParams?.orcamentoId,
  ]);

  const handleCreateNew = () => {
    const validSeqs = orcamentos
      .map((o) => o.numeroSequencial)
      .filter((n) => Number.isFinite(n) && n < 9000);
    const nextSeq = validSeqs.reduce((m, n) => Math.max(m, n), 1000) + 1;
    const blank = createBlankOrcamento({
      nextNumeroSeq: nextSeq,
      cliente: null,
      produto: null,
      vendedorNome: vendedorPadrao,
      catalog,
    });
    const orcCfg = configFinanceira.orcamento_config_json ?? DEFAULT_ORCAMENTO_GERAL_CONFIG;
    const prazoDias = blank.itens[0]?.prazoDiasUteis ?? 3;
    const blankWithCfg: OrcamentoRecord = {
      ...blank,
      validadeDias: orcCfg.validade_padrao_dias || blank.validadeDias,
      prazoEntregaTexto:
        renderPropostaTemplate(orcCfg.prazo_padrao_texto || "", { prazoDiasUteis: prazoDias }) ||
        blank.prazoEntregaTexto,
    };
    setLatestServerCalc(null);
    openDraftClean(blankWithCfg);
  };

  const handleDuplicate = (src: OrcamentoRecord) => {
    const nextSeq = orcamentos.reduce((m, o) => Math.max(m, o.numeroSequencial), 1000) + 1;
    const clone: OrcamentoRecord = {
      ...structuredClone(src),
      id: `new-orc-${Date.now()}`,
      proposalId: null,
      vendedorNome: vendedorPadrao,
      numeroSequencial: nextSeq,
      revisao: 1,
      codigoExibicao: formatCodigoOrcamento(nextSeq, 1),
      status: "rascunho",
      enviadoWhatsappEm: null,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      isNew: true,
    };
    setLatestServerCalc(null);
    openDraftClean(clone);
    toast.info(t("Cópia aberta para edição. Clique em Salvar para gravar no histórico."));
  };

  const persistOrcamento = async (
    target: OrcamentoRecord,
    asNewRevision = false,
  ): Promise<{ record: OrcamentoRecord; calculated?: CalculatedOrcamentoResult } | null> => {
    const body = { ...target, incrementRevisao: asNewRevision };
    const isNew = Boolean(target.isNew);
    const wrapped = isNew
      ? await apiClient.post<{
          data: { record: OrcamentoRecord; calculated?: CalculatedOrcamentoResult };
        }>("/api/v1/mg/orcamentos", body)
      : await apiClient.patch<{
          data: { record: OrcamentoRecord; calculated?: CalculatedOrcamentoResult };
        }>(`/api/v1/mg/orcamentos/${target.id}`, body);

    const res = wrapped.data;
    const saved = res.record;
    openDraftClean(saved);
    if (res.calculated) setLatestServerCalc(res.calculated);
    setOrcamentos((prev) => {
      const idx = prev.findIndex((o) => o.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    return res;
  };

  const handleSave = async (asNewRevision = false): Promise<boolean> => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return false;
    const validationErr = validateDraftBeforePersist(currentDraft, t);
    if (validationErr) {
      setShowValidationErrors(true);
      toast.error(validationErr);
      return false;
    }

    setSaving(true);
    try {
      const res = await persistOrcamento(currentDraft, asNewRevision);
      if (res) {
        toast.success(
          asNewRevision
            ? `${t("Nova revisão salva:")} #${res.record.codigoExibicao}`
            : `${t("Orçamento salvo:")} #${res.record.codigoExibicao}`,
        );
        return true;
      }
      return false;
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gravar orçamento.")));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsContact = async () => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return;
    if (currentDraft.cliente.nomeRazao.trim().length < 2) {
      toast.error(t("Informe o nome do cliente antes de salvar como contato."));
      return;
    }
    if (currentDraft.isNew) {
      const validationErr = validateDraftBeforePersist(currentDraft, t);
      if (validationErr) {
        setShowValidationErrors(true);
        toast.error(validationErr);
        return;
      }
    }

    setSavingContact(true);
    try {
      let current = currentDraft;
      if (current.isNew) {
        const savedRes = await persistOrcamento(current, false);
        if (!savedRes) return;
        current = savedRes.record;
      }

      const { data: contactRes } = await apiClient.post<{
        data: { contactId: string; created: boolean };
      }>(`/api/v1/mg/orcamentos/${current.id}/salvar-contato`, {});
      const updatedDraft: OrcamentoRecord = {
        ...current,
        contactId: contactRes.contactId,
        cliente: {
          ...current.cliente,
          clienteId: contactRes.contactId,
        },
      };
      openDraftClean(updatedDraft);
      setOrcamentos((prev) =>
        prev.map((o) => (o.id === updatedDraft.id ? updatedDraft : o)),
      );
      toast.success(
        contactRes.created
          ? t("Contato cadastrado no CRM e vinculado ao orçamento.")
          : t("Contato já existente localizado no CRM e vinculado ao orçamento."),
      );
      void fetchData(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao salvar cliente como contato.")));
    } finally {
      setSavingContact(false);
    }
  };

  const handleGenerateProposal = async () => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return;
    const validationErr = validateDraftBeforePersist(currentDraft, t);
    if (validationErr) {
      setShowValidationErrors(true);
      toast.error(validationErr);
      return;
    }

    setGeneratingProposal(true);
    try {
      const savedRes = await persistOrcamento(currentDraft, false);
      if (!savedRes) return;
      const saved = savedRes.record;

      const { data: propRes } = await apiClient.post<{
        data: {
          proposalId: string;
          contactId: string;
          leadId: string;
          proposalUrl: string;
          updatedProposal: boolean;
        };
      }>(`/api/v1/mg/orcamentos/${saved.id}/gerar-proposta`, {});

      const linked: OrcamentoRecord = {
        ...saved,
        contactId: propRes.contactId,
        leadId: propRes.leadId,
        proposalId: propRes.proposalId,
        cliente: {
          ...saved.cliente,
          clienteId: propRes.contactId,
        },
      };
      openDraftClean(linked);
      setOrcamentos((prev) => prev.map((o) => (o.id === linked.id ? linked : o)));

      toast.success(
        propRes.updatedProposal
          ? t("Proposta comercial atualizada no CRM.")
          : t("Proposta comercial gerada no CRM."),
        {
          action: {
            label: t("Abrir Proposta"),
            onClick: () => router.push(propRes.proposalUrl),
          },
        },
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gerar proposta comercial.")));
    } finally {
      setGeneratingProposal(false);
    }
  };

  const handleGenerateOsFromEditor = async () => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return;
    if (currentDraft.status === "convertido_os" && !currentDraft.isNew) {
      focusOrOpenProducaoOs("", "Produção / O.S.");
      return;
    }
    const validationErr = validateDraftBeforePersist(currentDraft, t);
    if (validationErr) {
      setShowValidationErrors(true);
      toast.error(validationErr);
      return;
    }
    setGerarOsTarget({ orcamento: currentDraft, fromEditor: true });
  };

  const handleGenerateOsFromList = async (orc: OrcamentoRecord) => {
    if (orc.status === "convertido_os") {
      focusOrOpenProducaoOs("", "Produção / O.S.");
      return;
    }
    setGerarOsTarget({ orcamento: orc, fromEditor: false });
  };

  const handleConfirmGerarOs = async (values: GerarOsFormValues) => {
    if (!gerarOsTarget) return;
    const { orcamento, fromEditor } = gerarOsTarget;

    if (fromEditor) {
      setGeneratingOs(true);
    } else {
      setGeneratingOsId(orcamento.id);
    }

    try {
      let targetId = orcamento.id;
      let latestOrc = orcamento;
      if (fromEditor) {
        const savedRes = await persistOrcamento(orcamento, false);
        if (!savedRes) return;
        targetId = savedRes.record.id;
        latestOrc = savedRes.record;
      }

      const { selectedItemIndexes, ...restValues } = values;
      const { data: osRes } = await apiClient.post<{
        data: {
          record: { id: string; codigoExibicao?: string; numeroSequencial?: number };
          created: boolean;
          whatsappSent?: boolean;
          whatsappWarning?: string | null;
        };
      }>("/api/v1/mg/ordens-servico", {
        orcamentoId: targetId,
        ...(selectedItemIndexes.length > 0
          ? {
              itemIndex: selectedItemIndexes[0],
              selectedItemIndexes,
            }
          : {}),
        ...restValues,
      });

      const updated: OrcamentoRecord = { ...latestOrc, status: "convertido_os" };
      setOrcamentos((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));

      const codigoOs =
        osRes.record?.codigoExibicao ||
        (osRes.record?.numeroSequencial ? `OS-${osRes.record.numeroSequencial}` : "O.S.");

      if (osRes.whatsappWarning) {
        toast.warning(osRes.whatsappWarning);
      } else if (osRes.whatsappSent) {
        toast.success(`${codigoOs} gerada e enviada para o WhatsApp do cliente!`);
      } else {
        toast.success(
          osRes.created
            ? `${codigoOs} gerada na Produção com sucesso!`
            : `${codigoOs} já existente vinculada a este orçamento.`,
        );
      }

      setGerarOsTarget(null);
      // Volta automaticamente a aba de Orçamentos para a lista inicial e abre/foca a aba de O.S.
      openDraftClean(null);
      updateCurrentWorkspaceTabMeta({ title: "Orçamentos", href: "/app/orcamentos" });
      void fetchData(showInactive);
      focusOrOpenProducaoOs(osRes.record.id, codigoOs);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gerar Ordem de Serviço.")));
    } finally {
      if (fromEditor) {
        setGeneratingOs(false);
      } else {
        setGeneratingOsId(null);
      }
    }
  };

  const handleSendWhatsApp = async () => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return;
    const validationErr = validateDraftBeforePersist(currentDraft, t);
    if (validationErr) {
      setShowValidationErrors(true);
      toast.error(validationErr);
      return;
    }

    setSendingWhatsApp(true);
    try {
      const savedRes = await persistOrcamento(currentDraft, false);
      if (!savedRes) return;
      const saved = savedRes.record;

      const { data: sendRes } = await apiClient.post<{
        data: {
          orcamentoId: string;
          codigoExibicao: string;
          proposalId: string;
          contactId: string;
          leadId: string;
          conversationId: string | null;
          messageId: string | null;
          enviadoEm: string;
          simulado: boolean;
          avancouEtapa: boolean;
          movedStageId?: string | null;
          stageMoveWarning?: string | null;
          etapaNome: string | null;
          record: OrcamentoRecord;
        };
      }>(`/api/v1/mg/orcamentos/${saved.id}/enviar-whatsapp`, {});

      const updatedDraft: OrcamentoRecord = {
        ...(sendRes.record ?? saved),
        contactId: sendRes.contactId ?? saved.contactId,
        leadId: sendRes.leadId ?? saved.leadId,
        conversationId: sendRes.conversationId ?? saved.conversationId,
        proposalId: sendRes.proposalId ?? saved.proposalId,
        enviadoWhatsappEm:
          sendRes.enviadoEm ?? sendRes.record?.enviadoWhatsappEm ?? new Date().toISOString(),
        status:
          (sendRes.record?.status ?? saved.status) === "convertido_os"
            ? "convertido_os"
            : "enviado",
        cliente: {
          ...(sendRes.record?.cliente ?? saved.cliente),
          clienteId: sendRes.contactId ?? saved.cliente.clienteId,
        },
      };

      openDraftClean(updatedDraft);
      setOrcamentos((prev) => prev.map((o) => (o.id === updatedDraft.id ? updatedDraft : o)));
      setWhatsAppSyncById((prev) => ({
        ...prev,
        [updatedDraft.id]: {
          enviadoEm: updatedDraft.enviadoWhatsappEm ?? null,
          avancouEtapa: Boolean(sendRes.avancouEtapa),
          etapaNome: sendRes.etapaNome ?? null,
          simulado: Boolean(sendRes.simulado),
        },
      }));

      if (sendRes.simulado) {
        toast.info(t("Envio WhatsApp registrado em modo simulado local."));
      } else {
        toast.success(
          sendRes.avancouEtapa
            ? t("Orçamento enviado via WhatsApp e negócio movido para Acompanhar Proposta.")
            : `${t("Enviado no WhatsApp em")} ${new Date(sendRes.enviadoEm).toLocaleDateString(locale)}`,
        );
      }
      if (sendRes.stageMoveWarning) {
        toast.info(sendRes.stageMoveWarning);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao enviar orçamento pelo WhatsApp.")));
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleChangeStatus = async (orc: OrcamentoRecord, status: OrcamentoStatus) => {
    try {
      const { data: res } = await apiClient.patch<{ data: { record: OrcamentoRecord } }>(
        `/api/v1/mg/orcamentos/${orc.id}`,
        { status },
      );
      const saved = res.record;
      setOrcamentos((prev) => prev.map((o) => (o.id === saved.id ? saved : o)));
      toast.success(t("Status do orçamento atualizado."));
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao alterar status.")));
    }
  };

  const handleRevalidate = async (orc: OrcamentoRecord) => {
    setRevalidatingId(orc.id);
    try {
      const { data: res } = await apiClient.patch<{ data: { record: OrcamentoRecord } }>(
        `/api/v1/mg/orcamentos/${orc.id}`,
        { revalidar: true },
      );
      const saved = res.record;
      setOrcamentos((prev) => prev.map((o) => (o.id === saved.id ? saved : o)));
      toast.success(
        `${t("Orçamento")} #${saved.codigoExibicao} ${t("revalidado por mais")} ${saved.validadeDias || 15} ${t("dias.")}`,
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao revalidar orçamento.")));
    } finally {
      setRevalidatingId(null);
    }
  };

  const copyUrlToClipboard = async (url: string): Promise<boolean> => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        return true;
      }
    } catch {
      // fallback abaixo
    }
    try {
      if (typeof document !== "undefined") {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(ta);
        return copied;
      }
    } catch {
      // ignora
    }
    return false;
  };

  const handleCopyPublicLinkFromEditor = async () => {
    flushActiveSafeInputs();
    const currentDraft = activeDraftRef.current;
    if (!currentDraft) return;
    const validationErr = validateDraftBeforePersist(currentDraft, t);
    if (validationErr) {
      setShowValidationErrors(true);
      toast.error(validationErr);
      return;
    }

    setCopyingLinkId(currentDraft.id);
    try {
      let targetId = currentDraft.id;
      if (currentDraft.isNew || hasUnsavedChanges) {
        const savedRes = await persistOrcamento(currentDraft, false);
        if (!savedRes) return;
        targetId = savedRes.record.id;
      }

      const { data: linkRes } = await apiClient.get<{
        data: { url: string; codigo_exibicao: string };
      }>(`/api/v1/mg/orcamentos/${targetId}/link-publico`);

      const copied = await copyUrlToClipboard(linkRes.url);
      toast.success(
        copied
          ? t("Link de aprovação copiado! Cole para o cliente aprovar no celular.")
          : `${t("Link de aprovação gerado:")} ${linkRes.url}`,
        {
          action: {
            label: t("Abrir link"),
            onClick: () => window.open(linkRes.url, "_blank", "noopener,noreferrer"),
          },
        },
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gerar link público de aprovação.")));
    } finally {
      setCopyingLinkId(null);
    }
  };

  const handleCopyPublicLinkFromList = async (orc: OrcamentoRecord) => {
    setCopyingLinkId(orc.id);
    try {
      const { data: linkRes } = await apiClient.get<{
        data: { url: string; codigo_exibicao: string };
      }>(`/api/v1/mg/orcamentos/${orc.id}/link-publico`);

      const copied = await copyUrlToClipboard(linkRes.url);
      toast.success(
        copied
          ? `${t("Link do orçamento")} #${orc.codigoExibicao} ${t("copiado!")}`
          : `${t("Link:")} ${linkRes.url}`,
        {
          action: {
            label: t("Abrir link"),
            onClick: () => window.open(linkRes.url, "_blank", "noopener,noreferrer"),
          },
        },
      );
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao gerar link público de aprovação.")));
    } finally {
      setCopyingLinkId(null);
    }
  };

  const handleInactivate = async (orc: OrcamentoRecord) => {
    try {
      await apiClient.delete(`/api/v1/mg/orcamentos/${orc.id}`);
      toast.success(t("Orçamento inativado."));
      await fetchData(showInactive);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao inativar orçamento.")));
    }
  };

  const handleOpenPdfPreview = async (orc: OrcamentoRecord) => {
    setPdfPreviewTarget(orc);
    if (podeVerCustos) {
      setPdfServerCalc(calcularOrcamentoCompleto(orc, catalog, configFinanceira));
      return;
    }
    if (activeDraft && orc.id === activeDraft.id && latestServerCalc) {
      setPdfServerCalc(latestServerCalc);
      return;
    }
    try {
      const { data: res } = await apiClient.post<{
        data: { calculated?: CalculatedOrcamentoResult };
      }>("/api/v1/mg/orcamentos/calcular", orc);
      if (res?.calculated) setPdfServerCalc(res.calculated);
    } catch {
      setPdfServerCalc(null);
    }
  };

  const activeCalculatedForModals = useMemo(() => {
    if (!activeDraft) return null;
    if (podeVerCustos) {
      return calcularOrcamentoCompleto(activeDraft, catalog, configFinanceira);
    }
    return latestServerCalc;
  }, [activeDraft, podeVerCustos, catalog, configFinanceira, latestServerCalc]);

  const pdfCalculated = useMemo(() => {
    if (!pdfPreviewTarget) return null;
    if (podeVerCustos) {
      return calcularOrcamentoCompleto(pdfPreviewTarget, catalog, configFinanceira);
    }
    if (pdfServerCalc) return pdfServerCalc;
    return {
      itens: pdfPreviewTarget.itens.map((it) => ({
        itemId: it.id,
        tituloServico: it.tituloServico,
        quantidade: it.quantidade,
        unidadeComercial: it.unidadeComercial,
        prazoDiasUteis: it.prazoDiasUteis,
        planos: [],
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
        valorVendaItemComTaxas: pdfPreviewTarget.valorTotalCalculado ?? 0,
        valorUnitarioFinal:
          (pdfPreviewTarget.valorTotalCalculado ?? 0) / Math.max(1, it.quantidade || 1),
      })),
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
      valorVendaAvista: pdfPreviewTarget.valorTotalCalculado ?? 0,
      valorCalculadoComTaxas: pdfPreviewTarget.valorTotalCalculado ?? 0,
      valorFinalComTaxas: pdfPreviewTarget.valorTotalCalculado ?? 0,
      valorParcela:
        pdfPreviewTarget.formaPagamento === "CartaoCredito" && pdfPreviewTarget.parcelasCredito > 1
          ? (pdfPreviewTarget.valorTotalCalculado ?? 0) / pdfPreviewTarget.parcelasCredito
          : (pdfPreviewTarget.valorTotalCalculado ?? 0),
      exigeEntrada:
        pdfPreviewTarget.condicaoPagamento === "sinal_50_50" ||
        pdfPreviewTarget.condicaoPagamento === "entrada_personalizada",
      valorEntrada:
        pdfPreviewTarget.condicaoPagamento === "sinal_50_50"
          ? Math.round((pdfPreviewTarget.valorTotalCalculado ?? 0) * 50) / 100
          : pdfPreviewTarget.condicaoPagamento === "entrada_personalizada"
            ? pdfPreviewTarget.entradaValorOverride != null &&
              Number.isFinite(pdfPreviewTarget.entradaValorOverride)
              ? Math.round(
                  Math.min(
                    pdfPreviewTarget.valorTotalCalculado ?? 0,
                    Math.max(0, pdfPreviewTarget.entradaValorOverride),
                  ) * 100,
                ) / 100
              : Math.round(
                  (pdfPreviewTarget.valorTotalCalculado ?? 0) *
                    Math.max(0, Math.min(100, pdfPreviewTarget.entradaPct ?? 0)),
                ) / 100
            : 0,
      valorSaldo:
        pdfPreviewTarget.condicaoPagamento === "sinal_50_50"
          ? Math.round((pdfPreviewTarget.valorTotalCalculado ?? 0) * 50) / 100
          : pdfPreviewTarget.condicaoPagamento === "entrada_personalizada"
            ? Math.max(
                0,
                Math.round(
                  ((pdfPreviewTarget.valorTotalCalculado ?? 0) -
                    (pdfPreviewTarget.entradaValorOverride != null &&
                    Number.isFinite(pdfPreviewTarget.entradaValorOverride)
                      ? Math.min(
                          pdfPreviewTarget.valorTotalCalculado ?? 0,
                          Math.max(0, pdfPreviewTarget.entradaValorOverride),
                        )
                      : Math.round(
                          (pdfPreviewTarget.valorTotalCalculado ?? 0) *
                            Math.max(0, Math.min(100, pdfPreviewTarget.entradaPct ?? 0)),
                        ) / 100)) *
                    100,
                ) / 100,
              )
            : (pdfPreviewTarget.valorTotalCalculado ?? 0),
      lucroLiquidoReal: 0,
      margemRealSobreVendaPct: 0,
      semaforoMargem: pdfPreviewTarget.semaforoMargem ?? "indigo_saudavel",
      hasTotalManualOverride: false,
      overridesDetectados: [],
    } satisfies CalculatedOrcamentoResult;
  }, [pdfPreviewTarget, podeVerCustos, catalog, configFinanceira, pdfServerCalc]);

  return (
    <div className="space-y-4">
      {!activeDraft ? (
        <OrcamentosListView
          orcamentos={orcamentos}
          loading={loading}
          showInactive={showInactive}
          margemMinimaAlertaPct={configFinanceira.margem_minima_alerta_pct ?? 20}
          podeVerCustos={podeVerCustos}
          onToggleInactive={(show) => setShowInactive(show)}
          onRefresh={() => void fetchData(showInactive)}
          onNewOrcamento={handleCreateNew}
          onOpenEditor={(o) => {
            setLatestServerCalc(null);
            openDraftClean(structuredClone(o));
          }}
          onDuplicate={handleDuplicate}
          onPreviewPdf={(o) => void handleOpenPdfPreview(o)}
          onGenerateOs={(o) => void handleGenerateOsFromList(o)}
          generatingOsId={generatingOsId}
          onRevalidate={(o) => void handleRevalidate(o)}
          revalidatingId={revalidatingId}
          onCopyPublicLink={(o) => void handleCopyPublicLinkFromList(o)}
          copyingLinkId={copyingLinkId}
          onChangeStatus={(o, st) => void handleChangeStatus(o, st)}
          onInactivate={(o) => void handleInactivate(o)}
        />
      ) : (
        <OrcamentoEditorView
          draft={activeDraft}
          empresaNome={tenantEmpresa?.nomeFantasia}
          onChangeDraft={setActiveDraft}
          clientes={clientes}
          tiposOrcamento={tiposOrcamento}
          catalog={catalog}
          configFinanceira={configFinanceira}
          podeVerCustos={podeVerCustos}
          saving={saving}
          hasUnsavedChanges={hasUnsavedChanges}
          showValidationErrors={showValidationErrors}
          orcamentosHistorico={orcamentos}
          onOpenOtherOrcamento={(targetOrc) => {
            flushActiveSafeInputs();
            if (hasUnsavedChanges) {
              setPendingNextDraft(structuredClone(targetOrc));
              setUnsavedExitModalOpen(true);
              return;
            }
            setLatestServerCalc(null);
            openDraftClean(structuredClone(targetOrc));
          }}
          savingContact={savingContact}
          generatingProposal={generatingProposal}
          generatingOs={generatingOs}
          sendingWhatsApp={sendingWhatsApp}
          copyingLink={copyingLinkId === activeDraft.id}
          whatsAppSyncInfo={whatsAppSyncById[activeDraft.id] ?? null}
          onBackToList={() => {
            flushActiveSafeInputs();
            if (hasUnsavedChanges) {
              setPendingNextDraft(null);
              setUnsavedExitModalOpen(true);
              return;
            }
            openDraftClean(null);
            setLatestServerCalc(null);
          }}
          onSave={(asRev) => void handleSave(asRev)}
          onSaveAsContact={() => void handleSaveAsContact()}
          onOpenNewClientModal={() => setNewClientModalOpen(true)}
          onGenerateProposal={() => void handleGenerateProposal()}
          onGenerateOs={() => void handleGenerateOsFromEditor()}
          onSendWhatsApp={() => void handleSendWhatsApp()}
          onCopyPublicLink={() => void handleCopyPublicLinkFromEditor()}
          onOpenPdf={() => {
            flushActiveSafeInputs();
            const currentDraft = activeDraftRef.current;
            if (currentDraft) void handleOpenPdfPreview(currentDraft);
          }}
          onOpenMemoria={() => {
            flushActiveSafeInputs();
            setMemoriaOpen(true);
          }}
          onOpenMultiQtd={(itemIdx) => {
            flushActiveSafeInputs();
            setMultiQtdItemIdx(itemIdx);
          }}
          onCalculatedChange={setLatestServerCalc}
          onCatalogAddSubstrato={(saved) =>
            setSubstrates((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)])
          }
          onCatalogAddAcabamento={(saved) =>
            setFinishes((prev) => [saved, ...prev.filter((f) => f.id !== saved.id)])
          }
          onCatalogAddMaquina={(saved) =>
            setMachines((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)])
          }
        />
      )}

      {pdfPreviewTarget && pdfCalculated && (
        <OrcamentoPdfA4Modal
          key={pdfPreviewTarget.id}
          open={Boolean(pdfPreviewTarget)}
          onClose={() => {
            setPdfPreviewTarget(null);
            setPdfServerCalc(null);
          }}
          orcamento={pdfPreviewTarget}
          calculado={pdfCalculated}
          empresa={tenantEmpresa}
          configFinanceira={configFinanceira}
          onSyncSelectedItems={
            activeDraft && pdfPreviewTarget.id === activeDraft.id
              ? (selectedIds) => {
                  const idSet = new Set(selectedIds);
                  setActiveDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          totalManualOverride: null,
                          itens: prev.itens.map((it) => ({
                            ...it,
                            incluirNaProposta: idSet.has(it.id),
                          })),
                        }
                      : prev,
                  );
                }
              : undefined
          }
          onSyncExibirValorTotal={
            activeDraft && pdfPreviewTarget.id === activeDraft.id
              ? (exibir) => {
                  setActiveDraft((prev) =>
                    prev ? { ...prev, exibirValorTotalProposta: exibir } : prev,
                  );
                }
              : undefined
          }
        />
      )}

      {podeVerCustos && activeDraft && activeCalculatedForModals && (
        <MemoriaCalculoModal
          open={memoriaOpen}
          onClose={() => setMemoriaOpen(false)}
          orcamento={activeDraft}
          calculado={activeCalculatedForModals}
          podeVerCustos={podeVerCustos}
        />
      )}

      {activeDraft && multiQtdItemIdx !== null && (
        <MultiQtdModal
          open={multiQtdItemIdx !== null}
          onClose={() => setMultiQtdItemIdx(null)}
          orcamento={activeDraft}
          itemIndex={multiQtdItemIdx}
          catalog={catalog}
          configFinanceira={configFinanceira}
          podeVerCustos={podeVerCustos}
          onApplyQuantidade={(qtd) => {
            const current = activeDraftRef.current ?? activeDraft;
            setActiveDraft({
              ...current,
              totalManualOverride: null,
              itens: current.itens.map((it, idx) =>
                idx === multiQtdItemIdx
                  ? { ...it, quantidade: qtd, valorManualOverride: null }
                  : it,
              ),
            });
          }}
        />
      )}

      {gerarOsTarget && (
        <GerarOsModal
          key={`${gerarOsTarget.orcamento.id}-${gerarOsTarget.fromEditor ? "ed" : "ls"}`}
          open={Boolean(gerarOsTarget)}
          orcamento={gerarOsTarget.orcamento}
          valorTotalOverride={
            gerarOsTarget.fromEditor ? activeCalculatedForModals?.valorFinalComTaxas : undefined
          }
          itemValores={
            gerarOsTarget.fromEditor && activeCalculatedForModals
              ? activeCalculatedForModals.itens.map((it) => it.valorVendaItemComTaxas)
              : undefined
          }
          submitting={gerarOsTarget.fromEditor ? generatingOs : generatingOsId === gerarOsTarget.orcamento.id}
          onClose={() => setGerarOsTarget(null)}
          onConfirm={(values) => void handleConfirmGerarOs(values)}
        />
      )}

      {activeDraft && newClientModalOpen && (
        <NovoClienteModal
          open={newClientModalOpen}
          onClose={() => setNewClientModalOpen(false)}
          initialValues={{
            nomeRazao: activeDraft.cliente.nomeRazao,
            nomeFantasia: activeDraft.cliente.nomeFantasia ?? undefined,
            solicitanteNome: activeDraft.cliente.solicitanteNome ?? undefined,
            cpfCnpj: activeDraft.cliente.cpfCnpj ?? undefined,
            inscricaoEstadual: activeDraft.cliente.inscricaoEstadual ?? undefined,
            telefone:
              activeDraft.cliente.telefoneSolicitante ||
              activeDraft.cliente.telefoneEmpresa ||
              undefined,
            email: activeDraft.cliente.email ?? undefined,
          }}
          onCreated={(cliente) => {
            setClientes((prev) => [cliente, ...prev.filter((c) => c.id !== cliente.id)]);
            setActiveDraft((prev) =>
              prev
                ? {
                    ...prev,
                    contactId: cliente.id,
                    cliente: clientRecordToSnapshot(cliente),
                  }
                : prev,
            );
          }}
        />
      )}

      {unsavedExitModalOpen && activeDraft && (
        <div
          className="crm-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-[1px]"
          onClick={() => setUnsavedExitModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-exit-modal-title"
        >
          <div
            className="crm-modal-panel w-full max-w-md rounded-xl border border-border-strong bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="unsaved-exit-modal-title"
              className="text-base font-bold text-foreground"
            >
              {t("Sair sem salvar?")}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {t(
                "Você fez alterações neste orçamento que ainda não foram gravadas. Se voltar agora sem salvar, as edições serão perdidas.",
              )}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setUnsavedExitModalOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition hover:bg-surface-elevated"
              >
                {t("Continuar editando")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = pendingNextDraft;
                  openDraftClean(next);
                  setLatestServerCalc(null);
                }}
                className="inline-flex h-9 items-center rounded-lg border border-error/40 bg-error-bg px-3 text-xs font-semibold text-error-fg transition hover:opacity-90"
              >
                {t("Descartar alterações")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  const next = pendingNextDraft;
                  const ok = await handleSave(false);
                  if (ok) {
                    openDraftClean(next);
                    setLatestServerCalc(null);
                  } else {
                    setUnsavedExitModalOpen(false);
                  }
                }}
                className="inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold transition hover:brightness-95 disabled:opacity-50"
                style={{
                  backgroundColor: "var(--crm-accent)",
                  color: "var(--crm-accent-fg)",
                }}
              >
                {saving ? t("Salvando...") : t("Salvar e sair")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
