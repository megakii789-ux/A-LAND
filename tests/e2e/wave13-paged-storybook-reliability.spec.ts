import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PARENT_GATE_DIALOG_NAME, unlockParentGateIfVisible } from './helpers/parentGate';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave13-visual');

async function assertZeroHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function confirmParentEntryIfPrompted(page: Page) {
  await unlockParentGateIfVisible(page);
}

test.describe('Wave 13 Paged Storybook, Readability & Modal Reliability (6 Viewports)', () => {
  test.setTimeout(120_000);

  test('全站弹窗可靠性、嵌套门禁 Escape、翻页经济化、零溢出与视觉实拍', async ({ page }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    const isDesktopShot = vpWidth === 1440;
    const isMobileShot = vpWidth === 390;

    if (isDesktopShot || isMobileShot) {
      fs.mkdirSync(SHOT_DIR, { recursive: true });
    }

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page);

    // 1. Weather Station: role="dialog" + 2-page footer + Escape close
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    const weatherDialog = page.getByRole('dialog', { name: '情绪天气站' });
    await expect(weatherDialog).toBeVisible();
    await expect(weatherDialog.locator('.qy-page-dot')).toHaveCount(2);
    await weatherDialog.getByRole('button', { name: '下一页 · 天气站' }).click();
    await expect(page.getByTestId('v2-weather-hotspot-sunny')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '01-weather-paged.png'), fullPage: false });
    } else if (isMobileShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '02-mobile-390-weather-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('v2-weather-station-modal')).toHaveCount(0);

    // 2. Story Grove: leaf opens directly; walkLoop 3-page pagination
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-cup-size').click();
    await expect(page.getByTestId('story-leaf-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByTestId('story-interactive-svg-cup-size')).toBeVisible();
    await page.getByRole('button', { name: '三扇门卡片' }).click();
    await page.getByRole('button', { name: /推开这扇门，走一走完整思考回路/ }).click();
    const storyDialog = page.getByRole('dialog').first();
    await expect(storyDialog.locator('.qy-page-dot')).toHaveCount(3);
    await expect(storyDialog.locator('.qy-page-dot-active')).toHaveCount(1);
    await storyDialog.getByRole('button', { name: '下一页 · 故事林' }).click();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '03-storygrove-walkloop-paged.png'), fullPage: false });
    } else if (isMobileShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '04-mobile-390-storygrove-walkloop.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: '离开故事林' })).toHaveCount(0);

    // 3. Starlight Cabin: 3-tab footer + page change scrollTop reset to 0 + Escape
    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    const starlightDialog = page.getByRole('dialog', { name: '星光木屋' });
    await expect(starlightDialog).toBeVisible();
    await expect(starlightDialog.locator('.qy-page-dot')).toHaveCount(3);
    const starlightScrollContainer = starlightDialog.locator('.qy-paper-cream').first();
    await starlightScrollContainer.evaluate((el) => {
      el.scrollTop = 180;
    });
    await starlightDialog.getByRole('button', { name: '下一页 · 星光木屋' }).click();
    await page.waitForTimeout(80);
    const starlightScrollTopAfterPage = await starlightScrollContainer.evaluate((el) => el.scrollTop);
    expect(starlightScrollTopAfterPage).toBe(0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '05-starlight-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(starlightDialog).toHaveCount(0);

    // 4. Thought Detective Lab: 4-tab footer + detective cameo + Escape
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    const detectiveDialog = page.getByRole('dialog', { name: '念头侦探社' });
    await expect(detectiveDialog).toBeVisible();
    await expect(detectiveDialog.locator('.qy-page-dot')).toHaveCount(4);
    await detectiveDialog.getByRole('button', { name: '下一页 · 念头侦探社' }).click();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '06-detective-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(detectiveDialog).toHaveCount(0);

    // 5. Courage House: 4-tab footer + Escape
    await page.getByTestId('v2-map-landmark-btn-courage').click();
    const courageDialog = page.getByRole('dialog', { name: '勇气小屋' });
    await expect(courageDialog).toBeVisible();
    await expect(courageDialog.locator('.qy-page-dot')).toHaveCount(4);
    await courageDialog.getByRole('button', { name: '下一页 · 勇气小屋' }).click();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '07-courage-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(courageDialog).toHaveCount(0);

    // 6. Two Homes Bridge: 3-chapter footer + 0 raw 🦦 emoji + Escape
    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    const bridgeDialog = page.getByRole('dialog', { name: '双向小桥' });
    await expect(bridgeDialog).toBeVisible();
    await expect(bridgeDialog.locator('.qy-page-dot')).toHaveCount(3);
    expect(await page.locator('text=🦦').count()).toBe(0);
    await bridgeDialog.getByRole('button', { name: '下一页 · 双向小桥' }).click();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '08-twohomes-bridge-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(bridgeDialog).toHaveCount(0);

    // 7. Difficulty Breaker: 5-step footer + Escape
    await page.getByTestId('v2-map-landmark-btn-breaker').click();
    const breakerDialog = page.getByRole('dialog', { name: '大困难拆解台' });
    await expect(breakerDialog).toBeVisible();
    await expect(breakerDialog.locator('.qy-page-dot')).toHaveCount(5);
    await breakerDialog.getByRole('button', { name: '下一页 · 大困难拆解台' }).click();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '09-breaker-paged.png'), fullPage: false });
    }
    await page.keyboard.press('Escape');
    await expect(breakerDialog).toHaveCount(0);

    // 8. Hug Support Entry: portal host singleton count === 1 + Escape
    await page.getByRole('button', { name: '找大人抱抱与想念入口：点击打开求助与想念窗口' }).click();
    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    await expect(page.locator('#qy-top-modal-portal-host')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(hugDialog).toHaveCount(0);

    // 9. Interactive Games Hub: opens directly + Escape closes cleanly
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    await expect(page.getByRole('dialog', { name: '真实动动手探险岛' })).toBeVisible();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: '真实动动手探险岛' })).toHaveCount(0);

    // 10. ParentDashboard: Escape closes password gate; second click sets passcode & enters + Nordic linen sub-tabs
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await expect(page.getByRole('dialog', { name: PARENT_GATE_DIALOG_NAME })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: PARENT_GATE_DIALOG_NAME })).toHaveCount(0);
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    const firstPanel = page.locator('[role="tabpanel"]').first();
    await expect(firstPanel).toBeVisible();
    if (vpWidth <= 430) {
      const box = await firstPanel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeLessThan(520);
    }
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '10-parent-weekly-linen.png'), fullPage: false });
      await page.getByRole('tab', { name: '打开养育小锦囊' }).click();
      await expect(page.getByText('养育小锦囊 · 分通择话术库')).toBeVisible();
      await page.screenshot({ path: path.join(SHOT_DIR, '11-parent-pocket-tips-linen.png'), fullPage: false });
      await page.getByRole('button', { name: '认知发展小百科：6岁儿童分通择心理学逻辑' }).click();
      await expect(page.getByText('为什么 6 岁孩子会这样？')).toBeVisible();
      await page.screenshot({ path: path.join(SHOT_DIR, '12-parent-encyclopedia-linen.png'), fullPage: false });
    } else if (isMobileShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '13-mobile-390-parent-linen.png'), fullPage: false });
    }
  });
});
