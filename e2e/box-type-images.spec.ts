import {expect,test} from '@playwright/test';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAIAAADZSiLoAAAAE0lEQVR4nGNUaHBgAAMmCIXCAgAY2ADmAHNSXgAAAABJRU5ErkJggg==','base64');
test('una recarga tardía no sobrescribe la edición del tipo',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let hold=false,release=()=>{};
  const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/delivery-boxes/types',async r=>{
    if(hold)await gate;
    return r.fulfill({json:[{id:1,name:'Caja inicial',status:'Activo',imageUrl:null}]});
  });
  await page.route('**/api/delivery-boxes/types/1',r=>{
    const body=r.request().postData()??'';
    expect(body).toContain('"name":"Caja editada"');expect(body).toContain('"status":"Inactivo"');
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/delivery_box_type_list');
  await page.getByRole('link',{name:'Editar'}).waitFor();
  hold=true;await page.getByRole('link',{name:'Editar'}).click();
  await expect(page.getByLabel('Nombre del tipo')).toHaveValue('Caja inicial');
  await page.getByLabel('Nombre del tipo').fill('Caja editada');
  await page.getByLabel('Estado').selectOption('Inactivo');
  const refreshed=page.waitForResponse(r=>r.url().endsWith('/api/delivery-boxes/types'));
  release();await refreshed;
  await expect(page.getByLabel('Nombre del tipo')).toHaveValue('Caja editada');
  await expect(page.getByLabel('Estado')).toHaveValue('Inactivo');
  await page.getByRole('button',{name:'Guardar'}).click();
});
test('tipos de caja muestran miniatura, ampliación, estado y retiro',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let rows:{id:number;name:string;status:string;imageUrl:string|null}[]=[];
  await page.route('**/api/delivery-boxes/types',async r=>{
    if(r.request().method()==='GET')return r.fulfill({json:rows});
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');
    expect(r.request().postDataBuffer()?.includes(png)).toBeTruthy();
    rows=[{id:1,name:'Caja de prueba',status:'Activo',imageUrl:'/api/delivery-boxes/types/image?ref=fixture'}];
    return r.fulfill({json:{ok:true}});
  });
  await page.route('**/api/delivery-boxes/types/image?*',r=>r.fulfill({contentType:'image/png',body:png}));
  await page.route('**/api/delivery-boxes/types/1',r=>{
    const body=r.request().postData()??'';
    expect(body).toContain('"removeImage":true');
    rows=[{...rows[0]!,status:'Inactivo',imageUrl:null}];return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/delivery_box_type_list');
  await page.getByRole('link',{name:'Nuevo tipo'}).click();
  await page.getByLabel('Nombre del tipo').fill('Caja de prueba');
  await page.locator('input[type=file]').setInputFiles({name:'caja.png',mimeType:'image/png',buffer:png});
  await expect(page.getByAltText('Vista previa de la imagen seleccionada')).toBeVisible();
  await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Ampliar imagen de Caja de prueba'}).click();
  await expect(page.getByRole('dialog').getByAltText('Imagen de Caja de prueba')).toBeVisible();
  await page.getByRole('button',{name:'Cerrar'}).click();
  await page.getByRole('link',{name:'Editar'}).click();
  await page.getByLabel('Estado').selectOption('Inactivo');
  await page.getByRole('button',{name:'Retirar imagen'}).click();
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByText('Inactivo')).toBeVisible();
  await expect(page.getByLabel('Sin imagen')).toBeVisible();
});
