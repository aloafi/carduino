import { test, expect } from '@playwright/test';
import { boards, wire } from './helpers';

test('طاولة العمل: الفحص يمنع 5V على ESP32 ثم يشغّل بعد التصحيح', async ({ page }) => {
  await boards(page, 'esp32');
  await page.evaluate(() => (window as any).__app.boardsPage.startMission(1));
  await wire(page, 'M:pot1:VCC', 'VIN'); await wire(page, 'M:pot1:GND', 'GND'); await wire(page, 'M:pot1:OUT', 'D34');
  const bad = await page.evaluate(() => (window as any).__app.boardsPage.bench.precheck());
  expect(bad.errors).toBeGreaterThan(0);
  expect(bad.items.map((x: any) => x.msg).join(' ')).toContain('3.3V');
  await page.evaluate(() => { const B = (window as any).__app.boardsPage.bench; const w = B.wires.find((w: any) => w.a === 'M:pot1:VCC'); B.removeWire(w.id); });
  await wire(page, 'M:pot1:VCC', '3V3');
  const good = await page.evaluate(() => (window as any).__app.boardsPage.bench.precheck());
  expect(good.errors).toBe(0);
  await page.evaluate(() => { const P = (window as any).__app.boardsPage; P.check(false); P.start(); });
  await expect(page.locator('#serOut')).toContainText('القراءة', { timeout: 15_000 });
});

test('طاولة العمل: المحرك يدور للأمام والخلف عبر L298N', async ({ page }) => {
  await boards(page, 'uno');
  await page.evaluate(() => (window as any).__app.boardsPage.startMission(2));
  for (const [a, b] of [['M:motor1:M+', 'M:l298n1:OUT1'], ['M:motor1:M-', 'M:l298n1:OUT2'], ['M:battery1:+', 'M:l298n1:12V'], ['M:battery1:-', 'M:l298n1:GND'], ['M:l298n1:GND', 'GND'], ['M:l298n1:IN1', 'D7'], ['M:l298n1:IN2', 'D8'], ['M:l298n1:ENA', 'D5']]) await wire(page, a, b);
  await page.evaluate(() => { const P = (window as any).__app.boardsPage; P.check(false); P.start(); });
  await expect.poll(() => page.evaluate(() => { const m = (window as any).__app.boardsPage.bench.modules.find((x: any) => x.type === 'motor'); return !!(m.fwd && m.back); }), { timeout: 20_000 }).toBe(true);
});
