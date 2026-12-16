"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { rotuloDoPapel } from "@/lib/auth/types";
import { ROLES, type Role } from "@/lib/schemas/team";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function CreateUserDirectModal() {
  const t = useT();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<Role>("agent");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error(t("Informe o nome completo do usuário."));
      return;
    }
    if (email.trim().length < 2) {
      toast.error(t("Informe um nome de usuário ou e-mail."));
      return;
    }
    if (password.length < 4) {
      toast.error(t("A senha deve ter pelo menos 4 caracteres."));
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post("/api/v1/team/create", {
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
      });
      await queryClient.invalidateQueries({ queryKey: ["team", "members"] });
      toast.success(
        t("Usuário criado com sucesso! Já pode entrar com esse usuário/e-mail e senha em qualquer computador."),
      );
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("agent");
      setOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : t("Não foi possível criar o usuário. Tente novamente.");
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" className="shrink-0 gap-1.5">
          <UserPlus className="h-4 w-4" />
          {t("Criar usuário")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Criar usuário com login e senha")}</DialogTitle>
          <DialogDescription>
            {t(
              "Cadastre o acesso de um computador ou funcionário da gráfica. A conta já nasce ativa para entrar na hora.",
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="direct_user_name">{t("Nome")}</Label>
            <Input
              id="direct_user_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex.: Atendimento Balcão 1"
              autoComplete="off"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="direct_user_email">{t("Usuário ou e-mail de login")}</Label>
            <Input
              id="direct_user_email"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ex.: daniel, maria ou balcao1@contcorte.com.br"
              autoComplete="off"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="direct_user_password">{t("Senha (pode ser só numérica)")}</Label>
            <div className="relative">
              <Input
                id="direct_user_password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ex.: 1234 (mínimo 4 dígitos)"
                autoComplete="new-password"
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                aria-label={showPassword ? t("Ocultar senha") : t("Mostrar senha")}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="direct_user_role">{t("Perfil de acesso")}</Label>
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger id="direct_user_role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(rotuloDoPapel(r))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setOpen(false)}
            >
              {t("Cancelar")}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t("Criando...") : t("Criar usuário")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
