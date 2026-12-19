"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useT } from "@/hooks/i18n/useT";
import { loginSchema, type LoginInput } from "@/lib/auth/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithPassword } from "@/app/actions/auth/signInWithPassword";
import { Eye, EyeSlash } from "@/lib/ui/icons";
import { AvisoSemResposta, useEnvioComTeto } from "@/components/auth/teto-da-espera";

export const LAST_LOGIN_USER_KEY = "mg:last-login-user";
export const REQUIRE_LOGIN_REOPEN_KEY = "mg:require-login-on-reopen";
export const SESSION_UNLOCKED_KEY = "mg:session-unlocked";

export function LoginForm({
  next,
  email,
  trocar = false,
}: {
  next?: string;
  email?: string;
  trocar?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const trocarUsuario = trocar;

  const { pendente: isPending, semResposta, enviar } = useEnvioComTeto();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberedUser, setRememberedUser] = useState<string | null>(null);
  const [requireOnReopen, setRequireOnReopen] = useState(true);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: email ?? "", password: "" },
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      try {
        const prefReopen = window.localStorage.getItem(REQUIRE_LOGIN_REOPEN_KEY);
        if (prefReopen === "0") setRequireOnReopen(false);
        else setRequireOnReopen(true);

        if (email || trocarUsuario) return;
        const saved = window.localStorage.getItem(LAST_LOGIN_USER_KEY)?.trim();
        if (saved) {
          setRememberedUser(saved);
          setValue("email", saved, { shouldValidate: false });
          window.setTimeout(() => passwordInputRef.current?.focus(), 40);
        }
      } catch {
        // storage bloqueado
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [email, trocarUsuario, setValue]);

  const onSubmit = (values: LoginInput) => {
    setServerError(null);
    const cleanUser = values.email.trim();
    try {
      window.localStorage.setItem(LAST_LOGIN_USER_KEY, cleanUser);
      window.localStorage.setItem(REQUIRE_LOGIN_REOPEN_KEY, requireOnReopen ? "1" : "0");
      window.sessionStorage.setItem(SESSION_UNLOCKED_KEY, "1");
    } catch {
      // ignora
    }

    // Server Action redirects on success — no return value reaches here.
    // On failure, an error discriminator is returned and rendered inline.
    void enviar(() => signInWithPassword(values, next), (res) => {
      if (!res) {
        router.replace(next || "/app");
        return;
      }
      if (res.error === "mfa_required") {
        const params = new URLSearchParams();
        if (next) params.set("next", next);
        if (res.challengeId) params.set("factor", res.challengeId);
        router.replace(`/login/mfa${params.toString() ? `?${params}` : ""}`);
        return;
      }
      try {
        window.sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
      } catch {
        // ignora
      }
      if (res.error === "invalid_credentials") {
        setServerError(t("Usuário/e-mail ou senha incorretos."));
      } else if (res.error === "rate_limited") {
        setServerError(t("Muitas tentativas. Aguarde alguns minutos."));
      } else if (res.error === "validation_error") {
        setServerError(t("Dados inválidos. Confira os campos."));
      } else {
        setServerError(t("Erro inesperado. Tente novamente."));
      }
    });
  };

  const passwordReg = register("password");

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {rememberedUser ? (
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-muted-foreground">
              {t("Usuário salvo neste computador")}
            </div>
            <div className="truncate text-sm font-bold text-foreground">{rememberedUser}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRememberedUser(null);
              setValue("email", "");
              try {
                window.localStorage.removeItem(LAST_LOGIN_USER_KEY);
              } catch {
                // ignora
              }
            }}
            className="shrink-0 text-xs font-semibold text-primary hover:underline"
          >
            {t("Trocar usuário")}
          </button>
        </div>
      ) : null}

      <div className={rememberedUser ? "hidden" : "space-y-1.5"}>
        <Label htmlFor="email">{t("Usuário ou e-mail")}</Label>
        <Input
          id="email"
          type="text"
          placeholder="Ex.: Daniel ou seu@email.com"
          autoComplete="username"
          autoFocus={!rememberedUser}
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{t(errors.email.message ?? "")}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">{t("Senha")}</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder={t("Digite sua senha")}
            autoComplete="current-password"
            className="pr-12"
            aria-invalid={errors.password ? true : undefined}
            {...passwordReg}
            ref={(el) => {
              passwordReg.ref(el);
              passwordInputRef.current = el;
            }}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:outline-hidden focus-visible:ring-inset"
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            <span className="sr-only">{t(showPassword ? "Ocultar senha" : "Mostrar senha")}</span>
            {showPassword ? <EyeSlash size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        </div>
        {errors.password && (
          <p className="text-xs text-destructive">{t(errors.password.message ?? "")}</p>
        )}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
        <input
          type="checkbox"
          checked={requireOnReopen}
          onChange={(e) => setRequireOnReopen(e.target.checked)}
          className="h-3.5 w-3.5 rounded-sm border-input accent-primary"
        />
        <span>{t("Pedir senha ao reabrir o navegador neste computador")}</span>
      </label>

      {serverError && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {serverError}
        </div>
      )}
      {semResposta && <AvisoSemResposta />}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? t("Entrando...") : t("Entrar")}
      </Button>
    </form>
  );
}
