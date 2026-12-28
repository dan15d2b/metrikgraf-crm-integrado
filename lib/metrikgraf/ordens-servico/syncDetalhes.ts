import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/metrikgraf/cadastros/repo";
import type { OsSnapshotProducao } from "@/lib/metrikgraf/validators/ordensServico";

interface SyncDetalhesOpts {
  gerarEtapasAuto?: boolean;
  baixarEstoqueAuto?: boolean;
}

/**
 * Sincroniza Etapas de Produção (`mg_os_etapas`) e Materiais Empenhados (`mg_os_materiais`)
 * a partir do snapshot técnico da O.S. (idempotente: só grava se ainda não houver registros
 * para aquela O.S.). Compartilhado entre O.S. manual e O.S. gerada de orçamento.
 */
export async function sincronizarEtapasEMateriaisOs(
  supabase: SupabaseClient,
  orgId: string,
  osId: string,
  snapshot: OsSnapshotProducao,
  opts: SyncDetalhesOpts = {},
): Promise<{ etapasInseridas: number; materiaisInseridos: number }> {
  let etapasInseridas = 0;
  let materiaisInseridos = 0;

  const planos = Array.isArray(snapshot.planos) ? snapshot.planos : [];
  const roteiro = Array.isArray(snapshot.roteiro) ? snapshot.roteiro : [];
  const insumosExtras = Array.isArray(snapshot.insumosExtras) ? snapshot.insumosExtras : [];

  if (opts.gerarEtapasAuto !== false) {
    const etapasToInsert =
      roteiro.length > 0
        ? roteiro.map((r, idx) => ({
            organization_id: orgId,
            os_id: osId,
            ordem: idx + 1,
            nome_etapa: `${r.etapa}${r.planoNome ? ` — ${r.planoNome}` : ""}`,
            setor: r.etapa.toLowerCase().includes("impr") ? "Impressão" : "Acabamento",
            maquina_nome: r.equipamentoProcesso,
            tempo_previsto_min: r.tempoMin,
            status: "pendente",
            observacoes: [r.tiragemText, r.parametros].filter(Boolean).join(" • "),
          }))
        : planos.map((pl, idx) => ({
            organization_id: orgId,
            os_id: osId,
            ordem: idx + 1,
            nome_etapa: `Impressão — ${pl.nome}`,
            setor: "Impressão",
            maquina_nome: pl.maquinaNome,
            tempo_previsto_min: pl.tempoMin,
            status: "pendente",
            observacoes: `${pl.cores} • ${pl.formatoCorteLabel}`,
          }));

    if (etapasToInsert.length > 0) {
      const { count } = await supabase
        .from("mg_os_etapas")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("os_id", osId);

      if ((count ?? 0) === 0) {
        const { error } = await supabase.from("mg_os_etapas").insert(etapasToInsert);
        if (!error) etapasInseridas = etapasToInsert.length;
      }
    }
  }

  if (opts.baixarEstoqueAuto !== false) {
    const materiaisToInsert = [
      ...planos.map((pl) => ({
        organization_id: orgId,
        os_id: osId,
        substrato_id: pl.substratoId && isUuid(pl.substratoId) ? pl.substratoId : null,
        descricao: `${pl.nome} — ${pl.substratoNome}`,
        unidade:
          pl.substratoTipo === "bobina"
            ? "m²"
            : pl.substratoTipo === "chapa"
              ? "chapa"
              : "fl",
        qtd_prevista:
          pl.substratoTipo === "bobina"
            ? pl.metrosQuadradosTotais
            : pl.folhasInteirasEstoque || pl.folhasBrutasMaquina,
        qtd_consumida: 0,
        custo_unitario: 0,
        custo_total: 0,
        baixado: false,
        observacoes: pl.instrucaoAlmoxarifado || pl.formatoCorteLabel,
      })),
      ...insumosExtras.map((ins) => ({
        organization_id: orgId,
        os_id: osId,
        substrato_id: null,
        descricao: ins.nome,
        unidade: ins.unidade || "un",
        qtd_prevista: ins.quantidade,
        qtd_consumida: 0,
        custo_unitario: 0,
        custo_total: 0,
        baixado: false,
        observacoes: "Material / Insumo extra do orçamento",
      })),
    ];

    if (materiaisToInsert.length > 0) {
      const { count } = await supabase
        .from("mg_os_materiais")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("os_id", osId);

      if ((count ?? 0) === 0) {
        const { error } = await supabase.from("mg_os_materiais").insert(materiaisToInsert);
        if (!error) materiaisInseridos = materiaisToInsert.length;
      }
    }
  }

  return { etapasInseridas, materiaisInseridos };
}
