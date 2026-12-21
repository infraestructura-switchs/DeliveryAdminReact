import { expect, test, type Page } from '@playwright/test';

async function session(page: Page, role: number) {
  await page.route('**/api/session', r => r.fulfill({json:{role,csrf:'test-only',expiresAt:Date.now()+3600000}}));
}
test('clientes muestra direcciones y cambia estado con CSRF', async ({page}) => {
  await session(page,4);
  let status=1;
  await page.route('**/api/clients**',async r => {
    const req=r.request(), path=new URL(req.url()).pathname;
    if(path.endsWith('/status')) {
      expect(req.headers()['x-csrf-token']).toBe('test-only');
      status=req.postDataJSON().status; return r.fulfill({json:{ok:true}});
    }
    if(path.endsWith('/addresses')) return r.fulfill({json:[{id:2,name:'Dirección sintética',hno:'A'}]});
    return r.fulfill({json:[{id:1,name:'Cliente sintético',email:'fixture@example.invalid',status,wallet:'0'}]});
  });
  await page.goto('/pantallas/user');
  await page.getByRole('button',{name:'Cambiar estado'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Inactivo')).toBeVisible();
  await expect(page.getByRole('button',{name:'Abonar saldo'})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Eliminar'})).toBeEnabled();
  await page.getByRole('link',{name:'Direcciones'}).click();
  await expect(page.getByText('Dirección sintética')).toBeVisible();
});

test('eliminación de cliente exige confirmación y CSRF',async({page})=>{
  await session(page,4);let removed=false;
  await page.route('**/api/clients**',async r=>{
    const req=r.request();
    if(req.method()==='GET')return r.fulfill({json:removed?[]:[{id:1,name:'Cliente sintético',status:1,wallet:'0'}]});
    expect(req.method()).toBe('DELETE');expect(req.headers()['x-csrf-token']).toBe('test-only');
    removed=true;return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/user');
  await page.getByRole('button',{name:'Eliminar'}).click();
  expect(removed).toBe(false);
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();
  expect(removed).toBe(true);
});
test('rol 2 consulta aliados sin acciones de escritura',async ({page}) => {
  await session(page,2);
  await page.route('**/api/allies',r=>r.fulfill({json:[{id:1,name_:'Aliado sintético',status:'Activo'}]}));
  await page.goto('/pantallas/ally_list');
  await expect(page.getByText('Aliado sintético')).toBeVisible();
  await expect(page.getByRole('button',{name:'Nuevo'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Editar'})).toHaveCount(0);
});

test('abono solicita confirmación y envía importe con CSRF',async({page})=>{
  await session(page,4);
  let credited=false;
  await page.route('**/api/clients**',async r=>{
    const req=r.request();
    if(req.method()==='GET')return r.fulfill({json:[{id:1,name:'Cliente sintético',status:1,wallet:credited?'12.50':'0'}]});
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    expect(req.postDataJSON()).toEqual({amount:'12.50'});
    credited=true;return r.fulfill({json:{ok:true},status:201});
  });
  await page.goto('/pantallas/user');
  await page.getByRole('button',{name:'Abonar saldo'}).click();
  const dialog=page.getByRole('dialog',{name:'Abonar saldo'});
  await dialog.getByLabel('Importe').fill('12.50');
  await dialog.getByRole('button',{name:'Confirmar abono'}).click();
  await expect(page.getByText('Abono registrado.')).toBeVisible();
  expect(credited).toBe(true);
});

test('edición de aliado conserva estado y acuerdo',async ({page}) => {
  await session(page,1);
  let row={id:1,name_:'Aliado sintético',nit:'123',email:'fixture@example.invalid',phone:'000',
    whatapp_number:'000',address_id:2,have_uniform:0,box_ids:'',status:'Inactivo',
    agreement_rate:120,agreement_start:'2026-01-01',agreement_end:'2026-12-31'};
  await page.route('**/api/allies**',async r=>{
    const req=r.request(),path=new URL(req.url()).pathname;
    if(path.endsWith('/options'))return r.fulfill({json:{addresses:[{id:2,name:'Dirección sintética'}],boxes:[]}});
    if(req.method()==='GET')return r.fulfill({json:[row]});
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    const b=req.postDataJSON();
    expect(b.status).toBe('Activo');
    expect(b.agreement_rate).toBe('150');
    expect(b.agreement_start).toBe('2026-01-01');
    row={...row,...b};
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/ally_list');
  await page.getByRole('button',{name:'Editar'}).click();
  await expect(page.getByLabel('Estado',{exact:true})).toHaveValue('Inactivo');
  await page.getByLabel('Estado',{exact:true}).selectOption('Activo');
  await page.getByLabel('Tarifa acordada').fill('150');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByRole('button',{name:'Editar'})).toBeVisible();
});
test('alta y edición de aliado conservan campos y asociaciones',async ({page}) => {
  await session(page,1);
  let rows: Record<string,unknown>[]=[];
  const methods:string[]=[];
  await page.route('**/api/allies**',async r=>{
    const req=r.request(), path=new URL(req.url()).pathname;
    if(path.endsWith('/options')) return r.fulfill({json:{addresses:[{id:2,name:'Dirección sintética'}],boxes:[{id:3,name:'Caja sintética'}]}});
    if(req.method()==='GET') return r.fulfill({json:rows});
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    methods.push(req.method());
    const b=req.postDataJSON();expect(b.box_types).toEqual([3]);
    rows=[{...b,id:1,box_ids:'3',status:'Activo'}];
    return r.fulfill({json:{ok:true},status:req.method()==='POST'?201:200});
  });
  await page.goto('/pantallas/ally_list');
  await page.getByRole('button',{name:'Nuevo'}).click();
  for(const [label,v] of [['Nombre','Aliado sintético'],['NIT','123'],['Correo','fixture@example.invalid'],['Teléfono','000'],['WhatsApp','000']] as const)
    await page.getByLabel(label,{exact:true}).fill(v);
  await page.getByLabel('Dirección',{exact:true}).selectOption('2');
  await page.getByLabel('Tipos de caja').selectOption('3');
  await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Editar'}).click();
  await expect(page.getByLabel('Nombre',{exact:true})).toHaveValue('Aliado sintético');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByRole('button',{name:'Editar'})).toBeVisible();
  expect(methods).toEqual(['POST','PUT']);
});
test('direcciones de aliado permiten CRUD y desplazamiento móvil',async ({page}) => {
  await page.setViewportSize({width:375,height:780});await session(page,1);
  let rows:Record<string,unknown>[]=[];const methods:string[]=[];
  await page.route('**/api/ally-addresses**',async r=>{
    const req=r.request();if(req.method()==='GET')return r.fulfill({json:rows});
    methods.push(req.method());
    if(req.method()==='DELETE')rows=[];else rows=[{...req.postDataJSON(),id:1}];
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/ally_address');
  await page.getByRole('button',{name:'Nuevo'}).click();
  await page.getByLabel('Nombre',{exact:true}).fill('Dirección sintética');
  await page.getByLabel('Número').fill('A');
  await page.getByLabel('Sociedad').fill('Sector');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByRole('region',{name:'Direcciones de aliados'})).toBeVisible();
  await page.getByRole('button',{name:'Editar'}).click();
  await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Eliminar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();
  expect(methods).toEqual(['POST','PUT','DELETE']);
});
test('detalle de cajas desactiva asociación',async ({page})=>{
  await session(page,1);let active=true;
  await page.route('**/api/allies/1/boxes',r=>r.fulfill({json:active?[{id:2,box_name:'Caja sintética',status:'Activo'}]:[]}));
  await page.route('**/api/ally-boxes/2/deactivate',r=>{active=false;return r.fulfill({json:{ok:true}});});
  await page.goto('/pantallas/master_detail_ally_box?ally_id=1');
  await page.getByRole('button',{name:'Desactivar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();
});
