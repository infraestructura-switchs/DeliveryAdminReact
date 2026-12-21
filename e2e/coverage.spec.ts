import { expect, test } from '@playwright/test';

const groups = [
  {kind:'areas',route:'alist',form:'area',field:'Nombre del área'},
  {kind:'neighborhoods',route:'rate_neighborhood_list',form:'add_rate_neighborhood',field:'Valor base'},
  {kind:'destinations',route:'rate_destination_list',form:'add_rate_destination',field:'Valor base'},
] as const;
for (const group of groups) {
  test(group.kind + ' conserva el flujo CRUD y sus datos', async ({page}) => {
    let rows: Record<string, unknown>[] = [];
    const methods: string[] = [];
    await page.route('**/api/session', r => r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
    await page.route('**/api/coverage/**', async route => {
      const req=route.request(), method=req.method(), path=new URL(req.url()).pathname;
      if (path.endsWith('/options')) return route.fulfill({json:[{id:'1',name:'Referencia de prueba'}]});
      if (method==='GET') return route.fulfill({json:rows});
      expect(req.headers()['x-csrf-token']).toBe('test-only');
      methods.push(method);
      if (method==='DELETE') rows=[];
      else {
        const body=req.postDataJSON() as Record<string, unknown>;
        const row={...body,id:'1',serial:1,cityName:'Referencia de prueba',targetName:'Referencia de prueba'};
        rows=[row];
      }
      return route.fulfill({status:method==='POST'?201:200,json:{ok:true}});
    });
    await page.goto('/pantallas/'+group.route);
    await page.getByRole('button',{name:'Nuevo',exact:true}).click();
    if (group.kind==='areas') {
      await page.getByLabel('Nombre del área').fill('Área sintética');
      await page.getByLabel('Costo de envío').fill('12.5');
      await page.getByLabel('Ciudad').selectOption('1');
    } else {
      await page.getByLabel('Valor base').fill('12.34');
      await page.getByLabel('Adicional').fill('1.123456');
      await page.getByLabel('Fecha de inicio').fill('2092-01-01');
      await page.getByLabel('Fecha de fin').fill('2092-02-01');
      await page.getByLabel(group.kind==='neighborhoods'?'Barrio':'Destino').selectOption('1');
    }
    await page.getByRole('button',{name:'Guardar'}).click();
    await page.getByRole('button',{name:'Editar'}).click();
    await expect(page.getByLabel(group.field)).toHaveValue(group.kind==='areas'?'Área sintética':'12.34');
    await page.getByRole('button',{name:'Guardar'}).click();
    await page.getByRole('button',{name:'Eliminar'}).click();
    await page.getByRole('alertdialog').getByRole('button',{name:'Eliminar'}).click();
    await expect(page.getByRole('button',{name:'Editar'})).toHaveCount(0);
    expect(methods).toEqual(['POST','PUT','DELETE']);
  });
  test(group.kind + ' admite el formulario directo del rol 3', async ({page}) => {
    await page.route('**/api/session', r => r.fulfill({json:{role:3,csrf:'test-only',expiresAt:Date.now()+3600000}}));
    await page.route('**/api/coverage/**', r => r.fulfill({json:[]}));
    await page.goto('/pantallas/'+group.form);
    await expect(page.getByLabel(group.field)).toBeVisible();
    await page.getByRole('button',{name:'Cancelar'}).click();
    await expect(page.getByRole('button',{name:'Editar'})).toHaveCount(0);
  });
}
test('la cola activa muestra los pedidos y fechas recibidos', async ({page}) => {
  await page.route('**/api/session', r => r.fulfill({json:{role:1,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/dashboard', r => r.fulfill({json:{
    pending:1,assigned:1,processing:1,completed:0,cancelled:0,sales:'0.00',
    ridersOnline:0,ridersTotal:0,rechargePending:0,onlineRiders:[],
    queue:['pending','asignado','processing'].map((status,i) => ({
      id:i+1,oid:'PRUEBA-'+(i+1),status,ddate:'2092-01-01',order_date:'2092-01-01',rider_name:null,
    })),
  }}));
  await page.goto('/');
  await expect(page.locator('.queue-row')).toHaveCount(3);
  for (const text of ['PRUEBA-1','PRUEBA-2','PRUEBA-3','Pendiente','Asignado','En proceso'])
    await expect(page.locator('.queue')).toContainText(text);
  await expect(page.locator('.queue')).toContainText('2092-01-01');
});
