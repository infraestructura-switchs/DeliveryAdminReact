import {expect,test} from '@playwright/test';

test('guarda una dirección de cliente y la selecciona para el pedido',async({page,context,baseURL})=>{
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===new URL(baseURL!).origin&&!url.pathname.startsWith('/api/')?route.continue():route.abort();
  });
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/form-options',r=>r.fulfill({json:{
    clients:[{id:1,name:'Cliente sintético',email:null,mobile:null}],cities:[{city_id:2,city_name:'Ciudad sintética'}],
    defaultCityId:'2',areas:[],categories:[],products:[],payments:[],variants:[],canCreate:true
  }}));
  await page.route('**/api/orders/delivery-quote',r=>r.fulfill({json:{fee:'0.00',source:'city'}}));
  let submitted:unknown;
  await page.route('**/api/orders/clients/1/addresses',r=>{
    if(r.request().method()==='GET')return r.fulfill({json:[]});
    expect(r.request().method()).toBe('POST');
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');
    submitted=r.request().postDataJSON();
    return r.fulfill({status:201,json:{id:3,uid:1,name:'Casa de prueba',type:'Casa',line:'Calle sintética, Ciudad sintética',
      city_id:2,latitude:null,longitude:null}});
  });
  await page.goto('/pantallas/add_orders');
  await page.getByLabel('Cliente',{exact:true}).selectOption('1');
  await page.getByRole('button',{name:'Nueva dirección'}).click();
  await page.getByLabel('Etiqueta',{exact:true}).fill('Casa de prueba');
  await page.getByLabel('Dirección',{exact:true}).fill('Calle sintética');
  await page.getByLabel('Punto de referencia').fill('Parque');
  await page.getByRole('button',{name:'Guardar dirección'}).click();
  await expect(page.getByLabel('Dirección guardada')).toHaveValue('3');
  await expect(page.getByRole('button',{name:'Nueva dirección'})).toBeVisible();
  expect(submitted).toEqual({cityId:'2',type:'Casa',name:'Casa de prueba',address:'Calle sintética',landmark:'Parque'});
});
