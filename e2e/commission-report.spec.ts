import { expect, test } from '@playwright/test';

test('commission report filters dates and renders ledger totals', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 4, csrf: 'synthetic', expiresAt: Date.now() + 3600000 } }));
  const ranges: string[] = [];
  await page.route('**/api/finance/commission-report**', route => {
    ranges.push(new URL(route.request().url()).search);
    return route.fulfill({ json: {
      items: [{ createdAt: '2026-01-15 12:00:00', orderId: '7', orderCode: 'P-7', riderName: 'Repartidor de prueba', paymentMethod: 'Efectivo', amount: 12.5 }],
      total: 12.5, byMethod: [{ method: 'Efectivo', amount: 12.5 }],
    } });
  });
  await page.goto('/pantallas/commission_report');
  await expect(page.getByRole('heading', { name: 'Informe de comisiones' })).toBeVisible();
  await expect.poll(() => ranges.length).toBeGreaterThan(0);
  await expect(page.getByRole('cell', { name: 'P-7' })).toBeVisible();
  await page.getByLabel('Desde').fill('2026-01-01');
  await page.getByLabel('Hasta').fill('2026-01-31');
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect.poll(() => ranges.at(-1)).toBe('?from=2026-01-01&to=2026-01-31');
  await expect(page.getByText('Efectivo', { exact: false }).first()).toBeVisible();
});
