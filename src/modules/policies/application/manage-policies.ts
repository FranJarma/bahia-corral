import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import type { AdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import type { PolicyVersion } from '@/modules/policies/domain/consent';
import { DomainError } from '@/shared/domain-error';

const input = z.object({
  text: z.string().trim().min(20, 'Completá las políticas antes de publicarlas').max(50_000),
  expectedPublishedVersionId: z.uuid().nullable(),
});
export async function publishPolicyVersion(
  actor: AdminActor,
  raw: unknown,
): Promise<PolicyVersion> {
  requirePermission(actor.role, 'policies:manage');
  const data = input.parse(raw);
  const ctx = { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' as const };
  return runTenantTx(ctx, async (tx) => {
    await tx.execute(sql`INSERT INTO policy_publications(tenant_id,updated_by)
      VALUES(${actor.tenantId},${actor.userId}) ON CONFLICT(tenant_id) DO NOTHING`);
    const [current] = resultRows<{ version_id: string | null }>(
      await tx.execute(
        sql`SELECT version_id FROM policy_publications WHERE tenant_id=${actor.tenantId} FOR UPDATE`,
      ),
    );
    if (current.version_id !== data.expectedPublishedVersionId)
      throw new DomainError(
        'POLICY_PUBLICATION_CONFLICT',
        'Otra persona publicó políticas nuevas. Actualizá la página antes de continuar.',
      );
    const id = randomUUID();
    const [version] = resultRows<{ created_at: Date }>(
      await tx.execute(sql`INSERT INTO policy_versions(id,tenant_id,body,created_by)
        VALUES(${id},${actor.tenantId},${data.text},${actor.userId}) RETURNING created_at`),
    );
    await tx.execute(sql`UPDATE policy_publications SET version_id=${id},updated_by=${actor.userId},updated_at=now()
      WHERE tenant_id=${actor.tenantId}`);
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'policy_version',
      entityId: id,
      action: 'POLICY_VERSION_PUBLISHED',
      changes: { previousVersionId: current.version_id ?? '', versionId: id },
      correlationId: randomUUID(),
    });
    return { id, text: data.text, publishedAt: new Date(version.created_at).toISOString() };
  });
}
