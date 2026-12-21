import { expect, test } from '@playwright/test';

test('distancia usa pedido con GPS y permite asignar al resultado ordenado', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 4, csrf: 'test-only', expiresAt: Date.now() + 3600000 } }));
  await page.route('**/api/orders/distance-options', route => route.fulfill({ json: [
    { id: 7, oid: 'ORDEN SINTÉTICA', address: 'Sector sintético', status: 'pending', latitude: '4.1', longitude: '-76.2' },
  ] }));
  await page.route('**/api/orders/rider-distances', route => {
    expect(route.request().postDataJSON()).toEqual({ oid: '7', address: '', city: '', latitudDestino: '', longitudDestino: '', search_riders: true });
    return route.fulfill({ json: { status: 'ready', info: 'ORDEN SINTÉTICA — Sector sintético', ranked: [
      { id: 5, name: 'Repartidor cercano sintético', mobile: '0005', neighborhood: 'Barrio sintético', active_orders: 1, distance_km: 1.234 },
    ] } });
  });
  await page.goto('/pantallas/distance_rider_order');
  await page.getByLabel('Pedido con GPS').selectOption('7');
  await page.getByRole('button', { name: 'Buscar repartidores' }).click();
  await expect(page.getByText('ORDEN SINTÉTICA — Sector sintético')).toBeVisible();
  await expect(page.getByText('1.23 km')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Asignar' })).toHaveAttribute('href', '/pantallas/assign_delivery_boy?oid=7');
});

test('búsqueda por dirección explica que geocodificación externa sigue pendiente', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 } }));
  await page.route('**/api/orders/distance-options', route => route.fulfill({ json: [] }));
  await page.route('**/api/orders/rider-distances', route => route.fulfill({ json: { status: 'geocoding-pending', info: '', ranked: [] } }));
  await page.goto('/pantallas/distance_rider_order');
  await page.getByLabel('Dirección de destino').fill('Dirección sintética');
  await page.getByRole('button', { name: 'Buscar repartidores' }).click();
  await expect(page.getByText(/requiere geocodificación externa/)).toBeVisible();
});
