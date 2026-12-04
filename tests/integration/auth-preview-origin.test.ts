import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { hashPassword } from 'better-auth/crypto';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
let db: ReturnType<typeof postgres>;
const canonical = 'https://bahia-corral-git-review-franjarmaprojects.vercel.app';
const deployment = 'https://bahia-corral-login-review-franjarmaprojects.vercel.app';
const username = 'preview_operator';
const password = 'Fictitious-test-only-password-2026';

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
  db = postgres(pg.getConnectionUri(), { prepare: false });
  await db.unsafe(readFileSync(resolve('drizzle/0001-initial.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0002-username-login.sql'), 'utf8'));
  const id = randomUUID();
  const hashedPassword = await hashPassword(password);
  await db`INSERT INTO "user"(id,name,username,email,email_verified)
    VALUES(${id},'Operador ficticio',${username},'preview-operator@example.com',true)`;
  await db`INSERT INTO account(id,account_id,provider_id,user_id,password)
    VALUES(${randomUUID()},${id},'credential',${id},${hashedPassword})`;
}, 120_000);
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('DATABASE_URL', pg.getConnectionUri());
  vi.stubEnv('BETTER_AUTH_SECRET', 'fictitious-test-secret-for-preview-origin-validation');
  vi.stubEnv('BETTER_AUTH_URL', canonical);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', canonical);
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('VERCEL_URL', deployment.slice('https://'.length));
  vi.stubEnv('VERCEL_BRANCH_URL', canonical.slice('https://'.length));
});
afterEach(async () => {
  const { getSqlClient } = await import('@/infrastructure/db/client');
  await getSqlClient().end();
  vi.unstubAllEnvs();
});
afterAll(async () => {
  await db?.end();
  await pg?.stop();
});
async function signIn(origin: string, sentPassword = password, requestOrigin = deployment) {
  const { getAuth } = await import('@/modules/identity-access/application/auth');
  return getAuth().handler(new Request(requestOrigin + '/api/auth/sign-in/username', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: sentPassword }),
  }));
}
it('inicia sesión desde la URL exacta del despliegue Preview con credenciales válidas', async () => {
  const response = await signIn(deployment);
  expect(response.status).toBe(200);
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
});
it('conserva el inicio de sesión desde la URL estable de la rama', async () => {
  expect((await signIn(canonical, password, canonical)).status).toBe(200);
});
it('rechaza otro proyecto aunque también esté alojado en vercel.app', async () => {
  expect((await signIn('https://another-project.vercel.app')).status).toBe(403);
});
it('no confía en un dominio por aparecer solamente en la URL de la solicitud', async () => {
  const unknown = 'https://another-project.vercel.app';
  expect((await signIn(unknown, password, unknown)).status).toBe(403);
});
it('una Preview permitida sigue exigiendo la contraseña correcta', async () => {
  expect((await signIn(deployment, 'incorrect-test-password')).status).toBe(401);
});
it('producción no incorpora los dominios Preview de las variables de despliegue', async () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('BETTER_AUTH_URL', 'https://bahiacorral.example');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://bahiacorral.example');
  expect((await signIn(deployment)).status).toBe(403);
  expect((await signIn('https://bahiacorral.example', password, 'https://bahiacorral.example')).status).toBe(200);
});
