import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { guestPersonalData } from '../support/guest-profile';
import { fillGuestPersonalData } from './support/guest-profile';
import { acceptCurrentPolicies } from './support/policies';

test.skip(process.env.E2E_TEST_DATABASE !== '1', 'Sólo usa PostgreSQL descartable de CI');
function codeFor(email: string) {
  const key = createHash('sha256').update(email.toLowerCase()).digest('hex');
  const mail = JSON.parse(readFileSync(join(tmpdir(), 'bahia-email-' + key + '.json'), 'utf8')) as {
    html: string;
  };
  const code = mail.html.match(/>(\d{6})<\/p>/)?.[1];
  if (!code) throw new Error('No llegó el código de prueba');
  return code;
}
for (const width of [1280, 390]) {
  test(
    'recupera una reserva sin referencia desde otro navegador a ' + width + 'px',
    async ({ page, browser, baseURL }, info) => {
      await page.setViewportSize({ width, height: 900 });
      const first = await browser.newContext({ extraHTTPHeaders: { Origin: baseURL! } });
      const unit = (
        await (await first.request.get(baseURL + '/api/public/units?slug=cabana-1')).json()
      ).unit;
      const checkin = width === 1280 ? '2035-02-01' : '2035-02-03';
      const checkout = width === 1280 ? '2035-02-02' : '2035-02-04';
      const hold = await (
        await first.request.post(baseURL + '/api/public/checkout/start', {
          data: { unitId: unit.id, checkin, checkout, adults: 2, childAges: [] },
        })
      ).json();
      const email = 'recovery-' + width + '-' + randomUUID() + '@example.com';
      const identified = await first.request.post(baseURL + '/api/public/checkout/guest', {
        data: {
          holdId: hold.holdId,
          checkoutToken: hold.checkoutToken,
          contact: {
            ...guestPersonalData,
            firstName: 'Persona',
            lastName: 'Recuperación',
            email,
            phone: '3870000000',
          },
        },
      });
      expect(identified.status(), await identified.text()).toBe(201);
      const reservation = await identified.json();
      await acceptCurrentPolicies(first.request, baseURL!);
      await first.close();
      await page.goto(
        '/reservar?alojamiento=cabana-2&checkin=' + checkin + '&checkout=' + checkout,
      );
      await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
      await expect(
        page.getByRole('heading', { name: 'Tus datos para reservar', exact: true }),
      ).toBeVisible();
      await page.getByLabel(/^Nombre/).fill('Persona');
      await page.getByLabel(/^Apellido/).fill('Recuperación');
      await page.getByLabel(/^Correo electrónico/).fill(email);
      await page.getByLabel(/^Teléfono/).fill('3870000000');
      await fillGuestPersonalData(page);
      await page
        .getByRole('button', { name: 'Continuar a políticas', exact: true })
        .first()
        .click();
      await expect(
        page.getByRole('heading', { name: 'Retomá tu reserva', exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel(/^Referencia de reserva/)).toHaveCount(0);
      await page.getByRole('button', { name: 'Recibir código', exact: true }).click();
      const codeInput = page.getByLabel(/^Código de seis dígitos/);
      await expect(codeInput).toBeVisible();
      await page.screenshot({
        path: info.outputPath('codigo-inline-' + width + '.png'),
        fullPage: true,
      });
      await codeInput.fill(codeFor(email));
      await page.getByRole('button', { name: 'Verificar y continuar', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true }),
      ).toBeVisible();
      const session = (await (await page.request.get('/api/public/checkout/session')).json())
        .checkout;
      expect(session.holdId).toBe(hold.holdId);
      expect(session.expiresAt).toBe(hold.expiresAt);
      expect(session.reference).toBe(reservation.reference);
      expect(session.slug).toBe('cabana-1');
      await page.screenshot({
        path: info.outputPath('reserva-recuperada-' + width + '.png'),
        fullPage: true,
      });
      await page.goto('/mis-reservas');
      await expect(page.getByRole('heading', { name: 'Cabaña 1', exact: true })).toBeVisible();
      await expect(page.getByLabel(/^Referencia de reserva/)).toHaveCount(0);
      await page.getByRole('button', { name: 'Cerrar acceso', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Recibir código', exact: true })).toBeVisible();
      expect(
        (await (await page.request.get('/api/public/checkout/session')).json()).checkout,
      ).toBeNull();
      await page.goto('/reservar');
      await expect(
        page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true }),
      ).toHaveCount(0);
    },
  );
  test(
    'Mis reservas pide sólo correo y explica el código incorrecto a ' + width + 'px',
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/mis-reservas');
      await expect(page.getByLabel(/^Referencia de reserva/)).toHaveCount(0);
      const email = 'empty-' + width + '-' + randomUUID() + '@example.com';
      await page.getByLabel(/^Correo electrónico/).fill(email);
      await page.getByRole('button', { name: 'Recibir código', exact: true }).click();
      const input = page.getByLabel(/^Código de seis dígitos/);
      await expect(input).toBeVisible();
      await page.screenshot({
        path: info.outputPath('codigo-portal-' + width + '.png'),
        fullPage: true,
      });
      const code = codeFor(email);
      await input.fill(code === '111111' ? '222222' : '111111');
      await page.getByRole('button', { name: 'Verificar y continuar', exact: true }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'inválido' })).toContainText(
        'inválido',
      );
      await input.fill(code);
      await page.getByRole('button', { name: 'Verificar y continuar', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Todavía no tenés reservas', exact: true }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: info.outputPath('portal-' + width + '.png'), fullPage: true });
    },
  );
}
