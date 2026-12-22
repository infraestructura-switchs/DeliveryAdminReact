import { expect, test, type Page } from '@playwright/test';

const fixtureDashboard = {
  pending: 0, assigned: 0, processing: 0, completed: 1, cancelled: 0,
  sales: '1.000000', ridersOnline: 3, ridersTotal: 4, rechargePending: 0,
  queue: [], onlineRiders: [1, 2, 4].map(id => ({ id, name: 'Local ' + id, neighborhood: null, active_orders: 0 })),
};
async function fixture(page: Page, role: 1 | 3 = 1) {
  const rows = [{ id: '1', serial: 1, baseValue: '12.50', additional: '1.123456',
    startDate: '2091-01-01', endDate: '2091-01-02', cityId: '1', city: 'Ciudad A', status: 'Activo', published: true }];
  await page.route('**/api/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/session') return route.fulfill({ json: { role, csrf: 'synthetic-test', expiresAt: Date.now() + 600000 } });
    if (path === '/api/dashboard') return route.fulfill({ json: fixtureDashboard });
    if (path === '/api/rates/cities/options') return route.fulfill({ json: [{ id: '1', city_name: 'Ciudad A' }] });
    if (path === '/api/rates/cities' && req.method() === 'GET') return route.fulfill({ json: rows });
    if (path.startsWith('/api/rates/cities') && req.method() !== 'GET') {
      expect(req.headers()['x-csrf-token']).toBe('synthetic-test');
      if (req.method() === 'DELETE') rows.splice(rows.findIndex(r => r.id === path.split('/').pop()), 1);
      else {
        const b = req.postDataJSON();
        const row = { ...b, id: '1', serial: 1, city: 'Ciudad A', published: b.status === 'Activo' };
        if (req.method() === 'POST') rows.push({ ...row, id: '2', serial: 2 });
        else rows[0] = row;
      }
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
}
test('CRUD visual de tarifas y confirmación', async ({ page }) => {
  await fixture(page);
  await page.goto('/pantallas/rate_city_list');
  await expect(page.getByRole('button', { name: 'Nueva tarifa' })).toBeVisible();
  await page.getByRole('button', { name: 'Nueva tarifa' }).click();
  await page.getByLabel('Valor base').fill('25.50');
  await page.getByLabel('Adicional').fill('0.123456');
  await page.getByLabel('Fecha inicio').fill('2091-01-01');
  await page.getByLabel('Fecha fin').fill('2091-01-02');
  await page.getByLabel('Ciudad', { exact: true }).selectOption('1');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Editar' }).first().click();
  await page.getByLabel('Valor base').fill('19.50');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.admin-table tbody tr').first()).toContainText('19,50');
  await page.getByRole('button', { name: 'Eliminar' }).first().click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Eliminar' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('No hay registros disponibles.')).toBeVisible();
});
test('rol 3 puede crear tarifa y conserva restricciones por fila', async ({ page }) => {
  await fixture(page, 3);
  await page.goto('/pantallas/rate_city_list');
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);
  await page.getByRole('button', {name:'Nueva tarifa'}).click();
  await page.getByLabel('Valor base').fill('-1');
  expect(await page.getByLabel('Valor base').evaluate(e => (e as HTMLInputElement).validity.rangeUnderflow)).toBe(true);
  await page.getByLabel('Valor base').fill('0');
  await page.getByLabel('Fecha inicio').fill('2091-01-02');
  await page.getByLabel('Fecha fin').fill('2091-01-01');
  expect(await page.getByLabel('Fecha fin').evaluate(e => (e as HTMLInputElement).validity.rangeUnderflow)).toBe(true);
  await page.getByLabel('Fecha fin').fill('2091-01-02');
  await page.getByLabel('Ciudad', {exact:true}).selectOption('1');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(2);
});
test('capturas de tablero y tarifas en escritorio y móvil', async ({ page }) => {
  await fixture(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.metric')).toHaveCount(8);
  await page.screenshot({ path: 'artifacts/f06-dashboard-desktop.png', fullPage: true });
  await page.goto('/pantallas/rate_city_list');
  await expect(page.locator('.admin-table tbody tr')).toHaveCount(1);
  await page.screenshot({ path: 'artifacts/f06-tarifas-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => (document.querySelector('.sidebar')?.getBoundingClientRect().right ?? 0) <= 1);
  await expect(page.locator('.admin-table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: 'artifacts/f06-tarifas-mobile.png', fullPage: true });
  await page.goto('/');
  await expect(page.locator('.metric')).toHaveCount(8);
  await page.screenshot({ path: 'artifacts/f06-dashboard-mobile.png', fullPage: true });
});
