"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { ArrowCircleUp } from "@/lib/ui/icons";
import { apiClient } from "@/lib/api/client";
import { useWorkspaceTabs } from "@/components/shell/WorkspaceTabsProvider";
import { cn } from "@/lib/utils";

interface LocalSystemVersionResponse {
  current_version: string;
  current_sha: string;
  latest_sha: string | null;
  update_available: boolean;
  can_manage: boolean;
}

/**
 * Rodapé da sidebar: mostra a versão real instalada (ex.: v0.1.0 · 041264a)
 * e exibe o botão/aviso "Atualizar" SOMENTE quando houver atualização disponível.
 */
export function VersionFooter({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const workspaceTabs = useWorkspaceTabs();
  const { data } = useQuery({
    queryKey: ["local-system-version"],
    queryFn: async () => {
      const envelope = await apiClient.get<{ data: LocalSystemVersionResponse }>(
        "/api/v1/settings/system-update",
      );
      return envelope.data;
    },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

  if (!data || collapsed) return null;

  const ver = data.current_version ? `v${data.current_version.replace(/^v/i, "")}` : "v1.0.0";
  const sha = data.current_sha ? ` · ${data.current_sha}` : "";
  const label = `${ver}${sha}`;
  const mostrarAtualizacao = Boolean(data.can_manage && data.update_available);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onNavigate?.();
    if (
      !workspaceTabs ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    e.preventDefault();
    workspaceTabs.openOrFocusTab({
      href: "/app/settings/atualizacao",
      title: "Atualização do sistema",
      resetToHref: true,
    });
  };

  return (
    <div className="space-y-1">
      <Link
        href="/app/settings/atualizacao"
        onClick={handleClick}
        title={`Versão instalada: ${label}`}
        className={cn(
          "block rounded-md px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground",
          collapsed && "px-0 text-center",
        )}
      >
        Versão {label}
      </Link>

      {mostrarAtualizacao && (
        <Link
          href="/app/settings/atualizacao"
          onClick={handleClick}
          title={
            data.latest_sha
              ? `Nova atualização disponível (${data.latest_sha})`
              : "Nova atualização disponível"
          }
          className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          <ArrowCircleUp size={14} aria-hidden className="shrink-0" />
          <span className="truncate">
            Atualizar{data.latest_sha ? ` · ${data.latest_sha}` : ""}
          </span>
        </Link>
      )}
    </div>
  );
}
