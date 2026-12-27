import { test, expect, type Locator, type Page } from '@playwright/test';
import { unlockParentGateIfVisible } from './helpers/parentGate';

async function assertZeroHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${label} horizontal overflow (${scrollWidth} > ${clientWidth})`).toBeLessThanOrEqual(
    clientWidth
  );
}

async function assertButtonMin56(locator: Locator, label: string) {
  await expect(locator, `${label} visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} boundingBox`).not.toBeNull();
  expect(box!.width, `${label} width >= 56`).toBeGreaterThanOrEqual(55.5);
  expect(box!.height, `${label} height >= 56`).toBeGreaterThanOrEqual(55.5);
}

async function assertDialogContainedInViewport(page: Page, dialog: Locator, closeBtn: Locator, label: string) {
  const vp = page.viewportSize()!;
  await expect(dialog, `${label} dialog visible`).toBeVisible();
  const dBox = await dialog.boundingBox();
  expect(dBox, `${label} dialog boundingBox`).not.toBeNull();
  expect(dBox!.x, `${label} dialog x >= 0`).toBeGreaterThanOrEqual(-1);
  expect(dBox!.y, `${label} dialog y >= 0`).toBeGreaterThanOrEqual(0);
  expect(dBox!.x + dBox!.width, `${label} dialog right <= vp.width`).toBeLessThanOrEqual(vp.width + 1);
  expect(dBox!.y + dBox!.height, `${label} dialog bottom <= vp.height`).toBeLessThanOrEqual(vp.height + 1);

  await expect(closeBtn, `${label} close button visible`).toBeVisible();
  const cBox = await closeBtn.boundingBox();
  expect(cBox, `${label} close button boundingBox`).not.toBeNull();
  expect(cBox!.y, `${label} close button y >= 0`).toBeGreaterThanOrEqual(0);
  expect(cBox!.y + cBox!.height, `${label} close button inside viewport`).toBeLessThanOrEqual(vp.height + 1);
  expect(cBox!.x + cBox!.width, `${label} close button right inside viewport`).toBeLessThanOrEqual(vp.width + 1);
}

async function assertNoSub12pxFonts(container: Locator, label: string) {
  const violations = await container.evaluate((root) => {
    const bad: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node: Element | null = walker.currentNode as Element;
    while (node) {
      const style = window.getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        rect.width > 0 &&
        rect.height > 0
      ) {
        const hasDirectText = Array.from(node.childNodes).some(
          (c) => c.nodeType === Node.TEXT_NODE && (c.textContent || '').trim().length > 0
        );
        if (hasDirectText) {
          const fsPx = parseFloat(style.fontSize || '0');
          if (fsPx > 0 && fsPx < 12) {
            bad.push(`${node.tagName}:${fsPx}px:${(node.textContent || '').trim().slice(0, 20)}`);
          }
        }
      }
      node = walker.nextNode() as Element | null;
    }
    return bad;
  });
  expect(violations, `${label} sub-12px rendered fonts`).toEqual([]);
}

async function assertTouchSwipeAndWheelAntiDrift(
  page: Page,
  target: Locator,
  transformNode: Locator,
  label: string
) {
  await target.scrollIntoViewIfNeeded();
  await expect(target, `${label} visible`).toBeVisible();
  const box = (await target.boundingBox())!;
  expect(box, `${label} boundingBox`).not.toBeNull();

  // Touch pointerdown + pointermove > 6px (simulating finger scroll) MUST reset/never tilt
  await target.evaluate(
    (el, pos) => {
      el.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          clientX: pos.x1,
          clientY: pos.y1,
          pointerType: 'touch',
        })
      );
      el.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: pos.x2,
          clientY: pos.y2,
          pointerType: 'touch',
        })
      );
    },
    {
      x1: box.x + box.width * 0.5,
      y1: box.y + box.height * 0.25,
      x2: box.x + box.width * 0.5,
      y2: box.y + box.height * 0.25 + 24,
    }
  );

  const afterTouchSwipe = await transformNode.evaluate((el) => (el as HTMLElement).style.transform);
  if (afterTouchSwipe) {
    expect(afterTouchSwipe, `${label} touch swipe tilt drift`).toContain('rotateX(0deg) rotateY(0deg)');
    expect(afterTouchSwipe, `${label} touch swipe scale drift`).not.toContain('scale3d(1.02');
  }

  await target.evaluate((el) => {
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
  });

  // Mouse pointermove tilts on desktop, then wheel scroll immediately snaps tilt back to 0deg
  await target.evaluate(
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
    { x: box.x + box.width * 0.85, y: box.y + box.height * 0.15 }
  );

  await page.evaluate(() => {
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  });
  await page.waitForTimeout(40);

  const afterWheel = await transformNode.evaluate((el) => (el as HTMLElement).style.transform);
  if (afterWheel) {
    expect(afterWheel, `${label} wheel scroll must reset tilt`).toContain('rotateX(0deg) rotateY(0deg)');
  }
}

async function runAnchoredExpansionSuite(page: Page, vpTag: string) {
  // 1. MedalsModal: open and select a medal detail card
  await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
  const medalsDialog = page.getByRole('dialog', { name: '晴雨印记徽章馆' });
  const medalsClose = page.getByRole('button', { name: '关闭徽章馆' });
  await assertDialogContainedInViewport(page, medalsDialog, medalsClose, `${vpTag}-medals-init`);
  await medalsDialog.locator('button[aria-label*="："]').first().click();
  await assertZeroHorizontalOverflow(page, `${vpTag}-medals-expanded`);
  await assertDialogContainedInViewport(page, medalsDialog, medalsClose, `${vpTag}-medals-expanded`);
  await medalsClose.click();

  // 2. TwoHomesBridgeModal: open optional tools drawer
  await page.getByTestId('v2-map-landmark-btn-bridge').click();
  const bridgeDialog = page.getByTestId('two-homes-bridge-modal');
  const bridgeClose = page.getByRole('button', { name: '离开双向小桥' });
  await assertDialogContainedInViewport(page, bridgeDialog, bridgeClose, `${vpTag}-bridge-init`);
  const optionalToolsBtn = page.getByTestId('toggle-optional-tools-btn');
  if ((await optionalToolsBtn.count()) > 0 && (await optionalToolsBtn.isVisible().catch(() => false))) {
    await optionalToolsBtn.click();
    await assertZeroHorizontalOverflow(page, `${vpTag}-bridge-expanded`);
    await assertDialogContainedInViewport(page, bridgeDialog, bridgeClose, `${vpTag}-bridge-expanded`);
  }
  await bridgeClose.click();

  // 3. FriendAsksHomeGame: expand cognitive-reflection-banner <details>
  await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
  const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
  const hubClose = page.getByRole('button', { name: '关闭游戏集' });
  await hubDialog.getByRole('button', { name: /朋友来做客/ }).click();
  const reflectionDetails = hubDialog.getByTestId('cognitive-reflection-banner');
  await expect(reflectionDetails).toBeVisible();
  await reflectionDetails.locator('summary').click();
  await expect(reflectionDetails).toHaveAttribute('open', '');
  await assertZeroHorizontalOverflow(page, `${vpTag}-friend-details`);
  await assertDialogContainedInViewport(page, hubDialog, hubClose, `${vpTag}-friend-details`);
  await hubClose.click();

  // 4. ParentDashboard + CognitiveDevelopmentEncyclopedia: expand encyclopedia
  await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
  await unlockParentGateIfVisible(page);
  await page.getByRole('tab', { name: '打开养育小锦囊' }).click();
  const encBtn = page.getByRole('button', { name: '认知发展小百科：6岁儿童分通择心理学逻辑' });
  await encBtn.scrollIntoViewIfNeeded();
  await expect(encBtn).toBeVisible();
  const encBefore = (await encBtn.boundingBox())!;
  await encBtn.click();
  await expect(encBtn).toHaveAttribute('aria-expanded', 'true');
  await assertZeroHorizontalOverflow(page, `${vpTag}-parent-encyclopedia`);
  const encAfter = (await encBtn.boundingBox())!;
  expect(Math.abs(encAfter.width - encBefore.width), `${vpTag} encyclopedia header width jump`).toBeLessThanOrEqual(2);
  expect(encAfter.y, `${vpTag} encyclopedia sticky header y >= 0`).toBeGreaterThanOrEqual(0);
  const encBody = page.locator('.qy-anchored-scroll').first();
  await expect(encBody).toBeVisible();
  const encBodyBox = (await encBody.boundingBox())!;
  expect(encBodyBox.height, `${vpTag} encyclopedia body bounded <= 580px`).toBeLessThanOrEqual(580);
  const parentTablist = page.locator('[role="tablist"]').first();
  const tablistBox = (await parentTablist.boundingBox())!;
  expect(tablistBox.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
}

test.describe('Wave 26 Anti-Drift, Anchored Expansion & 3 Spatial Games E2E Gate', () => {
  test.setTimeout(150_000);

  test('Anti-drift, anchored expansion, 7-game hub & 3 new spatial games end-to-end across viewports', async ({
    page,
  }, testInfo) => {
    const vpTag = testInfo.project.name.toLowerCase();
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
    await assertZeroHorizontalOverflow(page, `${vpTag}-home`);

    // 1. Main island & StoryGrove anti-drift (touch swipe > 6px & wheel reset)
    const homeCard = page.locator('[data-3d-card="true"]').first();
    await assertTouchSwipeAndWheelAntiDrift(page, homeCard, homeCard, `${vpTag}-home-card`);

    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    const storyStage = page.getByTestId('storybook-stage-shell-rain-weather');
    await assertTouchSwipeAndWheelAntiDrift(
      page,
      storyStage,
      storyStage.locator('.qy-3d-diorama-plane').first(),
      `${vpTag}-story-stage`
    );
    await page.getByRole('button', { name: '离开故事林' }).first().click();

    // 2. Anchored expansion checks across modals & encyclopedias
    await runAnchoredExpansionSuite(page, vpTag);

    // 3. Direct quick-entry from IslandHome -> all 3 new spatial games + completion flow
    // 3a. forest_bridge via main-island quick entry
    const quickBridge = page.getByTestId('island-quick-enter-forest_bridge');
    await assertButtonMin56(quickBridge, `${vpTag}-quick-forest_bridge`);
    await quickBridge.click();

    const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await assertDialogContainedInViewport(page, hubDialog, hubClose, `${vpTag}-hub-bridge`);
    const bridgeGame = hubDialog.getByTestId('forest-bridge-game');
    await expect(bridgeGame).toBeVisible();
    await assertNoSub12pxFonts(bridgeGame, `${vpTag}-forest-bridge`);

    // Verify 7 tabs exist & meet >= 56x56 touch targets & zero horizontal overflow
    const hubTabs = hubDialog.locator('.qy-atlas-tabs button');
    await expect(hubTabs).toHaveCount(7);
    for (let i = 0; i < 7; i++) {
      await assertButtonMin56(hubTabs.nth(i), `${vpTag}-hub-tab-${i}`);
    }
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-7-tabs`);

    // Anti-drift on Hub header stage & ForestBridge stage
    const hubHeaderStage = hubDialog.locator('.qy-landscape-hub-header[data-3d-stage="true"]').first();
    await assertTouchSwipeAndWheelAntiDrift(
      page,
      hubHeaderStage,
      hubHeaderStage.locator('.qy-3d-diorama-plane').first(),
      `${vpTag}-hub-header-stage`
    );

    // Complete Forest Bridge Level 1 (bridge_shallow_stream) via interactive water cells + walk button
    await assertButtonMin56(hubDialog.getByTestId('forest-bridge-walk-btn'), `${vpTag}-bridge-walk`);
    await assertButtonMin56(hubDialog.getByTestId('forest-bridge-undo-btn'), `${vpTag}-bridge-undo`);
    await assertButtonMin56(hubDialog.getByTestId('forest-bridge-reset-btn'), `${vpTag}-bridge-reset`);

    await hubDialog.getByTestId('forest-bridge-cell-1-1').click();
    await hubDialog.getByTestId('forest-bridge-cell-2-1').click();
    await hubDialog.getByTestId('forest-bridge-cell-2-2').click();
    await hubDialog.getByTestId('forest-bridge-cell-1-3').click();
    await hubDialog.getByTestId('forest-bridge-walk-btn').click();
    await expect(hubDialog.getByTestId('forest-bridge-completed-banner')).toBeVisible({ timeout: 10000 });
    await hubClose.click();

    // 3b. block_builder via main-island quick entry + complete Level 1 (block_acorn_hut)
    const quickBuilder = page.getByTestId('island-quick-enter-block_builder');
    await assertButtonMin56(quickBuilder, `${vpTag}-quick-block_builder`);
    await quickBuilder.click();
    const builderGame = hubDialog.getByTestId('block-builder-game');
    await expect(builderGame).toBeVisible();
    await assertNoSub12pxFonts(builderGame, `${vpTag}-block-builder`);
    await assertButtonMin56(hubDialog.getByTestId('block-undo-btn'), `${vpTag}-block-undo`);
    await assertButtonMin56(hubDialog.getByTestId('block-reset-btn'), `${vpTag}-block-reset`);

    await hubDialog.getByTestId('block-piece-SQUARE_BASE').click();
    await hubDialog.getByTestId('block-slot-3-3').click();
    await hubDialog.getByTestId('block-piece-ARCH_DOOR').click();
    await hubDialog.getByTestId('block-slot-3-2').click();
    await hubDialog.getByTestId('block-piece-WINDOW_BLOCK').click();
    await hubDialog.getByTestId('block-slot-2-3').click();
    await hubDialog.getByTestId('block-piece-SQUARE_BASE').click();
    await hubDialog.getByTestId('block-slot-2-2').click();
    await hubDialog.getByTestId('block-piece-ROOF_TRIANGLE').click();
    await hubDialog.getByTestId('block-slot-1-2').click();
    await expect(hubDialog.getByTestId('block-completed-banner')).toBeVisible({ timeout: 5000 });
    await hubClose.click();

    // 3c. shape_mosaic via main-island quick entry + complete Level 1 (mosaic_sailboat)
    const quickMosaic = page.getByTestId('island-quick-enter-shape_mosaic');
    await assertButtonMin56(quickMosaic, `${vpTag}-quick-shape_mosaic`);
    await quickMosaic.click();
    const mosaicGame = hubDialog.getByTestId('shape-mosaic-game');
    await expect(mosaicGame).toBeVisible();
    await assertNoSub12pxFonts(mosaicGame, `${vpTag}-shape-mosaic`);
    await assertButtonMin56(hubDialog.getByTestId('mosaic-rotate-btn'), `${vpTag}-mosaic-rotate`);
    await assertButtonMin56(hubDialog.getByTestId('mosaic-undo-btn'), `${vpTag}-mosaic-undo`);
    await assertButtonMin56(hubDialog.getByTestId('mosaic-reset-btn'), `${vpTag}-mosaic-reset`);

    // sb_big_tri: 90 -> 0 (3 rotations) -> sail_top
    await hubDialog.getByTestId('mosaic-tray-piece-sb_big_tri').click();
    await hubDialog.getByTestId('mosaic-rotate-btn').click();
    await hubDialog.getByTestId('mosaic-rotate-btn').click();
    await hubDialog.getByTestId('mosaic-rotate-btn').click();
    await hubDialog.getByTestId('mosaic-slot-sail_top').click();

    // sb_small_tri: 180 -> 270 (1 rotation) -> sail_side
    await hubDialog.getByTestId('mosaic-tray-piece-sb_small_tri').click();
    await hubDialog.getByTestId('mosaic-rotate-btn').click();
    await hubDialog.getByTestId('mosaic-slot-sail_side').click();

    // sb_square: 0 -> hull_mid
    await hubDialog.getByTestId('mosaic-tray-piece-sb_square').click();
    await hubDialog.getByTestId('mosaic-slot-hull_mid').click();

    // sb_para: 0 -> 90 (1 rotation) -> hull_bow
    await hubDialog.getByTestId('mosaic-tray-piece-sb_para').click();
    await hubDialog.getByTestId('mosaic-rotate-btn').click();
    await hubDialog.getByTestId('mosaic-slot-hull_bow').click();

    await expect(hubDialog.getByTestId('mosaic-completed-banner')).toBeVisible({ timeout: 5000 });

    // 4. 7-Tab Hub switching back and forth across all 3 new spatial games
    await hubDialog.getByRole('button', { name: /小溪搭桥/ }).click();
    await expect(hubDialog.getByTestId('forest-bridge-game')).toBeVisible();
    await hubDialog.getByRole('button', { name: /积木对称/ }).click();
    await expect(hubDialog.getByTestId('block-builder-game')).toBeVisible();
    await hubDialog.getByRole('button', { name: /七巧星光/ }).click();
    await expect(hubDialog.getByTestId('shape-mosaic-game')).toBeVisible();
    await hubClose.click();

    // 5. Additional requested viewports via setViewportSize (360x800 in Mobile-360, 1024x1366 in Tablet-1024)
    if (testInfo.project.name === 'Mobile-360') {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.waitForTimeout(100);
      await assertZeroHorizontalOverflow(page, 'mobile-360x800-home');
      await runAnchoredExpansionSuite(page, 'mobile-360x800');
    } else if (testInfo.project.name === 'Tablet-1024') {
      await page.setViewportSize({ width: 1024, height: 1366 });
      await page.waitForTimeout(100);
      await assertZeroHorizontalOverflow(page, 'tablet-1024x1366-home');
      await runAnchoredExpansionSuite(page, 'tablet-1024x1366');
    }

    // 6. Reduced-motion suppression check across home, StoryGrove & new spatial games
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('island-home-root')).toHaveAttribute('data-reduced-motion', 'true');
    const reducedCard = page.locator('[data-3d-card="true"]').first();
    await expect(reducedCard).toHaveAttribute('data-reduced-motion', 'true');
    const rBox = (await reducedCard.boundingBox())!;
    await reducedCard.evaluate(
      (el, pos) => {
        el.dispatchEvent(
          new PointerEvent('pointermove', { bubbles: true, clientX: pos.x, clientY: pos.y, pointerType: 'mouse' })
        );
      },
      { x: rBox.x + rBox.width * 0.85, y: rBox.y + rBox.height * 0.15 }
    );
    expect(await reducedCard.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');

    await page.getByTestId('island-quick-enter-forest_bridge').click();
    await expect(hubDialog.getByTestId('forest-bridge-game')).toBeVisible();
    const reducedStage = hubDialog.locator('[data-3d-stage="true"]').first();
    await expect(reducedStage).toHaveAttribute('data-reduced-motion', 'true');
    expect(
      await reducedStage.locator('.qy-3d-diorama-plane').first().evaluate((el) => (el as HTMLElement).style.transform)
    ).toBe('');
    await hubClose.click();

    expect(consoleErrors, `${vpTag} console errors`).toEqual([]);
    expect(pageErrors, `${vpTag} page errors`).toEqual([]);
  });
});
