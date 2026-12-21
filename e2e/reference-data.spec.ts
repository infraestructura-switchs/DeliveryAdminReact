import { expect, test } from '@playwright/test'

test('referencias administrativas muestran registros y guardan con CSRF',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'fixture',expiresAt:Date.now()+3600000}}))
  let sent=false
  await page.route('**/api/system-admin/reference/**',r=>{
    if(r.request().method()!=='GET'){
      expect(r.request().headers()['x-csrf-token']).toBe('fixture')
      sent=true;return r.fulfill({json:{ok:true}})
    }
    return r.fulfill({json:[{id:1,code:'QA',name:'Documento de prueba',is_enabled:1}]})
  })
  await page.goto('/pantallas/identification_document_list')
  await expect(page.getByRole('heading',{name:'Documentos de identificación'})).toBeVisible()
  await page.getByRole('link',{name:'Editar'}).click()
  await expect(page.getByLabel('Nombre')).toHaveValue('Documento de prueba')
  await page.getByLabel('Nombre').fill('Documento actualizado')
  await page.getByRole('button',{name:'Guardar'}).click()
  await expect(page).toHaveURL(/identification_document_list$/)
  expect(sent).toBe(true)
})
