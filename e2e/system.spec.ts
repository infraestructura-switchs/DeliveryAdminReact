import { expect,test } from '@playwright/test';
test('secciones conserva validacion, edicion y tabla movil',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let rows=[{id:1,title:'Sección sintética',cid:2,sid:3,status:1,catname:'Categoría sintética',subcat_name:'Subcategoría sintética'}];
  await page.route('**/api/system/home-sections/options',r=>r.fulfill({json:{categories:[{id:2,name:'Categoría sintética'}],subcategories:[{id:3,cat_id:2,name:'Subcategoría sintética'}]}}));
  await page.route('**/api/system/home-sections',r=>r.fulfill({json:rows}));
  await page.route('**/api/system/home-sections/1',r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');
    rows=[{...rows[0]!,...r.request().postDataJSON()}];return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/home_section_list');
  await expect(page.getByText('Sección sintética')).toBeVisible();
  await page.getByRole('button',{name:'Editar'}).click();
  await page.getByLabel('Título').fill('Sección editada');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByText('Sección editada')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('region',{name:'Secciones'})).toBeVisible();
  await page.screenshot({path:'artifacts/f07g-sections-mobile.png'});
});
test('configuracion oculta claves existentes y envia solo cambios explicitos',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system-settings/cities',r=>r.fulfill({json:[]}));
  await page.route('**/api/system-settings/currencies',r=>r.fulfill({json:[]}));
  await page.route('**/api/system-settings',r=>{
    if(r.request().method()==='PUT'){
      expect(r.request().headers()['x-csrf-token']).toBe('test-only');
      expect(r.request().postDataJSON().secrets).toEqual({one_key:'synthetic'});
      return r.fulfill({json:{ok:true}});
    }
    return r.fulfill({json:{id:1,currency:'TEST',timezone:'UTC',o_min:0,tax:0,title:'Sintético',maintaince:0,
      privacy_policy:'',about_us:'',contact_us:'',terms:'',default_city_id:0,order_city_ids:'',logoUrl:null,faviconUrl:null}});
  });
  await page.goto('/pantallas/setting');
  await expect(page.getByRole('heading',{name:'Configuraciones'})).toBeVisible();
  await page.getByLabel('ID de aplicación de clientes',{exact:true}).fill('synthetic');
  await page.getByRole('button',{name:'Guardar'}).click();
  await expect(page.getByText('Configuración guardada.')).toBeVisible();
});

test('tabla movil permite teclado y mantiene el ancho de pagina',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system/home-sections/options',r=>r.fulfill({json:{categories:[{id:2,name:'Categoria'}],subcategories:[{id:3,cat_id:2,name:'Subcategoria'}]}}));
  await page.route('**/api/system/home-sections',r=>r.fulfill({json:[{id:1,title:'Sintetico',cid:2,sid:3,status:1,catname:'Categoria',subcat_name:'Subcategoria'}]}));
  await page.goto('/pantallas/home_section_list');
  const region=page.getByRole('region',{name:'Secciones'});
  await expect(region).toBeVisible();await region.focus();await expect(region).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  const edit=page.getByRole('button',{name:'Editar'});await edit.focus();await page.keyboard.press('Enter');
  await expect(page.getByLabel('Titulo').or(page.getByLabel('Título'))).toBeVisible();
});
