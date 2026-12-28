import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Package,
  Palette,
  Printer,
  Scissors,
  Truck,
  CalendarClock,
} from "lucide-react";

import { formatBRL } from "@/lib/metrikgraf/format";
import { formatEmpresaEnderecoCompleto } from "@/lib/metrikgraf/config-geral/defaults";
import { validarTokenPublicoOs } from "@/lib/metrikgraf/ordens-servico/publicToken";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

interface EtapaStep {
  id: string;
  label: string;
  descricao: string;
}

const ETAPAS_PEDIDO: EtapaStep[] = [
  {
    id: "aguardando_arte",
    label: "Arte / Aprovação",
    descricao: "Recebimento e conferência da arte",
  },
  {
    id: "pre_impressao",
    label: "Pré-Impressão",
    descricao: "Fechamento de arquivo e preparação",
  },
  {
    id: "em_impressao",
    label: "Em Produção",
    descricao: "Impressão e corte em andamento",
  },
  {
    id: "acabamento",
    label: "Acabamento",
    descricao: "Laminação, corte final e revisão",
  },
  {
    id: "pronto_retirada",
    label: "Pronto para Retirada",
    descricao: "Material finalizado e conferido",
  },
  {
    id: "entregue",
    label: "Entregue",
    descricao: "Pedido concluído e entregue",
  },
];

function indiceEtapa(etapaKanban: string): number {
  const map: Record<string, number> = {
    aguardando_arte: 0,
    aprovacao_cliente: 0,
    pre_impressao: 1,
    em_impressao: 2,
    impressao_corte: 2,
    producao: 2,
    acabamento: 3,
    acabamento_expedicao: 3,
    pronto: 4,
    pronto_retirada: 4,
    expedicao: 4,
    entregue: 5,
    concluida: 5,
  };
  return map[etapaKanban] ?? 1;
}

function renderIconEtapa(id: string) {
  switch (id) {
    case "aguardando_arte":
      return <Palette className="h-4 w-4" />;
    case "pre_impressao":
      return <Clock className="h-4 w-4" />;
    case "em_impressao":
      return <Printer className="h-4 w-4" />;
    case "acabamento":
      return <Scissors className="h-4 w-4" />;
    case "pronto_retirada":
      return <Package className="h-4 w-4" />;
    default:
      return <Truck className="h-4 w-4" />;
  }
}

export default async function PedidoPublicoPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const osId = validarTokenPublicoOs(token);
  if (!osId) notFound();

  const admin = createAdminClient();
  const { data: osRow } = await admin
    .from("mg_ordens_servico")
    .select(
      "id, organization_id, codigo_exibicao, titulo_servico, quantidade, unidade_comercial, etapa_kanban, status_arte, prazo_entrega, modalidade_entrega, valor_total, ativo, cliente_snapshot_json, snapshot_producao_json",
    )
    .eq("id", osId)
    .eq("ativo", true)
    .maybeSingle();

  if (!osRow) notFound();

  const os = osRow as {
    id: string;
    organization_id: string;
    codigo_exibicao: string;
    titulo_servico: string;
    quantidade: number;
    unidade_comercial: string;
    etapa_kanban: string;
    status_arte: string;
    prazo_entrega: string | null;
    modalidade_entrega: string | null;
    valor_total: number;
    cliente_snapshot_json: Record<string, unknown> | null;
    snapshot_producao_json: {
      itens?: Array<{
        itemId?: string;
        numeroItem?: number;
        tituloServico?: string;
        quantidade?: number;
        unidadeComercial?: string;
      }>;
    } | null;
  };

  const [{ data: orgRow }, { data: pagRows }, configFin] = await Promise.all([
    admin
      .from("organizations")
      .select("id, slug, display_name, settings")
      .eq("id", os.organization_id)
      .maybeSingle(),
    admin
      .from("mg_os_pagamentos")
      .select("valor_bruto, status")
      .eq("organization_id", os.organization_id)
      .eq("os_id", os.id),
    obterConfigFinanceiraOrg(admin, os.organization_id).catch(() => null),
  ]);

  const org = (orgRow as {
    slug?: string | null;
    display_name?: string | null;
    settings?: Record<string, unknown> | null;
  } | null) ?? {};
  const settings = (org.settings ?? {}) as Record<string, unknown>;
  const companyProfile =
    settings.company_profile && typeof settings.company_profile === "object"
      ? (settings.company_profile as Record<string, unknown>)
      : {};
  const empCfg = configFin?.empresa_grafica_json;

  const nomeEmpresa =
    (typeof empCfg?.nome_fantasia === "string" && empCfg.nome_fantasia.trim()) ||
    org.display_name?.trim() ||
    "Atendimento";
  const endereco =
    (typeof companyProfile.endereco === "string" && companyProfile.endereco.trim()) ||
    (empCfg ? formatEmpresaEnderecoCompleto(empCfg) : "");
  const horario =
    (typeof companyProfile.horario_funcionamento === "string" &&
      companyProfile.horario_funcionamento.trim()) ||
    (typeof empCfg?.horario_funcionamento === "string" ? empCfg.horario_funcionamento.trim() : "");
  const mapaUrl =
    (typeof companyProfile.localizacao_url === "string" && companyProfile.localizacao_url.trim()) ||
    (typeof empCfg?.localizacao_url === "string" ? empCfg.localizacao_url.trim() : "");
  const whatsappRaw =
    (typeof companyProfile.telefone_comercial === "string" && companyProfile.telefone_comercial) ||
    empCfg?.whatsapp ||
    empCfg?.telefone ||
    "";
  const whatsappDigits = String(whatsappRaw).replace(/\D/g, "");
  const waHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits.startsWith("55") ? whatsappDigits : `55${whatsappDigits}`}?text=${encodeURIComponent(
        `Olá! Gostaria de falar sobre o meu pedido ${os.codigo_exibicao}.`,
      )}`
    : null;

  const valorTotal = Number(os.valor_total ?? 0);
  const totalPago = ((pagRows ?? []) as Array<{ valor_bruto?: number; status?: string }>)
    .filter((p) => p.status === "pago")
    .reduce((acc, p) => acc + Number(p.valor_bruto ?? 0), 0);
  const saldoRestante = Math.max(0, Number((valorTotal - totalPago).toFixed(2)));

  const etapaAtualIdx = indiceEtapa(os.etapa_kanban);
  const prazoFmt = os.prazo_entrega
    ? new Date(os.prazo_entrega).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "A confirmar";

  const cliSnap =
    os.cliente_snapshot_json && typeof os.cliente_snapshot_json === "object"
      ? os.cliente_snapshot_json
      : null;
  const clienteNomeRaw =
    typeof cliSnap?.solicitanteNome === "string" && cliSnap.solicitanteNome.trim()
      ? cliSnap.solicitanteNome.trim()
      : typeof cliSnap?.nomeRazao === "string"
        ? cliSnap.nomeRazao.trim()
        : "";
  const clientePrimeiroNome = clienteNomeRaw.split(/\s+/)[0] ?? "";
  const itensPedido = Array.isArray(os.snapshot_producao_json?.itens)
    ? os.snapshot_producao_json!.itens.filter(
        (it) => typeof it?.tituloServico === "string" && it.tituloServico.trim().length > 0,
      )
    : [];

  const prontoOuEntregue = etapaAtualIdx >= 4;
  const aguardandoAprovacaoArte = os.etapa_kanban === "aprovacao_cliente";

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Cabeçalho */}
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {nomeEmpresa}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Acompanhamento do Pedido
              </h1>
              {clientePrimeiroNome && (
                <p className="mt-0.5 text-sm text-slate-600">
                  Olá, {clientePrimeiroNome}! Acompanhe abaixo o andamento do seu material.
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Código da O.S.
              </div>
              <div className="font-mono text-base font-bold text-slate-900">
                {os.codigo_exibicao}
              </div>
            </div>
          </div>

          {aguardandoAprovacaoArte && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
              <Palette className="h-5 w-5 shrink-0 text-amber-600" />
              <span>
                Sua prova de arte está pronta e aguarda sua aprovação para liberarmos a produção.
              </span>
            </div>
          )}

          {prontoOuEntregue && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>
                {etapaAtualIdx === 5
                  ? "Seu pedido foi entregue! Obrigado pela confiança."
                  : "Seu material está pronto! Ao retirar, informe o código da O.S. no balcão."}
              </span>
            </div>
          )}
        </header>

        {/* Linha do tempo / Stepper */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Status da Produção
          </h2>
          <ol className="mt-4 space-y-3">
            {ETAPAS_PEDIDO.map((step, idx) => {
              const concluida = idx < etapaAtualIdx;
              const atual = idx === etapaAtualIdx;
              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-3.5 rounded-xl border p-3.5 transition-colors ${
                    atual
                      ? "border-blue-600 bg-blue-50/70"
                      : concluida
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-slate-200 bg-slate-50/50 opacity-70"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      atual
                        ? "bg-blue-600 text-white"
                        : concluida
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {concluida ? <CheckCircle2 className="h-4 w-4" /> : renderIconEtapa(step.id)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          atual
                            ? "text-blue-950"
                            : concluida
                              ? "text-emerald-950"
                              : "text-slate-700"
                        }`}
                      >
                        {step.label}
                      </span>
                      {atual && (
                        <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Etapa Atual
                        </span>
                      )}
                      {concluida && (
                        <span className="text-xs font-medium text-emerald-700">Concluída</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{step.descricao}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Detalhes do Serviço & Pagamento */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Resumo do Material
            </h2>
            <div className="mt-3 space-y-2 text-sm">
              {itensPedido.length > 1 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {itensPedido.length} itens no pedido
                  </div>
                  {itensPedido.map((it, i) => (
                    <div key={it.itemId ?? i} className="text-slate-900">
                      <span className="font-mono text-xs text-slate-500">
                        {String(it.numeroItem ?? i + 1).padStart(2, "0")}.
                      </span>{" "}
                      <strong className="font-semibold">{it.tituloServico}</strong>{" "}
                      <span className="text-xs text-slate-600">
                        ({Number(it.quantidade ?? 1).toLocaleString("pt-BR")}{" "}
                        {it.unidadeComercial ?? "Un"})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="font-semibold text-slate-900">{os.titulo_servico}</div>
                  <div className="text-slate-600">
                    Quantidade:{" "}
                    <strong className="text-slate-900">
                      {Number(os.quantidade ?? 0).toLocaleString("pt-BR")} {os.unidade_comercial}
                    </strong>
                  </div>
                </>
              )}
              <div className="flex items-center gap-1.5 text-slate-600">
                <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  Previsão: <strong className="text-slate-900">{prazoFmt}</strong>
                </span>
              </div>
              {os.modalidade_entrega && (
                <div className="text-xs text-slate-500">
                  Entrega / Retirada: <strong>{os.modalidade_entrega}</strong>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Resumo Financeiro
            </h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Valor total</span>
                <strong className="font-mono text-slate-900">{formatBRL(valorTotal)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Valor pago</span>
                <strong className="font-mono text-emerald-700">{formatBRL(totalPago)}</strong>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="font-medium text-slate-700">Saldo restante</span>
                <strong
                  className={`font-mono text-base ${
                    saldoRestante > 0 ? "text-amber-700" : "text-emerald-700"
                  }`}
                >
                  {saldoRestante > 0 ? formatBRL(saldoRestante) : "Quitado"}
                </strong>
              </div>
            </div>
          </div>
        </section>

        {/* Endereço e Contato */}
        {(endereco || horario || waHref) && (
          <footer className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs text-slate-600">
                {endereco && (
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>{endereco}</span>
                  </div>
                )}
                {horario && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{horario}</span>
                  </div>
                )}
                {mapaUrl && (
                  <a
                    href={mapaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-semibold text-blue-600 hover:underline"
                  >
                    Ver localização no mapa →
                  </a>
                )}
              </div>

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Falar no WhatsApp
                </a>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
