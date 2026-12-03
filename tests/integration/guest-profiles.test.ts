import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { NextRequest } from 'next/server';
import postgres from 'postgres';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { POST as attachPublicGuest } from '@/app/api/public/checkout/guest/route';
import { getSqlClient } from '@/infrastructure/db/client';
import { getCheckoutSession } from '@/modules/availability/application/checkout-session';
import { startCheckout } from '@/modules/availability/application/holds';
import { listAdminGuests, saveGuest } from '@/modules/guests/application/manage-guests';
import { attachGuestToHold } from '@/modules/reservations/application/attach-guest';

import { seedTestPolicies } from '../support/policies';

vi.mock('server-only', () => ({}));
let pg: Awaited<ReturnType<PostgreSqlContainer['start']>>;
let db: ReturnType<typeof postgres>;
let tenantId: string;
let unitId: string;
let sequence = 1;
const profile = {
  firstName: 'Persona',
  lastName: 'Prueba',
  email: 'profile@example.com',
  phone: '3870000000',
  documentType: 'DNI',
  documentNumber: '00123456',
  address: 'Calle de prueba 123',
  nationality: 'Argentina',
  province: 'Salta',
  country: 'Argentina',
} as const;
const ctx = () => ({ tenantId, actorId: 'test', actorType: 'SYSTEM' as const });
const actor = () => ({
  tenantId,
  userId: 'test-owner',
  email: 'owner@example.com',
  role: 'OWNER' as const,
});

async function hold() {
  const day = String(sequence++).padStart(2, '0');
  const next = String(sequence).padStart(2, '0');
  return startCheckout(ctx(), {
    unitId,
    checkin: '2036-03-' + day,
    checkout: '2036-03-' + next,
    adults: 2,
    childAges: [3],
  });
}
async function reserve(email: string) {
  const checkout = await hold();
  const reservation = await attachGuestToHold(ctx(), {
    holdId: checkout.holdId,
    checkoutToken: checkout.checkoutToken,
    contact: { ...profile, email },
    origin: 'WEB',
  });
  return { ...checkout, ...reservation };
}
beforeAll(async () => {
  pg = await new PostgreSqlContainer('postgres:16-alpine').start();
  db = postgres(pg.getConnectionUri(), { prepare: false });
  for (const filename of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.unsafe(readFileSync(resolve('drizzle', filename), 'utf8'));
  const [tenant] =
    await db`INSERT INTO tenants(slug,name) VALUES('guest-profiles','Perfiles') RETURNING id`;
  tenantId = tenant.id;
  await seedTestPolicies(db, tenantId);
  const [unit] =
    await db`INSERT INTO accommodation_units(tenant_id,code,slug,name,type,capacity_total,published)
    VALUES(${tenantId},'PROFILE','profile','Cabaña prueba','CABIN',4,true) RETURNING id`;
  unitId = unit.id;
  await db`INSERT INTO base_rates(tenant_id,unit_id,min_guests,max_guests,amount_cents)
    VALUES(${tenantId},${unitId},1,4,10000000)`;
  await db`CREATE ROLE profile_runtime LOGIN PASSWORD 'test-only-profile' NOSUPERUSER NOBYPASSRLS`;
  await db`GRANT USAGE ON SCHEMA public TO profile_runtime`;
  await db`GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO profile_runtime`;
  const url = new URL(pg.getConnectionUri());
  url.username = 'profile_runtime';
  url.password = 'test-only-profile';
  vi.stubEnv('DATABASE_URL', url.toString());
  vi.stubEnv('BAHIA_DEFAULT_TENANT_SLUG', 'guest-profiles');
}, 120_000);
afterAll(async () => {
  await getSqlClient().end();
  await db?.end();
  await pg?.stop();
  vi.unstubAllEnvs();
});
it('guarda documento con ceros, domicilio y procedencia en el checkout y el perfil nuevo', async () => {
  const reservation = await reserve('capture@example.com');
  const restored = await getCheckoutSession(ctx(), reservation.checkoutToken);
  expect(restored?.contact).toMatchObject({
    documentNumber: '00123456',
    address: 'Calle de prueba 123',
    nationality: 'Argentina',
    province: 'Salta',
    country: 'Argentina',
  });
  const [stored] = await db`SELECT to_jsonb(g)->>'document_number' AS document FROM guests g
    WHERE tenant_id=${tenantId} AND email='capture@example.com'`;
  expect(stored.document).toBe('00123456');
});
it('impide omitir el documento al invocar directamente el endpoint público', async () => {
  const checkout = await hold();
  const response = await attachPublicGuest(
    new NextRequest('http://localhost/api/public/checkout/guest', {
      method: 'POST',
      headers: { Origin: 'http://localhost', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        holdId: checkout.holdId,
        checkoutToken: checkout.checkoutToken,
        contact: { ...profile, email: 'incomplete@example.com', documentNumber: '' },
      }),
    }),
  );
  expect(response.status).toBe(400);
});
it('permite documentos extranjeros como texto y conserva el snapshot de cada estadía', async () => {
  const first = await reserve('snapshot@example.com');
  const [guest] =
    await db`SELECT id FROM guests WHERE tenant_id=${tenantId} AND email='snapshot@example.com'`;
  await saveGuest(
    actor(),
    {
      ...profile,
      email: 'snapshot@example.com',
      documentType: 'PASSPORT',
      documentNumber: 'AB001234',
      address: 'Otra dirección 456',
    },
    guest.id,
  );
  const guests = await listAdminGuests(actor());
  expect(guests.find((g) => g.id === guest.id)).toMatchObject({
    document_type: 'PASSPORT',
    document_number: 'AB001234',
    address: 'Otra dirección 456',
  });
  const restored = await getCheckoutSession(ctx(), first.checkoutToken);
  expect(restored?.contact).toMatchObject({
    documentNumber: '00123456',
    address: 'Calle de prueba 123',
  });
});
it('conserva vacíos los datos históricos que nunca se recopilaron', async () => {
  const [legacy] = await db`INSERT INTO guests(tenant_id,first_name,last_name,phone,email)
    VALUES(${tenantId},'Anterior','Sin datos','3870000000','legacy-profile@example.com') RETURNING id`;
  await saveGuest(actor(), { phone: '3870000001' }, legacy.id);
  const guests = await listAdminGuests(actor());
  expect(guests.find((g) => g.id === legacy.id)).toMatchObject({
    document_number: null,
    address: null,
    country: null,
  });
});
it('no incorpora al titular automáticamente y permite acompañantes sin cuenta ni correo', async () => {
  const first = await reserve('occupants@example.com');
  const { getReservationOccupants, saveReservationOccupants } =
    await import('@/modules/guests/application/reservation-occupants');
  expect((await getReservationOccupants(actor(), first.reservationId)).occupants).toEqual([]);
  await saveReservationOccupants(
    actor(),
    first.reservationId,
    [
      {
        kind: 'ADULT',
        role: 'COMPANION',
        profile: { ...profile, firstName: 'Acompañante', email: undefined },
      },
      { kind: 'CHILD', role: 'COMPANION', profile: { firstName: 'Menor', lastName: 'Prueba' } },
    ],
    0,
  );
  const result = await getReservationOccupants(actor(), first.reservationId);
  expect(result.occupants).toHaveLength(2);
  expect(result.occupants.map((person) => person.role)).toEqual(['COMPANION', 'COMPANION']);
  expect(result.occupants[1].profile.documentNumber).toBeNull();
});
it('rechaza exceder las personas reservadas y no altera otro registro de ocupantes', async () => {
  const first = await reserve('capacity-profile@example.com');
  const { getReservationOccupants, saveReservationOccupants } =
    await import('@/modules/guests/application/reservation-occupants');
  const person = {
    kind: 'ADULT',
    role: 'COMPANION',
    profile: { firstName: 'Persona', lastName: 'Prueba' },
  };
  await saveReservationOccupants(actor(), first.reservationId, [person], 0);
  await expect(
    saveReservationOccupants(actor(), first.reservationId, [person, person, person, person], 1),
  ).rejects.toThrow();
  expect((await getReservationOccupants(actor(), first.reservationId)).occupants).toHaveLength(1);
});
it('aplica permisos y aislamiento por tenant al padrón de una reserva', async () => {
  const reservation = await reserve('isolation-profile@example.com');
  const [other] =
    await db`INSERT INTO tenants(slug,name) VALUES('profiles-other','Otro') RETURNING id`;
  const { getReservationOccupants, saveReservationOccupants } =
    await import('@/modules/guests/application/reservation-occupants');
  await expect(
    getReservationOccupants({ ...actor(), tenantId: other.id }, reservation.reservationId),
  ).rejects.toThrow();
  await expect(
    saveReservationOccupants({ ...actor(), role: 'CLEANING' }, reservation.reservationId, [], 0),
  ).rejects.toThrow();
  expect((await getReservationOccupants(actor(), reservation.reservationId)).occupants).toEqual([]);
});

it('dos editores no pierden cambios del padrón por guardar una revisión anterior', async () => {
  const reservation = await reserve('concurrent-occupants@example.com');
  const { getReservationOccupants, saveReservationOccupants } =
    await import('@/modules/guests/application/reservation-occupants');
  const first = await getReservationOccupants(actor(), reservation.reservationId);
  const second = await getReservationOccupants(actor(), reservation.reservationId);
  expect(first.revision).toBe(0);
  const person = (name: string) => ({
    kind: 'ADULT',
    role: 'COMPANION',
    profile: { firstName: name, lastName: 'Prueba' },
  });
  await saveReservationOccupants(
    actor(),
    reservation.reservationId,
    [person('Primera')],
    first.revision,
  );
  await expect(
    saveReservationOccupants(
      actor(),
      reservation.reservationId,
      [person('Segunda')],
      second.revision,
    ),
  ).rejects.toMatchObject({ code: 'OCCUPANTS_CONFLICT' });
  const saved = await getReservationOccupants(actor(), reservation.reservationId);
  expect(saved.revision).toBe(1);
  expect(saved.occupants[0].profile.firstName).toBe('Primera');
});
it('no reduce la reserva por debajo de las personas efectivamente registradas', async () => {
  const reservation = await reserve('reduce-occupants@example.com');
  const { saveReservationOccupants } =
    await import('@/modules/guests/application/reservation-occupants');
  const person = {
    kind: 'ADULT',
    role: 'COMPANION',
    profile: { firstName: 'Persona', lastName: 'Prueba' },
  };
  await saveReservationOccupants(actor(), reservation.reservationId, [person, person], 0);
  const { confirmReservation } =
    await import('@/modules/reservations/application/confirm-reservation');
  await confirmReservation(ctx(), {
    reservationId: reservation.reservationId,
    exceptional: { role: 'OWNER', reason: 'Prueba sin cobro' },
  });
  const { modifyReservation } =
    await import('@/modules/reservations/application/modify-reservation');
  const [original] =
    await db`SELECT checkin::text,checkout::text,quote_id FROM reservations WHERE id=${reservation.reservationId}`;
  await expect(
    modifyReservation(ctx(), {
      reservationId: reservation.reservationId,
      unitId,
      checkin: original.checkin,
      checkout: original.checkout,
      adults: 1,
      childAges: [3],
      reason: 'Reducción incompatible de prueba',
    }),
  ).rejects.toMatchObject({ code: 'GUEST_CAPACITY_EXCEEDED' });
  const [current] =
    await db`SELECT adults,quote_id FROM reservations WHERE id=${reservation.reservationId}`;
  expect(current).toMatchObject({ adults: 2, quote_id: original.quote_id });
});
it('el reintento de datos espera la reserva sin bloquear primero su hold', async () => {
  const reservation = await reserve('lock-order@example.com');
  let attach: Promise<unknown> | undefined;
  let holdWasAvailable = false;
  try {
    await db.begin(async (tx) => {
      await tx`SELECT id FROM reservations WHERE id=${reservation.reservationId} FOR UPDATE`;
      attach = attachGuestToHold(ctx(), {
        holdId: reservation.holdId,
        checkoutToken: reservation.checkoutToken,
        origin: 'WEB',
        contact: { ...profile, email: 'lock-order@example.com' },
      });
      let waiting = false;
      for (let attempt = 0; attempt < 40; attempt++) {
        await tx`SELECT pg_stat_clear_snapshot()`;
        const [row] =
          await tx`SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND wait_event_type='Lock' AND query ILIKE '%reservations%') AS waiting`;
        if (row.waiting) {
          waiting = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      expect(waiting).toBe(true);
      await tx`SELECT id FROM reservation_holds WHERE id=${reservation.holdId} FOR UPDATE NOWAIT`;
      holdWasAvailable = true;
    });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === '55P03')) throw error;
  } finally {
    await attach;
  }
  expect(holdWasAvailable).toBe(true);
});
