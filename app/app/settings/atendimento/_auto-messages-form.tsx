"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Sparkles, Clock, Megaphone, Hand, Loader2, Save, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import type { AutoMessagesConfig, TipoMensagemAutomatica } from "@/lib/messaging/auto-messages";

const DIAS_SEMANA = [
  { id: 0, label: "Dom" },
  { id: 1, label: "Seg" },
  { id: 2, label: "Ter" },
  { id: 3, label: "Qua" },
  { id: 4, label: "Qui" },
  { id: 5, label: "Sex" },
  { id: 6, label: "Sáb" },
];

const PLACEHOLDERS = [
  { tag: "{{nome}}", desc: "Nome do cliente" },
  { tag: "{{empresa}}", desc: "Nome da empresa" },
  { tag: "{{catalogo}}", desc: "Link do catálogo" },
  { tag: "{{horario}}", desc: "Horário da loja" },
  { tag: "{{endereco}}", desc: "Endereço de retirada" },
];

export function AutoMessagesForm({ initial }: { initial: AutoMessagesConfig }) {
  const [form, setForm] = useState<AutoMessagesConfig>(initial);
  const [salvo, setSalvo] = useState<AutoMessagesConfig>(initial);
  const [isPending, startTransition] = useTransition();

  const [promptsIa, setPromptsIa] = useState<Record<TipoMensagemAutomatica, string>>({
    saudacao: "",
    ausencia: "",
    comunicado: "",
  });
  const [gerando, setGerando] = useState<TipoMensagemAutomatica | null>(null);
  const [novoFeriado, setNovoFeriado] = useState("");

  const sujo = JSON.stringify(form) !== JSON.stringify(salvo);

  async function gerarComIa(tipo: TipoMensagemAutomatica) {
    setGerando(tipo);
    try {
      const mensagemAtual =
        tipo === "saudacao"
          ? form.saudacao.mensagem
          : tipo === "ausencia"
            ? form.ausencia.mensagem
            : form.comunicado.mensagem;

      const res = await apiClient.post<{ mensagem: string; origem: string }>(
        "/api/v1/settings/auto-messages/generate",
        {
          tipo,
          instrucao: promptsIa[tipo],
          mensagem_atual: mensagemAtual || undefined,
          horario_inicio: form.ausencia.horario_inicio,
          horario_fim: form.ausencia.horario_fim,
        },
      );

      if (res?.mensagem) {
        setForm((prev) => ({
          ...prev,
          [tipo]: {
            ...prev[tipo],
            mensagem: res.mensagem,
          },
        }));
        toast.success(
          res.origem === "ia"
            ? "Mensagem criada pela IA! Revise e clique em Salvar."
            : "Modelo natural preenchido! Revise e clique em Salvar.",
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar a mensagem.");
    } finally {
      setGerando(null);
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await apiClient.put<AutoMessagesConfig>("/api/v1/settings/auto-messages", form);
        const atualizado = res ?? form;
        setForm(atualizado);
        setSalvo(atualizado);
        toast.success("Mensagens automáticas salvas com sucesso.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erro ao salvar mensagens automáticas.");
      }
    });
  }

  function toggleDiaUtil(dia: number) {
    setForm((prev) => {
      const existe = prev.ausencia.dias_uteis.includes(dia);
      const next = existe
        ? prev.ausencia.dias_uteis.filter((d) => d !== dia)
        : [...prev.ausencia.dias_uteis, dia].sort((a, b) => a - b);
      return {
        ...prev,
        ausencia: { ...prev.ausencia, dias_uteis: next },
      };
    });
  }

  function adicionarFeriado() {
    const val = novoFeriado.trim();
    if (!/^(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})$/.test(val)) {
      toast.error("Informe uma data válida no formato AAAA-MM-DD (ex.: 2026-12-24).");
      return;
    }
    if (form.ausencia.feriados.includes(val)) return;
    setForm((prev) => ({
      ...prev,
      ausencia: {
        ...prev.ausencia,
        feriados: [...prev.ausencia.feriados, val].sort(),
      },
    }));
    setNovoFeriado("");
  }

  function inserirVariavel(tipo: TipoMensagemAutomatica, tag: string) {
    setForm((prev) => ({
      ...prev,
      [tipo]: {
        ...prev[tipo],
        mensagem: `${prev[tipo].mensagem}${prev[tipo].mensagem.endsWith(" ") || !prev[tipo].mensagem ? "" : " "}${tag}`,
      },
    }));
  }

  return (
    <form onSubmit={salvar} className="flex max-w-4xl flex-col gap-4" data-testid="form-auto-messages">
      <Card className="space-y-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Mensagens Automáticas (WhatsApp)
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Configure saudação de boas-vindas, aviso de ausência fora do expediente e comunicados
              temporários para seus clientes — com gerador de texto por IA.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={form.respeitar_tags_bloqueio}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, respeitar_tags_bloqueio: e.target.checked }))
              }
              className="h-3.5 w-3.5 accent-primary"
            />
            Respeitar etiquetas de bloqueio / &ldquo;não responder&rdquo;
          </label>
        </div>

        {/* 1) SAUDAÇÃO */}
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                <Hand className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">Mensagem de Saudação</h3>
                <p className="text-xs text-muted-foreground">
                  Enviada quando um cliente chama pela primeira vez ou retorna após o intervalo.
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.saudacao.ativo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    saudacao: { ...prev.saudacao, ativo: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-primary"
              />
              {form.saudacao.ativo ? "Ativa" : "Desativada"}
            </label>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={promptsIa.saudacao}
              onChange={(e) => setPromptsIa((p) => ({ ...p, saudacao: e.target.value }))}
              placeholder="Peça para a IA: ex. 'boas-vindas amigável convidando a ver o catálogo e mandar medidas'"
              className="text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={gerando !== null}
              onClick={() => gerarComIa("saudacao")}
              className="shrink-0 gap-1.5"
            >
              {gerando === "saudacao" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-primary" />
              )}
              Criar com IA
            </Button>
          </div>

          <div className="space-y-1.5">
            <textarea
              rows={3}
              value={form.saudacao.mensagem}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  saudacao: { ...prev.saudacao, mensagem: e.target.value },
                }))
              }
              placeholder="Olá {{nome}}! Tudo bem? Como podemos ajudar com seu material hoje?"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.tag}
                    type="button"
                    title={p.desc}
                    onClick={() => inserirVariavel("saudacao", p.tag)}
                    className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {p.tag}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Label htmlFor="cooldown-saudacao" className="text-xs font-normal">
                  Repetir só após (h):
                </Label>
                <Input
                  id="cooldown-saudacao"
                  type="number"
                  min={1}
                  max={720}
                  value={form.saudacao.cooldown_horas}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      saudacao: {
                        ...prev.saudacao,
                        cooldown_horas: Math.max(1, Number(e.target.value) || 24),
                      },
                    }))
                  }
                  className="h-7 w-16 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 2) AUSÊNCIA / FORA DO HORÁRIO */}
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Mensagem de Ausência / Fora do Horário
                </h3>
                <p className="text-xs text-muted-foreground">
                  Responde automaticamente quando o cliente chama fora do expediente ou em feriados.
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.ausencia.ativo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    ausencia: { ...prev.ausencia, ativo: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-primary"
              />
              {form.ausencia.ativo ? "Ativa" : "Desativada"}
            </label>
          </div>

          <div className="grid gap-3 rounded-lg border border-border/70 bg-muted/20 p-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="ausencia-inicio" className="block text-xs">
                Expediente inicia às
              </Label>
              <Input
                id="ausencia-inicio"
                type="time"
                value={form.ausencia.horario_inicio}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    ausencia: { ...prev.ausencia, horario_inicio: e.target.value },
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ausencia-fim" className="block text-xs">
                Expediente encerra às
              </Label>
              <Input
                id="ausencia-fim"
                type="time"
                value={form.ausencia.horario_fim}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    ausencia: { ...prev.ausencia, horario_fim: e.target.value },
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-xs font-medium">Dias de atendimento</span>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {DIAS_SEMANA.map((d) => {
                  const ativo = form.ausencia.dias_uteis.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDiaUtil(d.id)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        ativo
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={form.ausencia.incluir_feriados}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    ausencia: { ...prev.ausencia, incluir_feriados: e.target.checked },
                  }))
                }
                className="h-3.5 w-3.5 accent-primary"
              />
              Considerar feriados nacionais automaticamente
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={novoFeriado}
                onChange={(e) => setNovoFeriado(e.target.value)}
                className="h-7 w-36 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={adicionarFeriado}
                className="h-7 gap-1 px-2 text-xs"
              >
                <Plus className="h-3 w-3" />
                Feriado local
              </Button>
            </div>
            {form.ausencia.feriados.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {form.ausencia.feriados.map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium"
                  >
                    {f}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          ausencia: {
                            ...prev.ausencia,
                            feriados: prev.ausencia.feriados.filter((x) => x !== f),
                          },
                        }))
                      }
                      aria-label={`Remover feriado ${f}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={promptsIa.ausencia}
              onChange={(e) => setPromptsIa((p) => ({ ...p, ausencia: e.target.value }))}
              placeholder="Peça para a IA: ex. 'avisar que retornamos às 08h e deixar o link do catálogo'"
              className="text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={gerando !== null}
              onClick={() => gerarComIa("ausencia")}
              className="shrink-0 gap-1.5"
            >
              {gerando === "ausencia" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-primary" />
              )}
              Criar com IA
            </Button>
          </div>

          <div className="space-y-1.5">
            <textarea
              rows={3}
              value={form.ausencia.mensagem}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  ausencia: { ...prev.ausencia, mensagem: e.target.value },
                }))
              }
              placeholder="Olá {{nome}}! Nosso horário é {{horario}}. Deixe sua mensagem que responderemos assim que abrirmos."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.tag}
                    type="button"
                    title={p.desc}
                    onClick={() => inserirVariavel("ausencia", p.tag)}
                    className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {p.tag}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Label htmlFor="cooldown-ausencia" className="text-xs font-normal">
                  Repetir só após (h):
                </Label>
                <Input
                  id="cooldown-ausencia"
                  type="number"
                  min={1}
                  max={168}
                  value={form.ausencia.cooldown_horas}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      ausencia: {
                        ...prev.ausencia,
                        cooldown_horas: Math.max(1, Number(e.target.value) || 6),
                      },
                    }))
                  }
                  className="h-7 w-16 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 3) COMUNICADO / AVISO TEMPORÁRIO */}
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Megaphone className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Aviso / Comunicado Temporário
                </h3>
                <p className="text-xs text-muted-foreground">
                  Ideal para avisar sobre recesso, feriado prolongado, mudança de endereço ou
                  promoção da semana. Tem prioridade enquanto estiver ativo.
                </p>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.comunicado.ativo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    comunicado: { ...prev.comunicado, ativo: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-primary"
              />
              {form.comunicado.ativo ? "Ativo" : "Desativado"}
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="comunicado-titulo" className="block text-xs">
                Nome interno do aviso
              </Label>
              <Input
                id="comunicado-titulo"
                value={form.comunicado.titulo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    comunicado: { ...prev.comunicado, titulo: e.target.value },
                  }))
                }
                placeholder="Ex.: Recesso de Natal"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="comunicado-inicio" className="block text-xs">
                Início (opcional)
              </Label>
              <Input
                id="comunicado-inicio"
                type="datetime-local"
                value={form.comunicado.inicio_em ? form.comunicado.inicio_em.slice(0, 16) : ""}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    comunicado: {
                      ...prev.comunicado,
                      inicio_em: e.target.value ? new Date(e.target.value).toISOString() : null,
                    },
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="comunicado-fim" className="block text-xs">
                Término (opcional)
              </Label>
              <Input
                id="comunicado-fim"
                type="datetime-local"
                value={form.comunicado.fim_em ? form.comunicado.fim_em.slice(0, 16) : ""}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    comunicado: {
                      ...prev.comunicado,
                      fim_em: e.target.value ? new Date(e.target.value).toISOString() : null,
                    },
                  }))
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={promptsIa.comunicado}
              onChange={(e) => setPromptsIa((p) => ({ ...p, comunicado: e.target.value }))}
              placeholder="Peça para a IA: ex. 'avisar que não abriremos sexta-feira por feriado e retomamos segunda'"
              className="text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={gerando !== null}
              onClick={() => gerarComIa("comunicado")}
              className="shrink-0 gap-1.5"
            >
              {gerando === "comunicado" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-primary" />
              )}
              Criar com IA
            </Button>
          </div>

          <div className="space-y-1.5">
            <textarea
              rows={3}
              value={form.comunicado.mensagem}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  comunicado: { ...prev.comunicado, mensagem: e.target.value },
                }))
              }
              placeholder="Olá {{nome}}! Aviso importante da {{empresa}}: ..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p.tag}
                    type="button"
                    title={p.desc}
                    onClick={() => inserirVariavel("comunicado", p.tag)}
                    className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {p.tag}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Label htmlFor="cooldown-comunicado" className="text-xs font-normal">
                  Repetir só após (h):
                </Label>
                <Input
                  id="cooldown-comunicado"
                  type="number"
                  min={1}
                  max={720}
                  value={form.comunicado.cooldown_horas}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      comunicado: {
                        ...prev.comunicado,
                        cooldown_horas: Math.max(1, Number(e.target.value) || 24),
                      },
                    }))
                  }
                  className="h-7 w-16 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="submit" disabled={isPending || !sujo} className="gap-1.5">
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Salvar mensagens automáticas
          </Button>
        </div>
      </Card>
    </form>
  );
}
