-- ==============================================================================
-- Sincronização Idempotente de Substratos (Lonas 340g/440g/Toldo + Adesivos)
-- e Especialização de Tipos de Orçamento (Blocos / Revistas / Livros / Apostilas)
-- Org padrão VPS: 46380bfd-6e21-4fe8-8b87-3a875ceb7d3b
-- ==============================================================================

DO $$
DECLARE
  v_org_id uuid := '46380bfd-6e21-4fe8-8b87-3a875ceb7d3b';
  v_lona_widths jsonb := '[
    {"id":"w-090","larguraMm":900,"especificacao":"0.90m","formatoLabel":"900×50m"},
    {"id":"w-100","larguraMm":1000,"especificacao":"1.00m","formatoLabel":"1000×50m"},
    {"id":"w-106","larguraMm":1060,"especificacao":"1.06m","formatoLabel":"1060×50m"},
    {"id":"w-122","larguraMm":1220,"especificacao":"1.22m","formatoLabel":"1220×50m"},
    {"id":"w-137","larguraMm":1370,"especificacao":"1.37m","formatoLabel":"1370×50m"},
    {"id":"w-160","larguraMm":1600,"especificacao":"1.60m","formatoLabel":"1600×50m"},
    {"id":"w-200","larguraMm":2000,"especificacao":"2.00m","formatoLabel":"2000×50m"},
    {"id":"w-250","larguraMm":2500,"especificacao":"2.50m","formatoLabel":"2500×50m"},
    {"id":"w-280","larguraMm":2800,"especificacao":"2.80m","formatoLabel":"2800×50m"},
    {"id":"w-320","larguraMm":3200,"especificacao":"3.20m","formatoLabel":"3200×50m"}
  ]'::jsonb;

  v_adesivo_widths jsonb := '[
    {"id":"w-100","larguraMm":1000,"especificacao":"1.00m","formatoLabel":"1000×50m"},
    {"id":"w-106","larguraMm":1060,"especificacao":"1.06m","formatoLabel":"1060×50m"},
    {"id":"w-122","larguraMm":1220,"especificacao":"1.22m","formatoLabel":"1220×50m"},
    {"id":"w-137","larguraMm":1370,"especificacao":"1.37m","formatoLabel":"1370×50m"},
    {"id":"w-152","larguraMm":1520,"especificacao":"1.52m","formatoLabel":"1520×50m"},
    {"id":"w-160","larguraMm":1600,"especificacao":"1.60m","formatoLabel":"1600×50m"}
  ]'::jsonb;
BEGIN
  -- 1. Corrigir eventuais mojibake Ã— nas variações
  UPDATE public.mg_substratos
  SET regras_calculo_json = replace(regras_calculo_json::text, 'Ã—', '×')::jsonb,
      updated_at = now()
  WHERE organization_id = v_org_id
    AND regras_calculo_json::text LIKE '%Ã—%';

  -- 2. Garantir Lona Frontlight 340g Brilho (todas as bocas padrão)
  IF NOT EXISTS (
    SELECT 1 FROM public.mg_substratos
    WHERE organization_id = v_org_id AND nome ILIKE 'Lona Frontlight 340g Brilho%'
  ) THEN
    INSERT INTO public.mg_substratos (
      organization_id, nome, categoria, origem, formato_tipo,
      largura_mm, altura_mm, gramatura_g, espessura_mm, peso_kg, sentido_fibra,
      unidade_compra, unidade_consumo, fator_conversao, custo_unitario,
      perda_tecnica_pct, estoque_atual, estoque_minimo,
      aceita_retalho_util, retalho_min_w_mm, retalho_min_h_mm,
      regras_calculo_json, ativo
    ) VALUES (
      v_org_id,
      'Lona Frontlight 340g Brilho',
      'bobinas_vinis',
      'Nacional',
      'bobina',
      1520, 50000, 340, 0.320, 0.340, 'livre',
      'm2', 'm2', 1.0000, 7.9000,
      3.00, 150, 20,
      true, 200, 200,
      jsonb_build_object(
        'perfil_nome', 'Lona Frontlight 340g Brilho',
        'variacao_especificacao', '1.52m',
        'largura_rolo_m', 1.52,
        'comprimento_rolo_m', 50,
        'variacoes_extras', (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id',
            'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric,
            'alturaMm', 50000,
            'gramaturaG', 340,
            'espessuraMm', 0.32,
            'custoUnitario', 7.90,
            'unidadeCompra', 'm2',
            'unidadeConsumo', 'm2',
            'fatorConversao', 1.0,
            'estoqueAtual', 0,
            'especificacao', e->>'especificacao',
            'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_lona_widths) AS e
        )
      ),
      true
    );
  END IF;

  -- 3. Garantir Lona Frontlight 340g Fosca
  IF NOT EXISTS (
    SELECT 1 FROM public.mg_substratos
    WHERE organization_id = v_org_id AND nome ILIKE 'Lona Frontlight 340g Fosca%'
  ) THEN
    INSERT INTO public.mg_substratos (
      organization_id, nome, categoria, origem, formato_tipo,
      largura_mm, altura_mm, gramatura_g, espessura_mm, peso_kg, sentido_fibra,
      unidade_compra, unidade_consumo, fator_conversao, custo_unitario,
      perda_tecnica_pct, estoque_atual, estoque_minimo,
      aceita_retalho_util, retalho_min_w_mm, retalho_min_h_mm,
      regras_calculo_json, ativo
    ) VALUES (
      v_org_id,
      'Lona Frontlight 340g Fosca',
      'bobinas_vinis',
      'Nacional',
      'bobina',
      1520, 50000, 340, 0.320, 0.340, 'livre',
      'm2', 'm2', 1.0000, 8.2000,
      3.00, 150, 20,
      true, 200, 200,
      jsonb_build_object(
        'perfil_nome', 'Lona Frontlight 340g Fosca',
        'variacao_especificacao', '1.52m',
        'largura_rolo_m', 1.52,
        'comprimento_rolo_m', 50,
        'variacoes_extras', (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id',
            'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric,
            'alturaMm', 50000,
            'gramaturaG', 340,
            'espessuraMm', 0.32,
            'custoUnitario', 8.20,
            'unidadeCompra', 'm2',
            'unidadeConsumo', 'm2',
            'fatorConversao', 1.0,
            'estoqueAtual', 0,
            'especificacao', e->>'especificacao',
            'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_lona_widths) AS e
        )
      ),
      true
    );
  END IF;

  -- 4. Garantir Lona Fort Toldo 2,80m (500g)
  IF NOT EXISTS (
    SELECT 1 FROM public.mg_substratos
    WHERE organization_id = v_org_id AND nome ILIKE 'Lona Fort Toldo%'
  ) THEN
    INSERT INTO public.mg_substratos (
      organization_id, nome, categoria, origem, formato_tipo,
      largura_mm, altura_mm, gramatura_g, espessura_mm, peso_kg, sentido_fibra,
      unidade_compra, unidade_consumo, fator_conversao, custo_unitario,
      perda_tecnica_pct, estoque_atual, estoque_minimo,
      aceita_retalho_util, retalho_min_w_mm, retalho_min_h_mm,
      regras_calculo_json, ativo
    ) VALUES (
      v_org_id,
      'Lona Fort Toldo 500g',
      'bobinas_vinis',
      'Nacional',
      'bobina',
      2800, 50000, 500, 0.450, 0.500, 'livre',
      'm2', 'm2', 1.0000, 18.5000,
      3.00, 100, 10,
      true, 200, 200,
      jsonb_build_object(
        'perfil_nome', 'Lona Fort Toldo 500g',
        'variacao_especificacao', '2.80m',
        'largura_rolo_m', 2.80,
        'comprimento_rolo_m', 50,
        'variacoes_extras', '[
          {"id":"toldo-140","ativo":true,"larguraMm":1400,"alturaMm":50000,"gramaturaG":500,"espessuraMm":0.45,"custoUnitario":18.50,"unidadeCompra":"m2","unidadeConsumo":"m2","fatorConversao":1.0,"estoqueAtual":0,"especificacao":"1.40m","formatoLabel":"1400×50m"},
          {"id":"toldo-200","ativo":true,"larguraMm":2000,"alturaMm":50000,"gramaturaG":500,"espessuraMm":0.45,"custoUnitario":18.50,"unidadeCompra":"m2","unidadeConsumo":"m2","fatorConversao":1.0,"estoqueAtual":0,"especificacao":"2.00m","formatoLabel":"2000×50m"},
          {"id":"toldo-320","ativo":true,"larguraMm":3200,"alturaMm":50000,"gramaturaG":500,"espessuraMm":0.45,"custoUnitario":18.50,"unidadeCompra":"m2","unidadeConsumo":"m2","fatorConversao":1.0,"estoqueAtual":0,"especificacao":"3.20m","formatoLabel":"3200×50m"}
        ]'::jsonb
      ),
      true
    );
  END IF;

  -- 5. Expandir larguras de Lona Frontlight 440g Brilho / Fosca / Backlight 440g (mantendo preço do cadastro)
  UPDATE public.mg_substratos s
  SET regras_calculo_json = jsonb_set(
        jsonb_set(
          COALESCE(s.regras_calculo_json, '{}'::jsonb),
          '{variacao_especificacao}',
          to_jsonb(replace(to_char(round((s.largura_mm / 1000.0)::numeric, 2), 'FM990.00'), '.', '.') || 'm')
        ),
        '{variacoes_extras}',
        (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id',
            'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric,
            'alturaMm', COALESCE(NULLIF(s.altura_mm, 0), 50000),
            'gramaturaG', s.gramatura_g,
            'espessuraMm', s.espessura_mm,
            'custoUnitario', round(s.custo_unitario::numeric, 2),
            'unidadeCompra', s.unidade_compra,
            'unidadeConsumo', s.unidade_consumo,
            'fatorConversao', s.fator_conversao,
            'estoqueAtual', 0,
            'especificacao', e->>'especificacao',
            'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_lona_widths) AS e
          WHERE (e->>'larguraMm')::numeric <> s.largura_mm
        )
      ),
      updated_at = now()
  WHERE s.organization_id = v_org_id
    AND s.formato_tipo = 'bobina'
    AND (s.nome ILIKE 'Lona Frontlight 440g%' OR s.nome ILIKE 'Lona Backlight 440g%');

  -- 6. Expandir larguras dos Adesivos em bobina existentes
  UPDATE public.mg_substratos s
  SET regras_calculo_json = jsonb_set(
        jsonb_set(
          COALESCE(s.regras_calculo_json, '{}'::jsonb),
          '{variacao_especificacao}',
          to_jsonb(to_char(round((s.largura_mm / 1000.0)::numeric, 2), 'FM990.00') || 'm')
        ),
        '{variacoes_extras}',
        (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id',
            'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric,
            'alturaMm', COALESCE(NULLIF(s.altura_mm, 0), 50000),
            'gramaturaG', s.gramatura_g,
            'espessuraMm', s.espessura_mm,
            'custoUnitario', round(s.custo_unitario::numeric, 2),
            'unidadeCompra', s.unidade_compra,
            'unidadeConsumo', s.unidade_consumo,
            'fatorConversao', s.fator_conversao,
            'estoqueAtual', 0,
            'especificacao', e->>'especificacao',
            'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_adesivo_widths) AS e
          WHERE (e->>'larguraMm')::numeric <> s.largura_mm
        )
      ),
      updated_at = now()
  WHERE s.organization_id = v_org_id
    AND s.formato_tipo = 'bobina'
    AND (s.nome ILIKE 'Adesivo%' OR s.nome ILIKE 'Vinil%');

  -- 7. Garantir Adesivo Vinil Jateado & Adesivo Vinil Colorido Recorte
  IF NOT EXISTS (
    SELECT 1 FROM public.mg_substratos
    WHERE organization_id = v_org_id AND nome ILIKE 'Adesivo Vinil Jateado%'
  ) THEN
    INSERT INTO public.mg_substratos (
      organization_id, nome, categoria, origem, formato_tipo,
      largura_mm, altura_mm, gramatura_g, espessura_mm, peso_kg, sentido_fibra,
      unidade_compra, unidade_consumo, fator_conversao, custo_unitario,
      perda_tecnica_pct, estoque_atual, estoque_minimo,
      aceita_retalho_util, retalho_min_w_mm, retalho_min_h_mm,
      regras_calculo_json, ativo
    ) VALUES (
      v_org_id,
      'Adesivo Vinil Jateado',
      'bobinas_vinis',
      'Nacional',
      'bobina',
      1220, 50000, 120, 0.080, 0.120, 'livre',
      'm2', 'm2', 1.0000, 16.9000,
      3.00, 100, 10,
      true, 150, 150,
      jsonb_build_object(
        'perfil_nome', 'Adesivo Vinil Jateado',
        'variacao_especificacao', '1.22m',
        'largura_rolo_m', 1.22,
        'comprimento_rolo_m', 50,
        'variacoes_extras', (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id', 'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric, 'alturaMm', 50000,
            'gramaturaG', 120, 'espessuraMm', 0.08, 'custoUnitario', 16.90,
            'unidadeCompra', 'm2', 'unidadeConsumo', 'm2', 'fatorConversao', 1.0, 'estoqueAtual', 0,
            'especificacao', e->>'especificacao', 'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_adesivo_widths) AS e
          WHERE (e->>'larguraMm')::numeric <> 1220
        )
      ),
      true
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mg_substratos
    WHERE organization_id = v_org_id AND nome ILIKE 'Adesivo Vinil Colorido Recorte%'
  ) THEN
    INSERT INTO public.mg_substratos (
      organization_id, nome, categoria, origem, formato_tipo,
      largura_mm, altura_mm, gramatura_g, espessura_mm, peso_kg, sentido_fibra,
      unidade_compra, unidade_consumo, fator_conversao, custo_unitario,
      perda_tecnica_pct, estoque_atual, estoque_minimo,
      aceita_retalho_util, retalho_min_w_mm, retalho_min_h_mm,
      regras_calculo_json, ativo
    ) VALUES (
      v_org_id,
      'Adesivo Vinil Colorido Recorte',
      'bobinas_vinis',
      'Nacional',
      'bobina',
      1220, 50000, 100, 0.080, 0.100, 'livre',
      'm2', 'm2', 1.0000, 14.5000,
      3.00, 100, 10,
      true, 150, 150,
      jsonb_build_object(
        'perfil_nome', 'Adesivo Vinil Colorido Recorte',
        'variacao_especificacao', '1.22m',
        'largura_rolo_m', 1.22,
        'comprimento_rolo_m', 50,
        'variacoes_extras', (
          SELECT jsonb_agg(jsonb_build_object(
            'id', e->>'id', 'ativo', true,
            'larguraMm', (e->>'larguraMm')::numeric, 'alturaMm', 50000,
            'gramaturaG', 100, 'espessuraMm', 0.08, 'custoUnitario', 14.50,
            'unidadeCompra', 'm2', 'unidadeConsumo', 'm2', 'fatorConversao', 1.0, 'estoqueAtual', 0,
            'especificacao', e->>'especificacao', 'formatoLabel', e->>'formatoLabel'
          ))
          FROM jsonb_array_elements(v_adesivo_widths) AS e
          WHERE (e->>'larguraMm')::numeric <> 1220
        )
      ),
      true
    );
  END IF;

  -- 8. Garantir calcula_fracao_digital = true nas chapas rígidas (retalho proporcional por m² padrão)
  UPDATE public.mg_substratos
  SET regras_calculo_json = jsonb_set(COALESCE(regras_calculo_json, '{}'::jsonb), '{calcula_fracao_digital}', 'true'::jsonb),
      updated_at = now()
  WHERE organization_id = v_org_id
    AND formato_tipo = 'chapa'
    AND (regras_calculo_json->>'calcula_fracao_digital') IS NULL;

  -- 9. Especializar Blocos, Revistas, Livros, Cadernos e Apostilas em catalog_products
  UPDATE public.catalog_products
  SET config_tecnica_grafica = COALESCE(config_tecnica_grafica, '{}'::jsonb) ||
        '{"motor_calculo":"blocos","exige_vias":true,"exige_paginas":false,"num_vias_padrao":2,"folhas_por_bloco_padrao":50}'::jsonb
  WHERE organization_id = v_org_id
    AND (codigo = 'BLOCO' OR config_tecnica_grafica->>'ge4_sigla' = 'BLOCO');

  UPDATE public.catalog_products
  SET config_tecnica_grafica = COALESCE(config_tecnica_grafica, '{}'::jsonb) ||
        '{"motor_calculo":"revistas","exige_paginas":true,"exige_vias":false,"paginas_por_caderno":16}'::jsonb
  WHERE organization_id = v_org_id
    AND (codigo = 'REVISTA' OR config_tecnica_grafica->>'ge4_sigla' = 'REVISTA');

  UPDATE public.catalog_products
  SET nome = CASE WHEN nome = 'Cadenos' THEN 'Cadernos' ELSE nome END,
      config_tecnica_grafica = COALESCE(config_tecnica_grafica, '{}'::jsonb) ||
        '{"motor_calculo":"livros","exige_paginas":true,"exige_vias":false,"paginas_por_caderno":16}'::jsonb
  WHERE organization_id = v_org_id
    AND (codigo IN ('LIVRO', 'APOSTILA', 'CADERNO') OR config_tecnica_grafica->>'ge4_sigla' IN ('LIVRO', 'APOSTILA', 'CADERNO'));
END $$;
