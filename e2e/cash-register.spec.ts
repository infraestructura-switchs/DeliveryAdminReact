import { expect, test } from '@playwright/test';

test('cash registers filter and open a session with its movements', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 4, csrf: 'synthetic', expiresAt: Date.now() + 3600000 } }));
  const session = { id: '1', riderId: '7', riderName: 'Repartidor de prueba', status: 'pending_approval', openedAt: '2026-01-10 09:00:00', closedAt: null, openingFloat: 10, expectedCash: 30, countedCash: null, discrepancy: null, closingNote: null };
  let filter = '';
  await page.route('**/api/finance/cash-sessions**', route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/1')) return route.fulfill({ json: { session, summary: { held: 20, delivered: 0, otherSale: 0, salesCount: 1 }, transactions: [
      { id: '9', happenedAt: '2026-01-10 10:00:00', type: 'cash_sale', reason: null, orderId: '3', orderCode: 'P-3', amount: 20, handoverStatus: 'held', collectedAmount: 20, changeAmount: 0 },
    ] } });
    filter = url.search;
    return route.fulfill({ json: { sessions: [session], riders: [{ id: '7', name: 'Repartidor de prueba' }], openCount: 0, pendingCount: 1, heldTotal: 20 } });
  });
  await page.goto('/pantallas/cash_register_sessions');
  await expect(page.getByRole('heading', { name: 'Caja de repartidores' })).toBeVisible();
  await expect(page.getByLabel('Resumen de cajas').locator('.metric')).toHaveCount(3);
  await expect(page.getByRole('columnheader', { name: 'Identificador' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '1', exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Acción' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Repartidor de prueba' })).toBeVisible();
  await page.getByLabel('Fecha desde').fill('2026-01-01');
  await page.getByLabel('Fecha hasta').fill('2026-01-31');
  await page.getByLabel('Estado').selectOption('pending_approval');
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect.poll(() => filter).toContain('status=pending_approval');
  await page.getByRole('link', { name: 'Ver detalle' }).click();
  await expect(page.getByRole('heading', { name: 'Detalle de caja #1' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'P-3' })).toBeVisible();
  await page.screenshot({ path: 'artifacts/cash-register-synthetic.png', fullPage: true });
});

test('cash approval and handover use capability and CSRF', async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 1, csrf: 'synthetic', expiresAt: Date.now() + 3600000 } }));
  await page.route('**/api/finance/cash-sessions/1', route => route.fulfill({ json: {
    session: { id: '1', riderId: '7', riderName: 'Repartidor de prueba', status: 'pending_approval', openedAt: '2026-01-10', closedAt: null, openingFloat: 10, expectedCash: 30, countedCash: null, discrepancy: null, closingNote: null },
    summary: { held: 20, delivered: 0, otherSale: 0, salesCount: 1 },
    transactions: [{ id: '9', happenedAt: '2026-01-10', type: 'cash_sale', reason: null, orderId: '3', orderCode: 'P-3', amount: 20, handoverStatus: 'n_a', collectedAmount: 20, changeAmount: 0 }],
  } }));
  const actions: { path: string; csrf: string | undefined }[] = [];
  await page.route('**/api/finance/cash-operations/**', route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { canApprove: true, canHandover: true } });
    actions.push({ path: new URL(req.url()).pathname, csrf: req.headers()['x-csrf-token'] });
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/pantallas/cash_register_session?id=1');
  await page.getByLabel('Nota de aprobación').fill('Nota de prueba');
  await page.getByRole('button', { name: 'Aprobar caja' }).click();
  await expect.poll(() => actions.length).toBe(1);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Marcar entregado' }).click();
  await expect.poll(() => actions.length).toBe(2);
  expect(actions).toEqual([
    { path: '/api/finance/cash-operations/1/approve', csrf: 'synthetic' },
    { path: '/api/finance/cash-operations/1/transactions/9/handover', csrf: 'synthetic' },
  ]);
});
