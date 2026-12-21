import { expect, test } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const backend = process.env.CHASQUI_BACKEND_DIR ?? resolve(process.cwd(), '..', 'DeliveryBackendNestJS')
test.skip(!process.env.CHASQUI_PHP_REFERENCE, 'Requiere referencia PHP local de solo lectura')
const fixture = join(backend, 'test/fixtures/rows.json')
const php = join(backend, 'test/fixtures/run-php.py')
const env = { ...process.env, PYTHONUTF8: '1' }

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

test('piloto compara tarifas PHP y React en un entorno sintético aislado', async ({ browser, baseURL }) => {
  const origin = baseURL!
  test.setTimeout(120000)
  execFileSync(process.execPath, [join(backend, 'node_modules/typescript/bin/tsc'), '-p', join(backend, 'tsconfig.test.json')])
  const server = await startFixture()
  const context = await browser.newContext({ viewport: { width: 1680, height: 980 } })
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    const response = await route.fetch({ url: server.url + url.pathname + url.search })
    await route.fulfill({ response })
  })
  try {
    const page = await context.newPage()
    await page.goto(origin + '/pantallas/rate_city_list')
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await page.locator('[name=username]').fill('3')
    await page.locator('[name=password]').fill('synthetic-password')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(page.getByRole('heading', { name: 'Tarifas por ciudad' })).toBeVisible()
    const rows = await page.locator('.rates-panel table tbody tr').evaluateAll(trs =>
      trs.map(tr => [...tr.querySelectorAll('td')].slice(0, 7).map(td => td.textContent?.trim() ?? '')))
    expect(rows.length).toBeGreaterThan(0)
    expect(rows).toEqual(legacy(3).rows)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => page.locator('.sidebar-shell').evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: 'Perfil' }).click()
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await page.goto(origin + '/pantallas/rate_city_list')
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  } finally {
    await context.close()
    server.close()
  }
})
