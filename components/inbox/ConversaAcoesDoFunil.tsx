"use client";

import { useMemo, useContext, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient, QueryClientContext } from "@tanstack/react-query";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { useT } from "@/hooks/i18n/useT";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calculator, CaretDown, CheckCircle, ArrowRight, Clock, Warning } from "@/lib/ui/icons";
import { FileText, XCircle } from "lucide-react";
import { useProvasDaConversa } from "@/hooks/inbox/useProvas";
import { ModalEnviarProva } from "@/components/inbox/ModalEnviarProva";
import { LoseLeadDialog } from "@/components/kanban/LoseLeadDialog";
import { ModalAgendarInstalacao } from "@/components/inbox/ModalAgendarInstalacao";
import { openWorkspaceTab } from "@/lib/ui/workspace-tabs";

interface StageInfo {
  id: string;
  name: string;
  is_won?: boolean;
  is_lost?: boolean;
  position?: number;
}

interface LeadSummary {
  id: string;
  title: string;
  status: string;
  stage_id?: string;
  etapa_nome?: string | null;
  pipeline_id: string;
  etapas_do_funil?: StageInfo[];
}

interface Props {
  contactId: string | null;
  conversationId: string;
}

export function ConversaAcoesDoFunil(props: Props) {
  const qc = useContext(QueryClientContext);
  if (!qc) return null;
  return <ConversaAcoesDoFunilInner {...props} />;
}

function ConversaAcoesDoFunilInner({ contactId, conversationId }: Props) {
  const t = useT();
  const qc = useQueryClient();
  const [modalProvaAberta, setModalProvaAberta] = useState(false);

  // Modais de Perda (Não Fechou) e Agendamento
  const [modalPerdaAberta, setModalPerdaAberta] = useState(false);
  const [targetLostStageId, setTargetLostStageId] = useState<string>("");

  const [modalAgendamentoAberta, setModalAgendamentoAberta] = useState(false);
  const [targetAgendarStageId, setTargetAgendarStageId] = useState<string>("");

  const { data: provas } = useProvasDaConversa(conversationId);
  const provaMaisRecente = provas && provas.length > 0 ? provas[0] : null;

  const { data: summary, isLoading } = useQuery({
    queryKey: ["crm-summary", contactId],
    queryFn: async () => {
      if (!contactId) return null;
      const res = await apiClient.get<{
        data: { leads: LeadSummary[] };
      }>(`/api/v1/contacts/${contactId}/crm-summary`);
      return res.data;
    },
    enabled: Boolean(contactId),
    staleTime: 10_000,
  });

  const lead = useMemo(() => {
    if (!summary?.leads || summary.leads.length === 0) return null;
    return summary.leads.find((l) => l.status === "open") ?? summary.leads[0];
  }, [summary]);

  const etapas = useMemo(() => lead?.etapas_do_funil ?? [], [lead?.etapas_do_funil]);
  const etapaAtualNome = lead?.etapa_nome ?? "";
  const etapaAtualId = lead?.stage_id;

  const qsOrcamento = new URLSearchParams();
  if (lead?.id) qsOrcamento.set("leadId", lead.id);
  if (contactId) qsOrcamento.set("contactId", contactId);
  if (conversationId) qsOrcamento.set("conversationId", conversationId);
  const queryOrcamento = qsOrcamento.toString();
  const novoOrcamentoHref = queryOrcamento ? `/app/orcamentos?${queryOrcamento}` : "/app/orcamentos";

  const moveMutation = useMutation({
    mutationFn: async ({ leadId, nextStageId }: { leadId: string; nextStageId: string }) => {
      await apiClient.post("/api/v1/leads/bulk", {
        action: "move",
        lead_ids: [leadId],
        params: { stage_id: nextStageId },
      });
    },
    onSuccess: (_, vars) => {
      const targetStage = etapas.find((s) => s.id === vars.nextStageId);
      toast.success(
        `${t("Funil atualizado:")} ${targetStage?.name ?? t("Etapa alterada com sucesso!")}`
      );
      void qc.invalidateQueries({ queryKey: ["crm-summary", contactId] });
      void qc.invalidateQueries({ queryKey: ["board"] });
      void qc.invalidateQueries({ queryKey: ["conversation", conversationId] });
      void qc.invalidateQueries({ queryKey: ["crm-side-panel"] });
      void qc.invalidateQueries({ queryKey: ["conversations"] });
      void qc.invalidateQueries({ queryKey: ["conversation-counts"] });
    },
    onError: (err: unknown) => {
      console.error("[ConversaAcoesDoFunil] Falha ao mover lead:", err);
      const msg = extractMgApiError(err, t("Não foi possível mover o lead no funil."));
      if (
        err instanceof ApiError &&
        (err.code === "mg_orcamento_nao_enviado_whatsapp" ||
          err.code === "mg_os_obrigatoria_producao")
      ) {
        toast.error(msg, {
          action: {
            label: t("Abrir Orçamento"),
            onClick: () => {
              openWorkspaceTab({
                href: novoOrcamentoHref,
                kind: "orcamentos",
                key: `orcamento-novo-${conversationId || contactId || Date.now()}`,
                title: lead?.title ? `Orçamento • ${lead.title.slice(0, 18)}` : "Novo Orçamento",
                allowMultiple: true,
              });
            },
          },
        });
        return;
      }
      toast.error(msg);
    },
  });

  const handleMudarEtapa = (targetStage: StageInfo) => {
    if (!lead) return;

    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const nomeEtapa = norm(targetStage.name);

    // 1. Etapa de Não Fechou / Perdido -> abre modal de seleção de motivo
    if (
      targetStage.is_lost ||
      nomeEtapa.includes("nao fechou") ||
      nomeEtapa.includes("não fechou") ||
      nomeEtapa.includes("perdido")
    ) {
      setTargetLostStageId(targetStage.id);
      setModalPerdaAberta(true);
      return;
    }

    // 2. Etapa de Pronto para Instalação / Entrega -> abre pop-up do calendário
    if (
      targetStage.id === "7e9ce3af-96f4-495c-92a4-876fa8a82c7d" ||
      nomeEtapa.includes("instalacao") ||
      nomeEtapa.includes("instalação") ||
      (nomeEtapa.includes("pronto") && nomeEtapa.includes("entrega"))
    ) {
      setTargetAgendarStageId(targetStage.id);
      setModalAgendamentoAberta(true);
      return;
    }

    // 3. Etapa normal -> move direto
    moveMutation.mutate({ leadId: lead.id, nextStageId: targetStage.id });
  };

  const proximasEtapasSugeridas = useMemo(() => {
    if (!lead || etapas.length === 0) return [];

    const norm = (str: string) =>
      str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const atual = norm(etapaAtualNome);

    let sugeridas: StageInfo[] = [];

    if (atual.includes("lead") || atual.includes("entrada")) {
      sugeridas = etapas.filter((e) => norm(e.name).includes("orcamento") || norm(e.name).includes("orçamento"));
    } else if (atual.includes("orcamento") || atual.includes("orçamento")) {
      sugeridas = etapas.filter(
        (e) => norm(e.name).includes("acompanhar") || norm(e.name).includes("producao") || norm(e.name).includes("produção")
      );
    } else if (atual.includes("acompanhar")) {
      sugeridas = etapas.filter(
        (e) => norm(e.name).includes("producao") || norm(e.name).includes("produção")
      );
    } else if (atual.includes("producao") || atual.includes("produção")) {
      sugeridas = etapas.filter(
        (e) =>
          norm(e.name).includes("retirada") ||
          norm(e.name).includes("entrega") ||
          norm(e.name).includes("instalacao") ||
          norm(e.name).includes("instalação") ||
          norm(e.name).includes("concluido") ||
          norm(e.name).includes("concluído")
      );
    } else if (atual.includes("retirada") || atual.includes("entrega") || atual.includes("instalacao") || atual.includes("instalação")) {
      sugeridas = etapas.filter(
        (e) => norm(e.name).includes("concluido") || norm(e.name).includes("concluído")
      );
    }

    // Se a regra específica não achou, pega as próximas 2 etapas na ordem
    if (sugeridas.length === 0 && etapaAtualId) {
      const idx = etapas.findIndex((e) => e.id === etapaAtualId);
      if (idx >= 0 && idx < etapas.length - 1) {
        sugeridas = etapas.slice(idx + 1, idx + 3).filter((e) => !e.is_lost);
      }
    }

    return sugeridas.filter((e) => e.id !== etapaAtualId);
  }, [lead, etapas, etapaAtualNome, etapaAtualId]);

  if (isLoading) return null;

  return (
    <>
      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Botão de Envio de Prova / Selo de Status da Prova */}
        {provaMaisRecente ? (
          provaMaisRecente.status === "pendente" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setModalProvaAberta(true)}
              className="h-7 cursor-pointer rounded-md px-2 text-xs font-semibold border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors"
              title={t("Clique para ver ou reenviar a prova digital")}
            >
              <Clock size={12} className="mr-1 text-amber-600" aria-hidden />
              <span>
                {t("Prova")} {provaMaisRecente.os_number ? `(#${provaMaisRecente.os_number})` : ""}
              </span>
            </Button>
          ) : provaMaisRecente.status === "aprovada" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setModalProvaAberta(true)}
              className="h-7 cursor-pointer rounded-md px-2 text-xs font-semibold border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors"
              title={t("Arte aprovada pelo cliente. Clique para enviar nova prova se necessário.")}
            >
              <CheckCircle size={12} className="mr-1 text-emerald-600" aria-hidden />
              <span>
                {t("Aprovada")} {provaMaisRecente.os_number ? `(#${provaMaisRecente.os_number})` : ""}
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setModalProvaAberta(true)}
              className="h-7 cursor-pointer rounded-md px-2 text-xs font-semibold border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 transition-colors"
              title={t("Cliente solicitou ajuste na arte. Clique para enviar nova versão.")}
            >
              <Warning size={12} className="mr-1 text-rose-600" aria-hidden />
              <span>
                {t("Ajuste")} {provaMaisRecente.os_number ? `(#${provaMaisRecente.os_number})` : ""}
              </span>
            </Button>
          )
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setModalProvaAberta(true)}
            className="h-7 cursor-pointer rounded-md px-2 text-xs font-medium text-slate-700 bg-surface-elevated/70 hover:bg-muted border-border transition-colors"
            title={t("Enviar prova digital (arte/layout) para aprovação formal do cliente")}
          >
            <FileText className="mr-1 size-3 text-blue-600" aria-hidden />
            <span>{t("Prova Digital")}</span>
          </Button>
        )}

        {/* Atalho direto para Novo Orçamento Técnico MetrikGraf */}
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-7 cursor-pointer rounded-md px-2 text-xs font-medium text-slate-700 bg-surface-elevated/70 hover:bg-muted border-border transition-colors"
          title={t("Criar novo orçamento técnico MetrikGraf para este atendimento")}
        >
          <Link
            href={novoOrcamentoHref}
            data-testid="inbox-novo-orcamento-btn"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              if (typeof window !== "undefined" && window.innerWidth < 768) return;
              e.preventDefault();
              openWorkspaceTab({
                href: novoOrcamentoHref,
                kind: "orcamentos",
                key: `orcamento-novo-${conversationId || contactId || Date.now()}`,
                title: lead?.title ? `Orçamento • ${lead.title.slice(0, 18)}` : "Novo Orçamento",
                allowMultiple: true,
              });
            }}
          >
            <Calculator size={12} className="mr-1 text-accent" aria-hidden />
            <span>{t("Novo orçamento")}</span>
          </Link>
        </Button>

        {/* Etapas do Funil */}
        {lead && (
          <div className="flex items-center gap-1.5 max-md:hidden">
            {etapaAtualNome && (
              <Badge
                variant="outline"
                className="h-7 border-border/80 bg-surface-elevated/60 px-2 text-xs font-semibold text-foreground"
                title={`${t("Etapa atual no Funil:")} ${etapaAtualNome}`}
              >
                <span className="max-w-[120px] truncate">{etapaAtualNome}</span>
              </Badge>
            )}

            {proximasEtapasSugeridas.map((etapa) => (
              <Button
                key={etapa.id}
                type="button"
                size="sm"
                variant="secondary"
                disabled={moveMutation.isPending}
                onClick={() => handleMudarEtapa(etapa)}
                className="h-7 cursor-pointer rounded-md px-2 text-xs font-medium bg-accent/15 text-accent hover:bg-accent/25 hover:text-accent-foreground transition-colors disabled:opacity-50"
                title={`${t("Mover para")} ${etapa.name}`}
              >
                <ArrowRight size={12} className="mr-1" aria-hidden />
                <span className="max-w-[130px] truncate">{etapa.name}</span>
              </Button>
            ))}

            {etapas.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 cursor-pointer text-muted-foreground hover:text-foreground"
                    title={t("Mover para outra etapa do funil")}
                  >
                    <CaretDown size={13} weight="bold" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {etapas
                    .filter((e) => e.id !== etapaAtualId)
                    .map((e) => (
                      <DropdownMenuItem
                        key={e.id}
                        onClick={() => handleMudarEtapa(e)}
                        className="flex cursor-pointer items-center justify-between text-xs py-1.5"
                      >
                        <span className="truncate">{e.name}</span>
                        {e.is_won && <CheckCircle size={13} className="text-emerald-500 shrink-0 ml-1" />}
                        {e.is_lost && <XCircle size={13} className="text-rose-500 shrink-0 ml-1" />}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>

      <ModalEnviarProva
        open={modalProvaAberta}
        onOpenChange={setModalProvaAberta}
        conversationId={conversationId}
        contactId={contactId}
      />

      {lead && (
        <>
          <LoseLeadDialog
            open={modalPerdaAberta}
            onOpenChange={setModalPerdaAberta}
            pipelineId={lead.pipeline_id}
            leadId={lead.id}
            leadLabel={lead.title}
            onConfirm={async (lostReason: string) => {
              const targetStage = targetLostStageId || lead.stage_id;
              await apiClient.post("/api/v1/leads/bulk", {
                action: "move",
                lead_ids: [lead.id],
                params: {
                  stage_id: targetStage,
                  lost_reason: lostReason,
                },
              });
              toast.success(t("Negócio marcado como Não Fechou com sucesso."));
              void qc.invalidateQueries({ queryKey: ["crm-summary", contactId] });
              void qc.invalidateQueries({ queryKey: ["board"] });
              void qc.invalidateQueries({ queryKey: ["conversation", conversationId] });
              void qc.invalidateQueries({ queryKey: ["crm-side-panel"] });
            }}
            onPerdido={() => {
              void qc.invalidateQueries({ queryKey: ["crm-summary", contactId] });
              void qc.invalidateQueries({ queryKey: ["board"] });
              void qc.invalidateQueries({ queryKey: ["conversation", conversationId] });
              void qc.invalidateQueries({ queryKey: ["crm-side-panel"] });
            }}
          />

          <ModalAgendarInstalacao
            open={modalAgendamentoAberta}
            onOpenChange={setModalAgendamentoAberta}
            leadId={lead.id}
            leadTitle={lead.title}
            stageId={targetAgendarStageId}
            contactId={contactId}
            conversationId={conversationId}
            onSuccess={() => {
              void qc.invalidateQueries({ queryKey: ["crm-summary", contactId] });
              void qc.invalidateQueries({ queryKey: ["board"] });
              void qc.invalidateQueries({ queryKey: ["conversation", conversationId] });
              void qc.invalidateQueries({ queryKey: ["conversations"] });
              void qc.invalidateQueries({ queryKey: ["conversation-counts"] });
            }}
          />
        </>
      )}
    </>
  );
}
