import type postgres from 'postgres';

import type { TenantContext } from '@/infrastructure/db/tenant-transaction';
import { acceptReservationPolicies } from '@/modules/policies/application/accept-policies';
import { getCheckoutPolicy } from '@/modules/policies/application/get-policies';

export async function seedTestPolicies(db: ReturnType<typeof postgres>, tenantId: string) {
  return db.begin(async (tx) => {
    await tx`SELECT set_config('app.tenant_id',${tenantId},true)`;
    const [version] = await tx`INSERT INTO policy_versions(tenant_id,body,created_by)
      VALUES(${tenantId},'Políticas ficticias de prueba. No se reciben mascotas. Reservas y cancelaciones según condiciones informadas.','test-seed') RETURNING id`;
    await tx`INSERT INTO policy_publications(tenant_id,version_id,updated_by)
      VALUES(${tenantId},${version.id},'test-seed')`;
    return version.id as string;
  });
}
export async function acceptTestPolicies(ctx: TenantContext, checkoutToken: string) {
  const { policy } = await getCheckoutPolicy(ctx, checkoutToken);
  return acceptReservationPolicies(ctx, {
    checkoutToken,
    policyVersionId: policy.id,
    accepted: true,
  });
}
