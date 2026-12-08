-- Bloco A: Configurações Gerais da Gráfica (paridade GE4: GE-CFG.ZDF)
-- Empresa & Fiscal, Orçamento & Modelos de Proposta 1/2/3, Feriados & Prazos, O.S./Estoque/Financeiro Padrão.

ALTER TABLE public.mg_config_financeira
  ADD COLUMN IF NOT EXISTS empresa_grafica_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS orcamento_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS feriados_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS os_estoque_fin_config_json JSONB NOT NULL DEFAULT '{}'::jsonb;
