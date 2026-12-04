import { redirect } from 'next/navigation';

import { PageHeading } from '@/modules/admin/ui/page-heading';
import { requireAdminActor } from '@/modules/identity-access/application/admin-actor';
import { hasPermission } from '@/modules/identity-access/domain/permissions';
import { getPublishedPolicies } from '@/modules/policies/application/get-policies';
import { getPolicyDraft } from '@/modules/policies/application/manage-policies';
import { PoliciesManager } from '@/modules/policies/ui/policies-manager';

export default async function PoliciesPage() {
  const actor = await requireAdminActor();
  if (!hasPermission(actor.role, 'policies:manage')) redirect('/admin');
  return (
    <>
      <PageHeading
        title="Políticas"
        subtitle="Condiciones del establecimiento, reservas y cancelaciones."
      />
      <PoliciesManager
        initial={await getPublishedPolicies(actor.tenantId)}
        initialDraft={await getPolicyDraft(actor)}
      />
    </>
  );
}
