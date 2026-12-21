import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test('consulta y descarga de pedidos escapa contenido de Excel',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
 await page.route('**/api/order-export?*',r=>{
  const q=new URL(r.request().url()).searchParams;
  expect([q.get('start'),q.get('end'),q.get('status')]).toEqual(['2026-01-01','2026-01-31','pending']);
  return r.fulfill({json:[{serial:1,id:1,customer_name:'=1+1',product_name:'<script>QA</script>',status:'Pending'}]});
 });
 await page.goto('/pantallas/excel');
 await page.getByLabel('Fecha inicial').fill('2026-01-01');await page.getByLabel('Fecha final').fill('2026-01-31');
 await page.getByLabel('Estado').selectOption('pending');await page.getByRole('button',{name:'Consultar pedidos'}).click();
 await expect(page.getByText('=1+1')).toBeVisible();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Exportar a Excel'}).click();
 const download=await downloadPromise;const path=await download.path();expect(path).toBeTruthy();
 const html=await readFile(path!,'utf8');expect(html).toContain('&#39;=1+1');expect(html).toContain('&lt;script&gt;QA&lt;/script&gt;');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
