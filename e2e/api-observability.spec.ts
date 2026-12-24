import { expect, test } from '@playwright/test'

const requestId = 'd9428888-122b-4a3f-9e6a-710000000001'

for (const example of [
  { status: 401, diagnostic: 'Autenticación', ref: requestId, safeRef: true, message: 'Credenciales inválidas.' },
  { status: 503, diagnostic: 'Error del servidor', ref: 'private@example.invalid', safeRef: false, message: 'No se pudo iniciar sesión.' },
]) {
  test(`mantiene el aviso de acceso HTTP ${example.status} con diagnóstico saneado`, async ({ page }) => {
    await page.route('**/api/**', route => route.fulfill({ status: 404 }))
    await page.route('**/api/session', route => route.request().method() === 'POST'
      ? route.fulfill({ status: example.status, headers: { 'X-Request-ID': example.ref }, json: { message: 'Texto privado de prueba' } })
      : route.fulfill({ status: 401 }))
    await page.goto('/acceso')
    await page.locator('[name=username]').fill('tester@example.invalid')
    await page.locator('[name=password]').fill('synthetic')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText(example.message)
    await expect(alert).toContainText(example.diagnostic)
    await expect(alert).not.toContainText('Texto privado de prueba')
    if (example.safeRef) await expect(alert).toContainText(example.ref)
    else await expect(alert).not.toContainText(example.ref)
  })
}

test('caja conserva la referencia de la operación tras consultar de nuevo', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 404 }))
  await page.route('**/api/session', route => route.fulfill({
    json: { role: 1, csrf: 'synthetic', expiresAt: Date.now() + 3600000 },
  }))
  let reads = 0
  await page.route('**/api/finance/cash-sessions/1', route => {
    reads++
    return route.fulfill({ json: {
      session: { id: '1', riderId: '7', riderName: 'Repartidor de prueba', status: 'pending_approval',
        openedAt: '2026-01-10', closedAt: null, openingFloat: 10, expectedCash: 30, countedCash: null,
        discrepancy: null, closingNote: null },
      summary: { held: 20, delivered: 0, otherSale: 0, salesCount: 1 },
      transactions: [],
    } })
  })
  await page.route('**/api/finance/cash-operations/capabilities', route => route.fulfill({
    json: { canApprove: true, canHandover: false },
  }))
  await page.route('**/api/finance/cash-operations/1/approve', route => route.fulfill({
    status: 403, headers: { 'X-Request-ID': requestId },
  }))
  await page.goto('/pantallas/cash_register_session?id=1')
  await page.getByRole('button', { name: 'Aprobar caja' }).click()
  await expect.poll(() => reads).toBe(2)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('No se pudo confirmar la operación. Consulte el estado antes de repetirla.')
  await expect(alert).toContainText('Permiso insuficiente')
  await expect(alert).toContainText(requestId)
})
