import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

const SHOT_ROOT = path.resolve(process.cwd(), 'test-results/wave25-visual');

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LabeledBox {
  label: string;
  box: Box;
}

function boxIntersectionArea(a: Box, b: Box): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

function assertNoPairwiseOverlap(items: LabeledBox[], scopeLabel: string) {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const area = boxIntersectionArea(items[i].box, items[j].box);
      expect(
        area,
        `${scopeLabel}: "${items[i].label}" overlaps "${items[j].label}" (area=${area.toFixed(1)}px²)`
      ).toBeLessThanOrEqual(1);
    }
  }
}

async function assertBoxNoOverlapWithList(
  target: LabeledBox,
  others: LabeledBox[],
  scopeLabel: string
) {
  for (const other of others) {
    const area = boxIntersectionArea(target.box, other.box);
    expect(
      area,
      `${scopeLabel}: "${target.label}" overlaps "${other.label}" (area=${area.toFixed(1)}px²)`
    ).toBeLessThanOrEqual(1);
  }
}

async function collectVisibleBoxes(
  locators: Array<{ label: string; locator: Locator }>
): Promise<LabeledBox[]> {
  const out: LabeledBox[] = [];
  for (const item of locators) {
    if ((await item.locator.count()) === 0) continue;
    const isVis = await item.locator.isVisible().catch(() => false);
    if (!isVis) continue;
    const box = await item.locator.boundingBox();
    if (box && box.width > 0 && box.height > 0) {
      out.push({ label: item.label, box });
    }
  }
  return out;
}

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
            if (
              style.display === 'none' ||
              style.visibility === 'hidden' ||
              rect.width === 0 ||
              rect.height === 0
            ) {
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

/**
 * Measures actual rendered line boxes of modal headings (h1, h2, h3) via Range.getClientRects()
 * and fails if any multi-line Chinese title wraps <= 1 CJK character onto its trailing line.
 */
async function assertNoOrphanCjkTitleWrap(page: Page, label: string) {
  const violations = await page.evaluate(() => {
    const cjkRe = /[\u4e00-\u9fff]/;
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
    const bad: Array<{ title: string; lineCount: number; lastLineText: string }> = [];

    for (const dialog of dialogs) {
      const headings = Array.from(dialog.querySelectorAll('h1, h2, h3'));
      for (const h of headings) {
        const style = window.getComputedStyle(h);
        const hRect = h.getBoundingClientRect();
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          hRect.width <= 0 ||
          hRect.height <= 0
        ) {
          continue;
        }
        const fullText = (h.textContent || '').trim();
        if (!cjkRe.test(fullText)) continue;

        const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
        const lineMap = new Map<number, string>();
        let node: Node | null;
        while ((node = walker.nextNode())) {
          const text = node.textContent || '';
          for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (!ch.trim()) continue;
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const rects = range.getClientRects();
            if (rects.length === 0) continue;
            const topKey = Math.round(rects[0].top / 4) * 4;
            const existingKey = Array.from(lineMap.keys()).find((k) => Math.abs(k - topKey) <= 4);
            const key = existingKey ?? topKey;
            lineMap.set(key, (lineMap.get(key) || '') + ch);
          }
        }

        const lines = Array.from(lineMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([, txt]) => txt);

        if (lines.length >= 2) {
          const lastLine = lines[lines.length - 1];
          const cjkChars = Array.from(lastLine).filter((ch) => cjkRe.test(ch));
          if (cjkChars.length <= 1) {
            bad.push({
              title: fullText,
              lineCount: lines.length,
              lastLineText: lastLine,
            });
          }
        }
      }
    }
    return bad;
  });

  expect(violations, `${label} 1-character orphan CJK modal title wrap`).toEqual([]);
}

async function settleVerifyAndShoot(page: Page, filePath: string, label: string) {
  await page.waitForTimeout(180);
  await assertZeroHorizontalOverflow(page, label);
  await assertAllVisibleImagesDecoded(page, label);
  await page.screenshot({ path: filePath, fullPage: false });
}

test.describe('Wave 25 Adventure 3D Diorama, Smart Coach & Multi-Viewport Pixel Calibration Gate', () => {
  test.setTimeout(150_000);

  test('All 6 viewports pass 0-overlap, above-the-fold 3D stages, unobstructed map, 0-orphan titles, SmartCoach interaction & 17-scene screenshots', async ({
    page,
  }, testInfo) => {
    const vpTag = testInfo.project.name.toLowerCase();
    const vpDir = path.join(SHOT_ROOT, vpTag);
    fs.mkdirSync(vpDir, { recursive: true });
    const vw = testInfo.project.use.viewport?.width ?? 1440;
    const vh = testInfo.project.use.viewport?.height ?? 900;
    const isMobile360 = testInfo.project.name === 'Mobile-360';
    const isMobileCompact = testInfo.project.name === 'Mobile-360' || testInfo.project.name === 'Mobile-390';
    const isDesktop1440 = testInfo.project.name === 'Desktop-1440';
    const isTabletOrDesktop = vw >= 768 && vh > 520;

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

    if (isMobile360) {
      const tablistBox = await page
        .locator('[role="tablist"][aria-label="选择小岛展示方式"]')
        .boundingBox();
      expect(tablistBox).not.toBeNull();
      expect(tablistBox!.y, 'Mobile-360 tablist y < 640').toBeLessThan(640);

      const mapStageTop = (await page.getByTestId('v2-island-map-stage').boundingBox())!.y;
      expect(mapStageTop, 'Mobile-360 island map top < 640').toBeLessThan(640);
    }

    // 1. IslandMapV2 zero boundingBox overlap + unobstructed Tablet/Desktop area check
    const landmarkIds = [
      'weather',
      'starlight',
      'detective',
      'bridge',
      'story',
      'courage',
      'breaker',
      'calm',
    ] as const;
    const ambientPropIds = [
      'prop-island-rainbow',
      'prop-island-windmill',
      'prop-island-lanterns',
    ] as const;

    const landmarkBoxes = await collectVisibleBoxes(
      landmarkIds.map((id) => ({
        label: `v2-map-landmark-item-${id}`,
        locator: page.getByTestId(`v2-map-landmark-item-${id}`),
      }))
    );
    expect(landmarkBoxes, `${vpTag} all 8 landmark tokens visible`).toHaveLength(8);

    const ambientPropBoxes = await collectVisibleBoxes(
      ambientPropIds.map((id) => ({
        label: `stage-ambient-prop-${id}`,
        locator: page.getByTestId(`stage-ambient-prop-${id}`),
      }))
    );
    expect(ambientPropBoxes, `${vpTag} all 3 ambient props visible`).toHaveLength(3);

    const extraMapBoxes = await collectVisibleBoxes([
      { label: 'v2-map-clue-bar', locator: page.getByTestId('v2-map-clue-bar') },
      {
        label: 'v2-stage-companion-display-only',
        locator: page.getByTestId('v2-stage-companion-display-only'),
      },
    ]);

    assertNoPairwiseOverlap(
      [...landmarkBoxes, ...ambientPropBoxes, ...extraMapBoxes],
      `${vpTag} IslandMapV2`
    );

    if (isTabletOrDesktop) {
      const stageBox = (await page.getByTestId('v2-island-map-stage').boundingBox())!;
      expect(stageBox).not.toBeNull();
      const stageArea = stageBox.width * stageBox.height;
      const occupiedArea = [...landmarkBoxes, ...ambientPropBoxes].reduce(
        (sum, item) => sum + item.box.width * item.box.height,
        0
      );
      const occupiedRatio = occupiedArea / stageArea;
      expect(
        occupiedRatio,
        `${vpTag} IslandMapV2 occupied ratio (${(occupiedRatio * 100).toFixed(1)}%) must be <= 42%`
      ).toBeLessThanOrEqual(0.42);
    }

    await settleVerifyAndShoot(page, path.join(vpDir, '01-home-map.png'), `${vpTag}-home-map`);

    // 2. Cards mode
    await page.getByTestId('v2-nav-mode-cards-btn').click();
    await expect(page.getByTestId('v2-landmark-cards-grid')).toBeVisible();
    await settleVerifyAndShoot(page, path.join(vpDir, '02-home-cards.png'), `${vpTag}-home-cards`);
    await page.getByTestId('v2-nav-mode-map-btn').click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // 3..10: All 8 Landmark Modals (unclipped close buttons + 0-orphan CJK titles on Mobile-360)
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    await expect(page.getByTestId('v2-weather-station-modal')).toBeVisible();
    const weatherClose = page.getByRole('button', { name: '关闭天气站' });
    await assertCloseButtonUnclipped(weatherClose, `${vpTag}-weather`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-weather`);
    await settleVerifyAndShoot(page, path.join(vpDir, '03-weather-station.png'), `${vpTag}-weather`);
    await weatherClose.click();

    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await expect(page.getByTestId('calm-breathing-sphere-touch')).toBeVisible();
    const calmClose = page.getByRole('button', { name: '关闭绿草平静角，返回主页' });
    await assertCloseButtonUnclipped(calmClose, `${vpTag}-calm`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-calm`);
    await settleVerifyAndShoot(page, path.join(vpDir, '04-calm-corner.png'), `${vpTag}-calm`);
    await calmClose.click();

    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    await expect(page.getByTestId('story-interactive-svg-rain-weather')).toBeVisible();
    const storyClose = page.getByRole('button', { name: '离开故事林' }).first();
    await assertCloseButtonUnclipped(storyClose, `${vpTag}-story-grove`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-story-grove`);
    await settleVerifyAndShoot(page, path.join(vpDir, '05-story-grove.png'), `${vpTag}-story-grove`);
    await storyClose.click();

    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    await expect(page.getByTestId('starlight-interactive-wheel')).toBeVisible();
    const starlightClose = page.getByRole('button', { name: '离开星光木屋' });
    await assertCloseButtonUnclipped(starlightClose, `${vpTag}-starlight`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-starlight`);
    await settleVerifyAndShoot(page, path.join(vpDir, '06-starlight-cabin.png'), `${vpTag}-starlight`);
    await starlightClose.click();

    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await expect(page.getByRole('button', { name: '选择工具：小天平' })).toBeVisible();
    const detectiveLabClose = page.getByRole('button', { name: '离开念头侦探社' });
    await assertCloseButtonUnclipped(detectiveLabClose, `${vpTag}-detective-lab`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-detective-lab`);
    await settleVerifyAndShoot(page, path.join(vpDir, '07-detective-lab.png'), `${vpTag}-detective-lab`);
    await detectiveLabClose.click();

    await page.getByTestId('v2-map-landmark-btn-courage').click();
    await page.getByRole('button', { name: '打开信息小房子' }).click();
    await expect(page.getByTestId('courage-interactive-house-svg')).toBeVisible();
    const courageClose = page.getByRole('button', { name: '离开勇气小屋' });
    await assertCloseButtonUnclipped(courageClose, `${vpTag}-courage`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-courage`);
    await settleVerifyAndShoot(page, path.join(vpDir, '08-courage-house.png'), `${vpTag}-courage`);
    await courageClose.click();

    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    await expect(page.getByTestId('two-homes-bridge-modal')).toBeVisible();
    const bridgeClose = page.getByRole('button', { name: '离开双向小桥' });
    await assertCloseButtonUnclipped(bridgeClose, `${vpTag}-bridge`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-bridge`);
    await settleVerifyAndShoot(page, path.join(vpDir, '09-two-homes-bridge.png'), `${vpTag}-bridge`);
    await bridgeClose.click();

    await page.getByRole('button', { name: /打开大困难拆解台/ }).first().click();
    await expect(page.getByTestId('difficulty-breaker-modal')).toBeVisible();
    const breakerClose = page.getByRole('button', { name: '关闭拆解台' });
    await assertCloseButtonUnclipped(breakerClose, `${vpTag}-breaker`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-breaker`);
    await settleVerifyAndShoot(page, path.join(vpDir, '10-difficulty-breaker.png'), `${vpTag}-breaker`);
    await breakerClose.click();

    // 11..14: InteractiveGamesHubModal + all 4 Adventure Games
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
    await expect(hubDialog).toBeVisible();
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await assertCloseButtonUnclipped(hubClose, `${vpTag}-games-hub`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-games-hub`);

    const hubHeader = hubDialog.locator('.qy-landscape-hub-header');
    await expect(hubHeader).toBeVisible();

    // 11. CrayonDetectiveGame
    await page.getByRole('tab', { name: /切换为足球与运动主题/ }).click();
    await expect(page.getByTestId('scene-env-sports')).toBeVisible();
    const crayonStage = page.getByTestId('crayon-3d-stage');
    await expect(crayonStage).toBeVisible();

    const hubHeaderBox1 = (await hubHeader.boundingBox())!;
    const crayonStageBox = (await crayonStage.boundingBox())!;
    const crayonControls = await collectVisibleBoxes([
      { label: 'crayon-3d-stage', locator: crayonStage },
      { label: 'crayon-spotlight-toggle', locator: page.getByTestId('crayon-spotlight-toggle') },
      { label: 'switch-case-1', locator: page.getByTestId('switch-case-1') },
    ]);
    await assertBoxNoOverlapWithList(
      { label: 'qy-landscape-hub-header', box: hubHeaderBox1 },
      crayonControls,
      `${vpTag}-game-detective`
    );
    if (isMobileCompact) {
      expect(crayonStageBox.y, `${vpTag} crayon-3d-stage top <= 360`).toBeLessThanOrEqual(360);
    }
    if (isDesktop1440) {
      expect(crayonStageBox.y, `${vpTag} crayon-3d-stage top <= 340`).toBeLessThanOrEqual(340);
    }

    const detectiveCoach = hubDialog.getByTestId('adventure-smart-coach');
    await expect(detectiveCoach).toBeVisible();
    await settleVerifyAndShoot(
      page,
      path.join(vpDir, '11-game-crayon-detective.png'),
      `${vpTag}-game-detective`
    );

    // Verify dynamic SmartCoach update in Detective
    const detBeforePulse = await detectiveCoach.getAttribute('data-pulse-target');
    const detBeforeText = await detectiveCoach.innerText();
    const detInitHyp = page.locator('[data-testid^="initial-hypothesis-"]').first();
    if ((await detInitHyp.count()) > 0 && (await detInitHyp.isVisible().catch(() => false))) {
      await detInitHyp.click();
    } else {
      await page.locator('[data-testid^="scene-hotspot-"]').first().click();
    }
    await expect
      .poll(async () => {
        const pulse = await detectiveCoach.getAttribute('data-pulse-target');
        const txt = await detectiveCoach.innerText();
        return pulse !== detBeforePulse || txt !== detBeforeText;
      })
      .toBe(true);

    // 12. FriendAsksHomeGame
    await page.getByRole('button', { name: /朋友来做客/ }).click();
    const friendStage = page.getByTestId('friend-asks-3d-stage');
    await expect(friendStage).toBeVisible();
    const hubHeaderBox2 = (await hubHeader.boundingBox())!;
    const friendStageBox = (await friendStage.boundingBox())!;
    const friendControls = await collectVisibleBoxes([
      { label: 'friend-asks-3d-stage', locator: friendStage },
      {
        label: 'friend-first-scenario-tab',
        locator: page.locator('[data-testid^="friend-scenario-tab-"]').first(),
      },
    ]);
    await assertBoxNoOverlapWithList(
      { label: 'qy-landscape-hub-header', box: hubHeaderBox2 },
      friendControls,
      `${vpTag}-game-friend`
    );
    if (isMobileCompact) {
      expect(friendStageBox.y, `${vpTag} friend-asks-3d-stage top <= 360`).toBeLessThanOrEqual(360);
    }
    if (isDesktop1440) {
      expect(friendStageBox.y, `${vpTag} friend-asks-3d-stage top <= 340`).toBeLessThanOrEqual(340);
    }

    const friendCoach = hubDialog.getByTestId('adventure-smart-coach');
    await expect(friendCoach).toBeVisible();
    await settleVerifyAndShoot(
      page,
      path.join(vpDir, '12-game-friend-asks.png'),
      `${vpTag}-game-friend`
    );

    // Verify dynamic SmartCoach update in FriendAsks
    const friendBeforePulse = await friendCoach.getAttribute('data-pulse-target');
    const friendBeforeText = await friendCoach.innerText();
    const applyComposedBtn = page.getByTestId('apply-composed-expression-btn');
    const firstDialogueOption = page.locator('[data-testid^="dialogue-option-"]').first();
    if ((await applyComposedBtn.count()) > 0 && (await applyComposedBtn.isVisible().catch(() => false))) {
      await applyComposedBtn.click();
    } else if ((await firstDialogueOption.count()) > 0) {
      await firstDialogueOption.click();
    } else {
      await page.getByTestId('pause-conversation-anytime-btn').click();
    }
    await expect
      .poll(async () => {
        const pulse = await friendCoach.getAttribute('data-pulse-target');
        const txt = await friendCoach.innerText();
        return pulse !== friendBeforePulse || txt !== friendBeforeText;
      })
      .toBe(true);

    // 13. ToyBoatNegotiationGame
    await page.getByRole('button', { name: /玩具小船协商记/ }).click();
    const boatStage = page.getByTestId('toy-boat-3d-stage');
    await expect(boatStage).toBeVisible();
    const hubHeaderBox3 = (await hubHeader.boundingBox())!;
    const boatStageBox = (await boatStage.boundingBox())!;
    const boatControls = await collectVisibleBoxes([
      { label: 'toy-boat-3d-stage', locator: boatStage },
      {
        label: 'boat-first-task-tab',
        locator: page.locator('[data-testid^="boat-task-tab-"]').first(),
      },
    ]);
    await assertBoxNoOverlapWithList(
      { label: 'qy-landscape-hub-header', box: hubHeaderBox3 },
      boatControls,
      `${vpTag}-game-boat`
    );
    if (isMobileCompact) {
      expect(boatStageBox.y, `${vpTag} toy-boat-3d-stage top <= 360`).toBeLessThanOrEqual(360);
    }
    if (isDesktop1440) {
      expect(boatStageBox.y, `${vpTag} toy-boat-3d-stage top <= 340`).toBeLessThanOrEqual(340);
    }

    const boatCoach = hubDialog.getByTestId('adventure-smart-coach');
    await expect(boatCoach).toBeVisible();
    await settleVerifyAndShoot(
      page,
      path.join(vpDir, '13-game-toy-boat.png'),
      `${vpTag}-game-boat`
    );

    // Verify dynamic SmartCoach update in ToyBoat
    const boatBeforePulse = await boatCoach.getAttribute('data-pulse-target');
    const boatBeforeText = await boatCoach.innerText();
    await page.locator('[data-testid^="predict-outcome-"]').first().click();
    await expect
      .poll(async () => {
        const pulse = await boatCoach.getAttribute('data-pulse-target');
        const txt = await boatCoach.innerText();
        return pulse !== boatBeforePulse || txt !== boatBeforeText;
      })
      .toBe(true);

    // 14. TransferScenariosModal
    await page.getByRole('button', { name: /独立迁移挑战/ }).click();
    const transferDialog = page.getByRole('dialog', { name: '独立生活小情境' });
    await expect(transferDialog).toBeVisible();
    const transferClose = page.getByRole('button', { name: '关闭情境' });
    await assertCloseButtonUnclipped(transferClose, `${vpTag}-game-transfer`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-game-transfer`);

    const transferStage = transferDialog.getByTestId('transfer-3d-stage');
    await expect(transferStage).toBeVisible();
    const transferStageBox = (await transferStage.boundingBox())!;
    if (isMobileCompact) {
      expect(transferStageBox.y, `${vpTag} transfer-3d-stage top <= 360`).toBeLessThanOrEqual(360);
    }
    if (isDesktop1440) {
      expect(transferStageBox.y, `${vpTag} transfer-3d-stage top <= 340`).toBeLessThanOrEqual(340);
    }

    const transferCoach = transferDialog.getByTestId('adventure-smart-coach');
    await expect(transferCoach).toBeVisible();
    await settleVerifyAndShoot(
      page,
      path.join(vpDir, '14-game-transfer.png'),
      `${vpTag}-game-transfer`
    );

    // Verify dynamic SmartCoach update in Transfer
    const transferBeforePulse = await transferCoach.getAttribute('data-pulse-target');
    await transferDialog.locator('[data-testid^="transfer-option-"]').first().click();
    await expect
      .poll(async () => transferCoach.getAttribute('data-pulse-target'))
      .not.toBe(transferBeforePulse);

    await transferClose.click();
    await hubClose.click();

    // 15. HugSupportEntry: Tab A vs Tab B vs close button zero overlap across all 6 viewports
    await page.locator('button[aria-label*="找大人抱抱"]').click();
    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    const hugClose = page.getByRole('button', { name: '暂时关闭窗口，回小岛自由玩' });
    await assertCloseButtonUnclipped(hugClose, `${vpTag}-hug`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-hug`);

    const hugHeaderBoxes = await collectVisibleBoxes([
      { label: 'hug-tab-a', locator: hugDialog.getByRole('button', { name: '入口A：我现在需要大人' }) },
      { label: 'hug-tab-b', locator: hugDialog.getByRole('button', { name: '入口B：我想告诉 Ta 我想 Ta 了' }) },
      { label: 'hug-close', locator: hugClose },
    ]);
    expect(hugHeaderBoxes, `${vpTag} HugSupportEntry header controls`).toHaveLength(3);
    assertNoPairwiseOverlap(hugHeaderBoxes, `${vpTag} HugSupportEntry`);

    await settleVerifyAndShoot(page, path.join(vpDir, '15-hug-support.png'), `${vpTag}-hug`);
    await hugClose.click();

    // 16. MedalsModal
    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    await expect(page.getByTestId('medal-3d-token-showcase')).toBeVisible();
    const medalsClose = page.getByRole('button', { name: '关闭徽章馆' });
    await assertCloseButtonUnclipped(medalsClose, `${vpTag}-medals`);
    if (isMobile360) await assertNoOrphanCjkTitleWrap(page, `${vpTag}-medals`);
    await settleVerifyAndShoot(page, path.join(vpDir, '16-medals-hall.png'), `${vpTag}-medals`);
    await medalsClose.click();

    // 17. ParentDashboard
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
});
