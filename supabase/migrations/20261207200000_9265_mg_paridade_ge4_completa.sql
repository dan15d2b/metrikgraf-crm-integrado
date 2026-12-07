-- Paridade GE4 Completa: Funcionários RKW, Imobilizado RKW, Etapas/Materiais/Entregas de O.S.,
-- Contas Bancárias/Caixa e Plano de Contas Financeiro (idempotente).

-- ============================================================================
-- 1. RKW: CADASTRO DE FUNCIONÁRIOS COM RATEIO MULTI-CENTRO (RKW-Fu)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.mg_rkw_funcionarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  codigo text NOT NULL DEFAULT '',
  nome text NOT NULL,
  cargo text NOT NULL DEFAULT '',
  salario_bruto numeric(12,2) NOT NULL DEFAULT 0,
  encargos_clt_pct numeric(6,2) NOT NULL DEFAULT 32.20,
  vt_dia numeric(10,2) NOT NULL DEFAULT 11.00,
  vr_dia numeric(10,2) NOT NULL DEFAULT 26.00,
  dias_uteis_mes integer NOT NULL DEFAULT 22,
  beneficios_extras_mensal numeric(12,2) NOT NULL DEFAULT 0,
  cc1_id uuid REFERENCES public.mg_rkw_centros_custo(id) ON DELETE SET NULL,
  cc1_pct numeric(5,2) NOT NULL DEFAULT 100,
  cc2_id uuid REFERENCES public.mg_rkw_centros_custo(id) ON DELETE SET NULL,
  cc2_pct numeric(5,2) NOT NULL DEFAULT 0,
  cc3_id uuid REFERENCES public.mg_rkw_centros_custo(id) ON DELETE SET NULL,
  cc3_pct numeric(5,2) NOT NULL DEFAULT 0,
  data_admissao date,
  observacoes text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_rkw_funcionarios_org
  ON public.mg_rkw_funcionarios(organization_id, ativo);

-- ============================================================================
-- 2. RKW: CADASTRO DE IMOBILIZADO / DEPRECIAÇÃO (RKW-Imob)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.mg_rkw_imobilizado (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  codigo text NOT NULL DEFAULT '',
  nome text NOT NULL,
  categoria text NOT NULL DEFAULT 'equipamento',
  centro_custo_id uuid REFERENCES public.mg_rkw_centros_custo(id) ON DELETE SET NULL,
  maquina_id uuid REFERENCES public.mg_maquinas(id) ON DELETE SET NULL,
  valor_reposicao numeric(14,2) NOT NULL DEFAULT 0,
  vida_util_meses integer NOT NULL DEFAULT 60,
  valor_residual numeric(14,2) NOT NULL DEFAULT 0,
  depreciacao_mensal numeric(12,2) NOT NULL DEFAULT 0,
  data_aquisicao date,
  observacoes text NOT NULL DEFAULT '',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_rkw_imobilizado_org
  ON public.mg_rkw_imobilizado(organization_id, ativo);

-- ============================================================================
-- 3. O.S. COMPLETA: ETAPAS (OS-2Et), MATERIAIS (OS-3Mat), ENTREGAS (OS-4BxPe)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.mg_os_etapas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  os_id uuid NOT NULL REFERENCES public.mg_ordens_servico(id) ON DELETE CASCADE,
  ordem integer NOT NULL DEFAULT 1,
  nome_etapa text NOT NULL,
  setor text NOT NULL DEFAULT 'Producao',
  maquina_nome text NOT NULL DEFAULT '',
  operador_nome text NOT NULL DEFAULT '',
  tempo_previsto_min numeric(10,2) NOT NULL DEFAULT 0,
  tempo_realizado_min numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente',
  iniciado_em timestamptz,
  concluido_em timestamptz,
  observacoes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_os_etapas_os
  ON public.mg_os_etapas(organization_id, os_id, ordem);

CREATE TABLE IF NOT EXISTS public.mg_os_materiais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  os_id uuid NOT NULL REFERENCES public.mg_ordens_servico(id) ON DELETE CASCADE,
  substrato_id uuid REFERENCES public.mg_substratos(id) ON DELETE SET NULL,
  descricao text NOT NULL,
  unidade text NOT NULL DEFAULT 'un',
  qtd_prevista numeric(12,3) NOT NULL DEFAULT 0,
  qtd_consumida numeric(12,3) NOT NULL DEFAULT 0,
  custo_unitario numeric(12,4) NOT NULL DEFAULT 0,
  custo_total numeric(12,2) NOT NULL DEFAULT 0,
  baixado boolean NOT NULL DEFAULT false,
  observacoes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_os_materiais_os
  ON public.mg_os_materiais(organization_id, os_id);

CREATE TABLE IF NOT EXISTS public.mg_os_entregas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  os_id uuid NOT NULL REFERENCES public.mg_ordens_servico(id) ON DELETE CASCADE,
  quantidade_entregue numeric(12,2) NOT NULL DEFAULT 0,
  data_entrega timestamptz NOT NULL DEFAULT now(),
  recebedor_nome text NOT NULL DEFAULT '',
  documento_protocolo text NOT NULL DEFAULT '',
  observacoes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_os_entregas_os
  ON public.mg_os_entregas(organization_id, os_id, data_entrega DESC);

-- ============================================================================
-- 4. FINANCEIRO: CONTAS / CAIXA (FIN-CC) E PLANO DE CONTAS (FIN-PC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.mg_financeiro_contas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  codigo text NOT NULL DEFAULT '',
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'conta_corrente',
  banco_codigo text NOT NULL DEFAULT '',
  banco_nome text NOT NULL DEFAULT '',
  agencia text NOT NULL DEFAULT '',
  conta_numero text NOT NULL DEFAULT '',
  saldo_inicial numeric(14,2) NOT NULL DEFAULT 0,
  saldo_atual numeric(14,2) NOT NULL DEFAULT 0,
  padrao boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_financeiro_contas_org
  ON public.mg_financeiro_contas(organization_id, ativo);

CREATE TABLE IF NOT EXISTS public.mg_financeiro_plano_contas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  codigo text NOT NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'despesa_fixa',
  grupo text NOT NULL DEFAULT 'Geral',
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mg_financeiro_plano_contas_org
  ON public.mg_financeiro_plano_contas(organization_id, codigo);

ALTER TABLE public.mg_financeiro_lancamentos
  ADD COLUMN IF NOT EXISTS conta_id uuid REFERENCES public.mg_financeiro_contas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS plano_conta_id uuid REFERENCES public.mg_financeiro_plano_contas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS conciliado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS conciliado_em timestamptz;
