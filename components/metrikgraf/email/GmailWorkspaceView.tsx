"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Download,
  ExternalLink,
  Folder,
  Forward,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  MailOpen,
  MessageSquare,
  Paperclip,
  PenSquare,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings,
  Star,
  StickyNote,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { extractMgApiError } from "@/components/metrikgraf/ui/mgApiError";
import { apiClient } from "@/lib/api/client";
import {
  focusOrOpenInboxConversation,
  openWorkspaceTab,
  subscribeWorkspaceTabCommands,
  updateCurrentWorkspaceTabMeta,
} from "@/lib/ui/workspace-tabs";
import { cn } from "@/lib/utils";

interface EmailAccountPublic {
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

interface EmailTagRecord {
  id: string;
  nome: string;
  cor: string;
  ordem: number;
}

interface EmailFolderInfo {
  path: string;
  label: string;
  specialUse?: string | null;
}

interface EmailListItemView {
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
  tags: string[];
  starred: boolean;
  notes: string | null;
}

interface EmailDetailView extends EmailListItemView {
  ccList: string[];
  replyTo: string | null;
  inReplyTo: string | null;
  references: string[];
  textBody: string;
  htmlBodySanitized: string | null;
  attachments: Array<{
    index: number;
    filename: string;
    contentType: string;
    size: number;
  }>;
}

const TAG_COLOR_PRESETS = [
  "#2563eb",
  "#7c3aed",
  "#0891b2",
  "#d97706",
  "#059669",
  "#dc2626",
  "#4f46e5",
  "#db2777",
];

function formatShortDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  const now = new Date();
  const sameDay =
    dt.getDate() === now.getDate() &&
    dt.getMonth() === now.getMonth() &&
    dt.getFullYear() === now.getFullYear();
  if (sameDay) {
    return dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GmailWorkspaceView({ canManageConfig }: { canManageConfig: boolean }) {
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState<EmailAccountPublic | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);

  // Formulário de conexão Gmail
  const [cfgEmail, setCfgEmail] = useState("");
  const [cfgNome, setCfgNome] = useState("ContCorte Serviços Gráficos");
  const [cfgAppPassword, setCfgAppPassword] = useState("");
  const [cfgAdvanced, setCfgAdvanced] = useState(false);
  const [cfgImapHost, setCfgImapHost] = useState("imap.gmail.com");
  const [cfgImapPort, setCfgImapPort] = useState(993);
  const [cfgSmtpHost, setCfgSmtpHost] = useState("smtp.gmail.com");
  const [cfgSmtpPort, setCfgSmtpPort] = useState(465);
  const [savingConfig, setSavingConfig] = useState(false);

  // Pastas, tags e lista de mensagens
  const [folders, setFolders] = useState<EmailFolderInfo[]>([
    { path: "INBOX", label: "Caixa de Entrada", specialUse: "\\Inbox" },
  ]);
  const [activeFolder, setActiveFolder] = useState("INBOX");
  const [tags, setTags] = useState<EmailTagRecord[]>([]);
  const [activeTagFilter, setActiveTagFilter] = useState<string>("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [unseenCount, setUnseenCount] = useState(0);

  const [messages, setMessages] = useState<EmailListItemView[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // Mensagem aberta
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [detail, setDetail] = useState<EmailDetailView | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  // Nova tag customizada
  const [addingTag, setAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLOR_PRESETS[0]!);

  // Resposta rápida inline
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [sendingReply, setSendingReply] = useState(false);

  // Modal compor novo e-mail
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeCc, setComposeCc] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeText, setComposeText] = useState("");
  const [composeFiles, setComposeFiles] = useState<File[]>([]);
  const [sendingCompose, setSendingCompose] = useState(false);

  const tagColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tags) map.set(t.nome, t.cor);
    return map;
  }, [tags]);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const { data } = await apiClient.get<{
        data: {
          connected: boolean;
          account: EmailAccountPublic | null;
          tags: EmailTagRecord[];
        };
      }>("/api/v1/mg/email/config");
      setConnected(Boolean(data.connected));
      setAccount(data.account);
      setTags(Array.isArray(data.tags) ? data.tags : []);
      if (data.account) {
        setCfgEmail(data.account.email);
        setCfgNome(data.account.nomeExibicao || "ContCorte Serviços Gráficos");
        setCfgImapHost(data.account.imapHost);
        setCfgImapPort(data.account.imapPort);
        setCfgSmtpHost(data.account.smtpHost);
        setCfgSmtpPort(data.account.smtpPort);
      }
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao carregar configuração do Gmail."));
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const fetchMessages = useCallback(
    async (opts?: { includeFolders?: boolean }) => {
      setLoadingList(true);
      try {
        const qs = new URLSearchParams();
        qs.set("folder", activeFolder);
        if (searchApplied) qs.set("search", searchApplied);
        if (activeTagFilter) qs.set("tag", activeTagFilter);
        if (onlyUnread) qs.set("unread", "1");
        if (opts?.includeFolders) qs.set("folders", "1");
        qs.set("limit", "50");

        const { data } = await apiClient.get<{
          data: {
            connected: boolean;
            account: EmailAccountPublic | null;
            folders?: EmailFolderInfo[];
            tags: EmailTagRecord[];
            messages: EmailListItemView[];
            total: number;
            unseen: number;
          };
        }>(`/api/v1/mg/email/messages?${qs.toString()}`);

        setConnected(Boolean(data.connected));
        if (data.account) setAccount(data.account);
        if (Array.isArray(data.folders) && data.folders.length > 0) {
          setFolders(data.folders);
        }
        if (Array.isArray(data.tags)) setTags(data.tags);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setUnseenCount(Number(data.unseen ?? 0));
      } catch (err) {
        toast.error(extractMgApiError(err, "Erro ao sincronizar e-mails do Gmail."));
      } finally {
        setLoadingList(false);
      }
    },
    [activeFolder, searchApplied, activeTagFilter, onlyUnread],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void loadConfig(), 0);
    return () => window.clearTimeout(timer);
  }, [loadConfig]);

  useEffect(() => {
    if (!connected) return;
    const timer = window.setTimeout(
      () => void fetchMessages({ includeFolders: folders.length <= 1 }),
      0,
    );
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, activeFolder, searchApplied, activeTagFilter, onlyUnread]);

  // Atualização automática silenciosa a cada 2 minutos + badge de não lidos na aba
  useEffect(() => {
    if (!connected) return;
    const interval = window.setInterval(() => {
      void fetchMessages();
    }, 120_000);
    return () => window.clearInterval(interval);
  }, [connected, fetchMessages]);

  useEffect(() => {
    return subscribeWorkspaceTabCommands((cmd) => {
      if (cmd.type === "navigate-root") {
        setSelectedUid(null);
        setDetail(null);
        setReplyOpen(false);
        setComposeOpen(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!connected) return;
    updateCurrentWorkspaceTabMeta({
      title: unseenCount > 0 ? `Gmail (${unseenCount})` : "Gmail",
    });
  }, [connected, unseenCount]);

  const openMessage = useCallback(
    async (item: EmailListItemView) => {
      setSelectedUid(item.uid);
      setReplyOpen(false);
      setReplyText("");
      setReplyFiles([]);
      setLoadingDetail(true);
      try {
        const { data } = await apiClient.get<{ data: { message: EmailDetailView } }>(
          `/api/v1/mg/email/messages/${item.uid}?folder=${encodeURIComponent(item.folder)}`,
        );
        setDetail(data.message);
        setNotesDraft(data.message.notes ?? "");
        // Marca localmente como lido
        setMessages((prev) =>
          prev.map((m) => (m.uid === item.uid ? { ...m, seen: true } : m)),
        );
      } catch (err) {
        toast.error(extractMgApiError(err, "Erro ao abrir conteúdo do e-mail."));
      } finally {
        setLoadingDetail(false);
      }
    },
    [],
  );

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfgEmail.trim()) {
      toast.error("Informe seu endereço Gmail.");
      return;
    }
    setSavingConfig(true);
    try {
      const { data } = await apiClient.post<{
        data: { connected: boolean; account: EmailAccountPublic; tags: EmailTagRecord[] };
      }>("/api/v1/mg/email/config", {
        email: cfgEmail.trim(),
        nomeExibicao: cfgNome.trim(),
        imapHost: cfgImapHost.trim(),
        imapPort: Number(cfgImapPort) || 993,
        smtpHost: cfgSmtpHost.trim(),
        smtpPort: Number(cfgSmtpPort) || 465,
        ...(cfgAppPassword.trim() ? { appPassword: cfgAppPassword.trim() } : {}),
      });
      setConnected(true);
      setAccount(data.account);
      setTags(data.tags);
      setCfgAppPassword("");
      setShowConfigModal(false);
      toast.success("Gmail conectado e testado com sucesso!");
      void fetchMessages({ includeFolders: true });
    } catch (err) {
      toast.error(
        extractMgApiError(
          err,
          "Falha ao conectar. Confira se a Verificação em 2 etapas está ativa e se usou a Senha de App de 16 dígitos.",
        ),
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await apiClient.delete("/api/v1/mg/email/config");
      setConnected(false);
      setAccount(null);
      setMessages([]);
      setDetail(null);
      setSelectedUid(null);
      setShowConfigModal(false);
      toast.success("Conta Gmail desconectada.");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao desconectar conta."));
    }
  };

  const handleToggleTagOnMessage = async (msg: EmailListItemView, tagName: string) => {
    const has = msg.tags.includes(tagName);
    const nextTags = has
      ? msg.tags.filter((t) => t !== tagName)
      : [...msg.tags, tagName];

    setMessages((prev) =>
      prev.map((m) => (m.uid === msg.uid ? { ...m, tags: nextTags } : m)),
    );
    if (detail?.uid === msg.uid) {
      setDetail((prev) => (prev ? { ...prev, tags: nextTags } : prev));
    }

    try {
      await apiClient.patch(`/api/v1/mg/email/messages/${msg.uid}`, {
        folder: msg.folder,
        messageId: msg.messageId,
        tags: nextTags,
      });
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao atualizar tag do e-mail."));
    }
  };

  const handleSaveNotes = async () => {
    if (!detail) return;
    setSavingNotes(true);
    try {
      await apiClient.patch(`/api/v1/mg/email/messages/${detail.uid}`, {
        folder: detail.folder,
        messageId: detail.messageId,
        notes: notesDraft.trim() || null,
      });
      setDetail((prev) => (prev ? { ...prev, notes: notesDraft.trim() || null } : prev));
      setMessages((prev) =>
        prev.map((m) => (m.uid === detail.uid ? { ...m, notes: notesDraft.trim() || null } : m)),
      );
      toast.success("Nota interna salva!");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao salvar nota."));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleToggleFlag = async (
    msg: EmailListItemView,
    patch: { seen?: boolean; flagged?: boolean; moveToTrash?: boolean },
  ) => {
    try {
      await apiClient.patch(`/api/v1/mg/email/messages/${msg.uid}`, {
        folder: msg.folder,
        messageId: msg.messageId,
        ...patch,
      });
      if (patch.moveToTrash) {
        setMessages((prev) => prev.filter((m) => m.uid !== msg.uid));
        if (detail?.uid === msg.uid) {
          setDetail(null);
          setSelectedUid(null);
        }
        toast.success("E-mail movido para a Lixeira.");
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.uid === msg.uid
            ? {
                ...m,
                ...(patch.seen !== undefined ? { seen: patch.seen } : {}),
                ...(patch.flagged !== undefined
                  ? { flagged: patch.flagged, starred: patch.flagged }
                  : {}),
              }
            : m,
        ),
      );
      if (detail?.uid === msg.uid) {
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                ...(patch.seen !== undefined ? { seen: patch.seen } : {}),
                ...(patch.flagged !== undefined
                  ? { flagged: patch.flagged, starred: patch.flagged }
                  : {}),
              }
            : prev,
        );
      }
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao atualizar e-mail no Gmail."));
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTagName.trim().length < 2) {
      toast.error("Informe um nome para a tag.");
      return;
    }
    try {
      const { data } = await apiClient.post<{ data: { tags: EmailTagRecord[] } }>(
        "/api/v1/mg/email/tags",
        { action: "create", nome: newTagName.trim(), cor: newTagColor },
      );
      setTags(data.tags);
      setNewTagName("");
      setAddingTag(false);
      toast.success("Tag criada!");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao criar tag."));
    }
  };

  const handleDeleteTag = async (id: string, nome: string) => {
    try {
      const { data } = await apiClient.post<{ data: { tags: EmailTagRecord[] } }>(
        "/api/v1/mg/email/tags",
        { action: "delete", id },
      );
      setTags(data.tags);
      if (activeTagFilter === nome) setActiveTagFilter("");
      toast.success("Tag removida.");
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao remover tag."));
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const fd = new FormData();
      fd.append("to", detail.replyTo || detail.fromEmail);
      fd.append(
        "subject",
        detail.subject.toLowerCase().startsWith("re:") ? detail.subject : `Re: ${detail.subject}`,
      );
      fd.append("text", replyText.trim());
      if (detail.messageId) fd.append("inReplyTo", detail.messageId);
      const refs = [...detail.references, ...(detail.messageId ? [detail.messageId] : [])];
      if (refs.length > 0) fd.append("references", refs.join(" "));
      for (const f of replyFiles) fd.append("attachments", f);

      await apiClient.postForm("/api/v1/mg/email/messages", fd);
      toast.success("Resposta enviada pelo Gmail!");
      setReplyText("");
      setReplyFiles([]);
      setReplyOpen(false);
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao enviar resposta."));
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeText.trim()) {
      toast.error("Preencha Destinatário, Assunto e Mensagem.");
      return;
    }
    setSendingCompose(true);
    try {
      const fd = new FormData();
      fd.append("to", composeTo.trim());
      if (composeCc.trim()) fd.append("cc", composeCc.trim());
      fd.append("subject", composeSubject.trim());
      fd.append("text", composeText.trim());
      for (const f of composeFiles) fd.append("attachments", f);

      await apiClient.postForm("/api/v1/mg/email/messages", fd);
      toast.success("E-mail enviado com sucesso!");
      setComposeOpen(false);
      setComposeTo("");
      setComposeCc("");
      setComposeSubject("");
      setComposeText("");
      setComposeFiles([]);
    } catch (err) {
      toast.error(extractMgApiError(err, "Erro ao enviar e-mail."));
    } finally {
      setSendingCompose(false);
    }
  };

  const handleCriarOrcamentoDoEmail = (msg: EmailDetailView) => {
    const qs = new URLSearchParams({ novo: "1" });
    if (msg.fromName) qs.set("clienteNome", msg.fromName);
    if (msg.fromEmail) qs.set("clienteEmail", msg.fromEmail);
    if (msg.subject && msg.subject !== "(Sem assunto)") qs.set("assunto", msg.subject);
    openWorkspaceTab({
      href: `/app/orcamentos?${qs.toString()}`,
      kind: "orcamentos",
      key: `orcamento-email-${msg.uid}`,
      title: `Orç. • ${(msg.fromName || msg.fromEmail).slice(0, 16)}`,
      allowMultiple: true,
    });
  };

  const handleForwardEmail = (msg: EmailDetailView) => {
    setComposeTo("");
    setComposeCc("");
    setComposeSubject(
      msg.subject.toLowerCase().startsWith("fwd:") ? msg.subject : `Fwd: ${msg.subject}`,
    );
    const quoteBody = msg.textBody?.trim() || "(Veja o conteúdo original do e-mail)";
    setComposeText(
      `\n\n---------- Mensagem encaminhada ----------\nDe: ${msg.fromName} <${msg.fromEmail}>\nAssunto: ${msg.subject}\n\n${quoteBody}`,
    );
    setComposeFiles([]);
    setComposeOpen(true);
  };

  const handleOpenConversaDoEmail = async (msg: EmailDetailView) => {
    const queryTerm = msg.fromEmail || msg.fromName;
    if (!queryTerm) {
      focusOrOpenInboxConversation(null);
      return;
    }
    try {
      const res = await apiClient
        .get<{ data?: Array<{ id: string }>; items?: Array<{ id: string }> }>(
          `/api/v1/conversations?search=${encodeURIComponent(queryTerm)}&limit=1`,
        )
        .catch(() => null);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
      const convId = list[0]?.id ?? null;
      if (convId) {
        focusOrOpenInboxConversation(convId, msg.fromName);
      } else {
        toast.info("Nenhuma conversa WhatsApp encontrada para este remetente — abrindo o Inbox.");
        focusOrOpenInboxConversation(null);
      }
    } catch {
      focusOrOpenInboxConversation(null);
    }
  };

  if (loadingConfig) {
    return (
      <div className="flex h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Carregando integração Gmail...
      </div>
    );
  }

  // Tela de onboarding / conexão quando ainda não há conta Gmail salva
  if (!connected) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-error-fg dark:text-red-400">
              <Mail className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Conectar Gmail ao CRM</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Leia, responda e organize seus e-mails com tags da gráfica (Orçamento, Empenho,
                Contrato, Fornecedor) diretamente numa aba do sistema.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4 text-sm">
            <div className="mb-2 flex items-center gap-2 font-semibold text-foreground">
              <KeyRound className="h-4 w-4 text-primary" />
              Como gerar sua Senha de App do Google (leva 1 minuto):
            </div>
            <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>
                Acesse{" "}
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
                >
                  myaccount.google.com/apppasswords
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>{" "}
                (com a Verificação em 2 etapas ligada na conta Google).
              </li>
              <li>
                Digite o nome <strong>CRM Gráfica</strong> e clique em <strong>Criar</strong>.
              </li>
              <li>
                Copie o código de <strong>16 letras</strong> gerado pelo Google e cole abaixo.
              </li>
            </ol>
          </div>

          {canManageConfig ? (
            <form onSubmit={handleSaveConfig} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    E-mail do Gmail *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="contato@suagrafica.com.br ou sua@gmail.com"
                    value={cfgEmail}
                    onChange={(e) => setCfgEmail(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-foreground">
                    Nome exibido ao responder
                  </label>
                  <input
                    type="text"
                    placeholder="ContCorte Serviços Gráficos"
                    value={cfgNome}
                    onChange={(e) => setCfgNome(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Senha de App do Google (16 caracteres) *
                </label>
                <input
                  type="password"
                  required
                  placeholder="xxxx xxxx xxxx xxxx"
                  value={cfgAppPassword}
                  onChange={(e) => setCfgAppPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm"
                />
              </div>

              <button
                type="button"
                onClick={() => setCfgAdvanced((v) => !v)}
                className="text-xs font-medium text-muted-foreground underline hover:text-foreground"
              >
                {cfgAdvanced ? "Ocultar servidores IMAP/SMTP" : "Configuração avançada (IMAP / SMTP)"}
              </button>

              {cfgAdvanced && (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="mb-1 block text-xs text-muted-foreground">IMAP Host</label>
                    <input
                      value={cfgImapHost}
                      onChange={(e) => setCfgImapHost(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">IMAP Porta</label>
                    <input
                      type="number"
                      value={cfgImapPort}
                      onChange={(e) => setCfgImapPort(Number(e.target.value))}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="mb-1 block text-xs text-muted-foreground">SMTP Host</label>
                    <input
                      value={cfgSmtpHost}
                      onChange={(e) => setCfgSmtpHost(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">SMTP Porta</label>
                    <input
                      type="number"
                      value={cfgSmtpPort}
                      onChange={(e) => setCfgSmtpPort(Number(e.target.value))}
                      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {savingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  {savingConfig ? "Testando conexão..." : "Testar e Conectar Gmail"}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-4 text-sm text-warning-fg">
              Peça a um administrador ou gerente da empresa para conectar a conta Gmail.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-[540px] w-full overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
      {/* COLUNA 1: Pastas + Tags do CRM */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-muted/20">
        <div className="p-3">
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
          >
            <PenSquare className="h-4 w-4" />
            Escrever e-mail
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-2 pb-3">
          {/* Pastas do Gmail */}
          <div>
            <div className="px-2 pb-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              Pastas
            </div>
            <div className="space-y-0.5">
              {folders.map((f) => {
                const isSelected = activeFolder === f.path && !activeTagFilter;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => {
                      setActiveFolder(f.path);
                      setActiveTagFilter("");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition",
                      isSelected
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-foreground/85 hover:bg-muted",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {f.path === "INBOX" ? (
                        <Inbox className="h-4 w-4 shrink-0" />
                      ) : (
                        <Folder className="h-4 w-4 shrink-0" />
                      )}
                      <span className="truncate">{f.label}</span>
                    </span>
                    {f.path === "INBOX" && unseenCount > 0 && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-primary-foreground">
                        {unseenCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tags de Organização do CRM */}
          <div>
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Tags de Organização
              </span>
              <button
                type="button"
                onClick={() => setAddingTag((v) => !v)}
                title="Criar nova tag"
                className="rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {addingTag && (
              <form
                onSubmit={handleCreateTag}
                className="mb-2 space-y-2 rounded-lg border border-border bg-background p-2"
              >
                <input
                  type="text"
                  placeholder="Nome da tag..."
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  autoFocus
                />
                <div className="flex flex-wrap gap-1">
                  {TAG_COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTagColor(c)}
                      className={cn(
                        "h-4 w-4 rounded-full border",
                        newTagColor === c ? "ring-2 ring-foreground ring-offset-1" : "border-transparent",
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setAddingTag(false)}
                    className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                  >
                    Salvar
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-0.5">
              {tags.map((tag) => {
                const active = activeTagFilter === tag.nome;
                return (
                  <div
                    key={tag.id}
                    className={cn(
                      "group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition",
                      active
                        ? "bg-primary/10 font-semibold text-foreground"
                        : "text-foreground/85 hover:bg-muted",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTagFilter(active ? "" : tag.nome)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: tag.cor }}
                      />
                      <span className="truncate">{tag.nome}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTag(tag.id, tag.nome)}
                      title="Remover tag"
                      className="opacity-0 transition group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rodapé da conta conectada */}
        <div className="border-t border-border p-2.5">
          <div className="truncate text-xs font-medium text-foreground" title={account?.email}>
            {account?.email}
          </div>
          {canManageConfig && (
            <button
              type="button"
              onClick={() => setShowConfigModal(true)}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Settings className="h-3.5 w-3.5" />
              Configurar conta
            </button>
          )}
        </div>
      </aside>

      {/* COLUNA 2: Lista de E-mails */}
      <section className="flex w-[360px] shrink-0 flex-col border-r border-border bg-background">
        <div className="space-y-2 border-b border-border p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchApplied(searchInput.trim());
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Buscar por assunto, cliente ou texto..."
                className="h-9 w-full rounded-lg border border-input bg-background pr-3 pl-8 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => void fetchMessages()}
              disabled={loadingList}
              title="Atualizar caixa de entrada"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <RefreshCw className={cn("h-4 w-4", loadingList && "animate-spin")} />
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyUnread((v) => !v)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                onlyUnread
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground",
              )}
            >
              Não lidos
            </button>
            {activeTagFilter && (
              <button
                type="button"
                onClick={() => setActiveTagFilter("")}
                className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary"
              >
                <Tag className="h-3 w-3" />
                {activeTagFilter}
                <X className="h-3 w-3" />
              </button>
            )}
            {searchApplied && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearchApplied("");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-foreground"
              >
                &ldquo;{searchApplied}&rdquo;
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 divide-y divide-border overflow-y-auto">
          {loadingList && messages.length === 0 ? (
            <div className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Sincronizando Gmail...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center px-4 text-center text-sm text-muted-foreground">
              <Mail className="mb-2 h-7 w-7 opacity-40" />
              Nenhum e-mail encontrado neste filtro.
            </div>
          ) : (
            messages.map((msg) => {
              const isSelected = selectedUid === msg.uid;
              return (
                <div
                  key={`${msg.folder}-${msg.uid}`}
                  onClick={() => void openMessage(msg)}
                  className={cn(
                    "cursor-pointer px-3.5 py-3 transition-colors",
                    isSelected
                      ? "bg-primary/10"
                      : !msg.seen
                        ? "bg-blue-50/50 hover:bg-muted/60 dark:bg-blue-950/20"
                        : "hover:bg-muted/50",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {!msg.seen && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                      <span
                        className={cn(
                          "truncate text-sm",
                          !msg.seen ? "font-bold text-foreground" : "font-medium text-foreground/85",
                        )}
                      >
                        {msg.fromName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {msg.hasAttachments && (
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatShortDate(msg.dateIso)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleFlag(msg, { flagged: !msg.starred });
                        }}
                        className="text-muted-foreground hover:text-amber-500"
                        title={msg.starred ? "Remover estrela" : "Marcar com estrela"}
                      >
                        <Star
                          className={cn(
                            "h-3.5 w-3.5",
                            msg.starred && "fill-amber-400 text-amber-500",
                          )}
                        />
                      </button>
                    </div>
                  </div>

                  <div
                    className={cn(
                      "mt-0.5 truncate text-[13px]",
                      !msg.seen ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {msg.subject}
                  </div>

                  {msg.tags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {msg.tags.map((tg) => (
                        <span
                          key={tg}
                          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: tagColorMap.get(tg) || "#2563eb" }}
                        >
                          {tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* COLUNA 3: Leitor + Tags + Nota + Resposta */}
      <section className="flex min-w-0 flex-1 flex-col bg-card">
        {loadingDetail ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Abrindo mensagem...
          </div>
        ) : !detail ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <MailOpen className="h-10 w-10 opacity-30" />
            <p className="text-sm font-medium">Selecione um e-mail na lista para ler e organizar</p>
            <p className="text-xs">
              Você pode aplicar tags da gráfica, adicionar notas internas e abrir um orçamento direto daqui.
            </p>
          </div>
        ) : (
          <>
            {/* Cabeçalho da mensagem */}
            <div className="border-b border-border px-5 py-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-foreground">{detail.subject}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {detail.fromName}{" "}
                      <span className="font-normal text-muted-foreground">
                        &lt;{detail.fromEmail}&gt;
                      </span>
                    </span>
                    <span>
                      {new Date(detail.dateIso).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReplyOpen((v) => !v)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <Reply className="h-3.5 w-3.5" />
                    Responder
                  </button>
                  <button
                    type="button"
                    onClick={() => handleForwardEmail(detail)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground hover:bg-muted"
                    title="Encaminhar e-mail"
                  >
                    <Forward className="h-3.5 w-3.5" />
                    Encaminhar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenConversaDoEmail(detail)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground hover:bg-muted"
                    title="Abrir conversa deste cliente no WhatsApp/Inbox"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-success-fg" />
                    Conversa
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCriarOrcamentoDoEmail(detail)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
                    title="Abrir uma nova aba de Orçamento já preenchida com o remetente"
                  >
                    <Calculator className="h-3.5 w-3.5 text-primary" />
                    Novo Orçamento
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleFlag(detail, { seen: false })}
                    title="Marcar como não lido"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Mail className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleFlag(detail, { flagged: !detail.starred })}
                    title={detail.starred ? "Remover estrela" : "Marcar com estrela"}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        detail.starred && "fill-amber-400 text-amber-500",
                      )}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleFlag(detail, { moveToTrash: true })}
                    title="Mover para Lixeira"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Barra rápida de Tags do CRM */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <Tag className="h-3.5 w-3.5" />
                  Tags:
                </span>
                {tags.map((tg) => {
                  const active = detail.tags.includes(tg.nome);
                  return (
                    <button
                      key={tg.id}
                      type="button"
                      onClick={() => void handleToggleTagOnMessage(detail, tg.nome)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-xs font-semibold transition",
                        active
                          ? "border-transparent text-white shadow-2xs"
                          : "border-border bg-background text-muted-foreground hover:text-foreground",
                      )}
                      style={active ? { backgroundColor: tg.cor } : undefined}
                    >
                      {active ? "✓ " : "+ "}
                      {tg.nome}
                    </button>
                  );
                })}
              </div>

              {/* Anexos */}
              {detail.attachments.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {detail.attachments.map((att) => (
                    <a
                      key={att.index}
                      href={`/api/v1/mg/email/messages/${detail.uid}/attachment?folder=${encodeURIComponent(detail.folder)}&index=${att.index}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-primary" />
                      <span className="max-w-[200px] truncate">{att.filename}</span>
                      <span className="text-muted-foreground">({formatBytes(att.size)})</span>
                      <Download className="h-3 w-3 text-muted-foreground" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Corpo do e-mail */}
            <div className="flex-1 overflow-y-auto bg-background p-5">
              {detail.htmlBodySanitized ? (
                <iframe
                  title="Conteúdo do e-mail"
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#111827;margin:0;padding:12px;word-break:break-word;}img{max-width:100%;height:auto;}a{color:#2563eb;}</style></head><body>${detail.htmlBodySanitized}</body></html>`}
                  className="h-full min-h-[340px] w-full rounded-lg border border-border bg-surface"
                />
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                  {detail.textBody || "(E-mail sem texto)"}
                </pre>
              )}

              {/* Nota interna do CRM */}
              <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50/50 p-3 dark:border-amber-700/40 dark:bg-amber-950/20">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-warning-fg dark:text-amber-300">
                    <StickyNote className="h-3.5 w-3.5" />
                    Nota interna da equipe (só aparece no CRM)
                  </span>
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={() => void handleSaveNotes()}
                    className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {savingNotes ? "Salvando..." : "Salvar nota"}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Ex.: Cliente pediu orçamento de 500 pastas, já enviado no WhatsApp..."
                  className="w-full rounded-lg border border-amber-300/70 bg-background px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            {/* Caixa de Resposta Rápida */}
            {replyOpen && (
              <form
                onSubmit={handleSendReply}
                className="border-t border-border bg-muted/20 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Respondendo para{" "}
                    <strong className="text-foreground">{detail.replyTo || detail.fromEmail}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyOpen(false)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Escreva sua resposta..."
                  className="w-full rounded-lg border border-input bg-background p-2.5 text-sm"
                  autoFocus
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                    <Paperclip className="h-3.5 w-3.5" />
                    {replyFiles.length > 0
                      ? `${replyFiles.length} anexo(s) selecionado(s)`
                      : "Anexar arquivos"}
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => setReplyFiles(Array.from(e.target.files ?? []))}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Enviar resposta
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>

      {/* MODAL: Escrever Novo E-mail */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSendCompose}
            className="flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h3 className="text-base font-bold">Novo E-mail</h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Para *</label>
                <input
                  type="email"
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="cliente@empresa.com.br"
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">CC (opcional)</label>
                <input
                  type="text"
                  value={composeCc}
                  onChange={(e) => setComposeCc(e.target.value)}
                  placeholder="copia@empresa.com.br"
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Assunto *</label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Assunto do e-mail..."
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Mensagem *</label>
                <textarea
                  rows={6}
                  required
                  value={composeText}
                  onChange={(e) => setComposeText(e.target.value)}
                  placeholder="Digite sua mensagem..."
                  className="w-full rounded-lg border border-input bg-background p-3 text-sm"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                <Paperclip className="h-3.5 w-3.5" />
                {composeFiles.length > 0
                  ? `${composeFiles.length} arquivo(s) anexado(s)`
                  : "Anexar arquivos (PDF, arte, etc.)"}
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => setComposeFiles(Array.from(e.target.files ?? []))}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="h-9 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={sendingCompose}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {sendingCompose ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Enviar e-mail
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Reconfigurar Conta Gmail */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveConfig}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h3 className="text-base font-bold">Configurações da Conta Gmail</h3>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold">E-mail</label>
                <input
                  type="email"
                  required
                  value={cfgEmail}
                  onChange={(e) => setCfgEmail(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Nome de exibição</label>
                <input
                  type="text"
                  value={cfgNome}
                  onChange={(e) => setCfgNome(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Nova Senha de App (deixe em branco para manter a atual)
                </label>
                <input
                  type="password"
                  placeholder="xxxx xxxx xxxx xxxx"
                  value={cfgAppPassword}
                  onChange={(e) => setCfgAppPassword(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-sm"
                />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border px-5 py-3">
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
              >
                Desconectar conta
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="h-9 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {savingConfig && <Loader2 className="h-4 w-4 animate-spin" />}
                  Testar e Salvar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
