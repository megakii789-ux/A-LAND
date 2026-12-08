import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ALL_EIGHT_LANDMARKS = [
  { id: 'weather', closeLabel: '关闭天气站' },
  { id: 'calm', closeLabel: '关闭绿草平静角，返回主页' },
  { id: 'story', closeLabel: '离开故事林' },
  { id: 'detective', closeLabel: '离开念头侦探社' },
  { id: 'courage', closeLabel: '离开勇气小屋' },
  { id: 'bridge', closeLabel: '离开双向小桥' },
  { id: 'starlight', closeLabel: '离开星光木屋' },
  { id: 'breaker', closeLabel: '关闭拆解台' },
] as const;

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave11-visual');

test.describe('Wave 11 Holistic UI/UX & Eight Landmarks E2E', () => {
  test('八大核心地标从首页地图依次开启、交互切换、零横向溢出并留存高清视觉截图', async ({ page }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    const isDesktopShot = vpWidth === 1440;
    const isMobileShot = vpWidth === 390;

    if (isDesktopShot || isMobileShot) {
      fs.mkdirSync(SHOT_DIR, { recursive: true });
    }

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-1440-home-map.png'), fullPage: false });
      await page.getByTestId('v2-nav-mode-cards-btn').click();
      await expect(page.getByTestId('v2-landmark-cards-grid')).toBeVisible();
      await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-1440-home-cards.png'), fullPage: false });
      await page.getByTestId('v2-nav-mode-map-btn').click();
      await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

      await page.getByRole('button', { name: '打开小岛偏好设置' }).click();
      await expect(page.getByTestId('personalization-companion-guoguo_squirrel')).toBeVisible();
      await page.screenshot({ path: path.join(SHOT_DIR, 'modal-personalization.png'), fullPage: false });
      await page.getByRole('button', { name: '完成偏好设置并返回小岛' }).click();
    } else if (isMobileShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, 'mobile-390-home-map.png'), fullPage: false });
    }

    for (const lm of ALL_EIGHT_LANDMARKS) {
      await page.getByTestId(`v2-map-landmark-btn-${lm.id}`).click();
      await page.waitForTimeout(180);

      if (lm.id === 'weather') {
        await page.getByRole('button', { name: '看今天头顶的天气' }).click();
        await page.getByTestId('v2-weather-hotspot-rainy').click();
        await page.waitForTimeout(120);
      }

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

      if (lm.id === 'bridge') {
        await expect(page.getByTestId('two-homes-bridge-modal')).toBeVisible();
        const modalText = await page.getByTestId('two-homes-bridge-modal').innerText();
        expect(modalText).not.toContain('Slice A');
      }

      if (isDesktopShot) {
        await page.screenshot({ path: path.join(SHOT_DIR, `modal-${lm.id}.png`), fullPage: false });
      }

      await page.getByRole('button', { name: lm.closeLabel }).first().click();
      await page.waitForTimeout(120);
    }
  });
});
