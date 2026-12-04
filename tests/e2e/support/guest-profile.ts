import type { Locator, Page } from '@playwright/test';

export async function fillGuestPersonalData(scope: Locator | Page) {
  await scope.getByLabel(/^Tipo de documento/).selectOption('DNI');
  await scope.getByLabel(/^Número de documento/).fill('00123456');
  await scope.getByLabel(/^Domicilio/).fill('Calle de prueba 123');
  await scope.getByLabel(/^Nacionalidad/).fill('Argentina');
  await scope.getByLabel(/^Provincia/).fill('Salta');
  await scope.getByLabel(/^País/).fill('Argentina');
}
