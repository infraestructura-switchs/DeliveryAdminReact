import { expect, test } from '@playwright/test';

test('login conserva el favicon oficial cuando no hay uno configurado',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({status:401,json:{}}));
  await page.route('**/api/branding/favicon',r=>r.fulfill({status:404}));
  await page.goto('/login');
  const icon=page.locator('#chasqui-favicon');
  await expect(icon).toHaveAttribute('href','/chasqui-favicon.ico');
  const response=await page.request.get('/chasqui-favicon.ico');
  expect(response.ok()).toBeTruthy();
});

test('login aplica el favicon configurado sin salir del origen',async({page})=>{
  await page.route('**/api/session',r=>r.fulfill({status:401,json:{}}));
  await page.route('**/api/branding/favicon',r=>r.fulfill({path:'e2e/fixtures/template-synthetic.png',contentType:'image/png'}));
  await page.goto('/login');
  const icon=page.locator('#chasqui-favicon');
  await expect(icon).toHaveAttribute('href',/^blob:/);
  expect(await icon.evaluate(async el=>{
    const image=new Image();image.src=(el as HTMLLinkElement).href;await image.decode();return image.naturalWidth;
  })).toBeGreaterThan(0);
});
