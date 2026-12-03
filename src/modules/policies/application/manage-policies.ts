import 'server-only';

import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { appendAuditEvent } from '@/infrastructure/audit/append-audit-event';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import type { AdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import type { PolicyDraft, PolicyVersion } from '@/modules/policies/domain/consent';
import { DomainError } from '@/shared/domain-error';

const input = z.object({
  text: z.string().trim().min(20, 'Completá las políticas antes de publicarlas').max(50_000),
  expectedPublishedVersionId: z.uuid().nullable(),
  expectedDraftRevision: z.number().int().positive().optional(),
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
    if (data.expectedDraftRevision !== undefined) {
      const [draft] = resultRows<{
        revision: number;
        body: string;
        based_on_version_id: string | null;
      }>(
        await tx.execute(
          sql`SELECT revision,body,based_on_version_id FROM policy_drafts WHERE tenant_id=${actor.tenantId} FOR UPDATE`,
        ),
      );
      if (
        !draft ||
        draft.revision !== data.expectedDraftRevision ||
        draft.body !== data.text ||
        draft.based_on_version_id !== data.expectedPublishedVersionId
      )
        throw new DomainError(
          'POLICY_DRAFT_CONFLICT',
          'El borrador cambió. Conservá tu texto y revisá la versión guardada antes de publicar.',
        );
    }
    const id = randomUUID();
    const [version] = resultRows<{ created_at: Date }>(
      await tx.execute(sql`INSERT INTO policy_versions(id,tenant_id,body,created_by)
        VALUES(${id},${actor.tenantId},${data.text},${actor.userId}) RETURNING created_at`),
    );
    await tx.execute(sql`UPDATE policy_publications SET version_id=${id},updated_by=${actor.userId},updated_at=now()
      WHERE tenant_id=${actor.tenantId}`);
    if (data.expectedDraftRevision !== undefined)
      await tx.execute(
        sql`UPDATE policy_drafts SET based_on_version_id=${id},revision=revision+1,updated_at=now(),updated_by=${actor.userId} WHERE tenant_id=${actor.tenantId}`,
      );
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

const draftInput = z.object({
  text: z.string().trim().max(50_000),
  expectedRevision: z.number().int().positive().nullable(),
  expectedPublishedVersionId: z.uuid().nullable(),
});
export async function getPolicyDraft(actor: AdminActor): Promise<PolicyDraft | null> {
  requirePermission(actor.role, 'policies:manage');
  return runTenantTx(
    { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' },
    async (tx) => {
      const [row] = resultRows<{
        body: string;
        revision: number;
        based_on_version_id: string | null;
        updated_at: Date;
      }>(
        await tx.execute(
          sql`SELECT body,revision,based_on_version_id,updated_at FROM policy_drafts WHERE tenant_id=${actor.tenantId}`,
        ),
      );
      return row
        ? {
            text: row.body,
            revision: row.revision,
            basedOnVersionId: row.based_on_version_id,
            updatedAt: new Date(row.updated_at).toISOString(),
          }
        : null;
    },
  );
}
export async function savePolicyDraft(actor: AdminActor, raw: unknown): Promise<PolicyDraft> {
  requirePermission(actor.role, 'policies:manage');
  const data = draftInput.parse(raw);
  const ctx = { tenantId: actor.tenantId, actorId: actor.userId, actorType: 'USER' as const };
  return runTenantTx(ctx, async (tx) => {
    // Mismo orden de locks que publicar; serializa incluso el primer guardado.
    await tx.execute(
      sql`INSERT INTO policy_publications(tenant_id,updated_by) VALUES(${actor.tenantId},${actor.userId}) ON CONFLICT(tenant_id) DO NOTHING`,
    );
    await tx.execute(
      sql`SELECT tenant_id FROM policy_publications WHERE tenant_id=${actor.tenantId} FOR UPDATE`,
    );
    const [current] = resultRows<{ revision: number }>(
      await tx.execute(
        sql`SELECT revision FROM policy_drafts WHERE tenant_id=${actor.tenantId} FOR UPDATE`,
      ),
    );
    if ((current?.revision ?? null) !== data.expectedRevision)
      throw new DomainError(
        'POLICY_DRAFT_CONFLICT',
        'Otra persona guardó cambios. Conservá tu texto y revisá el borrador actualizado antes de guardar.',
      );
    const revision = (current?.revision ?? 0) + 1;
    const [row] = resultRows<{ updated_at: Date }>(
      await tx.execute(sql`
      INSERT INTO policy_drafts(tenant_id,body,revision,based_on_version_id,updated_by)
      VALUES(${actor.tenantId},${data.text},${revision},${data.expectedPublishedVersionId},${actor.userId})
      ON CONFLICT(tenant_id) DO UPDATE SET body=excluded.body,revision=excluded.revision,based_on_version_id=excluded.based_on_version_id,updated_by=excluded.updated_by,updated_at=now()
      RETURNING updated_at`),
    );
    await appendAuditEvent(tx, {
      ...ctx,
      entity: 'policy_draft',
      entityId: actor.tenantId,
      action: 'POLICY_DRAFT_SAVED',
      changes: { revision: String(revision) },
      correlationId: randomUUID(),
    });
    return {
      text: data.text,
      revision,
      basedOnVersionId: data.expectedPublishedVersionId,
      updatedAt: new Date(row.updated_at).toISOString(),
    };
  });
}
