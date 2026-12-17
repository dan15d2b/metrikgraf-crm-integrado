import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { agentConfigSchema, agentPatchSchema } from "@/lib/ai/guardrails-schema";
import {
  AGENT_TOOL_DEFS,
  aplicaModoSilenciosoDaPassagem,
  descricaoDaFerramentaDePassagemSilenciosa,
} from "@/lib/agent-engine/agent/inbound-turn";

const fonte = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("handoff_silencioso — passagem para humano sem mensagem ao cliente", () => {
  it("schema aceita handoff_silencioso com default false e PATCH parcial não o inventa", () => {
    expect(agentConfigSchema.parse({}).handoff_silencioso).toBe(false);
    expect(agentPatchSchema.parse({ config: {} }).config).toEqual({});
    expect(agentPatchSchema.parse({ config: { handoff_silencioso: true } }).config).toEqual({
      handoff_silencioso: true,
    });
  });

  it("modo silencioso desligado preserva a descrição padrão da ferramenta", () => {
    const padrao = AGENT_TOOL_DEFS.request_human_handoff.description as string;
    const tools: Record<string, unknown> = {
      request_human_handoff: { description: padrao, execute: () => "ok" },
    };
    aplicaModoSilenciosoDaPassagem(tools, false, true);
    expect(tools.request_human_handoff).toMatchObject({ description: padrao });
  });

  it("modo silencioso ligado substitui a descrição orientando silêncio sem send_message", () => {
    const tools: Record<string, unknown> = {
      request_human_handoff: {
        description: AGENT_TOOL_DEFS.request_human_handoff.description,
        execute: () => "ok",
      },
    };
    aplicaModoSilenciosoDaPassagem(tools, true, true);
    const desc = (tools.request_human_handoff as { description: string }).description;
    expect(desc).toBe(descricaoDaFerramentaDePassagemSilenciosa(true));
    expect(desc).toContain("MODO SILENCIOSO ATIVO");
    expect(desc).toContain("SEM chamar send_message");
    expect(desc).toContain("por_que");
    expect(desc).toContain("o_que_tentei");
    expect(desc).toContain("cliente_quer");
  });

  it("não recria a ferramenta se handoff_tool_enabled a removeu", () => {
    const tools: Record<string, unknown> = { send_message: { description: "envia" } };
    aplicaModoSilenciosoDaPassagem(tools, true, true);
    expect(tools.request_human_handoff).toBeUndefined();
  });

  it("agent-config.ts lê handoff_silencioso de config jsonb e expõe handoffSilencioso", () => {
    const src = fonte("lib/agent-engine/agent/agent-config.ts");
    expect(src).toContain("handoffSilencioso?: boolean");
    expect(src).toContain("handoffSilencioso: cfg.handoff_silencioso === true");
  });
});
