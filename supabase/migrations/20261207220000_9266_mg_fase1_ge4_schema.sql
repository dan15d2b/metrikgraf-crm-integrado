-- Fase 1 GE4 Completo: colunas para Condições de Pagamento (PAGTO -> FIN %),
-- Comissão, Quantidade de O.S., Prazo textual e rastreio de código legado GE4.

ALTER TABLE public.mg_config_financeira
  ADD COLUMN IF NOT EXISTS comissao_padrao_pct numeric(6,2) NOT NULL DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS condicoes_pagamento_json jsonb NOT NULL DEFAULT '[
    {"id":"pix","nome":"À vista / PIX","forma_pagamento":"Pix","parcelas":1,"taxa_fin_pct":0.00,"padrao":true},
    {"id":"dinheiro","nome":"Dinheiro","forma_pagamento":"Dinheiro","parcelas":1,"taxa_fin_pct":0.00,"padrao":false},
    {"id":"debito","nome":"Cartão Débito","forma_pagamento":"Debito","parcelas":1,"taxa_fin_pct":1.49,"padrao":false},
    {"id":"boleto_30","nome":"Boleto 30 dias","forma_pagamento":"Boleto","parcelas":1,"taxa_fin_pct":2.00,"padrao":false},
    {"id":"credito_1x","nome":"Cartão Crédito 1x","forma_pagamento":"Credito","parcelas":1,"taxa_fin_pct":3.19,"padrao":false},
    {"id":"credito_2x","nome":"Cartão Crédito 2x","forma_pagamento":"Credito","parcelas":2,"taxa_fin_pct":4.59,"padrao":false},
    {"id":"credito_3x","nome":"Cartão Crédito 3x","forma_pagamento":"Credito","parcelas":3,"taxa_fin_pct":5.99,"padrao":false},
    {"id":"credito_6x","nome":"Cartão Crédito 6x","forma_pagamento":"Credito","parcelas":6,"taxa_fin_pct":10.19,"padrao":false},
    {"id":"faturado_30_60","nome":"Faturado 30/60 dias","forma_pagamento":"Faturado","parcelas":2,"taxa_fin_pct":4.00,"padrao":false}
  ]'::jsonb;

ALTER TABLE public.mg_orcamentos
  ADD COLUMN IF NOT EXISTS comissao_pct numeric(6,2) NOT NULL DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS quantidade_os integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS prazo_entrega_texto text NOT NULL DEFAULT 'Entrega a combinar',
  ADD COLUMN IF NOT EXISTS origem_legado_codigo text;

CREATE INDEX IF NOT EXISTS idx_mg_orcamentos_legado
  ON public.mg_orcamentos (organization_id, origem_legado_codigo)
  WHERE origem_legado_codigo IS NOT NULL;

ALTER TABLE public.mg_ordens_servico
  ADD COLUMN IF NOT EXISTS origem_legado_codigo text;

CREATE INDEX IF NOT EXISTS idx_mg_os_legado
  ON public.mg_ordens_servico (organization_id, origem_legado_codigo)
  WHERE origem_legado_codigo IS NOT NULL;
