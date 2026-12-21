import { expect, test } from '@playwright/test'
import { catalogCsvTemplate } from '../src/modules/catalog/csv-template'

test('plantilla y validación CSV conservan el archivo y no guardan',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'fixture',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/catalog/import',r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('fixture')
    return r.fulfill({json:{blocked:false,rows:[{line:2,seller:'Aliado de ejemplo',matches:1,errors:[]}]}})
  })
  await page.goto('/pantallas/import')
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Descargar plantilla'}).click()
  expect((await download).suggestedFilename()).toBe('import.csv')
  await page.getByLabel('Seleccionar archivo CSV').setInputFiles({
    name:'prueba.csv',mimeType:'text/csv',buffer:Buffer.from(catalogCsvTemplate())
  })
  await expect(page.getByText('prueba.csv')).toBeVisible()
  await page.getByRole('button',{name:'Validar archivo'}).click()
  await expect(page.getByRole('heading',{name:'Resultado de la validación'})).toBeVisible()
  await expect(page.getByText('Aliado identificado')).toBeVisible()
  await page.route('**/api/catalog/import/commit',r=>r.fulfill({json:{imported:1}}))
  await page.getByRole('button',{name:'Importar productos'}).click()
  await expect(page.getByText('Productos importados · 1')).toBeVisible()
})
