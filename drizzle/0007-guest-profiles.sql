-- Datos nuevos opcionales en registros históricos; nunca completar con valores inventados.
ALTER TABLE guests ADD COLUMN IF NOT EXISTS document_type text CHECK(document_type IN ('DNI','PASSPORT','OTHER'));
ALTER TABLE guests ADD COLUMN IF NOT EXISTS document_number text;
ALTER TABLE guests ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE guests ADD COLUMN IF NOT EXISTS nationality text;
ALTER TABLE guests ADD COLUMN IF NOT EXISTS province text;
ALTER TABLE guests ADD COLUMN IF NOT EXISTS country text;
ALTER TABLE reservations ADD COLUMN IF NOT EXISTS guest_snapshot jsonb;
CREATE TABLE IF NOT EXISTS reservation_occupants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 reservation_id uuid NOT NULL,
 position integer NOT NULL CHECK(position>=0),
 kind text NOT NULL CHECK(kind IN ('ADULT','CHILD')),
 role text NOT NULL CHECK(role IN ('BOOKER','COMPANION')),
 profile_snapshot jsonb NOT NULL CHECK(jsonb_typeof(profile_snapshot)='object'),
 updated_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,reservation_id) REFERENCES reservations(tenant_id,id),
 UNIQUE(tenant_id,id), UNIQUE(tenant_id,reservation_id,position)
);
CREATE UNIQUE INDEX IF NOT EXISTS reservation_occupants_one_booker
 ON reservation_occupants(tenant_id,reservation_id) WHERE role='BOOKER';
ALTER TABLE reservation_occupants ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservation_occupants FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='reservation_occupants' AND policyname='tenant_isolation') THEN
  CREATE POLICY tenant_isolation ON reservation_occupants
   USING(tenant_id=NULLIF(current_setting('app.tenant_id',true),'')::uuid)
   WITH CHECK(tenant_id=NULLIF(current_setting('app.tenant_id',true),'')::uuid);
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bahia_runtime') THEN
  GRANT SELECT,INSERT,UPDATE,DELETE ON reservation_occupants TO bahia_runtime;
 END IF;
END $$;
