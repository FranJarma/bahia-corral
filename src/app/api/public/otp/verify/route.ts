import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { CHECKOUT_COOKIE, checkoutCookieOptions } from '@/infrastructure/http/checkout-cookie';
import { GUEST_EMAIL_COOKIE, guestEmailCookieOptions } from '@/infrastructure/http/guest-cookie';
import { assertTrustedOrigin, failResponse, jsonInput } from '@/infrastructure/http/route';
import { verifyEmailOtp } from '@/modules/guests/application/email-access';
import { recoverEmailCheckout } from '@/modules/guests/application/recover-email-checkout';
import {
  recoverPendingCheckout,
  verifyReservationOtp,
} from '@/modules/guests/application/reservation-otp';

const input = z
  .object({
    reference: z.string().trim().min(4).max(50).optional(),
    challengeId: z.uuid().optional(),
    email: z.string().trim().toLowerCase().max(320).pipe(z.email()),
    code: z.string().regex(/^\d{6}$/),
  })
  .refine((d) => Boolean(d.reference || d.challengeId), 'La solicitud de acceso no es válida');
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const data = await jsonInput(request, input);
    if (!data.reference) {
      const grant = await verifyEmailOtp(data.email, data.challengeId!, data.code);
      if (!grant)
        return NextResponse.json(
          { error: 'El código es inválido o venció. Revisalo o pedí uno nuevo.' },
          { status: 401 },
        );
      let checkoutToken: string | null = null;
      let recoveryPending = false;
      if (grant.intent === 'CHECKOUT') {
        try {
          checkoutToken = await recoverEmailCheckout(grant.token);
        } catch {
          recoveryPending = true;
        }
      }
      const response = NextResponse.json(
        { verified: true, resumeCheckout: Boolean(checkoutToken), recoveryPending },
        { headers: { 'Cache-Control': 'no-store' } },
      );
      response.cookies.set(GUEST_EMAIL_COOKIE, grant.token, guestEmailCookieOptions);
      if (checkoutToken)
        response.cookies.set(CHECKOUT_COOKIE, checkoutToken, checkoutCookieOptions);
      return response;
    }
    const grant = await verifyReservationOtp(data.reference, data.email, data.code);
    if (!grant) return NextResponse.json({ error: 'Código inválido o vencido' }, { status: 401 });
    const checkoutToken = await recoverPendingCheckout(data.reference, grant);
    const response = NextResponse.json(
      { verified: true, reference: data.reference, resumeCheckout: Boolean(checkoutToken) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    if (checkoutToken) response.cookies.set(CHECKOUT_COOKIE, checkoutToken, checkoutCookieOptions);
    response.cookies.set('bahia_guest_access', grant, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/mis-reservas',
      maxAge: 24 * 3600,
    });
    return response;
  } catch (error) {
    return failResponse(error);
  }
}
