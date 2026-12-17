"use client";

import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";

interface Props {
  agentId: string;
  /** `ai_agents.config.handoff_silencioso` como está no banco (pode ser undefined). */
  inicial: unknown;
  disabled?: boolean;
  aoSalvar?: (ligado: boolean) => void;
}

/**
 * Cartão "Passagem silenciosa para humano" na tela do AGENTE.
 *
 * Quando ligado, o agente transfere a conversa para a fila humana ao chamar
 * `request_human_handoff` SEM enviar mensagem padrão de despedida ao cliente
 * (nem "vou calcular", nem "vou chamar alguém da equipe"), permitindo que o
 * atendente humano responda diretamente na sequência.
 */
export function HandoffSilencioso({ agentId, inicial, disabled, aoSalvar }: Props) {
  const t = useT();
  const [ligado, setLigado] = useState<boolean>(inicial === true);
  const [salvando, setSalvando] = useState(false);

  async function alternar(valor: boolean) {
    const anterior = ligado;
    setLigado(valor);
    setSalvando(true);
    try {
      await apiClient.patch(`/api/v1/ai/agents/${agentId}`, {
        config: { handoff_silencioso: valor },
      });
      toast.success(
        valor
          ? t("Passagem silenciosa ligada — o agente passará ao humano sem mensagem de despedida.")
          : t("Passagem silenciosa desligada — o aviso padrão voltou a ser enviado."),
      );
      aoSalvar?.(valor);
    } catch (err) {
      setLigado(anterior);
      showApiError(err);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h3 className="text-sm font-medium">{t("Passagem silenciosa para humano")}</h3>
        <p className="text-xs text-muted-foreground">
          {t(
            "Quando ligado, ao concluir a triagem ou escalar para um atendente, o agente apenas registra o resumo no CRM, pausa a IA e passa a conversa para a fila humana SEM enviar mensagem ao cliente.",
          )}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Switch
          id="handoff_silencioso"
          checked={ligado}
          onCheckedChange={alternar}
          disabled={disabled || salvando}
        />
        <Label htmlFor="handoff_silencioso">
          {t("Transferir para humano em silêncio (não enviar mensagem final)")}
        </Label>
      </div>
    </Card>
  );
}
