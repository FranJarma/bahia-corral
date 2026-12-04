import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { CHECKOUT_COOKIE, checkoutCookieOptions } from '@/infrastructure/http/checkout-cookie';
import { GUEST_EMAIL_COOKIE } from '@/infrastructure/http/guest-cookie';
import { assertTrustedOrigin, failResponse, jsonInput } from '@/infrastructure/http/route';
import { getVerifiedGuestEmail } from '@/modules/guests/application/email-access';
import { recoverEmailCheckout } from '@/modules/guests/application/recover-email-checkout';

const input = z.object({
  reference: z.string().trim().min(4).max(50).optional(),
  email: z.string().trim().pipe(z.email()).optional(),
});
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const data = await jsonInput(request, input);
    const token = request.cookies.get(GUEST_EMAIL_COOKIE)?.value;
    if (!token || !(await getVerifiedGuestEmail(token)))
      return NextResponse.json({ error: 'Verificá tu correo para continuar.' }, { status: 401 });
    const checkoutToken = await recoverEmailCheckout(token, data.reference, data.email);
    if (!checkoutToken)
      return NextResponse.json(
        {
          code: 'CHECKOUT_NOT_ACTIVE',
          error: 'La reserva anterior ya no está en curso. Consultá disponibilidad para continuar.',
        },
        { status: 409 },
      );
    const response = NextResponse.json(
      { resumed: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(CHECKOUT_COOKIE, checkoutToken, checkoutCookieOptions);
    return response;
  } catch (error) {
    return failResponse(error);
  }
}
