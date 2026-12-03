import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

import { sql } from 'drizzle-orm';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import { getDefaultTenantId } from '@/infrastructure/db/get-tenant';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import { releaseExpiredHolds } from '@/modules/availability/application/holds';

import { getVerifiedGuestEmail } from './email-access';

/** La sesión prueba el correo; nunca se autoriza una recuperación sólo por escribirlo. */
export async function recoverEmailCheckout(
  token: string,
  reference?: string,
  expectedEmail?: string,
): Promise<string | null> {
  const email = await getVerifiedGuestEmail(token);
  if (!email || (expectedEmail && expectedEmail.trim().toLowerCase() !== email)) return null;
  const ctx = {
    tenantId: await getDefaultTenantId(),
    actorId: 'guest-email',
    actorType: 'SYSTEM' as const,
  };
  await releaseExpiredHolds(ctx);
  return runTenantTx(ctx, async (tx) => {
    const [hold] = resultRows<{ id: string; reservation_id: string }>(
      await tx.execute(sql`
      SELECT h.id,h.reservation_id FROM reservation_holds h
        JOIN reservations r ON r.tenant_id=h.tenant_id AND r.id=h.reservation_id
        JOIN guests g ON g.tenant_id=r.tenant_id AND g.id=r.guest_id
      WHERE h.tenant_id=${ctx.tenantId} AND r.access_email=${email}
        AND r.status='PENDING_CONFIRMATION'
        AND (h.status IN ('VERIFYING','UNCERTAIN') OR (h.status='ACTIVE' AND h.expires_at>now()))
        ${reference ? sql`AND r.reference=${reference}` : sql``}
      ORDER BY r.created_at DESC LIMIT 1 FOR UPDATE OF r,h`),
    );
    if (!hold) return null;
    const checkoutToken = randomBytes(32).toString('base64url');
    await tx.execute(sql`UPDATE reservation_holds SET checkout_token_hash=${createHash('sha256').update(checkoutToken).digest('hex')}
      WHERE tenant_id=${ctx.tenantId} AND id=${hold.id}`);
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'reservation',
      entityId: hold.reservation_id,
      action: 'CHECKOUT_RECOVERED_WITH_EMAIL_OTP',
      correlationId: hold.id,
    });
    return checkoutToken;
  });
}
