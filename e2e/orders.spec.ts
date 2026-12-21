import { expect,test } from '@playwright/test';
const row={id:1,oid:'PEDIDO SINTÉTICO',ddate:'2092-01-01',status:'pending',rid:0,button_status:'0',address:'Sector sintético',latitude:'1',longitude:'2'};
test('cola filtra, abre detalle y asigna',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders',r=>r.fulfill({json:[row]}));
  await page.route('**/api/orders/1',r=>r.fulfill({json:{...row,client_name:'Cliente sintético'}}));
  await page.route('**/api/orders/1/candidates',r=>r.fulfill({json:[{id:2,name:'Repartidor sintético',active_orders:0}]}));
  await page.route('**/api/orders/1/assign',r=>{expect(r.request().headers()['x-csrf-token']).toBe('test-only');return r.fulfill({json:{ok:true}});});
  await page.goto('/pantallas/order');await page.getByRole('link',{name:'Ver'}).click();
  await expect(page.getByText('Cliente sintético')).toBeVisible();
  await page.goto('/pantallas/assign_delivery_boy?oid=1');await page.getByRole('button',{name:'Asignar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByRole('status').filter({hasText:'completada'})).toBeVisible();
});
test('tablero actualiza estados no finales y mapa usa ubicaciones registradas',async({page})=>{
  await page.route('**/maps/tiles/**',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let state='pending';
  await page.route('**/api/orders',r=>r.fulfill({json:[{...row,status:state}]}));
  await page.route('**/api/orders/1/status',r=>{state=r.request().postDataJSON().status;return r.fulfill({json:{ok:true}});});
  await page.route('**/api/orders/map',r=>r.fulfill({json:[row]}));
  await page.goto('/pantallas/order_board');await page.getByRole('button',{name:'Asignado'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByRole('status').filter({hasText:'completada'})).toBeVisible();
  await page.goto('/pantallas/orders_map');
  await expect(page.getByLabel('Mapa cartográfico')).toBeVisible();
});
test('alta de pedido conserva variantes, direcciones y líneas sintéticas',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/form-options',r=>r.fulfill({json:{
    clients:[{id:1,name:'Cliente sintético',email:null,mobile:null}],
    cities:[{city_id:1,city_name:'Ciudad sintética'}],defaultCityId:'1',areas:[],
    categories:[],products:[{id:1,pname:'Producto sintético',pprice:5,cid:1}],
    payments:[{id:1,title:'Pago sintético'}],variants:[
      {id:1,product_id:1,label:'Unidad',price:5,qty_on_hand:10},
      {id:2,product_id:1,label:'Caja',price:12,qty_on_hand:10}],canCreate:true
  }}));
  await page.route('**/api/orders/clients/1/addresses',r=>r.fulfill({json:[
    {id:2,uid:1,name:'Dirección sintética',line:'Calle sintética',city_id:1,latitude:null,longitude:null}
  ]}));
  await page.route('**/api/orders/delivery-quote',r=>r.fulfill({json:{fee:'0.00',source:'city'}}));
  let submitted:unknown;
  await page.route('**/api/orders',r=>{
    submitted=r.request().postDataJSON();
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');
    return r.fulfill({status:201,json:{id:1,oid:'synthetic',total:17}});
  });
  await page.goto('/pantallas/add_orders');
  await expect(page.getByRole('heading',{name:'Nuevo pedido'})).toBeVisible();
  await page.getByLabel('Cliente',{exact:true}).selectOption('1');
  await page.getByLabel('Dirección guardada').selectOption('2');
  for(const variant of ['Caja','Unidad']){
    await page.getByLabel('Producto',{exact:true}).selectOption('1');
    await page.getByLabel('Presentación',{exact:true}).selectOption({label:variant});
    await page.getByRole('button',{name:'Agregar producto'}).click();
  }
  await page.getByLabel('Fecha de entrega').fill('2026-12-20');
  await page.getByLabel('Hora de entrega').fill('14:30');
  await page.getByLabel('Método de pago').selectOption('1');
  await page.getByRole('button',{name:'Guardar pedido'}).click();
  await expect(page.getByText('Pedido guardado.')).toBeVisible();
  expect(submitted).toMatchObject({addressId:'2',lines:[
    {productId:'1',variant:'Caja',quantity:1},{productId:'1',variant:'Unidad',quantity:1}
  ]});
  await expect(page.getByRole('button',{name:'Obtener GPS'})).toBeDisabled();
});
