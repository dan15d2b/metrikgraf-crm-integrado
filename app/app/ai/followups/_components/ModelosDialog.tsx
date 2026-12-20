"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { useEtapasDeGatilho } from "@/hooks/followup/useEtapasDeGatilho";
import { useInstalarModelo } from "@/hooks/followup/useInstalarModelo";
import type { FollowupFlowSurface } from "@/lib/followup/api-schemas";
import {
  MODELOS_DE_ATENDIMENTO,
  MODELOS_DE_FOLLOWUP,
  gatilhosDoModelo,
  horizonteDoModeloMs,
  perguntasDoModelo,
  toquesDoModelo,
  type ModeloDeFollowup,
} from "@/lib/followup/modelos";
import { Clock, Lightning, ListChecks, PaperPlaneTilt } from "@/lib/ui/icons";

/**
 * A GALERIA DE MODELOS — porta de entrada com fluxos prontos para Follow-ups
 * e para Fluxos de atendimento (triagem guiada por perguntas em tempo real).
 *
 * O catálogo é dado estático do produto; quem grava continua sendo a rota
 * `POST /api/v1/ai/followup-flows/from-model` (recebe apenas `model_id` e
 * opcionalmente `stage_id`, nunca o grafo).
 */
interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nomes dos fluxos que a organização já tem — marca o modelo já instalado. */
  nomesExistentes: string[];
  /** Superfície atual (`atendimento` abre os roteiros de triagem; padrão = follow-up). */
  surface?: FollowupFlowSurface;
}

const DIA_MS = 86_400_000;
const ETAPA_PADRAO_VALUE = "__default__";

function horizonteLegivel(ms: number, t: (texto: string) => string): string {
  const dias = Math.round(ms / DIA_MS);
  if (dias < 31) return dias <= 1 ? `1 ${t("dia")}` : `${dias} ${t("dias")}`;
  const meses = Math.round(dias / 30);
  return meses <= 1 ? `1 ${t("mês")}` : `${meses} ${t("meses")}`;
}

export function ModelosDialog({ open, onOpenChange, nomesExistentes, surface }: Props) {
  const t = useT();
  const router = useRouter();
  const instalar = useInstalarModelo();
  const [etapaPorModelo, setEtapaPorModelo] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<{ modelo: string; mensagem: string } | null>(null);

  const deAtendimento = surface === "atendimento";
  const modelos = deAtendimento ? MODELOS_DE_ATENDIMENTO : MODELOS_DE_FOLLOWUP;
  const baseHref = deAtendimento ? "/app/ai/atendimento" : "/app/ai/followups";

  const { etapas, carregando } = useEtapasDeGatilho(open);

  const porFunil = etapas.reduce<Array<{ id: string; nome: string; etapas: typeof etapas }>>(
    (grupos, etapa) => {
      const grupo = grupos.find((g) => g.id === etapa.pipelineId);
      if (grupo) grupo.etapas.push(etapa);
      else grupos.push({ id: etapa.pipelineId, nome: etapa.pipelineName, etapas: [etapa] });
      return grupos;
    },
    [],
  );

  // Para modelos de atendimento, sugere automaticamente a etapa "Fazer Orçamento"
  // (ou qualquer etapa com "orçamento" no nome) caso exista no funil da empresa.
  const etapaOrcamentoSugerida =
    etapas.find((e) => /fazer\s+or[çc]amento/i.test(e.stageName))?.stageId ??
    etapas.find((e) => /or[çc]amento/i.test(e.stageName))?.stageId;

  const etapaSelecionadaPara = (modelo: ModeloDeFollowup): string | undefined => {
    const manual = etapaPorModelo[modelo.id];
    if (manual === ETAPA_PADRAO_VALUE) return undefined;
    if (manual) return manual;
    if (modelo.etapaDestinoOpcional && etapaOrcamentoSugerida) return etapaOrcamentoSugerida;
    return undefined;
  };

  const aoInstalar = (modelo: ModeloDeFollowup) => {
    setErro(null);
    const stageId =
      modelo.pedeEtapa || modelo.etapaDestinoOpcional ? etapaSelecionadaPara(modelo) : undefined;

    instalar.mutate(
      {
        model_id: modelo.id,
        ...(stageId ? { stage_id: stageId } : {}),
      },
      {
        onSuccess: (criado) => {
          onOpenChange(false);
          router.push(`${baseHref}/${criado.id}`);
        },
        onError: (err: unknown) => {
          setErro({
            modelo: modelo.id,
            mensagem:
              err instanceof Error && err.message
                ? t(err.message)
                : t("Não consegui instalar o modelo. Tente de novo."),
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {deAtendimento ? t("Modelos prontos de atendimento") : t("Modelos prontos")}
          </DialogTitle>
          <DialogDescription>
            {deAtendimento
              ? t(
                  "Roteiros de triagem pré-configurados para gráfica e comunicação visual. A IA faz as perguntas técnicas em ordem, sem passar preço, prazo ou combinar pagamento, e o fluxo nasce como rascunho para você revisar antes de publicar.",
                )
              : t(
                  "Fluxos com os textos já escritos para resgatar orçamentos, aprovação de arte e avisos de retirada de material. Instalar não manda mensagem para ninguém: o fluxo nasce como rascunho para você revisar.",
                )}
          </DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-3">
          {modelos.map((modelo) => {
            const jaInstalado = nomesExistentes.includes(modelo.nome);
            const etapaEscolhida = etapaSelecionadaPara(modelo);
            const faltaEtapa = modelo.pedeEtapa && !etapaEscolhida;
            const instalando = instalar.isPending && instalar.variables?.model_id === modelo.id;
            const gatilhos = deAtendimento ? gatilhosDoModelo(modelo.grafo) : [];
            const mostrarSeletorEtapa = modelo.pedeEtapa || Boolean(modelo.etapaDestinoOpcional);

            return (
              <li
                key={modelo.id}
                data-testid={`modelo-${modelo.id}`}
                className="flex flex-col gap-3 rounded-lg border border-border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">{t(modelo.jornada)}</Badge>
                      <h3 className="font-medium">{modelo.nome}</h3>
                    </div>
                    <p className="mt-1 text-sm text-text-muted">{t(modelo.resumo)}</p>
                  </div>
                  {jaInstalado && <Badge variant="success">{t("Já instalado")}</Badge>}
                </div>

                {deAtendimento ? (
                  <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-text-muted">
                    <div className="flex items-center gap-1.5">
                      <ListChecks size={13} aria-hidden />
                      <dt className="sr-only">{t("Perguntas")}</dt>
                      <dd>
                        {perguntasDoModelo(modelo.grafo)} {t("perguntas guiadas em ordem")}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Lightning size={13} aria-hidden />
                      <dt className="sr-only">{t("Palavras-gatilho")}</dt>
                      <dd>
                        {gatilhos.length} {t("palavras-gatilho prontas")}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-text-muted">
                    <div className="flex items-center gap-1.5">
                      <PaperPlaneTilt size={13} aria-hidden />
                      <dt className="sr-only">{t("Mensagens")}</dt>
                      <dd>
                        {toquesDoModelo(modelo.grafo)} {t("mensagens, se ninguém responder")}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock size={13} aria-hidden />
                      <dt className="sr-only">{t("Duração")}</dt>
                      <dd>
                        {t("acompanha por")} {horizonteLegivel(horizonteDoModeloMs(modelo.grafo), t)}
                      </dd>
                    </div>
                  </dl>
                )}

                <p className="text-xs text-text-muted">
                  <span className="font-medium text-text">{t("Dispara quando")}:</span>{" "}
                  {t(modelo.oQueDispara)}
                </p>

                {deAtendimento && gatilhos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {gatilhos.slice(0, 6).map((palavra) => (
                      <span
                        key={palavra}
                        className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-text-muted"
                      >
                        {palavra}
                      </span>
                    ))}
                    {gatilhos.length > 6 && (
                      <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] text-text-muted">
                        +{gatilhos.length - 6}
                      </span>
                    )}
                  </div>
                )}

                {mostrarSeletorEtapa && (
                  <div className="space-y-1.5">
                    <Label htmlFor={`etapa-${modelo.id}`} className="block text-xs">
                      {modelo.pedeEtapa
                        ? t("Etapa do funil que dispara")
                        : t("Etapa para mover ao concluir (opcional)")}
                    </Label>
                    <Select
                      value={
                        etapaPorModelo[modelo.id] ??
                        etapaEscolhida ??
                        (modelo.etapaDestinoOpcional ? ETAPA_PADRAO_VALUE : "")
                      }
                      onValueChange={(v) =>
                        setEtapaPorModelo((antes) => ({ ...antes, [modelo.id]: v }))
                      }
                    >
                      <SelectTrigger id={`etapa-${modelo.id}`}>
                        <SelectValue
                          placeholder={
                            carregando
                              ? t("Carregando etapas…")
                              : modelo.pedeEtapa
                                ? t("Escolha a etapa")
                                : t("Usar padrão (Fazer Orçamento)")
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {modelo.etapaDestinoOpcional && (
                          <SelectItem value={ETAPA_PADRAO_VALUE}>
                            {t("Padrão (procurar etapa Fazer Orçamento)")}
                          </SelectItem>
                        )}
                        {porFunil.map((funil) => (
                          <SelectGroup key={funil.id}>
                            <SelectLabel>{funil.nome}</SelectLabel>
                            {funil.etapas.map((etapa) => (
                              <SelectItem key={etapa.stageId} value={etapa.stageId}>
                                {etapa.stageName} · {etapa.pipelineName}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {erro?.modelo === modelo.id && (
                  <p role="alert" data-testid="erro-do-modelo" className="text-sm text-error-fg">
                    {erro.mensagem}
                  </p>
                )}

                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => aoInstalar(modelo)}
                    disabled={instalando || faltaEtapa}
                  >
                    {instalando ? t("Instalando…") : t("Instalar")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="rounded-md bg-surface-elevated p-3 text-xs text-text-muted">
          {deAtendimento
            ? t(
                "Depois de instalar: revise as perguntas e as palavras-gatilho no construtor e clique em Publicar. Assim que publicado, o roteiro entra em ação automaticamente quando o cliente mandar uma das palavras-gatilho no WhatsApp.",
              )
            : t(
                "Depois de instalar: revise os textos no construtor, clique em Publicar e ligue o fluxo no seu agente (Agentes › Follow-up). Sem um agente publicado armando o fluxo, o gatilho automático não dispara.",
              )}
        </p>
      </DialogContent>
    </Dialog>
  );
}
