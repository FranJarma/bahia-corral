import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import { findGuestByContact } from '@/modules/guests/application/resolve-guest';
import { normalizeGuestContact } from '@/modules/guests/domain/guest-contact';
import { editableGuestSchema, guestProfileSchema } from '@/modules/guests/domain/guest-profile';
import type { AdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';

export type AdminGuest = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  document_type: 'DNI' | 'PASSPORT' | 'OTHER' | null;
  document_number: string | null;
  address: string | null;
  nationality: string | null;
  province: string | null;
  country: string | null;
};
export async function listAdminGuests(actor: AdminActor) {
  requirePermission(actor.role, 'reservations:read');
  return runTenantTx(
    { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' },
    async (tx) =>
      resultRows<AdminGuest>(
        await tx.execute(sql`SELECT id,first_name,last_name,phone,email,
      document_type,document_number,address,nationality,province,country FROM guests
      WHERE tenant_id=${actor.tenantId} AND merged_into_id IS NULL ORDER BY created_at DESC LIMIT 250`),
      ),
  );
}
export async function saveGuest(actor: AdminActor, raw: unknown, id?: string) {
  requirePermission(actor.role, 'reservations:write');
  const ctx = { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' as const };
  return runTenantTx(ctx, async (tx) => {
    const [old] = id
      ? resultRows<AdminGuest>(
          await tx.execute(sql`SELECT id,first_name,last_name,phone,email,
        document_type,document_number,address,nationality,province,country FROM guests
        WHERE tenant_id=${actor.tenantId} AND id=${id} AND merged_into_id IS NULL FOR UPDATE`),
        )
      : [];
    if (id && !old) throw new Error('El huésped no está disponible.');
    const previous = old
      ? {
          firstName: old.first_name,
          lastName: old.last_name,
          phone: old.phone,
          email: old.email ?? '',
          documentType: old.document_type,
          documentNumber: old.document_number,
          address: old.address,
          nationality: old.nationality,
          province: old.province,
          country: old.country,
        }
      : { email: '' };
    const values = { ...previous, ...editableGuestSchema.partial().parse(raw) };
    const data = id ? editableGuestSchema.parse(values) : guestProfileSchema.parse(values);
    const clean = normalizeGuestContact(data);
    const existing = await findGuestByContact(tx, actor.tenantId, data);
    if (existing && existing.id !== id)
      throw new Error(
        'Ya existe un huésped con ese correo o contacto. Buscalo en el listado para editarlo.',
      );
    const guestId = id ?? randomUUID();
    if (id)
      await tx.execute(sql`UPDATE guests SET first_name=${clean.firstName},last_name=${clean.lastName},
        phone=${clean.phone},email=${clean.email},document_type=${clean.documentType},
        document_number=${clean.documentNumber},address=${clean.address},nationality=${clean.nationality},
        province=${clean.province},country=${clean.country} WHERE tenant_id=${actor.tenantId} AND id=${id}`);
    else
      await tx.execute(sql`INSERT INTO guests(id,tenant_id,first_name,last_name,phone,email,
        document_type,document_number,address,nationality,province,country)
        VALUES(${guestId},${actor.tenantId},${clean.firstName},${clean.lastName},${clean.phone},${clean.email},
        ${clean.documentType},${clean.documentNumber},${clean.address},${clean.nationality},${clean.province},${clean.country})`);
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'guest',
      entityId: guestId,
      action: id ? 'GUEST_UPDATED' : 'GUEST_CREATED',
      correlationId: randomUUID(),
    });
    return { id: guestId };
  });
}
