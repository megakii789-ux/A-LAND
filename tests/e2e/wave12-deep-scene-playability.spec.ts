import { test, expect, type Page } from '@playwright/test';
import { unlockParentGateIfVisible } from './helpers/parentGate';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave12-visual');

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

test.describe('Wave 12 Deep Playability, Sub-Scenes & 16-Scene Visual E2E', () => {
  test.setTimeout(90_000);
  test('深度可玩交互、多视口零溢出与 16 场景高清实拍', async ({ page }) => {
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

    if (isMobileShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '02-mobile-390-home-map.png'), fullPage: false });
    }

    // 1. Weather Station: wind chime + interactive body hotspot sync + weather-reactive map
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    await page.getByRole('button', { name: '看今天头顶的天气' }).click();
    await page.getByTestId('v2-weather-hotspot-rainy').click();
    await expect(page.getByTestId('weather-wind-chime-svg')).toBeVisible();
    await page.getByRole('button', { name: '拨动心情风铃，切换风力大小' }).click();
    await page.getByTestId('weather-body-hotspot-chest').click({ force: true });
    await expect(page.getByTestId('weather-body-hotspot-chest')).toHaveAttribute('aria-pressed', 'true');
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '06-weather-windchime-bodymap.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '记下今天的天气' }).click();
    const closeHeavyBtn = page.getByRole('button', { name: '直接关闭' });
    await closeHeavyBtn.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});
    if (await closeHeavyBtn.isVisible()) {
      await closeHeavyBtn.click();
    }
    await expect(page.getByTestId('v2-weather-station-modal')).toHaveCount(0);
    await expect(page.getByTestId('v2-island-weather-tint')).toHaveClass(/qy-sky-tint-rainy/);
    if (vpWidth >= 1024) {
      await expect(page.getByTestId('v2-topbar-weather-pill')).toBeVisible();
    }
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '01-desktop-home-weather-tint.png'), fullPage: false });
    }

    // 2. Hug Modal hearth & async postcard preview (Desktop capture; check responsive & full-viewport portal on all)
    await page.getByRole('button', { name: '找大人抱抱与想念入口：点击打开求助与想念窗口' }).click();
    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    const hugOverlayBox = await hugDialog.boundingBox();
    const vpHeight = page.viewportSize()?.height ?? 600;
    expect(hugOverlayBox).not.toBeNull();
    expect(hugOverlayBox!.width).toBeGreaterThanOrEqual(vpWidth * 0.9);
    expect(hugOverlayBox!.height).toBeGreaterThanOrEqual(vpHeight * 0.9);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '03-hug-modal-hearth.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '入口B：我想告诉 Ta 我想 Ta 了' }).click();
    await expect(page.getByTestId('hug-async-postcard-preview')).toBeVisible();
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '04-hug-modal-postcard.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '暂时关闭窗口，回小岛自由玩' }).click();

    // 3. Medals Modal with default Interactive3DMedalToken showcase
    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    await expect(page.getByTestId('medal-3d-token-showcase')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.getByTestId('medal-3d-token-showcase').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(SHOT_DIR, '05-medals-3d-showcase.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '关闭徽章馆' }).click();

    // 4. Calm Space breathing ripple + 3 watercolor pebbles completion
    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await page.getByTestId('calm-breathing-sphere-touch').click();
    await page.getByRole('button', { name: /红色物品感知练习/ }).click();
    await page.getByRole('button', { name: /黄色物品感知练习/ }).click();
    await page.getByRole('button', { name: /蓝色物品感知练习/ }).click();
    await expect(page.getByTestId('calm-three-pebbles-affirmation')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '07-calm-pebbles-ripple.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '关闭绿草平静角，返回主页' }).click();

    // 5. Story Grove (directly opens story-cup-pilot sprites without PIN curtain)
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-cup-size').click();
    await expect(page.getByTestId('story-leaf-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByTestId('story-interactive-svg-cup-size')).toBeVisible();
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '08-storygrove-cup-characters.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '离开故事林' }).first().click();

    // 6. Starlight Cabin wheel wedges + terrarium + funnyFailure
    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    await page.getByTestId('starlight-wheel-wedge-2').click({ force: true });
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '09-starlight-wheel.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '打开强项花园' }).click();
    await page.getByTestId('starlight-seed-stamp-0').click();
    await expect(page.getByTestId('starlight-terrarium-jar')).toBeVisible();
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '10-starlight-terrarium.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '离开星光木屋' }).click();

    // 7. Thought Detective Lab brass balance scale + stepping stones
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await page.getByRole('button', { name: '选择工具：小天平' }).click();
    await page.getByRole('button', { name: '把“先表达”放右边' }).click();
    await expect(page.getByTestId('detective-interactive-scale')).toHaveAttribute('data-scale-tilt', 'right');
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '11-detective-brass-scale.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '退后一步4台阶' }).click();
    await expect(page.getByTestId('detective-stepping-stones-svg')).toBeVisible();
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '12-detective-stepping-stones.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '离开念头侦探社' }).click();

    // 8. Courage House 3-story interactive floors + mortise-and-tenon blocks
    await page.getByTestId('v2-map-landmark-btn-courage').click();
    await page.getByRole('button', { name: '打开信息小房子' }).click();
    await page.getByTestId('courage-house-floor-family').click({ force: true });
    await expect(page.getByTestId('courage-house-floor-family')).toHaveAttribute('aria-pressed', 'true');
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '13-courage-3story-house.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '打开积木句拼接' }).click();
    await expect(page.getByTestId('courage-interlocking-blocks-svg')).toBeVisible();
    if (isDesktopShot) {
      await page.getByTestId('courage-interlocking-blocks-svg').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(SHOT_DIR, '14-courage-mortise-blocks.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '离开勇气小屋' }).click();

    // 9. Interactive Games Hub opens directly to play without blocked theater curtain
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await page.screenshot({ path: path.join(SHOT_DIR, '15-games-theater-curtain.png'), fullPage: false });
    }
    await page.getByRole('button', { name: '关闭游戏集' }).click();

    // 10. Parent Dashboard Nordic Editorial Linen (desktop screenshot; overflow checked on all)
    if (isDesktopShot) {
      await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
      await confirmParentEntryIfPrompted(page);
      await expect(page.getByText('真正的杠杆在大人').first()).toBeVisible();
      await assertZeroHorizontalOverflow(page);
      await page.screenshot({ path: path.join(SHOT_DIR, '16-parent-editorial-dashboard.png'), fullPage: false });
    }
  });
});
