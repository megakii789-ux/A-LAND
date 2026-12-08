import { test, expect, Page } from '@playwright/test';

interface RectBox {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function intersectionArea(a: RectBox, b: RectBox): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

const FOUR_COMPANIONS = [
  {
    id: 'beibei_otter',
    name: '贝贝',
    profileId: 'warm-sister',
    neuralVoice: 'zh-CN-XiaoxiaoNeural',
  },
  {
    id: 'tiantian_raccoon',
    name: '天天',
    profileId: 'gentle-guide',
    neuralVoice: 'zh-CN-YunxiNeural',
  },
  {
    id: 'qiqi_deer',
    name: '奇奇',
    profileId: 'starlight-companion',
    neuralVoice: 'zh-CN-YunxiaNeural',
  },
  {
    id: 'guoguo_squirrel',
    name: '果果',
    profileId: 'playful-buddy',
    neuralVoice: 'zh-CN-XiaoyiNeural',
  },
] as const;

async function switchCompanionViaUi(page: Page, companionId: string) {
  const openBtn = page.getByRole('button', { name: '打开小岛偏好设置' });
  await expect(openBtn).toBeVisible({ timeout: 10000 });
  await openBtn.click();

  const cardBtn = page.locator(`[data-testid="personalization-companion-${companionId}"]`);
  await expect(cardBtn).toBeVisible({ timeout: 10000 });
  await cardBtn.click();

  const closeBtn = page.getByRole('button', { name: '完成偏好设置并返回小岛' });
  await expect(closeBtn).toBeVisible();
  await closeBtn.click();
  await expect(cardBtn).toHaveCount(0);
}

test.describe('Wave 10: 四角色同步、文音对齐与 6 视口 2.5D 舞台零遮挡 E2E', () => {
  test('1. 2.5D 舞台地标、彩蛋道具、轻语条与栈桥伙伴零像素交叠、零横向溢出、喇叭完全可点', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });
    const mapStage = page.locator('[data-testid="v2-island-map-stage"]');
    await expect(mapStage).toBeVisible();

    const viewport = page.viewportSize()!;
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);

    const rects: RectBox[] = [];

    const landmarks = mapStage.locator('[data-testid^="v2-map-landmark-item-"]');
    const lmCount = await landmarks.count();
    expect(lmCount).toBe(8);
    for (let i = 0; i < lmCount; i++) {
      const loc = landmarks.nth(i);
      if (await loc.isVisible()) {
        const b = await loc.boundingBox();
        const tid = (await loc.getAttribute('data-testid')) || `lm-${i}`;
        if (b && b.width > 0 && b.height > 0) {
          rects.push({ label: tid, ...b });
        }
      }
    }

    const props = mapStage.locator('[data-testid^="stage-ambient-prop-"]');
    const propCount = await props.count();
    for (let i = 0; i < propCount; i++) {
      const loc = props.nth(i);
      if (await loc.isVisible()) {
        const b = await loc.boundingBox();
        const tid = (await loc.getAttribute('data-testid')) || `prop-${i}`;
        // Skip pinyin sub-labels inside ambient prop buttons (only measure button boxes)
        if (tid.startsWith('stage-ambient-prop-pinyin-')) continue;
        if (b && b.width > 0 && b.height > 0) {
          rects.push({ label: tid, ...b });
        }
      }
    }

    const clueBar = mapStage.locator('[data-testid="v2-map-clue-bar"]');
    if (await clueBar.isVisible()) {
      const b = await clueBar.boundingBox();
      if (b && b.width > 0 && b.height > 0) {
        rects.push({ label: 'v2-map-clue-bar', ...b });
      }
    }

    const stageCompanion = mapStage.locator('[data-testid="v2-stage-companion-display-only"]');
    if (viewport.width >= 1024 && (await stageCompanion.isVisible())) {
      const b = await stageCompanion.boundingBox();
      if (b && b.width > 0 && b.height > 0) {
        rects.push({ label: 'v2-stage-companion-display-only', ...b });
      }
    }

    const overlaps: string[] = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const area = intersectionArea(rects[i], rects[j]);
        if (area > 1) {
          overlaps.push(
            `${rects[i].label} vs ${rects[j].label}: overlapArea=${area.toFixed(1)}px²`
          );
        }
      }
    }
    expect(
      overlaps,
      `Detected bounding-box collisions on ${viewport.width}x${viewport.height}: ${overlaps.join('; ')}`
    ).toEqual([]);

    // Ensure every visible landmark voice speaker button is unobstructed at center
    const speakerBtns = page.locator('[data-testid^="v2-map-landmark-voice-"]');
    const spCount = await speakerBtns.count();
    expect(spCount).toBe(8);
    for (let i = 0; i < spCount; i++) {
      const btn = speakerBtns.nth(i);
      await btn.scrollIntoViewIfNeeded();
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(40);
      expect(box!.height).toBeGreaterThanOrEqual(40);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 2);
      const isUnobstructed = await btn.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const topEl = document.elementFromPoint(cx, cy);
        return Boolean(topEl && (topEl === el || el.contains(topEl)));
      });
      const tid = await btn.getAttribute('data-testid');
      expect(isUnobstructed, `Speaker button obscured: ${tid}`).toBe(true);
    }
  });

  test('2. 四角色界面切换全同步，点击地标与奇景彩蛋均触发匹配角色的真实 prebaked-mp3', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('小水獭');
    expect(bodyText).not.toContain('甜甜');

    for (const comp of FOUR_COMPANIONS) {
      await switchCompanionViaUi(page, comp.id);

      await expect(page.locator('[data-testid="companion-banner"]')).toHaveAttribute(
        'data-companion-id',
        comp.id
      );
      await expect(page.locator('[data-testid="companion-banner-name"]')).toContainText(comp.name);
      await expect(page.locator('[data-testid="v2-stage-companion-display-only"]')).toHaveAttribute(
        'data-companion-id',
        comp.id
      );

      // Click detective landmark voice button
      const detectiveVoice = page.locator('[data-testid="v2-map-landmark-voice-detective"]');
      await detectiveVoice.scrollIntoViewIfNeeded();
      await detectiveVoice.click();

      await expect
        .poll(() => page.evaluate(() => (window as any).__SPEECH_NARRATOR_DIAGNOSTICS__), {
          timeout: 5000,
        })
        .toMatchObject({
          sourceType: 'prebaked-mp3',
          companionId: comp.id,
        });
      const diagLandmark = await page.evaluate(() => (window as any).__SPEECH_NARRATOR_DIAGNOSTICS__);
      expect(diagLandmark).toBeTruthy();
      expect(diagLandmark.sourceType).toBe('prebaked-mp3');
      expect(diagLandmark.companionId).toBe(comp.id);
      expect(diagLandmark.requestedVoiceProfile).toBe(comp.profileId);
      expect(diagLandmark.actualSourceProfile).toBe(comp.profileId);
      expect(diagLandmark.neuralVoiceName).toBe(comp.neuralVoice);
      expect(diagLandmark.audioUrl).toContain(`/audio/tts/${comp.profileId}-`);
      await expect(page.locator('[data-testid="audio-bar-companion-voice-badge"]')).toContainText(
        comp.name
      );
      await expect(page.locator('[data-testid="audio-bar-voice-source-label"]')).toContainText(
        comp.name
      );

      // Click ambient prop rainbow button inside the 2.5D map stage
      const rainbowProp = page
        .locator('[data-testid="v2-island-map-stage"]')
        .locator('[data-testid="stage-ambient-prop-prop-island-rainbow"]');
      await rainbowProp.scrollIntoViewIfNeeded();
      await rainbowProp.click();

      await expect
        .poll(() => page.evaluate(() => (window as any).__SPEECH_NARRATOR_DIAGNOSTICS__), {
          timeout: 5000,
        })
        .toMatchObject({
          sourceType: 'prebaked-mp3',
          companionId: comp.id,
        });
      const diagProp = await page.evaluate(() => (window as any).__SPEECH_NARRATOR_DIAGNOSTICS__);
      expect(diagProp).toBeTruthy();
      expect(diagProp.sourceType).toBe('prebaked-mp3');
      expect(diagProp.companionId).toBe(comp.id);
      expect(diagProp.actualSourceProfile).toBe(comp.profileId);
      expect(diagProp.audioUrl).toContain(`/audio/tts/${comp.profileId}-`);
    }
  });
});
