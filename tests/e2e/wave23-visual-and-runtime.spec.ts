import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

const TARGET_VIEWPORTS = new Set(['Mobile-390', 'Tablet-768', 'Desktop-1440']);
const SHOT_DIR = path.resolve(process.cwd(), 'test-results/wave23-visual');

async function assertZeroHorizontalOverflow(page: Page, contextLabel: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${contextLabel} horizontal overflow`).toBeLessThanOrEqual(clientWidth);
}

async function assertAllVisibleImagesDecoded(page: Page, contextLabel: string) {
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
      { message: `${contextLabel} pending visible images` }
    )
    .toEqual([]);
}

async function assertCloseButtonUnclipped(
  closeBtn: ReturnType<Page['getByRole']>,
  contextLabel: string
) {
  await expect(closeBtn, `${contextLabel} close button visible`).toBeVisible();
  const box = await closeBtn.boundingBox();
  expect(box, `${contextLabel} close button boundingBox`).not.toBeNull();
  expect(box!.y, `${contextLabel} close button clipped at top (y < 0)`).toBeGreaterThanOrEqual(0);
}

async function captureSettledScreenshot(page: Page, filePath: string, contextLabel: string) {
  await page.waitForTimeout(220);
  await assertAllVisibleImagesDecoded(page, contextLabel);
  await page.screenshot({ path: filePath, fullPage: false });
}

test.describe('Wave 23 Multi-Viewport Visual, Asset Decoding & Voice Runtime Gate', () => {
  test.setTimeout(90_000);

  test('Home, key landmarks, 4 interactive games, and Parent Coach pass 0-overflow, 0-error, and visual screenshots across 390/768/1440', async ({
    page,
  }, testInfo) => {
    if (!TARGET_VIEWPORTS.has(testInfo.project.name)) {
      test.skip(true, 'Wave 23 targets Mobile-390, Tablet-768, and Desktop-1440');
    }

    const vpTag = testInfo.project.name.toLowerCase();
    const vpDir = path.join(SHOT_DIR, vpTag);
    fs.mkdirSync(vpDir, { recursive: true });

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-home`);
    await captureSettledScreenshot(page, path.join(vpDir, '01-home.png'), `${vpTag}-home`);

    // 1. Key Landmarks: CalmCorner, StarlightCabin (rebuild tab), StoryGrove, ThoughtDetectiveLab, TwoHomesBridge
    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await expect(page.getByTestId('calm-breathing-sphere-touch')).toBeVisible();
    const calmClose = page.getByRole('button', { name: '关闭绿草平静角，返回主页' });
    await assertCloseButtonUnclipped(calmClose, `${vpTag}-calm`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-calm`);
    await captureSettledScreenshot(page, path.join(vpDir, '02-calm-corner.png'), `${vpTag}-calm`);
    await calmClose.click();
    await expect(page.getByTestId('calm-breathing-sphere-touch')).toHaveCount(0);

    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    await page.getByRole('button', { name: '打开好玩的失败' }).click();
    await expect(page.locator('img[src*="/visual-v2/storybook-v6/starlight_rebuild_"]').first()).toBeVisible();
    await assertAllVisibleImagesDecoded(page, `${vpTag}-starlight-rebuild`);
    const starlightClose = page.getByRole('button', { name: '离开星光木屋' });
    await assertCloseButtonUnclipped(starlightClose, `${vpTag}-starlight`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-starlight`);
    await captureSettledScreenshot(page, path.join(vpDir, '03-starlight-cabin.png'), `${vpTag}-starlight`);
    await starlightClose.click();

    await page.getByTestId('v2-map-landmark-btn-story').click();
    await page.getByTestId('story-catalog-leaf-cup-size').click();
    await expect(page.getByTestId('story-interactive-svg-cup-size')).toBeVisible();
    const storyClose = page.getByRole('button', { name: '离开故事林' }).first();
    await assertCloseButtonUnclipped(storyClose, `${vpTag}-story-grove`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-story-grove`);
    await captureSettledScreenshot(page, path.join(vpDir, '04-story-grove.png'), `${vpTag}-story-grove`);
    await storyClose.click();

    await page.getByTestId('v2-map-landmark-btn-detective').click();
    await expect(page.getByRole('button', { name: '选择工具：小天平' })).toBeVisible();
    const detectiveLabClose = page.getByRole('button', { name: '离开念头侦探社' });
    await assertCloseButtonUnclipped(detectiveLabClose, `${vpTag}-thought-detective`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-thought-detective`);
    await detectiveLabClose.click();

    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    await expect(page.getByTestId('two-homes-bridge-modal')).toBeVisible();
    await page.getByTestId('transition-context-story_experience').click();
    await page.waitForTimeout(220);
    await expect(page.locator('img[src="/visual-v2/storybook-v6/lele_hedgehog.webp"]').first()).toBeVisible();
    await assertAllVisibleImagesDecoded(page, `${vpTag}-bridge-lele`);
    const bridgeClose = page.getByRole('button', { name: '离开双向小桥' });
    await assertCloseButtonUnclipped(bridgeClose, `${vpTag}-two-homes-bridge`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-two-homes-bridge`);
    await captureSettledScreenshot(page, path.join(vpDir, '05-two-homes-bridge.png'), `${vpTag}-two-homes-bridge`);
    await bridgeClose.click();

    // 2. 4 Interactive Games (including CrayonDetective sports & puzzle v6 illustrations)
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await assertCloseButtonUnclipped(hubClose, `${vpTag}-games-hub`);

    await page.getByRole('tab', { name: /切换为足球与运动主题/ }).click();
    await expect(page.getByTestId('scene-env-sports')).toBeVisible();
    await assertAllVisibleImagesDecoded(page, `${vpTag}-detective-sports`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-game-detective-sports`);
    await captureSettledScreenshot(page, path.join(vpDir, '06-game-detective-sports.png'), `${vpTag}-game-detective-sports`);

    await page.getByRole('tab', { name: /切换为拼图与机关主题/ }).click();
    await expect(page.getByTestId('scene-env-puzzle')).toBeVisible();
    await assertAllVisibleImagesDecoded(page, `${vpTag}-detective-puzzle`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-game-detective-puzzle`);

    await page.getByRole('button', { name: /朋友来做客/ }).click();
    await assertZeroHorizontalOverflow(page, `${vpTag}-game-friend-asks`);
    await captureSettledScreenshot(page, path.join(vpDir, '07-game-friend-asks.png'), `${vpTag}-game-friend-asks`);

    await page.getByRole('button', { name: /玩具小船协商记/ }).click();
    await assertZeroHorizontalOverflow(page, `${vpTag}-game-toy-boat`);
    await captureSettledScreenshot(page, path.join(vpDir, '08-game-toy-boat.png'), `${vpTag}-game-toy-boat`);

    await page.getByRole('button', { name: /独立迁移挑战/ }).click();
    const transferClose = page.getByRole('button', { name: '关闭情境' });
    await assertCloseButtonUnclipped(transferClose, `${vpTag}-game-transfer`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-game-transfer`);
    await captureSettledScreenshot(page, path.join(vpDir, '09-game-transfer.png'), `${vpTag}-game-transfer`);
    await transferClose.click();
    await hubClose.click();

    // 3. Parent Coach Dashboard
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await unlockParentGateIfVisible(page);
    await expect(page.getByText('真正的杠杆在大人').first()).toBeVisible();
    const tabs = page.locator('[role="tablist"][aria-label="家长教练功能模块导航"] [role="tab"]');
    await expect(tabs).toHaveCount(11);
    await assertZeroHorizontalOverflow(page, `${vpTag}-parent-dashboard`);
    await captureSettledScreenshot(page, path.join(vpDir, '10-parent-dashboard.png'), `${vpTag}-parent-dashboard`);

    expect(consoleErrors, `${vpTag} console errors`).toEqual([]);
    expect(pageErrors, `${vpTag} uncaught pageerrors`).toEqual([]);
  });

  test('Runtime decoding for all 12 storybook-v6/*.webp and Wave 23 prebaked-mp3 + WordBoundary playback', async ({
    page,
  }, testInfo) => {
    if (testInfo.project.name !== 'Desktop-1440') {
      test.skip(true, 'Runtime manifest asset decoding and voice check runs on Desktop-1440');
    }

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

    // Decode all 12 storybook-v6/*.webp from manifest.json in real Chromium runtime
    const decodeResults = await page.evaluate(async () => {
      const res = await fetch('/visual-v2/storybook-v6/manifest.json');
      if (!res.ok) throw new Error(`HTTP ${res.status} loading storybook-v6/manifest.json`);
      const manifest = (await res.json()) as {
        totalAssets: number;
        assets: Array<{ id: string; publicUrl: string; width: number; height: number }>;
      };
      const results: Array<{ id: string; complete: boolean; naturalWidth: number; naturalHeight: number }> = [];
      for (const asset of manifest.assets) {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error(`Failed to load ${asset.publicUrl}`));
          img.src = asset.publicUrl;
        });
        if (typeof img.decode === 'function') {
          await img.decode();
        }
        results.push({
          id: asset.id,
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
      }
      return { totalAssets: manifest.totalAssets, results };
    });

    expect(decodeResults.totalAssets).toBe(12);
    expect(decodeResults.results).toHaveLength(12);
    for (const r of decodeResults.results) {
      expect(r.complete, `${r.id} not complete`).toBe(true);
      expect(r.naturalWidth, `${r.id} naturalWidth`).toBeGreaterThan(0);
      expect(r.naturalHeight, `${r.id} naturalHeight`).toBeGreaterThan(0);
    }

    // Trigger a real user click first so browser gesture activation & deferred warm-up run cleanly
    await page.getByTestId('v2-island-map-stage').click({ position: { x: 10, y: 10 } });

    const voiceResults = await page.evaluate(async () => {
      const narrator = (window as unknown as {
        __speechNarrator?: {
          ensurePrebakedManifestLoaded: () => Promise<boolean>;
          setProfile: (p: string) => void;
          speak: (text: string, a?: unknown, b?: unknown, opts?: Record<string, unknown>) => Promise<void> | void;
          stop: () => void;
          getNarrationSession: () => { sourceType?: string; companionId?: string };
          getKaraokeState: () => {
            tokens?: Array<{ text: string; startMs: number; endMs: number }>;
            isPrebakedNeural?: boolean;
          };
          findPrebakedEntry?: (
            text: string,
            profileId?: string
          ) => { boundaries?: Array<{ offsetMs: number; durationMs: number; text: string }> } | null;
        };
      }).__speechNarrator;
      if (!narrator) throw new Error('Missing window.__speechNarrator');

      await narrator.ensurePrebakedManifestLoaded();
      const loaded = Boolean((window as unknown as { __QY_PREBAKED_TTS_BY_PROFILE__?: unknown }).__QY_PREBAKED_TTS_BY_PROFILE__);
      const probes = [
        {
          profile: 'playful-buddy',
          speakerId: 'guoguo_squirrel',
          text: '每一块星光拼图都同样珍贵，它们一起照亮独一无二的你！',
        },
        {
          profile: 'warm-sister',
          speakerId: 'beibei_otter',
          text: '刚才我们折好了绘本里的小信封。想说的话，可以慢慢说。',
        },
        {
          profile: 'gentle-guide',
          speakerId: 'tiantian_raccoon',
          text: '递给孩子一小口温水，慢慢咽下，让身体像小树叶一样慢慢软下来。',
        },
        {
          profile: 'starlight-companion',
          speakerId: 'qiqi_deer',
          text: '好诚实的小侦探！花架最初怎么晃动的确实没人看见，承认还不知道非常有科学精神！',
        },
      ];

      const outcomes: Array<{
        profile: string;
        sourceType?: string;
        isPrebakedNeural?: boolean;
        tokenCount: number;
        boundaryCount: number;
      }> = [];

      for (const probe of probes) {
        narrator.stop();
        narrator.setProfile(probe.profile);
        await narrator.speak(probe.text, undefined, undefined, {
          speakerId: probe.speakerId,
          sceneId: 'starlight_medals',
        });
        await new Promise((r) => setTimeout(r, 120));
        const session = narrator.getNarrationSession();
        const karaoke = narrator.getKaraokeState();
        const entry = narrator.findPrebakedEntry?.(probe.text, probe.profile);
        outcomes.push({
          profile: probe.profile,
          sourceType: session.sourceType,
          isPrebakedNeural: karaoke.isPrebakedNeural,
          tokenCount: karaoke.tokens?.length ?? 0,
          boundaryCount: entry?.boundaries?.length ?? 0,
        });
        narrator.stop();
      }
      return { loaded, outcomes };
    });

    expect(voiceResults.loaded).toBe(true);
    for (const o of voiceResults.outcomes) {
      expect(o.sourceType, `${o.profile} sourceType`).toBe('prebaked-mp3');
      expect(o.isPrebakedNeural, `${o.profile} isPrebakedNeural`).toBe(true);
      expect(o.tokenCount, `${o.profile} karaoke tokens`).toBeGreaterThan(0);
      expect(o.boundaryCount, `${o.profile} WordBoundary count`).toBeGreaterThan(0);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
