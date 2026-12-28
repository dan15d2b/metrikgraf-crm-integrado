import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import type { Idioma } from "@/lib/i18n/idiomas";
import { logger } from "@/lib/logger";
import { listarCatalogoCalculoOrg, RepoError } from "@/lib/metrikgraf/cadastros/repo";
import { encontrarEtapaDoFunilPorTipo } from "@/lib/metrikgraf/integracao/travasFunil";
import { mapOrcamentoRow } from "@/lib/metrikgraf/orcamentos/repo";
import { sanitizeTextoSemTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import { calcularFechamentoFinanceiro } from "@/lib/metrikgraf/orcamentos/fechamento";
import { buildOrdemServicoFromOrcamento } from "@/lib/metrikgraf/ordens-servico/defaults";
import { sincronizarEtapasEMateriaisOs } from "@/lib/metrikgraf/ordens-servico/syncDetalhes";
import { obterConfigFinanceiraOrg } from "@/lib/metrikgraf/rkw/repo";
import {
  OsSnapshotProducaoSchema,
  type OsEtapaKanban,
  type OsStatusArte,
} from "@/lib/metrikgraf/validators/ordensServico";
import { moveLeadHandler } from "@/app/api/v1/leads/_handler";

export interface CriarOsDeOrcamentoOpcoes {
  ator?: Actor;
  requestId?: string;
  idioma?: Idioma;
  naoMoverLead?: boolean;
  itemIndex?: number;
  selectedItemIndexes?: number[];
  etapaKanbanInicial?: OsEtapaKanban;
  statusArteInicial?: OsStatusArte;
  modalidadeEntrega?: string;
  localEntrega?: string | null;
  bloquearProducaoSemSinal?: boolean;
  formaPagamentoPrevista?: string;
  condicaoPagamento?: "a_vista" | "sinal_50_50" | "faturado" | "entrada_personalizada" | "parcelado";
  condicaoPagamentoTexto?: string;
  valorEntradaPrevisto?: number;
  prazoEntregaIso?: string;
}

export interface CriarOsDeOrcamentoResult {
  osId: string;
  numeroOs: string;
  created: boolean;
}

function parseJsonObj(val: unknown): Record<string, unknown> {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return {};
}

function addBusinessDaysIso(start: Date, businessDays: number): string {
  const days = Math.max(1, Math.trunc(businessDays));
  const cursor = new Date(start.getTime());
  let added = 0;
  while (added < days) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return cursor.toISOString();
}

function formatNumeroOs(seq: number, year = new Date().getUTCFullYear()): string {
  return `OS-${year}-${String(Math.max(1, Math.trunc(seq))).padStart(4, "0")}`;
}

function inferCondicaoPagamento(
  payloadJson: Record<string, unknown>,
  formaPagamento: string,
): "a_vista" | "sinal_50_50" | "faturado" | "entrada_personalizada" | "parcelado" {
  const raw = String(payloadJson.condicaoPagamento ?? "");
  if (
    raw === "a_vista" ||
    raw === "sinal_50_50" ||
    raw === "faturado" ||
    raw === "entrada_personalizada" ||
    raw === "parcelado"
  ) {
    return raw;
  }
  if (formaPagamento === "BoletoPJ") return "faturado";
  if (formaPagamento === "CartaoCredito") return "parcelado";
  return "sinal_50_50";
}

function buildSnapshotProducao(
  rawItems: Array<Record<string, unknown>>,
  rawPlanosDb: Array<Record<string, unknown>>,
): {
  itens: Array<Record<string, unknown>>;
  planos: Array<Record<string, unknown>>;
  roteiro: Array<Record<string, unknown>>;
  insumosExtras: Array<Record<string, unknown>>;
} {
  const itensSnapshot: Array<Record<string, unknown>> = [];
  const planosSnapshot: Array<Record<string, unknown>> = [];
  const roteiro: Array<Record<string, unknown>> = [];
  const insumosExtras: Array<Record<string, unknown>> = [];
  const seenInsumo = new Set<string>();

  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i]!;
    const itDados = parseJsonObj(it.dados_json ?? it);
    const itemId = String(it.id ?? itDados.id ?? `itm-${i + 1}`);
    const numeroItem = i + 1;
    const itemTitulo = sanitizeTextoSemTerceirizacao(
      String(it.titulo_servico ?? itDados.tituloServico ?? `Serviço #${numeroItem}`),
      `Serviço #${numeroItem}`,
    );
    const tipoItem = sanitizeTextoSemTerceirizacao(
      String(
        itDados.ehTerceirizado
          ? itemTitulo
          : (itDados.tipoOrcamentoNome ?? it.tipo_orcamento_nome ?? "Produção Gráfica"),
      ),
      "Produção Gráfica",
    );
    const qty = Math.max(1, Number(it.quantidade ?? itDados.quantidade ?? 1));
    const unidade = String(it.unidade_comercial ?? itDados.unidadeComercial ?? "Un");
    const valorTotalItem = Math.max(
      0,
      Math.round(Number(it.valor_total ?? itDados.valorTotal ?? 0) * 100) / 100,
    );
    const valorUnitarioItem = Math.round((valorTotalItem / qty) * 100) / 100;
    const prazoItemRaw = Math.trunc(Number(it.prazo_dias_uteis ?? itDados.prazoDiasUteis ?? 0));
    const sangriaMm = Number(it.sangria_mm ?? itDados.sangriaMm ?? 3);

    const jsonPlanos = Array.isArray(itDados.planos) ? (itDados.planos as Array<Record<string, unknown>>) : [];
    const matchingDbPlanos = rawPlanosDb.filter((p) => String(p.orcamento_item_id ?? "") === itemId);
    const sourcePlanos =
      matchingDbPlanos.length > 0
        ? matchingDbPlanos.map((p) => ({ ...p, ...parseJsonObj(p.dados_json) }))
        : jsonPlanos;

    const especParts: string[] = [];
    for (let pIdx = 0; pIdx < sourcePlanos.length; pIdx++) {
      const pl = sourcePlanos[pIdx]!;
      const plNome = String(pl.nome ?? `Plano #${pIdx + 1}`);
      const wCm = Math.max(0.5, Number(pl.larguraCm ?? pl.largura_cm ?? 21));
      const hCm = Math.max(0.5, Number(pl.alturaCm ?? pl.altura_cm ?? 29.7));
      const sangriaCm = Math.max(0, sangriaMm / 10);
      const maqNomeBase = String(pl.maquinaNome ?? pl.maquina_nome ?? "Máquina de Produção");
      const perfilLabel = typeof pl.perfilVelocidadeLabel === "string" && pl.perfilVelocidadeLabel.trim()
        ? pl.perfilVelocidadeLabel.trim()
        : null;
      const maqNome = perfilLabel ? `${maqNomeBase} (${perfilLabel})` : maqNomeBase;
      const subNome = String(pl.substratoNome ?? pl.substrato_nome ?? "Substrato não especificado");
      const coresStr = String(pl.cores ?? "4x4");

      especParts.push(`${wCm}×${hCm} cm • ${coresStr} • ${subNome}`);

      planosSnapshot.push({
        planoId: String(pl.id ?? `${itemId}-pln-${pIdx + 1}`),
        itemId,
        numeroItem,
        itemTitulo,
        itemQuantidade: qty,
        itemUnidade: unidade,
        nome: plNome,
        cores: coresStr,
        densidade: String(pl.densidade ?? "Media"),
        substratoId: typeof pl.substrato_id === "string" ? pl.substrato_id : null,
        substratoVariationId: typeof pl.substratoCodigo === "string" ? pl.substratoCodigo : null,
        substratoNome: subNome,
        substratoTipo: "folha",
        substratoLarguraCm: 66,
        substratoAlturaCm: 96,
        comercialWCm: wCm,
        comercialHCm: hCm,
        prodWCm: Number((wCm + sangriaCm * 2).toFixed(2)),
        prodHCm: Number((hCm + sangriaCm * 2).toFixed(2)),
        sangriaMm,
        paginasOuVias: Math.max(1, Math.trunc(Number(pl.paginasOuVias ?? pl.paginas_ou_vias ?? 1))),
        ehPaginado: Boolean(pl.ehPaginado),
        formatoCorteLabel: "Formato conforme orçamento técnico",
        folhasInteirasEstoque: 0,
        folhasBrutasMaquina: 0,
        cutParts: 1,
        cutWCm: 33,
        cutHCm: 48,
        feedWCm: 33,
        feedHCm: 48,
        cols: 1,
        rows: 1,
        effectiveUp: 1,
        rotated: false,
        gripperMm: 12,
        maquinaNome: maqNome,
        maquinaCodigo: typeof pl.maquinaCodigo === "string" ? pl.maquinaCodigo : null,
        machineVelocidadeLabel: "",
        tempoMin: 0,
        metrosLinearesBobina: 0,
        metrosQuadradosTotais: 0,
        instrucaoAlmoxarifado: `Separar ${subNome} para ${qty} ${unidade}`,
        estruturaMetalon: null,
      });

      roteiro.push({
        id: `rot-${itemId}-${pIdx + 1}`,
        itemId,
        numeroItem,
        itemTitulo,
        etapa: "Impressão / Produção",
        planoNome: plNome,
        equipamentoProcesso: maqNome,
        tiragemText: `${qty} ${unidade}`,
        tempoMin: 0,
        parametros: `${wCm}×${hCm} cm (${coresStr}) • ${subNome}`,
      });
    }

    const acabamentos = Array.isArray(itDados.acabamentos)
      ? (itDados.acabamentos as Array<Record<string, unknown>>)
      : [];
    const acabNomes: string[] = [];
    for (let aIdx = 0; aIdx < acabamentos.length; aIdx++) {
      const ac = acabamentos[aIdx]!;
      if (ac.checked === false) continue;
      const nomeAc = String(ac.nome ?? "").trim();
      if (!nomeAc) continue;
      acabNomes.push(sanitizeTextoSemTerceirizacao(nomeAc, "Acabamento"));
      roteiro.push({
        id: `rot-acb-${itemId}-${aIdx + 1}`,
        itemId,
        numeroItem,
        itemTitulo,
        etapa: "Acabamento",
        planoNome: itemTitulo,
        equipamentoProcesso: nomeAc,
        tiragemText: `${qty} ${unidade}`,
        tempoMin: 0,
        parametros: String(ac.fornecedorObs ?? ""),
      });
    }

    const insumos = Array.isArray(itDados.insumosAvulsos)
      ? (itDados.insumosAvulsos as Array<Record<string, unknown>>)
      : [];
    for (const ins of insumos) {
      const nome = String(ins.nome ?? "").trim();
      const dedupKey = `${itemId}::${nome}`;
      if (!nome || seenInsumo.has(dedupKey)) continue;
      seenInsumo.add(dedupKey);
      insumosExtras.push({
        itemId,
        numeroItem,
        itemTitulo,
        nome,
        quantidade: Math.max(0, Number(ins.quantidade ?? 1)),
        unidade: String(ins.unidade ?? "un"),
      });
    }

    itensSnapshot.push({
      itemId,
      numeroItem,
      tituloServico: itemTitulo,
      tipoOrcamentoNome: tipoItem,
      quantidade: qty,
      unidadeComercial: unidade,
      valorUnitario: valorUnitarioItem,
      valorTotal: valorTotalItem,
      prazoDiasUteis: prazoItemRaw >= 1 ? prazoItemRaw : null,
      especificacaoResumo: especParts.join(" | "),
      acabamentosResumo: acabNomes.join(", "),
      observacoes: typeof itDados.observacoesComerciais === "string" && itDados.observacoesComerciais.trim()
        ? itDados.observacoesComerciais.trim()
        : null,
    });
  }

  return {
    itens: itensSnapshot,
    planos: planosSnapshot,
    roteiro,
    insumosExtras,
  };
}

async function findExistingOsDeOrcamento(
  supabase: SupabaseClient,
  orgId: string,
  orcamentoId: string,
): Promise<CriarOsDeOrcamentoResult | null> {
  const { data: existingList, error: existingErr } = await supabase
    .from("mg_ordens_servico")
    .select("id, codigo_exibicao, numero_sequencial, ativo")
    .eq("organization_id", orgId)
    .eq("orcamento_id", orcamentoId)
    .eq("ativo", true)
    .order("created_at", { ascending: true })
    .limit(1);

  if (existingErr) {
    throw new RepoError(
      "internal_error",
      `Falha ao verificar Ordem de Serviço existente: ${existingErr.message}`,
      500,
    );
  }

  const existingRows = Array.isArray(existingList)
    ? (existingList as Array<Record<string, unknown>>)
    : existingList
      ? [existingList as Record<string, unknown>]
      : [];
  const activeExisting = existingRows.find((r) => r.ativo !== false);
  if (activeExisting && typeof activeExisting.id === "string") {
    const numeroOs =
      typeof activeExisting.codigo_exibicao === "string" && activeExisting.codigo_exibicao.trim()
        ? activeExisting.codigo_exibicao
        : formatNumeroOs(Number(activeExisting.numero_sequencial ?? 1));
    return {
      osId: activeExisting.id,
      numeroOs,
      created: false,
    };
  }
  return null;
}

/**
 * Helper compartilhado idempotente (Ruling 2) que cria uma Ordem de Serviço (`mg_ordens_servico`)
 * a partir de um orçamento técnico (`mg_orcamentos`), atualiza `status = 'convertido_os'` e,
 * quando há `lead_id` aberto, move o negócio no CRM para a etapa "Em Produção" passando
 * `origem_sincronizacao: "metrikgraf_sync"` para evitar qualquer laço de sincronização.
 */
export async function criarOsDeOrcamento(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  orcamentoId: string,
  opcoes: CriarOsDeOrcamentoOpcoes = {},
): Promise<CriarOsDeOrcamentoResult> {
  const existing = await findExistingOsDeOrcamento(supabase, orgId, orcamentoId);
  if (existing) return existing;

  const { data: orcData, error: orcErr } = await supabase
    .from("mg_orcamentos")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", orcamentoId)
    .maybeSingle();

  if (orcErr) {
    throw new RepoError("internal_error", `Falha ao ler orçamento para gerar O.S.: ${orcErr.message}`, 500);
  }
  if (!orcData) {
    throw new RepoError("not_found", "Orçamento não encontrado para gerar Ordem de Serviço.", 404);
  }

  const orcRow = orcData as Record<string, unknown>;
  const payloadJson = parseJsonObj(orcRow.payload_json);

  const { data: itensDb, error: itensErr } = await supabase
    .from("mg_orcamento_itens")
    .select("*")
    .eq("organization_id", orgId)
    .eq("orcamento_id", orcamentoId)
    .order("ordem", { ascending: true });

  if (itensErr) {
    throw new RepoError("internal_error", `Falha ao ler itens do orçamento: ${itensErr.message}`, 500);
  }

  const dbItensRows = Array.isArray(itensDb) ? (itensDb as Array<Record<string, unknown>>) : [];
  const jsonItensRows = Array.isArray(payloadJson.itens)
    ? (payloadJson.itens as Array<Record<string, unknown>>)
    : [];
  const rawItems = dbItensRows.length > 0 ? dbItensRows : jsonItensRows;

  let rawPlanosDb: Array<Record<string, unknown>> = [];
  const dbItemIds = dbItensRows
    .map((r) => (typeof r.id === "string" ? r.id : null))
    .filter((id): id is string => Boolean(id));
  if (dbItemIds.length > 0) {
    const { data: planosData, error: planosErr } = await supabase
      .from("mg_orcamento_planos")
      .select("*")
      .eq("organization_id", orgId)
      .in("orcamento_item_id", dbItemIds)
      .order("ordem", { ascending: true });
    if (planosErr) {
      throw new RepoError("internal_error", `Falha ao ler planos do orçamento: ${planosErr.message}`, 500);
    }
    rawPlanosDb = Array.isArray(planosData) ? (planosData as Array<Record<string, unknown>>) : [];
  }

  const [catalog, configFinanceira] = await Promise.all([
    listarCatalogoCalculoOrg(supabase, orgId),
    obterConfigFinanceiraOrg(supabase, orgId),
  ]);

  const mappedOrc = mapOrcamentoRow(orcRow, configFinanceira.margem_minima_alerta_pct);
  const normalizedSelectedIndexes =
    Array.isArray(opcoes.selectedItemIndexes) && opcoes.selectedItemIndexes.length > 0 && rawItems.length > 0
      ? Array.from(
          new Set(
            opcoes.selectedItemIndexes
              .map((idx) => Math.trunc(idx))
              .filter((idx) => idx >= 0 && idx < rawItems.length),
          ),
        ).sort((a, b) => a - b)
      : [];

  const itemIdx =
    normalizedSelectedIndexes.length > 0
      ? normalizedSelectedIndexes[0]!
      : mappedOrc.itens.length > 0
        ? Math.min(Math.max(0, Math.trunc(opcoes.itemIndex ?? 0)), mappedOrc.itens.length - 1)
        : 0;

  const effectiveSelectedIndexes: number[] = (() => {
    if (normalizedSelectedIndexes.length > 0) return normalizedSelectedIndexes;
    if (opcoes.itemIndex !== undefined) return [itemIdx];
    const inc = mappedOrc.itens
      .map((it, idx) => (it.incluirNaProposta !== false ? idx : -1))
      .filter((idx) => idx >= 0);
    return inc.length > 0 ? inc : mappedOrc.itens.map((_, idx) => idx);
  })();

  let builtFromEngine: ReturnType<typeof buildOrdemServicoFromOrcamento> | null = null;
  if (mappedOrc.itens.length > 0) {
    const hydratedItens = mappedOrc.itens.map((it, idx) => {
      const dbItemForIdx = dbItensRows[idx];
      const dbItemIdForIdx =
        dbItemForIdx && typeof dbItemForIdx.id === "string" ? dbItemForIdx.id : null;
      const matchingPlanRows = dbItemIdForIdx
        ? rawPlanosDb.filter((p) => String(p.orcamento_item_id ?? "") === dbItemIdForIdx)
        : [];

      return {
        ...it,
        planos: it.planos.map((pl, pIdx) => {
          const dbPlan = matchingPlanRows[pIdx];
          let nextSubCode = pl.substratoCodigo;
          if (!nextSubCode && dbPlan && typeof dbPlan.substrato_id === "string") {
            const subMatch = catalog.substrates.find((s) => s.id === dbPlan.substrato_id);
            nextSubCode = subMatch?.preset_origem_codigo || subMatch?.id || null;
          }
          if (!nextSubCode && pl.substratoNome) {
            const nameLower = pl.substratoNome.trim().toLowerCase();
            const subByName = catalog.substrates.find(
              (s) => s.nome.trim().toLowerCase() === nameLower,
            );
            nextSubCode = subByName?.preset_origem_codigo || subByName?.id || null;
          }

          let nextMaqCode = pl.maquinaCodigo;
          if (!nextMaqCode && dbPlan && typeof dbPlan.maquina_id === "string") {
            const maqMatch = catalog.machines.find((m) => m.id === dbPlan.maquina_id);
            nextMaqCode = maqMatch?.preset_origem_codigo || maqMatch?.id || null;
          }
          if (!nextMaqCode && pl.maquinaNome) {
            const nameLower = pl.maquinaNome.trim().toLowerCase();
            const maqByName = catalog.machines.find(
              (m) => m.nome.trim().toLowerCase() === nameLower,
            );
            nextMaqCode = maqByName?.preset_origem_codigo || maqByName?.id || null;
          }

          return {
            ...pl,
            substratoCodigo: nextSubCode,
            maquinaCodigo: nextMaqCode,
          };
        }),
      };
    });

    builtFromEngine = buildOrdemServicoFromOrcamento({
      orcamento: { ...mappedOrc, itens: hydratedItens },
      selectedItemIndexes: effectiveSelectedIndexes,
      catalog,
      configFinanceira,
      nextSeq: 1,
      etapaInicial: opcoes.etapaKanbanInicial,
      modalidadeEntrega: opcoes.modalidadeEntrega,
    });
  }

  const selectedRawItemsList =
    effectiveSelectedIndexes.length > 0 && rawItems.length > 0
      ? effectiveSelectedIndexes
          .map((idx) => rawItems[idx])
          .filter((x): x is Record<string, unknown> => Boolean(x))
      : rawItems[itemIdx]
        ? [rawItems[itemIdx]!]
        : rawItems.slice(0, 1);

  const selectedRawItem = selectedRawItemsList[0] ?? rawItems[itemIdx] ?? rawItems[0];
  const selectedRawDados = parseJsonObj(selectedRawItem?.dados_json ?? selectedRawItem);
  const isMultiSelected = selectedRawItemsList.length > 1;
  const multiSelectedTitles = isMultiSelected
    ? selectedRawItemsList
        .map((it) => {
          const d = parseJsonObj(it.dados_json ?? it);
          return sanitizeTextoSemTerceirizacao(
            String(it.titulo_servico ?? d.tituloServico ?? "Serviço"),
            "Serviço",
          );
        })
        .join(" + ")
    : null;

  const tituloServico = sanitizeTextoSemTerceirizacao(
    multiSelectedTitles ||
      builtFromEngine?.tituloServico ||
      String(
        selectedRawItem?.titulo_servico ??
          selectedRawDados.tituloServico ??
          (orcRow.codigo_exibicao ? `Ordem ${String(orcRow.codigo_exibicao)}` : "Produção Gráfica"),
      ),
    "Produção Gráfica",
  );
  const tipoOrcamentoNome = isMultiSelected
    ? `${selectedRawItemsList.length} Itens`
    : sanitizeTextoSemTerceirizacao(
        String(
          selectedRawDados.ehTerceirizado
            ? tituloServico
            : (selectedRawDados.tipoOrcamentoNome ??
                selectedRawItem?.tipo_orcamento_nome ??
                builtFromEngine?.tipoOrcamentoNome ??
                "Produção Gráfica"),
        ),
        "Produção Gráfica",
      );
  const quantidade = isMultiSelected
    ? selectedRawItemsList.length
    : (builtFromEngine?.quantidade ??
      Math.max(1, Number(selectedRawItem?.quantidade ?? selectedRawDados.quantidade ?? 1)));
  const unidadeComercial = isMultiSelected
    ? "Itens"
    : (builtFromEngine?.unidadeComercial ??
      String(selectedRawItem?.unidade_comercial ?? selectedRawDados.unidadeComercial ?? "Un"));

  const includedRawForPrazo =
    normalizedSelectedIndexes.length > 0
      ? selectedRawItemsList
      : rawItems.filter((it) => parseJsonObj(it.dados_json ?? it).incluirNaProposta !== false);
  const prazoSource = includedRawForPrazo.length > 0 ? includedRawForPrazo : rawItems;
  const prazoDias =
    prazoSource.reduce((maxDias, it) => {
      const val = Math.trunc(
        Number(it.prazo_dias_uteis ?? parseJsonObj(it.dados_json ?? it).prazoDiasUteis ?? 0),
      );
      return Number.isFinite(val) && val > maxDias ? val : maxDias;
    }, 0) || 4;

  const cliSnap = parseJsonObj(orcRow.cliente_snapshot_json);
  const clienteSnapshotJson = {
    clienteId: typeof orcRow.contact_id === "string" ? orcRow.contact_id : (cliSnap.clienteId ?? null),
    tipoPessoa: cliSnap.tipoPessoa === "PF" ? "PF" : "PJ",
    grupoCliente: typeof cliSnap.grupoCliente === "string" ? cliSnap.grupoCliente : "empresa",
    nomeRazao: String(orcRow.cliente_nome ?? cliSnap.nomeRazao ?? "Cliente"),
    nomeFantasia: cliSnap.nomeFantasia ?? null,
    cpfCnpj: orcRow.cliente_documento ?? cliSnap.cpfCnpj ?? null,
    inscricaoEstadual: cliSnap.inscricaoEstadual ?? null,
    inscricaoMunicipal: cliSnap.inscricaoMunicipal ?? null,
    telefoneEmpresa: cliSnap.telefoneEmpresa ?? null,
    solicitanteNome: cliSnap.solicitanteNome ?? null,
    telefoneSolicitante: String(orcRow.cliente_telefone ?? cliSnap.telefoneSolicitante ?? ""),
    email: orcRow.cliente_email ?? cliSnap.email ?? null,
    enderecoCompleto: cliSnap.enderecoCompleto ?? null,
  };

  const formaPagamento =
    opcoes.formaPagamentoPrevista ?? String(orcRow.forma_pagamento ?? payloadJson.formaPagamento ?? "Pix");
  const condicaoPagamento =
    opcoes.condicaoPagamento ??
    builtFromEngine?.condicaoPagamento ??
    inferCondicaoPagamento(payloadJson, formaPagamento);
  const condicaoPagamentoTexto =
    opcoes.condicaoPagamentoTexto?.trim() ||
    String(orcRow.condicao_pagamento_texto ?? "PIX — 50% entrada + 50% na entrega");
  const rawOrcValorTotal = Math.max(0, Number(orcRow.valor_total ?? 0));
  const selectedSumValor =
    selectedRawItemsList.length > 0
      ? selectedRawItemsList.reduce(
          (sum, it) =>
            sum + Math.max(0, Number(it.valor_total ?? parseJsonObj(it.dados_json ?? it).valorTotal ?? 0)),
          0,
        )
      : 0;
  const fechamentoSelectedOs =
    selectedSumValor > 0
      ? calcularFechamentoFinanceiro({
          subtotalItens: selectedSumValor,
          descontoTipo: payloadJson.descontoTipo === "valor" ? "valor" : "percent",
          descontoValor: Number(payloadJson.descontoValor ?? 0) || 0,
          acrescimoValor: Number(payloadJson.acrescimoValor ?? 0) || 0,
          freteValor: Number(payloadJson.freteValor ?? 0) || 0,
        })
      : null;
  const valorTotal =
    selectedRawItemsList.length > 1 && fechamentoSelectedOs && fechamentoSelectedOs.totalFinal > 0
      ? fechamentoSelectedOs.totalFinal
      : mappedOrc.itens.length === 1 && rawOrcValorTotal > 0
        ? rawOrcValorTotal
        : builtFromEngine && builtFromEngine.valorTotal > 0
          ? builtFromEngine.valorTotal
          : fechamentoSelectedOs && fechamentoSelectedOs.totalFinal > 0
            ? fechamentoSelectedOs.totalFinal
            : rawOrcValorTotal;
  const entradaPct = Math.max(0, Math.min(100, Number(payloadJson.entradaPct ?? 50)));
  const entradaValorOverrideRaw =
    payloadJson.entradaValorOverride !== undefined && payloadJson.entradaValorOverride !== null
      ? Number(payloadJson.entradaValorOverride)
      : null;
  const valorEntradaPrevisto =
    opcoes.valorEntradaPrevisto !== undefined
      ? Math.max(0, Math.min(valorTotal, Math.round(opcoes.valorEntradaPrevisto * 100) / 100))
      : condicaoPagamento === "sinal_50_50"
        ? Math.round(valorTotal * 50) / 100
        : condicaoPagamento === "entrada_personalizada"
          ? entradaValorOverrideRaw !== null && Number.isFinite(entradaValorOverrideRaw)
            ? Math.max(0, Math.min(valorTotal, Math.round(entradaValorOverrideRaw * 100) / 100))
            : Math.round(valorTotal * entradaPct) / 100
          : condicaoPagamento === "a_vista"
            ? valorTotal
            : 0;

  const snapshotProducaoJson = (() => {
    if (!builtFromEngine?.snapshotProducao) {
      return buildSnapshotProducao(selectedRawItemsList, rawPlanosDb);
    }
    const baseSnap = builtFromEngine.snapshotProducao;
    const syncedItens = (baseSnap.itens ?? []).map((itSnap, pos) => {
      const rawIt = selectedRawItemsList[pos];
      if (!rawIt) return itSnap;
      const rawVal = Number(rawIt.valor_total ?? parseJsonObj(rawIt.dados_json ?? rawIt).valorTotal ?? 0);
      if (Number.isFinite(rawVal) && rawVal > 0) {
        const valorArredondado = Math.round(rawVal * 100) / 100;
        return {
          ...itSnap,
          valorTotal: valorArredondado,
          valorUnitario: Math.round((valorArredondado / Math.max(1, itSnap.quantidade)) * 100) / 100,
        };
      }
      return itSnap;
    });
    return {
      ...baseSnap,
      itens: syncedItens,
    };
  })();
  const checklistJson =
    builtFromEngine?.checklist ?? [
      { id: "chk-arte", texto: "Conferir arquivo e fechamento de arte", concluido: false },
      { id: "chk-substrato", texto: "Separar substrato/material no estoque", concluido: false },
      { id: "chk-acabamento", texto: "Validar acabamentos e conferência final", concluido: false },
    ];
  const prazoEntregaIso =
    opcoes.prazoEntregaIso ?? builtFromEngine?.prazoEntrega ?? addBusinessDaysIso(new Date(), prazoDias);
  const resolvedOrcItemId =
    selectedRawItem && typeof selectedRawItem.id === "string"
      ? selectedRawItem.id
      : (builtFromEngine?.orcamentoItemId ?? null);
  const resolvedModalidadeEntrega =
    opcoes.modalidadeEntrega ?? builtFromEngine?.modalidadeEntrega ?? "Retirada no Balcão";
  const resolvedLocalEntrega =
    opcoes.localEntrega !== undefined
      ? opcoes.localEntrega
      : (builtFromEngine?.localEntrega ?? null);
  const resolvedBloquearSemSinal =
    opcoes.bloquearProducaoSemSinal !== undefined
      ? Boolean(opcoes.bloquearProducaoSemSinal)
      : Boolean(builtFromEngine?.bloquearProducaoSemSinal ?? false);

  const year = new Date().getUTCFullYear();
  const orcCodigo = typeof orcRow.codigo_exibicao === "string" ? orcRow.codigo_exibicao : null;
  const leadId = typeof orcRow.lead_id === "string" && orcRow.lead_id ? orcRow.lead_id : null;
  const contactId = typeof orcRow.contact_id === "string" && orcRow.contact_id ? orcRow.contact_id : null;

  let insertedOs: Record<string, unknown> | null = null;
  let lastInsertErr: { message?: string; code?: string } | null = null;
  let numeroOs = formatNumeroOs(1, year);

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: maxRow, error: maxErr } = await supabase
      .from("mg_ordens_servico")
      .select("numero_sequencial")
      .eq("organization_id", orgId)
      .order("numero_sequencial", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (maxErr) {
      throw new RepoError("internal_error", `Falha ao alocar número da O.S.: ${maxErr.message}`, 500);
    }

    const nextSeq = Math.max(
      1,
      Number((maxRow as { numero_sequencial?: number } | null)?.numero_sequencial ?? 0) + 1,
    );
    numeroOs = formatNumeroOs(nextSeq, year);

    const { data: attemptOs, error: attemptErr } = await supabase
      .from("mg_ordens_servico")
      .insert({
        organization_id: orgId,
        numero_sequencial: nextSeq,
        codigo_exibicao: numeroOs,
        orcamento_id: orcamentoId,
        orcamento_codigo: orcCodigo,
        orcamento_item_id: resolvedOrcItemId,
        lead_id: leadId,
        contact_id: contactId,
        cliente_snapshot_json: clienteSnapshotJson,
        vendedor_nome: String(orcRow.vendedor_nome ?? "Atendimento Comercial"),
        titulo_servico: tituloServico,
        tipo_orcamento_nome: tipoOrcamentoNome,
        quantidade,
        unidade_comercial: unidadeComercial,
        prazo_entrega: prazoEntregaIso,
        modalidade_entrega: resolvedModalidadeEntrega,
        local_entrega: resolvedLocalEntrega,
        etapa_kanban: opcoes.etapaKanbanInicial ?? "aguardando_arte",
        status_arte: opcoes.statusArteInicial ?? "pendente",
        bloquear_producao_sem_sinal: resolvedBloquearSemSinal,
        alerta_negocio_perdido: false,
        condicao_pagamento: condicaoPagamento,
        condicao_pagamento_texto: condicaoPagamentoTexto,
        forma_pagamento_prevista: formaPagamento,
        valor_total: valorTotal,
        valor_entrada_previsto: valorEntradaPrevisto,
        instrucoes_tecnicas:
          builtFromEngine?.instrucoesTecnicas ||
          (typeof orcRow.instrucoes_tecnicas_internas === "string"
            ? orcRow.instrucoes_tecnicas_internas
            : ""),
        checklist_json: checklistJson,
        snapshot_producao_json: snapshotProducaoJson,
        ordem_coluna: 0,
        ativo: true,
      })
      .select("id, codigo_exibicao")
      .single();

    if (!attemptErr && attemptOs) {
      insertedOs = attemptOs as Record<string, unknown>;
      break;
    }

    lastInsertErr = (attemptErr ?? { message: "erro desconhecido" }) as {
      message?: string;
      code?: string;
    };

    if (lastInsertErr.code === "23505") {
      const racedOs = await findExistingOsDeOrcamento(supabase, orgId, orcamentoId);
      if (racedOs) return racedOs;
      continue;
    }

    throw new RepoError(
      "internal_error",
      `Falha ao criar Ordem de Serviço: ${lastInsertErr.message ?? "erro desconhecido"}`,
      500,
    );
  }

  if (!insertedOs) {
    throw new RepoError(
      "internal_error",
      `Falha ao criar Ordem de Serviço após tentativas concorrentes: ${lastInsertErr?.message ?? "conflito de numeração"}`,
      500,
    );
  }

  const nowIso = new Date().toISOString();

  const osId = String((insertedOs as { id: string }).id);
  const osCode = String((insertedOs as { codigo_exibicao?: string }).codigo_exibicao ?? numeroOs);

  const parsedSnapForSync = OsSnapshotProducaoSchema.safeParse(snapshotProducaoJson);
  if (parsedSnapForSync.success) {
    const osCfg = configFinanceira.os_estoque_fin_config_json;
    await sincronizarEtapasEMateriaisOs(supabase, orgId, osId, parsedSnapForSync.data, {
      gerarEtapasAuto: osCfg?.gerar_etapas_auto_os !== false,
      baixarEstoqueAuto: osCfg?.baixar_estoque_auto_os !== false,
    }).catch((syncErr) => {
      logger.warn("criarOsDeOrcamento: falha não-bloqueante ao sincronizar etapas/materiais", {
        organizationId: orgId,
        osId,
        erro: syncErr instanceof Error ? syncErr.message : String(syncErr),
      });
    });
  }

  const { error: updOrcErr } = await supabase
    .from("mg_orcamentos")
    .update({ status: "convertido_os", updated_at: nowIso })
    .eq("organization_id", orgId)
    .eq("id", orcamentoId);

  if (updOrcErr) {
    throw new RepoError(
      "internal_error",
      `Falha ao atualizar status do orçamento após gerar O.S.: ${updOrcErr.message}`,
      500,
    );
  }

  const requestId = opcoes.requestId ?? randomUUID();

  await audit({
    action: "mg.os_created_from_orcamento",
    actorUserId: opcoes.ator?.type === "user" ? opcoes.ator.id : userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: osId,
    requestId,
    metadata: {
      orcamento_id: orcamentoId,
      codigo_os: osCode,
      lead_id: leadId,
    },
  });

  if (!opcoes.naoMoverLead && leadId) {
    const { data: leadRow, error: leadErr } = await supabase
      .from("crm_leads")
      .select("id, pipeline_id, stage_id, status")
      .eq("organization_id", orgId)
      .eq("id", leadId)
      .maybeSingle();

    if (leadErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao localizar negócio para mover para Produção: ${leadErr.message}`,
        500,
      );
    }

    const typedLead = leadRow as {
      id: string;
      pipeline_id: string;
      stage_id: string;
      status?: string;
    } | null;

    if (typedLead && typedLead.status === "open") {
      const producaoStageId = await encontrarEtapaDoFunilPorTipo(
        supabase,
        orgId,
        typedLead.pipeline_id,
        "producao",
      );

      if (producaoStageId && producaoStageId !== typedLead.stage_id) {
        const ctx: HandlerCtx = {
          organization_id: orgId,
          actor: opcoes.ator ?? { type: "user", id: userId },
          requestId,
          idioma: opcoes.idioma ?? "pt-BR",
        };
        try {
          await moveLeadHandler(supabase, ctx, typedLead.id, {
            to_stage_id: producaoStageId,
            reason: `O.S. ${osCode} gerada a partir do orçamento ${orcCodigo ?? orcamentoId}`,
            origem_sincronizacao: "metrikgraf_sync",
          });
        } catch (moveErr) {
          logger.warn("criarOsDeOrcamento: O.S. criada, mas não foi possível mover lead para Produção", {
            organizationId: orgId,
            orcamentoId,
            osId,
            leadId: typedLead.id,
            erro: moveErr instanceof Error ? moveErr.message : String(moveErr),
          });
        }
      }
    }
  }

  return {
    osId,
    numeroOs: osCode,
    created: true,
  };
}
