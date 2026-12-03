import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import {
  assertTrustedOrigin,
  failResponse,
  jsonInput,
  successJson,
} from '@/infrastructure/http/route';
import {
  getReservationOccupants,
  saveReservationOccupants,
} from '@/modules/guests/application/reservation-occupants';
import { occupantInputSchema } from '@/modules/guests/domain/guest-profile';
import { getAdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import { confirmReservation } from '@/modules/reservations/application/confirm-reservation';
import { getReservationForEdit } from '@/modules/reservations/application/get-reservation-for-edit';
import { modifyReservation } from '@/modules/reservations/application/modify-reservation';
import { transitionReservation } from '@/modules/reservations/application/transition-reservation';

const command = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('occupants'),
    occupants: z.array(occupantInputSchema).max(50),
    expectedRevision: z.number().int().nonnegative(),
  }),
  z.object({ action: z.literal('confirm-exception'), reason: z.string().trim().min(3) }),
  z.object({ action: z.literal('checkin') }),
  z.object({ action: z.literal('checkout') }),
  z.object({ action: z.literal('cancel'), reason: z.string().trim().min(3) }),
  z.object({ action: z.literal('no-show'), reason: z.string().min(3) }),
  z.object({
    action: z.literal('modify'),
    unitId: z.string().uuid(),
    checkin: z.string(),
    checkout: z.string(),
    adults: z.number().int().min(1),
    childAges: z.array(z.number().int().min(0).max(17)),
    reason: z.string().min(3),
  }),
]);
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const id = z.uuid().parse((await params).id);
    const reservation = await getReservationForEdit(actor, id);
    if (!reservation)
      return NextResponse.json({ error: 'La reserva no está disponible.' }, { status: 404 });
    return successJson({ reservation, guestData: await getReservationOccupants(actor, id) });
  } catch (error) {
    return failResponse(error);
  }
}
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertTrustedOrigin(request);
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    requirePermission(actor.role, 'reservations:write');
    const id = z.uuid().parse((await params).id);
    const body = await jsonInput(request, command);
    const ctx = { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' as const };
    switch (body.action) {
      case 'occupants':
        return successJson({
          updated: true,
          revision: await saveReservationOccupants(
            actor,
            id,
            body.occupants,
            body.expectedRevision,
          ),
        });
      case 'confirm-exception':
        await confirmReservation(ctx, {
          reservationId: id,
          exceptional: { reason: body.reason, role: actor.role },
        });
        break;
      case 'checkin':
        await transitionReservation(ctx, id, 'IN_STAY');
        break;
      case 'checkout':
        await transitionReservation(ctx, id, 'COMPLETED');
        break;
      case 'cancel':
        await transitionReservation(ctx, id, 'CANCELLED', body.reason);
        break;
      case 'no-show':
        await transitionReservation(ctx, id, 'NO_SHOW', body.reason);
        break;
      case 'modify':
        await modifyReservation(ctx, { reservationId: id, ...body });
        break;
    }
    return successJson({ updated: true });
  } catch (error) {
    return failResponse(error);
  }
}
