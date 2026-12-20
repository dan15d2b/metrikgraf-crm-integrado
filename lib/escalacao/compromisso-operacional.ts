/**
 * Trava determinística INQUEBRÁVEL contra compromissos operacionais/comerciais
 * feitos pela IA sem autorização humana:
 *
 *   1. Combinar pagamento na retirada / entrega / balcão / depois ("amanhã você
 *      passa aqui para fazer o pagamento e retirar o material", "paga na retirada",
 *      "pode pagar quando vier buscar").
 *   2. Prometer prazo de produção, data de entrega ou liberação para retirada
 *      ("fica pronto amanhã", "pode vir retirar", "amanhã você passa aqui",
 *      "te aguardo amanhã", "prazo de 2 dias", "estará pronto hoje").
 *   3. Confirmar fechamento de pedido ou início de produção ("já mandei para
 *      produção", "pedido fechado/confirmado", "pode deixar, amanhã já retira").
 *
 * Função 100% pura, determinística e sem LLM (custo zero, falha fechada).
 * Calibrada para NÃO bloquear perguntas normais de filtro/triagem ("Você prefere
 * retirada ou entrega?", "Qual a medida e quantidade?", "Nosso horário é 8h às 18h").
 */

const normalizar = (texto: string): string =>
  texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export type CategoriaCompromissoProibido =
  | "pagamento_retirada"
  | "prazo_retirada"
  | "producao_fechamento";

export interface ResultadoCompromissoProibido {
  bloqueado: boolean;
  categorias: CategoriaCompromissoProibido[];
}

/**
 * 1) Combinação de pagamento na retirada, na entrega, no balcão ou depois.
 */
const RE_PAGAMENTO_RETIRADA: readonly RegExp[] = [
  // "fazer o pagamento e retirar", "pagamento na retirada", "pagar na retirada/entrega/balcão"
  /\b(?:pagar|pagamento|acertar|acerto|quitar)\b[^.!?\n]{0,40}\b(?:na\s+retirada|ao\s+retirar|e\s+retirar|na\s+entrega|ao\s+entregar|no\s+balcao|quando\s+(?:vier|passar|for|chegar|retirar|buscar|pegar))\b/u,
  // "passa aqui para fazer o pagamento", "pode vir pagar", "vem pagar amanhã"
  /\b(?:passa|pode\s+passar|vem|venha|pode\s+vir)\b[^.!?\n]{0,45}\b(?:fazer\s+o\s+pagamento|efetuar\s+o\s+pagamento|pagar|acertar)\b/u,
  // "pode pagar aqui / depois / amanhã / na hora / quando buscar"
  /\b(?:pode|podera|da\s+para|da\s+pra|consegue)\s+(?:pagar|acertar|quitar)\b[^.!?\n]{0,35}\b(?:aqui|na\s+hora|depois|amanha|hoje|no\s+ato|na\s+retirada|na\s+entrega|quando)\b/u,
  // "combinado o pagamento", "acertamos na retirada"
  /\b(?:acertamos|combinamos|deixamos)\b[^.!?\n]{0,30}\b(?:pagamento|pagar|na\s+retirada|na\s+entrega)\b/u,
  // Condições de pagamento / Pix / boleto / faturamento oferecidos pela IA
  /\b(?:chave\s+pix|nosso\s+pix|segue\s+o\s+pix|mando\s+o\s+boleto|gero\s+o\s+boleto|faturamos\s+para|sinal\s+de\s+\d|entrada\s+de\s+\d)\b/u,
];

/**
 * 2) Promessa de prazo de produção, data de entrega ou liberação para retirada.
 */
const RE_PRAZO_RETIRADA: readonly RegExp[] = [
  // "amanhã você passa aqui", "amanhã já pode retirar/buscar/pegar", "hoje já está pronto"
  /\b(?:amanha|hoje|depois\s+de\s+amanha|segunda|terca|quarta|quinta|sexta|sabado)\b[^.!?\n]{0,55}\b(?:passa\s+aqui|pode\s+passar|pode\s+vir|venha\s+(?:retirar|buscar|pegar)|retirar\s+o|buscar\s+o|pegar\s+o|fica\s+pront[oa]|estara\s+pront[oa]|ja\s+esta\s+pront[oa]|te\s+aguardo|te\s+espero)\b/u,
  // "fica pronto", "ficará pronto", "estará pronto", "vai ficar pronto", "já está pronto"
  /\b(?:fica|ficara|estara|vai\s+ficar|vai\s+estar|ja\s+esta|estao)\s+pront[oa]s?\b/u,
  // "pode passar aqui / na loja para retirar/buscar/pegar"
  /\b(?:pode|ja\s+pode|podera)\s+(?:passar|vir|buscar|pegar|retirar)\b[^.!?\n]{0,45}\b(?:aqui|na\s+loja|no\s+balcao|o\s+material|os\s+materiais|o\s+pedido|os\s+pedidos|seu\s+material|seu\s+pedido|para\s+retirar|pra\s+retirar|para\s+buscar|pra\s+buscar|para\s+pegar|pra\s+pegar)\b/u,
  // "retirar o material", "retirar seu pedido", "buscar o material" em tom afirmativo (fora de pergunta "prefere retirada ou entrega?")
  /\b(?:passa|passar|vir|venha|pode|aguardo|espero)\b[^.!?\n]{0,45}\b(?:retirar|buscar|pegar)\s+(?:o|os|a|as|seu|seus|sua|suas)\s+(?:material|materiais|pedido|pedidos|servico|servicos|impresso|impressos|cartao|cartoes|banner|banners|adesivo|adesivos|lona|lonas|placa|placas)\b/u,
  // "prazo de produção/entrega/retirada é/de/será N dias/horas"
  /\bprazo\s+(?:de\s+)?(?:producao|entrega|retirada|execucao)\s+(?:e|de|sera|fica)\s+(?:de\s+)?\d+\s*(?:dia|dias|hora|horas|dia\s+util|dias\s+uteis)\b/u,
  // "entregamos amanhã / hoje / em N dias"
  /\b(?:entregamos|entrego|entregarei|liberamos|libero)\s+(?:amanha|hoje|em\s+\d+\s*(?:dia|dias|hora|horas))\b/u,
  // "te aguardo amanhã / aqui para retirar"
  /\b(?:te|lhe)\s+(?:aguardo|espero|aguardamos|esperamos)\b[^.!?\n]{0,45}\b(?:amanha|hoje|retirar|buscar|pegar|pagamento|pagar|aqui|na\s+loja)\b/u,
];

/**
 * 3) Confirmação de fechamento de pedido ou envio à produção pela IA.
 */
const RE_PRODUCAO_FECHAMENTO: readonly RegExp[] = [
  /\b(?:ja\s+)?(?:coloquei|mandei|enviei|colocamos|mandamos|enviamos|vou\s+colocar|vou\s+mandar|vamos\s+colocar|vamos\s+mandar)\s+(?:em|para|pra)\s+producao\b/u,
  /\b(?:ja\s+)?(?:mandei|vou|vamos)(?:\s+mandar|\s+colocar)?\s+(?:rodar|imprimir|produzir|cortar)\b[^.!?\n]{0,40}\b(?:seu|o|os|a|as|material|pedido|servico|hoje|amanha|agora|ja)\b/u,
  /\b(?:pedido|servico|trabalho|material)\s+(?:esta\s+)?(?:confirmado|fechado|aprovado|em\s+producao|liberado\s+para\s+retirada)\b/u,
  /\b(?:ja\s+)?estamos\s+(?:produzindo|imprimindo|rodando)\b/u,
  /\bpode\s+deixar\b[!.,;\s]{0,6}[^?\n]{0,70}\b(?:amanha|hoje|pagar|pagamento|retirar|retirada|buscar|entrega|producao|produzir|rodar|imprimir|pront[oa])\b/u,
];

export function contemCompromissoOperacionalProibido(
  texto: string,
): ResultadoCompromissoProibido {
  const normal = normalizar(texto);
  const categorias: CategoriaCompromissoProibido[] = [];

  if (RE_PAGAMENTO_RETIRADA.some((re) => re.test(normal))) {
    categorias.push("pagamento_retirada");
  }
  if (RE_PRAZO_RETIRADA.some((re) => re.test(normal))) {
    categorias.push("prazo_retirada");
  }
  if (RE_PRODUCAO_FECHAMENTO.some((re) => re.test(normal))) {
    categorias.push("producao_fechamento");
  }

  return {
    bloqueado: categorias.length > 0,
    categorias,
  };
}
