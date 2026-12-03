import 'server-only';

import { createHash } from 'node:crypto';

import { sql } from 'drizzle-orm';

import {
  resultRows,
  runTenantTx,
  type TenantContext,
} from '@/infrastructure/db/tenant-transaction';
import type { PolicyVersion } from '@/modules/policies/domain/consent';
import { DomainError } from '@/shared/domain-error';

export async function getPublishedPolicies(tenantId: string): Promise<PolicyVersion | null> {
  return runTenantTx({ tenantId, actorId: 'public-policy', actorType: 'SYSTEM' }, async (tx) => {
    const [row] = resultRows<{ id: string; body: string; created_at: Date }>(
      await tx.execute(sql`SELECT v.id,v.body,v.created_at FROM policy_publications p
        JOIN policy_versions v ON v.tenant_id=p.tenant_id AND v.id=p.version_id
        WHERE p.tenant_id=${tenantId}`),
    );
    return row
      ? { id: row.id, text: row.body, publishedAt: new Date(row.created_at).toISOString() }
      : null;
  });
}
export async function getPolicyVersion(
  tenantId: string,
  versionId: string,
): Promise<PolicyVersion | null> {
  return runTenantTx({ tenantId, actorId: 'public-policy', actorType: 'SYSTEM' }, async (tx) => {
    const [row] = resultRows<{ id: string; body: string; created_at: Date }>(
      await tx.execute(
        sql`SELECT id,body,created_at FROM policy_versions WHERE tenant_id=${tenantId} AND id=${versionId}`,
      ),
    );
    return row
      ? { id: row.id, text: row.body, publishedAt: new Date(row.created_at).toISOString() }
      : null;
  });
}
export async function getCheckoutPolicy(ctx: TenantContext, checkoutToken: string) {
  if (checkoutToken.length < 32 || checkoutToken.length > 128)
    throw new DomainError('CHECKOUT_NOT_AVAILABLE', 'La reserva ya no está disponible.');
  return runTenantTx(ctx, async (tx) => {
    const [row] = resultRows<{
      policy_id: string | null;
      body: string | null;
      created_at: Date | null;
      accepted_at: Date | null;
    }>(
      await tx.execute(sql`SELECT q.policy_version_id AS policy_id,v.body,v.created_at,c.accepted_at
      FROM reservation_holds h
      JOIN reservations r ON r.tenant_id=h.tenant_id AND r.id=h.reservation_id
      JOIN stay_quotes q ON q.tenant_id=h.tenant_id AND q.id=h.quote_id
      LEFT JOIN policy_versions v ON v.tenant_id=q.tenant_id AND v.id=q.policy_version_id
      LEFT JOIN reservation_consents c ON c.tenant_id=r.tenant_id AND c.reservation_id=r.id AND c.policy_version_id=q.policy_version_id
      WHERE h.tenant_id=${ctx.tenantId} AND h.checkout_token_hash=${createHash('sha256').update(checkoutToken).digest('hex')}
        AND r.status='PENDING_CONFIRMATION'
        AND (h.status IN ('VERIFYING','UNCERTAIN') OR (h.status='ACTIVE' AND h.expires_at>now()))`),
    );
    if (!row) throw new DomainError('CHECKOUT_NOT_AVAILABLE', 'La reserva ya no está disponible.');
    if (!row.policy_id || !row.body || !row.created_at)
      throw new DomainError(
        'POLICY_CONSENT_REQUIRED',
        'Las condiciones de esta reserva anterior requieren revisión. Contactá al complejo.',
      );
    return {
      policy: {
        id: row.policy_id,
        text: row.body,
        publishedAt: new Date(row.created_at).toISOString(),
      },
      accepted: Boolean(row.accepted_at),
      acceptedAt: row.accepted_at ? new Date(row.accepted_at).toISOString() : null,
    };
  });
}
