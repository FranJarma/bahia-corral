import { sql } from 'drizzle-orm';

import {
  resultRows,
  runTenantTx,
  type TenantContext,
} from '@/infrastructure/db/tenant-transaction';
import {
  createMercadoPagoGateway,
  MercadoPagoApiError,
} from '@/modules/payments/integrations/mercadopago';

import { applyVerifiedOrder } from './reconcile-order';

/** Verifica y cierra el enlace impago antes de liberar la unidad. */
export async function expireCheckoutPayments(ctx: TenantContext, unitId?: string): Promise<number> {
  if (!process.env.MERCADO_PAGO_ACCESS_TOKEN) return 0;
  const requests = await runTenantTx(ctx, async (tx) =>
    resultRows<{ id: string; provider_order_id: string }>(
      await tx.execute(sql`SELECT p.id,p.provider_order_id FROM reservation_holds h
      JOIN reservations r ON r.tenant_id=h.tenant_id AND r.id=h.reservation_id
      JOIN payment_requests p ON p.tenant_id=h.tenant_id AND p.reservation_id=r.id
      WHERE h.tenant_id=${ctx.tenantId} AND h.status IN ('ACTIVE','VERIFYING','UNCERTAIN')
        AND h.expires_at<=now() AND r.status='PENDING_CONFIRMATION'
        AND p.provider='MERCADO_PAGO' AND p.status IN ('CREATED','PROCESSING','UNCERTAIN') AND p.provider_order_id IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM payments paid WHERE paid.tenant_id=h.tenant_id AND paid.reservation_id=r.id)
        ${unitId ? sql`AND h.unit_id=${unitId}` : sql``}
      ORDER BY h.expires_at,p.created_at LIMIT 50`),
    ),
  );
  if (!requests.length) return 0;
  const gateway = createMercadoPagoGateway();
  let released = 0;
  for (const request of requests) {
    try {
      let verified = await gateway.getOrder(request.provider_order_id);
      if (verified.status === 'CREATED') {
        try {
          verified = await gateway.cancelOrder(
            request.provider_order_id,
            'checkout-expiry-' + request.id,
          );
        } catch (error) {
          if (!(error instanceof MercadoPagoApiError) || error.status !== 409) throw error;
          verified = await gateway.getOrder(request.provider_order_id);
        }
      }
      if (verified.status === 'CREATED') continue;
      if ((await applyVerifiedOrder(ctx, verified)) === 'REJECTED') released++;
    } catch {
      console.warn('Vencimiento pendiente de conciliación con Mercado Pago.', {
        requestId: request.id,
      });
    }
  }
  return released;
}
