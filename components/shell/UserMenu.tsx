"use client";
import { useState, useTransition } from "react";
import { KeyRound, RefreshCw, Users } from "lucide-react";
import { toast } from "sonner";
import { useUser, useAuth } from "@/hooks/auth/AuthProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SeletorDeIdioma } from "@/components/shell/SeletorDeIdioma";
import {
  LAST_LOGIN_USER_KEY,
  SESSION_UNLOCKED_KEY,
} from "@/components/auth/LoginForm";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { roleAtLeast } from "@/lib/auth/types";
import { openWorkspaceTab } from "@/lib/ui/workspace-tabs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignOut, ShieldCheck } from "@/lib/ui/icons";
import { useSystemVersion } from "@/hooks/system/useSystemVersion";

function initials(name: string | null, email: string): string {
  if (name && name.trim()) {
    return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

function shortDisplayName(name: string | null, email: string): string {
  if (name && name.trim()) {
    return name.trim().split(/\s+/)[0] || name.trim();
  }
  return email.split("@")[0] || email;
}

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const user = useUser();
  const { signOut, activeOrg } = useAuth();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { data: sysVersion } = useSystemVersion();

  const [pwdDialogOpen, setPwdDialogOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  const canManageTeam =
    user.is_platform_admin || Boolean(activeOrg?.role && roleAtLeast(activeOrg.role, "manager"));
  const displayName = user.full_name?.trim() || shortDisplayName(user.full_name, user.email);
  const firstLabel = shortDisplayName(user.full_name, user.email);

  const handleTrocarUsuario = () => {
    startTransition(async () => {
      try {
        window.localStorage.removeItem(LAST_LOGIN_USER_KEY);
        window.sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
      } catch {
        // ignora
      }
      await signOut();
      window.location.assign("/login?trocar=1");
    });
  };

  const handleSair = () => {
    startTransition(async () => {
      try {
        // Mantém o usuário salvo para digitar só a senha na próxima entrada
        window.localStorage.setItem(LAST_LOGIN_USER_KEY, displayName);
        window.sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
      } catch {
        // ignora
      }
      await signOut();
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 4) {
      toast.error(t("A nova senha deve ter pelo menos 4 caracteres."));
      return;
    }
    if (newPwd !== confirmPwd) {
      toast.error(t("As senhas não coincidem."));
      return;
    }
    setSavingPwd(true);
    try {
      await apiClient.post("/api/v1/auth/change-password", {
        ...(currentPwd ? { current_password: currentPwd } : {}),
        new_password: newPwd,
      });
      toast.success(t("Senha alterada com sucesso!"));
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setPwdDialogOpen(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : t("Não foi possível alterar a senha."),
      );
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className={compact ? "flex items-center gap-0.5" : "flex items-center gap-2"}>
      <SeletorDeIdioma />
      <ThemeToggle />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="h-8 gap-1.5 rounded-full px-1.5 pr-2.5"
            aria-label={`${t("Menu do usuário")}: ${displayName}`}
          >
            <Avatar className="h-7 w-7">
              {user.avatar_url && <AvatarImage src={user.avatar_url} alt="" />}
              <AvatarFallback className="text-[11px] font-bold">
                {initials(user.full_name, user.email)}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-[110px] truncate text-xs font-semibold sm:inline">
              {firstLabel}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[235px]">
          <DropdownMenuLabel>
            <div className="flex flex-col">
              <span className="text-sm font-semibold">{displayName}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => setPwdDialogOpen(true)}>
            <KeyRound className="mr-2 h-4 w-4" aria-hidden />
            {t("Alterar minha senha")}
          </DropdownMenuItem>

          {canManageTeam && (
            <DropdownMenuItem
              onClick={() => {
                openWorkspaceTab({
                  href: "/app/team",
                  kind: "configuracoes",
                  key: "/app/team",
                  title: t("Usuários e equipe"),
                });
              }}
            >
              <Users className="mr-2 h-4 w-4" aria-hidden />
              {t("Usuários e equipe")}
            </DropdownMenuItem>
          )}

          <DropdownMenuItem disabled={isPending} onClick={handleTrocarUsuario}>
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
            {t("Trocar usuário")}
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          {user.is_platform_admin && (
            <>
              <DropdownMenuItem
                asChild
                onClick={(event) => {
                  if (
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey ||
                    event.button !== 0
                  ) {
                    return;
                  }
                  event.preventDefault();
                  router.push("/admin");
                }}
              >
                <Link href="/admin" data-testid="porta-modo-administrador">
                  <ShieldCheck size={16} className="mr-2" aria-hidden />
                  <span className="flex flex-col">
                    <span>{t("Modo administrador")}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("Configurar este servidor")}
                    </span>
                  </span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}

          <DropdownMenuItem disabled={isPending} onClick={handleSair}>
            <SignOut size={16} className="mr-2" aria-hidden />
            {t("Sair")}
          </DropdownMenuItem>

          {sysVersion?.current_version && (
            <>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-1.5 text-[11px] text-muted-foreground">
                <span>
                  {t("Versão")} {sysVersion.current_version.replace(/^v/i, "")}
                </span>
                {sysVersion.is_owner && sysVersion.update_available && (
                  <Link
                    href="/app/settings/atualizacao"
                    className="flex items-center gap-1 font-medium text-primary hover:underline text-[10px]"
                  >
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                    </span>
                    {t("Atualizar")}
                  </Link>
                )}
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={pwdDialogOpen} onOpenChange={setPwdDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("Alterar minha senha")}</DialogTitle>
            <DialogDescription>
              {t("Pode ser uma senha numérica simples (mínimo 4 dígitos).")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="self_cur_pwd">{t("Senha atual")}</Label>
              <Input
                id="self_cur_pwd"
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder={t("Digite sua senha atual")}
                autoComplete="current-password"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="self_new_pwd">{t("Nova senha")}</Label>
              <Input
                id="self_new_pwd"
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder={t("Ex.: 1234 (mínimo 4 caracteres)")}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="self_conf_pwd">{t("Confirmar nova senha")}</Label>
              <Input
                id="self_conf_pwd"
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                placeholder={t("Repita a nova senha")}
                autoComplete="new-password"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingPwd}
                onClick={() => setPwdDialogOpen(false)}
              >
                {t("Cancelar")}
              </Button>
              <Button type="submit" disabled={savingPwd}>
                {savingPwd ? t("Salvando...") : t("Salvar nova senha")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
