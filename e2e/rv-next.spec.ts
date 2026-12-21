import { expect, test } from '@playwright/test';

test('calificaciones interpreta la escala PHP y conserva columnas',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/ratings',r=>r.fulfill({json:[
    {id:1,order_id:10,client_name:'Cliente de prueba',client_mobile:'000',rate:1,msg:'Comentario de prueba'},
    {id:2,order_id:11,client_name:'Cliente de prueba',client_mobile:'001',rate:2,msg:''},
    {id:3,order_id:12,client_name:'Cliente de prueba',client_mobile:'002',rate:3,msg:''}
  ]}));
  await page.goto('/pantallas/orderrate');
  const table=page.getByRole('region',{name:'Calificaciones de clientes'});
  await expect(table).toBeVisible();
  for(const name of ['Muy Bueno','Bueno','No tan Bueno'])await expect(table.getByText(name,{exact:true})).toBeVisible();
  await expect(table.getByText('Comentario de prueba')).toBeVisible();
});

test('plantillas filtra y solicita simulación con CSRF',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system-templates',r=>r.fulfill({json:[
    {id:7,title:'Plantilla de prueba',message:'Mensaje sintético',url:'no_url'},
    {id:8,title:'Otra',message:'Segundo mensaje',url:'no_url'}
  ]}));
  let sent=false;
  await page.route('**/api/system-templates/7/send-simulation',r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');sent=true;
    return r.fulfill({json:{mode:'simulated',ok:true}});
  });
  await page.goto('/pantallas/templatelist');
  await page.getByLabel('Buscar plantillas').fill('Plantilla de prueba');
  await expect(page.getByText('Otra',{exact:true})).toHaveCount(0);
  page.once('dialog',dialog=>void dialog.accept());
  await page.getByRole('button',{name:'Simular envío'}).click();
  await expect(page.getByText(/Simulación registrada/)).toBeVisible();
  expect(sent).toBe(true);
});
