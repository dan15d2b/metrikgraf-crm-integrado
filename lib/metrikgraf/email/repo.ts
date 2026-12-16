import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptEmailSecret, encryptEmailSecret } from "@/lib/metrikgraf/email/crypto";
import type { EmailConnectionConfig } from "@/lib/metrikgraf/email/service";

export interface EmailAccountPublic {
  id: string;
  email: string;
  nomeExibicao: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  ativo: boolean;
  ultimaSincronizacaoEm: string | null;
  ultimoErro: string | null;
}

export interface EmailTagRecord {
  id: string;
  nome: string;
  cor: string;
  ordem: number;
}

export interface EmailMessageMetaRecord {
  folder: string;
  uid: number;
  tags: string[];
  starred: boolean;
  notes: string | null;
  linkedContactId: string | null;
  linkedOrcamentoId: string | null;
}

const DEFAULT_EMAIL_TAGS: Array<{ nome: string; cor: string; ordem: number }> = [
  { nome: "Orçamento", cor: "#2563eb", ordem: 1 },
  { nome: "Empenho", cor: "#7c3aed", ordem: 2 },
  { nome: "Contrato", cor: "#0891b2", ordem: 3 },
  { nome: "Arte / Aprovação", cor: "#d97706", ordem: 4 },
  { nome: "Fornecedor", cor: "#059669", ordem: 5 },
  { nome: "Financeiro", cor: "#4f46e5", ordem: 6 },
  { nome: "Urgente", cor: "#dc2626", ordem: 7 },
];

export async function getActiveEmailAccount(
  supabase: SupabaseClient,
  orgId: string,
): Promise<{ account: EmailAccountPublic; connection: EmailConnectionConfig } | null> {
  const { data, error } = await supabase
    .from("mg_email_contas")
    .select("*")
    .eq("organization_id", orgId)
    .eq("ativo", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Erro ao carregar conta de e-mail: ${error.message}`);
  if (!data) return null;

  const row = data as Record<string, unknown>;
  const appPassword = decryptEmailSecret(String(row.senha_app_encrypted ?? ""));

  const account: EmailAccountPublic = {
    id: String(row.id),
    email: String(row.email),
    nomeExibicao: String(row.nome_exibicao ?? ""),
    imapHost: String(row.imap_host ?? "imap.gmail.com"),
    imapPort: Number(row.imap_port ?? 993),
    smtpHost: String(row.smtp_host ?? "smtp.gmail.com"),
    smtpPort: Number(row.smtp_port ?? 465),
    ativo: Boolean(row.ativo),
    ultimaSincronizacaoEm: row.ultima_sincronizacao_em ? String(row.ultima_sincronizacao_em) : null,
    ultimoErro: row.ultimo_erro ? String(row.ultimo_erro) : null,
  };

  return {
    account,
    connection: {
      email: account.email,
      nomeExibicao: account.nomeExibicao,
      imapHost: account.imapHost,
      imapPort: account.imapPort,
      smtpHost: account.smtpHost,
      smtpPort: account.smtpPort,
      appPassword,
    },
  };
}

export async function saveEmailAccount(
  supabase: SupabaseClient,
  orgId: string,
  input: {
    email: string;
    nomeExibicao?: string;
    imapHost?: string;
    imapPort?: number;
    smtpHost?: string;
    smtpPort?: number;
    appPassword?: string;
  },
): Promise<{ account: EmailAccountPublic; connection: EmailConnectionConfig }> {
  const emailNorm = input.email.trim().toLowerCase();
  const existing = await getActiveEmailAccount(supabase, orgId).catch(() => null);
  const rawPassword = input.appPassword?.trim() || existing?.connection.appPassword || "";
  if (!rawPassword) {
    throw new Error("Informe a Senha de App de 16 dígitos do Google.");
  }

  const encrypted = encryptEmailSecret(rawPassword);
  const nowIso = new Date().toISOString();

  // Desativa contas anteriores diferentes para manter 1 conta ativa principal por org
  await supabase
    .from("mg_email_contas")
    .update({ ativo: false, updated_at: nowIso })
    .eq("organization_id", orgId)
    .neq("email", emailNorm);

  const payload = {
    organization_id: orgId,
    email: emailNorm,
    nome_exibicao: (input.nomeExibicao ?? existing?.account.nomeExibicao ?? "").trim(),
    imap_host: (input.imapHost || "imap.gmail.com").trim(),
    imap_port: Number(input.imapPort || 993),
    smtp_host: (input.smtpHost || "smtp.gmail.com").trim(),
    smtp_port: Number(input.smtpPort || 465),
    senha_app_encrypted: encrypted,
    ativo: true,
    ultima_sincronizacao_em: nowIso,
    ultimo_erro: null,
    updated_at: nowIso,
  };

  const { data, error } = await supabase
    .from("mg_email_contas")
    .upsert(payload, { onConflict: "organization_id,email" })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Erro ao salvar conta Gmail: ${error?.message ?? "sem retorno"}`);
  }

  const row = data as Record<string, unknown>;
  const account: EmailAccountPublic = {
    id: String(row.id),
    email: String(row.email),
    nomeExibicao: String(row.nome_exibicao ?? ""),
    imapHost: String(row.imap_host ?? "imap.gmail.com"),
    imapPort: Number(row.imap_port ?? 993),
    smtpHost: String(row.smtp_host ?? "smtp.gmail.com"),
    smtpPort: Number(row.smtp_port ?? 465),
    ativo: Boolean(row.ativo),
    ultimaSincronizacaoEm: row.ultima_sincronizacao_em ? String(row.ultima_sincronizacao_em) : null,
    ultimoErro: null,
  };

  return {
    account,
    connection: {
      email: account.email,
      nomeExibicao: account.nomeExibicao,
      imapHost: account.imapHost,
      imapPort: account.imapPort,
      smtpHost: account.smtpHost,
      smtpPort: account.smtpPort,
      appPassword: rawPassword,
    },
  };
}

export async function disconnectEmailAccount(
  supabase: SupabaseClient,
  orgId: string,
): Promise<void> {
  const { error } = await supabase
    .from("mg_email_contas")
    .update({ ativo: false, updated_at: new Date().toISOString() })
    .eq("organization_id", orgId);
  if (error) throw new Error(`Erro ao desconectar conta Gmail: ${error.message}`);
}

export async function ensureAndListEmailTags(
  supabase: SupabaseClient,
  orgId: string,
): Promise<EmailTagRecord[]> {
  const { data, error } = await supabase
    .from("mg_email_tags")
    .select("id, nome, cor, ordem")
    .eq("organization_id", orgId)
    .order("ordem", { ascending: true })
    .order("nome", { ascending: true });

  if (error) throw new Error(`Erro ao listar tags de e-mail: ${error.message}`);

  if (!data || data.length === 0) {
    const seed = DEFAULT_EMAIL_TAGS.map((t) => ({
      organization_id: orgId,
      nome: t.nome,
      cor: t.cor,
      ordem: t.ordem,
    }));
    const { data: inserted } = await supabase
      .from("mg_email_tags")
      .upsert(seed, { onConflict: "organization_id,nome" })
      .select("id, nome, cor, ordem")
      .order("ordem", { ascending: true });
    return ((inserted ?? []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      nome: String(r.nome),
      cor: String(r.cor ?? "#2563eb"),
      ordem: Number(r.ordem ?? 0),
    }));
  }

  return (data as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    nome: String(r.nome),
    cor: String(r.cor ?? "#2563eb"),
    ordem: Number(r.ordem ?? 0),
  }));
}

export async function createEmailTag(
  supabase: SupabaseClient,
  orgId: string,
  nome: string,
  cor: string,
): Promise<EmailTagRecord> {
  const { data, error } = await supabase
    .from("mg_email_tags")
    .upsert(
      {
        organization_id: orgId,
        nome: nome.trim(),
        cor: cor.trim() || "#2563eb",
        ordem: 50,
      },
      { onConflict: "organization_id,nome" },
    )
    .select("id, nome, cor, ordem")
    .single();

  if (error || !data) throw new Error(`Erro ao criar tag de e-mail: ${error?.message ?? ""}`);
  const r = data as Record<string, unknown>;
  return {
    id: String(r.id),
    nome: String(r.nome),
    cor: String(r.cor ?? "#2563eb"),
    ordem: Number(r.ordem ?? 50),
  };
}

export async function deleteEmailTag(
  supabase: SupabaseClient,
  orgId: string,
  id: string,
): Promise<void> {
  const { error } = await supabase
    .from("mg_email_tags")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", id);
  if (error) throw new Error(`Erro ao remover tag de e-mail: ${error.message}`);
}

export async function listEmailMessagesMeta(
  supabase: SupabaseClient,
  orgId: string,
  contaId: string,
  folder: string,
  uids: number[],
): Promise<Map<number, EmailMessageMetaRecord>> {
  const map = new Map<number, EmailMessageMetaRecord>();
  if (uids.length === 0) return map;

  const { data, error } = await supabase
    .from("mg_email_mensagens_meta")
    .select("folder, uid, tags, starred, notes, linked_contact_id, linked_orcamento_id")
    .eq("organization_id", orgId)
    .eq("conta_id", contaId)
    .eq("folder", folder)
    .in("uid", uids);

  if (error || !data) return map;
  for (const r of data as Array<Record<string, unknown>>) {
    const uid = Number(r.uid);
    map.set(uid, {
      folder: String(r.folder),
      uid,
      tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
      starred: Boolean(r.starred),
      notes: r.notes ? String(r.notes) : null,
      linkedContactId: r.linked_contact_id ? String(r.linked_contact_id) : null,
      linkedOrcamentoId: r.linked_orcamento_id ? String(r.linked_orcamento_id) : null,
    });
  }
  return map;
}

export async function upsertEmailMessageMeta(
  supabase: SupabaseClient,
  orgId: string,
  contaId: string,
  input: {
    folder: string;
    uid: number;
    messageId?: string | null;
    tags?: string[];
    starred?: boolean;
    notes?: string | null;
  },
): Promise<EmailMessageMetaRecord> {
  const { data: existing } = await supabase
    .from("mg_email_mensagens_meta")
    .select("tags, starred, notes, linked_contact_id, linked_orcamento_id")
    .eq("organization_id", orgId)
    .eq("conta_id", contaId)
    .eq("folder", input.folder)
    .eq("uid", input.uid)
    .maybeSingle();

  const cur = (existing as Record<string, unknown> | null) ?? null;
  const nextTags =
    input.tags !== undefined
      ? [...new Set(input.tags.map((t) => t.trim()).filter(Boolean))]
      : Array.isArray(cur?.tags)
        ? cur.tags.map(String)
        : [];
  const nextStarred = input.starred !== undefined ? input.starred : Boolean(cur?.starred);
  const nextNotes =
    input.notes !== undefined ? input.notes : cur?.notes ? String(cur.notes) : null;

  const { data, error } = await supabase
    .from("mg_email_mensagens_meta")
    .upsert(
      {
        organization_id: orgId,
        conta_id: contaId,
        folder: input.folder,
        uid: input.uid,
        message_id: input.messageId ?? null,
        tags: nextTags,
        starred: nextStarred,
        notes: nextNotes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "conta_id,folder,uid" },
    )
    .select("folder, uid, tags, starred, notes, linked_contact_id, linked_orcamento_id")
    .single();

  if (error || !data) {
    throw new Error(`Erro ao salvar organização do e-mail: ${error?.message ?? ""}`);
  }
  const r = data as Record<string, unknown>;
  return {
    folder: String(r.folder),
    uid: Number(r.uid),
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    starred: Boolean(r.starred),
    notes: r.notes ? String(r.notes) : null,
    linkedContactId: r.linked_contact_id ? String(r.linked_contact_id) : null,
    linkedOrcamentoId: r.linked_orcamento_id ? String(r.linked_orcamento_id) : null,
  };
}
