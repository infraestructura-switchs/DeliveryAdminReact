import {expect,test} from '@playwright/test';

test('códigos de país conserva lista, campos y CRUD de la pantalla PHP',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let rows=[{id:7,ccode:'+57',status:1}],nextId=8;
  const methods:string[]=[];
  await page.route('**/api/country-codes',route=>{
    const request=route.request();
    if(request.method()==='GET')return route.fulfill({json:rows});
    expect(request.headers()['x-csrf-token']).toBe('test-only');methods.push(request.method());
    rows=[...rows,{id:nextId++,...request.postDataJSON()}];
    return route.fulfill({json:{ok:true}});
  });
  await page.route('**/api/country-codes/*',route=>{
    const request=route.request(),id=Number(request.url().split('/').at(-1));
    expect(request.headers()['x-csrf-token']).toBe('test-only');methods.push(request.method());
    if(request.method()==='PUT')rows=rows.map(row=>row.id===id?{...row,...request.postDataJSON()}:row);
    if(request.method()==='DELETE')rows=rows.filter(row=>row.id!==id);
    return route.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/clist');await expect(page.getByText('+57')).toBeVisible();
  await page.getByRole('button',{name:'Nuevo'}).click();
  await page.getByLabel('Código de país').fill('+58');await page.getByLabel('Estado').selectOption('0');
  await page.getByRole('button',{name:'Guardar'}).click();await expect(page.getByRole('status').filter({hasText:'guardado'})).toBeVisible();
  await page.getByRole('button',{name:'Cancelar'}).click();
  await page.getByRole('button',{name:'Editar'}).first().click();
  await page.getByLabel('Código de país').fill('+57-EDITADO');await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Eliminar'}).first().click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Eliminar'}).click();
  await expect(page.getByText('+58')).toBeVisible();
  await page.getByRole('button',{name:'Eliminar'}).first().click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Eliminar'}).click();
  await expect(page.getByText('No hay registros.')).toBeVisible();
  expect(methods).toEqual(['POST','PUT','DELETE','DELETE']);
});
