"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ArrowUpCircle,
  CheckCircle2,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  Save,
  Settings2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import type { SystemUpdateSettings } from "@/lib/system/local-version";

export interface InitialSystemUpdateState {
  current_version: string;
  current_sha: string;
  current_commit_date: string | null;
  current_commit_message: string | null;
  latest_sha: string | null;
  latest_commit_date: string | null;
  latest_commit_message: string | null;
  remote_checked: boolean;
  remote_error: string | null;
  update_available: boolean;
  config: SystemUpdateSettings;
}

const FREQUENCIAS: Array<{ value: SystemUpdateSettings["frequencia"]; label: string }> = [
  { value: "15m", label: "A cada 15 minutos" },
  { value: "1h", label: "A cada 1 hora" },
  { value: "6h", label: "A cada 6 horas" },
  { value: "diaria_03h", label: "Diariamente às 03:00 (madrugada)" },
];

export function SystemUpdateClient({ initial }: { initial: InitialSystemUpdateState }) {
  const [status, setStatus] = useState<InitialSystemUpdateState>(initial);
  const [form, setForm] = useState<SystemUpdateSettings>(initial.config);
  const [savedForm, setSavedForm] = useState<SystemUpdateSettings>(initial.config);
  const [checking, setChecking] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [isPending, startTransition] = useTransition();

  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm);

  async function verificarAgora() {
    setChecking(true);
    try {
      const res = await apiClient.get<InitialSystemUpdateState>(
        "/api/v1/settings/system-update?force=1",
      );
      if (res) {
        setStatus((prev) => ({
          ...prev,
          ...res,
          config: res.config ?? prev.config,
        }));
        if (res.update_available) {
          toast.info(`Nova atualização disponível (${res.latest_sha ?? "nova versão"})!`);
        } else if (res.remote_checked) {
          toast.success("Seu sistema já está na versão mais recente.");
        } else {
          toast.warning(res.remote_error || "Não foi possível consultar o GitHub agora.");
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao verificar atualizações.");
    } finally {
      setChecking(false);
    }
  }

  async function dispararAtualizacao() {
    setTriggering(true);
    try {
      const res = await apiClient.post<{
        triggered: boolean;
        message: string;
        config?: SystemUpdateSettings;
      }>("/api/v1/settings/system-update", {});
      if (res?.config) {
        setForm(res.config);
        setSavedForm(res.config);
      }
      toast.success(res?.message || "Atualização solicitada com sucesso!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível iniciar a atualização.");
    } finally {
      setTriggering(false);
    }
  }

  function salvarConfig(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await apiClient.put<SystemUpdateSettings>(
          "/api/v1/settings/system-update",
          form,
        );
        const atualizado = res ?? form;
        setForm(atualizado);
        setSavedForm(atualizado);
        toast.success("Configurações de atualização salvas.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao salvar configuração.");
      }
    });
  }

  const fmtDate = (iso: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("pt-BR");
  };

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      {/* Cartão 1: Versão Atual e Botão de Atualizar (somente quando houver update) */}
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Versão instalada
              </span>
              {status.update_available ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  Atualização disponível
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sistema atualizado
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-foreground">
                v{status.current_version}
              </span>
              {status.current_sha && (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                  <GitCommitHorizontal className="h-3.5 w-3.5" />
                  {status.current_sha}
                </span>
              )}
            </div>

            {status.current_commit_message && (
              <p className="text-xs text-muted-foreground">
                Último pacote instalado: <strong>{status.current_commit_message}</strong>
                {fmtDate(status.current_commit_date) ? ` (${fmtDate(status.current_commit_date)})` : ""}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={checking}
              onClick={() => void verificarAgora()}
              className="gap-1.5"
            >
              {checking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Verificar atualizações
            </Button>

            {status.update_available && (
              <Button
                type="button"
                size="sm"
                disabled={triggering}
                onClick={() => void dispararAtualizacao()}
                className="gap-1.5"
              >
                {triggering ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUpCircle className="h-4 w-4" />
                )}
                Atualizar agora ({status.latest_sha})
              </Button>
            )}
          </div>
        </div>

        {status.update_available && status.latest_commit_message && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-sm">
            <div className="font-semibold text-foreground">
              Nova versão disponível no repositório ({status.latest_sha})
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Novidade: <strong>{status.latest_commit_message}</strong>
              {fmtDate(status.latest_commit_date) ? ` • ${fmtDate(status.latest_commit_date)}` : ""}
            </p>
          </div>
        )}

        {status.remote_error && (
          <p className="text-xs text-amber-600">
            Aviso na verificação remota: {status.remote_error}
          </p>
        )}
      </Card>

      {/* Cartão 2: Configuração de Atualização Automática */}
      <form onSubmit={salvarConfig}>
        <Card className="space-y-5 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Atualização Automática do Sistema
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Permite manter sua instalação sempre em dia automaticamente conforme o repositório
                configurado no servidor.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
            <input
              type="checkbox"
              checked={form.auto_update_enabled}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, auto_update_enabled: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-semibold text-foreground">
                Ativar atualização automática
              </span>
              <span className="block text-xs text-muted-foreground">
                Quando ligada, novas versões publicadas na branch configurada são baixadas e
                aplicadas automaticamente na frequência escolhida abaixo.
              </span>
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="update-frequencia" className="block text-xs font-semibold">
                Frequência de verificação
              </Label>
              <select
                id="update-frequencia"
                value={form.frequencia}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    frequencia: e.target.value as SystemUpdateSettings["frequencia"],
                  }))
                }
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-hidden focus:border-primary"
              >
                {FREQUENCIAS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="update-branch" className="block text-xs font-semibold">
                Branch monitorada
              </Label>
              <Input
                id="update-branch"
                value={form.branch}
                onChange={(e) => setForm((prev) => ({ ...prev, branch: e.target.value }))}
                placeholder="main"
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="update-repo" className="block text-xs font-semibold">
                Repositório GitHub (usuario/repositorio)
              </Label>
              <Input
                id="update-repo"
                value={form.repo_slug}
                onChange={(e) => setForm((prev) => ({ ...prev, repo_slug: e.target.value }))}
                placeholder="dan15d2b/metrikgraf-crm-integrado"
                className="h-9 font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="update-webhook" className="block text-xs font-semibold">
                Webhook de disparo do servidor (opcional)
              </Label>
              <Input
                id="update-webhook"
                value={form.webhook_url}
                onChange={(e) => setForm((prev) => ({ ...prev, webhook_url: e.target.value }))}
                placeholder="http://localhost:9000/hooks/update"
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          {form.last_triggered_at && (
            <p className="text-xs text-muted-foreground">
              Última solicitação de atualização pela interface:{" "}
              <strong>{fmtDate(form.last_triggered_at)}</strong>
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || !dirty} className="gap-1.5">
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar configurações
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
