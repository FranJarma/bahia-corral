import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

test.skip(process.env.E2E_TEST_DATABASE !== '1', 'Solo usa la base descartable de CI');
for (const width of [1280, 390]) {
  test('recopila los datos completos del titular a ' + width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const day = width === 1280 ? '01' : '03';
    const next = width === 1280 ? '02' : '04';
    await page.goto('/reservar?alojamiento=cabana-3&checkin=2037-04-' + day + '&checkout=2037-04-' + next);
    await page.getByRole('button', { name: 'Continuar', exact: true }).first().click();
    await expect(page.getByLabel(/^Domicilio/)).toBeVisible();
    await page.getByLabel(/^Nombre/).fill('Persona');
    await page.getByLabel(/^Apellido/).fill('Perfil');
    await page.getByLabel(/^Correo electrónico/).fill('profile-' + randomUUID() + '@example.com');
    await page.getByLabel(/^Teléfono/).fill('3870000000');
    await page.getByLabel(/^Tipo de documento/).selectOption('DNI');
    await page.getByLabel(/^Número de documento/).fill('00123456');
    await page.getByLabel(/^Domicilio/).fill('Calle de prueba 123');
    await page.getByLabel(/^Nacionalidad/).fill('Argentina');
    await page.getByLabel(/^Provincia/).fill('Salta');
    await page.getByLabel(/^País/).fill('Argentina');
    await page.getByRole('button', { name: 'Continuar a pago', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Elegí cómo pagar', exact: true })).toBeVisible();
    const result = await (await page.request.get('/api/public/checkout/session')).json();
    expect(result.checkout.contact.documentNumber).toBe('00123456');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('guest-profile-' + width + '.png'), fullPage: true });
  });
}
