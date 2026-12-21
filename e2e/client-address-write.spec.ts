import { expect, test } from '@playwright/test';

test('documento y dirección del cliente conservan datos y CSRF', async ({page}, testInfo) => {
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/client-address-cities',r=>r.fulfill({json:[{id:7,name:'Ciudad sintética'}]}));
  let rows:Record<string,unknown>[]=[];
  const methods:string[]=[];
  await page.route('**/api/clients**',async r=>{
    const req=r.request(), path=new URL(req.url()).pathname;
    if(path==='/api/clients')return r.fulfill({json:[{id:1,name:'Cliente sintético',id_doc_label:'DOC — Documento',identification_number:'123',status:1}]});
    if(req.method()==='GET')return r.fulfill({json:rows});
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    methods.push(req.method());
    rows=[{...req.postDataJSON(),id:2,city_name:'Ciudad sintética'}];
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/user');
  await expect(page.getByText('DOC — Documento')).toBeVisible();
  await page.getByRole('link',{name:'Direcciones'}).click();
  await page.getByRole('button',{name:'Nuevo'}).click();
  await page.getByLabel('Ciudad',{exact:true}).selectOption('7');
  await page.getByLabel('Nombre',{exact:true}).fill('Casa sintética');
  await page.getByLabel('Sociedad',{exact:true}).fill('Sector');
  await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Editar'}).click();
  await expect(page.getByLabel('Ciudad',{exact:true})).toHaveValue('7');
  await page.screenshot({path:testInfo.outputPath('direccion-sintetica.png'),fullPage:true});
  await page.getByLabel('Tipo',{exact:true}).selectOption('Trabajo');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByRole('button',{name:'Editar'})).toBeVisible();
  expect(methods).toEqual(['POST','PUT']);
});
