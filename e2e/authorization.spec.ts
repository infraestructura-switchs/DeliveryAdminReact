import { expect, test } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const backend = process.env.CHASQUI_BACKEND_DIR ?? resolve(process.cwd(), '..', 'DeliveryBackendNestJS')
test.skip(!process.env.CHASQUI_PHP_REFERENCE, 'Requiere referencia PHP local de solo lectura')
const fixture = join(backend, 'test/fixtures/rows.json')
const php = join(backend, 'test/fixtures/run-php.py')
const env = { ...process.env, PYTHONUTF8: '1' }
type Row = { base_value: string | null; additional: string | null; start_date: string | null; end_date: string | null; city_name: string | null; status: string | null }

function legacy(role: number, empty = false) {
  return JSON.parse(execFileSync('python', [php, String(role), empty ? '1' : '0'], { env, encoding: 'utf8' })) as {
    allowed: boolean; rows?: string[][]; queryShape?: { cityFilter: boolean; recordFilter: boolean; leftJoin: boolean; ordered: boolean }
  }
}

async function startFixture(empty = false) {
  const child = spawn(process.execPath, [join(backend, 'dist-test/test/fixture-server.js'), fixture], {
    env: { ...process.env, NODE_ENV: 'test', FIXTURE_EMPTY: empty ? '1' : '0' }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stderr = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { stderr += chunk })
  const port = await new Promise<number>((resolve, reject) => {
    const lines = createInterface({ input: child.stdout })
    const timeout = setTimeout(() => { child.kill(); reject(new Error('Fixture timeout')) }, 20000)
    child.once('exit', code => { clearTimeout(timeout); reject(new Error(`Fixture stopped (${code}): ${stderr.trim()}`)) })
    lines.on('line', line => {
      const match = /^READY (\d+)$/.exec(line)
      if (match) { clearTimeout(timeout); lines.close(); resolve(Number(match[1])) }
    })
  })
  return { url: 'http://127.0.0.1:' + port, close: () => child.kill() }
}

test('F05 compara PHP, Nest y React con cuatro roles y datos sintéticos', async ({ browser, baseURL }) => {
  const origin = baseURL!
  test.setTimeout(120000)
  execFileSync(process.execPath, [join(backend, 'node_modules/typescript/bin/tsc'), '-p', join(backend, 'tsconfig.test.json')])
  const server = await startFixture()
  const emptyServer = await startFixture(true)
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  let upstream = server.url
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: upstream + url.pathname + url.search })
    await route.fulfill({ response })
  })
  try {
    for (const role of [1, 2, 3, 4]) {
      const original = legacy(role)
      const login = await fetch(server.url + '/api/session', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: String(role), password: 'synthetic-password' }) })
      expect(login.status).toBe(200)
      const cookie = login.headers.get('set-cookie')!.split(';')[0]!
      const result = await fetch(server.url + '/api/rates/cities', { headers: { Cookie: cookie } })
      expect(original.allowed).toBe(role === 1 || role === 3)
      expect(result.status).toBe(original.allowed ? 200 : 403)
      if (original.allowed) {
        expect(original.queryShape).toEqual({ cityFilter: false, recordFilter: false, leftJoin: true, ordered: true })
        const rows = await result.json() as { baseValue: string | null; additional: string | null; city: string | null }[]
        const source = JSON.parse(readFileSync(fixture, 'utf8')) as Row[]
        expect(rows.map(r => [r.baseValue, r.additional, r.city])).toEqual(source.map(r => [r.base_value, r.additional, r.city_name]))
      }
    }
    const page = await context.newPage()
    await page.goto(origin + '/acceso')
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await page.screenshot({ path: 'artifacts/f05-acceso.png' })
    await page.locator('[name=username]').fill('3')
    await page.locator('[name=password]').fill('synthetic-password')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(page).toHaveURL(/\/pantallas\/rate_city_list$/)
    const rows = page.locator('.admin-table tbody tr')
    await expect(rows).toHaveCount(4)
    const cells = await rows.evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll('td')].slice(0, 7).map(td => td.textContent?.trim() ?? '')))
    expect(cells).toEqual(legacy(3).rows)
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Cobertura', exact: true }).click()
    await page.screenshot({ path: 'artifacts/f05-navegacion-rol3.png' })
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => page.locator('.sidebar-shell').evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(0)
    const layout = await page.evaluate(() => {
      const table = document.querySelector('.admin-table-scroll') as HTMLElement
      return { pageFits: document.documentElement.scrollWidth <= innerWidth, tableScrolls: table.scrollWidth > table.clientWidth }
    })
    expect(layout).toEqual({ pageFits: true, tableScrolls: true })
    await page.screenshot({ path: 'artifacts/f05-tabla-movil.png', animations: 'disabled' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByRole('searchbox', { name: 'Buscar', exact:true }).fill('Ciudad B')
    await expect(rows).toHaveCount(1)
    await expect(rows.filter({ hasText: 'Ciudad B' })).toHaveCount(1)
    await page.getByRole('searchbox', { name: 'Buscar', exact:true }).fill('sin coincidencias')
    await expect(page.getByText('No hay registros disponibles.')).toBeVisible()
    expect(legacy(3, true).rows).toEqual([])
    upstream = emptyServer.url
    await page.reload()
    // The other fixture has its own session store, so a fresh login is required.
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await page.locator('[name=username]').fill('3')
    await page.locator('[name=password]').fill('synthetic-password')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(page.getByText('No hay registros disponibles.')).toBeVisible()
    for (const role of [2, 4, 1]) {
      await page.getByRole('button', { name: 'Perfil' }).click()
      await page.getByRole('button', { name: 'Cerrar sesión' }).click()
      await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
      await page.goto(origin + '/acceso')
      await page.locator('[name=username]').fill(String(role))
      await page.locator('[name=password]').fill('synthetic-password')
      await page.getByRole('button', { name: 'Iniciar sesión' }).click()
      await expect(page).toHaveURL(role === 2 ? origin + '/pantallas/ally_list' : origin + '/')
      if (role !== 1) {
        await page.goto(origin + '/pantallas/rate_city_list')
        await expect(page.getByRole('heading', { name: 'Acceso denegado' })).toBeVisible()
      }
    }
  } finally { await context.close(); server.close(); emptyServer.close() }
})
