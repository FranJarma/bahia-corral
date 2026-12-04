import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const exec = promisify(execFile);
const script = resolve('scripts/migrate.ts');
const tsxLoader = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
const clients: ReturnType<typeof postgres>[] = [];
const directories: string[] = [];
let sequence = 0;

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
}, 120_000);

afterAll(async () => {
  await Promise.all(clients.map((client) => client.end()));
  await pg?.stop();
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
});

async function fixture(extraSql: string) {
  const admin = postgres(pg.getConnectionUri(), { max: 1, prepare: false });
  clients.push(admin);
  const name = 'migration_test_' + ++sequence;
  await admin.unsafe('CREATE DATABASE ' + name);
  const url = new URL(pg.getConnectionUri());
  url.pathname = '/' + name;
  const db = postgres(url.toString(), { max: 1, prepare: false });
  clients.push(db);
  const directory = mkdtempSync(join(tmpdir(), 'bahia-migrations-'));
  directories.push(directory);
  mkdirSync(join(directory, 'drizzle'));
  for (const filename of [
    '0001-initial.sql',
    '0002-username-login.sql',
    '0003-guest-identity.sql',
    '0004-checkout-contact.sql',
    '0005-mercadopago-refunds.sql',
  ]) {
    writeFileSync(join(directory, 'drizzle', filename), readFileSync(resolve('drizzle', filename)));
  }
  const extraPath = join(directory, 'drizzle', '0006-probe.sql');
  writeFileSync(extraPath, extraSql);
  const run = async () => {
    try {
      await exec(process.execPath, ['--import', tsxLoader, script], {
        cwd: directory,
        env: { ...process.env, DATABASE_MIGRATION_URL: url.toString() },
        timeout: 30_000,
      });
      return 0;
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'number')
        return error.code;
      throw error;
    }
  };
  return { db, extraPath, run };
}

const probeSql =
  'CREATE TABLE migration_probe(id integer PRIMARY KEY); INSERT INTO migration_probe VALUES(1);';

describe('migraciones verificables y transaccionales', () => {
  it('descubre una migración nueva y la segunda ejecución no la aplica de nuevo', async () => {
    const { db, run } = await fixture(probeSql);
    expect(await run()).toBe(0);
    const [first] = await db`SELECT to_regclass('public.migration_probe')::text AS name`;
    expect(first.name).toBe('migration_probe');
    expect(await run()).toBe(0);
    const rows = await db`SELECT id FROM migration_probe`;
    expect(rows).toEqual([{ id: 1 }]);
  });

  it('revierte todo el archivo fallido y permite corregirlo antes de registrarlo', async () => {
    const { db, extraPath, run } = await fixture(probeSql + ' SELECT 1 / 0;');
    expect(await run()).toBe(1);
    const [failed] = await db`SELECT to_regclass('public.migration_probe')::text AS name`;
    expect(failed.name).toBeNull();
    writeFileSync(extraPath, probeSql);
    expect(await run()).toBe(0);
    const rows = await db`SELECT id FROM migration_probe`;
    expect(rows).toEqual([{ id: 1 }]);
  });

  it('rechaza cambiar el checksum de un archivo ya aplicado', async () => {
    const { extraPath, run } = await fixture(probeSql);
    expect(await run()).toBe(0);
    writeFileSync(extraPath, probeSql + ' DELETE FROM migration_probe;');
    expect(await run()).toBe(1);
  });

  it('serializa dos migradores sobre la misma base sin duplicar efectos', async () => {
    const { db, run } = await fixture('SELECT pg_sleep(0.5); ' + probeSql);
    expect(await Promise.all([run(), run()])).toEqual([0, 0]);
    const [table] = await db`SELECT to_regclass('public.migration_probe')::text AS name`;
    expect(table.name).toBe('migration_probe');
    expect(await db`SELECT id FROM migration_probe`).toEqual([{ id: 1 }]);
  });
});

it('conserva el checksum entre checkouts LF y CRLF del mismo SQL', async () => {
  const source = probeSql + '\nSELECT 1;\n';
  const { extraPath, run, db } = await fixture(source);
  expect(await run()).toBe(0);
  writeFileSync(extraPath, source.replace(/\n/g, '\r\n'));
  expect(await run()).toBe(0);
  expect(await db`SELECT id FROM migration_probe`).toEqual([{ id: 1 }]);
});
