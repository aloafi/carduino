import { test, expect } from '@playwright/test';
import { ready } from './helpers';

test('الصفحة الرئيسية تفتح وفيها الأقسام الأربعة @mobile', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await ready(page);
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('.hcard')).toHaveCount(4);
  await page.locator('.hcard.boards').click();
  await expect(page.locator('#boardsPage')).toBeVisible();
  await expect(page.locator('.bchip')).toHaveCount(8);
  expect(errors).toEqual([]);
});

test('روابط اللوحات المباشرة (#esp32) تفتح اللوحة الصحيحة', async ({ page }) => {
  await ready(page, '#esp32');
  await expect(page.locator('.bchip.on')).toContainText('ESP32');
  await expect(page.locator('#bpHeroSide h1')).toContainText('ESP32');
});
