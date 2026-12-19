import { describe, expect, it } from "vitest";
import {
  autoMessagesConfigSchema,
  avaliarMensagemAutomatica,
  estaForaDoExpediente,
  renderizarVariaveisAutoMessage,
} from "./auto-messages";

describe("auto-messages", () => {
  it("dispara saudação em conversa nova e respeita cooldown depois", () => {
    const config = autoMessagesConfigSchema.parse({
      saudacao: {
        ativo: true,
        mensagem: "Olá {{nome}}, bem-vindo à {{empresa}}! Veja nosso catálogo: {{catalogo}}",
        cooldown_horas: 24,
      },
    });

    const agora = new Date("2026-10-14T14:00:00-03:00"); // Quarta 14h
    const primeira = avaliarMensagemAutomatica({
      config,
      agora,
      ultimaInboundAntesEm: null,
      variaveis: {
        nome: "Carlos Silva",
        empresa: "Gráfica Modelo",
        catalogo: "https://exemplo.com/catalogo/grafica",
      },
    });
    expect(primeira?.tipo).toBe("saudacao");
    expect(primeira?.texto).toBe(
      "Olá Carlos, bem-vindo à Gráfica Modelo! Veja nosso catálogo: https://exemplo.com/catalogo/grafica",
    );

    // 2 horas depois, dentro do cooldown -> não reenvia
    const segunda = avaliarMensagemAutomatica({
      config,
      agora: new Date("2026-10-14T16:00:00-03:00"),
      ultimaInboundAntesEm: "2026-10-14T14:00:00-03:00",
      ultimoEnvioPorTipo: { saudacao: "2026-10-14T14:00:00-03:00" },
    });
    expect(segunda).toBeNull();
  });

  it("detecta fora do expediente por horário, fim de semana e feriado", () => {
    const ausencia = autoMessagesConfigSchema.parse({
      ausencia: {
        ativo: true,
        mensagem: "Estamos fora do expediente.",
        horario_inicio: "08:00",
        horario_fim: "18:00",
        dias_uteis: [1, 2, 3, 4, 5],
        incluir_feriados: true,
        feriados: ["2026-07-09"],
      },
    }).ausencia;

    // Quarta 10:30 SP -> dentro do expediente
    expect(estaForaDoExpediente(ausencia, new Date("2026-10-14T10:30:00-03:00"))).toBe(false);
    // Quarta 19:00 SP -> fora do expediente
    expect(estaForaDoExpediente(ausencia, new Date("2026-10-14T19:00:00-03:00"))).toBe(true);
    // Domingo 10:30 SP -> fora do expediente
    expect(estaForaDoExpediente(ausencia, new Date("2026-10-18T10:30:00-03:00"))).toBe(true);
    // Natal 25/12 às 10h -> feriado nacional -> fora do expediente
    expect(estaForaDoExpediente(ausencia, new Date("2026-12-25T10:00:00-03:00"))).toBe(true);
    // Feriado customizado 09/07 às 10h -> fora do expediente
    expect(estaForaDoExpediente(ausencia, new Date("2026-07-09T10:00:00-03:00"))).toBe(true);
  });

  it("prioriza comunicado dentro da janela de datas sobre ausência e saudação", () => {
    const config = autoMessagesConfigSchema.parse({
      saudacao: { ativo: true, mensagem: "Oi!" },
      ausencia: { ativo: true, mensagem: "Fechado agora." },
      comunicado: {
        ativo: true,
        titulo: "Recesso",
        mensagem: "Aviso: entraremos em recesso de 24/12 a 02/01.",
        inicio_em: "2026-12-20T00:00:00-03:00",
        fim_em: "2026-12-26T23:59:59-03:00",
        cooldown_horas: 24,
      },
    });

    const res = avaliarMensagemAutomatica({
      config,
      agora: new Date("2026-12-22T20:00:00-03:00"),
    });
    expect(res?.tipo).toBe("comunicado");
    expect(res?.texto).toContain("recesso");

    // Após o fim do comunicado, cai para ausência (20h)
    const depois = avaliarMensagemAutomatica({
      config,
      agora: new Date("2026-12-28T20:00:00-03:00"),
    });
    expect(depois?.tipo).toBe("ausencia");
  });

  it("limpa espaços antes de pontuação quando {{nome}} está vazio", () => {
    expect(renderizarVariaveisAutoMessage("Olá {{nome}}, tudo bem?", { nome: "" })).toBe(
      "Olá, tudo bem?",
    );
  });
});
