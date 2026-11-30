/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingForm } from '@/modules/reservations/ui/booking-form';

let root: Root;
let container: HTMLDivElement;
let elapsed: number;
let closedStatus: string;
let closedAt: number;
let fixtureHoldStatus: 'ACTIVE' | 'VERIFYING';
const base = Date.parse('2027-12-01T12:00:00Z');
beforeEach(() => {
  elapsed = 0;
  closedAt = 600000;
  fixtureHoldStatus = 'ACTIVE';
  closedStatus = 'NOT_COMPLETED';
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(base + 3 * 3600000);
  vi.stubGlobal('fetch', async (url: RequestInfo | URL) => {
    if (String(url).includes('/checkout/session'))
      return Response.json({
        checkout:
          elapsed >= closedAt
            ? null
            : {
                holdId: '00000000-0000-4000-8000-000000000001',
                quoteId: '00000000-0000-4000-8000-000000000002',
                checkoutToken: 'a'.repeat(43),
                expiresAt: '2027-12-01T12:10:00.000Z',
                serverTime: new Date(base + elapsed).toISOString(),
                status: fixtureHoldStatus,
                totalCents: '14000000',
                depositCents: '7000000',
                unitId: '00000000-0000-4000-8000-000000000003',
                slug: 'cabana-1',
                checkin: '2027-12-02',
                checkout: '2027-12-03',
                adults: 2,
                childAges: [],
                reservationId: null,
                reference: null,
                contact: null,
              },
        outcome:
          elapsed >= closedAt
            ? { status: closedStatus, reference: 'TEST-RESERVA', expired: elapsed >= 600000 }
            : null,
      });
    if (String(url).includes('/api/public/units'))
      return Response.json({ unit: { id: '00000000-0000-4000-8000-000000000003' } });
    throw new Error('Ruta inesperada');
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function render() {
  await act(async () => {
    root.render(createElement(BookingForm, {}));
  });
}
describe('Contador del checkout', () => {
  it('usa el reloj del servidor y conserva el vencimiento al recargar', async () => {
    await render();
    expect(container.querySelector('[role="timer"]')?.textContent).toContain('10:00');
    elapsed = 61000;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61000);
    });
    expect(container.querySelector('[role="timer"]')?.textContent).toContain('08:59');
    await act(async () => root.unmount());
    root = createRoot(container);
    await render();
    expect(container.querySelector('[role="timer"]')?.textContent).toContain('08:59');
  });
  it('al llegar a cero comprueba el servidor y permite volver a elegir la estadía', async () => {
    await render();
    elapsed = 600000;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600000);
    });
    expect(container.textContent).toContain('El plazo de 10 minutos venció');
    expect(container.querySelector('[role="timer"]')).toBeNull();
    expect(container.querySelector('#booking-step-form')).not.toBeNull();
  });
  it('una confirmación al vencer no se muestra como una reserva perdida', async () => {
    await render();
    elapsed = 600000;
    closedStatus = 'CONFIRMED';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600000);
    });
    expect(container.textContent).toContain('Tu reserva está confirmada');
    expect(container.textContent).not.toContain('El plazo de 10 minutos venció');
  });
});

it('distingue un rechazo antes del vencimiento de un plazo agotado', async () => {
  closedAt = 5000;
  fixtureHoldStatus = 'VERIFYING';
  await render();
  elapsed = 5000;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(container.textContent).toContain('El pago no se completó');
  expect(container.textContent).not.toContain('El plazo de 10 minutos venció');
});
