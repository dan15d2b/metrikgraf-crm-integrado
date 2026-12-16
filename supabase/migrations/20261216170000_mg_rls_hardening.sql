-- ============================================================================
-- MetrikGraf — Hardening RLS das 7 tabelas mg_* que estavam sem RLS
-- ============================================================================

DO $$
DECLARE
  tbl text;
  pol text;
  tables text[] := ARRAY[
    'mg_financeiro_contas',
    'mg_financeiro_plano_contas',
    'mg_os_entregas',
    'mg_os_etapas',
    'mg_os_materiais',
    'mg_rkw_funcionarios',
    'mg_rkw_imobilizado'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO authenticated, service_role', tbl);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      pol := format('tenant_isolation_%s_all', tbl);
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol
      ) THEN
        EXECUTE format(
          'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (organization_id IN (SELECT public.fn_user_org_ids())) WITH CHECK (organization_id IN (SELECT public.fn_user_org_ids()))',
          pol, tbl
        );
      END IF;
    END IF;
  END LOOP;
END $$;
