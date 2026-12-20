import { describe, expect, it } from "vitest";
import { contemCompromissoOperacionalProibido } from "./compromisso-operacional";

describe("trava dura contra compromissos operacionais da IA", () => {
  it("bloqueia a mensagem real do incidente de produção (pagamento + retirada amanhã)", () => {
    const res = contemCompromissoOperacionalProibido(
      "Pode deixar! Amanhã você passa aqui para fazer o pagamento e retirar o material.",
    );
    expect(res.bloqueado).toBe(true);
    expect(res.categorias).toContain("pagamento_retirada");
    expect(res.categorias).toContain("prazo_retirada");
    expect(res.categorias).toContain("producao_fechamento");
  });

  it.each([
    "Pode pagar na retirada sem problema!",
    "Combinamos o pagamento na entrega.",
    "Você pode acertar quando vier buscar o material.",
    "Amanhã já fica pronto para retirada!",
    "Fica pronto em 2 dias úteis, pode passar aqui.",
    "O prazo de produção é de 3 dias úteis.",
    "Já coloquei em produção, te aguardo amanhã para retirar.",
    "Pedido confirmado! Amanhã você pode buscar seu material.",
    "Vou mandar rodar seu material hoje mesmo.",
    "Estaremos te aguardando amanhã na loja para pegar o pedido.",
    "Entregamos amanhã no período da tarde.",
    "Segue a chave pix para dar sinal de 50%.",
  ])("veta promessa/combinação proibida: %s", (frase) => {
    expect(contemCompromissoOperacionalProibido(frase).bloqueado).toBe(true);
  });

  it.each([
    "Olá! Qual material, medida e quantidade você precisa para o orçamento?",
    "Você já tem a arte pronta ou precisa que a gente crie?",
    "Você prefere retirada na loja ou entrega?",
    "Anotei tudo aqui! Já vou preparar o seu orçamento.",
    "Nosso horário de funcionamento é de segunda a sexta das 8h às 18h.",
    "Nosso endereço fica na Rua das Flores, 2054.",
    "Seu horário ficou para 14.30, combinado?",
    "Seu retorno é 15 de outubro de 2026.",
    "Qual a gramatura do papel e vai ser frente e verso (4x4)?",
  ])("não bloqueia triagem/coleta normal nem rotina: %s", (frase) => {
    expect(contemCompromissoOperacionalProibido(frase).bloqueado).toBe(false);
  });
});
