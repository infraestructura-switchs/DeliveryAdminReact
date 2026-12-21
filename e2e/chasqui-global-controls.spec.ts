import { test, expect } from '@playwright/test';

for (const viewport of [{width:1440,height:900},{width:820,height:1100},{width:390,height:844}]) {
  test(`controles y mapa compartidos a ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.route('**/maps/tiles/**',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
    await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
    await page.route('**/api/riders/caps',r=>r.fulfill({json:{base:3,active:[],riders:[{id:1,name:'Repartidor sintético'}]}}));
    await page.route('**/api/riders/map',r=>r.fulfill({json:[{id:1,name:'Repartidor sintético',latitude:4.08,longitude:-76.2,presence:'active',active_orders:1}]}));
    await page.goto('/pantallas/rider_order_cap_exceptions');
    await expect(page.getByLabel('Vence')).toHaveAttribute('type','datetime-local');
    const control=page.getByLabel('Límite permitido');
    expect(await control.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(40);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width+2);
    await page.goto('/pantallas/riders_map');
    const map=page.getByLabel('Mapa cartográfico');
    await expect(map).toBeVisible();
    expect((await map.boundingBox())!.height).toBeGreaterThanOrEqual(330);
    await expect(page.getByRole('link',{name:'Lista de repartidores'})).toBeVisible();
    await page.getByRole('button',{name:'Zoom in'}).click();
    await page.getByRole('button',{name:'Repartidor sintético'}).last().click();
    await expect(page.getByRole('status').filter({hasText:'1 pedidos activos'})).toBeVisible();
  });
}

test('rutas contextuales orientan a seleccionar un registro',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  for(const route of ['address','cash_register_session','view_order','assign_delivery_boy']){
    await page.goto('/pantallas/'+route);
    await expect(page.getByRole('status').filter({hasText:/Selecciona .* desde (el listado|la lista)/})).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  }
});
