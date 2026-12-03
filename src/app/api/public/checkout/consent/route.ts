import type { NextRequest } from 'next/server';

import { getDefaultTenantId } from '@/infrastructure/db/get-tenant';
import { CHECKOUT_COOKIE } from '@/infrastructure/http/checkout-cookie';
import {
  assertTrustedOrigin,
  failResponse,
  jsonInput,
  successJson,
} from '@/infrastructure/http/route';
import { acceptReservationPolicies } from '@/modules/policies/application/accept-policies';
import { getCheckoutPolicy } from '@/modules/policies/application/get-policies';
import { consentInputSchema } from '@/modules/policies/domain/consent';

const input = consentInputSchema.extend({
  checkoutToken: consentInputSchema.shape.checkoutToken.optional(),
});
export async function GET(request: NextRequest) {
  try {
    const tenantId = await getDefaultTenantId();
    return successJson(
      await getCheckoutPolicy(
        { tenantId, actorId: 'public-checkout', actorType: 'SYSTEM' },
        request.headers.get('x-bahia-checkout-token') ??
          request.cookies.get(CHECKOUT_COOKIE)?.value ??
          '',
      ),
    );
  } catch (error) {
    return failResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const data = await jsonInput(request, input);
    const tenantId = await getDefaultTenantId();
    return successJson(
      await acceptReservationPolicies(
        { tenantId, actorId: 'public-checkout', actorType: 'SYSTEM' },
        {
          ...data,
          checkoutToken: data.checkoutToken ?? request.cookies.get(CHECKOUT_COOKIE)?.value ?? '',
        },
      ),
    );
  } catch (error) {
    return failResponse(error);
  }
}
