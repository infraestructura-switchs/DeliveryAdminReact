import {expect,test,type Page} from '@playwright/test'

const rows=[
 {id:20,oid:'#PEDIDO-PRUEBA-20',ddate:'2030-01-01',order_date:'2026-12-20',status:'asignado',rid:11,rider_name:'Repartidor sintético',button_status:'0'},
 {id:21,oid:'PEDIDO-PRUEBA-21',ddate:'2026-12-22',order_date:'2026-12-20',status:'pending',rid:0,rider_name:null,button_status:'0'},
 {id:22,oid:'PEDIDO-PRUEBA-22',ddate:'2026-12-23',order_date:'2026-12-21',status:'processing',rid:12,rider_name:'Repartidor de prueba',button_status:'0'},
 {id:23,oid:'PEDIDO-PRUEBA-23',ddate:null,order_date:'2026-12-20',status:'completed',rid:11,rider_name:'Repartidor sintético',button_status:'1'},
]
async function fixture(page:Page) {
 await page.route('**/api/**',r=>r.fulfill({json:[]}))
 await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}))
 await page.route('**/api/orders',r=>r.fulfill({json:rows}))
 await page.route('**/api/orders/20',r=>r.fulfill({json:{...rows[0],address:'Dirección de prueba'}}))
 await page.route('**/api/orders/20/candidates',r=>r.fulfill({json:[
  {id:11,name:'Repartidor sintético',mobile:'000',neighborhood:'Sector de prueba',active_orders:2},
  {id:12,name:'Repartidor de prueba',mobile:'000',neighborhood:'Otro sector',active_orders:1}
 ]}))
 await page.route('**/api/orders/20/assign',r=>r.fulfill({json:{ok:true}}))
}
for(const [size,width,height] of [['escritorio',1440,900],['movil',390,844]] as const) {
 test('capturas pedidos '+size,async({page})=>{
  await page.setViewportSize({width,height});await fixture(page)
  for(const [name,path] of [['tablero','order_board'],['lista','order'],['asignar','assign_delivery_boy?oid=20']] as const) {
   await page.goto('/pantallas/'+path,{waitUntil:'domcontentloaded'})
   await expect(page.getByRole('heading',{name: name==='tablero'?'Tablero de pedidos':name==='lista'?'Cola de pedidos':'Asignar repartidor'})).toBeVisible()
   if(name==='asignar')await expect(page.getByText('Repartidor sintético').first()).toBeVisible()
   else await expect(page.getByText(/PEDIDO-PRUEBA-20/).first()).toBeVisible()
   if(process.env.RV_CAPTURE)await page.screenshot({path:'artifacts/'+process.env.RV_CAPTURE+'-'+name+'-'+size+'.png',fullPage:true})
  }
 })
}

test('identificadores, filtros, fechas y asignación conservan el contrato',async({page})=>{
 await fixture(page)
 await page.goto('/pantallas/order_board',{waitUntil:'domcontentloaded'})
 await expect(page.getByRole('heading',{name:'Pendientes'})).toBeVisible()
 await expect(page.getByText('##PEDIDO-PRUEBA-20')).toHaveCount(0)
 await expect(page.getByText('#PEDIDO-PRUEBA-20',{exact:true})).toBeVisible()
 await expect(page.getByText('Entrega programada').first()).toBeVisible()
 await page.goto('/pantallas/order',{waitUntil:'domcontentloaded'})
 await page.getByPlaceholder('Código público o ID interno').fill('id:20')
 await expect(page.getByText('#PEDIDO-PRUEBA-20',{exact:true})).toBeVisible()
 await expect(page.getByText('#PEDIDO-PRUEBA-21',{exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:/Completados/}).click()
 await expect(page.getByText('No hay resultados para esta búsqueda.')).toBeVisible()
 await page.getByPlaceholder('Código público o ID interno').fill('id:23')
 await expect(page.getByText('#PEDIDO-PRUEBA-23',{exact:true})).toBeVisible()
 await page.goto('/pantallas/assign_delivery_boy?oid=20',{waitUntil:'domcontentloaded'})
 await expect(page.getByText('Asignado actualmente').filter({visible:true})).toBeVisible()
 await page.getByPlaceholder('Nombre, móvil o barrio').fill('Repartidor de prueba')
 await expect(page.getByText('Repartidor de prueba',{exact:true}).filter({visible:true})).toBeVisible()
 await page.getByRole('button',{name:'Asignar'}).click()
 await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click()
 await expect(page.getByText('Asignación completada correctamente.')).toBeVisible()
})
