-- Identidad de acceso por estadía: nunca depende de cambios posteriores en la ficha.
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS access_email text;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS occupants_revision integer NOT NULL DEFAULT 0;
UPDATE reservations r SET access_email=lower(trim(COALESCE(
  NULLIF(r.guest_snapshot->>'email',''),
  (SELECT NULLIF(h.contact_snapshot->>'email','') FROM reservation_holds h
    WHERE h.tenant_id=r.tenant_id AND h.reservation_id=r.id
    ORDER BY h.created_at LIMIT 1))))
WHERE r.access_email IS NULL;
CREATE INDEX IF NOT EXISTS reservation_access_email_idx ON reservations(tenant_id,access_email)
  WHERE access_email IS NOT NULL;
-- Si no hubo correo capturado por estadía, el acceso histórico requiere revisión administrativa.
CREATE TABLE IF NOT EXISTS policy_drafts (
  tenant_id uuid PRIMARY KEY REFERENCES tenants(id),
  body text NOT NULL DEFAULT '' CHECK (char_length(body)<=50000),
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  based_on_version_id uuid,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(tenant_id,based_on_version_id) REFERENCES policy_versions(tenant_id,id)
);
ALTER TABLE policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE policy_drafts FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='policy_drafts' AND policyname='tenant_isolation') THEN
    CREATE POLICY tenant_isolation ON policy_drafts
      USING(tenant_id=NULLIF(current_setting('app.tenant_id',true),'')::uuid)
      WITH CHECK(tenant_id=NULLIF(current_setting('app.tenant_id',true),'')::uuid);
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bahia_runtime') THEN
    GRANT SELECT,INSERT,UPDATE ON policy_drafts TO bahia_runtime;
  END IF;
END $$;
