import { test, expect } from '@playwright/test';
import { boards, wire } from './helpers';

test('رابط المشاركة يفتح نفس الطاولة في متصفح ثاني', async ({ page, browser }) => {
  await boards(page, 'nano');
  await page.evaluate(() => { const P = (window as any).__app.boardsPage; P.setMode('free'); P.bench.clearAll(); P.bench.addModule('led', { color: 'green' }, null, 'led1'); P.setCode('// كود مشترك'); });
  await wire(page, 'M:led1:S', 'D9'); await wire(page, 'M:led1:-', 'GND');
  const url: string = await page.evaluate(() => (window as any).__app.shareLink());
  expect(url).toContain('#p=');
  const other = await browser.newPage();
  await other.goto(url.replace(/^https?:\/\/[^/]+/, 'http://127.0.0.1:4173'));
  await other.waitForFunction(() => (window as any).__app?.boardsPage?.bench?.wires?.length === 2, null, { timeout: 90_000 });
  const st = await other.evaluate(() => { const P = (window as any).__app.boardsPage; return { board: P.def.id, mods: P.bench.modules.map((m: any) => m.type), code: P.ed.get() }; });
  expect(st).toEqual({ board: 'nano', mods: ['led'], code: '// كود مشترك' });
});
