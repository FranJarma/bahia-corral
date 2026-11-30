import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMercadoPagoGateway } from '@/modules/payments/integrations/mercadopago';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('Vencimiento de órdenes de Mercado Pago', () => {
  it.each(['failed', 'canceled', 'cancelled', 'expired'])(
    'reconoce %s como final sin cobro',
    async (status) => {
      vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-only');
      vi.stubGlobal('fetch', async () =>
        Response.json({
          id: 'ORDTERMINAL',
          status,
          total_paid_amount: '0.00',
          transactions: { payments: [] },
        }),
      );
      const order = await createMercadoPagoGateway().getOrder('ORDTERMINAL');
      expect(order.status).toBe('REJECTED');
      expect(order.amountCents).toBe(0n);
    },
  );
  it('distingue un enlace creado sin transacción de un cobro procesándose', async () => {
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-only');
    vi.stubGlobal('fetch', async () =>
      Response.json({
        id: 'ORDCREATED',
        status: 'created',
        total_paid_amount: '0.00',
        transactions: { payments: [] },
      }),
    );
    expect((await createMercadoPagoGateway().getOrder('ORDCREATED')).status).toBe('CREATED');
  });
  it('mantiene protegido un cobro en proceso aunque haya un intento anterior rechazado', async () => {
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-only');
    vi.stubGlobal('fetch', async () =>
      Response.json({
        id: 'ORDPROCESSING',
        status: 'processing',
        total_paid_amount: '0.00',
        transactions: {
          payments: [
            { id: 'PAYFAILED', status: 'rejected' },
            { id: 'PAYPROCESSING', status: 'processing' },
          ],
        },
      }),
    );
    expect((await createMercadoPagoGateway().getOrder('ORDPROCESSING')).status).toBe('PROCESSING');
  });
  it('el enlace de pago conserva los siete minutos restantes del checkout', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T10:03:00Z'));
    vi.stubEnv('MERCADO_PAGO_ACCESS_TOKEN', 'test-only');
    let expiration = '';
    vi.stubGlobal('fetch', async (_url: RequestInfo | URL, init?: RequestInit) => {
      expiration = JSON.parse(String(init?.body)).expiration_time;
      return Response.json(
        {
          id: 'ORDCREATED',
          status: 'created',
          checkout_url: 'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDCREATED',
        },
        { status: 201 },
      );
    });
    await createMercadoPagoGateway().createCheckout({
      idempotencyKey: 'expiry-test',
      reservationReference: 'RESERVA-TEST',
      email: 'qa@example.com',
      amountCents: 7000000n,
      description: 'Reserva Cabaña de prueba - Persona Prueba',
      expiresAt: '2027-01-01T10:10:00Z',
    });
    expect(expiration).toBe('PT420S');
  });
});
