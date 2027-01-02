import { test, expect, type Locator, type Page } from '@playwright/test';
import { unlockParentGateIfVisible } from './helpers/parentGate';

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap > 1;
}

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

async function assertElementTextNotClipped(locator: Locator, label: string) {
  await expect(locator, `${label} visible`).toBeVisible();
  const metrics = await locator.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    text: (el.textContent || '').trim(),
  }));
  expect(
    metrics.scrollWidth,
    `${label} text clipped (${metrics.scrollWidth} > ${metrics.clientWidth}) for "${metrics.text}"`
  ).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function assertModalContainedInViewport(
  page: Page,
  dialog: Locator,
  closeBtn: Locator,
  label: string
) {
  const vp = page.viewportSize()!;
  await expect(dialog, `${label} dialog visible`).toBeVisible();

  // Check actual modal card bounds (handle both outer backdrop role="dialog" and card role="dialog")
  const card = await dialog.evaluate((el) => {
    const style = window.getComputedStyle(el);
    const isBackdrop = style.position === 'fixed' && el.firstElementChild instanceof HTMLElement;
    const target = isBackdrop ? (el.firstElementChild as HTMLElement) : (el as HTMLElement);
    const r = target.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });

  expect(card.x, `${label} card x >= 0`).toBeGreaterThanOrEqual(-1);
  expect(card.y, `${label} card y >= 0`).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width, `${label} card right <= vp.width`).toBeLessThanOrEqual(vp.width + 1);
  expect(card.y + card.height, `${label} card bottom <= vp.height`).toBeLessThanOrEqual(vp.height + 1);

  await expect(closeBtn, `${label} close button visible`).toBeVisible();
  const cBox = await closeBtn.boundingBox();
  expect(cBox, `${label} close button boundingBox`).not.toBeNull();
  expect(cBox!.y, `${label} close button y >= 0`).toBeGreaterThanOrEqual(0);
  expect(cBox!.y + cBox!.height, `${label} close button bottom <= vp.height`).toBeLessThanOrEqual(vp.height + 1);
  expect(cBox!.x + cBox!.width, `${label} close button right <= vp.width`).toBeLessThanOrEqual(vp.width + 1);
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

test.describe('Wave 27 Mobile Landscape & Multi-Viewport Polish Gate', () => {
  test.setTimeout(150_000);

  test('Main island landscape first screen, 8 landmarks, 7-game hub, Parent 11 tabs + CaregiverHugInbox, & 4-companion voice audition', async ({
    page,
  }, testInfo) => {
    const vp = testInfo.project.use.viewport ?? { width: 1440, height: 900 };
    const vw = vp.width;
    const vh = vp.height;
    const vpTag = testInfo.project.name.toLowerCase();
    const isShortLandscape = vh <= 520;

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
    await assertNoSub12pxFonts(page.locator('body'), `${vpTag}-home`);

    // 1. First-screen reachability & Guardian Duo side-by-side at >= 560px (640x360 & 844x390)
    const initialScrollY = await page.evaluate(() => window.scrollY);
    expect(initialScrollY).toBe(0);

    const calmRegion = page.getByRole('region', { name: '绿草平静角与大困难拆解常驻入口' });
    const goBreatheBtn = page.getByRole('button', { name: /进入绿草平静角呼吸练习/ });
    const goBreakBtn = page.getByRole('button', { name: /打开大困难拆解台/ }).first();
    const hugBtn = page.locator('button[aria-label*="找大人抱抱"]');

    await assertButtonMin56(goBreatheBtn, `${vpTag}-go-breathe`);
    await assertButtonMin56(goBreakBtn, `${vpTag}-go-break`);
    await assertButtonMin56(hugBtn, `${vpTag}-hug-entry`);

    const calmBox = (await calmRegion.boundingBox())!;
    const breatheBox = (await goBreatheBtn.boundingBox())!;
    const breakBox = (await goBreakBtn.boundingBox())!;
    const hugBox = (await hugBtn.boundingBox())!;

    expect(breatheBox.y + breatheBox.height, `${vpTag} goBreatheBtn above fold`).toBeLessThanOrEqual(vh + 1);
    expect(breakBox.y + breakBox.height, `${vpTag} goBreakBtn above fold`).toBeLessThanOrEqual(vh + 1);
    expect(hugBox.y + hugBox.height, `${vpTag} hugBtn above fold`).toBeLessThanOrEqual(vh + 1);
    expect(boxesOverlap(calmBox, hugBox), `${vpTag} AlwaysReachableCalmCard vs HugSupportEntry overlap`).toBe(false);

    if (vw >= 560) {
      expect(
        hugBox.x,
        `${vpTag} HugSupportEntry must sit side-by-side with AlwaysReachableCalmCard`
      ).toBeGreaterThanOrEqual(calmBox.x + calmBox.width - 2);
    }

    // IslandMapV2 collision-free check (especially landscape compact stage at 640x360 & 844x390)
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
    const landmarkBoxes: Array<{ id: string; box: { x: number; y: number; width: number; height: number } }> = [];
    for (const id of landmarkIds) {
      const token = page.getByTestId(`v2-map-landmark-item-${id}`);
      await expect(token).toBeVisible();
      const box = (await token.boundingBox())!;
      landmarkBoxes.push({ id, box });
    }
    for (let i = 0; i < landmarkBoxes.length; i++) {
      for (let j = i + 1; j < landmarkBoxes.length; j++) {
        expect(
          boxesOverlap(landmarkBoxes[i].box, landmarkBoxes[j].box),
          `${vpTag} map overlap ${landmarkBoxes[i].id} vs ${landmarkBoxes[j].id}`
        ).toBe(false);
      }
    }
    if (isShortLandscape) {
      const stageBox = (await page.getByTestId('v2-island-map-stage').boundingBox())!;
      expect(stageBox.height, `${vpTag} IslandMapV2 compact landscape height <= 460px`).toBeLessThanOrEqual(460);
    }

    // 2. HugSupportEntry exit button text not clipped (especially at 360x640)
    await hugBtn.click();
    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    const hugClose = page.getByRole('button', { name: '暂时关闭窗口，回小岛自由玩' });
    await assertModalContainedInViewport(page, hugDialog, hugClose, `${vpTag}-hug`);
    await assertNoSub12pxFonts(hugDialog, `${vpTag}-hug`);
    const hugExitBtn = hugDialog.getByRole('button', { name: '退出求助窗口，回小岛自由玩' });
    await assertElementTextNotClipped(hugExitBtn, `${vpTag}-hug-exit-btn`);
    await hugExitBtn.click();
    await expect(hugDialog).toHaveCount(0);

    // 3. WeatherStationModal ("我不想选", body hotspots >=56px) & ThoughtDetectiveLabModal ("四件工具与围栏") + all 8 landmarks
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    const weatherDialog = page.getByTestId('v2-weather-station-modal');
    const weatherClose = page.getByRole('button', { name: '关闭天气站' });
    await assertModalContainedInViewport(page, weatherDialog, weatherClose, `${vpTag}-weather-intro`);
    await weatherDialog.getByRole('button', { name: '看今天头顶的天气' }).click();
    const optOutCard = weatherDialog.getByTestId('v2-weather-hotspot-opt_out');
    await expect(optOutCard).toBeVisible();
    await assertElementTextNotClipped(optOutCard.locator('span').first(), `${vpTag}-weather-opt-out`);
    for (const part of ['head', 'chest', 'tummy', 'hands'] as const) {
      const hotspot = weatherDialog.getByTestId(`weather-body-hotspot-${part}`);
      await hotspot.scrollIntoViewIfNeeded();
      await assertButtonMin56(hotspot, `${vpTag}-weather-body-hotspot-${part}`);
    }
    await assertModalContainedInViewport(page, weatherDialog, weatherClose, `${vpTag}-weather-select`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-weather`);
    await weatherClose.click();

    await page.getByTestId('v2-map-landmark-btn-detective').click();
    const detectiveDialog = page.getByRole('dialog', { name: '念头侦探社' });
    const detectiveClose = page.getByRole('button', { name: '离开念头侦探社' });
    await assertModalContainedInViewport(page, detectiveDialog, detectiveClose, `${vpTag}-detective`);
    const toolsTab = detectiveDialog.getByRole('button', { name: '四件工具与围栏' });
    await assertElementTextNotClipped(toolsTab.locator('span').first(), `${vpTag}-detective-tools-tab`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-detective`);
    await detectiveClose.click();

    // Remaining 6 landmarks open/close cleanly inside viewport
    await page.getByTestId('v2-map-landmark-btn-calm').click();
    await assertModalContainedInViewport(
      page,
      page.getByRole('dialog', { name: '绿草平静角' }),
      page.getByRole('button', { name: '关闭绿草平静角，返回主页' }),
      `${vpTag}-calm`
    );
    await page.getByRole('button', { name: '关闭绿草平静角，返回主页' }).click();

    await page.getByTestId('v2-map-landmark-btn-story').click();
    await assertModalContainedInViewport(
      page,
      page.getByRole('dialog', { name: '故事林' }),
      page.getByRole('button', { name: '离开故事林' }).first(),
      `${vpTag}-story`
    );
    await page.getByRole('button', { name: '离开故事林' }).first().click();

    await page.getByTestId('v2-map-landmark-btn-starlight').click();
    await assertModalContainedInViewport(
      page,
      page.getByRole('dialog', { name: '星光木屋' }),
      page.getByRole('button', { name: '离开星光木屋' }),
      `${vpTag}-starlight`
    );
    await page.getByRole('button', { name: '离开星光木屋' }).click();

    await page.getByTestId('v2-map-landmark-btn-courage').click();
    await assertModalContainedInViewport(
      page,
      page.getByRole('dialog', { name: '勇气小屋' }),
      page.getByRole('button', { name: '离开勇气小屋' }),
      `${vpTag}-courage`
    );
    await page.getByRole('button', { name: '离开勇气小屋' }).click();

    await page.getByTestId('v2-map-landmark-btn-bridge').click();
    const bridgeDialog = page.getByTestId('two-homes-bridge-modal');
    await assertModalContainedInViewport(
      page,
      bridgeDialog,
      page.getByRole('button', { name: '离开双向小桥' }),
      `${vpTag}-bridge`
    );
    if (testInfo.project.name === 'Mobile-360') {
      for (const shoreLabel of ['点亮左岸温暖小屋的星灯', '点亮右岸海湾小屋的星灯'] as const) {
        const shoreBtn = bridgeDialog.getByRole('button', { name: shoreLabel });
        await shoreBtn.scrollIntoViewIfNeeded();
        await assertButtonMin56(shoreBtn, `${vpTag}-bridge-${shoreLabel}`);
      }
    }
    await page.getByRole('button', { name: '离开双向小桥' }).click();

    await goBreakBtn.click();
    await assertModalContainedInViewport(
      page,
      page.getByTestId('difficulty-breaker-modal'),
      page.getByRole('button', { name: '关闭拆解台' }),
      `${vpTag}-breaker`
    );
    await page.getByRole('button', { name: '关闭拆解台' }).click();

    // 4. InteractiveGamesHubModal: 3-card quick shelf, single-row horizontal scroll at max-height: 520px, & all 7 games
    const quickIds = ['forest_bridge', 'block_builder', 'shape_mosaic'] as const;
    for (const qid of quickIds) {
      await assertButtonMin56(page.getByTestId(`island-quick-enter-${qid}`), `${vpTag}-quick-${qid}`);
    }

    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    const hubDialog = page.getByRole('dialog', { name: '真实动动手探险岛' });
    const hubClose = page.getByRole('button', { name: '关闭游戏集' });
    await assertModalContainedInViewport(page, hubDialog, hubClose, `${vpTag}-hub`);
    await assertNoSub12pxFonts(hubDialog, `${vpTag}-hub`);

    const atlasTabs = hubDialog.locator('.qy-atlas-tabs');
    const tabButtons = atlasTabs.locator('button');
    await expect(tabButtons).toHaveCount(7);
    for (let i = 0; i < 7; i++) {
      await assertButtonMin56(tabButtons.nth(i), `${vpTag}-hub-tab-${i}`);
    }

    if (isShortLandscape) {
      const tabLayout = await atlasTabs.evaluate((el) => {
        const style = window.getComputedStyle(el);
        const btns = Array.from(el.querySelectorAll('button'));
        const tops = btns.map((b) => Math.round(b.getBoundingClientRect().top));
        const minTop = Math.min(...tops);
        const maxTop = Math.max(...tops);
        return {
          display: style.display,
          flexWrap: style.flexWrap,
          overflowX: style.overflowX,
          topSpread: maxTop - minTop,
        };
      });
      expect(tabLayout.display, `${vpTag} .qy-atlas-tabs display flex`).toBe('flex');
      expect(tabLayout.flexWrap, `${vpTag} .qy-atlas-tabs flexWrap nowrap`).toBe('nowrap');
      expect(['auto', 'scroll']).toContain(tabLayout.overflowX);
      expect(tabLayout.topSpread, `${vpTag} .qy-atlas-tabs single-row top spread <= 2px`).toBeLessThanOrEqual(2);

      const headerBox = (await hubDialog.locator('.qy-landscape-hub-header').boundingBox())!;
      expect(headerBox.height, `${vpTag} landscape hub header <= 160px`).toBeLessThanOrEqual(160);
    }

    // Switch through all 6 inline games + Transfer nested modal
    await atlasTabs.getByRole('button', { name: /蜡笔侦探/ }).click();
    await expect(hubDialog.getByTestId('crayon-3d-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-detective`);

    await atlasTabs.getByRole('button', { name: /朋友来做客/ }).click();
    await expect(hubDialog.getByTestId('friend-asks-3d-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-friend`);

    await atlasTabs.getByRole('button', { name: /玩具小船协商记/ }).click();
    await expect(hubDialog.getByTestId('toy-boat-3d-stage')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-boat`);

    await atlasTabs.getByRole('button', { name: /小溪搭桥/ }).click();
    await expect(hubDialog.getByTestId('forest-bridge-game')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-bridge`);

    await atlasTabs.getByRole('button', { name: /积木对称/ }).click();
    await expect(hubDialog.getByTestId('block-builder-game')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-builder`);

    await atlasTabs.getByRole('button', { name: /七巧星光/ }).click();
    await expect(hubDialog.getByTestId('shape-mosaic-game')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-hub-mosaic`);

    await atlasTabs.getByRole('button', { name: /独立迁移挑战/ }).click();
    const transferDialog = page.getByRole('dialog', { name: '独立生活小情境' });
    const transferClose = page.getByRole('button', { name: '关闭情境' });
    await assertModalContainedInViewport(page, transferDialog, transferClose, `${vpTag}-transfer`);
    await transferClose.click();
    await hubClose.click();

    // 5. ParentGateModal & ParentDashboard 11 tabs + CaregiverHugInbox empty & Demo Mode
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await unlockParentGateIfVisible(page);
    await expect(page.getByText('真正的杠杆在大人').first()).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-parent-init`);

    const parentTabs = page.locator('[role="tablist"][aria-label="家长教练功能模块导航"] [role="tab"]');
    await expect(parentTabs).toHaveCount(11);
    for (let i = 0; i < 11; i++) {
      const tab = parentTabs.nth(i);
      await tab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await assertZeroHorizontalOverflow(page, `${vpTag}-parent-tab-${i}`);
    }

    // CaregiverHugInbox empty state + Demo Mode horizontal overflow check
    const hugInboxTab = page.getByRole('tab', { name: /抱抱收件箱与自省/ });
    await hugInboxTab.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
    await hugInboxTab.click();
    await expect(page.getByText('家长陪伴响应收件箱')).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-parent-huginbox-empty`);

    const demoBtn = page.getByRole('button', { name: /演示模式 \(Demo Mode\)/ });
    await demoBtn.click();
    await expect(page.getByRole('button', { name: /退出演示模式/ })).toBeVisible();
    await assertZeroHorizontalOverflow(page, `${vpTag}-parent-huginbox-demo`);
    await page.getByRole('button', { name: /退出演示模式/ }).click();

    await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();

    // 6. VoiceSystemAuditionModal: 4-companion audio playback with zero console/page errors, >= 56px touch targets, >= 12px fonts
    await page.getByRole('button', { name: '打开小岛偏好设置' }).click();
    const settingsDialog = page.getByRole('dialog', { name: '儿童受控个性化偏好设置' });
    await expect(settingsDialog).toBeVisible();
    await page.getByTestId('open-voice-audition-modal-btn').click();

    const auditionDialog = page.getByRole('dialog', { name: '四位森林小伙伴声音试听屋' });
    const auditionClose = page.getByTestId('audition-close-restore-btn');
    await assertModalContainedInViewport(page, auditionDialog, auditionClose, `${vpTag}-audition`);
    await assertNoSub12pxFonts(auditionDialog, `${vpTag}-audition`);
    await assertZeroHorizontalOverflow(page, `${vpTag}-audition`);

    const profiles = [
      'playful-buddy',
      'warm-sister',
      'gentle-guide',
      'starlight-companion',
    ] as const;
    for (const profile of profiles) {
      const card = auditionDialog.getByTestId(`audition-profile-card-${profile}`);
      await assertButtonMin56(card, `${vpTag}-audition-card-${profile}`);
      await card.scrollIntoViewIfNeeded();
      await card.click();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
    }

    await auditionClose.click();
    await expect(auditionDialog).toHaveCount(0);
    await page.getByRole('button', { name: '完成偏好设置并返回小岛' }).click();

    // 7. Mobile Landscape toast non-interception & 568x320 first-screen checks
    if (
      testInfo.project.name === 'Mobile-Landscape-640' ||
      testInfo.project.name === 'Mobile-Landscape-844'
    ) {
      await page.getByTestId('v2-map-landmark-btn-breaker').click();
      await page.getByTestId('breaker-pick-diff-blocks-broken').click();
      await page.getByTestId('breaker-step-tab-ze').click();
      await page.locator('[data-testid^="breaker-action-"]').first().click();
      await page.getByTestId('breaker-complete-btn').click();
      await expect(page.getByTestId('breaker-step-complete')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('breaker-step-complete')).toHaveCount(0);

      // Even while MedalUnlockedToast is mounted, "打开晴雨印记馆" & "成人入口" stay clickable
      await page.getByRole('button', { name: '打开晴雨印记馆' }).click();
      const medalsDialog = page.getByRole('dialog', { name: '晴雨印记徽章馆' });
      await expect(medalsDialog).toBeVisible();
      await page.getByRole('button', { name: '关闭徽章馆' }).click();
      await expect(medalsDialog).toHaveCount(0);

      await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
      const gateInput = page.locator('input[aria-label*="解锁密码"], input[type="password"]').first();
      const parentHeader = page.getByText('真正的杠杆在大人').first();
      await expect(gateInput.or(parentHeader)).toBeVisible();
      if (await parentHeader.isVisible().catch(() => false)) {
        await page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ }).click();
      } else {
        await page.keyboard.press('Escape');
      }
    }

    if (testInfo.project.name === 'Mobile-Landscape-640') {
      await page.setViewportSize({ width: 568, height: 320 });
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await assertZeroHorizontalOverflow(page, 'mobile-landscape-568x320-home');

      for (const btnLocator of [
        page.getByRole('button', { name: /进入绿草平静角呼吸练习/ }),
        page.getByRole('button', { name: /打开大困难拆解台/ }).first(),
        page.locator('button[aria-label*="找大人抱抱"]'),
      ]) {
        const box = (await btnLocator.boundingBox())!;
        expect(box).not.toBeNull();
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, '568x320 first-screen <= 320px').toBeLessThanOrEqual(321);
      }
    }

    expect(consoleErrors, `${vpTag} console errors`).toEqual([]);
    expect(pageErrors, `${vpTag} page errors`).toEqual([]);
  });
});
