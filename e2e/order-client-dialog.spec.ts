import {expect,test} from '@playwright/test';

test('registro de cliente desde pedido utiliza documentos y selecciona el registro',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/form-options',r=>r.fulfill({json:{clients:[],cities:[],defaultCityId:'',areas:[],
    categories:[],products:[],variants:[],payments:[],documents:[{id:1,code:'DOC',name:'Documento sintético'}],canCreate:true}}));
  await page.route('**/api/orders/clients',async r=>{
    expect(r.request().postDataJSON()).toMatchObject({name:'Cliente de prueba',documentId:'1',documentNumber:'LAB-1'});
    await r.fulfill({json:{id:'7',name:'Cliente de prueba',email:'',mobile:'0000000001',password:'test-only'}});
  });
  await page.goto('/pantallas/add_orders');
  await page.getByRole('button',{name:'Nuevo cliente'}).click();
  const dialog=page.getByRole('dialog',{name:'Nuevo cliente'});
  await dialog.getByLabel('Nombre',{exact:true}).fill('Cliente de prueba');
  await dialog.getByLabel('Móvil').fill('0000000001');
  await dialog.getByLabel('Documento',{exact:true}).selectOption('1');
  await dialog.getByLabel('Número de identificación').fill('LAB-1');
  await dialog.getByRole('button',{name:'Guardar cliente'}).click();
  await expect(dialog.getByText('Cliente registrado.')).toBeVisible();
  await dialog.getByRole('button',{name:'Cerrar'}).click();
  await expect(page.getByLabel('Cliente',{exact:true})).toHaveValue('7');
});
