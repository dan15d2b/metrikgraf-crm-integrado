"use client";

import React from "react";
import {
  Calculator,
  Calendar,
  ClipboardList,
  DollarSign,
  FolderKanban,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MessageSquare,
  Plus,
  Radar,
  Settings,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspaceTabs } from "@/components/shell/WorkspaceTabsProvider";
import { BarraFlutuanteDoShell } from "@/components/shell/BarraFlutuanteDoShell";
import type { WorkspaceTabKind } from "@/lib/ui/workspace-tabs";
import { cn } from "@/lib/utils";

function TabIcon({ kind, active }: { kind: WorkspaceTabKind; active: boolean }) {
  const cls = cn(
    "h-3.5 w-3.5 shrink-0",
    active ? "text-primary" : "text-muted-foreground",
  );
  switch (kind) {
    case "dashboard":
      return <LayoutDashboard className={cls} />;
    case "inbox":
      return <MessageSquare className={cls} />;
    case "orcamentos":
      return <Calculator className={cls} />;
    case "producao":
      return <ClipboardList className={cls} />;
    case "financeiro":
      return <DollarSign className={cls} />;
    case "gmail":
      return <Mail className={cn("h-3.5 w-3.5 shrink-0", active ? "text-red-500" : "text-muted-foreground")} />;
    case "radar":
      return <Radar className={cls} />;
    case "agenda":
      return <Calendar className={cls} />;
    case "contatos":
      return <Users className={cls} />;
    case "funis":
      return <FolderKanban className={cls} />;
    case "cadastros":
      return <SlidersHorizontal className={cls} />;
    case "configuracoes":
      return <Settings className={cls} />;
    default:
      return <LayoutGrid className={cls} />;
  }
}

export function WorkspaceTabBar() {
  const ctx = useWorkspaceTabs();
  if (!ctx) return null;

  const { tabs, activeTabId, activateTab, closeTab, openOrFocusTab } = ctx;

  return (
    <div
      className="hidden md:flex h-10 shrink-0 items-center gap-1 border-b border-border bg-muted/40 px-2 select-none"
      role="tablist"
      aria-label="Abas internas do sistema"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar py-1">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => activateTab(tab.id)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  closeTab(tab.id);
                }
              }}
              title={tab.title}
              className={cn(
                "group relative flex h-8 max-w-[220px] min-w-[110px] shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-all",
                isActive
                  ? "border-border bg-background text-foreground shadow-xs font-semibold"
                  : "border-transparent bg-transparent text-muted-foreground hover:border-border/60 hover:bg-background/60 hover:text-foreground",
              )}
            >
              <TabIcon kind={tab.kind} active={isActive} />
              <span className="min-w-0 flex-1 truncate">{tab.title}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                aria-label={`Fechar aba ${tab.title}`}
                title="Fechar aba"
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm transition-colors",
                  isActive
                    ? "text-muted-foreground hover:bg-muted hover:text-foreground"
                    : "text-muted-foreground opacity-75 group-hover:opacity-100 hover:bg-muted hover:text-foreground",
                )}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title="Abrir nova aba interna"
              aria-label="Abrir nova aba interna"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/dashboard",
                  kind: "dashboard",
                  key: "dashboard",
                  title: "Dashboard",
                })
              }
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Dashboard
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({ href: "/app/inbox", kind: "inbox", key: "inbox", title: "Inbox" })
              }
            >
              <MessageSquare className="mr-2 h-4 w-4" />
              Inbox (Conversas)
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/orcamentos?novo=1",
                  kind: "orcamentos",
                  key: `orcamento-novo-${Date.now()}`,
                  title: "Novo Orçamento",
                  allowMultiple: true,
                })
              }
            >
              <Calculator className="mr-2 h-4 w-4" />
              Novo Orçamento
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/orcamentos",
                  kind: "orcamentos",
                  key: "orcamentos",
                  title: "Orçamentos",
                })
              }
            >
              <Calculator className="mr-2 h-4 w-4" />
              Lista de Orçamentos
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/producao",
                  kind: "producao",
                  key: "producao",
                  title: "Produção / O.S.",
                })
              }
            >
              <ClipboardList className="mr-2 h-4 w-4" />
              Produção / O.S.
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/financeiro",
                  kind: "financeiro",
                  key: "financeiro",
                  title: "Financeiro",
                })
              }
            >
              <DollarSign className="mr-2 h-4 w-4" />
              Financeiro
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                openOrFocusTab({
                  href: "/app/email",
                  kind: "gmail",
                  key: "gmail",
                  title: "Gmail",
                })
              }
            >
              <Mail className="mr-2 h-4 w-4 text-red-500" />
              Gmail (E-mails)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <BarraFlutuanteDoShell inline />
    </div>
  );
}
