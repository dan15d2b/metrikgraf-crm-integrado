"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  type ClienteFiscalPendenteDetails,
  FiscalClienteLinkModal,
} from "@/components/metrikgraf/fiscal/FiscalClienteLinkModal";
import { FiscalDocumentoA4Modal } from "@/components/metrikgraf/fiscal/FiscalDocumentoA4Modal";
import {
  NovaOsModal,
  RegistrarPagamentoModal,
} from "@/components/metrikgraf/ordens-servico/OsCreateAndPaymentModals";
import {
  OsPdfA4Modal,
  type OsPrintVia,
} from "@/components/metrikgraf/ordens-servico/OsPdfA4Modal";
import { OsWorkspaceView } from "@/components/metrikgraf/ordens-servico/OsWorkspaceView";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { subscribeWorkspaceTabCommands } from "@/lib/ui/workspace-tabs";
import { ApiError } from "@/lib/api/types";
import { formatBRL } from "@/lib/metrikgraf/format";
import { roleAtLeast } from "@/lib/auth/types";
import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type { ClienteRecord, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import {
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  DEFAULT_TENANT_EMPRESA,
  type ConfigFinanceiraCompleta,
  type OrcamentoRecord,
  type TenantEmpresaInfo,
} from "@/lib/metrikgraf/orcamentos/defaults";
import type {
  OrdemServicoRecord,
  OsDocumentoFiscalResumo,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import type { DocumentoFiscalCobrancaRecord } from "@/lib/metrikgraf/validators/erpSuite";
import type {
  OrdemServicoCreatePayload,
  OsEtapaKanban,
  OsPagamentoInput,
  OsStatusArte,
} from "@/lib/metrikgraf/validators/ordensServico";

interface TaxasPagamentoPublicas {
  taxa_pix_pct: number;
  taxa_dinheiro_pct: number;
  taxa_debito_pct: number;
  taxas_credito_parcelas_json: Record<number, number>;
}

interface OrdensBootstrapData {
  ordens: OrdemServicoRecord[];
  orcamentosParaConverter?: OrcamentoRecord[];
  tenantEmpresa?: TenantEmpresaInfo;
  configFinanceira?: ConfigFinanceiraCompleta;
  taxasPagamento?: TaxasPagamentoPublicas;
  clientes?: ClienteRecord[];
  tiposOrcamento?: ProdutoTemplateRecord[];
  machines?: MachineRecord[];
  substrates?: SubstrateRecord[];
  finishes?: FinishRecord[];
}

export interface ProducaoOsClientProps {
  role: string;
  isPlatformAdmin?: boolean;
  usuarioNome?: string;
  initialOsId?: string;
}

export function ProducaoOsClient({
  role,
  isPlatformAdmin = false,
  initialOsId,
}: ProducaoOsClientProps) {
  const t = useT();
  const isManagerOrAbove = isPlatformAdmin || roleAtLeast(role, "manager");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ordens, setOrdens] = useState<OrdemServicoRecord[]>([]);
  const [orcamentosParaConverter, setOrcamentosParaConverter] = useState<OrcamentoRecord[]>([]);
  const [tenantEmpresa, setTenantEmpresa] = useState<TenantEmpresaInfo>(DEFAULT_TENANT_EMPRESA);
  const [configFinanceira, setConfigFinanceira] = useState<ConfigFinanceiraCompleta>(
    DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
  );
  const [clientes, setClientes] = useState<ClienteRecord[]>([]);
  const [tiposOrcamento, setTiposOrcamento] = useState<ProdutoTemplateRecord[]>([]);
  const [machines, setMachines] = useState<MachineRecord[]>([]);
  const [substrates, setSubstrates] = useState<SubstrateRecord[]>([]);
  const [finishes, setFinishes] = useState<FinishRecord[]>([]);

  const [selectedOsId, setSelectedOsId] = useState<string | null>(initialOsId ?? null);
  const [newOsModalOpen, setNewOsModalOpen] = useState(false);
  const [paymentModalOs, setPaymentModalOs] = useState<OrdemServicoRecord | null>(null);
  const [printState, setPrintState] = useState<{
    open: boolean;
    os: OrdemServicoRecord | null;
    via: OsPrintVia;
  }>({ open: false, os: null, via: "completa" });
  const [fiscalModalDoc, setFiscalModalDoc] =
    useState<DocumentoFiscalCobrancaRecord | null>(null);
  const [fullDocsById, setFullDocsById] = useState<
    Record<string, DocumentoFiscalCobrancaRecord>
  >({});
  const [linkFiscalState, setLinkFiscalState] = useState<{
    open: boolean;
    seq: number;
    details: ClienteFiscalPendenteDetails | null;
    pending: {
      os: OrdemServicoRecord;
      tipoDoc: "nfe" | "nfse" | "boleto";
      valorBase: number;
    } | null;
  }>({ open: false, seq: 0, details: null, pending: null });

  const catalog = useMemo(
    () => ({ machines, substrates, finishes }),
    [machines, substrates, finishes],
  );

  const nextSeq = useMemo(
    () => ordens.reduce((max, o) => Math.max(max, o.numeroSequencial), 1000) + 1,
    [ordens],
  );

  const upsertOsLocal = useCallback((updated: OrdemServicoRecord) => {
    setOrdens((prev) => {
      const idx = prev.findIndex((o) => o.id === updated.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      }
      return [updated, ...prev];
    });
    setPrintState((prev) =>
      prev.os && prev.os.id === updated.id ? { ...prev, os: updated } : prev,
    );
  }, []);

  const fetchOrdens = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await apiClient.get<{ data: OrdensBootstrapData }>(
        "/api/v1/mg/ordens-servico",
      );
      const list = Array.isArray(res.ordens) ? res.ordens : [];
      setOrdens(list);
      if (Array.isArray(res.orcamentosParaConverter)) {
        setOrcamentosParaConverter(res.orcamentosParaConverter);
      }
      if (res.tenantEmpresa) setTenantEmpresa(res.tenantEmpresa);
      if (res.configFinanceira || res.taxasPagamento) {
        setConfigFinanceira({
          ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
          ...(res.configFinanceira ?? {}),
          ...(res.taxasPagamento ?? {}),
          taxas_credito_parcelas_json: {
            ...DEFAULT_CONFIG_FINANCEIRA_COMPLETA.taxas_credito_parcelas_json,
            ...(res.configFinanceira?.taxas_credito_parcelas_json ?? {}),
            ...(res.taxasPagamento?.taxas_credito_parcelas_json ?? {}),
          },
        });
      }
      if (Array.isArray(res.clientes)) setClientes(res.clientes);
      if (Array.isArray(res.tiposOrcamento)) setTiposOrcamento(res.tiposOrcamento);
      if (Array.isArray(res.machines)) setMachines(res.machines);
      if (Array.isArray(res.substrates)) setSubstrates(res.substrates);
      if (Array.isArray(res.finishes)) setFinishes(res.finishes);
      setSelectedOsId((cur) => cur ?? list[0]?.id ?? null);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar ordens de serviço.")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOrdens();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOrdens]);

  useEffect(() => {
    return subscribeWorkspaceTabCommands((cmd) => {
      if (cmd.type === "focus-os" && cmd.osId) {
        setSelectedOsId(cmd.osId);
        void fetchOrdens();
      } else if (cmd.type === "navigate-root") {
        setSelectedOsId(null);
      }
    });
  }, [fetchOrdens]);

  const handleMoveEtapa = async (os: OrdemServicoRecord, nextEtapa: OsEtapaKanban) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.patch<{
        data: {
          record: OrdemServicoRecord;
          baixaExecutada?: boolean;
          avisosEstoque?: string[];
          leadSyncWarning?: string | null;
        };
      }>(`/api/v1/mg/ordens-servico/${os.id}`, {
        etapaKanban: nextEtapa,
      });

      upsertOsLocal(res.record);

      if (Array.isArray(res.avisosEstoque)) {
        for (const aviso of res.avisosEstoque) {
          toast.warning(aviso);
        }
      }
      if (res.leadSyncWarning) {
        toast.warning(res.leadSyncWarning);
      }

      if (res.baixaExecutada) {
        toast.success(
          `${os.codigoExibicao}: ${t("movida para produção com baixa automática de estoque.")}`,
        );
      } else {
        toast.success(`${os.codigoExibicao} ${t("atualizada.")}`);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Não foi possível mover a O.S.")));
    } finally {
      setSaving(false);
    }
  };

  const handlePatchOs = async (
    os: OrdemServicoRecord,
    patch: Record<string, unknown>,
    successMsg?: string,
  ) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.patch<{
        data: { record: OrdemServicoRecord };
      }>(`/api/v1/mg/ordens-servico/${os.id}`, patch);
      upsertOsLocal(res.record);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Falha ao atualizar Ordem de Serviço.")));
    } finally {
      setSaving(false);
    }
  };

  const handleChangeArte = (os: OrdemServicoRecord, statusArte: OsStatusArte) => {
    void handlePatchOs(os, { statusArte }, `${os.codigoExibicao}: ${t("status da arte atualizado.")}`);
  };

  const handleToggleBloquearSemSinal = (os: OrdemServicoRecord, next: boolean) => {
    void handlePatchOs(os, { bloquearProducaoSemSinal: next });
  };

  const handleToggleChecklist = (os: OrdemServicoRecord, checkId: string, createLabel?: string) => {
    const exists = os.checklist.some((item) => item.id === checkId);
    const nextChecklist = exists
      ? os.checklist.map((item) =>
          item.id === checkId ? { ...item, concluido: !item.concluido } : item,
        )
      : createLabel
        ? [
            ...os.checklist,
            {
              id: checkId,
              texto: createLabel,
              concluido: true,
            },
          ]
        : os.checklist;
    void handlePatchOs(os, { checklist: nextChecklist });
  };

  const handleUpdateEntregaObs = (
    os: OrdemServicoRecord,
    patch: { modalidadeEntrega?: string; instrucoesTecnicas?: string; prazoEntrega?: string },
  ) => {
    void handlePatchOs(os, patch, `${os.codigoExibicao} ${t("atualizada.")}`);
  };

  const handleDismissAlertaPerdido = (os: OrdemServicoRecord) => {
    void handlePatchOs(
      os,
      { alertaNegocioPerdido: false },
      `${os.codigoExibicao}: ${t("alerta dispensado, produção mantida.")}`,
    );
  };

  const handleInactivateOs = async (os: OrdemServicoRecord) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.delete<{
        data: {
          id: string;
          ativo: false;
          parcelasPendentesCanceladas?: number;
          valorPagoMantido?: number;
        };
      }>(`/api/v1/mg/ordens-servico/${os.id}`);
      setOrdens((prev) => prev.filter((item) => item.id !== os.id));
      setSelectedOsId((prev) => (prev === os.id ? null : prev));
      const canceladas = Number(res?.parcelasPendentesCanceladas ?? 0);
      const pagoMantido = Number(res?.valorPagoMantido ?? 0);
      if (pagoMantido > 0) {
        toast.warning(
          `${os.codigoExibicao} arquivada${canceladas > 0 ? ` (${canceladas} parcela(s) pendente(s) cancelada(s))` : ""}. Atenção: ${formatBRL(pagoMantido)} já pago foi mantido no Financeiro — estorne lá se houver devolução ao cliente.`,
        );
      } else if (canceladas > 0) {
        toast.success(
          `${os.codigoExibicao} arquivada e ${canceladas} parcela(s) pendente(s) cancelada(s) no Financeiro.`,
        );
      } else {
        toast.success(`${os.codigoExibicao} ${t("arquivada.")}`);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Não foi possível arquivar a O.S.")));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateOs = async (
    payload: OrdemServicoCreatePayload,
    sourceOrcamentoId?: string,
    opts?: {
      itemIndex?: number;
      selectedItemIndexes?: number[];
      marcarSinalPago?: boolean;
      modalidadeEntrega?: string;
      valorEntrada?: number;
      enviarWhatsappCliente?: boolean;
    },
  ): Promise<boolean> => {
    setSaving(true);
    try {
      const body = sourceOrcamentoId
        ? {
            orcamentoId: sourceOrcamentoId,
            itemIndex: opts?.itemIndex ?? 0,
            ...(opts?.selectedItemIndexes && opts.selectedItemIndexes.length > 0
              ? { selectedItemIndexes: opts.selectedItemIndexes }
              : {}),
            marcarSinalPago: opts?.marcarSinalPago ?? false,
            modalidadeEntrega: opts?.modalidadeEntrega ?? payload.modalidadeEntrega,
            localEntrega: payload.localEntrega,
            ...(opts?.valorEntrada !== undefined ? { valorEntrada: opts.valorEntrada } : {}),
            enviarWhatsappCliente: opts?.enviarWhatsappCliente ?? true,
          }
        : {
            ...payload,
            marcarSinalPago: opts?.marcarSinalPago ?? false,
            enviarWhatsappCliente: opts?.enviarWhatsappCliente ?? true,
          };

      const { data: res } = await apiClient.post<{
        data: {
          record: OrdemServicoRecord;
          created: boolean;
          whatsappSent?: boolean;
          whatsappWarning?: string | null;
        };
      }>("/api/v1/mg/ordens-servico", body);

      upsertOsLocal(res.record);
      setSelectedOsId(res.record.id);
      if (res.whatsappWarning) {
        toast.warning(res.whatsappWarning);
      } else if (res.whatsappSent) {
        toast.success(`${res.record.codigoExibicao} criada e enviada no WhatsApp do cliente!`);
      } else {
        toast.success(
          res.created
            ? `${t("Ordem de Serviço criada:")} ${res.record.codigoExibicao}`
            : `${t("O.S. existente selecionada:")} ${res.record.codigoExibicao}`,
        );
      }
      return true;
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao criar Ordem de Serviço.")));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleRegistrarPagamento = async (payload: OsPagamentoInput): Promise<boolean> => {
    if (!paymentModalOs) return false;
    setSaving(true);
    try {
      const { data: res } = await apiClient.post<{
        data: { record: OrdemServicoRecord };
      }>(`/api/v1/mg/ordens-servico/${paymentModalOs.id}/pagamentos`, payload);
      upsertOsLocal(res.record);
      toast.success(`${paymentModalOs.codigoExibicao}: ${t("pagamento registrado no caixa.")}`);
      return true;
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao registrar pagamento da O.S.")));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDarBaixaPagamento = async (os: OrdemServicoRecord, pagamentoId: string) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.patch<{
        data: { record: OrdemServicoRecord };
      }>(`/api/v1/mg/ordens-servico/${os.id}/pagamentos`, {
        pagamentoId,
        status: "pago",
      });
      upsertOsLocal(res.record);
      toast.success(`${os.codigoExibicao}: ${t("baixa de pagamento confirmada.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao confirmar baixa de pagamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleEstornarPagamento = async (os: OrdemServicoRecord, pagamentoId: string) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.patch<{
        data: { record: OrdemServicoRecord };
      }>(`/api/v1/mg/ordens-servico/${os.id}/pagamentos`, {
        pagamentoId,
        status: "pendente",
      });
      upsertOsLocal(res.record);
      toast.success(`${os.codigoExibicao}: ${t("pagamento estornado para pendente.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao estornar pagamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePagamento = async (os: OrdemServicoRecord, pagamentoId: string) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.delete<{
        data: { record: OrdemServicoRecord };
      }>(`/api/v1/mg/ordens-servico/${os.id}/pagamentos?pagamentoId=${encodeURIComponent(pagamentoId)}`);
      upsertOsLocal(res.record);
      toast.success(`${os.codigoExibicao}: ${t("lançamento removido.")}`);
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao remover lançamento de pagamento.")));
    } finally {
      setSaving(false);
    }
  };

  const handleEmitirFiscal = async (
    os: OrdemServicoRecord,
    tipoDoc: "nfe" | "nfse" | "boleto",
    valorBase: number,
    contactIdOverride?: string | null,
    companyIdOverride?: string | null,
  ) => {
    setSaving(true);
    try {
      const { data: res } = await apiClient.post<{
        data: {
          documento: DocumentoFiscalCobrancaRecord;
          avisoProvedor: string | null;
        };
      }>("/api/v1/mg/fiscal/emitir", {
        tipo_documento: tipoDoc,
        os_id: os.id,
        os_codigo: os.codigoExibicao,
        contact_id: contactIdOverride ?? os.contactId ?? os.cliente.clienteId ?? null,
        ...(companyIdOverride ? { company_id: companyIdOverride } : {}),
        valor_total: Math.max(0.01, valorBase),
        data_vencimento: os.prazoEntrega.slice(0, 10),
        descricao_itens: `${os.quantidade} ${os.unidadeComercial} — ${os.tituloServico}`,
        cliente: os.cliente,
      });

      const doc = res.documento;
      setFullDocsById((prev) => ({ ...prev, [doc.id]: doc }));
      upsertOsLocal({
        ...os,
        ...(contactIdOverride ? { contactId: contactIdOverride } : {}),
        documentosFiscais: [
          doc,
          ...(os.documentosFiscais ?? []).filter((d) => d.id !== doc.id),
        ],
      });
      setFiscalModalDoc(doc);
      if (res.avisoProvedor) toast.warning(res.avisoProvedor);
      else toast.success(`${tipoDoc.toUpperCase()} #${doc.numero} — ${os.codigoExibicao}`);
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 422 &&
        err.code === "mg_cliente_fiscal_obrigatorio"
      ) {
        const details = (err.details ?? {}) as ClienteFiscalPendenteDetails;
        setLinkFiscalState((prev) => ({
          open: true,
          seq: prev.seq + 1,
          details: {
            ...details,
            osId: details.osId ?? os.id,
            orcamentoId: details.orcamentoId ?? os.orcamentoId ?? null,
            clienteSnapshot: {
              ...(details.clienteSnapshot ?? {}),
              nomeRazao:
                details.clienteSnapshot?.nomeRazao ?? os.cliente.nomeRazao,
              cpfCnpj:
                details.clienteSnapshot?.cpfCnpj ?? os.cliente.cpfCnpj ?? null,
            },
          },
          pending: { os, tipoDoc, valorBase },
        }));
      } else {
        toast.error(extractMgApiError(err, t("Erro na emissão fiscal/boleto.")));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDocumentoFiscal = async (doc: OsDocumentoFiscalResumo) => {
    const cached = fullDocsById[doc.id];
    if (cached) {
      setFiscalModalDoc(cached);
      return;
    }
    try {
      const osQuery = doc.os_id ? `?os_id=${encodeURIComponent(doc.os_id)}` : "";
      const { data: res } = await apiClient.get<{
        data: { documentos: DocumentoFiscalCobrancaRecord[] };
      }>(`/api/v1/mg/fiscal/emitir${osQuery}`);
      const found = res.documentos.find((d) => d.id === doc.id);
      if (found) {
        setFullDocsById((prev) => ({ ...prev, [found.id]: found }));
        setFiscalModalDoc(found);
      } else {
        toast.error(t("Documento fiscal não encontrado no histórico."));
      }
    } catch (err) {
      toast.error(extractMgApiError(err, t("Erro ao carregar documento fiscal.")));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <OsWorkspaceView
        ordens={ordens}
        dbOnline
        loading={loading}
        selectedOsId={selectedOsId}
        canSeeOsFinance
        canSeeMaterialCosts={isManagerOrAbove}
        canEmitFiscal={isManagerOrAbove}
        canInactivateOs={isManagerOrAbove}
        canDeletePagamento={isManagerOrAbove}
        empresaCabecalho={tenantEmpresa}
        onSelectOs={setSelectedOsId}
        onRefresh={() => void fetchOrdens()}
        onOpenNewOs={() => setNewOsModalOpen(true)}
        onMoveEtapa={(os, nextEtapa) => void handleMoveEtapa(os, nextEtapa)}
        onChangeArte={handleChangeArte}
        onToggleBloquearSemSinal={handleToggleBloquearSemSinal}
        onToggleChecklist={handleToggleChecklist}
        onUpdateEntregaObs={handleUpdateEntregaObs}
        onDismissAlertaPerdido={handleDismissAlertaPerdido}
        onOpenRegistrarPagamento={(os) => setPaymentModalOs(os)}
        onDarBaixaPagamento={(os, pagId) => void handleDarBaixaPagamento(os, pagId)}
        onEstornarPagamento={(os, pagId) => void handleEstornarPagamento(os, pagId)}
        onDeletePagamento={(os, pagId) => void handleDeletePagamento(os, pagId)}
        onOpenPrintA4={(os, via) => setPrintState({ open: true, os, via })}
        onInactivateOs={(os) => void handleInactivateOs(os)}
        onEmitirFiscal={handleEmitirFiscal}
        onOpenDocumentoFiscal={handleOpenDocumentoFiscal}
      />

      <NovaOsModal
        open={newOsModalOpen}
        onClose={() => setNewOsModalOpen(false)}
        orcamentos={orcamentosParaConverter}
        clientes={clientes}
        produtos={tiposOrcamento}
        catalog={catalog}
        configFinanceira={configFinanceira}
        nextSeq={nextSeq}
        saving={saving}
        onCreateOs={handleCreateOs}
      />

      <RegistrarPagamentoModal
        open={Boolean(paymentModalOs)}
        onClose={() => setPaymentModalOs(null)}
        os={paymentModalOs}
        configFinanceira={configFinanceira}
        saving={saving}
        onSubmit={handleRegistrarPagamento}
      />

      <OsPdfA4Modal
        open={printState.open}
        onClose={() => setPrintState((prev) => ({ ...prev, open: false }))}
        os={printState.os}
        empresa={tenantEmpresa}
        via={printState.via}
        onChangeVia={(via) => setPrintState((prev) => ({ ...prev, via }))}
        onToggleChecklist={(checkId) => {
          if (printState.os) handleToggleChecklist(printState.os, checkId);
        }}
      />

      <FiscalDocumentoA4Modal
        open={Boolean(fiscalModalDoc)}
        onClose={() => setFiscalModalDoc(null)}
        documento={fiscalModalDoc}
        empresa={tenantEmpresa}
      />

      <FiscalClienteLinkModal
        open={linkFiscalState.open}
        instanceKey={linkFiscalState.seq}
        details={linkFiscalState.details}
        tipoDocumento={linkFiscalState.pending?.tipoDoc ?? "nfe"}
        onClose={() =>
          setLinkFiscalState((prev) => ({ ...prev, open: false, pending: null }))
        }
        onLinkedAndResume={async (linked) => {
          const pending = linkFiscalState.pending;
          setLinkFiscalState((prev) => ({ ...prev, open: false, pending: null }));
          if (!pending) return;
          const updatedOs: OrdemServicoRecord = {
            ...pending.os,
            contactId: linked.contactId ?? pending.os.contactId,
            cliente: {
              ...pending.os.cliente,
              clienteId: linked.contactId ?? pending.os.cliente.clienteId,
              nomeRazao: linked.razaoSocial,
              cpfCnpj: linked.cpfCnpj,
            },
          };
          upsertOsLocal(updatedOs);
          await handleEmitirFiscal(
            updatedOs,
            pending.tipoDoc,
            pending.valorBase,
            linked.contactId,
            linked.companyId,
          );
        }}
      />
    </div>
  );
}
