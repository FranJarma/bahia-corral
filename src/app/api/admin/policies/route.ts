import { type NextRequest, NextResponse } from 'next/server';

import { assertTrustedOrigin, failResponse, successJson } from '@/infrastructure/http/route';
import { getAdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import { getPublishedPolicies } from '@/modules/policies/application/get-policies';
import {
  getPolicyDraft,
  publishPolicyVersion,
  savePolicyDraft,
} from '@/modules/policies/application/manage-policies';

export async function GET() {
  try {
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    requirePermission(actor.role, 'policies:manage');
    return successJson({
      policy: await getPublishedPolicies(actor.tenantId),
      draft: await getPolicyDraft(actor),
    });
  } catch (error) {
    return failResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const body = (await request.json()) as { action?: string };
    if (body.action === 'save-draft')
      return successJson({ draft: await savePolicyDraft(actor, body) });
    const policy = await publishPolicyVersion(actor, body);
    return successJson({ policy }, 201);
  } catch (error) {
    return failResponse(error);
  }
}
