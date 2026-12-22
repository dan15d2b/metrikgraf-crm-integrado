"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  WORKSPACE_CHILD_EVENT,
  WORKSPACE_HOST_EVENT,
  inferTabMeta,
  stripTabFrameParams,
  type OpenWorkspaceTabRequest,
  type WorkspaceChildMessage,
  type WorkspaceHostMessage,
  type WorkspaceTabCommand,
  type WorkspaceTabItem,
} from "@/lib/ui/workspace-tabs";

const STORAGE_KEY = "mg:workspace-tabs:v1";
const PRIMARY_TAB_ID = "tab-primary";

interface WorkspaceTabsContextValue {
  tabs: WorkspaceTabItem[];
  activeTabId: string;
  activeTab: WorkspaceTabItem | null;
  primaryTabId: string | null;
  primaryClosed: boolean;
  openOrFocusTab: (req: OpenWorkspaceTabRequest) => string;
  activateTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  registerIframe: (tabId: string, el: HTMLIFrameElement | null) => void;
}

const WorkspaceTabsContext = createContext<WorkspaceTabsContextValue | null>(null);

export function useWorkspaceTabs(): WorkspaceTabsContextValue | null {
  return useContext(WorkspaceTabsContext);
}

function makeTabId(): string {
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function WorkspaceTabsProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/app/inbox";
  const router = useRouter();

  const iframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const pendingCommandsRef = useRef<Map<string, WorkspaceTabCommand[]>>(new Map());

  const [tabs, setTabs] = useState<WorkspaceTabItem[]>(() => {
    const initialHref =
      typeof window !== "undefined"
        ? stripTabFrameParams(`${window.location.pathname}${window.location.search}`)
        : pathname;
    const meta = inferTabMeta(initialHref);
    return [
      {
        id: PRIMARY_TAB_ID,
        key: meta.key,
        kind: meta.kind,
        title: meta.title,
        href: initialHref,
        initialHref,
        isPrimary: true,
      },
    ];
  });

  const [activeTabId, setActiveTabId] = useState<string>(PRIMARY_TAB_ID);
  const [primaryClosed, setPrimaryClosed] = useState<boolean>(false);

  const tabsRef = useRef(tabs);
  const activeTabIdRef = useRef(activeTabId);
  useEffect(() => {
    tabsRef.current = tabs;
    activeTabIdRef.current = activeTabId;
  }, [tabs, activeTabId]);

  // Marca global para que helpers saibam que o host de abas está montado
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const win = window as unknown as { __mgWorkspaceTabsReady?: boolean };
    win.__mgWorkspaceTabsReady = true;
    return () => {
      win.__mgWorkspaceTabsReady = false;
    };
  }, [enabled]);

  // Restaura abas secundárias salvas na sessão atual (se houver)
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw) as Array<{
          id?: string;
          key?: string;
          kind?: WorkspaceTabItem["kind"];
          title?: string;
          href?: string;
        }>;
        if (!Array.isArray(saved) || saved.length === 0) return;

        setTabs((prev) => {
          const primary = prev[0];
          if (!primary) return prev;
          const extras: WorkspaceTabItem[] = [];
          for (const item of saved.slice(0, 10)) {
            if (!item?.href || typeof item.href !== "string") continue;
            const clean = stripTabFrameParams(item.href);
            if (!clean.startsWith("/app")) continue;
            const meta = inferTabMeta(clean);
            const key = item.key || meta.key;
            if (key === primary.key) continue;
            if (extras.some((x) => x.key === key)) continue;
            extras.push({
              id: item.id || makeTabId(),
              key,
              kind: item.kind || meta.kind,
              title: item.title || meta.title,
              href: clean,
              initialHref: clean,
              isPrimary: false,
            });
          }
          return extras.length > 0 ? [primary, ...extras] : prev;
        });
      } catch {
        // sessionStorage indisponível
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  // Persiste abas secundárias abertas na sessão
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    try {
      const secondary = tabs
        .filter((t) => !t.isPrimary)
        .map(({ id, key, kind, title, href }) => ({ id, key, kind, title, href }));
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(secondary));
    } catch {
      // ignora quota/storage bloqueado
    }
  }, [enabled, tabs]);

  const dispatchCommandToTab = useCallback(
    (tab: WorkspaceTabItem, command: WorkspaceTabCommand) => {
      if (typeof window === "undefined") return;
      if (tab.isPrimary) {
        window.dispatchEvent(
          new CustomEvent<WorkspaceTabCommand>(WORKSPACE_CHILD_EVENT, { detail: command }),
        );
        return;
      }
      const iframe = iframeMapRef.current.get(tab.id);
      if (iframe?.contentWindow) {
        const payload: WorkspaceChildMessage = {
          __mgWorkspaceTabsChild: true,
          command,
        };
        try {
          iframe.contentWindow.postMessage(payload, window.location.origin);
        } catch {
          // fallback: enfileira até o onload
          const list = pendingCommandsRef.current.get(tab.id) ?? [];
          list.push(command);
          pendingCommandsRef.current.set(tab.id, list);
        }
      } else {
        const list = pendingCommandsRef.current.get(tab.id) ?? [];
        list.push(command);
        pendingCommandsRef.current.set(tab.id, list);
      }
    },
    [],
  );

  const registerIframe = useCallback((tabId: string, el: HTMLIFrameElement | null) => {
    if (!el) {
      iframeMapRef.current.delete(tabId);
      return;
    }
    iframeMapRef.current.set(tabId, el);
    const queued = pendingCommandsRef.current.get(tabId);
    if (queued && queued.length > 0 && el.contentWindow && typeof window !== "undefined") {
      const onLoad = () => {
        const toSend = pendingCommandsRef.current.get(tabId) ?? [];
        pendingCommandsRef.current.delete(tabId);
        for (const cmd of toSend) {
          const msg: WorkspaceChildMessage = { __mgWorkspaceTabsChild: true, command: cmd };
          try {
            el.contentWindow?.postMessage(msg, window.location.origin);
          } catch {
            // ignora
          }
        }
      };
      el.addEventListener("load", onLoad, { once: true });
    }
  }, []);

  const openOrFocusTab = useCallback(
    (req: OpenWorkspaceTabRequest): string => {
      const cleanHref = stripTabFrameParams(req.href);
      const inferred = inferTabMeta(cleanHref);
      const kind = req.kind ?? inferred.kind;
      const key = req.key ?? inferred.key;
      const title = req.title ?? inferred.title;

      const currentTabs = tabsRef.current;
      const activeTabNow = currentTabs.find((t) => t.id === activeTabIdRef.current);

      const matchesSectionRoot = (t: WorkspaceTabItem): boolean => {
        const tPath = t.href.split("?")[0] || t.href;
        const targetPath = cleanHref.split("?")[0] || cleanHref;
        if (t.key === key) return true;
        if (tPath === targetPath || tPath.startsWith(`${targetPath}/`)) return true;
        if (kind !== "generic" && t.kind === kind) return true;
        return false;
      };

      // 1. Tenta deduplicar:
      // - Quando `resetToHref` (clique na barra lateral): prioriza a aba ativa se já pertence
      //   à mesma seção; senão foca a aba daquela seção e reseta para a tela inicial (`cleanHref`).
      // - Nos demais casos: deduplica por key exata ou por kind para módulos singleton.
      const existing = req.resetToHref
        ? (activeTabNow && matchesSectionRoot(activeTabNow) ? activeTabNow : undefined) ??
          currentTabs.find((t) => t.key === key) ??
          currentTabs.find((t) => matchesSectionRoot(t))
        : currentTabs.find((t) => t.key === key) ??
          (!req.allowMultiple &&
          (kind === "dashboard" ||
            kind === "inbox" ||
            kind === "producao" ||
            kind === "financeiro" ||
            kind === "gmail" ||
            kind === "radar" ||
            kind === "agenda" ||
            kind === "contatos" ||
            kind === "configuracoes" ||
            kind === "cadastros")
            ? currentTabs.find((t) => t.kind === kind)
            : undefined);

      if (existing) {
        setActiveTabId(existing.id);
        if (req.resetToHref) {
          setTabs((prev) =>
            prev.map((t) =>
              t.id === existing.id
                ? { ...t, title, href: cleanHref, key, kind }
                : t,
            ),
          );
          if (existing.isPrimary && typeof window !== "undefined") {
            const currentFull = stripTabFrameParams(
              `${window.location.pathname}${window.location.search}`,
            );
            if (currentFull !== cleanHref) {
              router.push(cleanHref);
            }
          }
          dispatchCommandToTab(existing, { type: "navigate-root", href: cleanHref });
        } else if (req.title && req.title !== existing.title) {
          setTabs((prev) =>
            prev.map((t) =>
              t.id === existing.id
                ? { ...t, title: req.title ?? t.title, href: cleanHref }
                : t,
            ),
          );
        }
        if (req.command) {
          dispatchCommandToTab(existing, req.command);
        }
        return existing.id;
      }

      // 2. Abre nova aba logo ao lado da aba ativa
      const newTab: WorkspaceTabItem = {
        id: makeTabId(),
        key,
        kind,
        title,
        href: cleanHref,
        initialHref: cleanHref,
        isPrimary: false,
      };

      setTabs((prev) => {
        const activeIdx = prev.findIndex((t) => t.id === activeTabIdRef.current);
        if (activeIdx === -1 || activeIdx === prev.length - 1) {
          return [...prev, newTab];
        }
        const copy = [...prev];
        copy.splice(activeIdx + 1, 0, newTab);
        return copy;
      });
      setActiveTabId(newTab.id);

      if (req.command) {
        const list = pendingCommandsRef.current.get(newTab.id) ?? [];
        list.push(req.command);
        pendingCommandsRef.current.set(newTab.id, list);
      }
      return newTab.id;
    },
    [dispatchCommandToTab, router],
  );

  const activateTab = useCallback((tabId: string) => {
    setActiveTabId(tabId);
  }, []);

  const closeTab = useCallback((tabId: string) => {
    const current = tabsRef.current;
    const idx = current.findIndex((t) => t.id === tabId);
    if (idx === -1) return;

    const target = current[idx]!;
    if (target.isPrimary) {
      setPrimaryClosed(true);
    }

    const remaining = current.filter((t) => t.id !== tabId);
    iframeMapRef.current.delete(tabId);
    pendingCommandsRef.current.delete(tabId);

    if (remaining.length === 0) {
      // Nunca deixa o workspace vazio: abre Inbox limpo
      const fallback: WorkspaceTabItem = {
        id: makeTabId(),
        key: "inbox",
        kind: "inbox",
        title: "Inbox",
        href: "/app/inbox",
        initialHref: "/app/inbox",
        isPrimary: false,
      };
      setTabs([fallback]);
      setActiveTabId(fallback.id);
      return;
    }

    setTabs(remaining);
    if (activeTabIdRef.current === tabId) {
      const nextIdx = Math.min(idx, remaining.length - 1);
      setActiveTabId(remaining[nextIdx]!.id);
    }
  }, []);

  const updateTabMeta = useCallback(
    (payload: { tabId?: string; title?: string; href?: string }, sourceWindow?: MessageEventSource | null) => {
      let resolvedTabId = payload.tabId;
      if (!resolvedTabId && sourceWindow) {
        for (const [id, iframe] of iframeMapRef.current.entries()) {
          if (iframe.contentWindow === sourceWindow) {
            resolvedTabId = id;
            break;
          }
        }
      }
      if (!resolvedTabId) {
        resolvedTabId = PRIMARY_TAB_ID;
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== resolvedTabId) return t;
          return {
            ...t,
            ...(payload.title ? { title: payload.title } : {}),
            ...(payload.href ? { href: stripTabFrameParams(payload.href) } : {}),
          };
        }),
      );
    },
    [],
  );

  // Escuta mensagens vindas tanto dos iframes (postMessage) quanto da aba primária (CustomEvent)
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handleHostMessage = (
      msg: WorkspaceHostMessage | null | undefined,
      sourceWindow?: MessageEventSource | null,
    ) => {
      if (!msg || !msg.__mgWorkspaceTabs) return;
      if (msg.action === "open") {
        openOrFocusTab(msg.payload);
      } else if (msg.action === "update-meta") {
        updateTabMeta(msg.payload, sourceWindow);
      } else if (msg.action === "close-self") {
        const targetId = msg.payload?.tabId ?? activeTabIdRef.current;
        closeTab(targetId);
      }
    };

    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      handleHostMessage(ev.data as WorkspaceHostMessage, ev.source);
    };

    const onCustom = (ev: Event) => {
      const custom = ev as CustomEvent<WorkspaceHostMessage>;
      handleHostMessage(custom.detail, null);
    };

    window.addEventListener("message", onMessage);
    window.addEventListener(WORKSPACE_HOST_EVENT, onCustom);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener(WORKSPACE_HOST_EVENT, onCustom);
    };
  }, [enabled, openOrFocusTab, updateTabMeta, closeTab]);

  // Atualiza URL da aba primária quando o Next Router navega nela diretamente
  useEffect(() => {
    if (!enabled || primaryClosed) return;
    const timer = window.setTimeout(() => {
      const clean =
        typeof window !== "undefined"
          ? stripTabFrameParams(`${window.location.pathname}${window.location.search}`)
          : pathname;
      const meta = inferTabMeta(clean);
      setTabs((prev) =>
        prev.map((t) =>
          t.isPrimary
            ? { ...t, href: clean, kind: meta.kind, key: meta.key, title: meta.title }
            : t,
        ),
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [enabled, pathname, primaryClosed]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId],
  );

  const value = useMemo<WorkspaceTabsContextValue>(
    () => ({
      tabs,
      activeTabId: activeTab?.id ?? activeTabId,
      activeTab,
      primaryTabId: primaryClosed ? null : PRIMARY_TAB_ID,
      primaryClosed,
      openOrFocusTab,
      activateTab,
      closeTab,
      registerIframe,
    }),
    [
      tabs,
      activeTab,
      activeTabId,
      primaryClosed,
      openOrFocusTab,
      activateTab,
      closeTab,
      registerIframe,
    ],
  );

  return (
    <WorkspaceTabsContext.Provider value={value}>
      {children}
    </WorkspaceTabsContext.Provider>
  );
}
