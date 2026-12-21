import { expect,test } from '@playwright/test';
test('recargas bloquea validación y rechaza con CSRF; reportes muestra agregados',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  let pending=true;
  await page.route('**/api/finance/recharges',r=>r.fulfill({json:pending?[{id:1,rider_id:2,rider_name:'Repartidor sintético',reload_date:'2026-01-01',amount:'12.34',has_image:0}]:[]}));
  await page.route('**/api/finance/recharges/1',r=>{
    expect(r.request().headers()['x-csrf-token']).toBe('test-only');
    expect(r.request().postDataJSON()).toEqual({rider_id:2,status:'Rechazado'});pending=false;return r.fulfill({json:{ok:true}});
  });
  await page.route('**/api/finance/reports',r=>r.fulfill({json:{createdToday:2,completedToday:1,cancelledToday:0,completedWeek:1,salesToday:'12.34',salesWeek:'12.34',statuses:[{status:'completed',count:1}],riders:[],products:[{name:'Producto sintético',count:1,revenue:'12.34'}]}}));
  await page.goto('/pantallas/recharge_deliveryboy');
  await expect(page.getByRole('heading',{name:'Recargas de repartidores'})).toBeVisible();
  await page.screenshot({path:'artifacts/f07f-recharges-desktop.png'});
  await expect(page.getByRole('button',{name:'Validar'})).toBeDisabled();
  await expect(page.getByText('La validación está pendiente de integración contable.')).toBeVisible();
  await page.getByRole('button',{name:'Rechazar'}).click();await page.getByRole('alertdialog').getByRole('button',{name:'Confirmar'}).click();
  await expect(page.getByRole('status').filter({hasText:'completada'}).or(page.getByText('Recarga procesada.'))).toBeVisible();
  await page.goto('/pantallas/reports');await expect(page.getByRole('heading',{name:'Reportes'})).toBeVisible();
  await expect(page.getByText(/12[,.]34/).first()).toBeVisible();
  await expect(page.getByText('Producto sintético', {exact:false})).toBeVisible();
});
