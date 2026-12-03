import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import { guestContactSnapshot } from '@/modules/guests/domain/guest-contact';
import {
  occupantInputSchema,
  type OccupantSnapshot,
  type ReservationGuestData,
} from '@/modules/guests/domain/guest-profile';
import type { AdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import { DomainError } from '@/shared/domain-error';

export async function getReservationOccupants(
  actor: AdminActor,
  reservationId: string,
): Promise<ReservationGuestData> {
  requirePermission(actor.role, 'reservations:read');
  return runTenantTx(
    { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' },
    async (tx) => {
      const [reservation] = resultRows<{
        guest_snapshot: ReservationGuestData['booker'];
        adults: number;
        child_ages: number[];
      }>(
        await tx.execute(sql`SELECT guest_snapshot,adults,child_ages FROM reservations
        WHERE tenant_id=${actor.tenantId} AND id=${reservationId}`),
      );
      if (!reservation)
        throw new DomainError('RESERVATION_NOT_AVAILABLE', 'La reserva no está disponible.', 404);
      const occupants = resultRows<{
        id: string;
        kind: OccupantSnapshot['kind'];
        role: OccupantSnapshot['role'];
        profile_snapshot: OccupantSnapshot['profile'];
      }>(
        await tx.execute(sql`SELECT id,kind,role,profile_snapshot FROM reservation_occupants
        WHERE tenant_id=${actor.tenantId} AND reservation_id=${reservationId} ORDER BY position`),
      );
      return {
        booker: reservation.guest_snapshot,
        adults: reservation.adults,
        children: reservation.child_ages.length,
        occupants: occupants.map((person) => ({
          id: person.id,
          kind: person.kind,
          role: person.role,
          profile: person.profile_snapshot,
        })),
      };
    },
  );
}

export async function saveReservationOccupants(
  actor: AdminActor,
  reservationId: string,
  raw: unknown,
): Promise<void> {
  requirePermission(actor.role, 'reservations:write');
  const occupants = z.array(occupantInputSchema).max(50).parse(raw);
  const ctx = { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' as const };
  await runTenantTx(ctx, async (tx) => {
    const [reservation] = resultRows<{ adults: number; child_ages: number[] }>(
      await tx.execute(sql`SELECT adults,child_ages FROM reservations
        WHERE tenant_id=${actor.tenantId} AND id=${reservationId} FOR UPDATE`),
    );
    if (!reservation)
      throw new DomainError('RESERVATION_NOT_AVAILABLE', 'La reserva no está disponible.', 404);
    if (
      occupants.filter((person) => person.kind === 'ADULT').length > reservation.adults ||
      occupants.filter((person) => person.kind === 'CHILD').length >
        reservation.child_ages.length ||
      occupants.filter((person) => person.role === 'BOOKER').length > 1
    )
      throw new DomainError(
        'GUEST_CAPACITY_EXCEEDED',
        'La cantidad de huéspedes excede la capacidad de la reserva o repite al titular.',
      );
    await tx.execute(sql`DELETE FROM reservation_occupants
      WHERE tenant_id=${actor.tenantId} AND reservation_id=${reservationId}`);
    for (const [position, person] of occupants.entries()) {
      const snapshot = guestContactSnapshot({
        ...person.profile,
        phone: person.profile.phone ?? '',
        email: person.profile.email ?? undefined,
      });
      await tx.execute(sql`INSERT INTO reservation_occupants
        (tenant_id,reservation_id,position,kind,role,profile_snapshot,updated_by)
        VALUES(${actor.tenantId},${reservationId},${position},${person.kind},${person.role},
          ${JSON.stringify({ ...snapshot, phone: snapshot.phone || null, email: snapshot.email || null })}::jsonb,${actor.userId})`);
    }
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'reservation',
      entityId: reservationId,
      action: 'RESERVATION_OCCUPANTS_UPDATED',
      changes: { count: String(occupants.length) },
      correlationId: randomUUID(),
    });
  });
}
