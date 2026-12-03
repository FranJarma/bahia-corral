import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { NextRequest } from 'next/server';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { POST as startPublicCheckout } from '@/app/api/public/checkout/start/route';
import { POST as verifyGuestOtp } from '@/app/api/public/otp/verify/route';
import { getSqlClient } from '@/infrastructure/db/client';
import { getCheckoutSession } from '@/modules/availability/application/checkout-session';
import { releaseExpiredHolds, startCheckout } from '@/modules/availability/application/holds';
import { searchAvailability } from '@/modules/availability/application/search-availability';
import { createPaymentRequest } from '@/modules/payments/application/create-payment-request';
import { applyVerifiedOrder } from '@/modules/payments/application/reconcile-order';
import { attachGuestToHold } from '@/modules/reservations/application/attach-guest';
import { confirmReservation } from '@/modules/reservations/application/confirm-reservation';
import { listReservations } from '@/modules/reservations/application/list-reservations';
import { modifyReservation } from '@/modules/reservations/application/modify-reservation';
import { transitionReservation } from '@/modules/reservations/application/transition-reservation';

// El guard de Next.js no se ejecuta fuera de su runtime; la BD y los casos de uso son reales.
import { guestPersonalData } from '../support/guest-profile';
import { acceptTestPolicies, seedTestPolicies } from '../support/policies';

vi.mock('server-only', () => ({}));

let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
let db: ReturnType<typeof postgres>;
let tenantId: string;
let unitId: string;
let runtimeReady = false;
let legacyGuestIds: string[] = [];
const legacyReservationIds: string[] = [];

beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
  db = postgres(pg.getConnectionUri(), { max: 2, prepare: false });
  await db.unsafe(readFileSync(resolve('drizzle/0001-initial.sql'), 'utf8'));
  const [tenant] =
    await db`INSERT INTO tenants(slug,name) VALUES('checkout-test','Checkout test') RETURNING id`;
  tenantId = tenant.id;
  const [unit] =
    await db`INSERT INTO accommodation_units(tenant_id,code,slug,name,type,capacity_total,published)
    VALUES(${tenantId},'TEST','checkout-cabin','Cabaña de prueba','CABIN',8,true) RETURNING id`;
  unitId = unit.id;
  await db`INSERT INTO base_rates(tenant_id,unit_id,min_guests,max_guests,amount_cents)
    VALUES(${tenantId},${unitId},1,8,14000000)`;
  const legacy = await db`INSERT INTO guests(tenant_id,first_name,last_name,email,phone) VALUES
    (${tenantId},'Persona','Anterior','legacy@example.com','3870000000'),
    (${tenantId},'Persona','Anterior','LEGACY@example.com','3870000000') RETURNING id`;
  legacyGuestIds = legacy.map((row) => row.id);
  for (const guest of legacy) {
    const [quote] =
      await db`INSERT INTO stay_quotes(tenant_id,unit_id,checkin,checkout,adults,nights,amount_cents,deposit_cents,currency,terms_version)
      VALUES(${tenantId},${unitId},'2027-07-01','2027-07-02',2,'[]',14000000,7000000,'ARS','v1') RETURNING id`;
    const [reservation] =
      await db`INSERT INTO reservations(tenant_id,reference,unit_id,guest_id,quote_id,checkin,checkout,adults,origin,balance_due_policy,terms_version,status)
      VALUES(${tenantId},${'LEGACY-' + guest.id},${unitId},${guest.id},${quote.id},'2027-07-01','2027-07-02',2,'PHONE','AT_CHECKIN','v1','COMPLETED') RETURNING id`;
    legacyReservationIds.push(reservation.id);
    await db`INSERT INTO payments(tenant_id,reservation_id,amount_cents,method,provider,channel)
      VALUES(${tenantId},${reservation.id},10000,'CASH','MANUAL','MANUAL')`;
  }
  await db.unsafe(readFileSync(resolve('drizzle/0003-guest-identity.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0003-guest-identity.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0004-checkout-contact.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0007-guest-profiles.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0008-policies.sql'), 'utf8'));
  await db.unsafe(readFileSync(resolve('drizzle/0009-foundation-safety.sql'), 'utf8'));
  await seedTestPolicies(db, tenantId);
  await db`CREATE ROLE checkout_runtime LOGIN PASSWORD 'test_checkout_password' NOSUPERUSER NOBYPASSRLS`;
  await db`GRANT USAGE ON SCHEMA public TO checkout_runtime`;
  await db`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO checkout_runtime`;
  const runtimeUrl = new URL(pg.getConnectionUri());
  runtimeUrl.username = 'checkout_runtime';
  runtimeUrl.password = 'test_checkout_password';
  vi.stubEnv('DATABASE_URL', runtimeUrl.toString());
  vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'checkout-test');
  runtimeReady = true;
}, 120_000);

afterAll(async () => {
  if (runtimeReady) await getSqlClient().end();
  await db?.end();
  await pg?.stop();
  vi.unstubAllEnvs();
});

describe('Checkout real con edades de menores', () => {
  it.each([
    {
      childAges: [],
      checkin: '2027-03-01',
      checkout: '2027-03-02',
      nextCheckin: '2027-03-11',
      nextCheckout: '2027-03-12',
    },
    {
      childAges: [3],
      checkin: '2027-03-03',
      checkout: '2027-03-04',
      nextCheckin: '2027-03-13',
      nextCheckout: '2027-03-14',
    },
    {
      childAges: [3, 7],
      checkin: '2027-03-05',
      checkout: '2027-03-06',
      nextCheckin: '2027-03-15',
      nextCheckout: '2027-03-16',
    },
  ])('guarda las edades $childAges desde la cotización hasta una modificación', async (input) => {
    const ctx = { tenantId, actorId: 'checkout-tests', actorType: 'SYSTEM' as const };
    const hold = await startCheckout(ctx, {
      unitId,
      checkin: input.checkin,
      checkout: input.checkout,
      adults: 2,
      childAges: input.childAges,
    });
    expect(hold.totalCents).toBe('14000000');
    expect(hold.depositCents).toBe('7000000');
    const [quote] = await db`SELECT child_ages,nights FROM stay_quotes WHERE id=${hold.quoteId}`;
    expect(quote.child_ages).toEqual(input.childAges);
    expect(quote.nights).toEqual([
      { date: input.checkin, amountCents: '14000000', source: 'BASE' },
    ]);

    const { reservationId } = await attachGuestToHold(ctx, {
      holdId: hold.holdId,
      checkoutToken: hold.checkoutToken,
      origin: 'WEB',
      contact: {
        ...guestPersonalData,
        firstName: 'Prueba',
        lastName: 'Checkout',
        email: 'checkout@example.com',
        phone: '3870000000',
      },
    });
    const [reservation] =
      await db`SELECT child_ages,status FROM reservations WHERE id=${reservationId}`;
    expect(reservation.child_ages).toEqual(input.childAges);
    expect(reservation.status).toBe('PENDING_CONFIRMATION');

    await confirmReservation(ctx, {
      reservationId,
      exceptional: { role: 'OWNER', reason: 'Prueba de reserva administrativa sin seña' },
    });
    await modifyReservation(ctx, {
      reservationId,
      unitId,
      checkin: input.nextCheckin,
      checkout: input.nextCheckout,
      adults: 2,
      childAges: input.childAges,
      reason: 'Prueba de cambio de fechas',
    });
    const [changed] =
      await db`SELECT child_ages,checkin::text AS checkin FROM reservations WHERE id=${reservationId}`;
    expect(changed.child_ages).toEqual(input.childAges);
    expect(changed.checkin).toBe(input.nextCheckin);
  });
});

const checkoutContext = () => ({
  tenantId,
  actorId: 'checkout-tests',
  actorType: 'SYSTEM' as const,
});
const guestContact = (email: string) => ({
  ...guestPersonalData,
  firstName: 'Persona',
  lastName: 'Prueba',
  email,
  phone: '3870000000',
});
async function checkoutAt(checkin: string) {
  return startCheckout(checkoutContext(), {
    unitId,
    checkin,
    checkout: new Date(Date.parse(checkin) + 86400000).toISOString().slice(0, 10),
    adults: 2,
    childAges: [],
  });
}
async function identify(hold: Awaited<ReturnType<typeof startCheckout>>, email: string) {
  const result = await attachGuestToHold(checkoutContext(), {
    holdId: hold.holdId,
    checkoutToken: hold.checkoutToken,
    origin: 'WEB',
    contact: guestContact(email),
  });
  await acceptTestPolicies(checkoutContext(), hold.checkoutToken);
  return result;
}

describe('Continuidad de la reserva y vencimiento', () => {
  it('un reintento de contacto conserva la misma reserva y el mismo huésped', async () => {
    const hold = await checkoutAt('2027-06-01');
    const first = await identify(hold, 'retry@example.com');
    const retry = await identify(hold, 'retry@example.com');
    expect(retry).toEqual(first);
    const [counts] =
      await db`SELECT count(*)::int AS count FROM reservations WHERE quote_id=${hold.quoteId}`;
    expect(counts.count).toBe(1);
  });

  it('dos intentos concurrentes del mismo correo no crean dos reservas pendientes', async () => {
    const first = await checkoutAt('2027-06-03'),
      second = await checkoutAt('2027-06-05');
    const results = await Promise.allSettled([
      identify(first, 'concurrent@example.com'),
      identify(second, 'CONCURRENT@example.com'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const [counts] =
      await db`SELECT count(*)::int AS count FROM reservations r JOIN guests g ON g.id=r.guest_id
      WHERE lower(trim(g.email))='concurrent@example.com' AND r.status='PENDING_CONFIRMATION'`;
    expect(counts.count).toBe(1);
    const [guests] =
      await db`SELECT count(*)::int AS count FROM guests WHERE lower(trim(email))='concurrent@example.com'`;
    expect(guests.count).toBe(1);
  });

  it('al vencer un intento lo archiva y permite otro sin duplicar al huésped', async () => {
    const first = await checkoutAt('2027-06-07');
    const old = await identify(first, 'reuse@example.com');
    await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${first.holdId}`;
    const rows = await listReservations(checkoutContext());
    expect(rows.find((r) => r.id === old.reservationId)?.status).toBe('NOT_COMPLETED');
    const second = await checkoutAt('2027-06-07');
    const next = await identify(second, 'REUSE@example.com');
    expect(next.reservationId).not.toBe(old.reservationId);
    const ids =
      await db`SELECT DISTINCT guest_id FROM reservations WHERE id IN (${old.reservationId},${next.reservationId})`;
    expect(ids).toHaveLength(1);
  });

  it('una búsqueda libera disponibilidad vencida sin depender del worker', async () => {
    const hold = await checkoutAt('2027-06-09');
    await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${hold.holdId}`;
    const units = await searchAvailability(checkoutContext(), {
      checkin: '2027-06-09',
      checkout: '2027-06-10',
      guests: 2,
    });
    expect(units.some((u) => u.id === unitId)).toBe(true);
    const [stored] = await db`SELECT status FROM reservation_holds WHERE id=${hold.holdId}`;
    expect(stored.status).toBe('EXPIRED');
  });

  it.each(['VERIFYING', 'UNCERTAIN'])(
    'no libera un pago en estado %s aunque venza el plazo',
    async (status) => {
      const date = status === 'VERIFYING' ? '2027-06-11' : '2027-06-13';
      const hold = await checkoutAt(date),
        reservation = await identify(hold, status.toLowerCase() + '@example.com');
      await db`UPDATE reservation_holds SET status=${status},payment_started_at=now()-interval '20 minutes',
      expires_at=now()-interval '10 minutes',verification_deadline=now()-interval '5 minutes' WHERE id=${hold.holdId}`;
      await releaseExpiredHolds(checkoutContext());
      const [stored] =
        await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
      expect(stored.status).toBe('PENDING_CONFIRMATION');
      const [allocation] =
        await db`SELECT active FROM inventory_allocations WHERE hold_id=${hold.holdId}`;
      expect(allocation.active).toBe(true);
    },
  );
});

it('un proveedor sin configurar no marca un pago como iniciado', async () => {
  vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', '');
  const hold = await checkoutAt('2027-06-15');
  const reservation = await identify(hold, 'no-provider@example.com');
  await expect(
    createPaymentRequest(checkoutContext(), {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT',
    }),
  ).rejects.toThrow();
  const [stored] =
    await db`SELECT status,payment_started_at FROM reservation_holds WHERE id=${hold.holdId}`;
  expect(stored.status).toBe('ACTIVE');
  expect(stored.payment_started_at).toBeNull();
  const [requests] =
    await db`SELECT count(*)::int AS count FROM payment_requests WHERE reservation_id=${reservation.reservationId}`;
  expect(requests.count).toBe(0);
});

it('la consolidación conserva las reservas y pagos existentes y es repetible', async () => {
  const guests =
    await db`SELECT id,merged_into_id FROM guests WHERE id IN (${legacyGuestIds[0]},${legacyGuestIds[1]})`;
  expect(guests).toHaveLength(2);
  expect(guests.filter((g) => g.merged_into_id === null)).toHaveLength(1);
  const rows =
    await db`SELECT DISTINCT guest_id FROM reservations WHERE id IN (${legacyReservationIds[0]},${legacyReservationIds[1]})`;
  expect(rows).toHaveLength(1);
  const [payments] = await db`SELECT count(*)::int AS count,sum(amount_cents)::text AS paid
    FROM payments WHERE reservation_id IN (${legacyReservationIds[0]},${legacyReservationIds[1]})`;
  expect(payments.count).toBe(2);
  expect(payments.paid).toBe('20000');
  const [audit] =
    await db`SELECT count(*)::int AS count FROM audit_events WHERE action='GUEST_CONSOLIDATED'`;
  expect(audit.count).toBe(1);
});

it('un OTP válido recupera sólo el checkout de esa reserva en otro dispositivo', async () => {
  const secret = 'isolated-checkout-otp-secret-for-tests';
  vi.stubEnv('BETTER_AUTH_SECRET', secret);
  const hold = await checkoutAt('2027-06-17');
  const reservation = await identify(hold, 'recover@example.com');
  const id = randomUUID(),
    code = '123456';
  const codeHash = createHmac('sha256', secret)
    .update(id + ':' + code)
    .digest('hex');
  await db`INSERT INTO guest_otp_challenges(id,tenant_id,reservation_id,email,code_hash,expires_at)
    VALUES(${id},${tenantId},${reservation.reservationId},'recover@example.com',${codeHash},now()+interval '5 minutes')`;
  const response = await verifyGuestOtp(
    new NextRequest('http://localhost/api/public/otp/verify', {
      method: 'POST',
      headers: { origin: 'http://localhost', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reference: reservation.reference,
        email: 'recover@example.com',
        code,
      }),
    }),
  );
  expect(response.status).toBe(200);
  const token = response.cookies.get('bahia_checkout')?.value;
  const session = await getCheckoutSession(checkoutContext(), token);
  expect(session?.reservationId).toBe(reservation.reservationId);
  expect(session?.expiresAt).toBe(hold.expiresAt);
  expect(await getCheckoutSession(checkoutContext(), 'x'.repeat(43))).toBeNull();
  // La credencial antigua queda invalidada tras la recuperación verificada.
  expect(await getCheckoutSession(checkoutContext(), hold.checkoutToken)).toBeNull();
});

it('reutilizar un correo no revela el teléfono ni el nombre del contacto anterior', async () => {
  await db`INSERT INTO guests(tenant_id,first_name,last_name,email,phone)
    VALUES(${tenantId},'Contacto','Privado','privacy@example.com','3871111111')`;
  const hold = await checkoutAt('2027-06-19');
  await attachGuestToHold(checkoutContext(), {
    holdId: hold.holdId,
    checkoutToken: hold.checkoutToken,
    origin: 'WEB',
    contact: {
      ...guestPersonalData,
      firstName: 'Solicitante',
      lastName: 'Nuevo',
      email: 'privacy@example.com',
      phone: '3872222222',
    },
  });
  const session = await getCheckoutSession(checkoutContext(), hold.checkoutToken);
  expect(session?.contact?.firstName).toBe('Solicitante');
  expect(session?.contact?.phone).toBe('3872222222');
  const [stored] =
    await db`SELECT first_name,phone FROM guests WHERE email='privacy@example.com' AND merged_into_id IS NULL`;
  expect(stored.first_name).toBe('Contacto');
  expect(stored.phone).toBe('3871111111');
});

it('el checkout devuelve un conflicto claro y revierte el intento de reservar una unidad bloqueada', async () => {
  const payload = {
    unitId,
    checkin: '2027-08-01',
    checkout: '2027-08-02',
    adults: 2,
    childAges: [],
  };
  await startCheckout(checkoutContext(), payload);
  const response = await startPublicCheckout(
    new NextRequest('http://localhost/api/public/checkout/start', {
      method: 'POST',
      headers: { origin: 'http://localhost', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
  expect(response.status).toBe(409);
  const data = await response.json();
  expect(data.code).toBe('ACCOMMODATION_UNAVAILABLE');
  expect(data.error).toMatch(/no está disponible/);
  const [counts] = await db`SELECT count(*)::int AS count FROM stay_quotes
    WHERE tenant_id=${tenantId} AND unit_id=${unitId} AND checkin='2027-08-01'`;
  expect(counts.count).toBe(1);
});

describe('Anulación administrativa de reservas pendientes', () => {
  it.each([
    { status: 'ACTIVE', date: '2027-08-10' },
    { status: 'VERIFYING', date: '2027-08-12' },
    { status: 'UNCERTAIN', date: '2027-08-14' },
  ])(
    'anula un hold $status, libera la cabaña y conserva el historial',
    async ({ status, date }) => {
      const hold = await checkoutAt(date);
      const reservation = await identify(hold, status.toLowerCase() + '-cancel@example.com');
      await db`UPDATE reservation_holds SET status=${status},
      payment_started_at=${status === 'ACTIVE' ? null : new Date()} WHERE id=${hold.holdId}`;
      await db`INSERT INTO outbox_jobs(tenant_id,kind,entity_id,due_at) VALUES
      (${tenantId},'BALANCE_REMINDER_48H',${reservation.reservationId},now()),
      (${tenantId},'LATE_MANUAL_PAYMENT',${reservation.reservationId},now())`;
      await transitionReservation(
        checkoutContext(),
        reservation.reservationId,
        'CANCELLED',
        '  Solicitud del huésped  ',
      );
      await transitionReservation(
        checkoutContext(),
        reservation.reservationId,
        'CANCELLED',
        'Reintento de la operación',
      );
      const [stored] =
        await db`SELECT status,guest_id FROM reservations WHERE id=${reservation.reservationId}`;
      expect(stored.status).toBe('CANCELLED');
      const [storedHold] =
        await db`SELECT status,checkout_token_hash FROM reservation_holds WHERE id=${hold.holdId}`;
      expect(storedHold.status).toBe('REJECTED');
      expect(storedHold.checkout_token_hash).toBeNull();
      const [allocation] =
        await db`SELECT active FROM inventory_allocations WHERE hold_id=${hold.holdId}`;
      expect(allocation.active).toBe(false);
      const audit =
        await db`SELECT reason FROM audit_events WHERE entity_id=${reservation.reservationId} AND action='CANCELLED'`;
      expect(audit).toHaveLength(1);
      expect(audit[0].reason).toBe('Solicitud del huésped');
      const jobs =
        await db`SELECT kind,status FROM outbox_jobs WHERE entity_id=${reservation.reservationId}`;
      expect(jobs.find((j) => j.kind === 'BALANCE_REMINDER_48H')?.status).toBe('CANCELLED');
      expect(jobs.find((j) => j.kind === 'LATE_MANUAL_PAYMENT')?.status).toBe('PENDING');
      expect(await getCheckoutSession(checkoutContext(), hold.checkoutToken)).toBeNull();
      await releaseExpiredHolds(checkoutContext());
      const rows = await listReservations(checkoutContext());
      expect(rows.find((r) => r.id === reservation.reservationId)?.status).toBe('CANCELLED');
      const next = await identify(
        await checkoutAt(date),
        status.toLowerCase() + '-cancel@example.com',
      );
      const [newReservation] =
        await db`SELECT guest_id FROM reservations WHERE id=${next.reservationId}`;
      expect(next.reservationId).not.toBe(reservation.reservationId);
      expect(newReservation.guest_id).toBe(stored.guest_id);
    },
  );

  it('exige un motivo real antes de anular', async () => {
    const hold = await checkoutAt('2027-08-16');
    const reservation = await identify(hold, 'cancel-reason@example.com');
    for (const reason of [undefined, '', '   ', 'ab']) {
      await expect(
        transitionReservation(checkoutContext(), reservation.reservationId, 'CANCELLED', reason),
      ).rejects.toThrow(/motivo/i);
    }
    const [stored] =
      await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
    expect(stored.status).toBe('PENDING_CONFIRMATION');
    const [allocation] =
      await db`SELECT active FROM inventory_allocations WHERE hold_id=${hold.holdId}`;
    expect(allocation.active).toBe(true);
  });

  it('no permite anular una reserva de otro complejo', async () => {
    const hold = await checkoutAt('2027-08-18');
    const reservation = await identify(hold, 'cancel-isolation@example.com');
    const [other] =
      await db`INSERT INTO tenants(slug,name) VALUES('other-cancellation','Otro complejo') RETURNING id`;
    await expect(
      transitionReservation(
        { ...checkoutContext(), tenantId: other.id },
        reservation.reservationId,
        'CANCELLED',
        'Sin acceso',
      ),
    ).rejects.toThrow();
    const [stored] =
      await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
    expect(stored.status).toBe('PENDING_CONFIRMATION');
  });

  it('registra una acreditación tardía una sola vez sin reactivar la reserva anulada', async () => {
    const hold = await checkoutAt('2027-08-20');
    const reservation = await identify(hold, 'cancel-late-payment@example.com');
    const orderId = 'cancel-late-' + randomUUID();
    await db`INSERT INTO payment_requests(tenant_id,reservation_id,quote_id,amount_cents,purpose,provider_order_id,status)
      VALUES(${tenantId},${reservation.reservationId},${hold.quoteId},7000000,'DEPOSIT',${orderId},'PROCESSING')`;
    await db`UPDATE reservation_holds SET status='VERIFYING',payment_started_at=now() WHERE id=${hold.holdId}`;
    await transitionReservation(
      checkoutContext(),
      reservation.reservationId,
      'CANCELLED',
      'Solicitud administrativa',
    );
    const order = {
      id: orderId,
      status: 'APPROVED' as const,
      amountCents: 7000000n,
      paymentId: randomUUID(),
      paymentMethod: 'CREDIT',
    };
    expect(await applyVerifiedOrder(checkoutContext(), order)).toBe('CONFLICT');
    expect(await applyVerifiedOrder(checkoutContext(), order)).toBe('CONFLICT');
    await applyVerifiedOrder(checkoutContext(), { ...order, status: 'PROCESSING' });
    const [stored] =
      await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
    expect(stored.status).toBe('CANCELLED');
    const [payment] =
      await db`SELECT count(*)::int AS count,sum(amount_cents)::text AS amount FROM payments WHERE reservation_id=${reservation.reservationId}`;
    expect(payment.count).toBe(1);
    expect(payment.amount).toBe('7000000');
    const [request] =
      await db`SELECT status FROM payment_requests WHERE provider_order_id=${orderId}`;
    expect(request.status).toBe('APPROVED');
    const [allocation] = await db`SELECT count(*)::int AS count FROM inventory_allocations
      WHERE active AND (hold_id=${hold.holdId} OR reservation_id=${reservation.reservationId})`;
    expect(allocation.count).toBe(0);
    const incidents =
      await db`SELECT id FROM outbox_jobs WHERE entity_id=${reservation.reservationId} AND kind='PAYMENT_AFTER_CANCELLATION'`;
    expect(incidents).toHaveLength(1);
  });

  it('serializa la anulación y la acreditación concurrentes sin perder el pago', async () => {
    const hold = await checkoutAt('2027-08-22');
    const reservation = await identify(hold, 'cancel-race@example.com');
    const orderId = 'cancel-race-' + randomUUID();
    await db`INSERT INTO payment_requests(tenant_id,reservation_id,quote_id,amount_cents,purpose,provider_order_id)
      VALUES(${tenantId},${reservation.reservationId},${hold.quoteId},7000000,'DEPOSIT',${orderId})`;
    await Promise.all([
      transitionReservation(
        checkoutContext(),
        reservation.reservationId,
        'CANCELLED',
        'Anulación concurrente',
      ),
      applyVerifiedOrder(checkoutContext(), {
        id: orderId,
        status: 'APPROVED',
        amountCents: 7000000n,
        paymentId: randomUUID(),
        paymentMethod: 'CREDIT',
      }),
    ]);
    const [stored] =
      await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
    expect(stored.status).toBe('CANCELLED');
    const [allocation] = await db`SELECT count(*)::int AS count FROM inventory_allocations
      WHERE active AND (hold_id=${hold.holdId} OR reservation_id=${reservation.reservationId})`;
    expect(allocation.count).toBe(0);
    const [payment] =
      await db`SELECT count(*)::int AS count FROM payments WHERE reservation_id=${reservation.reservationId}`;
    expect(payment.count).toBe(1);
  });
});

describe('inicio de pago frente a errores del proveedor', () => {
  it('un rechazo de autorización permite reintentar sin dejar el hold en verificación', async () => {
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-provider-token');
    const hold = await checkoutAt('2027-09-01');
    const reservation = await identify(hold, 'payment-denied@example.com');
    vi.stubGlobal('fetch', async () =>
      Response.json(
        {
          code: 'PA_UNAUTHORIZED_RESULT_FROM_POLICIES',
          message: 'At least one policy returned UNAUTHORIZED.',
        },
        { status: 403 },
      ),
    );
    const input = {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT' as const,
    };
    try {
      await expect(createPaymentRequest(checkoutContext(), input)).rejects.toMatchObject({
        status: 403,
      });
      const [stored] =
        await db`SELECT status,payment_started_at,verification_deadline FROM reservation_holds WHERE id=${hold.holdId}`;
      expect(stored.status).toBe('ACTIVE');
      expect(stored.payment_started_at).toBeNull();
      expect(stored.verification_deadline).toBeNull();
      const [request] =
        await db`SELECT status FROM payment_requests WHERE reservation_id=${reservation.reservationId}`;
      expect(request.status).toBe('REJECTED');

      vi.stubGlobal('fetch', async () =>
        Response.json(
          {
            id: 'ORDTESTRETRY',
            checkout_url:
              'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDTESTRETRY',
            status: 'created',
          },
          { status: 201 },
        ),
      );
      const retry = await createPaymentRequest(checkoutContext(), input);
      expect(retry.checkoutUrl).toContain('ORDTESTRETRY');
      const [active] = await db`SELECT status FROM reservation_holds WHERE id=${hold.holdId}`;
      expect(active.status).toBe('VERIFYING');
      const again = await createPaymentRequest(checkoutContext(), input);
      expect(again).toEqual(retry);
      const [count] =
        await db`SELECT count(*)::int AS total FROM payment_requests WHERE reservation_id=${reservation.reservationId}`;
      expect(count.total).toBe(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('un resultado incierto conserva la disponibilidad y evita crear un segundo cobro', async () => {
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-provider-token');
    const hold = await checkoutAt('2027-09-03');
    const reservation = await identify(hold, 'payment-uncertain@example.com');
    vi.stubGlobal('fetch', async () => Response.json({ code: 'internal_error' }, { status: 500 }));
    const input = {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT' as const,
    };
    try {
      await expect(createPaymentRequest(checkoutContext(), input)).rejects.toMatchObject({
        status: 500,
      });
      const [stored] =
        await db`SELECT status,payment_started_at FROM reservation_holds WHERE id=${hold.holdId}`;
      expect(stored.status).toBe('VERIFYING');
      expect(stored.payment_started_at).not.toBeNull();
      await expect(createPaymentRequest(checkoutContext(), input)).rejects.toThrow(/verificando/i);
      const [count] =
        await db`SELECT count(*)::int AS total FROM payment_requests WHERE reservation_id=${reservation.reservationId}`;
      expect(count.total).toBe(1);
      const [request] =
        await db`SELECT status FROM payment_requests WHERE reservation_id=${reservation.reservationId}`;
      expect(request.status).toBe('UNCERTAIN');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it('envía a Mercado Pago el alojamiento y el nombre del contacto actual en lugar del código de reserva', async () => {
  vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-provider-token');
  const email = 'reservation-title@example.com';
  await db`INSERT INTO guests(tenant_id,first_name,last_name,email,phone)
    VALUES(${tenantId},'Contacto','Anterior',${email},'3870000000')`;
  const hold = await checkoutAt('2027-10-01');
  const reservation = await attachGuestToHold(checkoutContext(), {
    holdId: hold.holdId,
    checkoutToken: hold.checkoutToken,
    origin: 'WEB',
    contact: {
      ...guestPersonalData,
      firstName: 'Persona',
      lastName: 'Reservante',
      email,
      phone: '3870000000',
    },
  });
  await acceptTestPolicies(checkoutContext(), hold.checkoutToken);
  const payloads: Array<{ description: string; items: Array<{ title: string }> }> = [];
  vi.stubGlobal('fetch', async (_url: RequestInfo | URL, init?: RequestInit) => {
    payloads.push(JSON.parse(String(init?.body)));
    return Response.json(
      {
        id: 'ORDTESTTITLE',
        checkout_url: 'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDTESTTITLE',
        status: 'created',
      },
      { status: 201 },
    );
  });
  try {
    await createPaymentRequest(checkoutContext(), {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT',
    });
    expect(payloads[0].description).toBe('Reserva Cabaña de prueba - Persona Reservante');
    expect(payloads[0].items[0].title).toBe('Reserva Cabaña de prueba - Persona Reservante');
    expect(payloads[0].description).not.toContain(reservation.reference);
    expect(payloads[0].description).not.toContain('Contacto Anterior');
  } finally {
    vi.unstubAllGlobals();
  }
});

describe('Vencimiento con una orden externa iniciada', () => {
  async function unpaidCheckout(
    date: string,
    terminalStatus: 'created' | 'failed' | 'processing' | 'processed',
  ) {
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-provider-token');
    const hold = await checkoutAt(date);
    const reservation = await identify(hold, 'expiration-' + date + '@example.com');
    const orderId = 'ORDEXPIRY' + date.replaceAll('-', '');
    let canceled = false;
    vi.stubGlobal('fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
      const endpoint = String(url);
      if (endpoint.endsWith('/v1/orders') && init?.method === 'POST')
        return Response.json(
          {
            id: orderId,
            status: 'created',
            checkout_url: 'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=' + orderId,
          },
          { status: 201 },
        );
      if (endpoint.endsWith('/' + orderId + '/cancel') && init?.method === 'POST') canceled = true;
      if (!endpoint.includes(orderId)) throw new Error('Petición de proveedor inesperada');
      return Response.json({
        id: orderId,
        status: canceled ? 'canceled' : terminalStatus,
        total_paid_amount: terminalStatus === 'processed' ? '70000.00' : '0.00',
        transactions: {
          payments:
            terminalStatus === 'processed'
              ? [{ id: 'PAY' + orderId, status: 'processed', payment_method: { id: 'master' } }]
              : terminalStatus === 'processing'
                ? [{ id: 'PAY' + orderId, status: 'processing' }]
                : [],
        },
      });
    });
    await createPaymentRequest(checkoutContext(), {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT',
    });
    await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${hold.holdId}`;
    return { hold, reservation };
  }
  it.each(['created', 'failed'] as const)(
    'libera las mismas fechas tras diez minutos con una orden %s sin cobrar',
    async (status) => {
      const date = status === 'created' ? '2032-01-01' : '2032-01-03';
      try {
        const { hold, reservation } = await unpaidCheckout(date, status);
        const units = await searchAvailability(checkoutContext(), {
          checkin: date,
          checkout: new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10),
          guests: 2,
        });
        expect(units.some((u) => u.id === unitId)).toBe(true);
        const [saved] =
          await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
        expect(saved.status).toBe('NOT_COMPLETED');
        const [allocation] =
          await db`SELECT active FROM inventory_allocations WHERE hold_id=${hold.holdId}`;
        expect(allocation.active).toBe(false);
        const next = await checkoutAt(date);
        expect(next.holdId).not.toBe(hold.holdId);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
  it.each(['processing', 'processed'] as const)(
    'conserva la ocupación si el proveedor informa un cobro %s',
    async (status) => {
      const date = status === 'processing' ? '2032-01-05' : '2032-01-07';
      try {
        const { reservation } = await unpaidCheckout(date, status);
        const units = await searchAvailability(checkoutContext(), {
          checkin: date,
          checkout: new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10),
          guests: 2,
        });
        expect(units.some((u) => u.id === unitId)).toBe(false);
        const [saved] =
          await db`SELECT status FROM reservations WHERE id=${reservation.reservationId}`;
        expect(saved.status).toBe(status === 'processed' ? 'CONFIRMED' : 'PENDING_CONFIRMATION');
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

it('un enlace guardado no permite volver a iniciar el pago después del plazo original', async () => {
  vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-provider-token');
  const hold = await checkoutAt('2032-02-01');
  const reservation = await identify(hold, 'expired-link@example.com');
  vi.stubGlobal('fetch', async () =>
    Response.json(
      {
        id: 'ORDOLDLINK',
        status: 'created',
        checkout_url: 'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDOLDLINK',
      },
      { status: 201 },
    ),
  );
  try {
    const input = {
      reservationId: reservation.reservationId,
      checkoutToken: hold.checkoutToken,
      purpose: 'DEPOSIT' as const,
    };
    await createPaymentRequest(checkoutContext(), input);
    await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${hold.holdId}`;
    await expect(createPaymentRequest(checkoutContext(), input)).rejects.toThrow(/venció/i);
  } finally {
    vi.unstubAllGlobals();
  }
});
