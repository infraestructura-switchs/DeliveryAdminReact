import {expect,test} from '@playwright/test';

test('recibo imprime solo datos del pedido autorizado',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({json:{role:4,csrf:'test-only',expiresAt:Date.now()+3600000}}));
  await page.route('**/api/orders/1',r=>r.fulfill({json:{id:1,oid:'Pedido sintético',status:'pending',client_name:'Cliente sintético',address:'Dirección sintética',total:'12.00'}}));
  await page.route('**/api/orders/1/products',r=>r.fulfill({json:[{id:1,product_name:'Producto sintético',quantity:2,unit_price:'6.00',amount:'12.00'}]}));
  await page.route('**/api/orders/1/history',r=>r.fulfill({json:[]}));
  await page.addInitScript(()=>{window.print=()=>{document.documentElement.dataset.printRequested='yes';};});
  await page.goto('/pantallas/view_order?oid=1');
  const print=page.getByRole('button',{name:'Imprimir recibo'});
  await expect(print).toBeEnabled();await print.click();
  await expect(page.locator('html')).toHaveAttribute('data-print-requested','yes');
  await page.emulateMedia({media:'print'});
  const receipt=page.locator('.order-print-receipt');
  await expect(receipt).toBeVisible();await expect(receipt.getByText('Producto sintético')).toBeVisible();
  await expect(print).toBeHidden();
});
