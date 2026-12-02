-- manifest: Adiciona custo_hora_homem_padrao em mg_config_financeira, grupos/tipos_midia/perfis_velocidade/operador_tempo_integral em mg_maquinas e exige_operador em mg_acabamentos.

alter table public.mg_config_financeira
  add column if not exists custo_hora_homem_padrao numeric(12,2) not null default 35.00;

alter table public.mg_maquinas
  add column if not exists grupo_maquina text not null default 'impressao',
  add column if not exists tipos_midia_json jsonb not null default '[]'::jsonb,
  add column if not exists perfis_velocidade_json jsonb not null default '[]'::jsonb,
  add column if not exists operador_tempo_integral boolean not null default true;

alter table public.mg_acabamentos
  add column if not exists exige_operador boolean not null default true;

update public.mg_maquinas
set grupo_maquina = case
  when categoria in ('laminadora', 'guilhotina_dobradeira', 'acabamento_equip', 'corte_vinco_digital', 'corte_vinco_batida', 'acabamento_editorial', 'acabamento_enobrecimento', 'acabamento_embalagem', 'acabamento_cv', 'acabamento_textil') then 'acabamento'
  when categoria in ('router_cnc', 'router_laser', 'laser') then 'corte_cnc'
  else 'impressao'
end
where grupo_maquina = 'impressao';

notify pgrst, 'reload schema';
