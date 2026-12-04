import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { CHECKOUT_COOKIE, checkoutCookieOptions } from '@/infrastructure/http/checkout-cookie';
import { GUEST_EMAIL_COOKIE, guestEmailCookieOptions } from '@/infrastructure/http/guest-cookie';
import { assertTrustedOrigin, failResponse } from '@/infrastructure/http/route';
import { revokeEmailAccess } from '@/modules/guests/application/email-access';

export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    await revokeEmailAccess(request.cookies.get(GUEST_EMAIL_COOKIE)?.value);
    const response = NextResponse.json(
      { signedOut: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(CHECKOUT_COOKIE, '', { ...checkoutCookieOptions, maxAge: 0 });
    response.cookies.set(GUEST_EMAIL_COOKIE, '', { ...guestEmailCookieOptions, maxAge: 0 });
    response.cookies.set('bahia_guest_access', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/mis-reservas',
      maxAge: 0,
    });
    return response;
  } catch (error) {
    return failResponse(error);
  }
}
