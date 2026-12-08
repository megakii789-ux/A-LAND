import { expect, test, type Page } from '@playwright/test';
import {
  PARENT_GATE_DIALOG_NAME,
  PARENT_PASSCODE_STORAGE_KEY,
  unlockParentGateIfVisible,
} from './helpers/parentGate';

// playwright.config.ts already supplies the six viewport projects. Two tests here
// intentionally produce 12 executions, rather than nesting another viewport loop.
const CONSENT = 'sunny_rain_island_v1_consent';
const STATE = 'sunny_rain_island_v1_state';
const PREFS = 'sunny_rain_island_v1_caregiver_prefs';
const WIND = 'sunny_rain_island_v1_wind_down_minutes';
const PACTS = 'sunny_rain_island_v1_offscreen_pacts';
const CHILD_METRICS = 'qingyu_experience_metrics_v1';
const PLAYTEST_METRICS = 'qingyu_experience_metrics_playtest_v1';
const PERSISTED_DATA_KEYS = [STATE, PREFS, WIND, PACTS, CHILD_METRICS, PLAYTEST_METRICS] as const;
const WIPE_KEYS = [CONSENT, PARENT_PASSCODE_STORAGE_KEY, STATE, PREFS, WIND, PACTS, CHILD_METRICS, PLAYTEST_METRICS] as const;
const gate = (page: Page) => page.getByRole('dialog', { name: PARENT_GATE_DIALOG_NAME });
const privacy = (page: Page) => page.getByRole('dialog', { name: '儿童与家庭隐私保护声明' });
const childHome = (page: Page) => page.getByTestId('v2-island-map-stage');
const openParent = (page: Page) => page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ });
const returnChild = (page: Page) => page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ });
const memory = (page: Page) => page.getByTestId('companion-session-memory');

async function readStorage(page: Page, key: string): Promise<string | null> {
  return page.evaluate(k => window.localStorage.getItem(k), key);
}

async function confirmParentEntry(page: Page) {
  await expect(gate(page)).toBeVisible();
  await unlockParentGateIfVisible(page);
}

async function unlockBreakerMedal(page: Page) {
  await childHome(page).waitFor({ state: 'visible' });
  await page.getByTestId('v2-map-landmark-btn-breaker').click();
  await page.getByTestId('breaker-pick-diff-blocks-broken').click();
  await page.getByTestId('breaker-step-tab-ze').click();
  await page.locator('[data-testid^="breaker-action-"]').first().click();
  await page.getByTestId('breaker-complete-btn').click();
  await expect(page.getByTestId('breaker-step-complete')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('breaker-step-complete')).toHaveCount(0);
  const toast = page.locator('.qy-medal-toast');
  await expect(toast).toBeVisible();
  return toast;
}

async function openParentPrivacy(page: Page) {
  // The dashboard's privacy entry is on the trends/insights tab, including at 360px.
  await page.getByRole('tab', { name: '趋势信号看板' }).click();
  await page.getByRole('button', { name: '查看隐私声明与本地管理' }).click();
  await expect(privacy(page)).toBeVisible();
}

async function closePrivacy(page: Page) {
  await privacy(page).getByRole('button', { name: '关闭隐私保护声明弹窗', exact: true }).click();
  await expect(privacy(page)).toHaveCount(0);
}

async function stampBreakerPact(page: Page) {
  await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
  const dialog = page.getByRole('dialog', { name: '晴雨印记徽章馆' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('z-index', '50');
  await dialog.getByTestId('medals-tab-pacts-btn').click();
  const stamp = dialog.getByTestId('pact-stamp-btn-medal-breaker-master');
  await expect(stamp).toHaveAttribute('aria-pressed', 'false');
  await stamp.click();
  await expect(stamp).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: '关闭徽章馆', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe('Wave 16 privacy, z-order and persistence (six viewport projects)', () => {
  test.setTimeout(120_000);
  test.use({ actionTimeout: 10_000 });

  test('1. real medal toast remains below 1-tap parent gate; direct pause & re-enable without nested gates; session stays confirmed', async ({ page }) => {
    await page.goto('/');
    await expect(childHome(page)).toBeVisible();
    const toast = await unlockBreakerMedal(page);
    const toastLayer = toast.locator('..');
    await expect(toastLayer).toHaveCSS('position', 'fixed');
    await expect(toastLayer).toHaveCSS('z-index', '40');
    const zToast = await toastLayer.evaluate(el => Number.parseInt(getComputedStyle(el).zIndex, 10));
    expect(zToast).toBeLessThanOrEqual(40);

    await openParent(page).click();
    await expect(gate(page)).toBeVisible();
    await expect(toast).toBeVisible();
    await expect(gate(page)).toHaveCSS('z-index', '50');
    const zGate = await gate(page).evaluate(el => Number.parseInt(getComputedStyle(el).zIndex, 10));
    expect(zGate).toBeGreaterThan(zToast);
    await confirmParentEntry(page);
    await expect(page.getByRole('tab')).toHaveCount(11);
    await returnChild(page).click();
    await expect(childHome(page)).toBeVisible();

    // Returning to Child Island auto-locks; re-entering prompts 1-input unlock (no confirm box) and shows clean dashboard change-passcode button
    await openParent(page).click();
    await expect(gate(page)).toBeVisible();
    await expect(gate(page).getByTestId('parent-gate-pin-confirm-input')).toHaveCount(0);
    await unlockParentGateIfVisible(page);
    await expect(page.getByRole('tab')).toHaveCount(11);
    await page.getByRole('tab', { name: '趋势信号看板' }).click();
    await expect(page.getByTestId('parent-change-passcode-btn')).toBeVisible();
    const hasOverflowOnInsights = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflowOnInsights).toBe(false);
    await returnChild(page).click();
    await expect(childHome(page)).toBeVisible();

    const privacyButton = page.getByRole('button', { name: /儿童与家庭隐私保护声明/ });
    if ((page.viewportSize()?.width ?? 0) < 390) {
      await expect(privacyButton).toBeHidden();
      return;
    }
    await expect(privacyButton).toBeVisible();
    await privacyButton.click();
    const modal = privacy(page);
    await expect(modal).toBeVisible();
    await expect(modal).toHaveCSS('z-index', '50');
    await expect(modal.getByTestId('privacy-save-local-status')).toContainText('已开启');
    const disable = modal.getByTestId('privacy-save-local-disable-btn');
    await expect(disable).toBeVisible();
    await disable.click();
    await expect(gate(page)).toHaveCount(0);
    await expect.poll(() => readStorage(page, CONSENT)).toBe('no');
    const enable = modal.getByTestId('privacy-save-local-enable-btn');
    await expect(enable).toBeVisible();
    await enable.click();
    await expect(gate(page)).toHaveCount(0);
    await expect(modal.getByTestId('privacy-save-local-disable-btn')).toBeVisible();
    await expect.poll(() => readStorage(page, CONSENT)).toBe('yes');
    await closePrivacy(page);
    await expect(childHome(page)).toBeVisible();
  });

  test('2. default-on persistence keeps parent choices and pact across reload; confirmed erase removes all seven keys and companion memory', async ({ page }) => {
    await page.goto('/');
    await expect(childHome(page)).toBeVisible();
    await page.evaluate(({ childKey, playtestKey }) => {
      const latestCompanionMemory = {
        gameId: 'crayon_detective', scenarioTitle: '铅笔线索', eventStage: 'COMPLETED_OBSERVED',
        childChoiceSummary: '查看了铅笔线索', companionReactionText: '我们一起看看线索。',
        updatedAt: '2026-12-02T00:00:00.000Z',
      };
      for (const [key, sessionScope] of [[childKey, 'CHILD_SESSION'], [playtestKey, 'PLAYTEST']]) {
        localStorage.setItem(key, JSON.stringify({ sessionScope, completedDetectiveCaseIds: ['case_pencil'], latestCompanionMemory, lastUpdatedAt: latestCompanionMemory.updatedAt }));
      }
    }, { childKey: CHILD_METRICS, playtestKey: PLAYTEST_METRICS });
    await page.reload();
    await expect(childHome(page)).toBeVisible();
    await expect(memory(page)).toContainText('查看了铅笔线索');
    const seeded = await readStorage(page, CHILD_METRICS);
    expect(seeded).not.toBeNull();
    expect(JSON.parse(seeded!)).toMatchObject({ completedDetectiveCaseIds: ['case_pencil'], latestCompanionMemory: { gameId: 'crayon_detective' } });
    await unlockBreakerMedal(page);
    await openParent(page).click();
    await confirmParentEntry(page);
    await expect(page.getByRole('tab')).toHaveCount(11);
    await openParentPrivacy(page);
    await expect(privacy(page).getByTestId('privacy-save-local-disable-btn')).toBeVisible();
    await expect(gate(page)).toHaveCount(0);
    await closePrivacy(page);

    await page.getByRole('tab', { name: /一致性清单/ }).click();
    await page.getByTestId('wind-down-opt-15').click();
    await expect(page.getByTestId('wind-down-opt-15')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('parent-consistency-item-1').click();
    await expect(page.getByTestId('parent-consistency-item-1')).toHaveAttribute('aria-pressed', 'false');
    await returnChild(page).click();
    await expect(childHome(page)).toBeVisible();
    await stampBreakerPact(page);
    for (const key of PERSISTED_DATA_KEYS) await expect.poll(() => readStorage(page, key), { message: `nonempty pre-wipe fixture: ${key}` }).not.toBeNull();
    expect(JSON.parse((await readStorage(page, PACTS))!)).toContain('medal-breaker-master');

    await page.reload();
    await expect(childHome(page)).toBeVisible();
    await expect(memory(page)).toBeVisible();
    expect(JSON.parse((await readStorage(page, PACTS))!)).toContain('medal-breaker-master');
    await openParent(page).click();
    await confirmParentEntry(page);
    await expect(page.getByRole('tab')).toHaveCount(11);
    await page.getByRole('tab', { name: /一致性清单/ }).click();
    await expect(page.getByTestId('wind-down-opt-15')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('parent-consistency-item-1')).toHaveAttribute('aria-pressed', 'false');

    await openParentPrivacy(page);
    const modal = privacy(page);
    await expect(modal.getByTestId('privacy-save-local-enable-btn')).toHaveCount(0);
    await expect(modal.getByTestId('privacy-save-local-disable-btn')).toBeVisible();
    await modal.getByTestId('privacy-clear-all-btn').click();
    await modal.getByTestId('privacy-clear-all-cancel-btn').click();
    await expect(modal.getByTestId('privacy-clear-all-confirm-btn')).toHaveCount(0);
    for (const key of PERSISTED_DATA_KEYS) expect(await readStorage(page, key), key).not.toBeNull();
    await modal.getByTestId('privacy-clear-all-btn').click();
    await modal.getByTestId('privacy-clear-all-confirm-btn').click();
    await expect(modal).toHaveCount(0);
    await expect(childHome(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: '趋势信号看板' })).toHaveCount(0);
    await expect(memory(page)).toHaveCount(0);
    for (const key of WIPE_KEYS) await expect.poll(() => readStorage(page, key), { message: `erased: ${key}` }).toBeNull();
    await page.reload();
    await expect(childHome(page)).toBeVisible();
    await expect(memory(page)).toHaveCount(0);
    for (const key of [PREFS, WIND, PACTS, CHILD_METRICS, PLAYTEST_METRICS]) {
      expect(await readStorage(page, key), key).toBeNull();
    }
    const postReloadState = await readStorage(page, STATE);
    if (postReloadState !== null) {
      expect(JSON.parse(postReloadState)).toMatchObject({
        completedLeaves: [],
        tonightAt: '尚未设置',
        daysToNextSwitch: null,
      });
    }
  });
});
