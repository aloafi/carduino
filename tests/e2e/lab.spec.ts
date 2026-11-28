import { test, expect } from '@playwright/test';
import { ready } from './helpers';

test('المختبر: مثال وميض الأردوينو يشتغل والـLED يضيء', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => (window as any).__app.hideHome());
  await page.selectOption('#exampleSel', 'arduinoBlink');
  await page.evaluate(() => { const a = (window as any).__app; a.arduinoRT.start(a.editors.ard.state.doc.toString()); });
  await expect.poll(() => page.evaluate(() => (window as any).__app.lab.result?.comp?.LED1?.active), { timeout: 15_000 }).toBe(true);
});

test('المختبر: حفظ المشروع ثم فتحه يرجّع نفس الدائرة والكود', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => (window as any).__app.hideHome());
  await page.selectOption('#exampleSel', 'arduinoButton');
  const saved = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).__app.currentProject())));
  expect(saved.format).toBe('wamda-project');
  expect(saved.kind).toBe('lab');
  const count = saved.lab.components.length;
  await page.evaluate(() => (window as any).__app.lab.load({ components: [], battery: { v: 9 }, light: 0.6 }));
  expect(await page.evaluate(() => (window as any).__app.lab.components.length)).toBe(0);
  await page.evaluate((p) => (window as any).__app.openProject(p), saved);
  expect(await page.evaluate(() => (window as any).__app.lab.components.length)).toBe(count);
  expect(await page.evaluate(() => (window as any).__app.editors.ard.state.doc.toString())).toBe(saved.lab.code.arduino);
});
