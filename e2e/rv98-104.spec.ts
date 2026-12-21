import { expect, test } from '@playwright/test';

test('Agregar aliado abre su ruta y conserva la selección del menú',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/allies**',r=>r.fulfill({json:r.request().url().includes('/options')?{addresses:[],boxes:[]}:[]}));
  await page.goto('/pantallas/ally_list');
  await page.getByRole('button',{name:'Aliados',exact:true}).click();
  const link=page.getByRole('link',{name:'Agregar Aliado',exact:true});
  await expect(link).toBeAttached();
  await link.click();
  await expect(page).toHaveURL(/\/pantallas\/add_ally$/);
  await expect(page.getByLabel('NIT',{exact:true})).toBeVisible();
  await expect(link).toHaveAttribute('aria-current','page');
  await page.getByRole('button',{name:'Cancelar'}).click();
  await expect(page).toHaveURL(/\/pantallas\/ally_list$/);
});

test('plantillas muestra serie e imagen con estados accesibles',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system-templates',r=>r.fulfill({json:[
    {id:3,title:'Prueba PNG',message:'Mensaje de prueba',url:'archivo registrado',imageUrl:'/api/system-media/template/12345678-1234-4234-8234-123456789abc.png'},
    {id:2,title:'Sin imagen',message:'Mensaje de prueba',url:'no_url'}
  ]}));
  await page.route('**/api/system-media/template/12345678-1234-4234-8234-123456789abc.png',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
  await page.goto('/pantallas/templatelist');
  const table=page.getByRole('region',{name:'Plantillas'});
  await expect(table.getByRole('columnheader',{name:'Número de serie'})).toBeVisible();
  await expect(table.getByRole('columnheader',{name:'Imagen'})).toBeVisible();
  await expect(table.getByAltText('Imagen adjunta')).toBeVisible();
  await expect.poll(()=>table.getByAltText('Imagen adjunta').evaluate((i:HTMLImageElement)=>i.naturalWidth)).toBeGreaterThan(0);
  await expect(table.locator('.template-image-empty').getByText('Sin imagen')).toBeVisible();
});
