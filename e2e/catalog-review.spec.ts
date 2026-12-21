import { expect, test } from '@playwright/test';

test('el menú distingue alta y edición de productos', async ({ page }) => {
  await page.route('**/api/session', r => r.fulfill({
    json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 },
  }));
  await page.route('**/api/catalog/options', r => r.fulfill({
    json: { categories: [], subcategories: [], allies: [] },
  }));
  await page.route('**/api/catalog/products', r => r.fulfill({ json: [] }));
  await page.goto('/pantallas/productlist');
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(nav.getByRole('link', { name: 'Agregar producto' }).first()).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Lista de Productos' }).first()).not.toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Lista de Productos' }).first()).toHaveAttribute('aria-current', 'page');
});

test('el formulario de producto conserva sus secciones en móvil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/session', r => r.fulfill({
    json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 },
  }));
  await page.route('**/api/catalog/options', r => r.fulfill({
    json: { categories: [], subcategories: [], allies: [] },
  }));
  await page.route('**/api/catalog/products', r => r.fulfill({ json: [] }));
  await page.goto('/pantallas/productlist?nuevo=1');
  for (const title of ['Información general', 'Galería de imágenes', 'Presentaciones e inventario', 'Descuentos', 'Publicación']) {
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
