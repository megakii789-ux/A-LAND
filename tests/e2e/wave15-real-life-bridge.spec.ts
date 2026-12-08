import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave15-visual');

async function assertZeroHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function assertMin56Control(page: Page, testId: string) {
  const loc = page.getByTestId(testId);
  await expect(loc, `Expected visible control ${testId}`).toBeVisible();
  const box = await loc.boundingBox();
  expect(box, `Missing boundingBox for ${testId}`).not.toBeNull();
  expect(box!.width, `${testId} width < 56`).toBeGreaterThanOrEqual(56);
  expect(box!.height, `${testId} height < 56`).toBeGreaterThanOrEqual(56);
}

async function assertMobileSvgTextAtLeast12CssPx(page: Page, contextLabel: string) {
  const vpWidth = page.viewportSize()?.width ?? 9999;
  if (vpWidth > 430) return;

  const evalResult = await page.evaluate(() => {
    const texts = Array.from(document.querySelectorAll('svg text'));
    let ctmNullCount = 0;
    const violations: string[] = [];
    for (const el of texts) {
      const svgText = el as SVGTextElement;
      const label = (svgText.textContent || '').trim();
      if (!label) continue;
      const rect = svgText.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      const cs = window.getComputedStyle(svgText);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const computedFs = parseFloat(cs.fontSize || svgText.getAttribute('font-size') || '0');
      const ctm = typeof svgText.getScreenCTM === 'function' ? svgText.getScreenCTM() : null;
      if (!ctm) {
        ctmNullCount += 1;
        continue;
      }
      const scaleY = Math.hypot(ctm.c, ctm.d);
      const rawCssPx = scaleY * computedFs;
      if (computedFs < 12 || rawCssPx < 12.0) {
        violations.push(`${label}:fs=${computedFs},ctm=${rawCssPx.toFixed(2)}`);
      }
    }
    return { ctmNullCount, violations };
  });

  expect(evalResult.ctmNullCount, `[${contextLabel}] SVG getScreenCTM() null`).toBe(0);
  expect(evalResult.violations, `[${contextLabel}] SVG text < 12 CSS px`).toEqual([]);
}

async function settleAndShoot(page: Page, fileName: string) {
  await page.waitForTimeout(220);
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, fileName), fullPage: false });
}

async function confirmParentEntryIfPrompted(page: Page) {
  await unlockParentGateIfVisible(page);
}

test.describe('Wave 15 Real-Life Bridge, Gentle Wind-Down & Caregiver Pilot Gate (6 Viewports)', () => {
  test.setTimeout(120_000);
  test.use({ actionTimeout: 10_000 });

  test('1. T-049 地标记忆回响、零「伴伴」徽章馆与现实小约定贴纸手账 6 视口实测', async ({ page }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    await page.goto('/');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    await assertMobileSvgTextAtLeast12CssPx(page, 'Wave15-Home');

    // Game count fix: all 4 game groups open by default and never "3 个互动小游戏"
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).toContain('现在有 4 个小剧场可以玩');
    expect(bodyText).toContain('《彩色蜡笔侦探》');
    expect(bodyText).toContain('《朋友来做客》');
    expect(bodyText).toContain('《玩具小船协商记》');
    expect(bodyText).toContain('《独立迁移挑战》');
    expect(bodyText).not.toContain('3 个互动小游戏');

    // Detective Landmark -> CompanionBanner session memory echo (memory-only, 0 localStorage leakage)
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    const detectiveDialog = page.getByRole('dialog', { name: '念头侦探社' });
    await expect(detectiveDialog).toBeVisible();
    await assertMin56Control(page, 'detective-mist-bubble-window_sound');
    await page.getByTestId('detective-mist-bubble-window_sound').click();
    await page.keyboard.press('Escape');
    await expect(detectiveDialog).toHaveCount(0);

    const echoBanner = page.getByTestId('companion-session-memory');
    await expect(echoBanner).toBeVisible();
    await expect(echoBanner).toContainText('在侦探社拨开了窗边响声的迷雾');
    await expect(page.getByTestId('companion-greeting-text')).toContainText('松树枝');

    const storageDump = await page.evaluate(() => JSON.stringify(window.localStorage));
    expect(storageDump).not.toContain('松树枝');
    expect(storageDump).not.toContain('窗边响声');

    // MedalsModal: 0 "伴伴", honest empty pacts deck before unlock
    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    const medalsDialog = page.getByRole('dialog', { name: '晴雨印记徽章馆' });
    await expect(medalsDialog).toBeVisible();
    expect(await medalsDialog.innerText()).not.toContain('伴伴');

    await assertMin56Control(page, 'medals-tab-wall-btn');
    await assertMin56Control(page, 'medals-tab-pacts-btn');
    await page.getByTestId('medals-tab-pacts-btn').click();
    await expect(page.getByTestId('medals-offscreen-pact-deck')).toBeVisible();
    await expect(page.getByTestId('medals-pacts-empty')).toBeVisible();
    await assertZeroHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(medalsDialog).toHaveCount(0);

    // Unlock real activity medals via Difficulty Breaker and stamp its offscreen pact
    await page.getByTestId('v2-map-landmark-btn-breaker').click();
    await page.getByTestId('breaker-pick-diff-blocks-broken').click();
    await page.getByTestId('breaker-step-tab-ze').click();
    await page.locator('[data-testid^="breaker-action-"]').first().click();
    await page.getByTestId('breaker-complete-btn').click();
    await expect(page.getByTestId('breaker-step-complete')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('breaker-step-complete')).toHaveCount(0);

    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    await expect(medalsDialog).toBeVisible();
    await page.getByTestId('medals-tab-pacts-btn').click();
    const stampBtnId = 'pact-stamp-btn-medal-breaker-master';
    await assertMin56Control(page, stampBtnId);
    const stampBtn = page.getByTestId(stampBtnId);
    await stampBtn.click();
    await expect(stampBtn).toHaveAttribute('aria-pressed', 'true');
    await assertZeroHorizontalOverflow(page);

    // With default-on local persistence, stamping persists locally in offscreen pacts
    const afterStampStorage = await page.evaluate(() => ({
      pacts: window.localStorage.getItem('sunny_rain_island_v1_offscreen_pacts'),
    }));
    expect(afterStampStorage.pacts).not.toBeNull();
    expect(JSON.parse(afterStampStorage.pacts!)).toContain('medal-breaker-master');

    if (vpWidth === 1440) {
      await settleAndShoot(page, '01-desktop-medals-pact-deck.png');
    } else if (vpWidth === 390) {
      await settleAndShoot(page, '04-mobile-390-medals-pact-deck.png');
    }
  });

  test('2. T-050 温柔收心护眼小夜灯：20 分钟触发、零倒计时数字、真声 HTTP MP3 命中、顺延 5 分钟与直达平静角', async ({
    page,
  }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    await page.clock.install();
    await page.goto('/');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    const lantern = page.getByTestId('gentle-wind-down-lantern');
    await page.clock.runFor(19 * 60 * 1000);
    await expect(lantern).toHaveCount(0);

    await page.clock.runFor(65 * 1000);
    await expect(lantern).toBeVisible();
    await expect(lantern).toHaveAttribute('role', 'region');

    // Zero countdown digits allowed anywhere inside the lantern card
    const lanternText = await lantern.innerText();
    expect(lanternText).not.toMatch(/\d/);

    await assertMin56Control(page, 'wind-down-speak-btn');
    await assertMin56Control(page, 'wind-down-rest-btn');
    await assertMin56Control(page, 'wind-down-snooze-btn');
    await assertZeroHorizontalOverflow(page);

    if (vpWidth === 1440) {
      await settleAndShoot(page, '02-desktop-wind-down-lantern.png');
    } else if (vpWidth === 390) {
      await settleAndShoot(page, '05-mobile-390-wind-down-lantern.png');
    }

    // Real prebaked Neural TTS MP3 network delivery (zero WebSpeech fallback)
    const mp3ResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/audio/tts/playful-buddy-') && res.url().endsWith('.mp3')
    );
    await page.getByTestId('wind-down-speak-btn').click();
    const mp3Res = await mp3ResponsePromise;
    expect([200, 206]).toContain(mp3Res.status());
    expect((mp3Res.headers()['content-type'] || '').toLowerCase()).toContain('audio');

    // Snooze +5m
    await page.getByTestId('wind-down-snooze-btn').click();
    await expect(lantern).toHaveCount(0);
    await page.clock.runFor(5 * 60 * 1000 + 500);
    await expect(lantern).toBeVisible();

    // Rest button jumps cleanly to CalmDownCornerModal
    await page.getByTestId('wind-down-rest-btn').click();
    await expect(page.getByTestId('calm-pinwheel-toy')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('calm-pinwheel-toy')).toHaveCount(0);
  });

  test('3. T-051 家长端 11 Tab 视口防回归、四档 (off/30/20/15) 真实跨端联动与亲子接力卡', async ({
    page,
  }) => {
    const vpWidth = page.viewportSize()?.width ?? 0;
    await page.clock.install();
    await page.goto('/');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // Record a child detective echo (private landmark action) AND unlock real breaker medals (relay-safe fact)
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await page.getByTestId('detective-mist-bubble-window_sound').click();
    await page.keyboard.press('Escape');
    await page.getByTestId('v2-map-landmark-btn-breaker').click();
    await page.getByTestId('breaker-pick-diff-blocks-broken').click();
    await page.getByTestId('breaker-step-tab-ze').click();
    await page.locator('[data-testid^="breaker-action-"]').first().click();
    await page.getByTestId('breaker-complete-btn').click();
    await expect(page.getByTestId('breaker-step-complete')).toBeVisible();
    await page.keyboard.press('Escape');

    const toastClose = page.locator('.qy-medal-toast').getByRole('button', { name: '关闭提示' });
    if (await toastClose.isVisible()) {
      await toastClose.click();
    }
    await expect(page.locator('.qy-medal-toast')).toHaveCount(0);

    // Confirm 1-tap parent entry
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);

    const tabs = page.locator('[role="tab"]');
    await expect(tabs).toHaveCount(11);
    const activePanel = page.locator('[role="tabpanel"]').first();
    await expect(activePanel).toBeVisible();
    if (vpWidth <= 430) {
      const panelBox = await activePanel.boundingBox();
      expect(panelBox).not.toBeNull();
      expect(panelBox!.y).toBeLessThan(520);
    }
    await assertZeroHorizontalOverflow(page);

    // Offscreen relay card shows unlocked breaker action without leaking private child detective mist
    const relayCard = page.getByTestId('parent-offscreen-relay-card');
    await expect(relayCard).toBeVisible();
    const relayText = await relayCard.innerText();
    expect(relayText).toContain('找一块家里的小积木');
    expect(relayText).not.toContain('松树枝');
    expect(relayText).not.toContain('窗边响声');

    const selector = page.getByTestId('parent-wind-down-selector');
    await expect(selector).toBeVisible();
    const lantern = page.getByTestId('gentle-wind-down-lantern');

    // (a) Real Parent UI 'off' -> Child Island stays silent even after 35 minutes
    await page.getByTestId('wind-down-opt-off').click();
    await expect(page.getByTestId('wind-down-opt-off')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await page.clock.runFor(35 * 60 * 1000);
    await expect(lantern).toHaveCount(0);

    // (b) Real Parent UI '30' -> Child Island hidden at 29m, lights up at 31m
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    await page.getByTestId('wind-down-opt-30').click();
    await expect(page.getByTestId('wind-down-opt-30')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await page.clock.runFor(29 * 60 * 1000);
    await expect(lantern).toHaveCount(0);
    await page.clock.runFor(2 * 60 * 1000);
    await expect(lantern).toBeVisible();

    // (c) Real Parent UI '20' -> Child Island hidden at 19m, lights up at 21m
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    await page.getByTestId('wind-down-opt-20').click();
    await expect(page.getByTestId('wind-down-opt-20')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await page.clock.runFor(19 * 60 * 1000);
    await expect(lantern).toHaveCount(0);
    await page.clock.runFor(2 * 60 * 1000);
    await expect(lantern).toBeVisible();

    // (d) Real Parent UI '15' -> consistency tab + local persistence + Child Island 14m hidden / 16m lit
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    const opt15 = page.getByTestId('wind-down-opt-15');
    await opt15.click();
    await expect(opt15).toHaveAttribute('aria-pressed', 'true');

    if (vpWidth === 1440) {
      await settleAndShoot(page, '03-desktop-parent-relay-winddown.png');
    } else if (vpWidth === 390) {
      await settleAndShoot(page, '06-mobile-390-parent-relay-winddown.png');
    }

    await page.getByRole('tab', { name: /一致性清单/ }).click();
    await expect(page.getByTestId('parent-wind-down-selector')).toBeVisible();
    await expect(page.getByTestId('wind-down-opt-15')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('parent-consistency-item-1').click();
    await expect(page.getByTestId('parent-consistency-item-1')).toHaveAttribute('aria-pressed', 'false');
    await assertZeroHorizontalOverflow(page);

    const lsState = await page.evaluate(() => ({
      prefs: window.localStorage.getItem('sunny_rain_island_v1_caregiver_prefs'),
      windDown: window.localStorage.getItem('sunny_rain_island_v1_wind_down_minutes'),
    }));
    expect(lsState.windDown).toBe('15');
    expect(lsState.prefs).not.toBeNull();

    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await page.clock.runFor(14 * 60 * 1000);
    await expect(lantern).toHaveCount(0);
    await page.clock.runFor(2 * 60 * 1000);
    await expect(lantern).toBeVisible();
  });

  test('4. 真实 UI 撤回本地许可（零注入）联动清零地标回响、贴纸印章与家长端设置 6 视口实测', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // 1) Create child echo + stamp an offscreen pact
    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await page.getByTestId('detective-mist-bubble-window_sound').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('companion-session-memory')).toBeVisible();

    await page.getByTestId('v2-map-landmark-btn-breaker').click();
    await page.getByTestId('breaker-pick-diff-blocks-broken').click();
    await page.getByTestId('breaker-step-tab-ze').click();
    await page.locator('[data-testid^="breaker-action-"]').first().click();
    await page.getByTestId('breaker-complete-btn').click();
    await expect(page.getByTestId('breaker-step-complete')).toBeVisible();
    await page.keyboard.press('Escape');

    const toastClose = page.locator('.qy-medal-toast').getByRole('button', { name: '关闭提示' });
    if (await toastClose.isVisible()) {
      await toastClose.click();
    }
    await expect(page.locator('.qy-medal-toast')).toHaveCount(0);

    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    const medalsDialog = page.getByRole('dialog', { name: '晴雨印记徽章馆' });
    await expect(medalsDialog).toBeVisible();
    await page.getByTestId('medals-tab-pacts-btn').click();
    const stampBtn = page.getByTestId('pact-stamp-btn-medal-breaker-master');
    await stampBtn.click();
    await expect(stampBtn).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(medalsDialog).toHaveCount(0);

    // 2) Change Parent Dashboard wind-down setting to '15' and uncheck consistency item 1
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    await page.getByTestId('wind-down-opt-15').click();
    await expect(page.getByTestId('wind-down-opt-15')).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('tab', { name: /一致性清单/ }).click();
    await page.getByTestId('parent-consistency-item-1').click();
    await expect(page.getByTestId('parent-consistency-item-1')).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // 3) Trigger real UI revocation inside PersonalizationSettingsModal (default-on -> pause & wipe all caregiver/child keys)
    await page.getByRole('button', { name: '打开小岛偏好与无障碍设置' }).click();
    const settingsDialog = page.getByRole('dialog', { name: '儿童受控个性化偏好设置' });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole('tab', { name: /隐私与重置/ }).click();

    await expect(settingsDialog.getByRole('button', { name: '撤回本地保存许可' })).toBeVisible();
    await settingsDialog.getByRole('button', { name: '撤回本地保存许可' }).click();
    await expect(settingsDialog.getByRole('button', { name: '重新启用本地存储' })).toBeVisible();
    await settingsDialog.getByRole('button', { name: '完成偏好设置并返回小岛' }).click();
    await expect(settingsDialog).toHaveCount(0);

    // 4) Verify all storage keys & cross-module session state are reset (consent paused as 'no')
    const wipedStorage = await page.evaluate(() => ({
      personalization: window.localStorage.getItem('aland_child_personalization_v1'),
      consent: window.localStorage.getItem('sunny_rain_island_v1_consent'),
      prefs: window.localStorage.getItem('sunny_rain_island_v1_caregiver_prefs'),
      windDown: window.localStorage.getItem('sunny_rain_island_v1_wind_down_minutes'),
      pacts: window.localStorage.getItem('sunny_rain_island_v1_offscreen_pacts'),
      parentMedals: window.localStorage.getItem('parent_medals_milestones'),
    }));
    expect(wipedStorage).toEqual({
      personalization: null,
      consent: 'no',
      prefs: null,
      windDown: null,
      pacts: null,
      parentMedals: null,
    });

    await expect(page.getByTestId('companion-session-memory')).toHaveCount(0);

    await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
    await expect(medalsDialog).toBeVisible();
    await page.getByTestId('medals-tab-pacts-btn').click();
    await expect(page.getByTestId('pact-stamp-btn-medal-breaker-master')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await expect(medalsDialog).toHaveCount(0);

    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await confirmParentEntryIfPrompted(page);
    await expect(page.getByTestId('wind-down-opt-20')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('wind-down-opt-15')).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('tab', { name: /一致性清单/ }).click();
    await expect(page.getByTestId('parent-consistency-item-1')).toHaveAttribute('aria-pressed', 'true');
    await assertZeroHorizontalOverflow(page);
  });
});
