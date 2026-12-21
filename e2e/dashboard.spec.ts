import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('**/api/session', route => route.fulfill({ json: { role: 1, csrf: 'synthetic', expiresAt: Date.now() + 600000 } }))
  await page.route('**/api/orders', route => route.fulfill({ json: [] }))
})

test('panel conserva estructura PHP sin funciones añadidas', async ({ page, baseURL }) => {
  const external: string[] = []
  const errors: string[] = []
  page.on('request', r => { if (new URL(r.url()).origin !== new URL(baseURL!).origin) external.push(r.url()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: 1680, height: 980 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Panel operativo' })).toBeVisible()
  await expect(page.locator('.metric')).toHaveCount(8)
  await expect(page.locator('.operation-grid .panel')).toHaveCount(2)
  await expect(page.locator('table, .map, .chart, .activity-list')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/dashboard-desktop.png', fullPage: true })
  expect(external).toEqual([])
  expect(errors).toEqual([])
})

test('menú, rutas SPA, idioma y acceso', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegación principal' })
  await nav.getByRole('textbox', { name: 'Buscar en el menú' }).fill('Completados')
  await nav.getByRole('link', { name: /Pedidos Completados/i }).click()
  await expect(page).toHaveURL(/\/pantallas\/orders$/)
  await expect(page.getByRole('heading', {name:'Pedidos completados'})).toBeVisible()
  await page.getByRole('button', { name: 'Idioma' }).click()
  await page.getByRole('button', { name: 'Inglés' }).click()
  await expect(page.getByRole('button', { name: 'Idioma' })).toContainText('EN')
  await page.unroute('**/api/session')
  await page.route('**/api/session', route => route.fulfill({ status: 401, json: {} }))
  await page.goto('/acceso')
  await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled()
})

test('menú móvil y captura completa', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Panel operativo' })).toBeVisible()
  await page.screenshot({ path: 'test-results/dashboard-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'Alternar menú' }).click()
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible()
  await page.getByRole('navigation').getByRole('button', { name: 'Pedidos', exact: true }).click()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Pedidos Completados' })).toBeVisible()
})

test('la sesión vencida redirige al acceso', async ({ page }) => {
  await page.unroute('**/api/session')
  await page.route('**/api/session', route => route.fulfill({
    json: { role: 1, csrf: 'synthetic', expiresAt: Date.now() + 1500 },
  }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Panel operativo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
})

test('cerrar una sesión ya revocada vuelve al acceso', async ({ page }) => {
  await page.unroute('**/api/session')
  await page.route('**/api/session', route => route.request().method() === 'DELETE'
    ? route.fulfill({ status: 401, json: {} })
    : route.fulfill({ json: { role: 1, csrf: 'synthetic', expiresAt: Date.now() + 600000 } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
})
test.beforeEach(async ({ page }) => {
  await page.route('**/api/dashboard', route => route.fulfill({ json: {
    pending: 0, assigned: 0, processing: 0, completed: 1, cancelled: 0,
    sales: '1.000000', ridersOnline: 3, ridersTotal: 4, rechargePending: 0,
    queue: [], onlineRiders: [
      { id: 1, name: 'Local 1', neighborhood: null, active_orders: 0 },
      { id: 2, name: 'Local 2', neighborhood: null, active_orders: 0 },
      { id: 4, name: 'Local 4', neighborhood: null, active_orders: 0 },
    ],
  } }));
});
