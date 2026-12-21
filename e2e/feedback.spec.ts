import { expect, test } from '@playwright/test';

test('comentarios muestra las columnas PHP y no agrega acciones', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 } }));
  await page.route('**/api/feedback', route => route.fulfill({ json: [
    { id: 2, user_name: 'Cliente sintético', user_mobile: '000000', rate: 5, msg: 'Comentario sintético' },
  ] }));
  await page.goto('/pantallas/feed');
  await expect(page.getByRole('heading', { name: 'Comentarios' })).toBeVisible();
  await expect(page.getByText('Cliente sintético')).toBeVisible();
  await expect(page.getByText('000000')).toBeVisible();
  await expect(page.getByText('Comentario sintético')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acciones' })).toHaveCount(0);
});
