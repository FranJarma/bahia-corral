import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { guestPersonalData } from '../support/guest-profile';

test.skip(process.env.E2E_TEST_DATABASE !== '1', 'Solo usa la base descartable de CI');
for (const width of [1280, 390]) {
  test('recopila los datos completos del titular a ' + width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const day = width === 1280 ? '01' : '03';
    const next = width === 1280 ? '02' : '04';
    await page.goto(
      '/reservar?alojamiento=cabana-3&checkin=2037-04-' + day + '&checkout=2037-04-' + next,
    );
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
    await page.getByRole('button', { name: 'Continuar a políticas', exact: true }).first().click();
    await expect(
      page.getByRole('heading', { name: 'Políticas de tu reserva', exact: true }),
    ).toBeVisible();
    const result = await (await page.request.get('/api/public/checkout/session')).json();
    expect(result.checkout.contact.documentNumber).toBe('00123456');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: info.outputPath('guest-profile-' + width + '.png'),
      fullPage: true,
    });
  });
}

test('administra los alojados de una estadía sin asumir que se aloja el titular', async ({
  page,
  baseURL,
}) => {
  await page.context().setExtraHTTPHeaders({ Origin: baseURL! });
  const login = await page.request.post('/api/auth/sign-in/username', {
    data: { username: process.env.E2E_USERNAME, password: process.env.E2E_PASSWORD },
  });
  expect(login.ok()).toBe(true);
  const unit = (await (await page.request.get('/api/public/units?slug=cabana-2')).json()).unit;
  const created = await page.request.post('/api/admin/reservations', {
    data: {
      unitId: unit.id,
      checkin: '2038-08-01',
      checkout: '2038-08-02',
      adults: 2,
      childAges: [],
      contact: {
        ...guestPersonalData,
        firstName: 'Titular',
        lastName: 'Prueba',
        phone: '3870000000',
        email: 'occupants-' + randomUUID() + '@example.com',
      },
      confirmWithoutDeposit: false,
    },
  });
  expect(created.status(), await created.text()).toBe(201);
  const { reservationId } = await created.json();
  await page.goto('/admin/reservas/' + reservationId);
  await page.getByRole('button', { name: 'Agregar titular a los alojados', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar acompañante', exact: true }).click();
  const companion = page.getByRole('group', { name: 'Ocupante 2', exact: true });
  await companion.getByLabel(/^Nombre/).fill('Acompañante');
  await companion.getByLabel(/^Apellido/).fill('Sin cuenta');
  await page.getByRole('button', { name: 'Guardar huéspedes', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Huéspedes de la estadía guardados' }),
  ).toBeVisible();
  const result = await (await page.request.get('/api/admin/reservations/' + reservationId)).json();
  expect(result.guestData.occupants).toHaveLength(2);
  expect(result.guestData.occupants[1].profile.email).toBeNull();
});
