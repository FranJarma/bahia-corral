-- Versiones publicadas y evidencia inmutables. Los registros anteriores conservan NULL.
CREATE TABLE IF NOT EXISTS policy_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 body text NOT NULL CHECK(length(btrim(body))>=20),
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS policy_publications (
 tenant_id uuid PRIMARY KEY REFERENCES tenants(id),
 version_id uuid,
 updated_by text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,version_id) REFERENCES policy_versions(tenant_id,id)
);
ALTER TABLE stay_quotes ADD COLUMN IF NOT EXISTS policy_version_id uuid;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS policy_version_id uuid;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='stay_quotes_policy_version_fk' AND conrelid='stay_quotes'::regclass) THEN
  ALTER TABLE stay_quotes ADD CONSTRAINT stay_quotes_policy_version_fk FOREIGN KEY(tenant_id,policy_version_id) REFERENCES policy_versions(tenant_id,id);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='reservations_policy_version_fk' AND conrelid='reservations'::regclass) THEN
  ALTER TABLE reservations ADD CONSTRAINT reservations_policy_version_fk FOREIGN KEY(tenant_id,policy_version_id) REFERENCES policy_versions(tenant_id,id);
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS reservation_consents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 reservation_id uuid NOT NULL,
 policy_version_id uuid NOT NULL,
 consent_statement text NOT NULL,
 source text NOT NULL CHECK(source='WEB'),
 accepted_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,reservation_id) REFERENCES reservations(tenant_id,id),
 FOREIGN KEY(tenant_id,policy_version_id) REFERENCES policy_versions(tenant_id,id),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,reservation_id)
);
CREATE OR REPLACE FUNCTION reject_policy_history_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Las versiones y aceptaciones de políticas son inmutables' USING ERRCODE='55000'; END $$;
DROP TRIGGER IF EXISTS policy_versions_immutable ON policy_versions;
CREATE TRIGGER policy_versions_immutable BEFORE UPDATE OR DELETE ON policy_versions
 FOR EACH ROW EXECUTE FUNCTION reject_policy_history_update();
DROP TRIGGER IF EXISTS reservation_consents_immutable ON reservation_consents;
CREATE TRIGGER reservation_consents_immutable BEFORE UPDATE OR DELETE ON reservation_consents
 FOR EACH ROW EXECUTE FUNCTION reject_policy_history_update();
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['policy_versions','policy_publications','reservation_consents'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND policyname='tenant_isolation') THEN
   EXECUTE format('CREATE POLICY tenant_isolation ON %I USING(tenant_id=NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid) WITH CHECK(tenant_id=NULLIF(current_setting(''app.tenant_id'',true),'''')::uuid)',t);
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bahia_runtime') THEN
  GRANT SELECT,INSERT ON policy_versions,reservation_consents TO bahia_runtime;
  GRANT SELECT,INSERT,UPDATE ON policy_publications TO bahia_runtime;
 END IF;
END $$;
