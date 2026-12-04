import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { fillGuestPersonalData } from './support/guest-profile';

test.skip(process.env.E2E_TEST_DATABASE !== '1', 'Solo usa la base descartable de CI');
for (const width of [1280, 390]) {
  test(
    'exige aceptación antes de pagar y la conserva al recargar a ' + width + 'px',
    async ({ page, baseURL }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.context().setExtraHTTPHeaders({ Origin: baseURL! });
      const start = width === 1280 ? '01' : '03',
        end = width === 1280 ? '02' : '04';
      await page.goto(
        '/reservar?alojamiento=cabana-2&checkin=2039-07-' + start + '&checkout=2039-07-' + end,
      );
      await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
      await page.getByLabel(/^Nombre/).fill('Persona');
      await page.getByLabel(/^Apellido/).fill('Consentimiento');
      await page.getByLabel(/^Correo electrónico/).fill('consent-' + randomUUID() + '@example.com');
      await page.getByLabel(/^Teléfono/).fill('3870000000');
      await fillGuestPersonalData(page);
      await page
        .getByRole('button', { name: 'Continuar a políticas', exact: true })
        .first()
        .click();
      await expect(
        page.getByRole('heading', { name: 'Políticas de tu reserva', exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Políticas de tu reserva', exact: true }),
      ).toBeVisible();
      const checkbox = page.getByRole('checkbox', { name: /Leí y acepto las políticas/ });
      await expect(checkbox).not.toBeChecked();
      const next = page.getByRole('button', { name: 'Continuar al pago', exact: true }).first();
      await expect(next).toBeDisabled();
      const session = (await (await page.request.get('/api/public/checkout/session')).json())
        .checkout;
      const forbidden = await page.request.post('/api/public/checkout/pay', {
        data: {
          reservationId: session.reservationId,
          checkoutToken: session.checkoutToken,
          purpose: 'DEPOSIT',
        },
      });
      expect(forbidden.status()).toBe(409);
      expect((await forbidden.json()).code).toBe('POLICY_CONSENT_REQUIRED');
      await checkbox.check();
      await next.click();
      await expect(
        page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true }),
      ).toBeVisible();
      expect(
        (await (await page.request.get('/api/public/checkout/session')).json()).checkout
          .policyAccepted,
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath('policy-consent-' + width + '.png'),
        fullPage: true,
      });
    },
  );
}

test('aceptar en una pestaña no registra consentimiento en el checkout de otra', async ({
  page,
  context,
  baseURL,
}) => {
  await context.setExtraHTTPHeaders({ Origin: baseURL! });
  await page.goto('/reservar?alojamiento=cabana-3&checkin=2039-08-01&checkout=2039-08-02');
  await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
  await page.getByLabel(/^Nombre/).fill('Persona');
  await page.getByLabel(/^Apellido/).fill('Primera pestaña');
  await page.getByLabel(/^Correo electrónico/).fill('tab-a-' + randomUUID() + '@example.com');
  await page.getByLabel(/^Teléfono/).fill('3870000000');
  await fillGuestPersonalData(page);
  await page.getByRole('button', { name: 'Continuar a políticas', exact: true }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Políticas de tu reserva', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Leí y acepto las políticas/ })).toBeVisible();
  const first = (await (await page.request.get('/api/public/checkout/session')).json()).checkout;
  const other = await context.newPage();
  await context.clearCookies({ name: 'bahia_checkout' });
  await other.goto('/reservar?alojamiento=cabana-3&checkin=2039-08-03&checkout=2039-08-04');
  await other.getByRole('button', { name: 'Continuar', exact: true }).first().click();
  await other.getByLabel(/^Nombre/).fill('Persona');
  await other.getByLabel(/^Apellido/).fill('Segunda pestaña');
  await other.getByLabel(/^Correo electrónico/).fill('tab-b-' + randomUUID() + '@example.com');
  await other.getByLabel(/^Teléfono/).fill('3870000000');
  await fillGuestPersonalData(other);
  await other.getByRole('button', { name: 'Continuar a políticas', exact: true }).first().click();
  await expect(
    other.getByRole('heading', { name: 'Políticas de tu reserva', exact: true }),
  ).toBeVisible();
  const second = (await (await other.request.get('/api/public/checkout/session')).json()).checkout;
  expect(first.reservationId).not.toBe(second.reservationId);
  await page.getByRole('checkbox', { name: /Leí y acepto las políticas/ }).check();
  await page.getByRole('button', { name: 'Continuar al pago', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true })).toBeVisible();
  const firstSession = await page.request.get('/api/public/checkout/consent', {
    headers: { 'x-bahia-checkout-token': first.checkoutToken },
  });
  expect((await firstSession.json()).accepted).toBe(true);
  const secondSession = await other.request.get('/api/public/checkout/consent', {
    headers: { 'x-bahia-checkout-token': second.checkoutToken },
  });
  expect((await secondSession.json()).accepted).toBe(false);
  await other.close();
});

test('publica políticas desde administración y conserva las restricciones de acceso', async ({
  page,
  baseURL,
}) => {
  await page.context().setExtraHTTPHeaders({ Origin: baseURL! });
  expect(
    (
      await page.request.post('/api/auth/sign-in/username', {
        data: {
          username: process.env.E2E_USERNAME,
          password: process.env.E2E_PASSWORD,
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto('/admin/politicas');
  const body =
    'Políticas de prueba publicadas por administración. No se reciben mascotas. Las condiciones de reserva y cancelación se revisaron.';
  await page.getByLabel('Texto de las políticas', { exact: false }).fill(body);
  await page.getByRole('button', { name: 'Guardar borrador', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Borrador guardado' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Texto de las políticas', { exact: false })).toHaveValue(body);
  await page.getByRole('button', { name: 'Publicar políticas', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Políticas publicadas' })).toBeVisible();
  const publishedResponse = await page.request.get('/api/admin/policies');
  expect(publishedResponse.ok()).toBe(true);
  expect((await publishedResponse.json()).policy.text).toBe(body);
  const currentPolicy = (await (await page.request.get('/api/admin/policies')).json()).policy;
  await page.goto('/terminos-y-condiciones?version=' + currentPolicy.id);
  await expect(page.getByText(body, { exact: true })).toBeVisible();
  await page.goto('/terminos-y-condiciones');
  const renderedTerms = await page.locator('body').innerText();
  await expect(page.getByText(body, { exact: true }), renderedTerms).toBeVisible();
  await page.request.post('/api/auth/sign-out');
  expect(
    (
      await page.request.post('/api/auth/sign-in/username', {
        data: {
          username: process.env.E2E_USERNAME + '_staff',
          password: process.env.E2E_PASSWORD,
        },
      })
    ).ok(),
  ).toBe(true);
  const forbidden = await page.request.post('/api/admin/policies', {
    data: { text: body, expectedPublishedVersionId: null },
  });
  expect(forbidden.status()).toBe(403);
});
