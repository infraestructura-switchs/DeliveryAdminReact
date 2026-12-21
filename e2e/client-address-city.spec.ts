import { expect, test } from '@playwright/test';

test('la dirección del cliente muestra la ciudad registrada', async ({ page }) => {
  await page.route('**/api/session', r => r.fulfill({
    json: { role: 1, csrf: 'test-only', expiresAt: Date.now() + 3600000 },
  }));
  await page.route('**/api/clients/1/addresses', r => r.fulfill({ json: [
    { id: 2, name: 'Dirección sintética', hno: '', society: '', area: '', pincode: '',
      landmark: '', type: 'Casa', city_name: 'Ciudad sintética' },
  ] }));
  await page.goto('/pantallas/address?uid=1');
  await expect(page.getByRole('columnheader', { name: 'Ciudad' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Ciudad sintética' })).toBeVisible();
});
