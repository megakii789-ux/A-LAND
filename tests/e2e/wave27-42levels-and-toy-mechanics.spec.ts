import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_ROOT = path.resolve(process.cwd(), 'test-results/wave27-visual');
const SCREENSHOT_PROJECTS = new Set(['Mobile-360', 'Tablet-768', 'Desktop-1440']);

async function assertZeroHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    scrollWidth,
    `${label} horizontal overflow (${scrollWidth} > ${clientWidth})`
  ).toBeLessThanOrEqual(clientWidth);
}

async function assertButtonMin56(locator: Locator, label: string) {
  await expect(locator, `${label} visible`).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, `${label} boundingBox`).not.toBeNull();
  expect(box!.width, `${label} width >= 56`).toBeGreaterThanOrEqual(55.5);
  expect(box!.height, `${label} height >= 56`).toBeGreaterThanOrEqual(55.5);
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

async function assertSingleRowLevelSelector(tabs: Locator, expectedCount: number, label: string) {
  await expect(tabs, `${label} tab count`).toHaveCount(expectedCount);
  const layout = await tabs.evaluateAll((els) => {
    const tops = els.map((el) => Math.round(el.getBoundingClientRect().top));
    const minTop = Math.min(...tops);
    const maxTop = Math.max(...tops);
    const parent = els[0]?.parentElement;
    const parentStyle = parent ? window.getComputedStyle(parent) : null;
    return {
      topSpread: maxTop - minTop,
      display: parentStyle?.display ?? '',
      flexWrap: parentStyle?.flexWrap ?? '',
    };
  });
  expect(layout.topSpread, `${label} single-row top spread <= 2px`).toBeLessThanOrEqual(2);
  if (layout.display === 'flex') {
    expect(layout.flexWrap, `${label} flexWrap nowrap`).toBe('nowrap');
  }
}

async function assertCompactStageTopIfPortrait(
  stage: Locator,
  vw: number,
  vh: number,
  label: string
) {
  await expect(stage, `${label} stage visible`).toBeVisible();
  if (vh > 520 && vw <= 430) {
    const box = await stage.boundingBox();
    expect(box, `${label} stage boundingBox`).not.toBeNull();
    expect(box!.y, `${label} compact portrait stage top y <= 360px`).toBeLessThanOrEqual(360);
  }
}

async function saveVisualShot(page: Page, projectName: string, fileName: string, label: string) {
  await assertZeroHorizontalOverflow(page, label);
  if (!SCREENSHOT_PROJECTS.has(projectName)) return;
  const dir = path.join(SHOT_ROOT, projectName.toLowerCase());
  fs.mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(dir, fileName), fullPage: false });
}

test.describe('Wave 27 42-Level Deepening & Physical Toy Mechanics E2E Gate', () => {
  test.setTimeout(180_000);

  test('All 7 games x 6 levels (42 levels), new toy mechanics, single-row selectors, >=56px hitboxes, >=12px fonts & 360/768/1440 screenshots', async ({
    page,
  }, testInfo) => {
    const vp = testInfo.project.use.viewport ?? { width: 1440, height: 900 };
    const vw = vp.width;
    const vh = vp.height;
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

    // Open InteractiveGamesHubModal (remains 7 top-level games)
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await expect(hubDialog).toBeVisible();
    await expect(hubDialog.locator('.qy-atlas-tabs button')).toHaveCount(7);

    // -----------------------------------------------------------------------
    // 1. ForestBridgeGame (Levels 1-6 + LILYPAD_SWITCH / REED_GATE / BELL_POST)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /小溪搭桥/ }).click();
    const bridgeGame = hubDialog.getByTestId('forest-bridge-game');
    await expect(bridgeGame).toBeVisible();
    await assertSingleRowLevelSelector(
      bridgeGame.locator('[data-testid^="forest-bridge-level-"]'),
      6,
      `${vpTag}-forest-bridge-tabs`
    );
    await assertCompactStageTopIfPortrait(
      bridgeGame.getByTestId('forest-bridge-3d-stage'),
      vw,
      vh,
      `${vpTag}-forest-bridge`
    );
    await assertNoSub12pxFonts(bridgeGame, `${vpTag}-forest-bridge`);

    // Switch freely to levels 4, 5, 6 and exercise LILYPAD_SWITCH + BELL_POST
    for (const lvlId of [
      'bridge_lilypad_switch',
      'bridge_bell_island',
      'bridge_twin_creek',
    ] as const) {
      const tab = bridgeGame.getByTestId(`forest-bridge-level-${lvlId}`);
      await tab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
      await assertButtonMin56(tab, `${vpTag}-bridge-tab-${lvlId}`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
    }

    await bridgeGame.getByTestId('forest-bridge-level-bridge_lilypad_switch').click();
    const switchBtn = bridgeGame.getByTestId('forest-bridge-switch-btn');
    await assertButtonMin56(switchBtn, `${vpTag}-bridge-switch-btn`);
    await switchBtn.click();
    await expect(bridgeGame.locator('[data-cell-kind="REED_GATE"]').first()).toHaveAttribute(
      'data-gate-open',
      'true'
    );
    await saveVisualShot(page, testInfo.project.name, '01-forest-bridge-level4.png', `${vpTag}-bridge`);

    await bridgeGame.getByTestId('forest-bridge-level-bridge_bell_island').click();
    const bellCell = bridgeGame.locator('[data-cell-kind="BELL_POST"]').first();
    await assertButtonMin56(bellCell, `${vpTag}-bridge-bell-cell`);
    await bellCell.click();

    // -----------------------------------------------------------------------
    // 2. BlockBuilderGame (Blueprints 1-6 + CHIMNEY_WARM/EAVE_BEAM + lantern toggle)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /积木对称/ }).click();
    const blockGame = hubDialog.getByTestId('block-builder-game');
    await expect(blockGame).toBeVisible();
    await assertSingleRowLevelSelector(
      blockGame.locator('[data-testid^="block-blueprint-"]'),
      6,
      `${vpTag}-block-builder-tabs`
    );
    await assertCompactStageTopIfPortrait(
      blockGame.getByTestId('block-builder-3d-stage'),
      vw,
      vh,
      `${vpTag}-block-builder`
    );
    await assertNoSub12pxFonts(blockGame, `${vpTag}-block-builder`);

    for (const bpId of [
      'block_chimney_cottage',
      'block_starlight_observatory',
      'block_lantern_pavilion',
    ] as const) {
      const tab = blockGame.getByTestId(`block-blueprint-${bpId}`);
      await tab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
      await assertButtonMin56(tab, `${vpTag}-block-tab-${bpId}`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
    }

    await blockGame.getByTestId('block-blueprint-block_chimney_cottage').click();
    await expect(blockGame.getByTestId('block-piece-CHIMNEY_WARM')).toBeVisible();
    await expect(blockGame.getByTestId('block-piece-EAVE_BEAM')).toBeVisible();
    const lanternToggle = blockGame.getByTestId('block-builder-lantern-toggle');
    await assertButtonMin56(lanternToggle, `${vpTag}-block-lantern-toggle`);
    await lanternToggle.click();
    await expect(blockGame.locator('[data-lantern-lit="true"]').first()).toBeVisible();
    await saveVisualShot(page, testInfo.project.name, '02-block-builder-lantern.png', `${vpTag}-block`);

    // -----------------------------------------------------------------------
    // 3. ShapeMosaicGame (Puzzles 1-6 + CCW button + alignment glow)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /七巧星光/ }).click();
    const mosaicGame = hubDialog.getByTestId('shape-mosaic-game');
    await expect(mosaicGame).toBeVisible();
    await assertSingleRowLevelSelector(
      mosaicGame.locator('[data-testid^="mosaic-puzzle-"]'),
      6,
      `${vpTag}-shape-mosaic-tabs`
    );
    await assertCompactStageTopIfPortrait(
      mosaicGame.getByTestId('shape-mosaic-3d-stage'),
      vw,
      vh,
      `${vpTag}-shape-mosaic`
    );
    await assertNoSub12pxFonts(mosaicGame, `${vpTag}-shape-mosaic`);

    for (const pzId of [
      'mosaic_forest_fox',
      'mosaic_harbor_lighthouse',
      'mosaic_starlight_rocket',
    ] as const) {
      const tab = mosaicGame.getByTestId(`mosaic-puzzle-${pzId}`);
      await tab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
      await assertButtonMin56(tab, `${vpTag}-mosaic-tab-${pzId}`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
    }

    const ccwBtn = mosaicGame.getByTestId('mosaic-rotate-ccw-btn');
    await assertButtonMin56(ccwBtn, `${vpTag}-mosaic-ccw-btn`);
    await assertButtonMin56(mosaicGame.getByTestId('mosaic-rotate-btn'), `${vpTag}-mosaic-cw-btn`);

    // Rotate CCW up to 4 times until an empty matching slot lights up with data-aligned-glow="true"
    for (let i = 0; i < 4; i++) {
      const glowCount = await mosaicGame.locator('[data-aligned-glow="true"]').count();
      if (glowCount > 0) break;
      await ccwBtn.click();
    }
    await expect(mosaicGame.locator('[data-aligned-glow="true"]').first()).toBeVisible();
    await saveVisualShot(page, testInfo.project.name, '03-shape-mosaic-aligned.png', `${vpTag}-mosaic`);

    // -----------------------------------------------------------------------
    // 4. CrayonDetectiveGame (Cases 1-6 + dual-mode trace magnifier toggle)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /蜡笔侦探/ }).click();
    const crayonStage = hubDialog.getByTestId('crayon-3d-stage');
    await assertCompactStageTopIfPortrait(crayonStage, vw, vh, `${vpTag}-crayon-detective`);
    await assertSingleRowLevelSelector(
      hubDialog.locator('[data-testid^="crayon-case-tab-"]'),
      6,
      `${vpTag}-crayon-case-tabs`
    );
    await assertNoSub12pxFonts(hubDialog, `${vpTag}-crayon-detective`);

    for (const caseId of [
      'case_music_tambourine_bell',
      'case_snack_berry_jam_print',
      'case_sandbox_dual_footprints',
    ] as const) {
      const tab = hubDialog.getByTestId(`crayon-case-tab-${caseId}`);
      await tab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
      await assertButtonMin56(tab, `${vpTag}-crayon-tab-${caseId}`);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
    }

    const lensModeToggle = hubDialog.getByTestId('detective-lens-mode-toggle');
    await assertButtonMin56(lensModeToggle, `${vpTag}-detective-lens-mode-toggle`);
    await lensModeToggle.click();
    await expect(lensModeToggle).toHaveAttribute('data-lens-mode', 'trace_glow');

    // Verify all 5 Case 6 hotspot clue pills have zero pairwise bounding-box overlap (even on 360px narrow screen)
    const case6Spots = crayonStage.locator('[data-testid^="scene-hotspot-"]');
    await expect(case6Spots).toHaveCount(5);
    const spotBoxes: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
    for (let i = 0; i < 5; i++) {
      const sp = case6Spots.nth(i);
      const id = (await sp.getAttribute('data-testid')) || `spot-${i}`;
      const b = await sp.boundingBox();
      expect(b, `${vpTag} ${id} boundingBox`).not.toBeNull();
      spotBoxes.push({ id, ...b! });
    }
    for (let i = 0; i < spotBoxes.length; i++) {
      for (let j = i + 1; j < spotBoxes.length; j++) {
        const a = spotBoxes[i];
        const b = spotBoxes[j];
        const xo = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
        const yo = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
        expect(
          xo * yo,
          `${vpTag} Case 6 hotspot overlap between ${a.id} and ${b.id}`
        ).toBeLessThanOrEqual(1);
      }
    }

    await saveVisualShot(page, testInfo.project.name, '04-crayon-detective-lens.png', `${vpTag}-crayon`);

    // -----------------------------------------------------------------------
    // 5. FriendAsksHomeGame (Scenarios 1-6 + boundary shield prop)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /朋友来做客/ }).click();
    const friendGame = hubDialog.getByTestId('friend-asks-home-game');
    await expect(friendGame).toBeVisible();
    await assertSingleRowLevelSelector(
      friendGame.locator('[data-testid^="friend-scenario-tab-"]'),
      6,
      `${vpTag}-friend-scenario-tabs`
    );
    await assertCompactStageTopIfPortrait(
      friendGame.getByTestId('friend-asks-3d-stage'),
      vw,
      vh,
      `${vpTag}-friend-asks`
    );
    await assertNoSub12pxFonts(friendGame, `${vpTag}-friend-asks`);

    const shieldProp = friendGame.getByTestId('friend-boundary-shield-prop');
    await assertButtonMin56(shieldProp, `${vpTag}-friend-shield-prop`);
    await shieldProp.click();
    await expect(friendGame.getByTestId('scenario1-expression-composer')).toBeVisible();
    await saveVisualShot(page, testInfo.project.name, '05-friend-asks-shield.png', `${vpTag}-friend`);

    // -----------------------------------------------------------------------
    // 6. ToyBoatNegotiationGame (Tasks 1-6 + waterwheel & lighthouse + isolation)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /玩具小船协商记/ }).click();
    const boatGame = hubDialog.getByTestId('toy-boat-negotiation-game');
    await expect(boatGame).toBeVisible();
    await assertSingleRowLevelSelector(
      boatGame.locator('[data-testid^="boat-task-tab-"]'),
      6,
      `${vpTag}-boat-task-tabs`
    );
    await assertCompactStageTopIfPortrait(
      boatGame.getByTestId('toy-boat-3d-stage'),
      vw,
      vh,
      `${vpTag}-toy-boat`
    );
    await assertNoSub12pxFonts(boatGame, `${vpTag}-toy-boat`);

    const waterwheelTab = boatGame.getByTestId('boat-task-tab-task_waterwheel_mill_coop');
    await waterwheelTab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
    await assertButtonMin56(waterwheelTab, `${vpTag}-boat-tab-waterwheel`);
    await waterwheelTab.click();

    const waterwheelToggle = boatGame.getByTestId('boat-waterwheel-toggle');
    await assertButtonMin56(waterwheelToggle, `${vpTag}-boat-waterwheel-toggle`);
    await waterwheelToggle.click();
    await expect(waterwheelToggle).toHaveAttribute('aria-pressed', 'true');

    const lighthouseTab = boatGame.getByTestId('boat-task-tab-task_twilight_lighthouse_escort');
    await lighthouseTab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
    await lighthouseTab.click();
    await expect(boatGame.getByTestId('boat-waterwheel-toggle')).toHaveAttribute('aria-pressed', 'false');

    const lighthouseToggle = boatGame.getByTestId('boat-lighthouse-toggle');
    await assertButtonMin56(lighthouseToggle, `${vpTag}-boat-lighthouse-toggle`);
    await lighthouseToggle.click();
    await expect(lighthouseToggle).toHaveAttribute('aria-pressed', 'true');
    await saveVisualShot(page, testInfo.project.name, '06-toy-boat-props.png', `${vpTag}-boat`);

    // -----------------------------------------------------------------------
    // 7. TransferScenariosModal (Scenarios 1-6 + origami clue flaps + reset)
    // -----------------------------------------------------------------------
    await hubDialog.getByRole('button', { name: /独立迁移挑战/ }).click();
    const transferDialog = page.getByRole('dialog', { name: '独立生活小情境' });
    const transferClose = page.getByRole('button', { name: '关闭情境' });
    await expect(transferDialog).toBeVisible();
    await assertSingleRowLevelSelector(
      transferDialog.locator('[data-testid^="transfer-scenario-tab-"]'),
      6,
      `${vpTag}-transfer-scenario-tabs`
    );
    await assertCompactStageTopIfPortrait(
      transferDialog.getByTestId('transfer-3d-stage'),
      vw,
      vh,
      `${vpTag}-transfer-lab`
    );
    await assertNoSub12pxFonts(transferDialog, `${vpTag}-transfer-lab`);

    const tab5 = transferDialog.getByTestId('transfer-scenario-tab-5');
    await tab5.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
    await assertButtonMin56(tab5, `${vpTag}-transfer-tab-5`);
    await tab5.click();

    const flap1 = transferDialog.getByTestId('transfer-clue-flap-1');
    const flap2 = transferDialog.getByTestId('transfer-clue-flap-2');
    await assertButtonMin56(flap1, `${vpTag}-transfer-flap-1`);
    await assertButtonMin56(flap2, `${vpTag}-transfer-flap-2`);
    await flap1.click();
    await expect(flap1).toHaveAttribute('aria-expanded', 'true');
    await saveVisualShot(page, testInfo.project.name, '07-transfer-lab-flaps.png', `${vpTag}-transfer`);

    const tab6 = transferDialog.getByTestId('transfer-scenario-tab-6');
    await tab6.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
    await tab6.click();
    await expect(transferDialog.getByTestId('transfer-clue-flap-1')).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    await transferClose.click();
    await hubClose.click();

    expect(consoleErrors, `${vpTag} console errors`).toEqual([]);
    expect(pageErrors, `${vpTag} page errors`).toEqual([]);
  });
});
