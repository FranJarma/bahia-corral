-- Acceso por correo verificado; los grants históricos por reserva siguen vigentes.
CREATE TABLE IF NOT EXISTS guest_email_challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 email text NOT NULL CHECK(email=lower(btrim(email))),
 client_hash text NOT NULL,
 intent text NOT NULL CHECK(intent IN ('PORTAL','CHECKOUT')),
 code_hash text NOT NULL, attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
 expires_at timestamptz NOT NULL, consumed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS guest_email_challenge_rate_idx ON guest_email_challenges(tenant_id,email,created_at DESC);
CREATE INDEX IF NOT EXISTS guest_email_client_rate_idx ON guest_email_challenges(tenant_id,client_hash,created_at DESC);
CREATE TABLE IF NOT EXISTS guest_email_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 email text NOT NULL CHECK(email=lower(btrim(email))),
 token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id)
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['guest_email_challenges','guest_email_sessions'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND policyname='tenant_isolation') THEN
   EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid)',t);
  END IF;
 END LOOP;
END $$;

-- El rol de la aplicación ya existe en los entornos desplegados.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bahia_runtime') THEN
  GRANT SELECT,INSERT,UPDATE ON guest_email_challenges,guest_email_sessions TO bahia_runtime;
 END IF;
END $$;
