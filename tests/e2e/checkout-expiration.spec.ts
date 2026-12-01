import { expect, test } from '@playwright/test';
import postgres from 'postgres';

test.skip(process.env.E2E_TEST_DATABASE !== '1', 'Sólo usa la base local descartable de pruebas');
for (const width of [1280, 390]) {
  test(
    'muestra el plazo original y libera la estadía al vencer a ' + width + 'px',
    async ({ page, baseURL }, info) => {
      await page.setViewportSize({ width, height: 950 });
      await page.clock.install();
      await page.context().setExtraHTTPHeaders({ Origin: baseURL! });
      const unit = (await (await page.request.get('/api/public/units?slug=cabana-1')).json()).unit;
      const checkin = width === 1280 ? '2033-04-01' : '2033-04-03';
      const checkout = width === 1280 ? '2033-04-02' : '2033-04-04';
      const response = await page.request.post('/api/public/checkout/start', {
        data: { unitId: unit.id, checkin, checkout, adults: 2, childAges: [] },
      });
      expect(response.status(), await response.text()).toBe(201);
      const hold = await response.json();
      const db = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
      try {
        await db`UPDATE reservation_holds SET expires_at=now()+interval '70 seconds' WHERE id=${hold.holdId}`;
        await page.goto('/reservar');
        const timer = page.getByRole('timer', {
          name: 'Tiempo restante para completar la reserva',
          exact: true,
        });
        await expect(timer).toBeVisible();
        const seconds = (text: string) => {
          const match = text.match(/(\d{2}):(\d{2})/)!;
          return Number(match[1]) * 60 + Number(match[2]);
        };
        const before = seconds(await timer.innerText());
        expect(before).toBeLessThanOrEqual(70);
        expect(before).toBeGreaterThan(0);
        if (width === 1280) {
          const stepper = await page
            .getByRole('list', { name: 'Pasos de tu reserva' })
            .boundingBox();
          const box = await timer.boundingBox();
          expect(
            Math.abs(stepper!.y + stepper!.height / 2 - box!.y - box!.height / 2),
          ).toBeLessThan(5);
          expect(box!.x).toBeGreaterThan(stepper!.x + stepper!.width);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: info.outputPath('contador-' + width + '.png'),
          fullPage: true,
        });
        await page.reload();
        await expect(timer).toBeVisible();
        expect(seconds(await timer.innerText())).toBeLessThanOrEqual(before + 1);
        await db`UPDATE reservation_holds SET expires_at=now()-interval '1 second' WHERE id=${hold.holdId}`;
        await page.clock.fastForward(71000);
        await expect(page.getByText(/El plazo de 10 minutos venció/)).toBeVisible();
        await expect(timer).toHaveCount(0);
        await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
        await expect(
          page.getByRole('heading', { name: 'Tus datos para reservar', exact: true }),
        ).toBeVisible();
        const next = await (await page.request.get('/api/public/checkout/session')).json();
        expect(next.checkout.holdId).not.toBe(hold.holdId);
      } finally {
        await db.end();
      }
    },
  );
}
