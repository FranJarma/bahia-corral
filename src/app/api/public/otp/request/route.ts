import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import {
  assertTrustedOrigin,
  failResponse,
  jsonInput,
  successJson,
} from '@/infrastructure/http/route';
import { EmailOtpError, requestEmailOtp } from '@/modules/guests/application/email-access';
import { requestReservationOtp } from '@/modules/guests/application/reservation-otp';

const input = z.object({
  reference: z.string().trim().min(4).max(50).optional(),
  email: z.string().trim().toLowerCase().max(320).pipe(z.email()),
  intent: z.enum(['PORTAL', 'CHECKOUT']).default('PORTAL'),
});
export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const data = await jsonInput(request, input);
    if (data.reference) {
      await requestReservationOtp(data.reference, data.email);
      return successJson({ message: 'Si los datos coinciden, enviamos un código a ese correo.' });
    }
    const challengeId = await requestEmailOtp(
      data.email,
      data.intent,
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown',
    );
    return successJson({
      message: 'Te enviamos un código de seis dígitos. Revisá tu correo.',
      challengeId,
    });
  } catch (error) {
    if (error instanceof EmailOtpError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { 'Cache-Control': 'no-store' } },
      );
    return failResponse(error);
  }
}
