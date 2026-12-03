import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { NextRequest } from 'next/server';
import postgres from 'postgres';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { POST as pay } from '@/app/api/public/checkout/pay/route';
import { getSqlClient } from '@/infrastructure/db/client';
import { getCheckoutSession } from '@/modules/availability/application/checkout-session';
import { startCheckout } from '@/modules/availability/application/holds';
import { attachGuestToHold } from '@/modules/reservations/application/attach-guest';

import { guestPersonalData } from '../support/guest-profile';

vi.mock('server-only', () => ({}));
let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
let db: ReturnType<typeof postgres>;
let tenantId: string;
let unitId: string;
let day = 1;
let providerCalls = 0;
const ctx = () => ({ tenantId, actorId: 'test', actorType: 'SYSTEM' as const });
const actor = () => ({
  tenantId,
  userId: 'test-owner',
  email: 'owner@example.com',
  role: 'OWNER' as const,
});
const text =
  'Políticas de prueba: no se reciben mascotas. Las condiciones de cancelación y reintegro se informan antes de reservar.';
async function publish(body = text) {
  const { publishPolicyVersion } = await import('@/modules/policies/application/manage-policies');
  const { getPublishedPolicies } = await import('@/modules/policies/application/get-policies');
  const current = await getPublishedPolicies(tenantId);
  return publishPolicyVersion(actor(), {
    text: body,
    expectedPublishedVersionId: current?.id ?? null,
  });
}
async function pending() {
  const n = day++;
  const hold = await startCheckout(ctx(), {
    unitId,
    checkin: '2040-01-' + String(n).padStart(2, '0'),
    checkout: '2040-01-' + String(n + 1).padStart(2, '0'),
    adults: 2,
    childAges: [],
  });
  const reservation = await attachGuestToHold(ctx(), {
    holdId: hold.holdId,
    checkoutToken: hold.checkoutToken,
    contact: {
      ...guestPersonalData,
      firstName: 'Persona',
      lastName: 'Políticas',
      phone: '3870000000',
      email: 'consent-' + n + '@example.com',
    },
    origin: 'WEB',
  });
  return { ...hold, ...reservation };
}
function paymentRequest(reservation: { reservationId: string; checkoutToken: string }) {
  return new NextRequest('http://localhost/api/public/checkout/pay', {
    method: 'POST',
    headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...reservation, purpose: 'DEPOSIT' }),
  });
}
beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
  db = postgres(pg.getConnectionUri(), { prepare: false });
  for (const file of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.unsafe(readFileSync(resolve('drizzle', file), 'utf8'));
  const [tenant] =
    await db`INSERT INTO tenants(slug,name) VALUES('consent-test','Políticas') RETURNING id`;
  tenantId = tenant.id;
  const [unit] =
    await db`INSERT INTO accommodation_units(tenant_id,code,slug,name,type,capacity_total,published)
    VALUES(${tenantId},'CONSENT','consent','Cabaña políticas','CABIN',4,true) RETURNING id`;
  unitId = unit.id;
  await db`INSERT INTO base_rates(tenant_id,unit_id,min_guests,max_guests,amount_cents)
    VALUES(${tenantId},${unitId},1,4,10000000)`;
  await db`CREATE ROLE consent_runtime LOGIN PASSWORD 'test-only-consent' NOSUPERUSER NOBYPASSRLS`;
  await db`GRANT USAGE ON SCHEMA public TO consent_runtime`;
  await db`GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO consent_runtime`;
  const url = new URL(pg.getConnectionUri());
  url.username = 'consent_runtime';
  url.password = 'test-only-consent';
  vi.stubEnv('DATABASE_URL', url.toString());
  vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'consent-test');
  vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-consent-only');
  vi.stubGlobal('fetch', async () => {
    providerCalls++;
    return Response.json(
      { error: 'bad_request', message: 'Rechazo ficticio de prueba' },
      { status: 400 },
    );
  });
}, 120_000);
afterAll(async () => {
  await getSqlClient().end();
  await db?.end();
  await pg?.stop();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('no inicia una reserva nueva si todavía no hay políticas publicadas', async () => {
  await expect(
    startCheckout(ctx(), {
      unitId,
      checkin: '2040-02-01',
      checkout: '2040-02-02',
      adults: 2,
      childAges: [],
    }),
  ).rejects.toMatchObject({ code: 'POLICIES_NOT_CONFIGURED' });
  expect((await db`SELECT count(*)::int AS n FROM inventory_allocations`)[0].n).toBe(0);
});
it('rechaza un pago HTTP sin aceptación y conserva históricos sin inventar evidencia', async () => {
  const token = randomBytes(32).toString('base64url');
  const [guest] = await db`INSERT INTO guests(tenant_id,first_name,last_name,phone,email)
    VALUES(${tenantId},'Anterior','Sin consentimiento','3870000000','legacy-consent@example.com') RETURNING id`;
  const [quote] =
    await db`INSERT INTO stay_quotes(tenant_id,unit_id,checkin,checkout,adults,nights,amount_cents,deposit_cents,terms_version)
    VALUES(${tenantId},${unitId},'2040-03-01','2040-03-02',2,'[]',10000000,5000000,'v1') RETURNING id`;
  const [reservation] =
    await db`INSERT INTO reservations(tenant_id,reference,unit_id,guest_id,quote_id,checkin,checkout,adults,origin,balance_due_policy,terms_version)
    VALUES(${tenantId},${'LEGACY-' + randomUUID()},${unitId},${guest.id},${quote.id},'2040-03-01','2040-03-02',2,'WEB','AT_CHECKIN','v1') RETURNING id`;
  await db`INSERT INTO reservation_holds(tenant_id,unit_id,quote_id,reservation_id,expires_at,checkout_token_hash,status)
    VALUES(${tenantId},${unitId},${quote.id},${reservation.id},now()+interval '10 minutes',${createHash('sha256').update(token).digest('hex')},'ACTIVE')`;
  const before = providerCalls;
  const response = await pay(
    paymentRequest({ reservationId: reservation.id, checkoutToken: token }),
  );
  expect(response.status).toBe(409);
  expect((await response.json()).code).toBe('POLICY_CONSENT_REQUIRED');
  expect(providerCalls).toBe(before);
  expect(
    (
      await db`SELECT count(*)::int AS n FROM reservation_consents WHERE reservation_id=${reservation.id}`
    )[0].n,
  ).toBe(0);
  expect(
    (
      await db`SELECT count(*)::int AS n FROM payment_requests WHERE reservation_id=${reservation.id}`
    )[0].n,
  ).toBe(0);
});
it('mantiene la versión de la cotización aunque se publiquen políticas nuevas', async () => {
  const first = await publish();
  const reservation = await pending();
  const second = await publish(text + ' Versión posterior.');
  const { getCheckoutPolicy } = await import('@/modules/policies/application/get-policies');
  const { acceptReservationPolicies } =
    await import('@/modules/policies/application/accept-policies');
  expect((await getCheckoutPolicy(ctx(), reservation.checkoutToken)).policy.id).toBe(first.id);
  await expect(
    acceptReservationPolicies(ctx(), {
      checkoutToken: reservation.checkoutToken,
      policyVersionId: second.id,
      accepted: true,
    }),
  ).rejects.toMatchObject({ code: 'POLICY_VERSION_MISMATCH' });
  await expect(
    acceptReservationPolicies(ctx(), {
      checkoutToken: reservation.checkoutToken,
      policyVersionId: first.id,
      accepted: false,
    }),
  ).rejects.toThrow();
  expect(await getCheckoutSession(ctx(), reservation.checkoutToken)).toMatchObject({
    policyAccepted: false,
  });
  const accepted = await acceptReservationPolicies(ctx(), {
    checkoutToken: reservation.checkoutToken,
    policyVersionId: first.id,
    accepted: true,
    acceptedAt: '1900-01-01',
  });
  const repeated = await acceptReservationPolicies(ctx(), {
    checkoutToken: reservation.checkoutToken,
    policyVersionId: first.id,
    accepted: true,
  });
  expect(repeated.acceptedAt).toBe(accepted.acceptedAt);
  expect(new Date(accepted.acceptedAt).getUTCFullYear()).toBeGreaterThan(2020);
  expect(await getCheckoutSession(ctx(), reservation.checkoutToken)).toMatchObject({
    policyVersionId: first.id,
    policyAccepted: true,
  });
});
it('llega al proveedor únicamente después de aceptar la versión vinculada', async () => {
  const version = await publish();
  const reservation = await pending();
  const { acceptReservationPolicies } =
    await import('@/modules/policies/application/accept-policies');
  await acceptReservationPolicies(ctx(), {
    checkoutToken: reservation.checkoutToken,
    policyVersionId: version.id,
    accepted: true,
  });
  const before = providerCalls;
  expect((await pay(paymentRequest(reservation))).status).toBe(503);
  expect(providerCalls).toBe(before + 1);
});
it('impide alterar las versiones y aceptaciones registradas', async () => {
  const version = await publish();
  const reservation = await pending();
  const { acceptReservationPolicies } =
    await import('@/modules/policies/application/accept-policies');
  await acceptReservationPolicies(ctx(), {
    checkoutToken: reservation.checkoutToken,
    policyVersionId: version.id,
    accepted: true,
  });
  await expect(
    db`UPDATE policy_versions SET body='Texto alterado con longitud suficiente para publicar' WHERE id=${version.id}`,
  ).rejects.toThrow();
  await expect(
    db`UPDATE reservation_consents SET accepted_at='1900-01-01' WHERE reservation_id=${reservation.reservationId}`,
  ).rejects.toThrow();
});
it('controla permisos, tenant y publicación concurrente sin sobreescribir otra versión', async () => {
  const { publishPolicyVersion } = await import('@/modules/policies/application/manage-policies');
  const { getPublishedPolicies, getPolicyVersion } =
    await import('@/modules/policies/application/get-policies');
  const previous = await getPublishedPolicies(tenantId);
  await expect(
    publishPolicyVersion(
      { ...actor(), role: 'STAFF' },
      { text, expectedPublishedVersionId: previous!.id },
    ),
  ).rejects.toThrow();
  const [other] =
    await db`INSERT INTO tenants(slug,name) VALUES('consent-other','Otro') RETURNING id`;
  expect(await getPolicyVersion(other.id, previous!.id)).toBeNull();
  const results = await Promise.allSettled([
    publishPolicyVersion(actor(), { text: text + ' A', expectedPublishedVersionId: previous!.id }),
    publishPolicyVersion(actor(), { text: text + ' B', expectedPublishedVersionId: previous!.id }),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
});

it('conserva las condiciones aceptadas al modificar una reserva confirmada', async () => {
  const version = await publish();
  const reservation = await pending();
  const { acceptReservationPolicies } =
    await import('@/modules/policies/application/accept-policies');
  const { confirmReservation } =
    await import('@/modules/reservations/application/confirm-reservation');
  const { modifyReservation } =
    await import('@/modules/reservations/application/modify-reservation');
  await acceptReservationPolicies(ctx(), {
    checkoutToken: reservation.checkoutToken,
    policyVersionId: version.id,
    accepted: true,
  });
  await confirmReservation(ctx(), {
    reservationId: reservation.reservationId,
    exceptional: { role: 'OWNER', reason: 'Prueba administrativa sin cobro' },
  });
  await publish(text + ' Condiciones futuras.');
  await modifyReservation(ctx(), {
    reservationId: reservation.reservationId,
    unitId,
    checkin: '2040-05-01',
    checkout: '2040-05-02',
    adults: 2,
    childAges: [],
    reason: 'Cambio de fecha de prueba',
  });
  const [stored] =
    await db`SELECT r.policy_version_id,q.policy_version_id AS quoted,c.policy_version_id AS accepted
    FROM reservations r JOIN stay_quotes q ON q.id=r.quote_id
    JOIN reservation_consents c ON c.reservation_id=r.id WHERE r.id=${reservation.reservationId}`;
  expect(stored).toMatchObject({
    policy_version_id: version.id,
    quoted: version.id,
    accepted: version.id,
  });
});

it('guarda y reabre un borrador privado sin perder cambios de otro editor', async () => {
  const { getPolicyDraft, savePolicyDraft } =
    await import('@/modules/policies/application/manage-policies');
  const { getPublishedPolicies, getPolicyVersion } =
    await import('@/modules/policies/application/get-policies');
  const published = await getPublishedPolicies(tenantId);
  const draft = await savePolicyDraft(actor(), {
    text: 'Borrador privado incompleto',
    expectedRevision: null,
    expectedPublishedVersionId: published!.id,
  });
  expect((await getPolicyDraft(actor()))?.text).toBe('Borrador privado incompleto');
  expect((await getPublishedPolicies(tenantId))?.id).toBe(published!.id);
  await expect(
    savePolicyDraft(actor(), {
      text: 'Segundo editor',
      expectedRevision: null,
      expectedPublishedVersionId: published!.id,
    }),
  ).rejects.toMatchObject({ code: 'POLICY_DRAFT_CONFLICT' });
  expect((await getPolicyDraft(actor()))?.revision).toBe(draft.revision);
  await expect(getPolicyDraft({ ...actor(), role: 'STAFF' })).rejects.toThrow();
  const [other] =
    await db`INSERT INTO tenants(slug,name) VALUES('draft-other','Otro') RETURNING id`;
  expect(await getPolicyDraft({ ...actor(), tenantId: other.id })).toBeNull();
  expect(await getPolicyVersion(other.id, published!.id)).toBeNull();
});
