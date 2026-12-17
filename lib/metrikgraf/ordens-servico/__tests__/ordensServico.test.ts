import { describe, expect, it } from "vitest";
import {
  MG_PRESETS_ACABAMENTOS,
  MG_PRESETS_MAQUINAS,
  MG_PRESETS_SUBSTRATOS,
} from "@/lib/metrikgraf/presets/catalogData";
import {
  buildLocalFinishesFromCatalog,
  buildLocalMachinesFromCatalog,
  buildLocalSubstratesFromCatalog,
} from "@/lib/metrikgraf/cadastros/defaults";
import {
  DEFAULT_CLIENTES_SEED,
  DEFAULT_PRODUTOS_SEED,
} from "@/lib/metrikgraf/comercial/defaults";
import {
  buildDefaultOrcamentosSeed,
  DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
} from "@/lib/metrikgraf/orcamentos/defaults";
import {
  buildOrdemServicoFromOrcamento,
  computeOsFinanceiro,
  groupOsProducaoPorItem,
  resolveOsItens,
} from "@/lib/metrikgraf/ordens-servico/defaults";
import { validateKanbanTransition } from "@/lib/metrikgraf/validators/ordensServico";

const catalog = {
  machines: buildLocalMachinesFromCatalog(
    MG_PRESETS_MAQUINAS as unknown as Array<Record<string, unknown>>,
  ),
  substrates: buildLocalSubstratesFromCatalog(
    MG_PRESETS_SUBSTRATOS as unknown as Array<Record<string, unknown>>,
  ),
  finishes: buildLocalFinishesFromCatalog(
    MG_PRESETS_ACABAMENTOS as unknown as Array<Record<string, unknown>>,
  ),
};

describe("Ordens de Serviço (Conversão, Caixa Múltiplo e Trava de Sinal)", () => {
  it("converte Orçamento com telemetria real de almoxarifado, SVG pinça, roteiro e lançamentos 50%+50%", () => {
    const orcamentos = buildDefaultOrcamentosSeed({
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    });
    const folderOrc = orcamentos.find((o) => o.numeroSequencial === 1001)!;

    const os = buildOrdemServicoFromOrcamento({
      orcamento: folderOrc,
      itemIndex: 0,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      nextSeq: 1090,
      marcarSinalPago: false,
    });

    expect(os.codigoExibicao).toBe("OS-1090");
    expect(os.orcamentoCodigo).toBe("001001.01");
    expect(os.cliente.telefoneEmpresa).toBeDefined();
    expect(os.cliente.telefoneSolicitante).toBeTruthy();
    expect(os.snapshotProducao.planos).toHaveLength(1);

    const plano = os.snapshotProducao.planos[0]!;
    expect(plano.folhasInteirasEstoque).toBeGreaterThan(0);
    expect(plano.folhasBrutasMaquina).toBeGreaterThan(0);
    expect(plano.effectiveUp).toBeGreaterThan(0);
    expect(plano.instrucaoAlmoxarifado).toContain("Retirar");
    expect(os.snapshotProducao.roteiro.length).toBeGreaterThanOrEqual(2);
    expect(os.checklist).toHaveLength(5);

    expect(os.pagamentos).toHaveLength(2);
    expect(os.bloquearProducaoSemSinal).toBe(true);
    expect(os.pagamentos[0]!.valorBruto + os.pagamentos[1]!.valorBruto).toBeCloseTo(
      os.valorTotal,
      2,
    );
  });

  it("calcula Acerto Financeiro com múltiplos pagamentos (PIX pago + Cartão 3x pendente/pago e taxa absorvida vs repassada)", () => {
    const finParcial = computeOsFinanceiro({
      valorTotal: 1800,
      valorEntradaPrevisto: 900,
      condicaoPagamento: "sinal_50_50",
      formaPagamentoPrevista: "Pix",
      pagamentos: [
        {
          id: "p1",
          ordem: 1,
          descricao: "Sinal 50% — PIX",
          formaPagamento: "Pix",
          parcelas: 1,
          valorBruto: 900,
          taxaPct: 0,
          taxaRepassada: false,
          valorLiquido: 900,
          status: "pago",
          criadoEm: "2026-11-28T10:00:00Z",
        },
        {
          id: "p2",
          ordem: 2,
          descricao: "Saldo — Crédito 3×",
          formaPagamento: "CartaoCredito",
          parcelas: 3,
          valorBruto: 900,
          taxaPct: 5.99,
          taxaRepassada: false,
          valorLiquido: 846.09,
          status: "pendente",
          criadoEm: "2026-11-28T10:00:00Z",
        },
      ],
    });

    expect(finParcial.totalPagoBruto).toBe(900);
    expect(finParcial.saldoRestante).toBe(900);
    expect(finParcial.situacao).toBe("sinal_pago");
    expect(finParcial.badgeLabel).toBe("Sinal 50%");

    const finQuitado = computeOsFinanceiro({
      valorTotal: 1800,
      valorEntradaPrevisto: 900,
      condicaoPagamento: "sinal_50_50",
      formaPagamentoPrevista: "Pix",
      pagamentos: [
        {
          id: "p1",
          ordem: 1,
          descricao: "Sinal 50% — PIX",
          formaPagamento: "Pix",
          parcelas: 1,
          valorBruto: 900,
          taxaPct: 0,
          taxaRepassada: false,
          valorLiquido: 900,
          status: "pago",
          criadoEm: "2026-11-28T10:00:00Z",
        },
        {
          id: "p2",
          ordem: 2,
          descricao: "Saldo — Crédito 3×",
          formaPagamento: "CartaoCredito",
          parcelas: 3,
          valorBruto: 900,
          taxaPct: 5.99,
          taxaRepassada: false,
          valorLiquido: 846.09,
          status: "pago",
          criadoEm: "2026-11-28T12:00:00Z",
        },
      ],
    });

    expect(finQuitado.totalPagoBruto).toBe(1800);
    expect(finQuitado.totalPagoLiquido).toBeCloseTo(1746.09, 2);
    expect(finQuitado.saldoRestante).toBe(0);
    expect(finQuitado.situacao).toBe("quitado");
    expect(finQuitado.badgeLabel).toBe("Quitado");
  });

  it("aplica trava opcional de sinal pago ao mover etapa para Pré-Impressão / Impressão", () => {
    const blocked = validateKanbanTransition({
      nextEtapa: "impressao_corte",
      bloquearProducaoSemSinal: true,
      totalPagoBruto: 0,
      valorTotal: 1500,
    });
    expect(blocked.allowed).toBe(false);

    const allowedWithProof = validateKanbanTransition({
      nextEtapa: "aprovacao_cliente",
      bloquearProducaoSemSinal: true,
      totalPagoBruto: 0,
      valorTotal: 1500,
    });
    expect(allowedWithProof.allowed).toBe(true);

    const allowedAfterPay = validateKanbanTransition({
      nextEtapa: "impressao_corte",
      bloquearProducaoSemSinal: true,
      totalPagoBruto: 750,
      valorTotal: 1500,
    });
    expect(allowedAfterPay.allowed).toBe(true);
  });

  it("persiste snapshot completo da Estrutura Metalon, roteiro de Serralheria e Banner 50mm na O.S.", () => {
    const orcamentos = buildDefaultOrcamentosSeed({
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    });
    const acmOrc = orcamentos.find((o) => o.itens[0]?.planos[0]?.metalonConfig?.enabled)!;
    expect(acmOrc).toBeDefined();

    const osMetalon = buildOrdemServicoFromOrcamento({
      orcamento: acmOrc,
      itemIndex: 0,
      nextSeq: 1087,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
    });

    const met = osMetalon.snapshotProducao.planos[0]!.estruturaMetalon;
    expect(met).not.toBeNull();
    expect(met!.totalBarrasEstoque).toBeGreaterThanOrEqual(2);
    expect(met!.barrasPlanoCorte.length).toBeGreaterThan(0);
    expect(osMetalon.snapshotProducao.roteiro.some((r) => r.etapa.includes("Serralheria"))).toBe(
      true,
    );

    const bannerOrc = orcamentos.find((o) => o.itens[0]?.tipoOrcamentoId?.endsWith("0505"))!;
    const osBanner = buildOrdemServicoFromOrcamento({
      orcamento: bannerOrc,
      itemIndex: 0,
      nextSeq: 1085,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
    });
    expect(osBanner.snapshotProducao.planos[0]!.sangriaMm).toBe(50);
  });

  it("gera O.S. multi-item com imposição real, folhas reais e separação completa por item", () => {
    const orcamentos = buildDefaultOrcamentosSeed({
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
    });
    const folderOrc = orcamentos.find((o) => o.numeroSequencial === 1001)!;
    const baseItem = folderOrc.itens[0]!;

    const item1 = {
      ...baseItem,
      id: "itm-menu-1",
      tituloServico: "Menus - Papel Telado",
      quantidade: 164,
      unidadeComercial: "Un",
      prazoDiasUteis: 2,
      planos: [
        {
          ...baseItem.planos[0]!,
          id: "pln-menu-1",
          nome: "Plano #1",
          larguraCm: 20,
          alturaCm: 10,
          cores: "4x0",
        },
      ],
    };

    const item2 = {
      ...baseItem,
      id: "itm-cartao-2",
      tituloServico: "Cartão",
      quantidade: 120,
      unidadeComercial: "Un",
      prazoDiasUteis: 1,
      planos: [
        {
          ...baseItem.planos[0]!,
          id: "pln-cartao-1",
          nome: "Plano #1",
          larguraCm: 5,
          alturaCm: 5,
          cores: "4x0",
        },
      ],
    };

    const multiOrc = {
      ...folderOrc,
      itens: [item1, item2],
    };

    const os = buildOrdemServicoFromOrcamento({
      orcamento: multiOrc,
      selectedItemIndexes: [0, 1],
      catalog,
      configFinanceira: DEFAULT_CONFIG_FINANCEIRA_COMPLETA,
      clientes: DEFAULT_CLIENTES_SEED,
      produtos: DEFAULT_PRODUTOS_SEED,
      nextSeq: 1099,
    });

    // Não deve somar 164 + 120 = 284 Un nem perder a lista separada de itens
    expect(os.quantidade).toBe(2);
    expect(os.unidadeComercial).toBe("Itens");
    expect(os.tipoOrcamentoNome).toBe("2 Itens");

    const itens = resolveOsItens({
      tituloServico: os.tituloServico,
      tipoOrcamentoNome: os.tipoOrcamentoNome,
      quantidade: os.quantidade,
      unidadeComercial: os.unidadeComercial,
      valorTotal: os.valorTotal,
      snapshotProducao: os.snapshotProducao,
    });
    expect(itens).toHaveLength(2);
    expect(itens[0]!.tituloServico).toBe("Menus - Papel Telado");
    expect(itens[0]!.quantidade).toBe(164);
    expect(itens[1]!.tituloServico).toBe("Cartão");
    expect(itens[1]!.quantidade).toBe(120);
    expect(itens[0]!.valorTotal + itens[1]!.valorTotal).toBeCloseTo(os.valorTotal, 2);

    // Imposição e folhas REAIS em ambos os itens (não pode zerar nem cair em 1x1)
    expect(os.snapshotProducao.planos).toHaveLength(2);
    const plMenu = os.snapshotProducao.planos[0]!;
    const plCartao = os.snapshotProducao.planos[1]!;
    expect(plMenu.itemId).toBe("itm-menu-1");
    expect(plMenu.numeroItem).toBe(1);
    expect(plMenu.effectiveUp).toBeGreaterThan(1);
    expect(plMenu.folhasBrutasMaquina).toBeGreaterThan(0);
    expect(plMenu.folhasInteirasEstoque).toBeGreaterThan(0);

    expect(plCartao.itemId).toBe("itm-cartao-2");
    expect(plCartao.numeroItem).toBe(2);
    expect(plCartao.effectiveUp).toBeGreaterThan(plMenu.effectiveUp);
    expect(plCartao.folhasBrutasMaquina).toBeGreaterThan(0);
    expect(plCartao.folhasInteirasEstoque).toBeGreaterThan(0);

    // Agrupamento de produção por item não mistura planos nem roteiro
    const { grupos, semItem } = groupOsProducaoPorItem({
      tituloServico: os.tituloServico,
      tipoOrcamentoNome: os.tipoOrcamentoNome,
      quantidade: os.quantidade,
      unidadeComercial: os.unidadeComercial,
      valorTotal: os.valorTotal,
      snapshotProducao: os.snapshotProducao,
    });
    expect(grupos).toHaveLength(2);
    expect(semItem.planos).toHaveLength(0);
    expect(semItem.roteiro).toHaveLength(0);
    expect(grupos[0]!.planos).toHaveLength(1);
    expect(grupos[0]!.planos[0]!.comercialWCm).toBe(20);
    expect(grupos[1]!.planos).toHaveLength(1);
    expect(grupos[1]!.planos[0]!.comercialWCm).toBe(5);
    expect(grupos[0]!.roteiro.every((r) => r.itemId === "itm-menu-1")).toBe(true);
    expect(grupos[1]!.roteiro.every((r) => r.itemId === "itm-cartao-2")).toBe(true);
  });
});
