import { describe, expect, it } from "vitest";
import {
  calcularDataEntregaDiasUteis,
  DEFAULT_FERIADOS_CONFIG,
  normalizeConfigGeralGe4,
  renderPropostaTemplate,
} from "../defaults";

describe("Bloco A — Configurações Gerais GE4 (Feriados, Propostas e Normalização)", () => {
  it("renderiza marcadores @VP, @Cont e #dias corretamente nos modelos de proposta", () => {
    const out = renderPropostaTemplate(
      "Prezado(a) @Cont, validade @VP dias e entrega em #dias úteis.",
      { validadeDias: 15, contatoNome: "Greger", prazoDiasUteis: 4 },
    );
    expect(out).toBe("Prezado(a) Greger, validade 15 dias e entrega em 4 dias úteis.");
  });

  it("calcula data de entrega em dias úteis pulando fins de semana e feriados cadastrados", () => {
    // 2026-04-02 é quinta-feira; 2026-04-03 é Sexta-feira Santa (feriado); 04-04 sáb; 04-05 dom
    // +1 dia útil a partir de 2026-04-02 deve cair em segunda-feira 2026-04-06
    const entrega1 = calcularDataEntregaDiasUteis("2026-04-02", 1, DEFAULT_FERIADOS_CONFIG);
    expect(entrega1).toBe("2026-04-06");

    // 2026-04-20 é segunda-feira; 2026-04-21 é Tiradentes (terça feriado)
    // +2 dias úteis a partir de 2026-04-20 deve pular 21/04 e cair em 23/04 (quinta)
    const entrega2 = calcularDataEntregaDiasUteis("2026-04-20", 2, DEFAULT_FERIADOS_CONFIG);
    expect(entrega2).toBe("2026-04-23");
  });

  it("normaliza payload vazio retornando defaults completos da ContCorte", () => {
    const cfg = normalizeConfigGeralGe4({});
    expect(cfg.empresa_grafica_json.cnpj).toBe("02.047.027/0001-65");
    expect(cfg.orcamento_config_json.modelos_proposta.length).toBe(3);
    expect(cfg.feriados_json.length).toBeGreaterThanOrEqual(20);
    expect(cfg.os_estoque_fin_config_json.gerar_etapas_auto_os).toBe(true);
  });
});
