import { describe, expect, it } from "vitest";
import { gerarTokenPublicoOs, validarTokenPublicoOs } from "./publicToken";

describe("publicToken O.S.", () => {
  const sampleId = "3af7cd49-2c49-4787-a073-d10134ab0860";

  it("gera token compatível com URL limpa e valida o UUID original", () => {
    const token = gerarTokenPublicoOs(sampleId);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(validarTokenPublicoOs(token)).toBe(sampleId);
  });

  it("rejeita token adulterado ou malformado", () => {
    const token = gerarTokenPublicoOs(sampleId);
    const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    expect(validarTokenPublicoOs(tampered)).toBeNull();
    expect(validarTokenPublicoOs("invalido")).toBeNull();
    expect(validarTokenPublicoOs(`${sampleId}_123`)).toBeNull();
  });
});
