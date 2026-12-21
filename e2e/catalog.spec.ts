import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.route('**/api/**', route => route.fulfill({status:404, json:{}}));
});

for (const group of [
  {route:'categorylist',kind:'categories',field:'Nombre de categoría',key:'catname'},
  {route:'subcategorylist',kind:'subcategories',field:'Nombre de subcategoría',key:'name'},
] as const) {
  test(group.kind+' conserva formulario, imagen y acciones',async({page})=>{
    let rows:Record<string,unknown>[]=[];
    const methods:string[]=[];
    await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
    await page.route('**/api/catalog/**',async route=>{
      const req=route.request(),p=new URL(req.url()).pathname,method=req.method();
      if(p.endsWith('/options'))return route.fulfill({json:{categories:[{id:1,name:'Categoría sintética'}],subcategories:[],allies:[]}});
      if(method==='GET')return route.fulfill({json:rows});
      expect(req.headers()['x-csrf-token']).toBe('test-only');methods.push(method);
      if(method==='DELETE')rows=[];
      else {
        const raw=req.postDataBuffer()?.toString()??'';
        expect(raw).toContain('name="payload"');
        const match=raw.match(/name="payload"\r\n\r\n([^\r\n]+)/);
        const body=JSON.parse(match?.[1]??'{}') as Record<string,unknown>;
        rows=[{...body,id:1,serial:1,catname:group.kind==='subcategories'?'Categoría sintética':body.catname}];
      }
      return route.fulfill({status:method==='POST'?201:200,json:{ok:true}});
    });
    await page.goto('/pantallas/'+group.route);
    await page.getByRole('button',{name:'Nuevo',exact:true}).click();
    if(group.kind==='subcategories')await page.getByLabel('Categoría',{exact:true}).selectOption('1');
    await page.getByLabel(group.field,{exact:true}).fill('Sintético');
    await page.getByLabel('Imagen',{exact:true}).setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from('fixture')});
    await page.getByRole('button',{name:'Guardar'}).click();
    await page.getByRole('button',{name:'Editar'}).click();
    await expect(page.getByLabel(group.field,{exact:true})).toHaveValue('Sintético');
    await page.getByLabel(group.field,{exact:true}).fill('Sintético editado');
    await page.getByRole('button',{name:'Guardar'}).click();
    await page.getByRole('button',{name:'Eliminar'}).click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Eliminar'}).click();
    await expect(page.getByRole('button',{name:'Editar'})).toHaveCount(0);
    expect(methods).toEqual(['POST','PUT','DELETE']);
  });
}

for(const role of [2,3,4] as const) {
  test('catálogo respeta el acceso del rol '+role,async({page})=>{
    await page.route('**/api/session',r=>r.fulfill({json:{role,csrf:'test-only',expiresAt:Date.now()+3600000}}));
    await page.route('**/api/catalog/**',r=>r.fulfill({json:new URL(r.request().url()).pathname.endsWith('/options')
      ?{categories:[],subcategories:[],allies:[]}: [{id:1,serial:1,catname:'Sintético'}]}));
    await page.goto('/pantallas/categorylist');
    if(role===2) {
      await expect(page.getByRole('button',{name:'Nuevo',exact:true})).toBeVisible();
      await expect(page.getByRole('button',{name:'Editar'})).toHaveCount(1);
    } else await expect(page.getByRole('heading',{name:'Acceso denegado'})).toBeVisible();
  });
}

test('producto conserva presentaciones y descuentos al guardar',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let payload:Record<string,string>|undefined;
  const product={id:1,serial:1,pname:'Producto sintético',sname:'Sintético',allyid:1,cid:1,sid:1,
    psdesc:'Descripción',stock:1,status:1,popular:0,snoti:0,pgms:'Unidad',pprice:'5',
    variants:[{id:1,label:'Unidad',price:'5.00',qty_on_hand:10}],
    discounts:[{id:1,percent:'5',starts_on:'2026-12-01',ends_on:'2026-12-31'}]};
  await page.route('**/api/catalog/**',r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.pathname.endsWith('/options'))return r.fulfill({json:{
      categories:[{id:1,name:'Categoría'}],subcategories:[{id:1,cat_id:1,name:'Subcategoría'}],allies:[{id:1,name:'Aliado'}]
    }});
    if(req.method()==='GET')return r.fulfill({json:[product]});
    const raw=req.postDataBuffer()?.toString()??'';
    payload=JSON.parse(raw.match(/name="payload"\r\n\r\n([^\r\n]+)/)?.[1]??'{}') as Record<string,string>;
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/productlist');
  await page.getByRole('button',{name:'Editar'}).click();
  await page.getByLabel('Precio',{exact:true}).fill('7.25');
  await page.getByLabel('Existencias (vacío sin control)').fill('8');
  await page.getByLabel('Porcentaje').fill('12');
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await expect(page.getByText('Registro guardado.')).toBeVisible();
  expect(JSON.parse(payload?.variants??'[]')).toMatchObject([{label:'Unidad',price:'7.25',qty_on_hand:'8'}]);
  expect(JSON.parse(payload?.discounts??'[]')).toMatchObject([{percent:'12'}]);
});


test('rol 2 consulta productos y aliados sin acciones de escritura de producto',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:2,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/catalog/**',r=>r.fulfill({json:new URL(r.request().url()).pathname.endsWith('/options')
    ?{categories:[],subcategories:[],allies:[]}: [{id:1,serial:1,pname:'Producto sintético'}]}));
  await page.goto('/pantallas/productlist');
  await expect(page.getByRole('heading',{name:'Productos'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Nuevo',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Editar',exact:true})).toHaveCount(0);
  for(const path of ['/pantallas/product','/pantallas/import','/pantallas/tlist']){
    await page.goto(path);
    await expect(page.getByRole('heading',{name:'Acceso denegado'})).toBeVisible();
  }
  await page.goto('/pantallas/productlist?nuevo=1');
  await expect(page.getByRole('button',{name:'Guardar',exact:true})).toHaveCount(0);
});
