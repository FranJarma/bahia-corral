import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { NextRequest } from 'next/server';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import { POST as requestCode } from '@/app/api/public/otp/request/route';
import { POST as verifyCode } from '@/app/api/public/otp/verify/route';
import { getSqlClient } from '@/infrastructure/db/client';
import { getCheckoutSession } from '@/modules/availability/application/checkout-session';
import { startCheckout } from '@/modules/availability/application/holds';
import { attachGuestToHold } from '@/modules/reservations/application/attach-guest';

import { guestPersonalData } from '../support/guest-profile';
import { seedTestPolicies } from '../support/policies';

vi.mock('server-only', () => ({}));
let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
let db: ReturnType<typeof postgres>;
let tenantId: string;
let unitId: string;
const deliveries: { to: string; html: string }[] = [];
let deliveryFails = false;
function req(path: string, data: unknown) {
  return new NextRequest('http://localhost' + path, {
    method: 'POST',
    headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
function latestCode() {
  const code = deliveries.at(-1)?.html.match(/>(\d{6})<\/p>/)?.[1];
  if (!code) throw new Error('El correo no contiene el código esperado');
  return code;
}
async function challenge(email: string, intent = 'PORTAL') {
  const response = await requestCode(req('/api/public/otp/request', { email, intent }));
  expect(response.status, await response.clone().text()).toBe(200);
  return response.json() as Promise<{ challengeId: string; message: string }>;
}
async function verify(email: string, challengeId: string, code = latestCode()) {
  return verifyCode(req('/api/public/otp/verify', { email, challengeId, code }));
}
function sessionCookie(response: Response) {
  const token = response.headers.get('set-cookie')?.match(/bahia_guest_session=([^;]+)/)?.[1];
  expect(token).toBeTruthy();
  return token!;
}
const context = () => ({ tenantId, actorId: 'test', actorType: 'SYSTEM' as const });
async function pending(email: string, day: number) {
  const hold = await startCheckout(context(), {
    unitId,
    checkin: '2034-01-' + String(day).padStart(2, '0'),
    checkout: '2034-01-' + String(day + 1).padStart(2, '0'),
    adults: 2,
    childAges: [],
  });
  const reservation = await attachGuestToHold(context(), {
    holdId: hold.holdId,
    checkoutToken: hold.checkoutToken,
    origin: 'WEB',
    contact: {
      ...guestPersonalData,
      firstName: 'Persona',
      lastName: 'Prueba',
      email,
      phone: '3870000000',
    },
  });
  return { ...hold, ...reservation };
}
beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
  db = postgres(pg.getConnectionUri(), { prepare: false });
  for (const f of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.unsafe(readFileSync(resolve('drizzle', f), 'utf8'));
  const [tenant] =
    await db`INSERT INTO tenants(slug,name) VALUES('email-recovery','Pruebas correo') RETURNING id`;
  tenantId = tenant.id;
  await seedTestPolicies(db, tenantId);
  const [unit] =
    await db`INSERT INTO accommodation_units(tenant_id,code,slug,name,type,capacity_total,published)
    VALUES(${tenantId},'EMAIL','email-cabin','Cabaña correo','CABIN',8,true) RETURNING id`;
  unitId = unit.id;
  await db`INSERT INTO base_rates(tenant_id,unit_id,min_guests,max_guests,amount_cents) VALUES(${tenantId},${unitId},1,8,14000000)`;
  await db`CREATE ROLE email_runtime LOGIN PASSWORD 'test-only-runtime' NOSUPERUSER NOBYPASSRLS`;
  await db`GRANT USAGE ON SCHEMA public TO email_runtime`;
  await db`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO email_runtime`;
  const url = new URL(pg.getConnectionUri());
  url.username = 'email_runtime';
  url.password = 'test-only-runtime';
  vi.stubEnv('DATABASE_URL', url.toString());
  vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'email-recovery');
  vi.stubEnv('BETTER_AUTH_SECRET', 'email-recovery-only-secret-32-characters-long');
}, 120_000);
beforeEach(() => {
  deliveries.length = 0;
  deliveryFails = false;
  vi.stubEnv('RESEND_API_KEY', 're_test_only');
  vi.stubEnv('RESEND_FROM_EMAIL', 'Bahía Corral <reservas@notificaciones.example.com>');
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).startsWith('https://api.resend.com/emails'))
      throw new Error('Red externa inesperada');
    const body = JSON.parse(String(init?.body)) as { to: string | string[]; html: string };
    deliveries.push({ to: Array.isArray(body.to) ? body.to[0] : body.to, html: body.html });
    return deliveryFails
      ? Response.json({ name: 'application_error', message: 'Test outage' }, { status: 503 })
      : Response.json({ id: crypto.randomUUID() });
  });
});
afterAll(async () => {
  await getSqlClient().end();
  await db?.end();
  await pg?.stop();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('permite verificar sólo correo y no revela reservas antes de verificarlo', async () => {
  const email = 'portal@example.com';
  const reservation = await pending(email, 1);
  const result = await challenge(' PORTAL@example.com ');
  expect(result).not.toHaveProperty('reservations');
  expect(result).not.toHaveProperty('reference');
  expect(deliveries[0].to).toBe(email);
  const confirmed = await verify(email, result.challengeId);
  expect(confirmed.status, await confirmed.clone().text()).toBe(200);
  const token = sessionCookie(confirmed);
  const { listEmailReservations } = await import('@/modules/guests/application/email-access');
  const rows = await listEmailReservations(token);
  expect(rows.map((r) => r.reference)).toContain(reservation.reference);
  expect(await listEmailReservations('invalid-untrusted-token')).toEqual([]);
  const reused = await verify(email, result.challengeId);
  expect(reused.status).toBe(401);
});
it('un correo sin reservas tiene el mismo flujo y una lista vacía después de verificar', async () => {
  const result = await challenge('nobody@example.com');
  const response = await verify('nobody@example.com', result.challengeId);
  expect(response.status).toBe(200);
  const { listEmailReservations } = await import('@/modules/guests/application/email-access');
  expect(await listEmailReservations(sessionCookie(response))).toEqual([]);
});
it('rechaza un código de otro correo y bloquea después de tres intentos', async () => {
  const result = await challenge('attempts@example.com');
  const correct = latestCode();
  expect((await verify('other@example.com', result.challengeId, correct)).status).toBe(401);
  const incorrect = correct === '111111' ? '222222' : '111111';
  for (let i = 0; i < 3; i++)
    expect((await verify('attempts@example.com', result.challengeId, incorrect)).status).toBe(401);
  expect((await verify('attempts@example.com', result.challengeId, correct)).status).toBe(401);
});
it('un código sólo se puede consumir una vez con verificaciones simultáneas', async () => {
  const result = await challenge('parallel@example.com');
  const code = latestCode();
  const responses = await Promise.all([
    verify('parallel@example.com', result.challengeId, code),
    verify('parallel@example.com', result.challengeId, code),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
});
it('reenvía después de treinta segundos e invalida el código anterior', async () => {
  const email = 'resend@example.com';
  const first = await challenge(email);
  const firstCode = latestCode();
  const tooSoon = await requestCode(req('/api/public/otp/request', { email }));
  expect(tooSoon.status).toBe(429);
  expect(deliveries).toHaveLength(1);
  await db`UPDATE guest_email_challenges SET created_at=now()-interval '31 seconds' WHERE id=${first.challengeId}`;
  const second = await challenge(email);
  expect((await verify(email, first.challengeId, firstCode)).status).toBe(401);
  expect((await verify(email, second.challengeId)).status).toBe(200);
});
it('un fallo de correo no anuncia envío ni deja un código verificable', async () => {
  deliveryFails = true;
  const response = await requestCode(
    req('/api/public/otp/request', { email: 'outage@example.com' }),
  );
  expect(response.status).toBe(503);
  expect((await response.json()).error).toBeTruthy();
  const [row] =
    await db`SELECT consumed_at FROM guest_email_challenges WHERE email='outage@example.com'`;
  expect(row.consumed_at).not.toBeNull();
});
it('la recuperación rota el acceso y conserva exactamente el plazo original', async () => {
  const email = 'resume@example.com';
  const original = await pending(email, 3);
  const result = await challenge(email, 'CHECKOUT');
  const response = await verify(email, result.challengeId);
  expect(response.status).toBe(200);
  expect((await response.json()).resumeCheckout).toBe(true);
  const checkoutToken = response.headers.get('set-cookie')?.match(/bahia_checkout=([^;]+)/)?.[1];
  expect(checkoutToken).toBeTruthy();
  const restored = await getCheckoutSession(context(), checkoutToken);
  expect(restored?.holdId).toBe(original.holdId);
  expect(restored?.expiresAt).toBe(original.expiresAt);
  expect(await getCheckoutSession(context(), original.checkoutToken)).toBeNull();
});
it('un checkout que vence durante el OTP no se reabre', async () => {
  const email = 'expired@example.com';
  const original = await pending(email, 5);
  const result = await challenge(email, 'CHECKOUT');
  await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${original.holdId}`;
  const response = await verify(email, result.challengeId);
  expect(response.status).toBe(200);
  expect((await response.json()).resumeCheckout).toBe(false);
  const [row] = await db`SELECT status FROM reservations WHERE id=${original.reservationId}`;
  expect(row.status).toBe('NOT_COMPLETED');
});

it('rechaza códigos vencidos y no crea una sesión', async () => {
  const result = await challenge('old-code@example.com');
  await db`UPDATE guest_email_challenges SET expires_at=now()-interval '1 second' WHERE id=${result.challengeId}`;
  expect((await verify('old-code@example.com', result.challengeId)).status).toBe(401);
  const [row] =
    await db`SELECT count(*)::int AS count FROM guest_email_sessions WHERE email='old-code@example.com'`;
  expect(row.count).toBe(0);
});
it('limita a cinco envíos por hora aunque se respete la espera entre reenvíos', async () => {
  const email = 'hourly@example.com';
  for (let i = 0; i < 5; i++) {
    const result = await challenge(email);
    await db`UPDATE guest_email_challenges SET created_at=now()-interval '31 seconds' WHERE id=${result.challengeId}`;
  }
  expect((await requestCode(req('/api/public/otp/request', { email }))).status).toBe(429);
  expect(deliveries).toHaveLength(5);
});
it('un token de otro tenant no autoriza lecturas ni recuperación', async () => {
  const email = 'isolation@example.com';
  await pending(email, 7);
  const result = await challenge(email);
  const token = sessionCookie(await verify(email, result.challengeId));
  await db`INSERT INTO tenants(slug,name) VALUES('email-recovery-other','Otro complejo')`;
  vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'email-recovery-other');
  try {
    const { listEmailReservations, getVerifiedGuestEmail } =
      await import('@/modules/guests/application/email-access');
    const { recoverEmailCheckout } =
      await import('@/modules/guests/application/recover-email-checkout');
    expect(await getVerifiedGuestEmail(token)).toBeNull();
    expect(await listEmailReservations(token)).toEqual([]);
    expect(await recoverEmailCheckout(token)).toBeNull();
  } finally {
    vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'email-recovery');
  }
});
it('no cambia la propiedad de la reserva al escribir otro correo durante la recuperación', async () => {
  const email = 'owned@example.com';
  const original = await pending(email, 9);
  const result = await challenge('stranger@example.com');
  const token = sessionCookie(await verify('stranger@example.com', result.challengeId));
  const { recoverEmailCheckout } =
    await import('@/modules/guests/application/recover-email-checkout');
  expect(await recoverEmailCheckout(token, original.reference, email)).toBeNull();
  expect(await getCheckoutSession(context(), original.checkoutToken)).not.toBeNull();
});
it('cerrar acceso revoca la sesión en servidor', async () => {
  const email = 'logout@example.com';
  const result = await challenge(email);
  const token = sessionCookie(await verify(email, result.challengeId));
  const { revokeEmailAccess, getVerifiedGuestEmail } =
    await import('@/modules/guests/application/email-access');
  expect(await getVerifiedGuestEmail(token)).toBe(email);
  await revokeEmailAccess(token);
  expect(await getVerifiedGuestEmail(token)).toBeNull();
});

it('limita envíos por cliente aunque cambie el correo de destino', async () => {
  for (let i = 0; i < 60; i++) {
    const request = req('/api/public/otp/request', { email: 'client-' + i + '@example.com' });
    request.headers.set('x-forwarded-for', '203.0.113.10');
    expect((await requestCode(request)).status).toBe(200);
  }
  const blocked = req('/api/public/otp/request', { email: 'client-overflow@example.com' });
  blocked.headers.set('x-forwarded-for', '203.0.113.10');
  expect((await requestCode(blocked)).status).toBe(429);
  expect(deliveries).toHaveLength(60);
  const other = req('/api/public/otp/request', { email: 'client-other@example.com' });
  other.headers.set('x-forwarded-for', '203.0.113.11');
  expect((await requestCode(other)).status).toBe(200);
});

it('lista varias reservas del correo verificado sin incluir las de otra persona', async () => {
  const email = 'many@example.com';
  const first = await pending(email, 11);
  await db`UPDATE reservations SET status='CONFIRMED' WHERE id=${first.reservationId}`;
  await db`UPDATE reservation_holds SET status='CONVERTED' WHERE id=${first.holdId}`;
  await db`UPDATE inventory_allocations SET reason='RESERVATION',reservation_id=${first.reservationId},hold_id=NULL WHERE hold_id=${first.holdId}`;
  const second = await pending(email, 13);
  const other = await pending('many-other@example.com', 15);
  const result = await challenge(email);
  const token = sessionCookie(await verify(email, result.challengeId));
  const { listEmailReservations } = await import('@/modules/guests/application/email-access');
  expect((await listEmailReservations(token)).map((r) => r.reference)).toEqual([
    first.reference,
    second.reference,
  ]);
  expect((await listEmailReservations(token)).map((r) => r.reference)).not.toContain(
    other.reference,
  );
});
it('conserva el correo verificado si falla la recuperación posterior del checkout', async () => {
  const email = 'retry-recovery@example.com';
  const result = await challenge(email, 'CHECKOUT');
  await db`REVOKE SELECT ON reservations FROM email_runtime`;
  try {
    const response = await verify(email, result.challengeId);
    expect(response.status).toBe(200);
    expect((await response.json()).recoveryPending).toBe(true);
    const token = sessionCookie(response);
    const { getVerifiedGuestEmail } = await import('@/modules/guests/application/email-access');
    expect(await getVerifiedGuestEmail(token)).toBe(email);
  } finally {
    await db`GRANT SELECT ON reservations TO email_runtime`;
  }
});

it('editar el correo maestro no transfiere acceso, recuperación ni OTP por referencia', async () => {
  const original = await pending('original-owner@example.com', 17);
  await db`UPDATE guests SET email='changed-contact@example.com' WHERE tenant_id=${tenantId} AND email='original-owner@example.com'`;
  const { listEmailReservations } = await import('@/modules/guests/application/email-access');
  const { recoverEmailCheckout } =
    await import('@/modules/guests/application/recover-email-checkout');
  const other = await challenge('changed-contact@example.com');
  const otherToken = sessionCookie(await verify('changed-contact@example.com', other.challengeId));
  expect(await listEmailReservations(otherToken)).toEqual([]);
  expect(await recoverEmailCheckout(otherToken, original.reference)).toBeNull();
  const owner = await challenge('original-owner@example.com');
  const ownerToken = sessionCookie(await verify('original-owner@example.com', owner.challengeId));
  expect((await listEmailReservations(ownerToken)).map((r) => r.reference)).toContain(
    original.reference,
  );
  const { requestReservationOtp } = await import('@/modules/guests/application/reservation-otp');
  const before = deliveries.length;
  await requestReservationOtp(original.reference, 'changed-contact@example.com');
  expect(deliveries).toHaveLength(before);
  await requestReservationOtp(original.reference, 'original-owner@example.com');
  expect(deliveries).toHaveLength(before + 1);
});
it('cerrar acceso también expira la cookie del checkout con su ruta original', async () => {
  const { POST: logout } = await import('@/app/api/public/guest/logout/route');
  const response = await logout(req('/api/public/guest/logout', {}));
  const cookies = response.headers.get('set-cookie') ?? '';
  expect(cookies).toMatch(/bahia_checkout=;[^,]*Path=\/api\/public\/checkout[^,]*Max-Age=0/i);
});
