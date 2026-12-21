import { expect, test } from '@playwright/test'

const type={id:1,code:'peticion',title_en:'Petition',title_es:'Petición',is_enabled:1,sort_order:1}
const row={id:1,code:'TEST-PQR',order_id:1,uid:1,type_id:1,description:'Caso sintético',status:'abierta',
  assigned_admin_id:0,sla_due_at:'2026-12-30 12:00:00',resolution_summary:null,created_at:'2026-12-01',
  updated_at:'2026-12-01',closed_at:null,type_code:'peticion',title_en:'Petition',title_es:'Petición',
  oid:'TEST-1',order_status:1,rid:1,customer_name:'Cliente sintético',customer_mobile:null,rider_name:null,rider_mobile:null,overdue:0}

test('soporte consulta y atiende PQR sin acceso a configuración',async({page})=>{
  let status='abierta'
  await page.route('**/api/session',r=>r.fulfill({json:{role:5,csrf:'test-only',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/pqr/open-count',r=>r.fulfill({json:{count:1}}))
  await page.route('**/api/pqr/types',r=>r.fulfill({json:[type]}))
  await page.route('**/api/pqr/cases?**',r=>r.fulfill({json:[{...row,status}]}))
  await page.route('**/api/pqr/cases/1',r=>r.fulfill({json:{case:{...row,status},messages:[]}}))
  await page.route('**/api/pqr/cases/1/actions',async r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('test-only')
    expect(r.request().postDataJSON().action).toBe('take')
    status='en_atencion';await r.fulfill({json:{id:1,status}})
  })
  await page.goto('/pantallas/pqr_list')
  await page.getByRole('button',{name:'Atención PQR'}).click()
  await expect(page.getByLabel('1 PQR abiertos')).toBeVisible()
  await page.getByRole('link',{name:'TEST-PQR'}).click()
  await page.getByLabel('Acción').selectOption('take')
  await page.getByRole('button',{name:'Aplicar acción'}).click()
  await expect(page.getByText('En atención',{exact:true})).toBeVisible()
  await page.goto('/pantallas/pqr_type_list')
  await expect(page.getByText(/sin permiso|acceso denegado|no tienes acceso/i)).toBeVisible()
})

test('administrador guarda un tipo de PQR',async({page})=>{
  let saved=false
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/pqr/open-count',r=>r.fulfill({json:{count:0}}))
  await page.route('**/api/pqr/types',async r=>{
    if(r.request().method()==='POST'){saved=true;await r.fulfill({json:{ok:true}})}
    else await r.fulfill({json:[type]})
  })
  await page.goto('/pantallas/pqr_type')
  await page.getByLabel('Código').fill('prueba')
  await page.getByLabel('Nombre en español').fill('Prueba')
  await page.getByLabel('Nombre en inglés').fill('Test')
  await page.getByRole('button',{name:'Guardar'}).click()
  await expect(page).toHaveURL(/pqr_type_list/)
  expect(saved).toBe(true)
})

test('PQR muestra etiquetas y nombres en inglés',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/pqr/open-count',r=>r.fulfill({json:{count:0}}))
  await page.route('**/api/pqr/types',r=>r.fulfill({json:[type]}))
  await page.route('**/api/pqr/cases?**',r=>r.fulfill({json:[row]}))
  await page.goto('/pantallas/pqr_list')
  await page.getByRole('button',{name:'Idioma'}).click()
  await page.getByRole('button',{name:'Inglés'}).click()
  await expect(page.getByRole('cell',{name:'Petition'})).toBeVisible()
  await expect(page.getByRole('cell',{name:'Open'})).toBeVisible()
})
