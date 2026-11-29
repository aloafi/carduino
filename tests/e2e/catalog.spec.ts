import { test, expect } from '@playwright/test';
import { ready } from './helpers';

test('كتالوج القطع: معاينات ثلاثية الأبعاد حقيقية، بحث، واختيار يفعّل الأداة', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page);
  await page.evaluate(() => (window as any).__app.hideHome());
  // الصور ترسم بعد التحميل (أو من التخزين)
  await expect.poll(() => page.locator('#palette .pal-thumb').count(), { timeout: 60_000 }).toBeGreaterThanOrEqual(12);
  await page.click('#btnCatalog');
  await expect(page.locator('#catalog')).toBeVisible();
  await expect(page.locator('.ct-card img')).toHaveCount(13);
  await page.fill('#ctQ', 'حساس');
  await expect(page.locator('.ct-card')).toHaveCount(4);
  await page.fill('#ctQ', 'xyz-لا-يوجد');
  await expect(page.locator('.ct-empty')).toBeVisible();
  await page.fill('#ctQ', '');
  await page.click('#ctCats [data-cat="output"]');
  await expect(page.locator('.ct-card')).toHaveCount(2);
  await page.click('.ct-card[data-id="led"]');
  expect(await page.evaluate(() => (window as any).__app.lab.tool)).toBe('led');
  await page.click('#ctCats [data-cat="recent"]');
  await expect(page.locator('.ct-card[data-id="led"]')).toBeVisible();
  await page.click('.ct-card[data-id="led"] .ct-fav');
  await page.click('#ctCats [data-cat="fav"]');
  await expect(page.locator('.ct-card')).toHaveCount(1);
  await page.click('#ctCats [data-cat=""]');
  await page.click('.ct-card[data-id="servo"]');
  expect(await page.evaluate(() => (window as any).__app.lab.components.some((c: any) => c.type === 'servo'))).toBe(true);
  expect(errors).toEqual([]);
});

test('مؤشر اللحام: حلقة على اللوحة + بطاقة تتبع الماوس وتتغير حسب صلاحية المكان', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => { const a = (window as any).__app; a.hideHome(); a.setMode('solder'); });
  // قبل قلب اللوحة: الكاوية = مكان غير صالح
  await page.evaluate(() => { const S = (window as any).__app.solder; S.setPhase('solder'); });
  const box = (await page.locator('#c').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => page.evaluate(() => document.querySelector('#shCursor')?.getAttribute('data-kind')), { timeout: 20_000 }).toMatch(/bad|idle|ok/);
  await page.evaluate(() => (window as any).__app.solder.flip(true));
  await page.waitForTimeout(3500);
  const pt = await page.evaluate(() => { const a = (window as any).__app, S = a.solder; const w = S.jointWorld(S.joints[0], 0); w.project(S.camera); const r = a.renderer.domElement.getBoundingClientRect(); return { x: (w.x + 1) / 2 * r.width + r.left, y: (1 - w.y) / 2 * r.height + r.top }; });
  await page.mouse.move(pt.x + 3, pt.y + 2);
  await expect.poll(() => page.evaluate(() => document.querySelector('#shCursor')?.getAttribute('data-kind')), { timeout: 20_000 }).toBe('ok');
  await expect(page.locator('#shCursor')).toContainText('R1');
  expect(await page.evaluate(() => (window as any).__app.solder.cursor.g.visible)).toBe(true);
});
