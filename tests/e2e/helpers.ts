import type { Page } from '@playwright/test';
export async function ready(page: Page, hash = '') {
  await page.goto('/' + hash);
  await page.waitForFunction(() => (window as any).__app?.lab, null, { timeout: 90_000 });
}
export async function boards(page: Page, id = 'uno') {
  await ready(page, '#' + id);
  await page.waitForFunction(() => (window as any).__app?.boardsPage?.bench?.board, null, { timeout: 90_000 });
}
/** يمد سلك بين طرف وحدة ومنفذ لوحة بالاسم */
export const wire = (page: Page, a: string, b: string) => page.evaluate(([a, b]) => {
  const B = (window as any).__app.boardsPage.bench;
  const key = (n: string) => (n.startsWith('M:') ? n : [...B.terms.values()].find((t: any) => t.owner === 'board' && t.pin.name === n).key);
  return !!B.addWire(key(a), key(b));
}, [a, b]);
