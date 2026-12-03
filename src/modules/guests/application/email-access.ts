import 'server-only';

import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { sql } from 'drizzle-orm';

import { getDefaultTenantId } from '@/infrastructure/db/get-tenant';
import { resultRows, runTenantTx } from '@/infrastructure/db/tenant-transaction';
import { sendMail } from '@/infrastructure/email/mail-port';
import { releaseExpiredHolds } from '@/modules/availability/application/holds';

export type GuestAccessIntent = 'PORTAL' | 'CHECKOUT';
export class EmailOtpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export type EmailReservation = {
  reference: string;
  checkin: string;
  checkout: string;
  status: string;
  unit_name: string;
  amount_cents: string;
  paid_cents: string;
};
function hash(value: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET no configurado');
  return createHmac('sha256', secret).update(value).digest('hex');
}
function sessionHash(token: string) {
  return hash('guest-email-session:' + token);
}
async function context() {
  return {
    tenantId: await getDefaultTenantId(),
    actorId: 'guest-email',
    actorType: 'SYSTEM' as const,
  };
}

/** El correo se verifica exista o no una reserva, sin revelar datos antes del OTP. */
export async function requestEmailOtp(
  email: string,
  intent: GuestAccessIntent,
  clientId = 'unknown',
): Promise<string> {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL)
    throw new EmailOtpError(
      503,
      'No podemos enviar el código en este momento. Intentá nuevamente más tarde.',
    );
  const cleanEmail = email.trim().toLowerCase();
  const ctx = await context();
  const clientHash = hash('guest-email-client:' + ctx.tenantId + ':' + clientId);
  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  const id = crypto.randomUUID();
  await runTenantTx(ctx, async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${ctx.tenantId + ':guest-email-client:' + clientHash},0))`,
    );
    const [clientRate] = resultRows<{ count: string }>(
      await tx.execute(
        sql`SELECT count(*)::text AS count FROM guest_email_challenges WHERE tenant_id=${ctx.tenantId} AND client_hash=${clientHash} AND created_at>now()-interval '1 hour'`,
      ),
    );
    if (Number(clientRate.count) >= 60)
      throw new EmailOtpError(
        429,
        'Recibimos varias solicitudes. Esperá antes de pedir otro código.',
      );
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${ctx.tenantId + ':guest-email:' + cleanEmail},0))`,
    );
    const [rate] = resultRows<{ count: string; since_last: number | null }>(
      await tx.execute(sql`
      SELECT count(*)::text AS count, EXTRACT(EPOCH FROM (now()-MAX(created_at)))::float8 AS since_last
      FROM guest_email_challenges WHERE tenant_id=${ctx.tenantId} AND email=${cleanEmail}
        AND created_at>now()-interval '1 hour'`),
    );
    if (Number(rate.count) >= 5 || (rate.since_last !== null && rate.since_last < 30))
      throw new EmailOtpError(
        429,
        'Esperá antes de pedir otro código. Podés solicitar hasta cinco por hora.',
      );
    await tx.execute(sql`UPDATE guest_email_challenges SET consumed_at=now()
      WHERE tenant_id=${ctx.tenantId} AND email=${cleanEmail} AND consumed_at IS NULL`);
    await tx.execute(sql`INSERT INTO guest_email_challenges(id,tenant_id,email,client_hash,intent,code_hash,expires_at)
      VALUES(${id},${ctx.tenantId},${cleanEmail},${clientHash},${intent},${hash('guest-email-code:' + id + ':' + code)},now()+interval '5 minutes')`);
  });
  try {
    await sendMail({
      to: cleanEmail,
      subject: 'Tu código para continuar en Bahía Corral',
      html:
        '<div style="font-family:Arial,sans-serif;color:#173747;max-width:520px;margin:auto"><h1>Continuá tu reserva</h1><p>Ingresá este código en la página de Bahía Corral:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' +
        code +
        '</p><p>Vence en cinco minutos y se puede usar una sola vez. No compartas este código.</p><p>Si no lo solicitaste, podés ignorar este correo.</p></div>',
      text:
        'Tu código de Bahía Corral es ' +
        code +
        '. Vence en cinco minutos y se puede usar una sola vez. Si no lo solicitaste, ignorá este correo.',
      idempotencyKey: 'guest-email-code-' + id,
    });
  } catch {
    await runTenantTx(ctx, (tx) =>
      tx.execute(sql`UPDATE guest_email_challenges SET consumed_at=now()
      WHERE tenant_id=${ctx.tenantId} AND id=${id}`),
    );
    throw new EmailOtpError(503, 'No pudimos enviar el código. Intentá nuevamente más tarde.');
  }
  return id;
}

export async function verifyEmailOtp(email: string, challengeId: string, code: string) {
  if (!/^\d{6}$/.test(code)) return null;
  const ctx = await context();
  return runTenantTx(ctx, async (tx) => {
    const [challenge] = resultRows<{
      code_hash: string;
      attempts: number;
      intent: GuestAccessIntent;
    }>(
      await tx.execute(sql`SELECT code_hash,attempts,intent FROM guest_email_challenges
        WHERE tenant_id=${ctx.tenantId} AND id=${challengeId} AND email=${email.trim().toLowerCase()}
          AND consumed_at IS NULL AND expires_at>now() FOR UPDATE`),
    );
    if (!challenge || challenge.attempts >= 3) return null;
    await tx.execute(
      sql`UPDATE guest_email_challenges SET attempts=attempts+1 WHERE tenant_id=${ctx.tenantId} AND id=${challengeId}`,
    );
    const expected = Buffer.from(challenge.code_hash, 'hex');
    const actual = Buffer.from(hash('guest-email-code:' + challengeId + ':' + code), 'hex');
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    await tx.execute(
      sql`UPDATE guest_email_challenges SET consumed_at=now() WHERE tenant_id=${ctx.tenantId} AND id=${challengeId}`,
    );
    const token = randomBytes(32).toString('base64url');
    await tx.execute(sql`INSERT INTO guest_email_sessions(tenant_id,email,token_hash,expires_at)
      VALUES(${ctx.tenantId},${email.trim().toLowerCase()},${sessionHash(token)},now()+interval '24 hours')`);
    return { token, intent: challenge.intent };
  });
}

export async function getVerifiedGuestEmail(token: string | undefined): Promise<string | null> {
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return null;
  const ctx = await context();
  return runTenantTx(
    ctx,
    async (tx) =>
      resultRows<{ email: string }>(
        await tx.execute(sql`
    SELECT email FROM guest_email_sessions WHERE tenant_id=${ctx.tenantId} AND token_hash=${sessionHash(token)}
      AND expires_at>now() AND revoked_at IS NULL LIMIT 1`),
      )[0]?.email ?? null,
  );
}

export async function listEmailReservations(token: string): Promise<EmailReservation[]> {
  const email = await getVerifiedGuestEmail(token);
  if (!email) return [];
  const ctx = await context();
  await releaseExpiredHolds(ctx);
  return runTenantTx(ctx, async (tx) =>
    resultRows<EmailReservation>(
      await tx.execute(sql`
    SELECT r.reference,r.checkin::text,r.checkout::text,r.status,u.name AS unit_name,q.amount_cents::text,
      COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.tenant_id=r.tenant_id AND p.reservation_id=r.id),0)::text AS paid_cents
    FROM reservations r JOIN guests g ON g.tenant_id=r.tenant_id AND g.id=r.guest_id
      JOIN accommodation_units u ON u.tenant_id=r.tenant_id AND u.id=r.unit_id
      JOIN stay_quotes q ON q.tenant_id=r.tenant_id AND q.id=r.quote_id
    WHERE r.tenant_id=${ctx.tenantId} AND lower(g.email)=${email} AND r.status<>'NOT_COMPLETED'
    ORDER BY CASE WHEN r.checkin>=CURRENT_DATE THEN 0 ELSE 1 END,r.checkin,r.created_at DESC LIMIT 100`),
    ),
  );
}

export async function revokeEmailAccess(token: string | undefined) {
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return;
  const ctx = await context();
  await runTenantTx(ctx, (tx) =>
    tx.execute(sql`UPDATE guest_email_sessions SET revoked_at=now()
    WHERE tenant_id=${ctx.tenantId} AND token_hash=${sessionHash(token)} AND revoked_at IS NULL`),
  );
}
