import { expect, test } from '@playwright/test';

const dashboard = {
  pending:0, assigned:0, processing:0, completed:1, cancelled:0, sales:'1.00',
  ridersOnline:3, ridersTotal:4, rechargePending:0, queue:[],
  onlineRiders:[
    {id:1,name:'Repartidor de prueba 1',neighborhood:'Zona de prueba',active_orders:0},
    {id:2,name:'Repartidor de prueba 2',neighborhood:'Zona de prueba',active_orders:0},
    {id:4,name:'Repartidor de prueba 4',neighborhood:'Zona de prueba',active_orders:0},
  ],
};
test.beforeEach(async ({page}) => {
  await page.route('**/api/session', r => r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/dashboard', r => r.fulfill({json:dashboard}));
});
test('identidad CHASQUI del panel conserva colores, iconos y acciones', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/');
  const metrics = page.locator('.metric');
  await expect(metrics).toHaveCount(8);
  const colors = ['orange','blue','purple','green','yellow','green','red','purple'];
  for (let i=0;i<colors.length;i++) {
    const metric=metrics.nth(i);
    await expect(metric).toHaveClass(new RegExp('\\b'+colors[i]+'\\b'));
    await expect(metric).toHaveCSS('border-left-style','solid');
    await expect(metric.locator('.metric-icon')).toHaveCSS('border-radius','50%');
  }
  for (const label of ['Nuevo pedido','Tablero visual','Ver cola'])
    await expect(page.locator('.dashboard-actions').getByRole('link',{name:label,exact:true})).toBeVisible();
  await expect(page.locator('.rider-line')).toHaveCount(3);
  await expect(page.locator('.dashboard-page')).toHaveScreenshot('chasqui-dashboard.png',{animations:'disabled',maxDiffPixels:12});
  await page.screenshot({path:'artifacts/f07-dashboard-desktop.png',animations:'disabled'});
});
test('tarifas móviles permiten alcanzar la última columna y sus acciones', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/coverage/neighborhoods**', r => {
    const options=r.request().url().endsWith('/options');
    return r.fulfill({json:options ? [{id:'1',name:'Barrio de prueba'}] :
      [{id:'1',serial:1,baseValue:'12.50',additional:'1.123456',startDate:'2092-01-01',
        endDate:'2092-02-01',targetId:'1',targetName:'Barrio de prueba',status:'Activo'}]});
  });
  await page.goto('/pantallas/rate_neighborhood_list');
  const scroll=page.locator('.admin-table-scroll');
  await expect(scroll).toBeVisible();
  await expect(scroll.locator('tbody tr')).toHaveCount(1);
  await page.screenshot({path:'artifacts/f07-tarifas-mobile.png',animations:'disabled'});
  const headers=scroll.locator('thead th');
  for (let i=0;i<await headers.count();i++) {
    await headers.nth(i).scrollIntoViewIfNeeded();
    await expect(headers.nth(i)).toBeInViewport();
  }
  await scroll.evaluate(el => { el.scrollLeft=el.scrollWidth; });
  await expect(page.getByRole('button',{name:'Editar'})).toBeInViewport();
  await expect(page.getByRole('button',{name:'Eliminar'})).toBeInViewport();
  await page.screenshot({path:'artifacts/f07-tarifas-mobile-acciones.png',animations:'disabled'});
  const overflow=await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.getByRole('button',{name:'Editar'}).click();
  await expect(page.getByLabel('Valor base')).toBeVisible();
  await page.getByRole('button',{name:'Cancelar'}).click();
  await scroll.evaluate(el => { el.scrollLeft=el.scrollWidth; });
  await page.getByRole('button',{name:'Eliminar'}).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
});
