-- ============================================================================
-- MetrikGraf — Integração Gmail / E-mail dentro do CRM (IMAP + SMTP + Tags)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.mg_email_contas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  nome_exibicao text NOT NULL DEFAULT '',
  imap_host text NOT NULL DEFAULT 'imap.gmail.com',
  imap_port integer NOT NULL DEFAULT 993,
  smtp_host text NOT NULL DEFAULT 'smtp.gmail.com',
  smtp_port integer NOT NULL DEFAULT 465,
  senha_app_encrypted text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  ultima_sincronizacao_em timestamptz,
  ultimo_erro text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, email)
);

CREATE TABLE IF NOT EXISTS public.mg_email_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  nome text NOT NULL,
  cor text NOT NULL DEFAULT '#2563eb',
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, nome)
);

CREATE TABLE IF NOT EXISTS public.mg_email_mensagens_meta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  conta_id uuid NOT NULL REFERENCES public.mg_email_contas(id) ON DELETE CASCADE,
  folder text NOT NULL DEFAULT 'INBOX',
  uid integer NOT NULL,
  message_id text,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  starred boolean NOT NULL DEFAULT false,
  notes text,
  linked_contact_id uuid,
  linked_orcamento_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conta_id, folder, uid)
);

CREATE INDEX IF NOT EXISTS idx_mg_email_contas_org ON public.mg_email_contas(organization_id);
CREATE INDEX IF NOT EXISTS idx_mg_email_tags_org ON public.mg_email_tags(organization_id);
CREATE INDEX IF NOT EXISTS idx_mg_email_meta_org_conta ON public.mg_email_mensagens_meta(organization_id, conta_id, folder);

ALTER TABLE public.mg_email_contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mg_email_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mg_email_mensagens_meta ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mg_email_contas' AND policyname = 'tenant_isolation_mg_email_contas_all'
  ) THEN
    CREATE POLICY tenant_isolation_mg_email_contas_all ON public.mg_email_contas
      FOR ALL TO authenticated
      USING (organization_id IN (SELECT public.fn_user_org_ids()))
      WITH CHECK (organization_id IN (SELECT public.fn_user_org_ids()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mg_email_tags' AND policyname = 'tenant_isolation_mg_email_tags_all'
  ) THEN
    CREATE POLICY tenant_isolation_mg_email_tags_all ON public.mg_email_tags
      FOR ALL TO authenticated
      USING (organization_id IN (SELECT public.fn_user_org_ids()))
      WITH CHECK (organization_id IN (SELECT public.fn_user_org_ids()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mg_email_mensagens_meta' AND policyname = 'tenant_isolation_mg_email_mensagens_meta_all'
  ) THEN
    CREATE POLICY tenant_isolation_mg_email_mensagens_meta_all ON public.mg_email_mensagens_meta
      FOR ALL TO authenticated
      USING (organization_id IN (SELECT public.fn_user_org_ids()))
      WITH CHECK (organization_id IN (SELECT public.fn_user_org_ids()));
  END IF;
END $$;

GRANT ALL ON TABLE public.mg_email_contas TO authenticated, service_role;
GRANT ALL ON TABLE public.mg_email_tags TO authenticated, service_role;
GRANT ALL ON TABLE public.mg_email_mensagens_meta TO authenticated, service_role;
