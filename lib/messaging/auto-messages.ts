import { z } from "zod";

export const autoMessageSaudacaoSchema = z.object({
  ativo: z.boolean().default(false),
  mensagem: z.string().max(1500).default(""),
  cooldown_horas: z.number().int().min(1).max(720).default(24),
});

export const autoMessageAusenciaSchema = z.object({
  ativo: z.boolean().default(false),
  mensagem: z.string().max(1500).default(""),
  horario_inicio: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Use o formato HH:MM")
    .default("08:00"),
  horario_fim: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Use o formato HH:MM")
    .default("18:00"),
  /** 0 = Domingo, 1 = Segunda ... 6 = Sábado */
  dias_uteis: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5]),
  incluir_feriados: z.boolean().default(true),
  /** Datas YYYY-MM-DD ou MM-DD tratadas como feriado adicional da empresa */
  feriados: z
    .array(z.string().regex(/^(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})$/))
    .max(60)
    .default([]),
  cooldown_horas: z.number().int().min(1).max(168).default(6),
});

export const autoMessageComunicadoSchema = z.object({
  ativo: z.boolean().default(false),
  titulo: z.string().max(120).default(""),
  mensagem: z.string().max(1500).default(""),
  inicio_em: z.string().nullable().default(null),
  fim_em: z.string().nullable().default(null),
  cooldown_horas: z.number().int().min(1).max(720).default(24),
});

export const autoMessagesConfigSchema = z.object({
  saudacao: autoMessageSaudacaoSchema.default({
    ativo: false,
    mensagem: "",
    cooldown_horas: 24,
  }),
  ausencia: autoMessageAusenciaSchema.default({
    ativo: false,
    mensagem: "",
    horario_inicio: "08:00",
    horario_fim: "18:00",
    dias_uteis: [1, 2, 3, 4, 5],
    incluir_feriados: true,
    feriados: [],
    cooldown_horas: 6,
  }),
  comunicado: autoMessageComunicadoSchema.default({
    ativo: false,
    titulo: "",
    mensagem: "",
    inicio_em: null,
    fim_em: null,
    cooldown_horas: 24,
  }),
  respeitar_tags_bloqueio: z.boolean().default(true),
});

export type AutoMessagesConfig = z.infer<typeof autoMessagesConfigSchema>;
export type TipoMensagemAutomatica = "comunicado" | "ausencia" | "saudacao";

export const DEFAULT_AUTO_MESSAGES_CONFIG: AutoMessagesConfig = autoMessagesConfigSchema.parse({});

export function lerConfigAutoMessages(settings: Record<string, unknown> | null | undefined): AutoMessagesConfig {
  const raw = settings && typeof settings === "object" ? settings.auto_messages : undefined;
  return autoMessagesConfigSchema.catch(DEFAULT_AUTO_MESSAGES_CONFIG).parse(raw ?? {});
}

export function temAlgumaMensagemAutomaticaAtiva(cfg: AutoMessagesConfig): boolean {
  return Boolean(
    (cfg.comunicado.ativo && cfg.comunicado.mensagem.trim()) ||
      (cfg.ausencia.ativo && cfg.ausencia.mensagem.trim()) ||
      (cfg.saudacao.ativo && cfg.saudacao.mensagem.trim()),
  );
}

/** Feriados nacionais fixos do Brasil (MM-DD). */
export const FERIADOS_NACIONAIS_BR = new Set([
  "01-01", // Confraternização Universal
  "04-21", // Tiradentes
  "05-01", // Dia do Trabalho
  "09-07", // Independência do Brasil
  "10-12", // Nossa Senhora Aparecida
  "11-02", // Finados
  "11-15", // Proclamação da República
  "11-20", // Consciência Negra
  "12-25", // Natal
]);

export interface PartesDataLocal {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = Domingo ... 6 = Sábado */
  weekday: number;
  isoDate: string; // YYYY-MM-DD
  monthDay: string; // MM-DD
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function extrairPartesDataLocal(agora: Date, timezone = "America/Sao_Paulo"): PartesDataLocal {
  const tz = timezone.trim() || "America/Sao_Paulo";
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    }).formatToParts(agora);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    }).formatToParts(agora);
  }

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const rawHour = Number(get("hour"));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get("minute"));
  const weekday = WEEKDAY_MAP[get("weekday")] ?? 0;
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");

  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    isoDate: `${year}-${mm}-${dd}`,
    monthDay: `${mm}-${dd}`,
  };
}

function parseHoraMinuto(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function estaForaDoExpediente(
  cfg: AutoMessagesConfig["ausencia"],
  agora: Date,
  timezone = "America/Sao_Paulo",
): boolean {
  const local = extrairPartesDataLocal(agora, timezone);

  // 1) Feriados (nacionais + customizados da empresa)
  const feriadosCustom = new Set(cfg.feriados.map((f) => f.trim()));
  if (feriadosCustom.has(local.isoDate) || feriadosCustom.has(local.monthDay)) {
    return true;
  }
  if (cfg.incluir_feriados && FERIADOS_NACIONAIS_BR.has(local.monthDay)) {
    return true;
  }

  // 2) Dia da semana fora dos dias úteis configurados
  if (!cfg.dias_uteis.includes(local.weekday)) {
    return true;
  }

  // 3) Faixa de horário
  const atualMin = local.hour * 60 + local.minute;
  const inicioMin = parseHoraMinuto(cfg.horario_inicio);
  const fimMin = parseHoraMinuto(cfg.horario_fim);

  if (inicioMin < fimMin) {
    return atualMin < inicioMin || atualMin >= fimMin;
  }
  // Turno noturno (ex.: 22:00 até 06:00)
  return atualMin >= fimMin && atualMin < inicioMin;
}

function passouCooldown(ultimoEnvioIso: string | null | undefined, cooldownHoras: number, agora: Date): boolean {
  if (!ultimoEnvioIso) return true;
  const ms = Date.parse(ultimoEnvioIso);
  if (!Number.isFinite(ms)) return true;
  const diffMs = agora.getTime() - ms;
  return diffMs >= cooldownHoras * 60 * 60 * 1000;
}

export interface VariaveisMensagemAutomatica {
  nome?: string | null;
  empresa?: string | null;
  catalogo?: string | null;
  horario?: string | null;
  endereco?: string | null;
}

export function renderizarVariaveisAutoMessage(
  template: string,
  vars: VariaveisMensagemAutomatica = {},
): string {
  const primeiroNome = (vars.nome ?? "").trim().split(/\s+/)[0] ?? "";
  return template
    .replace(/\{\{\s*nome\s*\}\}/gi, primeiroNome)
    .replace(/\{\{\s*empresa\s*\}\}/gi, (vars.empresa ?? "").trim())
    .replace(/\{\{\s*catalogo\s*\}\}/gi, (vars.catalogo ?? "").trim())
    .replace(/\{\{\s*horario\s*\}\}/gi, (vars.horario ?? "").trim())
    .replace(/\{\{\s*endereco\s*\}\}/gi, (vars.endereco ?? "").trim())
    .replace(/\s+([,!.?])/g, "$1")
    .trim();
}

export interface AvaliacaoAutoMessageInput {
  config: AutoMessagesConfig;
  agora: Date;
  timezone?: string;
  ultimoEnvioPorTipo?: Partial<Record<TipoMensagemAutomatica, string | null>>;
  /** Timestamp da mensagem inbound ANTERIOR a esta (null se for a primeira mensagem da conversa) */
  ultimaInboundAntesEm?: string | null;
  variaveis?: VariaveisMensagemAutomatica;
}

export interface DecisaoAutoMessage {
  tipo: TipoMensagemAutomatica;
  texto: string;
}

/**
 * Avalia qual mensagem automática deve ser disparada (prioridade: Comunicado → Ausência → Saudação).
 * Função 100% pura e determinística.
 */
export function avaliarMensagemAutomatica(input: AvaliacaoAutoMessageInput): DecisaoAutoMessage | null {
  const { config, agora, timezone = "America/Sao_Paulo", ultimoEnvioPorTipo = {}, variaveis } = input;

  // 1) Comunicado temporário (feriado prolongado, promoção, recesso, aviso geral)
  if (config.comunicado.ativo && config.comunicado.mensagem.trim()) {
    const inicioMs = config.comunicado.inicio_em ? Date.parse(config.comunicado.inicio_em) : null;
    const fimMs = config.comunicado.fim_em ? Date.parse(config.comunicado.fim_em) : null;
    const dentroInicio = inicioMs === null || !Number.isFinite(inicioMs) || agora.getTime() >= inicioMs;
    const dentroFim = fimMs === null || !Number.isFinite(fimMs) || agora.getTime() <= fimMs;

    if (
      dentroInicio &&
      dentroFim &&
      passouCooldown(ultimoEnvioPorTipo.comunicado, config.comunicado.cooldown_horas, agora)
    ) {
      const texto = renderizarVariaveisAutoMessage(config.comunicado.mensagem, variaveis);
      if (texto) return { tipo: "comunicado", texto };
    }
  }

  // 2) Ausência / Fora do horário de expediente
  if (config.ausencia.ativo && config.ausencia.mensagem.trim()) {
    if (
      estaForaDoExpediente(config.ausencia, agora, timezone) &&
      passouCooldown(ultimoEnvioPorTipo.ausencia, config.ausencia.cooldown_horas, agora)
    ) {
      const texto = renderizarVariaveisAutoMessage(config.ausencia.mensagem, variaveis);
      if (texto) return { tipo: "ausencia", texto };
    }
  }

  // 3) Saudação de boas-vindas (primeira mensagem ou retorno após período inativo)
  if (config.saudacao.ativo && config.saudacao.mensagem.trim()) {
    const conversaNovaOuInativa = passouCooldown(
      input.ultimaInboundAntesEm ?? null,
      config.saudacao.cooldown_horas,
      agora,
    );
    const podeReenviar = passouCooldown(
      ultimoEnvioPorTipo.saudacao,
      config.saudacao.cooldown_horas,
      agora,
    );
    if (conversaNovaOuInativa && podeReenviar) {
      const texto = renderizarVariaveisAutoMessage(config.saudacao.mensagem, variaveis);
      if (texto) return { tipo: "saudacao", texto };
    }
  }

  return null;
}
