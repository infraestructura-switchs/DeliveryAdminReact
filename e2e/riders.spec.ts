import { expect, test } from '@playwright/test';

test('excepciones y condonación usan confirmación y CSRF',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let active=false,waived=false;const writes:string[]=[];
  await page.route('**/api/riders/caps**',r=>{const req=r.request();if(req.method()==='GET')return r.fulfill({json:{base:3,riders:[{id:1,name:'Rider QA'}],
    active:active?[{id:2,rider_id:1,rider_name:'Rider QA',allowed_max:4,reason:'QA',approved_by:1,expires_at:'2099-01-01'}]:[]}});
    expect(req.headers()['x-csrf-token']).toBe('test-only');writes.push(req.method());active=req.method()==='POST';return r.fulfill({json:{ok:true}});});
  await page.route('**/api/riders/ledger/options',r=>r.fulfill({json:[{id:1,name:'Rider QA'}]}));
  await page.route('**/api/riders/ledger/1',r=>r.fulfill({json:{rider:{id:1},summary:{balance:'0',pending:'2'},moves:[{id:3,type:'delivery_rider_fee',status:waived?'waived':'pending',amount:'2'}]}}));
  await page.route('**/api/riders/ledger/1/3/waive',r=>{expect(r.request().headers()['x-csrf-token']).toBe('test-only');waived=true;return r.fulfill({json:{ok:true}});});
  await page.goto('/pantallas/rider_order_cap_exceptions');await page.locator('form select').selectOption('1');
  await page.getByLabel('Motivo').fill('QA');await page.getByRole('button',{name:'Crear excepción'}).click();
  await page.getByRole('button',{name:'Revocar'}).click();await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Sin excepciones activas.')).toBeVisible();expect(writes).toEqual(['POST','PATCH']);
  await page.goto('/pantallas/rider_ledger?rider_id=1');await page.getByRole('button',{name:'Condonar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();await expect(page.getByText('waived')).toBeVisible();
});

test('capturas sintéticas del formulario de repartidor',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/profile/options',r=>r.fulfill({json:{cities:[{id:1,name:'Ciudad sintética'}],areas:[{id:2,city_id:1,name:'Área sintética'}],documents:[{id:3,code:'QA',name:'Documento sintético'}]}}));
  for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]] as const){
    await page.setViewportSize({width,height});await page.goto('/pantallas/add_rider');
    await expect(page.getByRole('heading',{name:'Nuevo repartidor'})).toBeVisible();
    await page.getByLabel('Nombre',{exact:true}).fill('Repartidor sintético');
    await page.getByLabel('Móvil').fill('000000');await page.getByLabel('Correo electrónico').fill('fixture@example.invalid');
    await page.getByLabel('Número de identificación').fill('QA123');
    await page.getByLabel('Tipo de identificación').selectOption('3');await page.getByLabel('Ciudad').selectOption('1');
    await page.getByLabel('Área').selectOption('2');
    await page.screenshot({path:`artifacts/rider-profile-synthetic-${name}.png`,fullPage:true,animations:'disabled'});
  }
});

test('libro de repartidor consulta movimientos sintéticos',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/ledger/options',r=>r.fulfill({json:[{id:1,name:'Repartidor sintético'}]}));
  await page.route('**/api/riders/ledger/1',r=>r.fulfill({json:{rider:{id:1},summary:{balance:'12.50',pending:'2.00'},
    moves:[{id:3,type:'delivery_rider_fee',direction:'credit',amount:'2.00',status:'pending',created_at:'2092-01-01'}]}}));
  await page.goto('/pantallas/rider_ledger');
  await page.getByLabel('Repartidor',{exact:true}).selectOption('1');
  await expect(page.getByText('Tarifa del repartidor')).toBeVisible();
  await expect(page.getByRole('button',{name:'Condonar'})).toHaveCount(0);
});

test('captura sintética de permisos de repartidores',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders',r=>r.fulfill({json:[
    {id:1,name:'Repartidor sintético',email:'fixture@example.invalid',mobile:'000000000',area_name:'Área sintética',status:1,a_status:1}
  ]}));
  await page.goto('/pantallas/riderlist');
  await expect(page.getByRole('cell',{name:/Repartidor sintético/})).toBeVisible();
  await expect(page.getByRole('link',{name:'Nuevo repartidor'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Desactivar'})).toBeEnabled();
  await page.screenshot({path:'artifacts/riders-role4-synthetic.png',animations:'disabled'});
});

test('repartidores filtra y cambia estado con autorización',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let status=1;
  await page.route('**/api/riders',r=>r.fulfill({json:[{id:1,name:'Repartidor sintético',email:'fixture@example.invalid',status,a_status:1}]}));
  await page.route('**/api/riders/1/status',r=>{expect(r.request().headers()['x-csrf-token']).toBe('test-only');status=0;return r.fulfill({json:{ok:true}});});
  await page.goto('/pantallas/riderlist');
  await page.getByRole('button',{name:/En línea/}).click();
  await expect(page.getByText('Repartidor sintético')).toBeVisible();
  await page.getByRole('button',{name:'Desactivar'}).click();
  await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await page.getByRole('button',{name:/Inactivos/}).click();
  await expect(page.getByText('Repartidor sintético')).toBeVisible();
  await expect(page.getByRole('link',{name:'Editar'})).toBeVisible();
});
test('cajas por repartidor conserva alta, edición y baja lógica',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let rows:Record<string,unknown>[]=[];const methods:string[]=[];
  await page.route('**/api/riders/boxes**',async r=>{
    const req=r.request();if(req.url().endsWith('/options'))return r.fulfill({json:{riders:[{id:1,name:'Repartidor sintético'}],boxes:[{id:2,label:'Caja sintética'}]}});
    if(req.method()==='GET')return r.fulfill({json:rows});
    methods.push(req.method());if(req.method()==='DELETE')rows=[];else rows=[{...req.postDataJSON(),id:3,rider_name:'Repartidor sintético',status:'Activo'}];
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/delivery_box_by_rider_list');
  await page.getByRole('button',{name:'Nuevo'}).click();
  await page.getByLabel('Repartidor',{exact:true}).selectOption('1');await page.getByLabel('Caja',{exact:true}).selectOption('2');
  await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Editar'}).click();await page.getByRole('button',{name:'Guardar'}).click();
  await page.getByRole('button',{name:'Eliminar'}).click();await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByText('Sin registros.')).toBeVisible();expect(methods).toEqual(['POST','PUT','DELETE']);
});
test('mapa muestra solo coordenadas existentes sin red externa',async({page})=>{
  await page.route('**/maps/tiles/**',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/map',r=>r.fulfill({json:[{id:1,name:'Repartidor sintético',latitude:'1.2',longitude:'-2.3',a_status:1,active_orders:0,presence:'stale',age_minutes:8}]}));
  await page.goto('/pantallas/riders_map');
  await expect(page.getByLabel('Mapa cartográfico')).toBeVisible();
  await expect(page.getByText('Sin señal reciente · 8 min')).toBeVisible();
});
test('alta de repartidor guarda datos sintéticos con CSRF',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/profile/options',r=>r.fulfill({json:{cities:[{id:1,name:'Ciudad sintética'}],areas:[{id:2,city_id:1,name:'Área sintética'}],documents:[{id:3,code:'QA',name:'Documento sintético'}]}}));
  let sent=false;
  await page.route('**/api/riders/profile',r=>{expect(r.request().headers()['x-csrf-token']).toBe('test-only');sent=true;return r.fulfill({json:{ok:true}});});
  await page.route('**/api/riders',r=>r.fulfill({json:[]}));
  await page.goto('/pantallas/add_rider');
  await expect(page.getByRole('heading',{name:'Nuevo repartidor'})).toBeVisible();
  await page.getByLabel('Nombre',{exact:true}).fill('Repartidor sintético');
  await page.getByLabel('Móvil').fill('123456');await page.getByLabel('Correo electrónico').fill('qa@example.invalid');
  await page.getByLabel('Contraseña').fill('test-password');await page.getByLabel('Número de identificación').fill('QA123');
  await page.getByLabel('Tipo de identificación').selectOption('3');await page.getByLabel('Ciudad').selectOption('1');
  await page.getByLabel('Área').selectOption('2');await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByRole('heading',{name:'Repartidores'})).toBeVisible();expect(sent).toBe(true);
});
