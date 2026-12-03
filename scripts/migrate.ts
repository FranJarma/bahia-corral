import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import postgres from 'postgres';

async function main() {
  const connectionString = process.env.DATABASE_MIGRATION_URL;
  if (!connectionString) throw new Error('DATABASE_MIGRATION_URL requerido para migraciones');
  const migrations = readdirSync(resolve('drizzle'))
    .filter((filename) => /^\d{4}-[a-z0-9-]+\.sql$/.test(filename))
    .sort()
    .map((filename) => {
      const source = readFileSync(resolve('drizzle', filename), 'utf8').replace(/\r\n/g, '\n');
      return { filename, source, checksum: createHash('sha256').update(source).digest('hex') };
    });
  const numbers = migrations.map((migration) => migration.filename.slice(0, 4));
  if (new Set(numbers).size !== migrations.length)
    throw new Error('Hay números de migración duplicados');
  const client = postgres(connectionString, { max: 1, prepare: false });
  try {
    // El pool de una conexión mantiene este lock hasta cerrar la sesión.
    await client`SELECT pg_advisory_lock(73863412, 1)`;
    await client`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`;
    await client`REVOKE ALL ON schema_migrations FROM PUBLIC`;
    await client.unsafe(`DO $$ BEGIN
      IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='bahia_runtime') THEN
        REVOKE ALL ON schema_migrations FROM bahia_runtime;
      END IF;
    END $$;`);
    const applied = await client<{ filename: string; checksum: string }[]>`
      SELECT filename,checksum FROM schema_migrations ORDER BY filename
    `;
    for (const previous of applied) {
      const current = migrations.find((migration) => migration.filename === previous.filename);
      if (!current || current.checksum !== previous.checksum)
        throw new Error('Migración aplicada ausente o modificada: ' + previous.filename);
    }
    for (const migration of migrations) {
      if (applied.some((previous) => previous.filename === migration.filename)) continue;
      await client.begin(async (tx) => {
        await tx.unsafe(migration.source);
        await tx`INSERT INTO schema_migrations(filename,checksum)
          VALUES(${migration.filename},${migration.checksum})`;
      });
      console.info('Migración aplicada: ' + migration.filename);
    }
  } finally {
    // Cerrar la conexión libera también el lock si un archivo falla.
    await client.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
