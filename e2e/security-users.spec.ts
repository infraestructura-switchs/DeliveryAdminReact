import { expect, test } from '@playwright/test';

test('seguridad permite consulta y vínculos sin exponer credenciales',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/system-admin/security-users?**',r=>r.fulfill({json:[{
    id:'1',name:'Cuenta sintética',email:'fixture@example.invalid',phone_code:'',phone_number:'000',rol_id:0,status:1,account_type:'client'
  }]}));
  await page.route('**/api/system-admin/security-users/1',r=>r.fulfill({json:{
    id:'1',name:'Cuenta sintética',email:'fixture@example.invalid',phone_code:'',phone_number:'000',rol_id:0,status:1,
    account_type:'client',identification_number:'TEST',client:{id:3,name:'Cliente sintético'},rider:null
  }}));
  await page.goto('/pantallas/security_users');
  await page.getByRole('button',{name:'Buscar'}).click();
  await page.getByRole('link',{name:'Credenciales'}).click();
  await expect(page.getByText('Cliente sintético')).toBeVisible();
  await expect(page.getByLabel('Nueva contraseña')).toHaveValue('');
  await expect(page.getByLabel('Confirmar contraseña')).toHaveValue('');
});

test('edición de cuenta vinculada envía identidad y contraseña por separado',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  const account={id:'1',name:'Cuenta sintética',email:'fixture@example.invalid',phone_code:'0',phone_number:'000',
    rol_id:0,status:1,account_type:'client',identification_document_id:'7',identification_number:'TEST',
    documents:[{id:'7',code:'T',name:'Documento de prueba'}],client:{id:3,name:'Cliente sintético'},rider:null};
  const writes:string[]=[];
  await page.route('**/api/system-admin/security-users/1**',async r=>{
    const req=r.request();
    if(req.method()==='GET')return r.fulfill({json:account});
    expect(req.headers()['x-csrf-token']).toBe('test-only');
    writes.push(new URL(req.url()).pathname);
    return r.fulfill({json:{ok:true}});
  });
  await page.goto('/pantallas/security_user?uid=1');
  await page.getByLabel('Nombre',{exact:true}).fill('Cuenta editada');
  await page.getByRole('button',{name:'Guardar identidad'}).click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  await page.getByLabel('Nueva contraseña').fill('test-password');
  await page.getByLabel('Confirmar contraseña').fill('test-password');
  await page.getByRole('button',{name:'Cambiar contraseña'}).click();
  await expect(page.getByLabel('Nueva contraseña')).toHaveValue('');
  expect(writes).toEqual(['/api/system-admin/security-users/1','/api/system-admin/security-users/1/password']);
});
