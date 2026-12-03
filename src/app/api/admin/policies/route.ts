import { type NextRequest, NextResponse } from 'next/server';

import { assertTrustedOrigin, failResponse, successJson } from '@/infrastructure/http/route';
import { getAdminActor } from '@/modules/identity-access/application/admin-actor';
import { requirePermission } from '@/modules/identity-access/domain/permissions';
import { getPublishedPolicies } from '@/modules/policies/application/get-policies';
import { publishPolicyVersion } from '@/modules/policies/application/manage-policies';

export async function GET() {
  try {
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    requirePermission(actor.role, 'policies:manage');
    return successJson({ policy: await getPublishedPolicies(actor.tenantId) });
  } catch (error) {
    return failResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const actor = await getAdminActor();
    if (!actor) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const policy = await publishPolicyVersion(actor, await request.json());
    return successJson({ policy }, 201);
  } catch (error) {
    return failResponse(error);
  }
}
