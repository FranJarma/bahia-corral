import { createHash } from 'node:crypto';
import { randomUUID } from 'node:crypto';

import { sql } from 'drizzle-orm';

import {
  resultRows,
  runTenantTx,
  type TenantContext,
} from '@/infrastructure/db/tenant-transaction';
import {
  createMercadoPagoGateway,
  isDefiniteCheckoutRejection,
} from '@/modules/payments/integrations/mercadopago';
import { assertInitialPaymentConsent } from '@/modules/policies/application/accept-policies';
import { reservationDisplayTitle } from '@/modules/reservations/domain/display-title';

export async function createPaymentRequest(
  ctx: TenantContext,
  input: { reservationId: string; purpose: 'DEPOSIT' | 'FULL' | 'BALANCE'; checkoutToken: string },
) {
  const gateway = createMercadoPagoGateway();
  const record = await runTenantTx(ctx, async (tx) => {
    const [reservation] = resultRows<{
      reference: string;
      quote_id: string;
      status: string;
      deposit_cents: string;
      amount_cents: string;
      email: string | null;
      guest_name: string;
      unit_name: string;
    }>(
      await tx.execute(sql`
      SELECT r.reference,r.quote_id,r.status,q.deposit_cents::text,q.amount_cents::text,g.email,concat_ws(' ',g.first_name,g.last_name) AS guest_name,u.name AS unit_name
      FROM reservations r JOIN stay_quotes q ON q.tenant_id=r.tenant_id AND q.id=r.quote_id
      JOIN guests g ON g.tenant_id=r.tenant_id AND g.id=r.guest_id
      JOIN accommodation_units u ON u.tenant_id=r.tenant_id AND u.id=r.unit_id
      WHERE r.tenant_id=${ctx.tenantId} AND r.id=${input.reservationId} FOR UPDATE OF r`),
    );
    if (!reservation || !reservation.email)
      throw new Error('La reserva necesita un correo válido para pagar online');
    const hashed = createHash('sha256').update(input.checkoutToken).digest('hex');
    const [hold] = resultRows<{
      id: string;
      status: string;
      expires_at: Date;
      contact_snapshot: { firstName: string; lastName: string } | null;
    }>(
      await tx.execute(sql`
      SELECT id,status,expires_at,contact_snapshot FROM reservation_holds
      WHERE tenant_id=${ctx.tenantId} AND reservation_id=${input.reservationId}
      AND checkout_token_hash=${hashed} FOR UPDATE`),
    );
    if (!hold || !['ACTIVE', 'VERIFYING', 'UNCERTAIN'].includes(hold.status)) {
      throw new Error('El checkout ya no está disponible');
    }
    if (new Date(hold.expires_at).getTime() <= Date.now()) {
      throw new Error('El checkout venció antes de iniciar el pago');
    }
    if (input.purpose !== 'BALANCE')
      await assertInitialPaymentConsent(tx, ctx.tenantId, input.reservationId);
    // Bloqueo de conciliación: la consulta a Mercado Pago puede finalizar después del décimo minuto.
    await tx.execute(sql`UPDATE reservation_holds SET status='VERIFYING',payment_started_at=COALESCE(payment_started_at,now()),
      verification_deadline=COALESCE(verification_deadline,expires_at+interval '5 minutes')
      WHERE tenant_id=${ctx.tenantId} AND id=${hold.id}`);
    if (!['PENDING_CONFIRMATION', 'CONFIRMED'].includes(reservation.status))
      throw new Error('La reserva ya no permite este cobro');
    const [paid] = resultRows<{ total: string }>(
      await tx.execute(
        sql`SELECT COALESCE(SUM(amount_cents),0)::text AS total FROM payments WHERE tenant_id=${ctx.tenantId} AND reservation_id=${input.reservationId}`,
      ),
    );
    const remaining = BigInt(reservation.amount_cents) - BigInt(paid.total);
    const amount =
      input.purpose === 'FULL' || input.purpose === 'BALANCE'
        ? remaining
        : BigInt(reservation.deposit_cents) - BigInt(paid.total);
    if (amount <= 0n) throw new Error('El importe requerido ya se encuentra cubierto');
    const [existing] = resultRows<{
      id: string;
      amount_cents: string;
      checkout_url: string | null;
      status: string;
    }>(
      await tx.execute(sql`
      SELECT id,amount_cents::text,checkout_url,status FROM payment_requests
      WHERE tenant_id=${ctx.tenantId} AND reservation_id=${input.reservationId}
        AND status NOT IN ('REJECTED','EXPIRED')
      ORDER BY created_at DESC LIMIT 1`),
    );
    if (existing) {
      if (
        existing.checkout_url &&
        existing.status === 'CREATED' &&
        BigInt(existing.amount_cents) === amount
      ) {
        return {
          kind: 'EXISTING' as const,
          requestId: existing.id,
          checkoutUrl: existing.checkout_url,
        };
      }
      throw new Error(
        'El checkout tiene un pago iniciado o se está verificando. No inicies otro pago; contactá al complejo para consultar el estado.',
      );
    }
    const requestId = randomUUID();
    await tx.execute(sql`INSERT INTO payment_requests(id,tenant_id,reservation_id,quote_id,amount_cents,purpose)
      VALUES(${requestId},${ctx.tenantId},${input.reservationId},${reservation.quote_id},${amount.toString()},${input.purpose})`);
    return {
      kind: 'NEW' as const,
      requestId,
      holdId: hold.id,
      reference: reservation.reference,
      email: reservation.email,
      description: reservationDisplayTitle(
        reservation.unit_name,
        hold.contact_snapshot
          ? `${hold.contact_snapshot.firstName} ${hold.contact_snapshot.lastName}`
          : reservation.guest_name,
      ),
      amount,
      quoteId: reservation.quote_id,
      expiresAt: new Date(hold.expires_at).toISOString(),
    };
  });
  if (record.kind === 'EXISTING')
    return { requestId: record.requestId, checkoutUrl: record.checkoutUrl };
  // No retener una transacción PostgreSQL mientras se espera un proveedor externo.
  let external;
  try {
    external = await gateway.createCheckout({
      idempotencyKey: record.requestId,
      reservationReference: record.reference,
      email: record.email,
      amountCents: record.amount,
      description: record.description,
      expiresAt: record.expiresAt,
    });
  } catch (error) {
    const rejected = isDefiniteCheckoutRejection(error);
    await runTenantTx(ctx, async (tx) => {
      // Conciliación bloquea primero el pedido, luego la reserva y finalmente el hold.
      await tx.execute(sql`SELECT id FROM payment_requests
        WHERE tenant_id=${ctx.tenantId} AND id=${record.requestId} FOR UPDATE`);
      await tx.execute(sql`SELECT id FROM reservations
        WHERE tenant_id=${ctx.tenantId} AND id=${input.reservationId} FOR UPDATE`);
      await tx.execute(sql`UPDATE payment_requests SET status=${rejected ? 'REJECTED' : 'UNCERTAIN'}
        WHERE tenant_id=${ctx.tenantId} AND id=${record.requestId}
          AND provider_order_id IS NULL AND status='CREATED'`);
      if (rejected)
        await tx.execute(sql`UPDATE reservation_holds
        SET status='ACTIVE',payment_started_at=NULL,verification_deadline=NULL
        WHERE tenant_id=${ctx.tenantId} AND id=${record.holdId} AND status='VERIFYING'
          AND NOT EXISTS(SELECT 1 FROM payment_requests p
            WHERE p.tenant_id=${ctx.tenantId} AND p.reservation_id=${input.reservationId}
              AND p.status NOT IN ('REJECTED','EXPIRED'))
          AND NOT EXISTS(SELECT 1 FROM payments p
            WHERE p.tenant_id=${ctx.tenantId} AND p.reservation_id=${input.reservationId})`);
    });
    throw error;
  }
  await runTenantTx(ctx, async (tx) => {
    await tx.execute(
      sql`UPDATE payment_requests SET provider_order_id=${external.id},checkout_url=${external.checkoutUrl},status='CREATED' WHERE tenant_id=${ctx.tenantId} AND id=${record.requestId}`,
    );
  });
  return { requestId: record.requestId, checkoutUrl: external.checkoutUrl };
}
