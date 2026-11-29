import { test, expect, type Page } from '@playwright/test';
import { ready } from './helpers';

const app = (page: Page, fn: string) => page.evaluate(`(() => { const a = window.__app; ${fn} })()`);

async function pickTemplate(page: Page, id: string) {
  await page.click(`#ideaChips [data-tpl="${id}"]`);
  await expect(page.locator('#buildModal .bp')).toBeVisible();
}

test('ابنِ فكرتي: كل القوالب تتركّب فوراً وتشتغل بدون أخطاء', async ({ page }) => {
  test.setTimeout(420_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page);
  const checks: Record<string, string> = {
    traffic: `return Object.values(a.lab.result?.comp || {}).some((c) => c.active);`,
    parking: `return (a.lab.lcdState?.lines || []).join('|').includes('Dist');`,
    thermo: `return (a.lab.lcdState?.lines || []).join('|').includes('Temp');`,
    door: `const s = a.lab.components.find((c) => c.type === 'servo'); return s && Math.abs((s._st?.angle ?? -1) - 90) < 4;`,
    alarm: `a.lab.components.find((c) => c.type === 'pir').props.motion = true; a.lab.dirty = true; return a.lab.components.some((c) => c.type === 'led' && a.lab.result?.comp[c.id]?.active);`,
    night: `return a.lab.components.some((c) => c.type === 'led' && a.lab.result?.comp[c.id]?.active);`,
  };
  for (const id of Object.keys(checks)) {
    if (id !== 'traffic') await app(page, `a.showHome();`);
    await pickTemplate(page, id);
    await page.click('#bdAuto');
    await expect.poll(() => app(page, `return a.arduinoRT.running;`), { timeout: 60_000 }).toBe(true);
    const placed = await app(page, `return a.lab.components.length;`);
    expect(placed, id).toBeGreaterThan(3);
    await expect.poll(() => app(page, checks[id]), { timeout: 45_000, message: id }).toBe(true);
    expect(await app(page, `return Object.values(a.lab.result?.comp || {}).filter((c) => c.burned).length;`), id).toBe(0);
  }
  expect(errors).toEqual([]);
});

test('ابنِ فكرتي: البناء الموجّه خطوة خطوة حتى يشتغل المشروع (قطع + وحدات)', async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page);
  await pickTemplate(page, 'parking');
  await page.click('#bdGuide');
  await expect(page.locator('#coach')).toBeVisible();
  await expect(page.locator('#gDo')).toBeVisible();
  // «سوّها عني» لكل خطوة: قطعة، سلك، وحدة، كود، تشغيل
  for (let k = 0; k < 400; k++) {
    if (await page.locator('#lessonDone').isVisible()) break;
    await app(page, `if (a.guide.lesson && !a.guide.busy) a.guide.doForMe();`);
    await page.waitForTimeout(300);
  }
  await expect(page.locator('#lessonDone')).toBeVisible({ timeout: 20_000 });
  expect(await app(page, `return a.arduinoRT.running;`)).toBe(true);
  expect(await app(page, `return a.lab.components.filter((c) => c.type === 'hcsr04' || c.type === 'lcd').length;`)).toBe(2);
  await expect.poll(() => app(page, `return (a.lab.lcdState?.lines || []).join('|').includes('Dist');`), { timeout: 45_000 }).toBe(true);
  expect(errors).toEqual([]);
});
