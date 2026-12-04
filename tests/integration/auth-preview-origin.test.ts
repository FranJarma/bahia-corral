import { randomUUID } from 'node:crypto';

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const store = vi.hoisted(() => ({
  user: [] as Record<string, unknown>[],
  account: [] as Record<string, unknown>[],
  session: [] as Record<string, unknown>[],
  verification: [] as Record<string, unknown>[],
}));
// Solo se sustituye el puerto de datos; el handler, el control de origen,
// la contraseña y la creación de sesión son los reales de Better Auth.
vi.mock('@/infrastructure/db/client', () => ({ getDatabase: () => ({}) }));
vi.mock('better-auth/adapters/drizzle', async () => {
  const { memoryAdapter } = await import('better-auth/adapters/memory');
  return { drizzleAdapter: () => memoryAdapter(store) };
});

const canonical = 'https://bahia-corral-git-review-franjarmaprojects.vercel.app';
const deployment = 'https://bahia-corral-login-review-franjarmaprojects.vercel.app';
const username = 'preview_operator';
const password = 'Fictitious-test-only-password-2026';
let hashedPassword: string;
let requestCounter = 0;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('TEST', 'false');
  const { hashPassword } = await import('better-auth/crypto');
  hashedPassword = await hashPassword(password);
});
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('TEST', 'false');
  vi.stubEnv('BETTER_AUTH_SECRET', 'fictitious-test-secret-for-preview-origin-validation');
  vi.stubEnv('BETTER_AUTH_URL', canonical);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', canonical);
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('VERCEL_URL', deployment.slice('https://'.length));
  vi.stubEnv('VERCEL_BRANCH_URL', canonical.slice('https://'.length));
  const id = randomUUID();
  const now = new Date();
  store.user.splice(0, store.user.length, {
    id,
    name: 'Operador ficticio',
    username,
    email: 'preview-operator@example.com',
    emailVerified: true,
    image: null,
    createdAt: now,
    updatedAt: now,
  });
  store.account.splice(0, store.account.length, {
    id: randomUUID(),
    accountId: id,
    providerId: 'credential',
    userId: id,
    password: hashedPassword,
    createdAt: now,
    updatedAt: now,
  });
  store.session.length = 0;
  store.verification.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function signIn(origin: string, sentPassword = password, requestOrigin = deployment) {
  const { getAuth } = await import('@/modules/identity-access/application/auth');
  return getAuth().handler(
    new Request(requestOrigin + '/api/auth/sign-in/username', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: 'preview-browser-marker=test-only',
        'Sec-Fetch-Site': 'same-origin',
        'x-forwarded-for': '203.0.113.' + String(++requestCounter),
      },
      body: JSON.stringify({ username, password: sentPassword }),
    }),
  );
}
it(
  'inicia sesión desde la URL exacta del despliegue Preview con credenciales válidas',
  async () => {
    const response = await signIn(deployment);
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  },
);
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
  expect(
    (await signIn('https://bahiacorral.example', password, 'https://bahiacorral.example')).status,
  ).toBe(200);
});
