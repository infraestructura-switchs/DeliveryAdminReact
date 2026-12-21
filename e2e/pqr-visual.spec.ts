import { expect, test, type Page } from '@playwright/test'

const types=[
  {id:1,code:'peticion',title_en:'Petition',title_es:'Petición',is_enabled:1,sort_order:1},
  {id:2,code:'queja',title_en:'Complaint',title_es:'Queja',is_enabled:0,sort_order:2},
]
const item={id:1,code:'PQR-PRUEBA',order_id:12,uid:1,type_id:1,description:'Consulta sintética para revisión visual.',
  status:'en_atencion',assigned_admin_id:1,sla_due_at:'2026-12-30 12:00:00',resolution_summary:null,
  created_at:'2026-12-18 09:00:00',updated_at:'2026-12-18 09:00:00',closed_at:null,type_code:'peticion',
  title_en:'Petition',title_es:'Petición',oid:'PEDIDO-PRUEBA',order_status:1,rid:1,
  customer_name:'Cliente sintético',customer_mobile:null,rider_name:'Repartidor sintético',rider_mobile:null,overdue:0}
const capture=async(page:Page,name:string)=>{if(process.env.PQR_CAPTURE==='1')await page.screenshot({path:'artifacts/'+name+'.png',fullPage:true})}
async function fixtures(page:Page,role=1) {
  let fail=false
  const rows=types.map(t=>({...t}))
  await page.route('**/api/session',r=>r.fulfill({json:{role,csrf:'test-only',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/pqr/open-count',r=>r.fulfill({json:{count:1}}))
  await page.route('**/api/pqr/types',r=>r.fulfill({json:rows}))
  await page.route('**/api/pqr/types/*/toggle',async r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('test-only')
    if(fail){fail=false;await r.fulfill({status:500,json:{}});return}
    rows[0]!.is_enabled=rows[0]!.is_enabled?0:1
    await r.fulfill({json:{ok:true}})
  })
  await page.route(/\/api\/pqr\/cases(?:\?|$)/,r=>r.fulfill({json:[item]}))
  await page.route('**/api/pqr/cases/1',r=>r.fulfill({json:{case:item,messages:[
    {id:1,author_type:'admin',author_id:1,visibility:'internal',body:'Nota sintética.',created_at:'2026-12-18 10:00:00'},
  ]}}))
  return ()=>{fail=true}
}

for(const [name,width,height] of [['escritorio',1440,900],['movil',390,844]] as const) {
  test('PQR visual '+name,async({page})=>{
    await page.setViewportSize({width,height})
    await fixtures(page)
    await page.goto('/pantallas/pqr_type_list')
    await expect(page.getByRole('heading',{name:'Tipos de PQR'})).toBeVisible()
    await expect(page.getByText('Inactivo',{exact:true})).toBeVisible()
    await capture(page,'rv107-pqr-tipos-'+name)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
    await page.getByRole('link',{name:'Editar'}).first().click()
    await expect(page.getByLabel('Código')).toHaveValue('peticion')
    await capture(page,'rv108-pqr-editar-'+name)
    await page.getByRole('link',{name:'Cancelar'}).click()
    await page.getByRole('link',{name:'Nuevo tipo'}).click()
    await expect(page.getByLabel('Código')).toBeVisible()
    await capture(page,'rv108-pqr-formulario-'+name)
    await page.getByRole('link',{name:'Cancelar'}).click()
    await page.goto('/pantallas/pqr_list')
    await expect(page.getByRole('link',{name:'PQR-PRUEBA'})).toBeVisible()
    await capture(page,'rv108-pqr-casos-'+name)
    await page.getByRole('link',{name:'PQR-PRUEBA'}).click()
    await expect(page.getByText('Nota sintética.')).toBeVisible()
    await capture(page,'rv108-pqr-detalle-'+name)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  })
}

test('confirmación y recuperación de error al cambiar estado',async({page})=>{
  const fail=await fixtures(page)
  await page.goto('/pantallas/pqr_type_list')
  const trigger=page.getByRole('button',{name:'Desactivar'}).first()
  await trigger.click()
  await expect(page.getByRole('alertdialog').getByRole('button',{name:'Cancelar'})).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.getByRole('button',{name:'Desactivar'}).first().click()
  fail()
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click()
  await expect(page.getByRole('status').filter({hasText:'Cambios guardados'})).toBeVisible()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

test('rol 5 conserva atención sin acceso a tipos',async({page})=>{
  await fixtures(page,5)
  await page.goto('/pantallas/pqr_case?id=1')
  await expect(page.getByLabel('Acción')).toBeVisible()
  await page.goto('/pantallas/pqr_type_list')
  await expect(page.getByRole('heading',{name:'Acceso denegado'})).toBeVisible()
})

test('sin esquema PQR muestra la presentación sin habilitar escrituras',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/pqr/open-count',r=>r.fulfill({status:503,json:{}}))
  await page.route('**/api/pqr/types',r=>r.fulfill({status:503,json:{}}))
  await page.goto('/pantallas/pqr_type_list')
  await expect(page.getByText('PQR aún no está disponible en este entorno.')).toBeVisible()
  await page.getByRole('link',{name:'Nuevo tipo'}).click()
  await expect(page.getByLabel('Código')).toBeDisabled()
  await expect(page.getByRole('button',{name:'Guardar'})).toHaveCount(0)
})
