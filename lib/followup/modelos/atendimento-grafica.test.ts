import { describe, expect, it } from "vitest";

import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { mapearChecklist, melhorFluxoPorGatilho } from "@/lib/followup/atendimento";
import { flowGraphSchema } from "@/lib/followup/graph-schema";
import { validateFlowForPublish } from "@/lib/followup/validate-publish";

import {
  MODELOS_DE_ATENDIMENTO,
  MODELOS_DE_FOLLOWUP,
  gatilhosDoModelo,
  modeloPorId,
  perguntasDoModelo,
} from "./index";

const ETAPA_ORCAMENTO = "3af7cd49-2c49-4787-a073-d10134ab0860";

describe("catálogo de modelos pré-configurados de atendimento (gráfica)", () => {
  it("possui 4 roteiros únicos e sem colisão de id ou nome com os follow-ups", () => {
    expect(MODELOS_DE_ATENDIMENTO.length).toBe(4);
    const todos = [...MODELOS_DE_FOLLOWUP, ...MODELOS_DE_ATENDIMENTO];
    expect(new Set(todos.map((m) => m.id)).size).toBe(todos.length);
    expect(new Set(todos.map((m) => m.nome)).size).toBe(todos.length);
  });

  it("localiza cada modelo de atendimento por id via modeloPorId", () => {
    for (const modelo of MODELOS_DE_ATENDIMENTO) {
      expect(modeloPorId(modelo.id)?.id).toBe(modelo.id);
    }
  });

  describe.each(MODELOS_DE_ATENDIMENTO.map((m) => [m.id, m] as const))("%s", (_id, modelo) => {
    it("declara surface atendimento e trigger manual obrigatório", () => {
      expect(modelo.surface).toBe("atendimento");
      expect(modelo.pedeEtapa).toBe(false);
      const trigger = triggerConfigSchema.safeParse(modelo.gatilho({}));
      expect(trigger.success).toBe(true);
      expect(trigger.success && trigger.data.kind).toBe("manual");
    });

    it("passa no flowGraphSchema, no validateFlowForPublish(atendimento) e no mapearChecklist", () => {
      const parsed = flowGraphSchema.safeParse(modelo.grafo);
      expect(parsed.success ? null : parsed.error.issues).toBeNull();

      const validacao = validateFlowForPublish(modelo.grafo, { surface: "atendimento" });
      expect(validacao.ok ? [] : validacao.errors).toEqual([]);

      const checklist = mapearChecklist(modelo.grafo);
      expect(checklist.ok).toBe(true);
    });

    it("quando recebe etapa opcional, incorpora nome e ID no prompt final e continua publicável", () => {
      const grafoComEtapa = modelo.montarGrafo
        ? modelo.montarGrafo({ stageId: ETAPA_ORCAMENTO, stageName: "Fazer Orçamento" })
        : modelo.grafo;

      expect(flowGraphSchema.safeParse(grafoComEtapa).success).toBe(true);
      const validacao = validateFlowForPublish(grafoComEtapa, { surface: "atendimento" });
      expect(validacao.ok ? [] : validacao.errors).toEqual([]);

      const fim = grafoComEtapa.nodes.find((n) => n.type === "end");
      expect(fim?.type === "end" && fim.config.ao_finalizar?.tipo).toBe("ia");
      const prompt = fim?.type === "end" && fim.config.ao_finalizar?.tipo === "ia" ? fim.config.ao_finalizar.prompt ?? "" : "";
      expect(prompt).toContain("Fazer Orçamento");
      expect(prompt).toContain(ETAPA_ORCAMENTO);
      expect(prompt).toContain("crm_move_lead_stage");
    });

    it("tem perguntas, gatilhos e proibições explícitas de preço, prazo e pagamento na retirada", () => {
      expect(perguntasDoModelo(modelo.grafo)).toBeGreaterThanOrEqual(3);
      expect(gatilhosDoModelo(modelo.grafo).length).toBeGreaterThanOrEqual(5);

      const fim = modelo.grafo.nodes.find((n) => n.type === "end");
      const prompt = fim?.type === "end" && fim.config.ao_finalizar?.tipo === "ia" ? fim.config.ao_finalizar.prompt ?? "" : "";
      expect(prompt.toLowerCase()).toContain("nunca");
      expect(prompt.toLowerCase()).toContain("preço");
      expect(prompt.toLowerCase()).toContain("prazo");
      expect(prompt.toLowerCase()).toContain("pagamento na retirada");
      expect(prompt.toLowerCase()).not.toContain("anotou");
      // Nunca citar sistemas legados
      expect(prompt).not.toMatch(/\b(zenith|ge4)\b/i);
    });
  });

  it("roteia corretamente mensagens reais de gráfica pelos gatilhos", () => {
    const fluxos = MODELOS_DE_ATENDIMENTO.map((m) => ({
      id: m.id,
      nome: m.nome,
      gatilhos: gatilhosDoModelo(m.grafo),
    }));

    expect(melhorFluxoPorGatilho(fluxos, "Oi, quero orçamento de cartão de visita e panfleto")?.id).toBe(
      "grafica-atend-orcamento-geral",
    );
    expect(melhorFluxoPorGatilho(fluxos, "Preciso fazer um banner em lona e adesivo para vitrine")?.id).toBe(
      "grafica-atend-comunicacao-visual",
    );
    expect(melhorFluxoPorGatilho(fluxos, "Vocês fazem fachada em ACM com letra caixa luminoso?")?.id).toBe(
      "grafica-atend-fachadas-acm",
    );
    expect(melhorFluxoPorGatilho(fluxos, "Quero enviar arte e conferir meu arquivo para prova digital")?.id).toBe(
      "grafica-atend-envio-arte",
    );
  });
});
