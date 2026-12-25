import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

const SHOT_ROOT = path.resolve(process.cwd(), 'test-results/wave24-visual');

async function assertZeroHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${label} horizontal overflow`).toBeLessThanOrEqual(clientWidth);
}

async function assertAllVisibleImagesDecoded(page: Page, label: string) {
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll('img'));
          const pending: string[] = [];
          for (const img of imgs) {
            const style = window.getComputedStyle(img);
            const rect = img.getBoundingClientRect();
            if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0 || rect.height === 0) {
              continue;
            }
            if (!img.complete || img.naturalWidth === 0) {
              pending.push(img.getAttribute('src') || 'unknown-img');
            }
          }
          return pending;
        }),
      { message: `${label} pending visible images` }
    )
    .toEqual([]);
}

async function assertCloseButtonUnclipped(closeBtn: Locator, label: string) {
  await expect(closeBtn, `${label} close button visible`).toBeVisible();
  const box = await closeBtn.boundingBox();
  expect(box, `${label} close button boundingBox`).not.toBeNull();
  expect(box!.y, `${label} close button clipped (y < 0)`).toBeGreaterThanOrEqual(0);
}

async function settleVerifyAndShoot(page: Page, filePath: string, label: string) {
  await page.waitForTimeout(180);
  await assertZeroHorizontalOverflow(page, label);
  await assertAllVisibleImagesDecoded(page, label);
  await page.screenshot({ path: filePath, fullPage: false });
}

test.describe('Wave 24 3D Pop-Up Storybook Diorama & Tactile UX Gate', () => {
  test.setTimeout(120_000);

  test('All 15 SKUs pass 0-overflow, decoded images, unclipped close buttons, mobile ergonomics & multi-viewport screenshots', async ({
    page,
  }, testInfo) => {
    const vpTag = testInfo.project.name.toLowerCase();
    const vpDir = path.join(SHOT_ROOT, vpTag);
    fs.mkdirSync(vpDir, { recursive: true });
    const vw = testInfo.project.use.viewport?.width ?? 1440;

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await expect(page.getByTestId('companion-banner')).toBeVisible();

    // Mobile-360 first-screen check: display-mode tablist & hugBtn start inside first screen (< 640px)
    if (testInfo.project.name === 'Mobile-360') {
      const tablistBox = await page
        .locator('[role="tablist"][aria-label="选择小岛展示方式"]')
        .boundingBox();
      expect(tablistBox).not.toBeNull();
      expect(tablistBox!.y, 'Mobile-360 tablist y < 640').toBeLessThan(640);

      const hugBtnBox = await page
        .locator('button[aria-label*="找大人抱抱"]')
        .boundingBox();
      expect(hugBtnBox).not.toBeNull();
      expect(hugBtnBox!.y, 'Mobile-360 hugBtn y < 640').toBeLessThan(640);
      expect(hugBtnBox!.y + hugBtnBox!.height, 'Mobile-360 hugBtn bottom <= 640').toBeLessThanOrEqual(640);
    }

    await settleVerifyAndShoot(page, path.join(vpDir, '01-home-map.png'), `${vpTag}-home-map`);

    // Cards mode
    await page.getByTestId('v2-nav-mode-cards-btn').click();
    await expect(page.getByTestId('v2-landmark-cards-grid')).toBeVisible();
    await settleVerifyAndShoot(page, path.join(vpDir, '02-home-cards.png'), `${vpTag}-home-cards`);
    await page.getByTestId('v2-nav-mode-map-btn').click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // SKU-2: WeatherStationModal
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    await expect(page.getByTestId('v2-weather-station-modal')).toBeVisible();
    const weatherClose = page.getByRole('button', { name: '关闭天气站' });
    await assertCloseButtonUnclipped(weatherClose, `${vpTag}-weather`);
    await settleVerifyAndShoot(page, path.join(vpDir, '03-weather-station.png'), `${vpTag}-weather`);
    await weatherClose.click();

    // SKU-3: CalmSpace
    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await expect(page.getByTestId('calm-breathing-sphere-touch')).toBeVisible();
    const calmClose = page.getByRole('button', { name: '关闭绿草平静角，返回主页' });
    await assertCloseButtonUnclipped(calmClose, `${vpTag}-calm`);
    await settleVerifyAndShoot(page, path.join(vpDir, '04-calm-corner.png'), `${vpTag}-calm`);
    await calmClose.click();

    // SKU-4: StoryGroveModal
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    await expect(page.getByTestId('story-interactive-svg-rain-weather')).toBeVisible();
    const storyClose = page.getByRole('button', { name: '离开故事林' }).first();
    await assertCloseButtonUnclipped(storyClose, `${vpTag}-story-grove`);
    await settleVerifyAndShoot(page, path.join(vpDir, '05-story-grove.png'), `${vpTag}-story-grove`);
    await storyClose.click();

    // SKU-5: StarlightCabinModal
    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    await expect(page.getByTestId('starlight-interactive-wheel')).toBeVisible();
    const starlightClose = page.getByRole('button', { name: '离开星光木屋' });
    await assertCloseButtonUnclipped(starlightClose, `${vpTag}-starlight`);
    await settleVerifyAndShoot(page, path.join(vpDir, '06-starlight-cabin.png'), `${vpTag}-starlight`);
    await starlightClose.click();

    // SKU-6: ThoughtDetectiveLabModal
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await expect(page.getByRole('button', { name: '选择工具：小天平' })).toBeVisible();
    const detectiveLabClose = page.getByRole('button', { name: '离开念头侦探社' });
    await assertCloseButtonUnclipped(detectiveLabClose, `${vpTag}-detective-lab`);
    await settleVerifyAndShoot(page, path.join(vpDir, '07-detective-lab.png'), `${vpTag}-detective-lab`);
    await detectiveLabClose.click();

    // SKU-7: CourageHouseModal
    await page.getByTestId('v2-map-landmark-btn-courage').click();
    await page.getByRole('button', { name: '打开信息小房子' }).click();
    await expect(page.getByTestId('courage-interactive-house-svg')).toBeVisible();
    const courageClose = page.getByRole('button', { name: '离开勇气小屋' });
    await assertCloseButtonUnclipped(courageClose, `${vpTag}-courage`);
    await settleVerifyAndShoot(page, path.join(vpDir, '08-courage-house.png'), `${vpTag}-courage`);
    await courageClose.click();

    // SKU-8: TwoHomesBridgeModal
    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    await expect(page.getByTestId('two-homes-bridge-modal')).toBeVisible();
    const bridgeClose = page.getByRole('button', { name: '离开双向小桥' });
    await assertCloseButtonUnclipped(bridgeClose, `${vpTag}-bridge`);
    await settleVerifyAndShoot(page, path.join(vpDir, '09-two-homes-bridge.png'), `${vpTag}-bridge`);
    await bridgeClose.click();

    // SKU-9: DifficultyBreakerModal
    await page.getByRole('button', { name: /打开大困难拆解台/ }).first().click();
    await expect(page.getByTestId('difficulty-breaker-modal')).toBeVisible();
    const breakerClose = page.getByRole('button', { name: '关闭拆解台' });
    await assertCloseButtonUnclipped(breakerClose, `${vpTag}-breaker`);
    await settleVerifyAndShoot(page, path.join(vpDir, '10-difficulty-breaker.png'), `${vpTag}-breaker`);
    await breakerClose.click();

    // SKUs 10-14: InteractiveGamesHubModal + 4 games
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await assertCloseButtonUnclipped(hubClose, `${vpTag}-games-hub`);
    await page.getByRole('tab', { name: /切换为足球与运动主题/ }).click();
    await expect(page.getByTestId('scene-env-sports')).toBeVisible();
    await settleVerifyAndShoot(page, path.join(vpDir, '11-game-crayon-detective.png'), `${vpTag}-game-detective`);

    await page.getByRole('button', { name: /朋友来做客/ }).click();
    await settleVerifyAndShoot(page, path.join(vpDir, '12-game-friend-asks.png'), `${vpTag}-game-friend`);

    await page.getByRole('button', { name: /玩具小船协商记/ }).click();
    await settleVerifyAndShoot(page, path.join(vpDir, '13-game-toy-boat.png'), `${vpTag}-game-boat`);

    await page.getByRole('button', { name: /独立迁移挑战/ }).click();
    const transferClose = page.getByRole('button', { name: '关闭情境' });
    await assertCloseButtonUnclipped(transferClose, `${vpTag}-game-transfer`);
    await settleVerifyAndShoot(page, path.join(vpDir, '14-game-transfer.png'), `${vpTag}-game-transfer`);
    await transferClose.click();
    await hubClose.click();

    // SKU-15: HugSupportEntry & MedalsModal
    await page.locator('button[aria-label*="找大人抱抱"]').click();
    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    const hugClose = page.getByRole('button', { name: '暂时关闭窗口，回小岛自由玩' });
    await assertCloseButtonUnclipped(hugClose, `${vpTag}-hug`);
    await settleVerifyAndShoot(page, path.join(vpDir, '15-hug-support.png'), `${vpTag}-hug`);
    await hugClose.click();

    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    await expect(page.getByTestId('medal-3d-token-showcase')).toBeVisible();
    const medalsClose = page.getByRole('button', { name: '关闭徽章馆' });
    await assertCloseButtonUnclipped(medalsClose, `${vpTag}-medals`);
    await settleVerifyAndShoot(page, path.join(vpDir, '16-medals-hall.png'), `${vpTag}-medals`);
    await medalsClose.click();

    // SKU-15: ParentDashboard (11 tabs, tabpanel top < 520px on mobile)
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await unlockParentGateIfVisible(page);
    await expect(page.getByText('真正的杠杆在大人').first()).toBeVisible();
    const tabpanel = page.locator('[role="tabpanel"]').first();
    await expect(tabpanel).toBeVisible();
    if (vw <= 430) {
      const panelBox = await tabpanel.boundingBox();
      expect(panelBox).not.toBeNull();
      expect(panelBox!.y, `${vpTag} ParentDashboard tabpanel top < 520`).toBeLessThan(520);
    }
    await settleVerifyAndShoot(page, path.join(vpDir, '17-parent-coach.png'), `${vpTag}-parent-coach`);

    expect(consoleErrors, `${vpTag} console errors`).toEqual([]);
    expect(pageErrors, `${vpTag} page errors`).toEqual([]);
  });

  test('Real browser pointer/touch 3D tilt + release reset on Interactive3DCard & StorybookStageShell and reducedMotion suppression', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // 1. Interactive3DCard pointer tilt + release reset
    const card = page.locator('[data-3d-card="true"]').first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-reduced-motion', 'false');

    const cardBox = (await card.boundingBox())!;
    expect(cardBox).not.toBeNull();

    // Dispatch pointermove near top-right corner -> non-zero tilt
    await card.evaluate(
      (el, pos) => {
        el.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            clientX: pos.x,
            clientY: pos.y,
            pointerType: 'touch',
          })
        );
      },
      { x: cardBox.x + cardBox.width * 0.85, y: cardBox.y + cardBox.height * 0.15 }
    );

    const tiltedCardTransform = await card.evaluate((el) => (el as HTMLElement).style.transform);
    expect(tiltedCardTransform).toContain('rotateX(');
    expect(tiltedCardTransform).not.toContain('rotateX(0deg) rotateY(0deg)');

    // Release -> resets cleanly back to 0deg
    await card.evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
    });
    const resetCardTransform = await card.evaluate((el) => (el as HTMLElement).style.transform);
    expect(resetCardTransform).toContain('rotateX(0deg) rotateY(0deg)');

    // 2. StorybookStageShell pointer tilt + release reset (on rain-weather leaf where enable3dParallax=true)
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    const stage = page.getByTestId('storybook-stage-shell-rain-weather');
    await stage.scrollIntoViewIfNeeded();
    await expect(stage).toBeVisible();
    await expect(stage).toHaveAttribute('data-3d-stage', 'true');
    await expect(stage).toHaveAttribute('data-reduced-motion', 'false');

    const stageBox = (await stage.boundingBox())!;
    expect(stageBox).not.toBeNull();

    await stage.evaluate(
      (el, pos) => {
        el.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: pos.x,
            clientY: pos.y,
            pointerType: 'mouse',
          })
        );
      },
      { x: stageBox.x + stageBox.width * 0.88, y: stageBox.y + stageBox.height * 0.12 }
    );

    const plane = stage.locator('.qy-3d-diorama-plane').first();
    const tiltedStageTransform = await plane.evaluate((el) => (el as HTMLElement).style.transform);
    expect(tiltedStageTransform).toContain('rotateX(');
    expect(tiltedStageTransform).not.toBe('rotateX(0deg) rotateY(0deg)');

    await stage.evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
    });
    const resetStageTransform = await plane.evaluate((el) => (el as HTMLElement).style.transform);
    expect(resetStageTransform).toBe('rotateX(0deg) rotateY(0deg)');

    // 3. Reduced motion suppression on both Interactive3DCard & StorybookStageShell
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const reducedCard = page.locator('[data-3d-card="true"]').first();
    await reducedCard.scrollIntoViewIfNeeded();
    await expect(reducedCard).toHaveAttribute('data-reduced-motion', 'true');
    const rCardBox = (await reducedCard.boundingBox())!;
    await reducedCard.evaluate(
      (el, pos) => {
        el.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            clientX: pos.x,
            clientY: pos.y,
            pointerType: 'touch',
          })
        );
      },
      { x: rCardBox.x + rCardBox.width * 0.85, y: rCardBox.y + rCardBox.height * 0.15 }
    );
    expect(await reducedCard.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');

    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    const reducedStage = page.getByTestId('storybook-stage-shell-rain-weather');
    await expect(reducedStage).toHaveAttribute('data-reduced-motion', 'true');
    const reducedPlane = reducedStage.locator('.qy-3d-diorama-plane').first();
    await reducedStage.evaluate((el) => {
      const box = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: box.left + box.width * 0.8,
          clientY: box.top + box.height * 0.2,
          pointerType: 'mouse',
        })
      );
    });
    expect(
      await reducedPlane.evaluate((el) => (el as HTMLElement).style.transform),
      `${testInfo.project.name} reducedMotion plane inline transform`
    ).toBe('');
  });
});
