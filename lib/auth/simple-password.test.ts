import { describe, expect, it } from "vitest";
import {
  matchUserEmailByIdentifier,
  normalizeAuthPassword,
  resolveDirectUserLogin,
} from "@/lib/auth/simple-password";

describe("simple-password & username login", () => {
  it("normaliza PIN numérico de 4-5 dígitos e preserva senhas de 6+ caracteres", () => {
    expect(normalizeAuthPassword("1234")).toBe("mgpin::1234");
    expect(normalizeAuthPassword("12345")).toBe("mgpin::12345");
    expect(normalizeAuthPassword("123456")).toBe("123456");
    expect(normalizeAuthPassword("SenhaForte!2026")).toBe("SenhaForte!2026");
  });

  it("gera email interno .local quando usuário é cadastrado sem @", () => {
    expect(resolveDirectUserLogin("Daniel")).toEqual({
      email: "daniel@contcorte.local",
      username: "daniel",
    });
    expect(resolveDirectUserLogin("João Balcão")).toEqual({
      email: "joao.balcao@contcorte.local",
      username: "joao.balcao",
    });
    expect(resolveDirectUserLogin("ana@contcorte.com.br")).toEqual({
      email: "ana@contcorte.com.br",
      username: "ana",
    });
  });

  it("resolve login por username priorizando username exato sobre full_name", () => {
    const users = [
      { email: "britodaniel797@gmail.com", user_metadata: { full_name: "Daniel Brito" } },
      { email: "daniel@contcorte.local", user_metadata: { full_name: "Daniel", username: "daniel" } },
      { email: "maria@contcorte.local", user_metadata: { full_name: "Maria Silva", username: "maria" } },
    ];
    expect(matchUserEmailByIdentifier("Daniel", users)).toBe("daniel@contcorte.local");
    expect(matchUserEmailByIdentifier("daniel", users)).toBe("daniel@contcorte.local");
    expect(matchUserEmailByIdentifier("Maria", users)).toBe("maria@contcorte.local");
    expect(matchUserEmailByIdentifier("britodaniel797@gmail.com", users)).toBe(
      "britodaniel797@gmail.com",
    );
  });
});
