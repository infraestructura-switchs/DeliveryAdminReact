import { expect, test } from '@playwright/test';

test('configuración selecciona moneda del catálogo',async ({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system-settings/cities',r=>r.fulfill({json:[]}));
  await page.route('**/api/system-settings/currencies',r=>r.fulfill({json:[
    {id:1,currency_code:'AAA',currency_name:'Moneda A',currency_symbol:'A'},
    {id:2,currency_code:'BBB',currency_name:'Moneda B',currency_symbol:'B'}]}));
  let currencyId=1;
  await page.route('**/api/system-settings',r=>{
    if(r.request().method()==='PUT'){
      expect(r.request().headers()['x-csrf-token']).toBe('test-only');
      currencyId=r.request().postDataJSON().currency_id;
      return r.fulfill({json:{ok:true}});
    }
    return r.fulfill({json:{id:1,currency:'A',currency_id:currencyId,timezone:'America/Bogota',o_min:0,tax:0,
      title:'Prueba',maintaince:0,privacy_policy:'',about_us:'',contact_us:'',terms:'',default_city_id:0,order_city_ids:'',
      operational:null,logoUrl:null,faviconUrl:null}});
  });
  await page.goto('/pantallas/setting');
  await page.getByLabel('Moneda',{exact:true}).selectOption('2');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByText('Configuración guardada.')).toBeVisible();
  expect(currencyId).toBe(2);
});
test('configuración sin registro muestra estado vacío',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'fixture',expiresAt:Date.now()+3600000}}))
  await page.route('**/api/system-settings',r=>r.fulfill({status:200,contentType:'application/json',body:'null'}))
  await page.route('**/api/system-settings/{cities,currencies}',r=>r.fulfill({json:[]}))
  await page.goto('/pantallas/setting')
  await expect(page.getByText('No hay configuración registrada.')).toBeVisible()
})
