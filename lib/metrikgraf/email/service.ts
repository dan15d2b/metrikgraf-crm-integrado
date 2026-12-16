import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";

export interface EmailConnectionConfig {
  email: string;
  nomeExibicao?: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  appPassword: string;
}

export interface EmailFolderInfo {
  path: string;
  label: string;
  specialUse?: string | null;
  total?: number;
  unseen?: number;
}

export interface EmailListItem {
  uid: number;
  folder: string;
  messageId: string | null;
  subject: string;
  fromName: string;
  fromEmail: string;
  toList: string[];
  dateIso: string;
  seen: boolean;
  flagged: boolean;
  hasAttachments: boolean;
  size: number;
}

export interface EmailAttachmentMeta {
  index: number;
  filename: string;
  contentType: string;
  size: number;
}

export interface EmailMessageDetail extends EmailListItem {
  ccList: string[];
  replyTo: string | null;
  inReplyTo: string | null;
  references: string[];
  textBody: string;
  htmlBodySanitized: string | null;
  attachments: EmailAttachmentMeta[];
}

function createImapClient(cfg: EmailConnectionConfig): ImapFlow {
  return new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: cfg.imapPort === 993,
    auth: {
      user: cfg.email,
      pass: cfg.appPassword.replace(/\s+/g, ""),
    },
    logger: false,
    connectionTimeout: 12_000,
    greetingTimeout: 10_000,
    socketTimeout: 25_000,
  });
}

function createSmtpTransporter(cfg: EmailConnectionConfig) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: {
      user: cfg.email,
      pass: cfg.appPassword.replace(/\s+/g, ""),
    },
    connectionTimeout: 12_000,
    greetingTimeout: 10_000,
    socketTimeout: 25_000,
  });
}

/** Sanitiza HTML de e-mail para exibição segura dentro do CRM. */
export function sanitizeEmailHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/<form[\s\S]*?<\/form>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|\')\s*javascript:[^"']*("|\')/gi, '$1="#"');
}

function normalizeFolderLabel(path: string, specialUse?: string | null): string {
  const upper = path.toUpperCase();
  if (upper === "INBOX" || specialUse === "\\Inbox") return "Caixa de Entrada";
  if (specialUse === "\\Sent" || /sent|enviad/i.test(path)) return "Enviados";
  if (specialUse === "\\Flagged" || /starred|estrela/i.test(path)) return "Com Estrela";
  if (specialUse === "\\Drafts" || /draft|rascunh/i.test(path)) return "Rascunhos";
  if (specialUse === "\\Junk" || /spam|junk|lixo ele/i.test(path)) return "Spam";
  if (specialUse === "\\Trash" || /trash|lixeir/i.test(path)) return "Lixeira";
  if (specialUse === "\\All" || /all mail|todos/i.test(path)) return "Todos os E-mails";
  return path.replace(/^\[Gmail\]\//i, "");
}

function hasAttachmentNode(structure: unknown): boolean {
  if (!structure || typeof structure !== "object") return false;
  const node = structure as {
    disposition?: string;
    dispositionParameters?: { filename?: string };
    childNodes?: unknown[];
  };
  if (
    node.disposition &&
    node.disposition.toLowerCase() === "attachment"
  ) {
    return true;
  }
  if (node.dispositionParameters?.filename) return true;
  if (Array.isArray(node.childNodes)) {
    return node.childNodes.some((child) => hasAttachmentNode(child));
  }
  return false;
}

export async function testEmailConnection(cfg: EmailConnectionConfig): Promise<void> {
  const imap = createImapClient(cfg);
  try {
    await imap.connect();
    await imap.status("INBOX", { messages: true, unseen: true });
  } finally {
    await imap.logout().catch(() => {});
  }

  const smtp = createSmtpTransporter(cfg);
  try {
    await smtp.verify();
  } finally {
    smtp.close();
  }
}

export async function listEmailFolders(cfg: EmailConnectionConfig): Promise<EmailFolderInfo[]> {
  const imap = createImapClient(cfg);
  try {
    await imap.connect();
    const list = await imap.list();
    const preferred: EmailFolderInfo[] = [];
    for (const mb of list) {
      if (mb.flags?.has("\\Noselect")) continue;
      const isUseful =
        mb.path === "INBOX" ||
        Boolean(mb.specialUse) ||
        !/^\[Gmail\]$/i.test(mb.path);
      if (!isUseful) continue;
      preferred.push({
        path: mb.path,
        label: normalizeFolderLabel(mb.path, mb.specialUse ?? null),
        specialUse: mb.specialUse ?? null,
      });
    }
    // Ordena: Caixa de Entrada, Com Estrela, Enviados, Todos, Rascunhos, Spam, Lixeira, demais
    const weight = (f: EmailFolderInfo): number => {
      if (f.path === "INBOX" || f.specialUse === "\\Inbox") return 0;
      if (f.specialUse === "\\Flagged") return 1;
      if (f.specialUse === "\\Sent") return 2;
      if (f.specialUse === "\\All") return 3;
      if (f.specialUse === "\\Drafts") return 4;
      if (f.specialUse === "\\Junk") return 5;
      if (f.specialUse === "\\Trash") return 6;
      return 10;
    };
    preferred.sort((a, b) => weight(a) - weight(b) || a.label.localeCompare(b.label));
    return preferred;
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function listEmailMessages(
  cfg: EmailConnectionConfig,
  opts: { folder?: string; limit?: number; search?: string } = {},
): Promise<{ messages: EmailListItem[]; total: number; unseen: number }> {
  const folder = opts.folder || "INBOX";
  const limit = Math.min(80, Math.max(10, opts.limit ?? 50));
  const imap = createImapClient(cfg);

  try {
    await imap.connect();
    const lock = await imap.getMailboxLock(folder);
    try {
      const mailbox = imap.mailbox;
      const total = mailbox && typeof mailbox === "object" && "exists" in mailbox ? Number(mailbox.exists ?? 0) : 0;
      const status = await imap.status(folder, { unseen: true }).catch(() => null);
      const unseen = status && typeof status === "object" ? Number(status.unseen ?? 0) : 0;

      if (total === 0) {
        return { messages: [], total: 0, unseen };
      }

      const items: EmailListItem[] = [];
      const searchQ = opts.search?.trim();

      if (searchQ && searchQ.length >= 2) {
        const uids = await imap.search(
          {
            or: [
              { subject: searchQ },
              { from: searchQ },
              { to: searchQ },
              { body: searchQ },
            ],
          },
          { uid: true },
        );
        const uidList = Array.isArray(uids) ? uids.slice(-limit) : [];
        if (uidList.length > 0) {
          for await (const msg of imap.fetch(
            uidList,
            { uid: true, envelope: true, flags: true, bodyStructure: true, size: true },
            { uid: true },
          )) {
            const fromFirst = msg.envelope?.from?.[0];
            items.push({
              uid: msg.uid,
              folder,
              messageId: msg.envelope?.messageId ?? null,
              subject: msg.envelope?.subject || "(Sem assunto)",
              fromName: fromFirst?.name || fromFirst?.address || "Desconhecido",
              fromEmail: fromFirst?.address || "",
              toList: (msg.envelope?.to ?? [])
                .map((t) => t.address || "")
                .filter(Boolean),
              dateIso: msg.envelope?.date
                ? new Date(msg.envelope.date).toISOString()
                : new Date().toISOString(),
              seen: Boolean(msg.flags?.has("\\Seen")),
              flagged: Boolean(msg.flags?.has("\\Flagged")),
              hasAttachments: hasAttachmentNode(msg.bodyStructure),
              size: Number(msg.size ?? 0),
            });
          }
        }
      } else {
        const startSeq = Math.max(1, total - limit + 1);
        const range = `${startSeq}:${total}`;
        for await (const msg of imap.fetch(range, {
          uid: true,
          envelope: true,
          flags: true,
          bodyStructure: true,
          size: true,
        })) {
          const fromFirst = msg.envelope?.from?.[0];
          items.push({
            uid: msg.uid,
            folder,
            messageId: msg.envelope?.messageId ?? null,
            subject: msg.envelope?.subject || "(Sem assunto)",
            fromName: fromFirst?.name || fromFirst?.address || "Desconhecido",
            fromEmail: fromFirst?.address || "",
            toList: (msg.envelope?.to ?? [])
              .map((t) => t.address || "")
              .filter(Boolean),
            dateIso: msg.envelope?.date
              ? new Date(msg.envelope.date).toISOString()
              : new Date().toISOString(),
            seen: Boolean(msg.flags?.has("\\Seen")),
            flagged: Boolean(msg.flags?.has("\\Flagged")),
            hasAttachments: hasAttachmentNode(msg.bodyStructure),
            size: Number(msg.size ?? 0),
          });
        }
      }

      items.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      return { messages: items, total, unseen };
    } finally {
      lock.release();
    }
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function getEmailMessageDetail(
  cfg: EmailConnectionConfig,
  opts: { folder?: string; uid: number; markSeen?: boolean },
): Promise<EmailMessageDetail | null> {
  const folder = opts.folder || "INBOX";
  const imap = createImapClient(cfg);

  try {
    await imap.connect();
    const lock = await imap.getMailboxLock(folder);
    try {
      const msg = await imap.fetchOne(
        opts.uid,
        { uid: true, envelope: true, flags: true, source: true, size: true },
        { uid: true },
      );
      if (!msg || !msg.source) return null;

      if (opts.markSeen && !msg.flags?.has("\\Seen")) {
        await imap.messageFlagsAdd(opts.uid, ["\\Seen"], { uid: true }).catch(() => {});
      }

      const parsed = await simpleParser(msg.source);
      const fromFirst = msg.envelope?.from?.[0];
      const toAddrs = (msg.envelope?.to ?? []).map((t) => t.address || "").filter(Boolean);
      const ccAddrs = (msg.envelope?.cc ?? []).map((t) => t.address || "").filter(Boolean);
      const replyToFirst = msg.envelope?.replyTo?.[0]?.address ?? null;
      const refs = Array.isArray(parsed.references)
        ? parsed.references
        : typeof parsed.references === "string"
          ? [parsed.references]
          : [];

      const attachments: EmailAttachmentMeta[] = (parsed.attachments ?? []).map((att, idx) => ({
        index: idx,
        filename: att.filename || `anexo-${idx + 1}`,
        contentType: att.contentType || "application/octet-stream",
        size: Number(att.size ?? att.content?.length ?? 0),
      }));

      return {
        uid: msg.uid,
        folder,
        messageId: parsed.messageId ?? msg.envelope?.messageId ?? null,
        subject: parsed.subject || msg.envelope?.subject || "(Sem assunto)",
        fromName:
          parsed.from?.value?.[0]?.name ||
          fromFirst?.name ||
          fromFirst?.address ||
          "Desconhecido",
        fromEmail: parsed.from?.value?.[0]?.address || fromFirst?.address || "",
        toList: toAddrs,
        ccList: ccAddrs,
        replyTo: replyToFirst,
        inReplyTo: parsed.inReplyTo ?? null,
        references: refs,
        dateIso: new Date(parsed.date ?? msg.envelope?.date ?? Date.now()).toISOString(),
        seen: true,
        flagged: Boolean(msg.flags?.has("\\Flagged")),
        hasAttachments: attachments.length > 0,
        size: Number(msg.size ?? 0),
        textBody: parsed.text || "",
        htmlBodySanitized: typeof parsed.html === "string" ? sanitizeEmailHtml(parsed.html) : null,
        attachments,
      };
    } finally {
      lock.release();
    }
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function getEmailAttachmentBuffer(
  cfg: EmailConnectionConfig,
  opts: { folder?: string; uid: number; index: number },
): Promise<{ filename: string; contentType: string; content: Buffer } | null> {
  const folder = opts.folder || "INBOX";
  const imap = createImapClient(cfg);
  try {
    await imap.connect();
    const lock = await imap.getMailboxLock(folder);
    try {
      const msg = await imap.fetchOne(opts.uid, { source: true }, { uid: true });
      if (!msg || !msg.source) return null;
      const parsed = await simpleParser(msg.source);
      const att = parsed.attachments?.[opts.index];
      if (!att) return null;
      return {
        filename: att.filename || `anexo-${opts.index + 1}`,
        contentType: att.contentType || "application/octet-stream",
        content: att.content,
      };
    } finally {
      lock.release();
    }
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function updateEmailImapFlags(
  cfg: EmailConnectionConfig,
  opts: { folder?: string; uid: number; seen?: boolean; flagged?: boolean; moveToTrash?: boolean },
): Promise<void> {
  const folder = opts.folder || "INBOX";
  const imap = createImapClient(cfg);
  try {
    await imap.connect();
    const lock = await imap.getMailboxLock(folder);
    try {
      if (opts.seen === true) {
        await imap.messageFlagsAdd(opts.uid, ["\\Seen"], { uid: true });
      } else if (opts.seen === false) {
        await imap.messageFlagsRemove(opts.uid, ["\\Seen"], { uid: true });
      }
      if (opts.flagged === true) {
        await imap.messageFlagsAdd(opts.uid, ["\\Flagged"], { uid: true });
      } else if (opts.flagged === false) {
        await imap.messageFlagsRemove(opts.uid, ["\\Flagged"], { uid: true });
      }
      if (opts.moveToTrash) {
        const list = await imap.list();
        const trash = list.find((m) => m.specialUse === "\\Trash" || /trash|lixeir/i.test(m.path));
        if (trash && trash.path !== folder) {
          await imap.messageMove(opts.uid, trash.path, { uid: true });
        } else {
          await imap.messageDelete(opts.uid, { uid: true });
        }
      }
    } finally {
      lock.release();
    }
  } finally {
    await imap.logout().catch(() => {});
  }
}

export async function sendEmailViaSmtp(
  cfg: EmailConnectionConfig,
  opts: {
    to: string;
    cc?: string;
    subject: string;
    text: string;
    html?: string;
    inReplyTo?: string | null;
    references?: string[];
    attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
  },
): Promise<{ messageId: string }> {
  const smtp = createSmtpTransporter(cfg);
  try {
    const fromHeader = cfg.nomeExibicao?.trim()
      ? `"${cfg.nomeExibicao.replace(/"/g, "")}" <${cfg.email}>`
      : cfg.email;
    const info = await smtp.sendMail({
      from: fromHeader,
      to: opts.to,
      cc: opts.cc?.trim() || undefined,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
      inReplyTo: opts.inReplyTo || undefined,
      references: opts.references && opts.references.length > 0 ? opts.references : undefined,
      attachments: opts.attachments,
    });
    return { messageId: info.messageId || "" };
  } finally {
    smtp.close();
  }
}
