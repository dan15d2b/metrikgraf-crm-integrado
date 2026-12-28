import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { audit } from "@/lib/audit";
import type { SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import { RepoError, mapSubstrateRow } from "@/lib/metrikgraf/cadastros/repo";
import type { OrdemServicoRecord } from "@/lib/metrikgraf/ordens-servico/defaults";
import { OsSnapshotProducaoSchema } from "@/lib/metrikgraf/validators/ordensServico";
import type {
  CompraItemRecord,
  EstoqueMovimentacaoRecord,
  InsumoEstoqueRecord,
} from "@/lib/metrikgraf/validators/erpSuite";

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function baixarEstoqueAoLiberarOs(params: {
  os: OrdemServicoRecord;
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  usuarioNome?: string;
}): {
  baixadoAgora: boolean;
  estoqueBaixadoEm: string;
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  movimentacoes: EstoqueMovimentacaoRecord[];
  alertas: string[];
} {
  if (params.os.estoqueBaixadoEm) {
    return {
      baixadoAgora: false,
      estoqueBaixadoEm: params.os.estoqueBaixadoEm,
      substrates: params.substrates,
      insumos: params.insumos,
      movimentacoes: [],
      alertas: [],
    };
  }

  const nowIso = new Date().toISOString();
  const user = params.usuarioNome || "Sistema / PCP";
  const nextSubs = params.substrates.map((s) => ({ ...s }));
  const nextInsumos = params.insumos.map((i) => ({ ...i }));
  const movimentacoes: EstoqueMovimentacaoRecord[] = [];
  const alertas: string[] = [];

  for (const plano of params.os.snapshotProducao.planos) {
    const qtdConsumida =
      plano.substratoTipo === "bobina"
        ? Math.max(0.1, plano.metrosQuadradosTotais || plano.metrosLinearesBobina || 1)
        : Math.max(1, plano.folhasInteirasEstoque || plano.folhasBrutasMaquina || 1);

    const subIdx = nextSubs.findIndex(
      (s) =>
        (plano.substratoId && s.id === plano.substratoId) ||
        s.nome.trim().toLowerCase() === plano.substratoNome.trim().toLowerCase(),
    );

    if (subIdx >= 0) {
      const sub = nextSubs[subIdx]!;
      const nextSaldo = r3(sub.estoque_atual - qtdConsumida);
      const nextRegras = { ...(sub.regras_calculo_json ?? {}) };

      if (plano.substratoVariationId && Array.isArray(nextRegras.variacoes_extras)) {
        nextRegras.variacoes_extras = nextRegras.variacoes_extras.map(
          (v: Record<string, unknown>) => {
            if (String(v.id ?? "") !== plano.substratoVariationId) return v;
            const prevVarEstoque = Number(v.estoqueAtual ?? 0);
            return { ...v, estoqueAtual: r3(prevVarEstoque - qtdConsumida) };
          },
        );
      }

      nextSubs[subIdx] = {
        ...sub,
        estoque_atual: nextSaldo,
        regras_calculo_json: nextRegras,
      };

      movimentacoes.push({
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entidade_tipo: "substrato",
        entidade_id: sub.id,
        variation_id: plano.substratoVariationId ?? null,
        item_nome: sub.nome,
        tipo: "baixa_os",
        quantidade: qtdConsumida,
        custo_unitario: sub.custo_unitario,
        os_id: params.os.id,
        observacao: `Baixa automática O.S. ${params.os.codigoExibicao} (Saldo pós-baixa: ${nextSaldo} ${sub.unidade_consumo})`,
        usuario_nome: user,
        criado_em: nowIso,
      });

      if (nextSaldo < 0) {
        alertas.push(
          `Saldo negativo em "${sub.nome}": ${nextSaldo} ${sub.unidade_consumo} após baixa da ${params.os.codigoExibicao}.`,
        );
      } else if (sub.estoque_minimo > 0 && nextSaldo <= sub.estoque_minimo) {
        alertas.push(
          `Estoque abaixo do mínimo em "${sub.nome}": ${nextSaldo} / mín. ${sub.estoque_minimo} ${sub.unidade_consumo}.`,
        );
      }
    }

    if (plano.estruturaMetalon && plano.estruturaMetalon.totalBarrasEstoque > 0) {
      const barrasQtd = plano.estruturaMetalon.totalBarrasEstoque;
      const perfilLower = (plano.estruturaMetalon.perfilLabel || "").toLowerCase();
      const metSubIdx = nextSubs.findIndex(
        (s) =>
          (s.formato_tipo === "barra" ||
            s.categoria === "perfis_metalon" ||
            s.nome.toLowerCase().includes("metalon")) &&
          (perfilLower ? s.nome.toLowerCase().includes(perfilLower.replace(/\s+/g, "")) || s.nome.toLowerCase().includes("metalon") : true),
      );
      if (metSubIdx >= 0) {
        const subMet = nextSubs[metSubIdx]!;
        const qtdBaixaMet =
          subMet.unidade_consumo === "metro_linear"
            ? r3(plano.estruturaMetalon.metrosLinearesTotais || barrasQtd * 6)
            : barrasQtd;
        const nextSaldo = r3(subMet.estoque_atual - qtdBaixaMet);
        nextSubs[metSubIdx] = { ...subMet, estoque_atual: nextSaldo };
        movimentacoes.push({
          id: `mov-met-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          entidade_tipo: "substrato",
          entidade_id: subMet.id,
          item_nome: subMet.nome,
          tipo: "baixa_os",
          quantidade: qtdBaixaMet,
          custo_unitario: subMet.custo_unitario,
          os_id: params.os.id,
          observacao: `Baixa automática estrutura metalon (${barrasQtd} barra(s) 6m) — ${params.os.codigoExibicao}`,
          usuario_nome: user,
          criado_em: nowIso,
        });
        if (nextSaldo < 0) {
          alertas.push(`Saldo negativo em "${subMet.nome}": ${nextSaldo} ${subMet.unidade_consumo}.`);
        } else if (subMet.estoque_minimo > 0 && nextSaldo <= subMet.estoque_minimo) {
          alertas.push(
            `Estoque abaixo do mínimo em "${subMet.nome}": ${nextSaldo} / mín. ${subMet.estoque_minimo} ${subMet.unidade_consumo}.`,
          );
        }
      } else {
        const metIdx = nextInsumos.findIndex((i) => i.nome.toLowerCase().includes("metalon"));
        if (metIdx >= 0) {
          const ins = nextInsumos[metIdx]!;
          const nextSaldo = r3(ins.estoque_atual - barrasQtd);
          nextInsumos[metIdx] = { ...ins, estoque_atual: nextSaldo };
          movimentacoes.push({
            id: `mov-met-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            entidade_tipo: "insumo",
            entidade_id: ins.id,
            item_nome: ins.nome,
            tipo: "baixa_os",
            quantidade: barrasQtd,
            custo_unitario: ins.custo_unitario,
            os_id: params.os.id,
            observacao: `Baixa automática barras 6m — ${params.os.codigoExibicao}`,
            usuario_nome: user,
            criado_em: nowIso,
          });
          if (nextSaldo < 0) {
            alertas.push(`Saldo negativo em "${ins.nome}": ${nextSaldo} ${ins.unidade}.`);
          } else if (ins.estoque_minimo > 0 && nextSaldo <= ins.estoque_minimo) {
            alertas.push(
              `Estoque abaixo do mínimo em "${ins.nome}": ${nextSaldo} / mín. ${ins.estoque_minimo} ${ins.unidade}.`,
            );
          }
        }
      }
    }
  }

  return {
    baixadoAgora: true,
    estoqueBaixadoEm: nowIso,
    substrates: nextSubs,
    insumos: nextInsumos,
    movimentacoes,
    alertas,
  };
}

export function aplicarCompraNoEstoque(params: {
  compraId: string;
  numeroPedido: string;
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  itens: CompraItemRecord[];
  atualizarCusto: boolean;
  usuarioNome?: string;
}): {
  substrates: SubstrateRecord[];
  insumos: InsumoEstoqueRecord[];
  movimentacoes: EstoqueMovimentacaoRecord[];
} {
  const nowIso = new Date().toISOString();
  const user = params.usuarioNome || "Compras / Entrada NF";
  const nextSubs = params.substrates.map((s) => ({ ...s }));
  const nextInsumos = params.insumos.map((i) => ({ ...i }));
  const movimentacoes: EstoqueMovimentacaoRecord[] = [];

  for (const item of params.itens) {
    if (!item.entidade_id || item.quantidade <= 0) continue;

    if (item.entidade_tipo === "substrato") {
      const idx = nextSubs.findIndex((s) => s.id === item.entidade_id);
      if (idx < 0) continue;
      const sub = nextSubs[idx]!;
      const nextSaldo = r3(sub.estoque_atual + item.quantidade);
      const nextCusto =
        params.atualizarCusto && item.custo_unitario > 0
          ? item.custo_unitario
          : sub.custo_unitario;
      const nextRegras = { ...(sub.regras_calculo_json ?? {}) };

      if (item.variation_id && Array.isArray(nextRegras.variacoes_extras)) {
        nextRegras.variacoes_extras = nextRegras.variacoes_extras.map(
          (v: Record<string, unknown>) => {
            if (String(v.id ?? "") !== item.variation_id) return v;
            return {
              ...v,
              estoqueAtual: r3(Number(v.estoqueAtual ?? 0) + item.quantidade),
              custoUnitario:
                params.atualizarCusto && item.custo_unitario > 0
                  ? item.custo_unitario
                  : Number(v.custoUnitario ?? sub.custo_unitario),
            };
          },
        );
      }

      nextSubs[idx] = {
        ...sub,
        estoque_atual: nextSaldo,
        custo_unitario: nextCusto,
        regras_calculo_json: nextRegras,
      };

      movimentacoes.push({
        id: `mov-cmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entidade_tipo: "substrato",
        entidade_id: sub.id,
        variation_id: item.variation_id ?? null,
        item_nome: sub.nome,
        tipo: "entrada_compra",
        quantidade: item.quantidade,
        custo_unitario: item.custo_unitario,
        compra_id: params.compraId,
        observacao: `Entrada Compra ${params.numeroPedido}${params.atualizarCusto ? " (custo atualizado no motor)" : ""}`,
        usuario_nome: user,
        criado_em: nowIso,
      });
    } else {
      const idx = nextInsumos.findIndex((i) => i.id === item.entidade_id);
      if (idx < 0) continue;
      const ins = nextInsumos[idx]!;
      nextInsumos[idx] = {
        ...ins,
        estoque_atual: r3(ins.estoque_atual + item.quantidade),
        custo_unitario:
          params.atualizarCusto && item.custo_unitario > 0
            ? item.custo_unitario
            : ins.custo_unitario,
      };
      movimentacoes.push({
        id: `mov-ins-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entidade_tipo: "insumo",
        entidade_id: ins.id,
        item_nome: ins.nome,
        tipo: "entrada_compra",
        quantidade: item.quantidade,
        custo_unitario: item.custo_unitario,
        compra_id: params.compraId,
        observacao: `Entrada Compra ${params.numeroPedido}`,
        usuario_nome: user,
        criado_em: nowIso,
      });
    }
  }

  return { substrates: nextSubs, insumos: nextInsumos, movimentacoes };
}

function mapInsumoRow(r: Record<string, unknown>): InsumoEstoqueRecord {
  return {
    id: String(r.id),
    codigo: String(r.codigo ?? ""),
    nome: String(r.nome ?? ""),
    categoria: String(r.categoria ?? "insumo_geral"),
    unidade: String(r.unidade ?? "un"),
    estoque_atual: Number(r.estoque_atual ?? 0),
    estoque_minimo: Number(r.estoque_minimo ?? 0),
    custo_unitario: Number(r.custo_unitario ?? 0),
    fornecedor_padrao_id: r.fornecedor_padrao_id ? String(r.fornecedor_padrao_id) : null,
    origem_importacao: r.origem_importacao ? String(r.origem_importacao) : null,
    ativo: r.ativo === undefined ? true : Boolean(r.ativo),
  };
}

function toOsForBaixa(osRow: Record<string, unknown> | OrdemServicoRecord): {
  id: string;
  codigoExibicao: string;
  estoqueBaixadoEm: string | null;
  snapshotProducao: OrdemServicoRecord["snapshotProducao"];
} {
  const maybeRecord = osRow as Partial<OrdemServicoRecord>;
  if (
    typeof maybeRecord.id === "string" &&
    typeof maybeRecord.codigoExibicao === "string" &&
    maybeRecord.snapshotProducao !== undefined
  ) {
    return {
      id: maybeRecord.id,
      codigoExibicao: maybeRecord.codigoExibicao,
      estoqueBaixadoEm: maybeRecord.estoqueBaixadoEm ?? null,
      snapshotProducao: maybeRecord.snapshotProducao,
    };
  }
  const row = osRow as Record<string, unknown>;
  const snapParsed = OsSnapshotProducaoSchema.safeParse(row.snapshot_producao_json);
  return {
    id: String(row.id),
    codigoExibicao: String(row.codigo_exibicao ?? `OS-${String(row.numero_sequencial ?? 1)}`),
    estoqueBaixadoEm: row.estoque_baixado_em ? String(row.estoque_baixado_em) : null,
    snapshotProducao: snapParsed.success
      ? snapParsed.data
      : { planos: [], roteiro: [], insumosExtras: [] },
  };
}

export interface ExecutarBaixaEstoqueOsResult {
  baixaExecutada: boolean;
  estoqueBaixadoEm: string;
  avisosEstoque: string[];
  movimentacoesRegistradas: number;
}

/**
 * Executa a baixa automática de estoque no PostgreSQL ao liberar uma O.S. para `impressao_corte`.
 * Garante idempotência estrita sob concorrência usando um UPDATE condicional atômico
 * (`WHERE estoque_baixado_em IS NULL`), permite saldo negativo com avisos e registra
 * movimentações em `mg_estoque_movimentacoes`.
 */
export async function executarBaixaEstoqueOs(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  osRow: Record<string, unknown> | OrdemServicoRecord,
  opts?: { requestId?: string; usuarioNome?: string },
): Promise<ExecutarBaixaEstoqueOsResult> {
  const osMeta = toOsForBaixa(osRow);

  if (osMeta.estoqueBaixadoEm) {
    return {
      baixaExecutada: false,
      estoqueBaixadoEm: osMeta.estoqueBaixadoEm,
      avisosEstoque: [],
      movimentacoesRegistradas: 0,
    };
  }

  const claimIso = new Date().toISOString();
  const { data: claimed, error: claimErr } = await supabase
    .from("mg_ordens_servico")
    .update({ estoque_baixado_em: claimIso, updated_at: claimIso })
    .eq("organization_id", orgId)
    .eq("id", osMeta.id)
    .is("estoque_baixado_em", null)
    .select("id, estoque_baixado_em")
    .maybeSingle();

  if (claimErr) {
    throw new RepoError(
      "internal_error",
      `Falha ao reservar baixa de estoque da O.S.: ${claimErr.message}`,
      500,
    );
  }

  if (!claimed) {
    const { data: existingOs, error: existingErr } = await supabase
      .from("mg_ordens_servico")
      .select("estoque_baixado_em")
      .eq("organization_id", orgId)
      .eq("id", osMeta.id)
      .maybeSingle();

    if (existingErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao verificar timestamp de baixa de estoque da O.S.: ${existingErr.message}`,
        500,
      );
    }

    const existingTs = (existingOs as { estoque_baixado_em?: string | null } | null)
      ?.estoque_baixado_em;
    return {
      baixaExecutada: false,
      estoqueBaixadoEm: existingTs ? String(existingTs) : claimIso,
      avisosEstoque: [],
      movimentacoesRegistradas: 0,
    };
  }

  const claimedAt = String(
    (claimed as { estoque_baixado_em?: string | null }).estoque_baixado_em ?? claimIso,
  );

  const [subsRes, insRes] = await Promise.all([
    supabase
      .from("mg_substratos")
      .select("*")
      .eq("organization_id", orgId)
      .eq("ativo", true),
    supabase
      .from("mg_insumos_estoque")
      .select("*")
      .eq("organization_id", orgId)
      .eq("ativo", true),
  ]);

  if (subsRes.error || insRes.error) {
    await supabase
      .from("mg_ordens_servico")
      .update({ estoque_baixado_em: null, updated_at: new Date().toISOString() })
      .eq("organization_id", orgId)
      .eq("id", osMeta.id)
      .eq("estoque_baixado_em", claimedAt);
  }

  if (subsRes.error) {
    throw new RepoError(
      "internal_error",
      `Falha ao ler substratos para baixa automática da O.S.: ${subsRes.error.message}`,
      500,
    );
  }
  if (insRes.error) {
    throw new RepoError(
      "internal_error",
      `Falha ao ler insumos de estoque para baixa automática da O.S.: ${insRes.error.message}`,
      500,
    );
  }

  const substrates = ((subsRes.data ?? []) as Array<Record<string, unknown>>).map(mapSubstrateRow);
  const insumos = ((insRes.data ?? []) as Array<Record<string, unknown>>).map(mapInsumoRow);

  const osInput = {
    id: osMeta.id,
    codigoExibicao: osMeta.codigoExibicao,
    estoqueBaixadoEm: null,
    snapshotProducao: osMeta.snapshotProducao,
  } as unknown as OrdemServicoRecord;

  const calc = baixarEstoqueAoLiberarOs({
    os: osInput,
    substrates,
    insumos,
    usuarioNome: opts?.usuarioNome ?? "Sistema / PCP",
  });

  const changedSubs = new Map<string, SubstrateRecord>();
  for (let i = 0; i < substrates.length; i++) {
    const before = substrates[i]!;
    const after = calc.substrates[i]!;
    if (
      before.estoque_atual !== after.estoque_atual ||
      JSON.stringify(before.regras_calculo_json) !== JSON.stringify(after.regras_calculo_json)
    ) {
      changedSubs.set(after.id, after);
    }
  }

  for (const sub of changedSubs.values()) {
    const { error: updSubErr } = await supabase
      .from("mg_substratos")
      .update({
        estoque_atual: sub.estoque_atual,
        regras_calculo_json: sub.regras_calculo_json,
        updated_at: claimIso,
      })
      .eq("organization_id", orgId)
      .eq("id", sub.id);

    if (updSubErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao atualizar saldo do substrato "${sub.nome}": ${updSubErr.message}`,
        500,
      );
    }
  }

  const changedIns = new Map<string, InsumoEstoqueRecord>();
  for (let i = 0; i < insumos.length; i++) {
    const before = insumos[i]!;
    const after = calc.insumos[i]!;
    if (before.estoque_atual !== after.estoque_atual) {
      changedIns.set(after.id, after);
    }
  }

  for (const ins of changedIns.values()) {
    const { error: updInsErr } = await supabase
      .from("mg_insumos_estoque")
      .update({
        estoque_atual: ins.estoque_atual,
        updated_at: claimIso,
      })
      .eq("organization_id", orgId)
      .eq("id", ins.id);

    if (updInsErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao atualizar saldo do insumo "${ins.nome}": ${updInsErr.message}`,
        500,
      );
    }
  }

  if (calc.movimentacoes.length > 0) {
    const rows = calc.movimentacoes.map((mov) => ({
      organization_id: orgId,
      entidade_tipo: mov.entidade_tipo,
      entidade_id: mov.entidade_id,
      variation_id: mov.variation_id ?? null,
      item_nome: mov.item_nome,
      tipo: mov.tipo,
      quantidade: mov.quantidade,
      custo_unitario: mov.custo_unitario,
      os_id: osMeta.id,
      compra_id: null,
      observacao: mov.observacao ?? null,
      usuario_nome: mov.usuario_nome,
    }));

    const { error: movErr } = await supabase.from("mg_estoque_movimentacoes").insert(rows);
    if (movErr) {
      throw new RepoError(
        "internal_error",
        `Falha ao registrar movimentações de baixa da O.S.: ${movErr.message}`,
        500,
      );
    }
  }

  await audit({
    action: "mg.os_stock_deducted",
    actorUserId: userId,
    organizationId: orgId,
    resourceType: "mg_ordens_servico",
    resourceId: osMeta.id,
    requestId: opts?.requestId ?? randomUUID(),
    metadata: {
      codigo_os: osMeta.codigoExibicao,
      movimentacoes_count: calc.movimentacoes.length,
      avisos_count: calc.alertas.length,
    },
  });

  return {
    baixaExecutada: true,
    estoqueBaixadoEm: claimedAt,
    avisosEstoque: calc.alertas,
    movimentacoesRegistradas: calc.movimentacoes.length,
  };
}
