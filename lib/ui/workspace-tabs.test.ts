import { describe, expect, it } from "vitest";
import {
  appendTabFrameParams,
  inferTabMeta,
  stripTabFrameParams,
} from "@/lib/ui/workspace-tabs";

describe("workspace-tabs helpers", () => {
  it("appendTabFrameParams acrescenta __tab=1 e __tabId preservando query params", () => {
    const url = appendTabFrameParams("/app/orcamentos?contactId=abc&leadId=123", "tab-7");
    expect(url).toContain("/app/orcamentos?");
    expect(url).toContain("contactId=abc");
    expect(url).toContain("leadId=123");
    expect(url).toContain("__tab=1");
    expect(url).toContain("__tabId=tab-7");
  });

  it("stripTabFrameParams remove apenas parâmetros internos de aba", () => {
    const clean = stripTabFrameParams("/app/producao?os=99&__tab=1&__tabId=tab-2");
    expect(clean).toBe("/app/producao?os=99");
  });

  it("inferTabMeta identifica rotas principais com chaves deduplicáveis", () => {
    expect(inferTabMeta("/app/inbox?id=conv-1")).toMatchObject({
      kind: "inbox",
      key: "inbox",
      title: "Inbox",
    });
    expect(inferTabMeta("/app/orcamentos?leadId=1")).toMatchObject({
      kind: "orcamentos",
      key: "orcamentos",
      title: "Orçamentos",
    });
    expect(inferTabMeta("/app/producao?os=1")).toMatchObject({
      kind: "producao",
      key: "producao",
      title: "Produção / O.S.",
    });
    expect(inferTabMeta("/app/email")).toMatchObject({
      kind: "gmail",
      key: "gmail",
      title: "Gmail",
    });
    expect(inferTabMeta("/app/financeiro")).toMatchObject({
      kind: "financeiro",
      key: "financeiro",
      title: "Financeiro",
    });
  });
});
