import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const db = new URL(process.env.DATABASE_MIGRATION_URL ?? '');
if (
  !process.env.CI ||
  process.env.E2E_TEST_DATABASE !== '1' ||
  !['localhost', '127.0.0.1'].includes(db.hostname) ||
  db.pathname !== '/bahia_e2e'
)
  throw new Error('El correo de prueba sólo admite PostgreSQL local y descartable');
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.hostname !== 'api.resend.com') return originalFetch(input, init);
  if (url.pathname !== '/emails' || (init?.method ?? 'GET') !== 'POST')
    return Response.json({ message: 'Unsupported test request' }, { status: 400 });
  const mail = JSON.parse(init.body);
  const email = Array.isArray(mail.to) ? mail.to[0] : mail.to;
  const key = createHash('sha256').update(email.toLowerCase()).digest('hex');
  writeFileSync(join(tmpdir(), 'bahia-email-' + key + '.json'), JSON.stringify(mail));
  return Response.json({ id: crypto.randomUUID() });
};
