import { expect, test } from '@playwright/test'

test('búsqueda superior enlaza opciones permitidas del menú',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'fixture',expiresAt:Date.now()+3600000}}))
  await page.goto('/')
  const search=page.getByRole('searchbox',{name:'Buscar en el menú'})
  await search.fill('Reportes')
  const results=page.locator('.top-search-results')
  await expect(results.getByRole('link',{name:'Reportes',exact:true})).toBeVisible()
  await results.getByRole('link',{name:'Reportes',exact:true}).click()
  await expect(page).toHaveURL(/\/pantallas\/reports$/)
  await search.fill('sin coincidencia de prueba')
  await expect(results.getByText('Sin resultados')).toBeVisible()
  await search.press('Escape')
  await expect(results).toHaveCount(0)
})
