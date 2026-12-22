/**
 * Protocolo de abas internas do workspace (MDI com estado vivo).
 *
 * Permite que qualquer página (seja na aba primária do host ou dentro de um
 * iframe same-origin com `?__tab=1`) abra, foque ou atualize abas internas
 * sem abrir novas guias do navegador e sem perder o estado de conversas ou
 * orçamentos em andamento.
 */

export type WorkspaceTabKind =
  | "dashboard"
  | "inbox"
  | "orcamentos"
  | "producao"
  | "financeiro"
  | "gmail"
  | "radar"
  | "agenda"
  | "contatos"
  | "funis"
  | "cadastros"
  | "configuracoes"
  | "generic";

export interface WorkspaceTabItem {
  id: string;
  /** Chave lógica usada para deduplicação (ex.: "inbox", "producao", "orcamento-novo-123"). */
  key: string;
  kind: WorkspaceTabKind;
  title: string;
  /** URL limpa atual exibida/ativa (sem `__tab=1`). */
  href: string;
  /** URL inicial imutável do iframe: atualizações de título/href NUNCA recarregam o iframe montado. */
  initialHref: string;
  /** Se true, esta aba renderiza os `{children}` originais do AppShell. */
  isPrimary?: boolean;
}

export interface OpenWorkspaceTabRequest {
  href: string;
  title?: string;
  kind?: WorkspaceTabKind;
  key?: string;
  /** Se true, permite abrir nova aba mesmo quando já existe outra do mesmo `kind` (deduplica apenas por `key`). */
  allowMultiple?: boolean;
  /** Se true (clique na barra lateral), ao focar uma aba já aberta volta para a tela inicial (`href`). */
  resetToHref?: boolean;
  /** Comando opcional entregue imediatamente se a aba já estiver aberta. */
  command?: WorkspaceTabCommand;
}

export type WorkspaceTabCommand =
  | { type: "select-conversation"; conversationId: string }
  | { type: "focus-os"; osId: string }
  | { type: "navigate-root"; href: string };

export type WorkspaceHostMessage =
  | { __mgWorkspaceTabs: true; action: "open"; payload: OpenWorkspaceTabRequest }
  | {
      __mgWorkspaceTabs: true;
      action: "update-meta";
      payload: { tabId?: string; title?: string; href?: string };
    }
  | { __mgWorkspaceTabs: true; action: "close-self"; payload?: { tabId?: string } };

export interface WorkspaceChildMessage {
  __mgWorkspaceTabsChild: true;
  command: WorkspaceTabCommand;
}

export const WORKSPACE_HOST_EVENT = "mg:workspace-tabs-host";
export const WORKSPACE_CHILD_EVENT = "mg:workspace-tabs-child";
export const TAB_FRAME_PARAM = "__tab";
export const TAB_ID_PARAM = "__tabId";

/** Retorna true quando a janela atual está rodando dentro de um iframe de aba interna. */
export function isEmbeddedWorkspaceFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    return sp.get(TAB_FRAME_PARAM) === "1";
  } catch {
    return false;
  }
}

/** Lê o `__tabId` injetado na URL do iframe da aba, se existir. */
export function getEmbeddedTabId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return new URLSearchParams(window.location.search).get(TAB_ID_PARAM);
  } catch {
    return null;
  }
}

/** Remove `__tab` e `__tabId` de uma URL interna `/app/...`. */
export function stripTabFrameParams(rawHref: string): string {
  if (!rawHref) return "/app/inbox";
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const u = new URL(rawHref, base);
    u.searchParams.delete(TAB_FRAME_PARAM);
    u.searchParams.delete(TAB_ID_PARAM);
    const qs = u.searchParams.toString();
    return `${u.pathname}${qs ? `?${qs}` : ""}${u.hash || ""}`;
  } catch {
    return rawHref;
  }
}

/** Acrescenta `__tab=1` e opcionalmente `__tabId=<id>` numa URL interna `/app/...`. */
export function appendTabFrameParams(rawHref: string, tabId?: string): string {
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const u = new URL(stripTabFrameParams(rawHref), base);
    u.searchParams.set(TAB_FRAME_PARAM, "1");
    if (tabId) u.searchParams.set(TAB_ID_PARAM, tabId);
    const qs = u.searchParams.toString();
    return `${u.pathname}${qs ? `?${qs}` : ""}${u.hash || ""}`;
  } catch {
    const sep = rawHref.includes("?") ? "&" : "?";
    return `${rawHref}${sep}${TAB_FRAME_PARAM}=1${tabId ? `&${TAB_ID_PARAM}=${encodeURIComponent(tabId)}` : ""}`;
  }
}

export function inferTabMeta(rawHref: string): {
  kind: WorkspaceTabKind;
  key: string;
  title: string;
  pathname: string;
} {
  const clean = stripTabFrameParams(rawHref);
  const pathname = clean.split("?")[0] || "/app";

  if (pathname === "/app/dashboard" || pathname.startsWith("/app/dashboard/")) {
    return { kind: "dashboard", key: "dashboard", title: "Dashboard", pathname };
  }
  if (pathname === "/app/inbox" || pathname.startsWith("/app/inbox/")) {
    return { kind: "inbox", key: "inbox", title: "Inbox", pathname };
  }
  if (pathname === "/app/email" || pathname.startsWith("/app/email/")) {
    return { kind: "gmail", key: "gmail", title: "Gmail", pathname };
  }
  if (pathname === "/app/orcamentos" || pathname.startsWith("/app/orcamentos/")) {
    return { kind: "orcamentos", key: "orcamentos", title: "Orçamentos", pathname };
  }
  if (pathname === "/app/producao" || pathname.startsWith("/app/producao/")) {
    return { kind: "producao", key: "producao", title: "Produção / O.S.", pathname };
  }
  if (pathname === "/app/financeiro" || pathname.startsWith("/app/financeiro/")) {
    return { kind: "financeiro", key: "financeiro", title: "Financeiro", pathname };
  }
  if (pathname === "/app/radar" || pathname.startsWith("/app/radar/")) {
    return { kind: "radar", key: "radar", title: "Radar", pathname };
  }
  if (pathname === "/app/agenda" || pathname.startsWith("/app/agenda/")) {
    return { kind: "agenda", key: "agenda", title: "Agenda", pathname };
  }
  if (pathname === "/app/contacts" || pathname.startsWith("/app/contacts/")) {
    return { kind: "contatos", key: "contatos", title: "Contatos", pathname };
  }
  if (pathname === "/app/crm" || pathname.startsWith("/app/crm/") || pathname.startsWith("/app/funis")) {
    return { kind: "funis", key: pathname, title: "CRM / Funis", pathname };
  }
  if (pathname === "/app/cadastros" || pathname.startsWith("/app/cadastros/")) {
    return { kind: "cadastros", key: "cadastros", title: "Cadastros", pathname };
  }
  if (pathname.startsWith("/app/settings")) {
    return { kind: "configuracoes", key: "configuracoes", title: "Configurações", pathname };
  }

  const lastSegment = pathname.split("/").filter(Boolean).pop() || "Painel";
  const formatted = lastSegment.charAt(0).toUpperCase() + lastSegment.slice(1).replace(/[-_]/g, " ");
  return { kind: "generic", key: pathname, title: formatted, pathname };
}

function postToWorkspaceHost(msg: WorkspaceHostMessage): boolean {
  if (typeof window === "undefined") return false;
  if (isEmbeddedWorkspaceFrame()) {
    try {
      window.parent.postMessage(msg, window.location.origin);
      return true;
    } catch {
      return false;
    }
  }
  if (
    (window as unknown as { __mgWorkspaceTabsReady?: boolean }).__mgWorkspaceTabsReady
  ) {
    window.dispatchEvent(new CustomEvent<WorkspaceHostMessage>(WORKSPACE_HOST_EVENT, { detail: msg }));
    return true;
  }
  return false;
}

/**
 * Abre ou foca uma aba interna do CRM.
 * Se o sistema de abas não estiver montado (ex.: celular), navega normalmente.
 */
export function openWorkspaceTab(req: OpenWorkspaceTabRequest): boolean {
  const cleanHref = stripTabFrameParams(req.href);
  const inferred = inferTabMeta(cleanHref);
  const normalized: OpenWorkspaceTabRequest = {
    href: cleanHref,
    kind: req.kind ?? inferred.kind,
    key: req.key ?? inferred.key,
    title: req.title ?? inferred.title,
    allowMultiple: req.allowMultiple,
    resetToHref: req.resetToHref,
    command: req.command,
  };

  const sent = postToWorkspaceHost({
    __mgWorkspaceTabs: true,
    action: "open",
    payload: normalized,
  });

  if (!sent && typeof window !== "undefined") {
    window.location.assign(cleanHref);
    return false;
  }
  return sent;
}

/**
 * Foca a aba de Inbox se já estiver aberta (sem duplicar) e seleciona a conversa;
 * caso contrário abre o Inbox já naquela conversa.
 */
export function focusOrOpenInboxConversation(
  conversationId: string | null | undefined,
  contactName?: string,
): boolean {
  const href = conversationId
    ? `/app/inbox?id=${encodeURIComponent(conversationId)}`
    : "/app/inbox";
  return openWorkspaceTab({
    href,
    kind: "inbox",
    key: "inbox",
    title: contactName ? `Inbox • ${contactName.slice(0, 18)}` : "Inbox",
    allowMultiple: false,
    command: conversationId
      ? { type: "select-conversation", conversationId }
      : undefined,
  });
}

/**
 * Foca a aba de Produção / O.S. se já estiver aberta (sem duplicar) e seleciona a O.S.;
 * caso contrário abre a aba de Produção já nessa O.S.
 */
export function focusOrOpenProducaoOs(osId: string, codigoOs?: string): boolean {
  const href = osId
    ? `/app/producao?os=${encodeURIComponent(osId)}`
    : "/app/producao";
  return openWorkspaceTab({
    href,
    kind: "producao",
    key: "producao",
    title: codigoOs ? `O.S. • ${codigoOs}` : "Produção / O.S.",
    allowMultiple: false,
    command: osId ? { type: "focus-os", osId } : undefined,
  });
}

/** Atualiza título e/ou href da aba atual no cabeçalho das abas internas. */
export function updateCurrentWorkspaceTabMeta(meta: { title?: string; href?: string }): void {
  const tabId = getEmbeddedTabId() ?? undefined;
  postToWorkspaceHost({
    __mgWorkspaceTabs: true,
    action: "update-meta",
    payload: {
      tabId,
      title: meta.title,
      href: meta.href ? stripTabFrameParams(meta.href) : undefined,
    },
  });
}

/** Registra um listener para comandos recebidos pela aba (tanto como aba primária quanto iframe). */
export function subscribeWorkspaceTabCommands(
  handler: (command: WorkspaceTabCommand) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const onMessage = (ev: MessageEvent) => {
    if (ev.origin !== window.location.origin) return;
    const data = ev.data as WorkspaceChildMessage | null | undefined;
    if (data && data.__mgWorkspaceTabsChild && data.command) {
      handler(data.command);
    }
  };

  const onCustom = (ev: Event) => {
    const custom = ev as CustomEvent<WorkspaceTabCommand>;
    if (custom.detail) {
      handler(custom.detail);
    }
  };

  window.addEventListener("message", onMessage);
  window.addEventListener(WORKSPACE_CHILD_EVENT, onCustom);

  return () => {
    window.removeEventListener("message", onMessage);
    window.removeEventListener(WORKSPACE_CHILD_EVENT, onCustom);
  };
}
