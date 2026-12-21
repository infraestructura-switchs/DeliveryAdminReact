import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test('líneas, origen y total del pedido en ' + viewport.width, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/api/session', route => route.fulfill({
      json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 },
    }));
    await page.route('**/api/orders/form-options', route => route.fulfill({ json: {
      clients: [{ id: 1, name: 'Cliente sintético', email: 'cliente-prueba@example.invalid', mobile: '000' }],
      cities: [{ city_id: 1, city_name: 'Ciudad sintética' }], defaultCityId: '1',
      areas: [], categories: [{ id: 1, catname: 'Categoría sintética' }],
      products: [{ id: 1, pname: 'Producto sintético', pprice: 5, cid: 1,
        allyid: 1, ally_name: 'Aliado sintético', ally_address: 'Dirección sintética' }],
      variants: [{ id: 1, product_id: 1, label: 'Unidad', price: 5, qty_on_hand: 10 },
        { id: 2, product_id: 1, label: 'Caja', price: 12, qty_on_hand: 10 }],
      payments: [{ id: 1, title: 'Pago sintético' }], canCreate: true,
    } }));
    await page.route('**/api/orders/delivery-quote', route => route.fulfill({
      json: { fee: '2500.00', source: 'city' },
    }));
    await page.route('**/api/orders/clients/1/addresses', route => route.fulfill({
      json: [{ id: 2, uid: 1, name: 'Dirección sintética', line: 'Calle sintética',
        city_id: 1, latitude: null, longitude: null }],
    }));
    await page.goto('/pantallas/add_orders');
    await page.getByLabel('Buscar cliente').fill('cliente-prueba@example.invalid');
    await page.getByLabel('Cliente', { exact: true }).selectOption('1');
    await page.getByLabel('Dirección guardada').selectOption('2');
    await page.getByLabel('Buscar producto').fill('Producto sintético');
    await page.getByLabel('Producto', { exact: true }).selectOption('1');
    await expect(page.getByText('Aliado sintético')).toBeVisible();
    await expect(page.locator('.order-origin').getByText('Dirección sintética')).toBeVisible();
    await page.getByLabel('Presentación', { exact: true }).selectOption('Caja');
    await page.getByRole('button', { name: 'Agregar producto' }).click();
    await page.getByLabel('Presentación', { exact: true }).selectOption('Unidad');
    await page.getByRole('button', { name: 'Agregar producto' }).click();
    await expect(page.locator('.order-lines-table tbody tr')).toHaveCount(2);
    await page.getByLabel('Cantidad de Producto sintético Caja').fill('3');
    await expect(page.locator('.order-lines-table tbody tr').first()).toContainText('36');
    await page.locator('.order-lines-table tbody tr').last().getByRole('button', { name: 'Quitar' }).click();
    await expect(page.locator('.order-lines-table tbody tr')).toHaveCount(1);
    await expect(page.locator('.order-breakdown')).toContainText('36');
    await expect(page.getByLabel('Domicilio', { exact: true })).toHaveValue('2500.00');
    await expect(page.locator('.order-total')).toContainText('2.536');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  });
}
