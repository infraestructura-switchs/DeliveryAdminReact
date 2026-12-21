import { test, expect } from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.route('**/maps/tiles/**',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
});

test('mapa local permite seleccionar ubicación, zoom y ver presencia ausente',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/map',r=>r.fulfill({json:[
    {id:1,name:'Repartidor A',latitude:'4.08',longitude:'-76.20',presence:'active',active_orders:2},
    {id:2,name:'Repartidor B',latitude:null,longitude:null,presence:'offline',active_orders:0},
  ]}));
  await page.goto('/pantallas/riders_map');
  await expect(page.getByLabel('Mapa cartográfico')).toBeVisible();
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await expect(page.getByText('OpenStreetMap',{exact:true})).toBeVisible();
  await expect(page.getByText('Ubicación ausente')).toBeVisible();
  await page.getByRole('button',{name:'Zoom in'}).click();
  await page.getByRole('button',{name:'Repartidor A'}).last().click();
  await expect(page.getByRole('status').filter({hasText:'2 pedidos activos'})).toBeVisible();
  await page.getByRole('button',{name:'Restablecer vista'}).click();
  await expect(page.getByRole('status').filter({hasText:'2 pedidos activos'})).toHaveCount(0);
});

test('mapa de pedidos filtra estados y enfoca desde el listado',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/map',r=>r.fulfill({json:[
    {id:1,oid:'A',status:'pending',latitude:'4.08',longitude:'-76.2'},
    {id:2,oid:'B',status:'completed',latitude:'4.09',longitude:'-76.21'},
  ]}));
  await page.goto('/pantallas/orders_map');
  await expect(page.locator('strong').getByText('#A')).toBeVisible();
  await expect(page.locator('strong').getByText('#B')).toHaveCount(0);
  await page.getByRole('button',{name:'GPS'}).click();
  await expect(page.getByRole('status').filter({hasText:'#A'})).toBeVisible();
  await page.getByRole('button',{name:'Todos'}).click();
  await expect(page.locator('strong').getByText('#B')).toBeVisible();
});
test('mapa móvil muestra el panel y termina la carga ante un error',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/map',r=>r.fulfill({status:503,json:{message:'No disponible'}}));
  await page.goto('/pantallas/riders_map');
  await expect(page.getByText('No fue posible cargar los registros.')).toBeVisible();
  await expect(page.getByText('Cargando…')).toHaveCount(0);
});

test('sin teselas locales se conserva la vista de coordenadas',async({page})=>{
  await page.route('**/maps/tiles/**',r=>r.fulfill({status:503}));
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/riders/map',r=>r.fulfill({json:[{id:1,name:'Repartidor A',latitude:4.08,longitude:-76.2,presence:'active',active_orders:1}]}));
  await page.goto('/pantallas/riders_map');
  await expect(page.getByText('La cartografía no está disponible. Se muestra la vista de coordenadas.')).toBeVisible();
  await expect(page.getByRole('group',{name:'Mapa de coordenadas registradas'})).toBeVisible();
});
