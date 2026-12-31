import type { FinishRecord, MachineRecord, SubstrateRecord } from "@/lib/metrikgraf/cadastros/defaults";
import type {
  EmpresaGraficaConfig,
  FeriadoConfig,
  OrcamentoGeralConfig,
  OsEstoqueFinConfig,
} from "@/lib/metrikgraf/config-geral/defaults";
import {
  buildSubstrateProfileGroups,
  findProfileForSubstrateCode,
} from "@/lib/metrikgraf/catalog/substrateVariations";
import { isTipoTerceirizacao } from "@/lib/metrikgraf/orcamentos/cvRules";
import type { ClienteRecord, ConfigFinanceiraResumo, ProdutoTemplateRecord } from "@/lib/metrikgraf/comercial/defaults";
import type { SemaforoMargem } from "@/lib/metrikgraf/engine";
import { getGe4FinishSpec } from "@/lib/metrikgraf/ge4/ge4CatalogHelper";
import { calcularOrcamentoCompleto } from "@/lib/metrikgraf/orcamentos/calculator";
import {
  filtrarMaquinasCompativeis,
  filtrarSubstratosCompativeis,
  resolverMotorOrcamento,
} from "@/lib/metrikgraf/orcamentos/compatibilidade";
import type {
  ClienteSnapshot,
  CondicaoPagamentoTipo,
  FormaPagamentoOrcamento,
  OrcamentoAcabamentoDraft,
  OrcamentoItemDraft,
  OrcamentoPayload,
  OrcamentoPlanoDraft,
  OrcamentoStatus,
} from "@/lib/metrikgraf/validators/orcamentos";

export interface TenantEmpresaInfo {
  id: string;
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual: string;
  telefoneWhatsapp: string;
  email?: string | null;
  enderecoCompleto: string;
  logoUrl: string | null;
}

export interface CondicaoPagamentoConfig {
  id: string;
  nome: string;
  forma_pagamento: string;
  parcelas: number;
  taxa_fin_pct: number;
  padrao?: boolean;
}

export interface ConfigFinanceiraCompleta extends ConfigFinanceiraResumo {
  taxa_dinheiro_pct: number;
  taxa_debito_pct: number;
  taxas_credito_parcelas_json: Record<number, number>;
  custo_hora_homem_padrao: number;
  comissao_padrao_pct?: number;
  condicoes_pagamento_json?: CondicaoPagamentoConfig[];
  empresa_grafica_json?: EmpresaGraficaConfig;
  orcamento_config_json?: OrcamentoGeralConfig;
  feriados_json?: FeriadoConfig[];
  os_estoque_fin_config_json?: OsEstoqueFinConfig;
}

export interface OrcamentoRecord extends OrcamentoPayload {
  id: string;
  numeroSequencial: number;
  revisao: number;
  codigoExibicao: string;
  semaforoMargem?: SemaforoMargem;
  enviadoWhatsappEm?: string | null;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  isNew?: boolean;
}

export const DEFAULT_TENANT_EMPRESA: TenantEmpresaInfo = {
  id: "11111111-1111-4111-8111-111111111111",
  nomeFantasia: "MetrikGraf Gráfica & Comunicação Visual",
  razaoSocial: "MetrikGraf Indústria Gráfica e Comunicação Visual Ltda",
  cnpj: "00.000.000/0001-00",
  inscricaoEstadual: "ISENTO",
  telefoneWhatsapp: "(61) 99999-0000",
  enderecoCompleto: "SCLN 205 Bloco A — Asa Norte, Brasília/DF • CEP 70843-510",
  logoUrl: null,
};

export const DEFAULT_CONFIG_FINANCEIRA_COMPLETA: ConfigFinanceiraCompleta = {
  margem_lucro_padrao_pct: 30,
  margem_minima_alerta_pct: 20,
  impostos_padrao_pct: 11.8,
  comissao_padrao_pct: 1,
  taxa_pix_pct: 0,
  taxa_dinheiro_pct: 0,
  taxa_debito_pct: 1.49,
  custo_hora_homem_padrao: 0,
  condicoes_pagamento_json: [
    { id: "pix", nome: "À vista / PIX", forma_pagamento: "Pix", parcelas: 1, taxa_fin_pct: 0, padrao: true },
    { id: "dinheiro", nome: "Dinheiro", forma_pagamento: "Dinheiro", parcelas: 1, taxa_fin_pct: 0 },
    { id: "debito", nome: "Cartão Débito", forma_pagamento: "Debito", parcelas: 1, taxa_fin_pct: 1.49 },
    { id: "boleto_30", nome: "Boleto 30 dias", forma_pagamento: "Boleto", parcelas: 1, taxa_fin_pct: 2.0 },
    { id: "credito_1x", nome: "Cartão Crédito 1x", forma_pagamento: "Credito", parcelas: 1, taxa_fin_pct: 3.19 },
    { id: "credito_2x", nome: "Cartão Crédito 2x", forma_pagamento: "Credito", parcelas: 2, taxa_fin_pct: 4.59 },
    { id: "credito_3x", nome: "Cartão Crédito 3x", forma_pagamento: "Credito", parcelas: 3, taxa_fin_pct: 5.99 },
    { id: "credito_6x", nome: "Cartão Crédito 6x", forma_pagamento: "Credito", parcelas: 6, taxa_fin_pct: 10.19 },
    { id: "faturado_30_60", nome: "Faturado 30/60 dias", forma_pagamento: "Faturado", parcelas: 2, taxa_fin_pct: 4.0 },
  ],
  taxas_credito_parcelas_json: {
    1: 3.19,
    2: 4.59,
    3: 5.99,
    4: 7.39,
    5: 8.79,
    6: 10.19,
    7: 11.2,
    8: 12.1,
    9: 13.0,
    10: 13.8,
    11: 14.35,
    12: 14.9,
  },
};

export const STATUS_ORCAMENTO_META: Record<
  OrcamentoStatus,
  { label: string; bg: string; color: string }
> = {
  rascunho: {
    label: "Rascunho",
    bg: "var(--crm-surface-muted)",
    color: "var(--crm-text-muted)",
  },
  enviado: {
    label: "Enviado",
    bg: "var(--crm-accent-soft)",
    color: "var(--crm-accent)",
  },
  aprovado: {
    label: "Aprovado",
    bg: "var(--crm-accent)",
    color: "var(--crm-accent-fg)",
  },
  recusado: {
    label: "Recusado",
    bg: "var(--crm-coral-soft)",
    color: "var(--crm-coral-fg)",
  },
  convertido_os: {
    label: "Convertido O.S.",
    bg: "var(--crm-amber-soft)",
    color: "var(--crm-amber-fg)",
  },
};

export const FORMAS_PAGAMENTO_OPTIONS: Array<{
  id: FormaPagamentoOrcamento;
  label: string;
  desc: string;
}> = [
  { id: "Pix", label: "PIX", desc: "Transferência instantânea" },
  { id: "Dinheiro", label: "Dinheiro", desc: "Pagamento na loja" },
  { id: "CartaoDebito", label: "Débito", desc: "Aprovação imediata" },
  { id: "CartaoCredito", label: "Crédito", desc: "1× a 12× operadora" },
  { id: "BoletoPJ", label: "Boleto / Faturado", desc: "Cobrança faturada" },
];

export const CONDICAO_PAGAMENTO_OPTIONS: Array<{
  id: CondicaoPagamentoTipo;
  label: string;
  shortLabel: string;
}> = [
  { id: "a_vista", label: "À Vista (100% Integral)", shortLabel: "À Vista" },
  { id: "sinal_50_50", label: "50% Entrada + 50% Entrega", shortLabel: "50% + 50%" },
  { id: "faturado", label: "Faturado (Sem entrada)", shortLabel: "Faturado" },
  { id: "entrada_personalizada", label: "Entrada Personalizada (%)", shortLabel: "Entrada %" },
  { id: "parcelado", label: "Parcelado (Cartão)", shortLabel: "Parcelado" },
];

export function formatCondicaoPagamentoTexto(params: {
  formaPagamento: FormaPagamentoOrcamento;
  condicaoPagamento: CondicaoPagamentoTipo;
  entradaPct?: number;
  prazoFaturamentoDias?: number;
  parcelasCredito?: number;
}): string {
  const formaLabel =
    params.formaPagamento === "Pix"
      ? "PIX"
      : params.formaPagamento === "Dinheiro"
        ? "Dinheiro"
        : params.formaPagamento === "CartaoDebito"
          ? "Cartão de Débito"
          : params.formaPagamento === "CartaoCredito"
            ? "Cartão de Crédito"
            : params.formaPagamento === "Transferencia"
              ? "Transferência / TED"
              : params.formaPagamento === "NaRetirada"
                ? "Pago na Retirada"
                : "Boleto Bancário";

  if (params.condicaoPagamento === "faturado") {
    const dias = Math.max(1, params.prazoFaturamentoDias ?? 30);
    return `${formaLabel} — Faturado ${dias} dias (sem entrada)`;
  }
  if (params.condicaoPagamento === "sinal_50_50") {
    return `${formaLabel} — 50% entrada + 50% na entrega`;
  }
  if (params.condicaoPagamento === "entrada_personalizada") {
    const ent = Math.max(0, Math.min(100, params.entradaPct ?? 30));
    const saldo = Math.max(0, 100 - ent);
    return `${formaLabel} — ${ent}% entrada + ${saldo}% na entrega`;
  }
  if (params.condicaoPagamento === "parcelado" || params.formaPagamento === "CartaoCredito") {
    const p = Math.max(1, params.parcelasCredito ?? 1);
    return `${formaLabel} em ${p}×`;
  }
  return `${formaLabel} — À Vista (100%)`;
}

export function formatCodigoOrcamento(numeroSeq: number, revisao: number): string {
  const numStr = String(Math.max(1, Math.trunc(numeroSeq))).padStart(6, "0");
  const revStr = String(Math.max(1, Math.trunc(revisao))).padStart(2, "0");
  return `${numStr}.${revStr}`;
}

export function clientRecordToSnapshot(cli: ClienteRecord): ClienteSnapshot {
  const email = (cli as { email?: string | null }).email ?? null;
  return {
    clienteId: cli.id,
    tipoPessoa: cli.tipo_pessoa,
    grupoCliente: cli.grupo_cliente,
    nomeRazao: cli.nome_razao,
    nomeFantasia: cli.nome_fantasia ?? null,
    cpfCnpj: cli.cpf_cnpj ?? null,
    inscricaoEstadual: cli.inscricao_estadual ?? null,
    inscricaoMunicipal: cli.inscricao_municipal ?? null,
    telefoneEmpresa: cli.telefone_empresa ?? null,
    solicitanteNome: cli.solicitante_nome ?? cli.nome_razao,
    telefoneSolicitante: cli.telefone_solicitante,
    email,
    enderecoCompleto: cli.endereco_completo ?? null,
  };
}

/**
 * Em orçamentos multi-plano com "Capa" (ex.: Livro/Revista/Catálogo),
 * acabamentos de superfície típicos de capa (BOPP, Laminação, Verniz, Hot Stamping, Relevo)
 * apontam automaticamente para o plano Capa, evitando laminar o miolo inteiro por engano.
 */
export function inferDefaultPlanoForAcabamento(
  acab: { acabamentoCodigo?: string | null; nome: string },
  planos: Array<{ id: string; nome: string }>,
): { planoId?: string | null; planoIds?: string[] } {
  if (planos.length < 2) return {};
  const capaPlano = planos.find((p) => p.nome.toLowerCase().includes("capa"));
  if (!capaPlano) return {};
  const sig = `${acab.acabamentoCodigo ?? ""} ${acab.nome}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const isCapaFinish =
    /\b(BOPP|BOPPBRIN|BOPPFOIN|PLAST|VERNIZ|UVLOC|HOTST|RELEVO|CLICHE)\b/.test(sig) ||
    sig.includes("BOPP") ||
    sig.includes("LAMINA");
  if (!isCapaFinish) return {};
  return { planoId: capaPlano.id, planoIds: [capaPlano.id] };
}

export function createFinishDraftFromCadastro(
  finish: FinishRecord,
  machines: MachineRecord[]
): OrcamentoAcabamentoDraft {
  const linked = finish.maquina_id ? machines.find((m) => m.id === finish.maquina_id) : undefined;
  const code = finish.preset_origem_codigo || finish.id;
  const ge4Spec = getGe4FinishSpec(code);
  const paramsJson = (finish.parametros_json ?? {}) as Record<string, unknown>;
  const parspd = Array.isArray(paramsJson.ge4_parspd)
    ? (paramsJson.ge4_parspd as unknown[]).map(String)
    : (ge4Spec?.parspd ?? []);
  const parsePar = (idx: number): number | undefined => {
    const raw = parspd[idx];
    if (raw === undefined || raw === "") return undefined;
    const n = Number(String(raw).replace(",", "."));
    return Number.isFinite(n) ? n : undefined;
  };
  const isGuilhot =
    code.toUpperCase() === "GE-372-GUILHOT" ||
    code.toUpperCase() === "GUILHOT" ||
    finish.nome.toLowerCase().startsWith("guilhotina");

  return {
    id: `acb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    acabamentoCodigo: code,
    nome: finish.nome,
    categoria: finish.categoria,
    unidadeCalculo: finish.unidade_calculo,
    checked: true,
    custoInsumoAuto: finish.custo_insumo_unitario,
    custoHoraRkwAuto: linked ? linked.custo_hora_rkw_efetivo : finish.custo_hora_rkw,
    tempoSetupMinAuto: finish.tempo_setup_min,
    velocidadeHoraAuto: finish.velocidade_hora,
    exigeOperador: finish.exige_operador ?? true,
    tempoSetupMinOverride: null,
    velocidadeHoraOverride: null,
    custoManualOverride: null,
    fornecedorObs: "",
    par1: parsePar(0),
    par2: parsePar(1),
    par3: parsePar(2),
    par4: parsePar(3),
    cem1: ge4Spec?.calcauto?.[0] ?? (isGuilhot ? true : undefined),
    cem2: ge4Spec?.calcauto?.[1] ?? (isGuilhot ? true : undefined),
    cem3: ge4Spec?.calcauto?.[2] ?? undefined,
    incluirCorteEntrada: isGuilhot ? true : undefined,
    incluirRefileFinal: isGuilhot ? true : undefined,
  };
}

export function createInstalacaoFinishDraft(): OrcamentoAcabamentoDraft {
  return {
    id: `acb-inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    acabamentoCodigo: null,
    nome: "Instalação em Campo / Equipe Técnica",
    categoria: "instalacao_cv",
    unidadeCalculo: "hora",
    checked: true,
    custoInsumoAuto: 0,
    custoHoraRkwAuto: 0,
    tempoSetupMinAuto: 30,
    velocidadeHoraAuto: 1,
    exigeOperador: true,
    tempoSetupMinOverride: null,
    velocidadeHoraOverride: null,
    custoManualOverride: null,
    fornecedorObs: "",
  };
}

export function createBlankPlanoOrcamento(
  patch?: Partial<OrcamentoPlanoDraft>
): OrcamentoPlanoDraft {
  return {
    id: `pln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nome: "Plano #1",
    substratoPerfilKey: null,
    substratoEspecificacao: null,
    substratoFormatoModo: "auto_melhor",
    substratoCodigo: null,
    substratoNome: null,
    maquinaCodigo: null,
    maquinaNome: null,
    larguraCm: 21,
    alturaCm: 29.7,
    paginasOuVias: 1,
    ehPaginado: false,
    cores: "4x4",
    densidade: "Media",
    cutMode: "auto",
    manualCutParts: 4,
    manualCutWCm: 33,
    manualCutHCm: 48,
    rotatedManual: false,
    montagemManualOverride: null,
    horasMaquinaOverride: null,
    custoUnitarioSubstratoOverride: null,
    custoHoraRkwOverride: null,
    perfilVelocidadeId: null,
    perfilVelocidadeLabel: null,
    velocidadeNominalOverride: null,
    tempoAcertoMinOverride: null,
    bannerConfig: patch?.bannerConfig,
    lonaIlhosConfig: patch?.lonaIlhosConfig,
    fitaDuplaFaceConfig: patch?.fitaDuplaFaceConfig,
    adesivoConfig: patch?.adesivoConfig,
    editorialConfig: patch?.editorialConfig,
    ...patch,
  };
}

export const TIPO_TERCEIRIZACAO_FALLBACK_ID = "__terceirizado__";

export function createOrcamentoItemFromProduto(
  produto: ProdutoTemplateRecord | null,
  catalog: {
    machines: MachineRecord[];
    substrates: SubstrateRecord[];
    finishes: FinishRecord[];
  },
  ordem = 1,
  options?: { prefillMedidaEMaquina?: boolean },
): OrcamentoItemDraft {
  const prefillMedidaEMaquina = options?.prefillMedidaEMaquina ?? true;
  if (!produto) {
    return {
      id: `itm-${Date.now()}-${ordem}-${Math.random().toString(36).slice(2, 5)}`,
      tipoOrcamentoId: null,
      tipoOrcamentoNome: "",
      tituloServico: "",
      quantidade: 0,
      unidadeComercial: "Un",
      prazoDiasUteis: 4,
      sangriaMm: 0,
      travaFibra: false,
      margemTipoPct: null,
      impostosTipoPct: null,
      planos: [
        createBlankPlanoOrcamento({
          nome: "Plano #1",
          larguraCm: 0,
          alturaCm: 0,
          paginasOuVias: 1,
          ehPaginado: false,
          cores: "4x0",
          substratoPerfilKey: null,
          substratoEspecificacao: null,
          substratoFormatoModo: "auto_melhor",
          substratoCodigo: null,
          substratoNome: null,
          maquinaCodigo: null,
          maquinaNome: null,
          densidadeModoId: null,
        }),
      ],
      acabamentos: [],
      insumosAvulsos: [],
      instalacao: {
        ativo: false,
        equipeDescricao: "Equipe Técnica em Campo",
        horasCampo: 0,
        valorHoraEquipe: 145,
        deslocamentoKm: 0,
        valorKm: 2.5,
        custoInfraEstrutura: 0,
        adicionalNoturnoShopping: false,
      },
      matriz: {
        ativo: false,
        descricao: "Faca Especial / Matriz CNC",
        reaproveitar: false,
        custoConfeccao: 180,
      },
      observacoesComerciais:
        "Prazo contado em dias úteis após aprovação final da arte e confirmação do sinal.",
      instrucoesTecnicasInternas: "",
    };
  }

  if (
    produto.id === TIPO_TERCEIRIZACAO_FALLBACK_ID ||
    isTipoTerceirizacao({
      tipoNome: produto.nome,
      tipoCategoria: produto.categoria,
      tipoSigla: produto.ge4_sigla,
      motorCalculo: produto.motor_calculo,
    })
  ) {
    return {
      id: `itm-${Date.now()}-${ordem}-${Math.random().toString(36).slice(2, 5)}`,
      tipoOrcamentoId: produto.id,
      tipoOrcamentoNome: produto.nome,
      tituloServico: "",
      quantidade: 1,
      unidadeComercial: produto.unidade_padrao || "Un",
      prazoDiasUteis: 4,
      sangriaMm: 0,
      travaFibra: false,
      margemTipoPct: produto.margem_padrao_pct ?? null,
      impostosTipoPct: produto.impostos_padrao_pct ?? null,
      ehTerceirizado: true,
      custoTerceirizado: 0,
      planos: [
        createBlankPlanoOrcamento({
          nome: "Plano #1",
          larguraCm: 0,
          alturaCm: 0,
          paginasOuVias: 1,
          ehPaginado: false,
          cores: "sem_impressao",
          substratoPerfilKey: null,
          substratoEspecificacao: null,
          substratoFormatoModo: "auto_melhor",
          substratoCodigo: null,
          substratoNome: null,
          maquinaCodigo: null,
          maquinaNome: null,
          densidadeModoId: null,
        }),
      ],
      acabamentos: [],
      insumosAvulsos: [],
      instalacao: {
        ativo: false,
        equipeDescricao: "Equipe Técnica em Campo",
        horasCampo: 0,
        valorHoraEquipe: 145,
        deslocamentoKm: 0,
        valorKm: 2.5,
        custoInfraEstrutura: 0,
        adicionalNoturnoShopping: false,
      },
      matriz: {
        ativo: false,
        descricao: "Faca Especial / Matriz CNC",
        reaproveitar: false,
        custoConfeccao: 180,
      },
      observacoesComerciais:
        "Prazo contado em dias úteis após aprovação final da arte e confirmação do sinal.",
      instrucoesTecnicasInternas: "",
    };
  }

  const planoTpl = produto.planos_padrao_json[0];
  const regraMotor = resolverMotorOrcamento({
    motorExplicito: (produto as unknown as { motor_calculo?: string } | null)?.motor_calculo ?? null,
    categoria: (produto as unknown as { categoria?: string } | null)?.categoria ?? null,
    nomeProduto: produto?.nome ?? null,
    tituloServico: planoTpl?.nome ?? null,
  });

  const isCartaoVisita = Boolean(
    produto?.ge4_sigla?.toUpperCase() === "CARTAOVISI" ||
      produto?.nome?.toLowerCase().includes("cartão de visita") ||
      produto?.nome?.toLowerCase().includes("cartao de visita"),
  );

  const substratosCompativeis = filtrarSubstratosCompativeis(catalog.substrates, regraMotor);
  const subMatchDireto = planoTpl?.substrato_codigo
    ? catalog.substrates.find(
        (s) => s.preset_origem_codigo === planoTpl.substrato_codigo || s.id === planoTpl.substrato_codigo
      )
    : undefined;
  const subCartaoDefault = isCartaoVisita
    ? substratosCompativeis.find(
        (s) =>
          s.nome.toLowerCase().includes("couch") &&
          s.nome.toLowerCase().includes("brilho") &&
          Math.round(s.gramatura_g ?? 0) === 300,
      ) ??
      substratosCompativeis.find((s) => Math.round(s.gramatura_g ?? 0) === 300)
    : undefined;
  const subMatch =
    subMatchDireto && regraMotor.formatosSubstrato.includes(subMatchDireto.formato_tipo as "folha" | "bobina" | "chapa" | "barra")
      ? subMatchDireto
      : subCartaoDefault ?? substratosCompativeis[0] ?? subMatchDireto;

  const subGroups = buildSubstrateProfileGroups(catalog.substrates);
  const subCodeResolved = subMatch ? subMatch.preset_origem_codigo || subMatch.id : (planoTpl?.substrato_codigo ?? null);
  const profileMatch = findProfileForSubstrateCode(subGroups, subCodeResolved);

  const maquinasCompativeis = filtrarMaquinasCompativeis(
    catalog.machines,
    regraMotor,
    subMatch?.formato_tipo ?? null,
  );
  const maqMatchDireto = planoTpl?.maquina_codigo
    ? catalog.machines.find(
        (m) => m.preset_origem_codigo === planoTpl.maquina_codigo || m.id === planoTpl.maquina_codigo
      )
    : undefined;
  const maqVersantDefault = isCartaoVisita
    ? maquinasCompativeis.find((m) => m.nome.toLowerCase().includes("versant"))
    : undefined;
  const maqMatch =
    maqMatchDireto && maquinasCompativeis.some((m) => m.id === maqMatchDireto.id)
      ? maqMatchDireto
      : maqVersantDefault ?? maquinasCompativeis[0] ?? maqMatchDireto;

  const isChapa = subMatch?.formato_tipo === "chapa";
  const isAcm =
    isChapa &&
    (Boolean(subMatch?.regras_calculo_json?.permite_bandeja_acm) ||
      subMatch?.nome.toLowerCase().includes("acm"));

  const isBanner = Boolean(
    produto?.nome?.toLowerCase().includes("banner") ||
      planoTpl?.nome?.toLowerCase().includes("banner") ||
      (produto as unknown as { tipo_produto?: string })?.tipo_produto === "banner",
  );

  const isLonaIlhos = Boolean(
    !isBanner &&
      (produto?.nome?.toLowerCase().includes("lona") ||
        planoTpl?.nome?.toLowerCase().includes("lona") ||
        (produto as unknown as { tipo_produto?: string })?.tipo_produto === "lona_ilhos"),
  );

  const isAdesivo = Boolean(
    produto?.nome?.toLowerCase().includes("adesivo") ||
      planoTpl?.nome?.toLowerCase().includes("adesivo") ||
      (produto as unknown as { tipo_produto?: string })?.tipo_produto === "adesivo",
  );

  const isEditorial = Boolean(
    produto?.nome?.toLowerCase().includes("livro") ||
      produto?.nome?.toLowerCase().includes("revista") ||
      produto?.nome?.toLowerCase().includes("catálogo") ||
      produto?.nome?.toLowerCase().includes("catalogo") ||
      produto?.nome?.toLowerCase().includes("apostila") ||
      planoTpl?.nome?.toLowerCase().includes("livro") ||
      (produto as unknown as { tipo_produto?: string })?.tipo_produto === "editorial",
  );

  const defaultLargura = planoTpl
    ? Math.max(1, Math.round((planoTpl.largura_mm / 10) * 100) / 100)
    : isCartaoVisita
      ? 9
      : isBanner
        ? 80
        : isLonaIlhos
          ? 200
          : isAdesivo
            ? 100
            : isEditorial
              ? 14.8
              : 21;

  const defaultAltura = planoTpl
    ? Math.max(1, Math.round((planoTpl.altura_mm / 10) * 100) / 100)
    : isCartaoVisita
      ? 5
      : isBanner
        ? 120
        : isLonaIlhos
          ? 100
          : isAdesivo
            ? 100
            : isEditorial
              ? 21
              : 29.7;

  const plano = createBlankPlanoOrcamento({
    nome: planoTpl?.nome || `Plano #${ordem}`,
    substratoPerfilKey: planoTpl?.substrato_perfil_key ?? profileMatch.group?.profileKey ?? null,
    substratoEspecificacao:
      planoTpl?.substrato_especificacao ?? profileMatch.candidate?.especificacao ?? null,
    substratoFormatoModo: planoTpl?.substrato_codigo?.includes("::") ? "especifico" : "auto_melhor",
    substratoCodigo: planoTpl?.substrato_codigo ?? subCodeResolved,
    substratoNome: subMatch?.nome ?? planoTpl?.substrato_nome ?? null,
    maquinaCodigo: prefillMedidaEMaquina
      ? (maqMatch ? maqMatch.preset_origem_codigo || maqMatch.id : (planoTpl?.maquina_codigo ?? null))
      : null,
    maquinaNome: prefillMedidaEMaquina
      ? (maqMatch?.nome ?? planoTpl?.maquina_nome ?? null)
      : null,
    densidadeModoId: prefillMedidaEMaquina ? (planoTpl?.densidade_modo_id ?? null) : null,
    larguraCm: prefillMedidaEMaquina ? defaultLargura : 0,
    alturaCm: prefillMedidaEMaquina ? defaultAltura : 0,
    paginasOuVias: planoTpl?.paginas ?? (isEditorial ? 64 : 1),
    ehPaginado: Boolean(produto?.exige_paginas || isEditorial || (planoTpl?.paginas ?? 1) > 1),
    numVias:
      produto?.exige_vias ||
      produto?.motor_calculo === "blocos" ||
      produto?.ge4_sigla?.toUpperCase() === "BLOCO"
        ? Math.max(1, produto?.num_vias_padrao ?? 2)
        : undefined,
    folhasPorBloco:
      produto?.exige_vias ||
      produto?.motor_calculo === "blocos" ||
      produto?.ge4_sigla?.toUpperCase() === "BLOCO"
        ? Math.max(1, produto?.folhas_por_bloco_padrao ?? 50)
        : undefined,
    paginasPorCaderno: Boolean(produto?.exige_paginas || isEditorial)
      ? Math.max(4, produto?.paginas_por_caderno ?? 16)
      : undefined,
    cores: prefillMedidaEMaquina ? (planoTpl?.cores || "4x4") : "",
    sobraAcabamentoConfig: produto?.sobra_acabamento_padrao
      ? { ...produto.sobra_acabamento_padrao }
      : isBanner
        ? {
            enabled: true,
            tipoSobra: "bolsa",
            modo: "cima_baixo",
            valorCm: 12,
            ladoUnico: "cima",
            cimaCm: 12,
            baixoCm: 12,
            esquerdaCm: 0,
            direitaCm: 0,
          }
        : isLonaIlhos
          ? {
              enabled: true,
              tipoSobra: "bainha",
              modo: "todos_4",
              valorCm: 5,
              ladoUnico: "cima",
              cimaCm: 5,
              baixoCm: 5,
              esquerdaCm: 5,
              direitaCm: 5,
            }
          : undefined,
    bobinaNestingConfig: produto?.bobina_nesting_padrao
      ? { ...produto.bobina_nesting_padrao }
      : undefined,
    corteChapaConfig: produto?.corte_chapa_padrao
      ? { ...produto.corte_chapa_padrao }
      : undefined,
    chapaModoCobranca: produto?.chapa_modo_cobranca_padrao ?? undefined,
    blocoCapaContracapaConfig: produto?.bloco_capa_contracapa_padrao
      ? { ...produto.bloco_capa_contracapa_padrao }
      : undefined,
    bannerConfig: produto?.banner_config
      ? { ...produto.banner_config }
      : isBanner
        ? {
            enabled: false,
            tipoBolsa: "cima_baixo",
            sobraBolsaCm: 12,
            incluirBastao: true,
            tipoBastao: "madeira",
            custoBastaoMetro: 1.2,
            incluirCordao: true,
            custoCordaoMetro: 0.4,
            incluirPonteiras: true,
            custoPonteiraPar: 0.8,
          }
        : undefined,
    lonaIlhosConfig: produto?.lona_ilhos_config
      ? { ...produto.lona_ilhos_config }
      : isLonaIlhos
        ? {
            enabled: false,
            reforcoBainha: true,
            sobraBainhaCm: 5,
            modoIlhos: "espacamento",
            espacamentoCm: 30,
            quantidadeManual: 4,
            custoIlhosUnitario: 0.08,
            incluirCordaoReforco: true,
            custoCordaoMetro: 0.4,
            incluirAbracadeiras: false,
            custoAbracadeiraUnitario: 0.15,
          }
        : undefined,
    adesivoConfig: produto?.adesivo_config
      ? { ...produto.adesivo_config }
      : isAdesivo
        ? {
            enabled: false,
            tipoCorte: "meio_corte_digital",
            laminacao: "sem_laminacao",
            custoLaminacaoM2: 8.5,
            depilacaoManual: false,
            custoDepilacaoM2: 6.0,
            mascaraTransferencia: false,
            custoMascaraM2: 9.0,
            instalacaoLocal: false,
            custoInstalacaoM2: 25.0,
          }
        : undefined,
    fitaDuplaFaceConfig: produto?.fita_dupla_face_config
      ? { ...produto.fita_dupla_face_config }
      : undefined,
    editorialConfig: produto?.editorial_config
      ? { ...produto.editorial_config }
      : isEditorial
        ? {
            enabled: false,
            tipoPublicacao: "livro",
            paginasMiolo: 80,
            papelMioloNome: "Papel Sulfite/Offset 75g",
            espessuraFolhaMm: 0.095,
            orelhasQtd: "2",
            larguraOrelhaCm: 7,
            tipoEncadernacao: "lombada_quadrada",
            laminacaoCapa: "bopp_fosco",
            vernizUvLocalizado: false,
            refileTrilateral: true,
            numDobras: 1,
            exigeVinco: false,
          }
        : undefined,
    chapaConfig: produto?.chapa_config
      ? { ...produto.chapa_config }
      : isChapa
        ? {
            tipoServico: isAcm ? "bandeja_acm" : "chapa_plana",
            fatiamentoModo: "automatico",
            colunasManuais: 1,
            linhasManuais: 1,
            dobraUniforme: true,
            dobraSuperiorCm: isAcm ? 3.5 : 0,
            dobraInferiorCm: isAcm ? 3.5 : 0,
            dobraEsquerdaCm: isAcm ? 3.5 : 0,
            dobraDireitaCm: isAcm ? 3.5 : 0,
            retornoDobraCm: 0,
            juntaDilatacaoCm: isAcm ? 1 : 0,
            profundidadeTotemCm: 25,
            facesTotem: 2,
            diametroFresaMm: 6,
            distanciaEntrePecasMm: 10,
            margemBordaChapaMm: 15,
          }
        : undefined,
    metalonConfig: produto?.metalon_config_padrao
      ? { ...produto.metalon_config_padrao }
      : isAcm || planoTpl?.aplicacao === "fachada"
        ? {
            enabled: planoTpl?.aplicacao === "fachada",
            perfilLarguraMm: 25,
            perfilAlturaMm: 25,
            profundidadeCm: 0,
            espacamentoVerticalMaxCm: 100,
            montantesOverride: null,
            custoPorBarra: 64,
            pesoPorMetroKg: 1.32,
            recuoPerimetralCm: 0,
          }
        : undefined,
  });

  const finishesMapByCode = new Map(
    catalog.finishes.map((f) => [f.preset_origem_codigo || f.id, f])
  );
  const finishesMapByName = new Map(
    catalog.finishes.map((f) => [f.nome.toLowerCase(), f])
  );

  const acabamentosBase: OrcamentoAcabamentoDraft[] = (produto?.acabamentos_comuns_json ?? []).map(
    (ac, idx) => {
      const ref =
        (ac.acabamento_codigo ? finishesMapByCode.get(ac.acabamento_codigo) : undefined) ??
        finishesMapByName.get(ac.nome.toLowerCase());
      if (ref) {
        return createFinishDraftFromCadastro(ref, catalog.machines);
      }
      return {
        id: `acb-${Date.now()}-${idx}`,
        acabamentoCodigo: ac.acabamento_codigo ?? null,
        nome: ac.nome,
        categoria: ac.tipo === "terceirizado" ? "terceirizado" : "personalizado",
        unidadeCalculo: ac.unidade_calculo || "unidade",
        checked: true,
        custoInsumoAuto: 0,
        custoHoraRkwAuto: 0,
        tempoSetupMinAuto: 0,
        velocidadeHoraAuto: 100,
        exigeOperador: true,
        tempoSetupMinOverride: null,
        velocidadeHoraOverride: null,
        custoManualOverride: ac.custo_manual > 0 ? ac.custo_manual : null,
        fornecedorObs: ac.fornecedor_obs ?? "",
      };
    }
  );

  // Se o tipo de orçamento GE4 define checklist com itens automáticos (acpdaut=true) e ainda não estiverem presentes, adiciona
  const acabamentos: OrcamentoAcabamentoDraft[] = [...acabamentosBase];
  if (acabamentos.length === 0 && Array.isArray(produto?.ge4_ac_checklist)) {
    for (const item of produto.ge4_ac_checklist) {
      if (!item.auto) continue;
      const ref =
        finishesMapByCode.get(item.codigo) ??
        catalog.finishes.find(
          (f) =>
            (f.preset_origem_codigo ?? "").toUpperCase().endsWith(`-${item.sigla.toUpperCase()}`) ||
            (f.preset_origem_codigo ?? "").toUpperCase() === item.sigla.toUpperCase(),
        );
      if (ref) {
        acabamentos.push(createFinishDraftFromCadastro(ref, catalog.machines));
      }
    }
  }

  const hasInstFinish = acabamentos.some((a) => a.categoria === "instalacao_cv");

  const extraPlanos: OrcamentoPlanoDraft[] = (produto?.planos_padrao_json ?? [])
    .slice(1)
    .map((extraTpl, eIdx) => {
      const eSubMatch = findProfileForSubstrateCode(subGroups, extraTpl.substrato_codigo);
      const eMaq = extraTpl.maquina_codigo
        ? catalog.machines.find(
            (m) => m.preset_origem_codigo === extraTpl.maquina_codigo || m.id === extraTpl.maquina_codigo,
          )
        : undefined;
      return createBlankPlanoOrcamento({
        nome: extraTpl.nome || `Plano #${eIdx + 2}`,
        substratoPerfilKey: extraTpl.substrato_perfil_key ?? eSubMatch.group?.profileKey ?? null,
        substratoEspecificacao:
          extraTpl.substrato_especificacao ?? eSubMatch.candidate?.especificacao ?? null,
        substratoFormatoModo: extraTpl.substrato_codigo?.includes("::") ? "especifico" : "auto_melhor",
        substratoCodigo: extraTpl.substrato_codigo ?? eSubMatch.candidate?.key ?? null,
        substratoNome: extraTpl.substrato_nome ?? eSubMatch.candidate?.substrate.nome ?? null,
        maquinaCodigo: eMaq ? eMaq.preset_origem_codigo || eMaq.id : (extraTpl.maquina_codigo ?? null),
        maquinaNome: eMaq?.nome ?? extraTpl.maquina_nome ?? null,
        densidadeModoId: extraTpl.densidade_modo_id ?? null,
        larguraCm: Math.max(0.5, Math.round((extraTpl.largura_mm / 10) * 100) / 100),
        alturaCm: Math.max(0.5, Math.round((extraTpl.altura_mm / 10) * 100) / 100),
        paginasOuVias: extraTpl.paginas ?? 1,
        ehPaginado: (extraTpl.paginas ?? 1) > 1,
        cores: extraTpl.cores || "4x0",
      });
    });

  const todosPlanos = [plano, ...extraPlanos];
  const acabamentosComPlano = acabamentos.map((ac) => {
    if (ac.planoId || (ac.planoIds && ac.planoIds.length > 0)) return ac;
    const inferred = inferDefaultPlanoForAcabamento(ac, todosPlanos);
    return inferred.planoId ? { ...ac, ...inferred } : ac;
  });

  return {
    id: `itm-${Date.now()}-${ordem}-${Math.random().toString(36).slice(2, 5)}`,
    tipoOrcamentoId: produto?.id ?? null,
    tipoOrcamentoNome: produto?.nome ?? "Serviço Personalizado",
    tituloServico: produto ? produto.nome : `Serviço Personalizado #${ordem}`,
    quantidade:
      planoTpl?.aplicacao === "fachada" || subMatch?.formato_tipo === "chapa"
        ? 1
        : planoTpl?.aplicacao === "comunicacao_visual"
          ? 2
          : 1000,
    unidadeComercial:
      produto?.unidade_padrao || (planoTpl?.aplicacao === "fachada" ? "Conj" : "Un"),
    prazoDiasUteis: planoTpl?.aplicacao === "fachada" ? 10 : 4,
    sangriaMm:
      produto?.ge4_sangr === "N"
        ? 0
        : (produto?.sangria_padrao_mm ?? (isCartaoVisita ? 0 : 3)),
    travaFibra: produto?.trava_fibra ?? false,
    margemTipoPct: produto?.margem_padrao_pct ?? null,
    impostosTipoPct: produto?.impostos_padrao_pct ?? null,
    planos: todosPlanos,
    acabamentos: acabamentosComPlano,
    insumosAvulsos: [],
    instalacao: {
      ativo: hasInstFinish,
      equipeDescricao: "Equipe Técnica em Campo",
      horasCampo: hasInstFinish ? 4 : 0,
      valorHoraEquipe: 145,
      deslocamentoKm: hasInstFinish ? 20 : 0,
      valorKm: 2.5,
      custoInfraEstrutura: 0,
      adicionalNoturnoShopping: false,
    },
    matriz: {
      ativo: false,
      descricao: "Faca Especial / Matriz CNC",
      reaproveitar: false,
      custoConfeccao: 180,
    },
    observacoesComerciais:
      "Prazo contado em dias úteis após aprovação final da arte e confirmação do sinal.",
    instrucoesTecnicasInternas: produto?.observacao_padrao_os || planoTpl?.observacoes || "",
  };
}

export function createBlankOrcamento(params: {
  nextNumeroSeq: number;
  cliente?: ClienteRecord | null;
  produto?: ProdutoTemplateRecord | null;
  vendedorNome?: string | null;
  catalog: {
    machines: MachineRecord[];
    substrates: SubstrateRecord[];
    finishes: FinishRecord[];
  };
}): OrcamentoRecord {
  const nowIso = new Date().toISOString();
  const numSeq = Math.max(1001, params.nextNumeroSeq);
  const cliente = params.cliente
    ? clientRecordToSnapshot(params.cliente)
    : {
        clienteId: null,
        tipoPessoa: "PJ" as const,
        grupoCliente: "empresa" as const,
        nomeRazao: "",
        nomeFantasia: null,
        cpfCnpj: null,
        inscricaoEstadual: null,
        inscricaoMunicipal: null,
        telefoneEmpresa: null,
        solicitanteNome: "",
        telefoneSolicitante: "",
        email: null,
        enderecoCompleto: null,
      };

  const firstItem = createOrcamentoItemFromProduto(params.produto ?? null, params.catalog, 1);

  return {
    id: `new-orc-${Date.now()}`,
    contactId: params.cliente?.id ?? null,
    leadId: null,
    conversationId: null,
    proposalId: null,
    numeroSequencial: numSeq,
    revisao: 1,
    codigoExibicao: formatCodigoOrcamento(numSeq, 1),
    status: "rascunho",
    validadeDias: 30,
    vendedorNome: params.vendedorNome?.trim() || "Atendimento Comercial",
    cliente,
    formaPagamento: "Pix",
    condicaoPagamento: "a_vista",
    entradaPct: 0,
    prazoFaturamentoDias: 30,
    parcelasCredito: 1,
    condicaoPagamentoTexto: "PIX — À Vista (100%)",
    margemOverridePct: null,
    impostosOverridePct: null,
    totalManualOverride: null,
    freteValor: 0,
    descontoTipo: "percent",
    descontoValor: 0,
    acrescimoValor: 0,
    orcamentoPara: "Cliente",
    arredondarPrecoGe4: true,
    tipoMapaRkw: "real",
    observacoesComerciais:
      "Início da produção condicionado à aprovação final da arte.",
    instrucoesTecnicasInternas: "",
    itens: [firstItem],
    custoTotalCalculado: 0,
    valorTotalCalculado: 0,
    lucroLiquidoCalculado: 0,
    overridesDetectados: [],
    incrementRevisao: false,
    ativo: true,
    criadoEm: nowIso,
    atualizadoEm: nowIso,
    isNew: true,
  };
}

export function buildDefaultOrcamentosSeed(params: {
  clientes: ClienteRecord[];
  produtos: ProdutoTemplateRecord[];
  catalog: {
    machines: MachineRecord[];
    substrates: SubstrateRecord[];
    finishes: FinishRecord[];
  };
  configFinanceira: ConfigFinanceiraCompleta;
}): OrcamentoRecord[] {
  const cliEmpresa = params.clientes[0];
  const cliGov = params.clientes[1] ?? params.clientes[0];
  const cliFinal = params.clientes[2] ?? params.clientes[0];

  const prodFolder = params.produtos[0];
  const prodLona = params.produtos[4] ?? params.produtos[0];
  const prodFachada = params.produtos[7] ?? params.produtos[0];

  const makeSeeded = (
    id: string,
    numeroSeq: number,
    status: OrcamentoStatus,
    cliente: ClienteRecord | undefined,
    produto: ProdutoTemplateRecord | undefined,
    customizeItem?: (it: OrcamentoItemDraft) => OrcamentoItemDraft,
    paymentPatch?: Partial<Pick<OrcamentoRecord, "formaPagamento" | "condicaoPagamento" | "entradaPct" | "prazoFaturamentoDias" | "condicaoPagamentoTexto">>
  ): OrcamentoRecord => {
    const base = createBlankOrcamento({
      nextNumeroSeq: numeroSeq,
      cliente: cliente ?? null,
      produto: produto ?? null,
      catalog: params.catalog,
    });
    if (paymentPatch) {
      Object.assign(base, paymentPatch);
    }
    if (customizeItem) {
      base.itens = base.itens.map(customizeItem);
    }
    const calc = calcularOrcamentoCompleto(base, params.catalog, params.configFinanceira);
    return {
      ...base,
      id,
      status,
      custoTotalCalculado: calc.custoTotal,
      valorTotalCalculado: calc.valorFinalComTaxas,
      lucroLiquidoCalculado: calc.lucroLiquidoReal,
      isNew: false,
    };
  };

  return [
    makeSeeded(
      "00000000-0000-4000-8000-000000000701",
      1001,
      "enviado",
      cliEmpresa,
      prodFolder,
      (it) => ({
        ...it,
        tituloServico: "Folder Institucional A4 — 2 Dobras (4×4 Cores)",
        quantidade: 1000,
      }),
      {
        formaPagamento: "Pix",
        condicaoPagamento: "sinal_50_50",
        entradaPct: 50,
        condicaoPagamentoTexto: "PIX — 50% entrada + 50% na entrega",
      }
    ),
    makeSeeded(
      "00000000-0000-4000-8000-000000000702",
      1002,
      "aprovado",
      cliGov,
      prodFachada,
      (it) => ({
        ...it,
        tituloServico: "Fachada em Bandejas ACM 3mm + Estrutura Metalon (4,00×1,20m)",
        quantidade: 1,
      }),
      {
        formaPagamento: "BoletoPJ",
        condicaoPagamento: "faturado",
        entradaPct: 0,
        prazoFaturamentoDias: 30,
        condicaoPagamentoTexto: "Boleto Bancário — Faturado 30 dias (sem entrada)",
      }
    ),
    makeSeeded(
      "00000000-0000-4000-8000-000000000703",
      1003,
      "rascunho",
      cliFinal,
      prodLona,
      (it) => ({
        ...it,
        tituloServico: "Banner Promocional Lona 440g c/ Bainha & Ilhós",
        quantidade: 4,
      }),
      {
        formaPagamento: "Pix",
        condicaoPagamento: "a_vista",
        entradaPct: 0,
        condicaoPagamentoTexto: "PIX — À Vista (100%)",
      }
    ),
  ];
}
