"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Loader2,
  Megaphone,
  Printer,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiClient } from "@/lib/api/client";
import type { DashboardOverviewPayload, DashboardPeriodo } from "@/lib/dashboard/overview";
import { openWorkspaceTab } from "@/lib/ui/workspace-tabs";
import { cn } from "@/lib/utils";

const PERIODOS: Array<{ value: DashboardPeriodo; label: string }> = [
  { value: "mes_atual", label: "Este mês" },
  { value: "mes_anterior", label: "Mês passado" },
  { value: "ultimos_30d", label: "Últimos 30 dias" },
  { value: "trimestre", label: "Últimos 3 meses" },
  { value: "ano", label: "Este ano" },
];

function fmtBRL(v: number): string {
  return v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  });
}

function fmtCompactBRL(v: number): string {
  if (Math.abs(v) >= 1000) {
    return `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`;
  }
  return `R$ ${Math.round(v)}`;
}

function DeltaPill({
  delta,
  prevLabel,
  invert = false,
}: {
  delta: number | null;
  prevLabel: string;
  /** Quando true (ex.: despesas), queda é positivo e alta é atenção */
  invert?: boolean;
}) {
  if (delta === null) {
    return (
      <span className="text-[11px] font-medium text-muted-foreground">
        Sem base em {prevLabel}
      </span>
    );
  }
  const positivo = invert ? delta <= 0 : delta >= 0;
  const Icon = delta >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
        positivo ? "bg-success-bg text-success-fg" : "bg-error-bg text-error-fg",
      )}
      title={`Comparado com ${prevLabel}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {delta > 0 ? `+${delta}%` : `${delta}%`}
      <span className="ml-0.5 font-normal opacity-85">vs {prevLabel}</span>
    </span>
  );
}

function MiniSparkline({ values, positive }: { values: number[]; positive: boolean }) {
  const data = useMemo(
    () => values.map((v, idx) => ({ s: `S${idx + 1}`, v })),
    [values],
  );
  const temMovimento = values.some((v) => v > 0);
  if (!temMovimento) {
    return <span className="text-xs text-text-subtle">—</span>;
  }
  return (
    <div className="h-7 w-24">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="v"
            stroke={positive ? "var(--color-success)" : "var(--color-error)"}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VisaoGeralGrafica({
  onSwitchTab,
}: {
  onSwitchTab: (tab: "desempenho" | "anuncios" | "atividades") => void;
}) {
  const [periodo, setPeriodo] = useState<DashboardPeriodo>("mes_atual");

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["dashboard", "overview", periodo],
    queryFn: async () => {
      const envelope = await apiClient.get<{ data: DashboardOverviewPayload }>(
        `/api/v1/dashboard/overview?periodo=${encodeURIComponent(periodo)}`,
      );
      return envelope.data;
    },
    staleTime: 60_000,
  });

  const producaoComDados = useMemo(
    () => (data?.producaoPorEtapa ?? []).filter((e) => e.count > 0),
    [data?.producaoPorEtapa],
  );
  const funilComDados = useMemo(
    () => (data?.funilOrcamentos ?? []).filter((f) => f.count > 0),
    [data?.funilOrcamentos],
  );

  const atualizadoEm = data?.periodo.atualizadoEm;
  const atualizadoLabel = useMemo(() => {
    if (!atualizadoEm) return "";
    const d = new Date(atualizadoEm);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }, [atualizadoEm]);

  return (
    <div className="flex flex-col gap-5">
      {/* Barra de período e ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Visão Geral da Empresa
          </h2>
          <p className="text-xs text-muted-foreground">
            {data
              ? `Período: ${data.periodo.label} (${data.periodo.de.split("-").reverse().join("/")} a ${data.periodo.ate.split("-").reverse().join("/")}) • Atualizado às ${atualizadoLabel}`
              : "Carregando indicadores ao vivo da gráfica..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface p-1">
            {PERIODOS.map((p) => {
              const active = periodo === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPeriodo(p.value)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            {isFetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Atualizar
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-error/30 bg-error-bg p-4 text-sm text-error-fg">
          Não foi possível carregar os indicadores agora. Clique em Atualizar para tentar novamente.
        </Card>
      )}

      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="h-32 animate-pulse bg-surface p-4" />
          ))}
        </div>
      ) : (
        <>
          {/* LINHA 1: 5 CARTÕES KPI EXECUTIVOS (estilo sóbrio profissional com borda de acento) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {/* KPI 1: Faturamento */}
            <Card
              onClick={() =>
                openWorkspaceTab({
                  href: "/app/financeiro",
                  kind: "financeiro",
                  key: "financeiro",
                  title: "Financeiro",
                })
              }
              className="group cursor-pointer border-t-2 border-t-primary p-4 transition-all hover:border-border-strong hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Faturamento
                </span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-info-bg text-info-fg">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                {fmtBRL(data.kpis.faturamento.atual)}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                <DeltaPill
                  delta={data.kpis.faturamento.deltaPct}
                  prevLabel={data.periodo.prevLabel}
                />
              </div>
            </Card>

            {/* KPI 2: Caixa (Recebido x A Receber) */}
            <Card
              onClick={() =>
                openWorkspaceTab({
                  href: "/app/financeiro",
                  kind: "financeiro",
                  key: "financeiro",
                  title: "Financeiro",
                })
              }
              className="group cursor-pointer border-t-2 border-t-success p-4 transition-all hover:border-border-strong hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Recebido no Período
                </span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-bg text-success-fg">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                {fmtBRL(data.kpis.caixa.recebido)}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>A receber em aberto:</span>
                <span className="font-bold text-foreground tabular-nums">
                  {fmtBRL(data.kpis.caixa.aReceberAberto)}
                </span>
              </div>
            </Card>

            {/* KPI 3: Orçamentos & Conversão */}
            <Card
              onClick={() =>
                openWorkspaceTab({
                  href: "/app/orcamentos",
                  kind: "orcamentos",
                  key: "orcamentos",
                  title: "Orçamentos",
                })
              }
              className="group cursor-pointer border-t-2 border-t-info p-4 transition-all hover:border-border-strong hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Orçamentos
                </span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-info-bg text-info-fg">
                  <Calculator className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {data.kpis.orcamentos.total}
                </span>
                <span className="rounded-md bg-success-bg px-1.5 py-0.5 text-[11px] font-bold text-success-fg tabular-nums">
                  {data.kpis.orcamentos.taxaConversaoPct}% aprov.
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>Ticket médio:</span>
                <span className="font-bold text-foreground tabular-nums">
                  {fmtBRL(data.kpis.orcamentos.ticketMedio)}
                </span>
              </div>
            </Card>

            {/* KPI 4: Produção / O.S. */}
            <Card
              onClick={() =>
                openWorkspaceTab({
                  href: "/app/producao",
                  kind: "producao",
                  key: "producao",
                  title: "Produção / O.S.",
                })
              }
              className={cn(
                "group cursor-pointer border-t-2 p-4 transition-all hover:border-border-strong hover:shadow-sm",
                data.kpis.producao.atrasadas > 0 ? "border-t-error" : "border-t-warning",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Produção / O.S.
                </span>
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    data.kpis.producao.atrasadas > 0
                      ? "bg-error-bg text-error-fg"
                      : "bg-warning-bg text-warning-fg",
                  )}
                >
                  <ClipboardList className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {data.kpis.producao.ativas}
                </span>
                <span className="text-xs font-medium text-muted-foreground">em andamento</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {data.kpis.producao.atrasadas > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-error-bg px-2 py-0.5 font-semibold text-error-fg">
                    <AlertTriangle className="h-3 w-3" />
                    {data.kpis.producao.atrasadas} atrasada(s)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 font-semibold text-success-fg">
                    <CheckCircle2 className="h-3 w-3" />
                    Em dia
                  </span>
                )}
                {data.kpis.producao.prontasRetirada > 0 && (
                  <span className="rounded-full bg-info-bg px-2 py-0.5 font-semibold text-info-fg">
                    {data.kpis.producao.prontasRetirada} p/ retirada
                  </span>
                )}
              </div>
            </Card>

            {/* KPI 5: Leads & Anúncios */}
            <Card
              onClick={() => onSwitchTab("anuncios")}
              className="group cursor-pointer border-t-2 border-t-border-strong p-4 transition-all hover:border-border-strong hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Leads &amp; Anúncios
                </span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-foreground">
                  <Megaphone className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {data.kpis.anuncios.leadsTotalPeriodo}
                </span>
                <span className="text-xs font-medium text-muted-foreground">
                  ({data.kpis.anuncios.leadsAnunciosPeriodo} de anúncios)
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-1 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-semibold",
                      data.kpis.anuncios.metaConectado
                        ? "bg-success-bg text-success-fg"
                        : "bg-surface-elevated text-muted-foreground",
                    )}
                  >
                    Meta {data.kpis.anuncios.metaConectado ? "ON" : "OFF"}
                  </span>
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-semibold",
                      data.kpis.anuncios.googleConectado
                        ? "bg-success-bg text-success-fg"
                        : "bg-surface-elevated text-muted-foreground",
                    )}
                  >
                    Google {data.kpis.anuncios.googleConectado ? "ON" : "OFF"}
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
            </Card>
          </div>

          {/* LINHA 2: 3 BLOCOS GRÁFICOS (Rosca Produção | Barras Faturamento x Despesas | Funil + Alertas) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Esquerda: Rosca de Produção / O.S. */}
            <Card className="flex flex-col justify-between p-5 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
                    Status da Produção (O.S.)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Distribuição ao vivo das ordens abertas
                  </p>
                </div>
                <span className="rounded-md bg-surface-elevated px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                  {fmtBRL(data.kpis.producao.valorEmProducao)}
                </span>
              </div>

              <div className="my-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-[160px_1fr]">
                <div className="relative mx-auto h-40 w-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={
                          producaoComDados.length > 0
                            ? producaoComDados
                            : [{ label: "Sem O.S.", count: 1, cor: "var(--color-border)" }]
                        }
                        dataKey="count"
                        nameKey="label"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={producaoComDados.length > 1 ? 2 : 0}
                        stroke="none"
                      >
                        {(producaoComDados.length > 0
                          ? producaoComDados
                          : [{ label: "Sem O.S.", count: 1, cor: "var(--color-border)" }]
                        ).map((entry, idx) => (
                          <Cell key={idx} fill={entry.cor} />
                        ))}
                      </Pie>
                      {producaoComDados.length > 0 && (
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--color-surface)",
                            borderColor: "var(--color-border)",
                            borderRadius: "8px",
                            color: "var(--color-text)",
                            fontSize: "12px",
                          }}
                        />
                      )}
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-extrabold text-foreground tabular-nums">
                      {data.kpis.producao.ativas}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      O.S. ativas
                    </span>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {data.producaoPorEtapa.map((item) => (
                    <li key={item.etapa} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-foreground">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.cor }}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="shrink-0 font-mono font-semibold text-muted-foreground tabular-nums">
                        {item.count}{" "}
                        <span className="text-[11px] font-normal">({item.pct}%)</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>
                  Entregues no período:{" "}
                  <strong className="text-foreground">{data.kpis.producao.entreguesPeriodo}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openWorkspaceTab({
                      href: "/app/producao",
                      kind: "producao",
                      key: "producao",
                      title: "Produção / O.S.",
                    })
                  }
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  Abrir Produção <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </Card>

            {/* Centro: Barras Verticais Faturamento x Despesas (6 meses) */}
            <Card className="flex flex-col justify-between p-5 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
                    Faturamento × Despesas (6 meses)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Comparativo mensal de receitas e saídas da gráfica
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="flex items-center gap-1.5 text-foreground">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#2563eb]" />
                    Faturamento
                  </span>
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#94a3b8]" />
                    Despesas
                  </span>
                </div>
              </div>

              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.evolucaoMensal}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    barGap={4}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--color-border)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "var(--color-text-muted)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={fmtCompactBRL}
                      tick={{ fill: "var(--color-text-muted)", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => fmtBRL(Number(value ?? 0))}
                      contentStyle={{
                        backgroundColor: "var(--color-surface)",
                        borderColor: "var(--color-border)",
                        borderRadius: "8px",
                        color: "var(--color-text)",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="faturamento"
                      name="Faturamento"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                    <Bar
                      dataKey="despesas"
                      name="Despesas"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                <span className="text-muted-foreground">
                  Saldo líquido ({data.periodo.label}):{" "}
                  <strong
                    className={cn(
                      "font-mono",
                      data.kpis.caixa.saldoProjetado >= 0 ? "text-success-fg" : "text-error-fg",
                    )}
                  >
                    {fmtBRL(data.kpis.caixa.saldoProjetado)}
                  </strong>
                </span>
                <span className="text-muted-foreground">
                  Despesas:{" "}
                  <strong className="font-mono text-foreground">
                    {fmtBRL(data.kpis.caixa.despesas)}
                  </strong>
                </span>
              </div>
            </Card>

            {/* Direita: 2 Cards empilhados (Funil de Orçamentos + Alertas do Dia) */}
            <div className="flex flex-col gap-4 lg:col-span-3">
              {/* Funil de Orçamentos (Rosca) */}
              <Card className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
                    Conversão de Orçamentos
                  </h3>
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Margem {data.kpis.orcamentos.margemMediaPct}%
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-[110px_1fr] items-center gap-3">
                  <div className="relative h-28 w-28">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={
                            funilComDados.length > 0
                              ? funilComDados
                              : [{ label: "Sem dados", count: 1, cor: "var(--color-border)" }]
                          }
                          dataKey="count"
                          nameKey="label"
                          innerRadius={32}
                          outerRadius={48}
                          paddingAngle={funilComDados.length > 1 ? 2 : 0}
                          stroke="none"
                        >
                          {(funilComDados.length > 0
                            ? funilComDados
                            : [{ label: "Sem dados", count: 1, cor: "var(--color-border)" }]
                          ).map((entry, idx) => (
                            <Cell key={idx} fill={entry.cor} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-base font-extrabold text-foreground tabular-nums">
                        {data.kpis.orcamentos.taxaConversaoPct}%
                      </span>
                      <span className="text-[9px] font-semibold uppercase text-muted-foreground">
                        Aprov.
                      </span>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs">
                    {data.funilOrcamentos.map((f) => (
                      <li key={f.key} className="flex items-center justify-between gap-1.5">
                        <span className="flex min-w-0 items-center gap-1.5 text-foreground">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: f.cor }}
                          />
                          <span className="truncate">{f.label}</span>
                        </span>
                        <span className="font-mono font-semibold text-muted-foreground tabular-nums">
                          {f.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>

              {/* Alertas & Pendências do Dia */}
              <Card className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
                    <TrendingUp className="h-3.5 w-3.5 text-primary" />
                    Atenção Hoje
                  </h3>
                  <div className="mt-2.5 space-y-2 text-xs">
                    {data.alertas.vencidosCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          openWorkspaceTab({
                            href: "/app/financeiro",
                            kind: "financeiro",
                            key: "financeiro",
                            title: "Financeiro",
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-error/30 bg-error-bg px-2.5 py-2 text-left text-error-fg transition hover:opacity-90"
                      >
                        <span className="font-semibold">
                          {data.alertas.vencidosCount} título(s) vencido(s)
                        </span>
                        <span className="font-mono font-bold">
                          {fmtBRL(data.alertas.vencidosValor)}
                        </span>
                      </button>
                    )}

                    {data.alertas.vencendoHojeCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          openWorkspaceTab({
                            href: "/app/financeiro",
                            kind: "financeiro",
                            key: "financeiro",
                            title: "Financeiro",
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-warning/35 bg-warning-bg px-2.5 py-2 text-left text-warning-fg transition hover:opacity-90"
                      >
                        <span className="font-semibold">
                          {data.alertas.vencendoHojeCount} vencendo hoje
                        </span>
                        <span className="font-mono font-bold">
                          {fmtBRL(data.alertas.vencendoHojeValor)}
                        </span>
                      </button>
                    )}

                    {data.alertas.osAtrasadas.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          openWorkspaceTab({
                            href: "/app/producao",
                            kind: "producao",
                            key: "producao",
                            title: "Produção / O.S.",
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-error/30 bg-error-bg px-2.5 py-2 text-left text-error-fg transition hover:opacity-90"
                      >
                        <span className="truncate font-semibold">
                          {data.alertas.osAtrasadas.length} O.S. com prazo vencido
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}

                    {data.alertas.prontasRetiradaCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          openWorkspaceTab({
                            href: "/app/producao",
                            kind: "producao",
                            key: "producao",
                            title: "Produção / O.S.",
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-info/30 bg-info-bg px-2.5 py-2 text-left text-info-fg transition hover:opacity-90"
                      >
                        <span className="font-semibold">
                          {data.alertas.prontasRetiradaCount} O.S. pronta(s) para retirada
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}

                    {data.alertas.vencidosCount === 0 &&
                      data.alertas.vencendoHojeCount === 0 &&
                      data.alertas.osAtrasadas.length === 0 &&
                      data.alertas.prontasRetiradaCount === 0 && (
                        <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success-bg px-3 py-2.5 text-success-fg">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span className="font-medium">
                            Nenhum atraso financeiro ou de produção hoje.
                          </span>
                        </div>
                      )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                  <span>Ver metas de vendas</span>
                  <button
                    type="button"
                    onClick={() => onSwitchTab("desempenho")}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Desempenho <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </Card>
            </div>
          </div>

          {/* LINHA 3: TABELA COMPARATIVA DOS ÚLTIMOS 6 MESES COM SPARKLINES (igual à referência) */}
          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">
                  Evolução Mensal da Gráfica
                </h3>
                <p className="text-xs text-muted-foreground">
                  Comparativo consolidado mês a mês — orçamentos, produção entregue, faturamento e
                  resultado
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openWorkspaceTab({
                    href: "/app/relatorios-grafica",
                    title: "Relatórios Gráfica",
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline print:hidden"
              >
                Abrir Relatório RKW Completo <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="px-5 py-3">Mês</th>
                    <th className="px-4 py-3 text-right">Orçamentos</th>
                    <th className="px-4 py-3 text-right">Aprovados</th>
                    <th className="px-4 py-3 text-right">O.S. Entregues</th>
                    <th className="px-4 py-3 text-right">Faturamento</th>
                    <th className="px-4 py-3 text-right">Despesas</th>
                    <th className="px-4 py-3 text-right">Resultado</th>
                    <th className="px-5 py-3 text-right">Tendência</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...data.evolucaoMensal].reverse().map((row, idx) => (
                    <tr
                      key={row.competencia}
                      className={cn(
                        "transition-colors hover:bg-surface-elevated",
                        idx === 0 && "bg-primary/5 font-medium",
                      )}
                    >
                      <td className="px-5 py-3 font-semibold text-foreground">
                        {row.label}
                        {idx === 0 && (
                          <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                            Atual
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">
                        {row.orcamentos}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">
                        {row.aprovados}{" "}
                        <span className="text-muted-foreground">({row.taxaAprovacaoPct}%)</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-foreground">
                        {row.osConcluidas}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-foreground">
                        {fmtBRL(row.faturamento)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                        {fmtBRL(row.despesas)}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-mono font-bold tabular-nums",
                          row.saldo >= 0 ? "text-success-fg" : "text-error-fg",
                        )}
                      >
                        {fmtBRL(row.saldo)}
                      </td>
                      <td className="px-5 py-2.5">
                        <div className="flex justify-end">
                          <MiniSparkline values={row.sparkline} positive={row.saldo >= 0} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
