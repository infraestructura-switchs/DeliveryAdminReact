import {expect,test} from '@playwright/test';

test('activación muestra el campo PHP sin enviar códigos a servicios externos',async({page})=>{
  await page.route('**/api/session',route=>route.fulfill({status:401,json:{error:'unauthenticated'}}));
  await page.goto('/activate');
  await expect(page.getByRole('heading',{name:'Activar administrador'})).toBeVisible();
  await expect(page.getByLabel('Código de compra')).toBeVisible();
  await expect(page.getByRole('button',{name:'Activar'})).toBeDisabled();
});
