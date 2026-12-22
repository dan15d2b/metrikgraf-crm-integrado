/**
 * MODELOS PRÉ-CONFIGURADOS DE FLUXO DE ATENDIMENTO PARA GRÁFICA & COMUNICAÇÃO VISUAL.
 *
 * Diferente dos follow-ups (que rodam por relógio), estes são roteiros de
 * triagem em tempo real (`surface: "atendimento"`): a IA faz uma pergunta por
 * vez durante a conversa no WhatsApp, guarda cada resposta técnica na ficha do
 * cliente e, ao concluir, move o negócio no funil (ex.: "Fazer Orçamento").
 *
 * Regras operacionais rígidas embutidas em todos os roteiros:
 *  - Papel exclusivo de triagem técnica: coletar especificações completas do serviço.
 *  - Linguagem natural e humana: nunca dizer que é IA nem "vou encaminhar para a equipe".
 *  - Bloqueio total de compromissos: nunca passar preço/estimativa, nunca prometer
 *    prazo de produção ou data de retirada e nunca combinar pagamento na retirada.
 */
import type { ContactFlowFieldType, FlowEdge, FlowGraph, FlowNode } from "@/lib/followup/graph-schema";
import type { EntradaDoModelo, ModeloDeFollowup } from "./tipos";

interface PerguntaSpec {
  key: string;
  label: string;
  question: string;
  type?: ContactFlowFieldType;
  required?: boolean;
  options?: string[];
}

interface RoteiroSpec {
  gatilhos: string[];
  perguntas: PerguntaSpec[];
  notaFim: string;
  promptFinal: string;
  expiraEmHoras?: number;
  maxTentativas?: number;
  podeRecomecar?: boolean;
}

const PASSO_X = 280;

const REGRAS_OPERACIONAIS_BASE =
  "Responda de forma natural, amigável e direta, dizendo apenas que já vai preparar o orçamento. " +
  "REGRAS OBRIGATÓRIAS: não use expressões como 'anotado' ou 'anotei tudo', nunca diga que é inteligência artificial ou robô, nunca diga que vai encaminhar ou passar para a equipe, " +
  "nunca informe preço ou estimativa de valor, nunca prometa prazo de produção ou data de retirada e nunca combine pagamento na retirada.";

function promptDeConclusaoComEtapa(
  entrada: EntradaDoModelo,
  etapaPadrao: string,
  complemento?: string,
): string {
  const destino =
    entrada.stageId && entrada.stageName
      ? `a etapa "${entrada.stageName}" (ID: ${entrada.stageId})`
      : `a etapa "${etapaPadrao}" (se existir no funil)`;

  return [
    `Todos os dados técnicos do pedido foram coletados. Chame imediatamente a ferramenta crm_move_lead_stage movendo o lead para ${destino}.`,
    complemento ?? REGRAS_OPERACIONAIS_BASE,
  ].join(" ");
}

/**
 * Monta um grafo linear válido para `surface: "atendimento"` por construção:
 * `inicio (trigger) → p1..pN (collect) → fim (end)`, todos ligados por `always`.
 */
export function montarRoteiroAtendimento(spec: RoteiroSpec): FlowGraph {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];

  const INICIO = "inicio";
  nodes.push({
    id: INICIO,
    type: "trigger",
    label: "Início da triagem",
    position: { x: 0, y: 0 },
    config: {},
  });

  let anterior = INICIO;
  spec.perguntas.forEach((p, idx) => {
    const id = `pergunta-${idx + 1}`;
    nodes.push({
      id,
      type: "collect",
      label: p.label.slice(0, 60),
      position: { x: PASSO_X * (idx + 1), y: 0 },
      config: {
        key: p.key,
        label: p.label,
        type: p.type ?? "text",
        required: p.required ?? true,
        permite_correcao: true,
        ...(p.options ? { options: p.options } : {}),
        question: p.question,
      },
    });
    edges.push({
      id: `${anterior}__${id}__segue`,
      source: anterior,
      target: id,
      priority: 0,
      condition: { type: "always" },
    });
    anterior = id;
  });

  const FIM = "fim";
  nodes.push({
    id: FIM,
    type: "end",
    label: "Concluir triagem",
    position: { x: PASSO_X * (spec.perguntas.length + 1), y: 0 },
    config: {
      outcome: "converted",
      note: spec.notaFim,
      ao_finalizar: {
        tipo: "ia",
        prompt: spec.promptFinal,
      },
    },
  });
  edges.push({
    id: `${anterior}__${FIM}__segue`,
    source: anterior,
    target: FIM,
    priority: 0,
    condition: { type: "always" },
  });

  return {
    nodes,
    edges,
    settings: {
      max_tentativas_pergunta: spec.maxTentativas ?? 2,
      gatilhos: spec.gatilhos,
      expira_em_horas: spec.expiraEmHoras ?? 72,
      pode_recomecar: spec.podeRecomecar ?? true,
    },
  };
}

const OPCOES_ARTE = [
  "Já tenho arte pronta",
  "Preciso que criem a arte",
  "Preciso ajustar uma arte existente",
];

function grafoTriagemImpressos(entrada: EntradaDoModelo = {}): FlowGraph {
  return montarRoteiroAtendimento({
    gatilhos: [
      "orçamento",
      "orcamento",
      "quanto custa",
      "cartão de visita",
      "cartao de visita",
      "panfleto",
      "folder",
      "bloco",
      "talão",
      "talao",
      "revista",
      "catálogo",
      "catalogo",
      "etiqueta",
      "impresso",
    ],
    perguntas: [
      {
        key: "produto_impresso",
        label: "Produto ou material",
        question:
          "Qual material ou serviço você precisa fazer (ex.: cartão de visita, panfleto, bloco, etiqueta, folder ou revista)?",
      },
      {
        key: "medidas_impresso",
        label: "Tamanho / Formato",
        question: "Qual o tamanho ou formato aproximado em centímetros (largura x altura)?",
      },
      {
        key: "quantidade_impresso",
        label: "Quantidade",
        question: "Qual a quantidade que você precisa?",
      },
      {
        key: "cores_papel_impresso",
        label: "Cores e papel",
        required: false,
        question:
          "Vai ser impressão só frente ou frente e verso, colorido ou preto e branco? Se já tiver preferência de papel ou gramatura, pode me falar.",
      },
      {
        key: "acabamento_impresso",
        label: "Acabamento / Vias",
        required: false,
        question:
          "Precisa de algum acabamento ou detalhe específico (laminação, verniz, dobra, corte especial, numeração, quantidade de vias ou páginas)?",
      },
      {
        key: "arte_impresso",
        label: "Situação da arte",
        type: "select",
        options: OPCOES_ARTE,
        question:
          "Você já tem a arte pronta em arquivo (PDF, Corel ou Illustrator) ou precisa que a gente faça o layout?",
      },
    ],
    notaFim: "Triagem de impressos concluída — dados prontos para orçamento.",
    promptFinal: promptDeConclusaoComEtapa(entrada, "Fazer Orçamento"),
  });
}

function grafoTriagemComunicacaoVisual(entrada: EntradaDoModelo = {}): FlowGraph {
  return montarRoteiroAtendimento({
    gatilhos: [
      "banner",
      "lona",
      "faixa",
      "adesivo",
      "vinil",
      "vitrine",
      "envelopamento",
      "placa",
      "recorte",
      "plotter",
    ],
    perguntas: [
      {
        key: "tipo_peca_cv",
        label: "Tipo de peça",
        question:
          "Qual peça você precisa (ex.: banner, faixa, adesivo em vinil, adesivo para vitrine, placa ou recorte)?",
      },
      {
        key: "medidas_cv",
        label: "Medidas (L x A)",
        question: "Quais são as medidas aproximadas em centímetros ou metros (largura x altura)?",
      },
      {
        key: "quantidade_cv",
        label: "Quantidade",
        question: "Quantas unidades você vai precisar?",
      },
      {
        key: "acabamento_cv",
        label: "Acabamento e instalação",
        question:
          "Qual acabamento precisa (ilhós, bastão com cordão, bainha, laminação ou recorte) e seria só o material ou também com instalação?",
      },
      {
        key: "arte_cv",
        label: "Situação da arte",
        type: "select",
        options: OPCOES_ARTE,
        question:
          "Você já tem o arquivo da arte pronto para enviar ou precisa que a gente monte?",
      },
    ],
    notaFim: "Triagem de comunicação visual concluída — dados prontos para orçamento.",
    promptFinal: promptDeConclusaoComEtapa(entrada, "Fazer Orçamento"),
  });
}

function grafoTriagemFachadasAcm(entrada: EntradaDoModelo = {}): FlowGraph {
  return montarRoteiroAtendimento({
    gatilhos: [
      "fachada",
      "acm",
      "letra caixa",
      "letras caixa",
      "luminoso",
      "letreiro",
      "totem",
      "sinalização",
      "sinalizacao",
      "metalon",
    ],
    perguntas: [
      {
        key: "tipo_fachada",
        label: "Tipo de projeto",
        question:
          "Qual tipo de fachada ou letreiro você está buscando (ex.: revestimento em ACM, letra-caixa, luminoso em LED, placa estruturada ou totem)?",
      },
      {
        key: "medidas_fachada",
        label: "Medidas aproximadas",
        question:
          "Você tem as medidas aproximadas da fachada ou do espaço (largura x altura)? Se tiver uma foto do local, pode enviar aqui também.",
      },
      {
        key: "iluminacao_fachada",
        label: "Iluminação",
        type: "select",
        options: ["Com iluminação LED", "Sem iluminação", "Ainda estou avaliando"],
        question: "O projeto vai ter iluminação em LED ou será sem iluminação?",
      },
      {
        key: "local_instalacao",
        label: "Local da instalação",
        question: "Em qual bairro ou cidade será a instalação e o ponto fica no térreo ou em altura?",
      },
      {
        key: "logo_projeto",
        label: "Logo ou projeto",
        type: "select",
        options: ["Já tenho logo/projeto", "Tenho só a ideia", "Preciso criar o projeto visual"],
        question: "Você já tem o logotipo em arquivo ou projeto pronto, ou ainda vamos montar a ideia?",
      },
    ],
    notaFim: "Triagem de fachada/ACM concluída — dados prontos para orçamento ou medição.",
    promptFinal: promptDeConclusaoComEtapa(entrada, "Fazer Orçamento"),
  });
}

function grafoConferenciaArte(entrada: EntradaDoModelo = {}): FlowGraph {
  const complementoArte =
    "Responda de forma natural, amigável e direta dizendo apenas que já vai conferir o arquivo e dar andamento. " +
    "REGRAS OBRIGATÓRIAS: não use expressões como 'anotado' ou 'anotei tudo', nunca diga que é inteligência artificial ou robô, nunca diga que vai encaminhar ou passar para a equipe, " +
    "nunca informe preço, nunca prometa prazo de envio de prova ou data de produção/retirada e nunca combine pagamento na retirada.";

  return montarRoteiroAtendimento({
    gatilhos: [
      "enviar arte",
      "mandar arte",
      "meu arquivo",
      "enviar arquivo",
      "fazer a arte",
      "criar layout",
      "prova digital",
    ],
    perguntas: [
      {
        key: "referencia_servico",
        label: "Serviço ou orçamento",
        question: "Para eu localizar certinho aqui, a qual serviço ou número de orçamento essa arte se refere?",
      },
      {
        key: "formato_arquivo",
        label: "Situação do arquivo",
        type: "select",
        options: [
          "Vou enviar o arquivo pronto",
          "Preciso que criem do zero",
          "Quero alterar uma arte anterior",
        ],
        question:
          "Você já vai enviar o arquivo pronto (PDF, Corel, Illustrator ou PNG em alta) ou precisa que a gente crie ou ajuste a arte?",
      },
      {
        key: "detalhes_layout",
        label: "Detalhes para a arte",
        required: false,
        question:
          "Se houver algum texto, telefone, Instagram, cor ou observação importante para conferir ou colocar na arte, pode me mandar aqui.",
      },
    ],
    notaFim: "Dados da arte recebidos e organizados na ficha do cliente.",
    promptFinal:
      entrada.stageId && entrada.stageName
        ? promptDeConclusaoComEtapa(entrada, entrada.stageName, complementoArte)
        : `Todos os detalhes da arte foram coletados. ${complementoArte}`,
  });
}

export const MODELOS_DE_ATENDIMENTO_GRAFICA: readonly ModeloDeFollowup[] = [
  {
    id: "grafica-atend-orcamento-geral",
    nicho: "grafica",
    surface: "atendimento",
    nome: "Atendimento · Triagem de Orçamento (Impressos)",
    jornada: "Orçamento",
    resumo:
      "Coleta produto, tamanho, quantidade, cores, acabamento e arte para impressos gráficos e move o lead para Fazer Orçamento sem passar preço ou prazo.",
    oQueDispara:
      "Mensagem com palavras como orçamento, cartão de visita, panfleto, folder, bloco, etiqueta ou revista.",
    pedeEtapa: false,
    etapaDestinoOpcional: true,
    handoffPolicy: "pause",
    gatilho: () => ({ kind: "manual" }),
    grafo: grafoTriagemImpressos(),
    montarGrafo: (entrada) => grafoTriagemImpressos(entrada),
  },
  {
    id: "grafica-atend-comunicacao-visual",
    nicho: "grafica",
    surface: "atendimento",
    nome: "Atendimento · Banners, Lonas e Adesivos",
    jornada: "Comunicação Visual",
    resumo:
      "Coleta tipo de peça, medidas, quantidade, acabamento (ilhós, bastão, laminação), instalação e arte para banners, faixas, adesivos e placas.",
    oQueDispara:
      "Mensagem com palavras como banner, lona, faixa, adesivo, vinil, vitrine, placa ou envelopamento.",
    pedeEtapa: false,
    etapaDestinoOpcional: true,
    handoffPolicy: "pause",
    gatilho: () => ({ kind: "manual" }),
    grafo: grafoTriagemComunicacaoVisual(),
    montarGrafo: (entrada) => grafoTriagemComunicacaoVisual(entrada),
  },
  {
    id: "grafica-atend-fachadas-acm",
    nicho: "grafica",
    surface: "atendimento",
    nome: "Atendimento · Fachadas, ACM e Letras-Caixa",
    jornada: "Fachadas & ACM",
    resumo:
      "Triagem completa para fachadas, ACM, letras-caixa e luminosos: tipo de projeto, medidas aproximadas, iluminação LED, local de instalação e logotipo.",
    oQueDispara:
      "Mensagem com palavras como fachada, ACM, letra-caixa, luminoso, letreiro, totem ou metalon.",
    pedeEtapa: false,
    etapaDestinoOpcional: true,
    handoffPolicy: "pause",
    gatilho: () => ({ kind: "manual" }),
    grafo: grafoTriagemFachadasAcm(),
    montarGrafo: (entrada) => grafoTriagemFachadasAcm(entrada),
  },
  {
    id: "grafica-atend-envio-arte",
    nicho: "grafica",
    surface: "atendimento",
    nome: "Atendimento · Recebimento e Conferência de Arte",
    jornada: "Arte & Arquivo",
    resumo:
      "Organiza o recebimento de arquivos ou informações de layout sem prometer datas de prova, produção ou pagamento na retirada.",
    oQueDispara:
      "Mensagem com palavras como enviar arte, meu arquivo, fazer a arte, criar layout ou prova digital.",
    pedeEtapa: false,
    etapaDestinoOpcional: true,
    handoffPolicy: "pause",
    gatilho: () => ({ kind: "manual" }),
    grafo: grafoConferenciaArte(),
    montarGrafo: (entrada) => grafoConferenciaArte(entrada),
  },
];
