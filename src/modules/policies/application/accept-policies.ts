import 'server-only';

import { createHash, randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import {
  resultRows,
  runTenantTx,
  type TenantContext,
  type TenantTx,
} from '@/infrastructure/db/tenant-transaction';
import {
  consentInputSchema,
  matchesPolicyVersion,
  POLICY_CONSENT_LABEL,
} from '@/modules/policies/domain/consent';
import { DomainError } from '@/shared/domain-error';

export async function acceptReservationPolicies(ctx: TenantContext, raw: unknown) {
  const input = consentInputSchema.parse(raw);
  return runTenantTx(ctx, async (tx) => {
    const [reservation] = resultRows<{
      id: string;
      policy_version_id: string | null;
      quote_policy: string | null;
    }>(
      await tx.execute(sql`SELECT r.id,r.policy_version_id,q.policy_version_id AS quote_policy
        FROM reservations r JOIN reservation_holds h ON h.tenant_id=r.tenant_id AND h.reservation_id=r.id
        JOIN stay_quotes q ON q.tenant_id=h.tenant_id AND q.id=h.quote_id
        WHERE r.tenant_id=${ctx.tenantId} AND r.status='PENDING_CONFIRMATION'
          AND h.checkout_token_hash=${createHash('sha256').update(input.checkoutToken).digest('hex')}
        FOR UPDATE OF r`),
    );
    if (!reservation)
      throw new DomainError('CHECKOUT_NOT_AVAILABLE', 'La reserva ya no está disponible.');
    const [hold] = resultRows<{ id: string }>(
      await tx.execute(sql`SELECT id FROM reservation_holds
      WHERE tenant_id=${ctx.tenantId} AND reservation_id=${reservation.id}
        AND checkout_token_hash=${createHash('sha256').update(input.checkoutToken).digest('hex')}
        AND (status IN ('VERIFYING','UNCERTAIN') OR (status='ACTIVE' AND expires_at>now())) FOR UPDATE`),
    );
    if (!hold) throw new DomainError('CHECKOUT_NOT_AVAILABLE', 'La reserva ya no está disponible.');
    if (!reservation.policy_version_id)
      throw new DomainError(
        'POLICY_CONSENT_REQUIRED',
        'Las condiciones de esta reserva anterior requieren revisión administrativa.',
      );
    if (
      !matchesPolicyVersion(reservation.policy_version_id, input.policyVersionId) ||
      !matchesPolicyVersion(reservation.policy_version_id, reservation.quote_policy)
    )
      throw new DomainError(
        'POLICY_VERSION_MISMATCH',
        'Aceptá la versión de políticas vinculada a tu reserva.',
      );
    const [existing] = resultRows<{ accepted_at: Date; policy_version_id: string }>(
      await tx.execute(sql`SELECT accepted_at,policy_version_id FROM reservation_consents
        WHERE tenant_id=${ctx.tenantId} AND reservation_id=${reservation.id}`),
    );
    if (existing) {
      if (!matchesPolicyVersion(reservation.policy_version_id, existing.policy_version_id))
        throw new DomainError(
          'POLICY_VERSION_MISMATCH',
          'La aceptación necesita revisión administrativa.',
        );
      return { acceptedAt: new Date(existing.accepted_at).toISOString() };
    }
    const [consent] = resultRows<{ accepted_at: Date }>(
      await tx.execute(sql`INSERT INTO reservation_consents
        (tenant_id,reservation_id,policy_version_id,consent_statement,source)
        VALUES(${ctx.tenantId},${reservation.id},${input.policyVersionId},${POLICY_CONSENT_LABEL},'WEB')
        RETURNING accepted_at`),
    );
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'reservation',
      entityId: reservation.id,
      action: 'RESERVATION_POLICIES_ACCEPTED',
      changes: { policyVersionId: input.policyVersionId },
      correlationId: randomUUID(),
    });
    return { acceptedAt: new Date(consent.accepted_at).toISOString() };
  });
}
export async function assertInitialPaymentConsent(
  tx: TenantTx,
  tenantId: string,
  reservationId: string,
) {
  const [row] = resultRows<{ policy_version_id: string | null; accepted_version: string | null }>(
    await tx.execute(sql`SELECT r.policy_version_id,c.policy_version_id AS accepted_version FROM reservations r
      LEFT JOIN reservation_consents c ON c.tenant_id=r.tenant_id AND c.reservation_id=r.id
      WHERE r.tenant_id=${tenantId} AND r.id=${reservationId}`),
  );
  if (!row || !matchesPolicyVersion(row.policy_version_id, row.accepted_version))
    throw new DomainError(
      'POLICY_CONSENT_REQUIRED',
      'Leé y aceptá las políticas antes de continuar al pago.',
    );
}
