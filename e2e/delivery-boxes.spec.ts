import { expect, test } from '@playwright/test';

async function login(page: import('@playwright/test').Page) {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 } }));
}

test('tipos de caja crea, edita y elimina con CSRF', async ({ page }) => {
  await login(page);
  let rows: { id: number; name: string; status: string }[] = [];
  await page.route('**/api/delivery-boxes/types', async route => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({ json: rows });
    expect(request.headers()['x-csrf-token']).toBe('test-only');
    const body = JSON.parse(request.postData()?.match(/name="payload"\r\n\r\n([^\r]+)/)?.[1] ?? '{}') as { name: string };
    if (request.method() === 'POST') rows = [{ id: 1, name: body.name, status: 'Activo' }];
    return route.fulfill({ json: { ok: true }, status: request.method() === 'POST' ? 201 : 200 });
  });
  await page.route('**/api/delivery-boxes/types/1', route => {
    expect(route.request().headers()['x-csrf-token']).toBe('test-only');
    if (route.request().method() === 'PUT') {
      const body=JSON.parse(route.request().postData()?.match(/name="payload"\r\n\r\n([^\r]+)/)?.[1] ?? '{}') as {name:string};
      rows = [{ id: 1, name: body.name, status: 'Activo' }];
    }
    else rows = [];
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/pantallas/delivery_box_type_list');
  await page.getByRole('link', { name: 'Nuevo tipo' }).click();
  await page.getByLabel('Nombre del tipo').fill('Caja sintética');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Caja sintética')).toBeVisible();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Nombre del tipo').fill('Caja editada');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Caja editada')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();
});

test('cajas muestra columnas PHP y edita los campos confirmados', async ({ page }) => {
  await login(page);
  let rows = [{ id: 8, length: 20, height: 10, cold_load: 'No', delivery_box_type: 2, box_type_name: 'Térmica sintética', status: 'Activo', imageUrl: null }];
  await page.route('**/api/delivery-boxes/types/options', route => route.fulfill({ json: [{ id: 2, name: 'Térmica sintética' }] }));
  await page.route('**/api/delivery-boxes', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: rows });
    expect(route.request().headers()['x-csrf-token']).toBe('test-only');
    expect(route.request().headers()['content-type']).toContain('multipart/form-data');
    expect(route.request().postData()).toContain('"delivery_box_type":"2"');
    rows = [{ ...rows[0]!, length: 25, cold_load: 'Sí' }];
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/delivery-boxes/8', route => {
    expect(route.request().headers()['x-csrf-token']).toBe('test-only');
    if (route.request().method() === 'PUT') rows = [{ ...rows[0]!, length: 25, cold_load: 'Sí' }];
    else rows = [];
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/pantallas/delivery_box_list');
  for (const heading of ['Largo', 'Alto', 'Carga fría', 'Tipo de caja', 'Imagen', 'Estado', 'Acciones'])
    await expect(page.getByRole('columnheader', { name: heading })).toBeVisible();
  await expect(page.getByText('Térmica sintética')).toBeVisible();
  await page.getByRole('link', { name: 'Editar' }).click();
  await page.getByLabel('Largo').fill('25');
  await page.getByLabel('Carga fría').selectOption({ label: 'Sí' });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('25')).toBeVisible();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();
});
