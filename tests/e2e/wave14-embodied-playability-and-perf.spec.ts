import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave14-visual');

async function assertZeroHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function settleAndShoot(page: Page, fileName: string) {
  // R-Wave13 §7.3 & D-Wave14: settle 220ms after modal/tab transitions before capturing PNG
  await page.waitForTimeout(220);
  await page.screenshot({ path: path.join(SHOT_DIR, fileName), fullPage: false });
}

type CtmSummary = {
  scene: string;
  checkedCount: number;
  minCssPx: number | null;
};

async function assertAllVisibleSvgTextAtLeast12CssPx(
  page: Page,
  contextLabel: string,
  ledger?: CtmSummary[],
  minExpectedTexts = 0
) {
  const vpWidth = page.viewportSize()?.width ?? 9999;
  if (vpWidth > 430) return;

  const evalResult = await page.evaluate(() => {
    const texts = Array.from(document.querySelectorAll('svg text'));
    let ctmNullCount = 0;
    const ctmNullLabels: string[] = [];
    const items = texts
      .map((el) => {
        const svgText = el as SVGTextElement;
        const label = (svgText.textContent || '').trim();
        if (!label) return null;
        const rect = svgText.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return null;
        const cs = window.getComputedStyle(svgText);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) {
          return null;
        }
        const computedFs = parseFloat(cs.fontSize || svgText.getAttribute('font-size') || '0');
        const ctm = typeof svgText.getScreenCTM === 'function' ? svgText.getScreenCTM() : null;
        if (!ctm) {
          ctmNullCount += 1;
          ctmNullLabels.push(label);
          return null;
        }
        const scaleY = Math.hypot(ctm.c, ctm.d);
        const rawCtmCssPx = scaleY * computedFs;
        return {
          label,
          computedFs,
          ctmCssPx: rawCtmCssPx,
        };
      })
      .filter((x): x is { label: string; computedFs: number; ctmCssPx: number } => x !== null);
    return { items, ctmNullCount, ctmNullLabels };
  });

  expect(
    evalResult.ctmNullCount,
    `[${contextLabel}] getScreenCTM() returned null for: ${evalResult.ctmNullLabels.join(', ')}`
  ).toBe(0);
  expect(
    evalResult.items.length,
    `[${contextLabel}] expected at least ${minExpectedTexts} visible SVG <text> nodes on ${vpWidth}px`
  ).toBeGreaterThanOrEqual(minExpectedTexts);

  let minCssPx: number | null = null;
  for (const item of evalResult.items) {
    if (minCssPx === null || item.ctmCssPx < minCssPx) {
      minCssPx = item.ctmCssPx;
    }
    expect(
      item.computedFs,
      `[${contextLabel}] SVG text "${item.label}" attr fontSize < 12`
    ).toBeGreaterThanOrEqual(12);
    expect(
      item.ctmCssPx,
      `[${contextLabel}] SVG text "${item.label}" unrounded CTM height ${item.ctmCssPx} < 12.0 CSS px on ${vpWidth}px`
    ).toBeGreaterThanOrEqual(12.0);
  }
  ledger?.push({
    scene: contextLabel,
    checkedCount: evalResult.items.length,
    minCssPx: minCssPx === null ? null : Number(minCssPx.toFixed(2)),
  });
}

async function assertMobileControlsMin56AndReadableFont(
  page: Page,
  contextLabel: string,
  testIds: ReadonlyArray<string>,
  sizeLedger?: Array<{ scene: string; testId: string; width: number; height: number; fontSize: number }>
) {
  const vpWidth = page.viewportSize()?.width ?? 9999;
  if (vpWidth > 430) return;

  for (const testId of testIds) {
    const loc = page.getByTestId(testId);
    await expect(loc, `[${contextLabel}] missing control ${testId}`).toBeVisible();
    const box = await loc.boundingBox();
    expect(box, `[${contextLabel}] ${testId} has no boundingBox`).not.toBeNull();
    expect(box!.width, `[${contextLabel}] ${testId} width ${box!.width} < 56`).toBeGreaterThanOrEqual(56);
    expect(box!.height, `[${contextLabel}] ${testId} height ${box!.height} < 56`).toBeGreaterThanOrEqual(56);
    const fs = await loc.evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize || '0'));
    expect(fs, `[${contextLabel}] ${testId} computed fontSize ${fs} < 12`).toBeGreaterThanOrEqual(12.0);
    sizeLedger?.push({
      scene: contextLabel,
      testId,
      width: Number(box!.width.toFixed(2)),
      height: Number(box!.height.toFixed(2)),
      fontSize: Number(fs.toFixed(2)),
    });
  }
}

async function confirmParentEntryIfPrompted(page: Page) {
  await unlockParentGateIfVisible(page);
}

test.describe('Wave 14 Embodied Playability, Storybook-v4 Props, 4-Companion Voice & Code-Splitting (6 Viewports)', () => {
  test.setTimeout(120_000);
  test.use({ actionTimeout: 8_000 });

  test('全岛 8 地标具身微玩具、6 故事叶可动舞台+红线安全盾、4 游戏新关卡与首屏分包实拍验收', async ({ page }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    const isDesktopShot = vpWidth === 1440;
    const isMobileShot = vpWidth === 390;

    if (isDesktopShot || isMobileShot) {
      fs.mkdirSync(SHOT_DIR, { recursive: true });
    }

    const requestedUrls: string[] = [];
    page.on('request', (req) => {
      requestedUrls.push(req.url());
    });
    const ctmLedger: CtmSummary[] = [];
    const bridgeBoxLedger: Array<{
      scene: string;
      testId: string;
      width: number;
      height: number;
      fontSize: number;
    }> = [];

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'HomeV2', ctmLedger, 0);

    // Cold-start perf & P1-03R isolation gate:
    // `/` must NOT eagerly fetch or preload tts-manifest AND must NOT expose production sound singletons/probes
    expect(requestedUrls.some((u) => u.includes('tts-manifest'))).toBe(false);
    const prodGlobals = await page.evaluate(() => ({
      hasEngine: '__QY_SOUND_ENGINE__' in window,
      hasProbe: '__QY_RUN_ISOLATED_SOUND_PROBE__' in window,
    }));
    expect(prodGlobals).toEqual({ hasEngine: false, hasProbe: false });

    // 1. Weather Station: Page 1 + Page 2 comfort prop bar + warm bloom note
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    const weatherDialog = page.getByRole('dialog', { name: '情绪天气站' });
    await expect(weatherDialog).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'WeatherStation-P1', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    await weatherDialog.getByRole('button', { name: '下一页 · 天气站' }).click();
    const comfortBar = page.getByTestId('weather-comfort-prop-bar');
    await expect(comfortBar).toBeVisible();
    await comfortBar.getByRole('button').first().click();
    await expect(page.getByTestId('weather-comfort-prop-note')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'WeatherStation-P2', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '01-weather-comfort-props.png');
    }
    await page.keyboard.press('Escape');
    await expect(weatherDialog).toHaveCount(0);

    // 2. Calm Corner: rainbow pinwheel blow toy + pebble balance stack
    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await expect(page.getByTestId('calm-pinwheel-toy')).toBeVisible();
    await page.getByTestId('calm-pinwheel-blow-btn').click();
    await expect(page.getByTestId('calm-pebble-balance-stack')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'CalmCorner', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '02-calm-pinwheel-toy.png');
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('calm-pinwheel-toy')).toHaveCount(0);

    // 3. Story Grove: all 6 interactive leaves (cup-size, toy-share, rain-weather, rain-play, not-my-fault, two-homes-rules) + redline `hitting-boundary`
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-rain-weather').click();
    await expect(page.getByTestId('story-leaf-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByTestId('story-interactive-svg-rain-weather')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'StoryGrove:rain-weather', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isMobileShot) {
      await settleAndShoot(page, '04-mobile-390-storygrove-rain-weather.png');
    } else if (isDesktopShot) {
      await settleAndShoot(page, '03-storygrove-rain-weather-svg.png');
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: '离开故事林' })).toHaveCount(0);

    // Visit cup-size, toy-share, rain-play for full 6-leaf unrounded SVG CTM coverage
    for (const openLeafId of ['cup-size', 'toy-share', 'rain-play'] as const) {
      await page.getByTestId('v2-map-landmark-btn-story').click();
      await page.getByTestId(`story-catalog-leaf-${openLeafId}`).click();
      await expect(page.getByTestId(`story-interactive-svg-${openLeafId}`)).toBeVisible();
      await assertAllVisibleSvgTextAtLeast12CssPx(page, `StoryGrove:${openLeafId}`, ctmLedger, 0);
      await assertZeroHorizontalOverflow(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: '离开故事林' })).toHaveCount(0);
    }

    // P0-01 Boundary leaf `not-my-fault` & `two-homes-rules`: ADULT_RESPONSIBILITY_CROSSING blocks classic doors / tradeoff entry
    for (const boundaryLeafId of ['not-my-fault', 'two-homes-rules'] as const) {
      await page.getByTestId('v2-map-landmark-btn-story').click();
      await page.getByTestId(`story-catalog-leaf-${boundaryLeafId}`).click();
      await expect(page.getByTestId(`story-interactive-svg-${boundaryLeafId}`)).toBeVisible();
      await expect(page.getByTestId('story-boundary-guard-pill')).toBeVisible();
      await expect(page.getByRole('button', { name: '三扇门卡片' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /分 · 看事实猜测/ })).toHaveCount(0);
      await assertAllVisibleSvgTextAtLeast12CssPx(page, `StoryGrove:${boundaryLeafId}`, ctmLedger, 0);
      await assertZeroHorizontalOverflow(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: '离开故事林' })).toHaveCount(0);
    }

    // Reopen Story Grove for redline leaf `hitting-boundary` -> non-tradeoff safety shield card, click offscreen exit & close via UI button
    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-hitting-boundary').click();
    await expect(page.getByTestId('story-redline-safety-shield-card')).toBeVisible();
    await expect(page.getByRole('button', { name: '三扇门卡片' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /分 · 看事实猜测/ })).toHaveCount(0);
    await page.getByTestId('story-redline-shield-trigger').click();
    await expect(page.getByTestId('story-redline-shield-active-note')).toBeVisible();
    await expect(page.getByTestId('story-redline-go-offscreen')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'StoryGrove:hitting-boundary', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '05-storygrove-redline-shield.png');
    }
    await page.getByTestId('story-redline-go-offscreen').click();
    await expect(page.getByText(/跨情境连连看/)).toHaveCount(0);
    await expect(page.getByText(/有时候打人很好/)).toHaveCount(0);
    await page.getByRole('button', { name: '完成本次探索，回小岛' }).click();
    await expect(page.getByRole('button', { name: '离开故事林' })).toHaveCount(0);

    // 4. Starlight Cabin: Starlight watering can -> dewdrops & bloom note
    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    const starlightDialog = page.getByRole('dialog', { name: '星光木屋' });
    await expect(starlightDialog).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'StarlightCabin-P1', ctmLedger, 2);
    await starlightDialog.getByRole('button', { name: '打开强项花园' }).click();
    const waterBtn = page.getByTestId('starlight-water-sprouts-btn');
    await expect(waterBtn).toBeVisible();
    await waterBtn.click();
    await expect(page.getByTestId('starlight-terrarium-dewdrops')).toBeVisible();
    await expect(page.getByTestId('starlight-watered-bloom-note')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'StarlightCabin-Garden', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '06-starlight-watering-sprouts.png');
    }
    await page.keyboard.press('Escape');
    await expect(starlightDialog).toHaveCount(0);

    // 5. Thought Detective Lab: Brass magnifier mist-clearing + all 4 tabs CTM checks
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    const detectiveDialog = page.getByRole('dialog', { name: '念头侦探社' });
    await expect(detectiveDialog).toBeVisible();
    const lensStage = page.getByTestId('detective-lens-focus-stage');
    await expect(lensStage).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'ThoughtDetectiveLab-Unrevealed', ctmLedger, 1);
    await page.getByTestId('detective-mist-bubble-window_sound').click();
    await expect(page.getByTestId('detective-lens-revealed-fact')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'ThoughtDetectiveLab-Revealed', ctmLedger, 1);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '07-detective-lens-focus.png');
    }
    for (const [tabAria, minTxt] of [
      ['三个分类盒子', 0],
      ['责任圈拼图', 0],
      ['退后一步4台阶', 4],
    ] as const) {
      await detectiveDialog.getByRole('button', { name: tabAria }).click();
      await assertAllVisibleSvgTextAtLeast12CssPx(
        page,
        `ThoughtDetectiveLab-${tabAria}`,
        ctmLedger,
        minTxt
      );
      await assertZeroHorizontalOverflow(page);
    }
    await page.keyboard.press('Escape');
    await expect(detectiveDialog).toHaveCount(0);

    // 6. Courage House: 3-posture dial + 3-floor house + interlocking blocks + foldable envelope CTM checks
    await page.getByTestId('v2-map-landmark-btn-courage').click();
    const courageDialog = page.getByRole('dialog', { name: '勇气小屋' });
    await expect(courageDialog).toBeVisible();
    await expect(page.getByTestId('courage-voice-posture-dial')).toBeVisible();
    await page.getByTestId('courage-posture-firm').click();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'CourageHouse-Dial', ctmLedger, 0);
    await courageDialog.getByRole('button', { name: '打开信息小房子' }).click();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'CourageHouse-Rooms', ctmLedger, 0);
    await courageDialog.getByRole('button', { name: '打开积木句拼接' }).click();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'CourageHouse-Blocks', ctmLedger, 0);
    await courageDialog.getByRole('button', { name: '打开不寄出的信心事抽屉' }).click();
    await expect(page.getByTestId('courage-paper-envelope-svg')).toHaveAttribute('data-folded', 'false');
    await page.getByTestId('courage-envelope-fold-btn').click();
    await expect(page.getByTestId('courage-paper-envelope-svg')).toHaveAttribute('data-folded', 'true');
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'CourageHouse-Envelope', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '08-courage-dial-and-envelope.png');
    }
    await page.keyboard.press('Escape');
    await expect(courageDialog).toHaveCount(0);

    // 7. Two Homes Bridge: Slice A (5 controls >=56x56 & >=12px) + Slice B + Slice C + pack tray + warm lantern + 0 raw 🦦
    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    const bridgeDialog = page.getByRole('dialog', { name: '双向小桥' });
    await expect(bridgeDialog).toBeVisible();
    expect(await page.locator('text=🦦').count()).toBe(0);
    await page.getByTestId('transition-slice-tab-SLICE_A_BIDIRECTIONAL_ATTACHMENT').click();
    await assertMobileControlsMin56AndReadableFont(
      page,
      'TwoHomesBridge-SliceA',
      [
        'svg-west-home-btn',
        'svg-west-star-btn',
        'svg-east-star-btn',
        'svg-east-home-btn',
        'bridge-warm-lantern-btn',
      ],
      bridgeBoxLedger
    );
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'TwoHomesBridge-SliceA', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);

    await page.getByTestId('transition-slice-tab-SLICE_B_LOYALTY_CONFLICT').click();
    await expect(page.getByTestId('slice-b-interactive-panel')).toBeVisible();
    await assertMobileControlsMin56AndReadableFont(
      page,
      'TwoHomesBridge-SliceB',
      ['svg-west-home-btn', 'svg-east-home-btn', 'slice-b-reset-sorting-btn'],
      bridgeBoxLedger
    );
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'TwoHomesBridge-SliceB', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);

    await page.getByTestId('transition-slice-tab-SLICE_C_SPECIFIC_FEAR_OR_CONCERN').click();
    await expect(page.getByTestId('slice-c-interactive-panel')).toBeVisible();
    await assertMobileControlsMin56AndReadableFont(
      page,
      'TwoHomesBridge-SliceC',
      ['svg-west-home-btn', 'svg-east-home-btn'],
      bridgeBoxLedger
    );
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'TwoHomesBridge-SliceC', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);

    await page.getByTestId('transition-slice-tab-SLICE_A_BIDIRECTIONAL_ATTACHMENT').click();
    const packTray = page.getByTestId('bridge-comfort-pack-tray');
    await expect(packTray).toBeVisible();
    await page.getByTestId('bridge-comfort-item-plush_doll').click();
    await page.getByTestId('bridge-warm-lantern-btn').click();
    await expect(packTray).toHaveAttribute('data-lantern-lit', 'true');
    if (isDesktopShot) {
      await settleAndShoot(page, '09-bridge-comfort-suitcase-lantern.png');
    }
    await page.keyboard.press('Escape');
    await expect(bridgeDialog).toHaveCount(0);

    // 8. Difficulty Breaker: crystal crack progress + glowing river stepping-stones hop stage
    await page.getByTestId('v2-map-landmark-btn-breaker').click();
    const breakerDialog = page.getByRole('dialog', { name: '大困难拆解台' });
    await expect(breakerDialog).toBeVisible();
    await breakerDialog.getByRole('button', { name: '下一页 · 大困难拆解台' }).click();
    await expect(page.getByTestId('breaker-crystal-crack-progress')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'DifficultyBreaker-P2-Fen', ctmLedger, 0);
    await page.getByTestId('breaker-step-tab-ze').click();
    await expect(page.getByTestId('breaker-river-hop-stage')).toBeVisible();
    await page.getByTestId('breaker-river-hop-btn').click();
    await page.getByTestId('breaker-river-hop-btn').click();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'DifficultyBreaker-ZeHop', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '10-breaker-river-hop.png');
    }
    await page.keyboard.press('Escape');
    await expect(breakerDialog).toHaveCount(0);

    // 9. Interactive Games Hub opens all 4 expanded games directly
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
    await expect(hubDialog).toBeVisible();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);

    // 9a. Crayon Detective: Full chronological voice event-log zero-spoiler proof on Case 2 -> 2-tap reveal -> Case 3 SVG CTM
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game1-CrayonDetective-Case1', ctmLedger, 0);
    await expect(page.getByTestId('crayon-case-selector')).toBeVisible();
    await page.evaluate(() => {
      const narrator = (window as unknown as {
        __speechNarrator?: { clearPlaybackHistory?: () => void };
      }).__speechNarrator;
      narrator?.clearPlaybackHistory?.();
    });
    await page.getByTestId('crayon-case-tab-case_watering_can_trail').click();
    await page.getByTestId('crayon-spotlight-toggle').click();
    await expect(page.getByTestId('crayon-spotlight-ring')).toBeVisible();

    // 0 线索选择初判 & 调查方向 -> 第1/2普通热点 -> Stage 4 & Stage 5（全过程不得出现“湿爪印/小乌龟/没有碰水壶”）
    await page.getByTestId('initial-hypothesis-hyp_water_turtle_crawl').click();
    await page.getByTestId('investigation-lead-lead_water_can_and_puddle').click();
    await page.getByTestId('scene-hotspot-hs_water_can_tipped').click();
    await page.getByTestId('scene-hotspot-hs_water_puddle_trail').click();
    await page.getByTestId('revise-hypothesis-hyp_water_deskmate').click();
    await page.getByTestId('next-action-act_water_blame_peer').click();

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const narrator = (window as unknown as {
            __speechNarrator?: {
              getPlaybackHistory?: () => Array<{ text?: string }>;
            };
          }).__speechNarrator;
          const history = narrator?.getPlaybackHistory?.() || [];
          return history.length;
        })
      )
      .toBeGreaterThanOrEqual(6);

    const preRevealState = await page.evaluate(() => {
      const narrator = (window as unknown as {
        __speechNarrator?: {
          getPlaybackHistory?: () => Array<{ text?: string }>;
          getNarrationSession?: () => { text?: string; sourceType?: string };
        };
      }).__speechNarrator;
      return {
        texts: (narrator?.getPlaybackHistory?.() || []).map((h) => h.text || ''),
        latestText: narrator?.getNarrationSession?.()?.text || '',
        sourceType: narrator?.getNarrationSession?.()?.sourceType || '',
      };
    });
    expect(preRevealState.sourceType).toBe('prebaked-mp3');
    expect(preRevealState.latestText).toContain('没有证据就责怪同桌');
    for (const spokenText of preRevealState.texts) {
      expect(spokenText).not.toContain('湿爪印');
      expect(spokenText).not.toContain('小乌龟');
      expect(spokenText).not.toContain('没有碰水壶');
    }
    expect(requestedUrls.some((u) => u.includes('tts-manifest'))).toBe(true);

    // 第 1 次点击拨开绿萝垂叶 -> 第 2 次点击取证 hs_water_turtle_tracks -> 选择小乌龟假说
    await page.getByTestId('scene-hotspot-hs_water_turtle_tracks').click();
    await page.getByTestId('scene-hotspot-hs_water_turtle_tracks').click();
    await page.getByTestId('revise-hypothesis-hyp_water_turtle_crawl').click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const narrator = (window as unknown as {
            __speechNarrator?: { getNarrationSession?: () => { text?: string; sourceType?: string } };
          }).__speechNarrator;
          return narrator?.getNarrationSession?.()?.text || '';
        })
      )
      .toContain('存在真实物证支持');
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const narrator = (window as unknown as {
            __speechNarrator?: { getNarrationSession?: () => { sourceType?: string } };
          }).__speechNarrator;
          return narrator?.getNarrationSession?.()?.sourceType || '';
        })
      )
      .toBe('prebaked-mp3');
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game1-CrayonDetective-Case2', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '11-crayon-case2-spotlight.png');
    }

    // 实机复核 Case 2 部分子集 {hs_water_turtle_tracks, hs_water_puddle_trail} -> Stage 5 不声称“还没查看绿萝叶/只发现了小乌龟湿爪印/歪倒的水壶”
    await page.getByTestId('crayon-case-tab-case_block_tower_breeze').click();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game1-CrayonDetective-Case3', ctmLedger, 0);
    await page.getByTestId('crayon-case-tab-case_watering_can_trail').click();
    await page.getByTestId('scene-hotspot-hs_water_turtle_tracks').click();
    await page.getByTestId('scene-hotspot-hs_water_turtle_tracks').click();
    await page.getByTestId('scene-hotspot-hs_water_puddle_trail').click();
    await page.getByTestId('next-action-act_water_blame_peer').click();
    const partialActionCardText = await page.getByTestId('detective-action-consequence').innerText();
    expect(partialActionCardText).not.toContain('还没查看绿萝叶');
    expect(partialActionCardText).not.toContain('只发现了小乌龟湿爪印');
    expect(partialActionCardText).not.toContain('歪倒的水壶');

    // 9b. Friend Asks Home: Scenario 6 `scenario_weekend_invite_two_homes` + comfort shield indicator
    await hubDialog.getByRole('button', { name: /朋友来做客/ }).click();
    await page.getByTestId('friend-scenario-tab-scenario_weekend_invite_two_homes').click();
    await expect(page.getByTestId('friend-comfort-shield-indicator')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game2-FriendAsksHome', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '12-friend-scenario6-comfort-shield.png');
    }

    // 9c. Toy Boat Negotiation: Task 3 `task_rain_canal_sluice_coop` + dual sluice levers reversible toggle + full denominator `全扩展 0/3 关`
    await hubDialog.getByRole('button', { name: /小船协商/ }).click();
    await expect(hubDialog.getByText(/全扩展\s*\d+\/3\s*关/)).toBeVisible();
    await page.getByTestId('boat-task-tab-task_rain_canal_sluice_coop').click();
    await expect(page.getByTestId('boat-dual-sluice-stage')).toBeVisible();
    await page.getByTestId('boat-sluice-lever-upstream').click();
    await page.getByTestId('boat-sluice-lever-downstream').click();
    await expect(page.getByTestId('boat-dual-sluice-sailing-badge')).toBeVisible();
    // Toggle downstream off -> sailing badge disappears; toggle back on -> restored
    await page.getByTestId('boat-sluice-lever-downstream').click();
    await expect(page.getByTestId('boat-dual-sluice-sailing-badge')).toHaveCount(0);
    await page.getByTestId('boat-sluice-lever-downstream').click();
    await expect(page.getByTestId('boat-dual-sluice-sailing-badge')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game3-ToyBoatNegotiation', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '13-boat-task3-dual-sluice.png');
    } else if (isMobileShot) {
      await settleAndShoot(page, '14-mobile-390-boat-dual-sluice.png');
    }

    // 9d. Transfer Lab Modal: Scenario 4 `绘本角撕破的一页` + rongrong_hedgehog.webp + 3-step foldable bar
    await hubDialog.getByRole('button', { name: /独立迁移/ }).click();
    await expect(page.getByTestId('transfer-foldable-steps-bar')).toBeVisible();
    await page.getByTestId('transfer-scenario-tab-4').click();
    await expect(page.getByTestId('transfer-scenario-cast-img')).toBeVisible();
    await assertAllVisibleSvgTextAtLeast12CssPx(page, 'Game4-TransferScenarios', ctmLedger, 0);
    await assertZeroHorizontalOverflow(page);
    if (isDesktopShot) {
      await settleAndShoot(page, '15-transfer-scenario4-torn-page.png');
    }
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('transfer-foldable-steps-bar')).toHaveCount(0);

    if (vpWidth === 360 || vpWidth === 390) {
      console.log('[WAVE14_CTM_LEDGER]', vpWidth, JSON.stringify(ctmLedger));
      console.log('[WAVE14_BRIDGE_BOXES]', vpWidth, JSON.stringify(bridgeBoxLedger));
    }

    await page.keyboard.press('Escape');
    await expect(hubDialog).toHaveCount(0);

    // 10. React.lazy ParentDashboard: mobile < 520px header contract + clean child-purity check
    const childBodyText = await page.locator('body').innerText();
    expect(childBodyText).not.toContain('PENDING_REVIEW');
    expect(childBodyText).not.toContain('ContentAuditRegistry');
    expect(childBodyText).not.toContain('Fail-Closed');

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
      await settleAndShoot(page, '16-parent-lazy-dashboard.png');
    }

    // 11. P1-03R Real Chromium OfflineAudioContext brickwall peak limiter proof via isolated QA probe (`/?qa=1`)
    await page.goto('/?qa=1');
    await page.waitForLoadState('networkidle');
    const audioProof = await page.evaluate(async () => {
      type ProbePlayer = {
        playWoodLatch: () => void;
        playWaterSplash: () => void;
        playPaperFold: () => void;
        playPinwheelSpin: () => void;
        playMagnifierChime: () => void;
        playLanternGlow: () => void;
      };
      const runProbe = (window as unknown as {
        __QY_RUN_ISOLATED_SOUND_PROBE__?: <T>(ctx: BaseAudioContext, fn: (p: ProbePlayer) => T) => T;
        __QY_SOUND_ENGINE__?: unknown;
      }).__QY_RUN_ISOLATED_SOUND_PROBE__;
      const hasLegacyEngine = '__QY_SOUND_ENGINE__' in window;
      if (!runProbe) {
        return { error: 'missing-isolated-probe', hasLegacyEngine, peaks: {} as Record<string, number> };
      }
      const OfflineCtx =
        window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
      const measurePeak = async (trigger: (p: ProbePlayer) => void) => {
        const offline = new OfflineCtx(2, 44100, 44100);
        runProbe(offline, trigger);
        const rendered = await offline.startRendering();
        let maxAbs = 0;
        for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
          const data = rendered.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            const abs = Math.abs(data[i]);
            if (abs > maxAbs) maxAbs = abs;
          }
        }
        return maxAbs;
      };
      const peaks: Record<string, number> = {
        woodLatch: await measurePeak((p) => p.playWoodLatch()),
        waterSplash: await measurePeak((p) => p.playWaterSplash()),
        paperFold: await measurePeak((p) => p.playPaperFold()),
        pinwheelSpin: await measurePeak((p) => p.playPinwheelSpin()),
        magnifierChime: await measurePeak((p) => p.playMagnifierChime()),
        lanternGlow: await measurePeak((p) => p.playLanternGlow()),
        sixStackedOverlap: await measurePeak((p) => {
          p.playWoodLatch();
          p.playWaterSplash();
          p.playPaperFold();
          p.playPinwheelSpin();
          p.playMagnifierChime();
          p.playLanternGlow();
        }),
      };
      return { error: null, hasLegacyEngine, peaks };
    });
    expect(audioProof.hasLegacyEngine).toBe(false);
    expect(audioProof.error).toBeNull();
    const neg6DbLinear = Math.pow(10, -6 / 20);
    for (const [label, peak] of Object.entries(audioProof.peaks)) {
      expect(peak, `${label} rendered silent`).toBeGreaterThan(0.001);
      expect(peak, `${label} peak ${peak} exceeded -6 dBFS (${neg6DbLinear})`).toBeLessThanOrEqual(neg6DbLinear);
    }
  });
});

test.describe('P1-04R-D cold weak-network TTS recovery', () => {
  test.use({ serviceWorkers: 'block', actionTimeout: 8_000 });

  test('P1-04R-D 弱网仅凭 /audio/tts/manifest.json 独立恢复至四伙伴预烘焙 MP3 真声', async ({ page }) => {
    let abortedRequests = 0;
    let chunkAborts = 0;
    let manifestJsonAttempts = 0;
    let manifestChunk200Count = 0;
    let manifestJson200Count = 0;

    page.on('response', (res) => {
      if (res.url().includes('tts-manifest') && res.status() === 200) {
        manifestChunk200Count += 1;
      }
      if (res.url().includes('/audio/tts/manifest.json') && res.status() === 200) {
        manifestJson200Count += 1;
      }
    });

    // tts-manifest*.js 全程保持阻断，迫使恢复严格依赖 /audio/tts/manifest.json
    await page.route('**/tts-manifest*.js', async (route) => {
      chunkAborts += 1;
      abortedRequests += 1;
      await route.abort('failed');
    });
    await page.route('**/audio/tts/manifest.json', async (route) => {
      manifestJsonAttempts += 1;
      if (manifestJsonAttempts === 1) {
        abortedRequests += 1;
        await route.abort('failed');
      } else {
        await route.continue();
      }
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // 第 1 次点击触发语音加载并遭遇弱网中断（chunk 与 manifest.json 均中断；页面保持可用不锁死）
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    const weatherDialog = page.getByRole('dialog', { name: '情绪天气站' });
    await expect(weatherDialog).toBeVisible();
    await weatherDialog.getByRole('button', { name: '朗读情绪天气站介绍' }).click();
    await expect.poll(() => abortedRequests).toBeGreaterThanOrEqual(2);
    await expect.poll(() => chunkAborts).toBeGreaterThanOrEqual(1);
    await expect.poll(() => manifestJsonAttempts).toBeGreaterThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect(weatherDialog).toHaveCount(0);

    // 不解除 tts-manifest*.js 阻断：第 2 次触发语音仅靠 /audio/tts/manifest.json 200 自动恢复为 prebaked-mp3
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    const detectiveDialogRetry = page.getByRole('dialog', { name: '念头侦探社' });
    await expect(detectiveDialogRetry).toBeVisible();
    await detectiveDialogRetry.getByRole('button', { name: '三个分类盒子' }).click();
    await detectiveDialogRetry.getByRole('button', { name: '朗读三个分类盒子说明' }).click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const narrator = (window as unknown as {
            __speechNarrator?: { getNarrationSession?: () => { sourceType?: string } };
          }).__speechNarrator;
          return narrator?.getNarrationSession?.()?.sourceType || '';
        })
      )
      .toBe('prebaked-mp3');
    expect(manifestChunk200Count).toBe(0);
    expect(manifestJson200Count).toBeGreaterThanOrEqual(1);
  });
});
