"use client";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sidebar } from "@/components/shell/Sidebar";
import { BarraFlutuanteDoShell } from "@/components/shell/BarraFlutuanteDoShell";
import { BarraInferior } from "@/components/shell/BarraInferior";
import { BarraDeProgressoNavegacao } from "@/components/shell/BarraDeProgressoNavegacao";
import { WorkspaceTabBar } from "@/components/shell/WorkspaceTabBar";
import {
  WorkspaceTabsProvider,
  useWorkspaceTabs,
} from "@/components/shell/WorkspaceTabsProvider";
import {
  LAST_LOGIN_USER_KEY,
  REQUIRE_LOGIN_REOPEN_KEY,
  SESSION_UNLOCKED_KEY,
} from "@/components/auth/LoginForm";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useSinalDePresenca } from "@/hooks/atendimento/useSinalDePresenca";
import { useInboundMessageAlerts } from "@/hooks/notifications/useInboundMessageAlerts";
import { useInboundCallAlerts } from "@/hooks/calls/useInboundCallAlerts";
import { useCrmAlerts } from "@/hooks/notifications/useCrmAlerts";
import { useNotifyOpenFromServiceWorker } from "@/lib/notifications/notify_open";
import { ensureNotifyServiceWorker } from "@/lib/notifications/service_worker";
import { estiloDaReserva, useOcupacaoDoRodape } from "@/lib/ui/rodape-ocupado";
import {
  appendTabFrameParams,
  getEmbeddedTabId,
  isEmbeddedWorkspaceFrame,
  stripTabFrameParams,
  subscribeWorkspaceTabCommands,
  updateCurrentWorkspaceTabMeta,
} from "@/lib/ui/workspace-tabs";
import { cn } from "@/lib/utils";

interface AppShellProps {
  sidebarCollapsed: boolean;
  /**
   * A pessoa pode atender (agent+)? Vem do papel resolvido no layout, e não de
   * uma consulta desta casca.
   */
  podeAtender: boolean;
  children: ReactNode;
}

function EmbeddedTabMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const noInbox = pathname === "/app/inbox" || (pathname?.startsWith("/app/inbox/") ?? false);

  useEffect(() => {
    if (!pathname) return;
    const clean =
      typeof window !== "undefined"
        ? stripTabFrameParams(`${window.location.pathname}${window.location.search}`)
        : pathname;
    updateCurrentWorkspaceTabMeta({ href: clean });
  }, [pathname]);

  useEffect(() => {
    return subscribeWorkspaceTabCommands((cmd) => {
      if (cmd.type !== "navigate-root" || !cmd.href) return;
      const currentClean =
        typeof window !== "undefined"
          ? stripTabFrameParams(`${window.location.pathname}${window.location.search}`)
          : pathname;
      if (currentClean !== cmd.href) {
        const tabId = getEmbeddedTabId() ?? undefined;
        router.push(appendTabFrameParams(cmd.href, tabId));
      }
    });
  }, [pathname, router]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background">
      <BarraDeProgressoNavegacao />
      <main
        className={
          noInbox
            ? "app-hide-page-headers h-full min-h-0 min-w-0 flex-1 overflow-hidden p-0"
            : "app-hide-page-headers min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6"
        }
      >
        {children}
      </main>
    </div>
  );
}

function WorkspacePanes({
  noInbox,
  ocupacaoDoRodape,
  children,
}: {
  noInbox: boolean;
  ocupacaoDoRodape: number;
  children: ReactNode;
}) {
  const ctx = useWorkspaceTabs();
  const tabs = ctx?.tabs ?? [];
  const activeTabId = ctx?.activeTabId ?? "tab-primary";
  const primaryClosed = ctx?.primaryClosed ?? false;
  const registerIframe = ctx?.registerIframe;
  const primaryActive = !primaryClosed && activeTabId === "tab-primary";
  const secondaryTabs = tabs.filter((t) => !t.isPrimary);

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {!primaryClosed && (
        <main
          className={cn(
            noInbox
              ? "app-hide-page-headers h-full min-h-0 min-w-0 flex-1 overflow-hidden p-0 pb-[var(--rodape-ocupado,0px)] md:pb-0"
              : "app-hide-page-headers min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-3 pb-area-segura sm:p-5 lg:p-6",
            !primaryActive && "hidden",
          )}
          style={estiloDaReserva(ocupacaoDoRodape)}
          data-rodape-ocupado={ocupacaoDoRodape}
        >
          {children}
        </main>
      )}
      {secondaryTabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        const iframeSrc = appendTabFrameParams(tab.initialHref, tab.id);
        return (
          <iframe
            key={tab.id}
            ref={(el) => registerIframe?.(tab.id, el)}
            src={iframeSrc}
            title={tab.title}
            className={cn(
              "min-h-0 w-full flex-1 border-0 bg-background",
              isActive ? "block" : "hidden",
            )}
          />
        );
      })}
    </div>
  );
}

function TopLevelAppShell({ sidebarCollapsed, podeAtender, children }: AppShellProps) {
  const { signOut, user } = useAuth();
  useInboundMessageAlerts();
  useInboundCallAlerts();
  useCrmAlerts();
  useNotifyOpenFromServiceWorker();
  useEffect(() => {
    void ensureNotifyServiceWorker();
  }, []);
  useSinalDePresenca(podeAtender);

  // Se o operador marcou "Pedir senha ao reabrir o navegador", ao abrir uma nova
  // janela do Chrome (sessionStorage limpo) exige digitar a senha mantendo o usuário salvo.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const requireOnReopen = window.localStorage.getItem(REQUIRE_LOGIN_REOPEN_KEY) === "1";
      const unlocked = window.sessionStorage.getItem(SESSION_UNLOCKED_KEY) === "1";
      if (requireOnReopen && !unlocked) {
        if (!window.localStorage.getItem(LAST_LOGIN_USER_KEY)) {
          const remembered = user.full_name?.trim() || user.email;
          if (remembered) window.localStorage.setItem(LAST_LOGIN_USER_KEY, remembered);
        }
        void signOut();
      }
    } catch {
      // ignora
    }
  }, [signOut, user.full_name, user.email]);

  const ocupacaoDoRodape = useOcupacaoDoRodape();
  const pathname = usePathname();
  const noInbox = pathname === "/app/inbox" || (pathname?.startsWith("/app/inbox/") ?? false);

  return (
    <WorkspaceTabsProvider enabled>
      <div className="flex h-[calc(100dvh-var(--faixas-de-cima,0px))] w-full overflow-hidden bg-background">
        <BarraDeProgressoNavegacao />
        <div className="hidden md:block">
          <Sidebar collapsed={sidebarCollapsed} />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <WorkspaceTabBar />
          {noInbox ? <BarraFlutuanteDoShell /> : null}
          <WorkspacePanes noInbox={noInbox} ocupacaoDoRodape={ocupacaoDoRodape}>
            {children}
          </WorkspacePanes>
        </div>
        <BarraInferior />
      </div>
    </WorkspaceTabsProvider>
  );
}

function AppShellInner(props: AppShellProps) {
  const searchParams = useSearchParams();
  const isTabParam = searchParams.get("__tab") === "1";
  const [embeddedByWindow, setEmbeddedByWindow] = useState(false);

  useEffect(() => {
    if (!isEmbeddedWorkspaceFrame()) return;
    const timer = window.setTimeout(() => setEmbeddedByWindow(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (isTabParam || embeddedByWindow) {
    return <EmbeddedTabMain>{props.children}</EmbeddedTabMain>;
  }

  return <TopLevelAppShell {...props} />;
}

export function AppShell(props: AppShellProps) {
  return (
    <Suspense fallback={<TopLevelAppShell {...props} />}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
