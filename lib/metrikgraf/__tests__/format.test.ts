import { describe, expect, it } from "vitest";
import { formatBRL, formatNumberBR, formatPercentBR, parseBRNumberInput } from "@/lib/metrikgraf/format";

describe("Formatação pt-BR (R$ 0,00, decimais e %)", () => {
  it("formata reais sempre com vírgula e duas casas decimais", () => {
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(0.01)).toBe("R$ 0,01");
    expect(formatBRL(4.8)).toBe("R$ 4,80");
    expect(formatBRL(6.65)).toBe("R$ 6,65");
    expect(formatBRL(70224)).toBe("R$ 70.224,00");
  });

  it("formata números e percentuais sem ponto decimal em inglês", () => {
    expect(formatNumberBR(4.8, 2, 2)).toBe("4,80");
    expect(formatNumberBR(160, 0, 2)).toBe("160");
    expect(formatNumberBR(0.377, 3)).toBe("0,377");
    expect(formatNumberBR(0.6003, 4)).toBe("0,6003");
    expect(formatPercentBR(85)).toBe("85%");
    expect(formatPercentBR(14.7)).toBe("14,7%");
  });

  it("interpreta corretamente entrada digitada em pt-BR ou decimal", () => {
    expect(parseBRNumberInput("70.224,50")).toBe(70224.5);
    expect(parseBRNumberInput("4,8")).toBe(4.8);
    expect(parseBRNumberInput("0,01")).toBe(0.01);
    expect(parseBRNumberInput("R$ 1.250,00")).toBe(1250);
    expect(parseBRNumberInput("4.8")).toBe(4.8);
    expect(parseBRNumberInput("")).toBeNull();
  });
});
