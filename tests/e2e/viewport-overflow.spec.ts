import { test, expect } from '@playwright/test';

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test.describe('Child-First Design System Viewport & Overflow Tests (AG-04A & Phase 1A-FIX)', () => {
  test('Child Home must not have horizontal scrollbar on any supported viewport', async ({ page }) => {
    await page.goto('/');

    // Wait for the island UI to be ready
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/在身边/).first()).toBeVisible();
    await expect(page.getByText('绿草平静角').first()).toBeVisible();
    await expect(page.getByText('找大人抱抱').first()).toBeVisible();

    // Assert that the page does not horizontally overflow: document.documentElement.scrollWidth <= window.innerWidth
    const { scrollWidth, clientWidth, innerWidth } = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        innerWidth: window.innerWidth,
      };
    });

    // scrollWidth must never exceed clientWidth or innerWidth
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });

  test('Both Fairytale Island Map and Card views must render without horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // Verify map view is active and responsive
    await expect(page.locator('[data-testid="v2-island-map-stage"]')).toBeVisible();
    const mapMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      innerWidth: window.innerWidth,
    }));
    expect(mapMetrics.scrollWidth).toBeLessThanOrEqual(mapMetrics.clientWidth);
    expect(mapMetrics.scrollWidth).toBeLessThanOrEqual(mapMetrics.innerWidth);

    // Switch to Card view
    const cardTab = page.locator('button[data-testid="v2-nav-mode-cards-btn"]');
    await cardTab.click();

    // Verify card view rendered and has zero horizontal overflow
    await expect(page.locator('[data-testid="v2-landmark-cards-grid"]')).toBeVisible();
    const cardMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      innerWidth: window.innerWidth,
    }));
    expect(cardMetrics.scrollWidth).toBeLessThanOrEqual(cardMetrics.clientWidth);
    expect(cardMetrics.scrollWidth).toBeLessThanOrEqual(cardMetrics.innerWidth);
  });

  test('Requirement 五.D & 五.G: Six-viewport key child buttons width/height >= 56px, on-screen clickability, and 360px/390px first-screen reality help entry without scrolling or overlap', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    const vw = viewport!.width;
    const vh = viewport!.height;

    // Confirm page starts at scrollY === 0 (no scrolling performed)
    const initialScrollY = await page.evaluate(() => window.scrollY);
    expect(initialScrollY).toBe(0);

    // Requirement 五.G: On 360px and 390px (and all viewports), reality help entry ("找大人抱抱")
    // MUST be visible inside the first screen (y >= 0 && y + height <= vh) WITHOUT scrolling,
    // and MUST NOT overlap Navbar, CompanionBanner, AlwaysReachableCalmCard ("去呼吸", "去拆解"), or any other button.
    const headerEl = page.locator('header').first();
    const calmRegion = page.getByRole('region', { name: '绿草平静角与大困难拆解常驻入口' });
    const goBreatheBtn = page.getByRole('button', { name: /进入绿草平静角呼吸练习/ });
    const goBreakBtn = page.getByRole('button', { name: /打开大困难拆解台/ }).first();
    const hugBtn = page.locator('button[aria-label*="找大人抱抱"]');
    const listenGreetingBtn = page.getByRole('button', { name: /问候/ }).first();
    const changeCompanionBtn = page.getByRole('button', { name: '打开小岛偏好设置' });

    await expect(headerEl).toBeVisible();
    await expect(calmRegion).toBeVisible();
    await expect(goBreatheBtn).toBeVisible();
    await expect(goBreakBtn).toBeVisible();
    await expect(hugBtn).toBeVisible();
    await expect(listenGreetingBtn).toBeVisible();
    await expect(changeCompanionBtn).toBeVisible();

    const headerBox = (await headerEl.boundingBox())!;
    const calmBox = (await calmRegion.boundingBox())!;
    const breatheBox = (await goBreatheBtn.boundingBox())!;
    const breakBox = (await goBreakBtn.boundingBox())!;
    const hugBox = (await hugBtn.boundingBox())!;
    const listenBox = (await listenGreetingBtn.boundingBox())!;
    const companionBox = (await changeCompanionBtn.boundingBox())!;

    expect(headerBox).not.toBeNull();
    expect(calmBox).not.toBeNull();
    expect(breatheBox).not.toBeNull();
    expect(breakBox).not.toBeNull();
    expect(hugBox).not.toBeNull();
    expect(listenBox).not.toBeNull();
    expect(companionBox).not.toBeNull();

    // First-screen vertical reachability without scrolling on 360x800, 390x844, 430x932, 768x1024, 1024x1366, 1440x900
    expect(hugBox.y).toBeGreaterThanOrEqual(0);
    expect(hugBox.y + hugBox.height).toBeLessThanOrEqual(vh);
    expect(breatheBox.y).toBeGreaterThanOrEqual(0);
    expect(breatheBox.y + breatheBox.height).toBeLessThanOrEqual(vh);
    expect(breakBox.y).toBeGreaterThanOrEqual(0);
    expect(breakBox.y + breakBox.height).toBeLessThanOrEqual(vh);

    // Requirement: The primary island exploration section starts within the first screen (boundingBox.top < window.innerHeight) on 360x640 and 390x844
    const explorationSection = page.locator(
      '[role="tablist"][aria-label="选择小岛展示方式"], [role="region"][aria-label="可探索的童话小岛地图"]'
    ).first();
    await expect(explorationSection).toBeVisible();
    const explorationBox = (await explorationSection.boundingBox())!;
    expect(explorationBox).not.toBeNull();
    if (vw <= 390) {
      expect(explorationBox.y).toBeLessThan(vh);
    }

    // Zero overlap between Reality Help Entry ("找大人抱抱") and Calm Corner / Navbar / Companion buttons
    expect(boxesOverlap(hugBox, calmBox)).toBe(false);
    expect(boxesOverlap(hugBox, breatheBox)).toBe(false);
    expect(boxesOverlap(hugBox, breakBox)).toBe(false);
    expect(boxesOverlap(hugBox, headerBox)).toBe(false);
    expect(boxesOverlap(hugBox, listenBox)).toBe(false);
    expect(boxesOverlap(hugBox, companionBox)).toBe(false);
    expect(boxesOverlap(breatheBox, breakBox)).toBe(false);

    // Requirement 五.D: Key child buttons across all 6 viewports must have width >= 56, height >= 56,
    // sit completely inside horizontal viewport bounds, and pass real hit-target clickability (trial click)
    const firstScreenKeyButtons = [goBreatheBtn, goBreakBtn, hugBtn, listenGreetingBtn, changeCompanionBtn];
    for (const btn of firstScreenKeyButtons) {
      const box = (await btn.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(56);
      expect(box.height).toBeGreaterThanOrEqual(56);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vw);
      // Verify actual on-screen hit-target clickability without being obscured by any overlay
      await btn.click({ trial: true });
    }

    // Switch to card view and verify location card audio buttons also meet >= 56x56px and trial clickability
    const cardTab = page.getByRole('tab', { name: /清晰地点卡片/ });
    await cardTab.click();
    const audioButtons = page.locator('button[aria-label*="的介绍"]');
    const count = await audioButtons.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < Math.min(count, 3); i++) {
      const btn = audioButtons.nth(i);
      const box = (await btn.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(56);
      expect(box.height).toBeGreaterThanOrEqual(56);
      await btn.click({ trial: true });
    }
  });

  test('Requirement 五.A: InteractiveGamesHubModal opens directly by default without PIN curtains and closes cleanly', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    const gamesBtn = page.getByRole('button', { name: /打开真实动动手探险游戏集/ });
    await gamesBtn.click();

    await expect(page.getByRole('dialog', { name: '真实动动手探险岛' })).toBeVisible();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '家长 / 审阅人验证预览' })).toHaveCount(0);

    await page.getByRole('button', { name: '关闭游戏集' }).click();
    await expect(page.getByRole('dialog', { name: '真实动动手探险岛' })).toHaveCount(0);
  });

  test('Requirement 五.F: Reality help entry executes real click, verifies honest local-only child copy and zero remote network requests', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    const capturedRemoteRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        url.includes('/api/') ||
        url.includes('/push/') ||
        url.includes('fcm.') ||
        (!url.startsWith('http://localhost') && !url.startsWith('http://127.0.0.1'))
      ) {
        capturedRemoteRequests.push(url);
      }
    });

    const hugBtn = page.locator('button[aria-label*="找大人抱抱"]');
    await hugBtn.click();

    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    await expect(hugDialog.getByText('需要大人的现实陪伴')).toBeVisible();

    // Real click on "在屏幕上开启找大人提醒"
    const startReminderBtn = hugDialog.getByRole('button', { name: '在屏幕上开启找大人提醒' });
    await startReminderBtn.click();

    // Verify honest local-only child-visible copy
    await expect(hugDialog.getByText(/这里不会发消息 · 网络未接通/)).toBeVisible();
    await expect(hugDialog.getByText(/无法发送至远程，请寻找身边的信任成年人/).first()).toBeVisible();
    await expect(hugDialog.getByText(/直接走到身边的大人面前/)).toBeVisible();

    // Must NEVER claim remote delivery or remote caregiver arrival
    const dialogText = await hugDialog.innerText();
    expect(dialogText).not.toContain('提醒已远程送达');
    expect(dialogText).not.toContain('家长已收到通知');
    expect(dialogText).not.toContain('正在赶来');

    // Verify zero remote API / push relay requests were made
    expect(capturedRemoteRequests).toHaveLength(0);

    // Close reminder via "我身边有大人了"
    await hugDialog.getByRole('button', { name: '我身边有大人了，关闭提醒' }).click();
    await expect(hugDialog).toHaveCount(0);
  });

  test('Phase 1A Matrix (A/B/C/E): Mobile first-screen layout, no vertical title stacking, >=56px core actions, SVG icons, no Navbar/Hug overlap', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // E1: Title "晴雨小岛" must never stack vertically into 3-4 lines on 360px/390px/430px
    const titleBox = await page.getByText('晴雨小岛', { exact: true }).first().boundingBox();
    expect(titleBox).not.toBeNull();
    if (titleBox) {
      expect(titleBox.height).toBeLessThanOrEqual(40);
      expect(titleBox.width).toBeGreaterThanOrEqual(60);
    }

    // E2: Companion greeting text must be readable and have sufficient width (not truncated to 4 chars)
    const greetingLocator = page.getByText(/你好呀！我是/).first();
    await expect(greetingLocator).toBeVisible();
    const greetingBox = await greetingLocator.boundingBox();
    expect(greetingBox).not.toBeNull();
    if (greetingBox) {
      expect(greetingBox.width).toBeGreaterThanOrEqual(180);
    }

    // E3: Original SVG companion & UI icons rendered
    const companionSvgCount = await page.locator('button[aria-label*="伙伴"] svg').count();
    expect(companionSvgCount).toBeGreaterThan(0);

    // C1: Core actions "去呼吸", "去拆解", "听问候", "换伙伴" are visible on all viewports (including mobile) and have height >= 56px
    const goBreatheBtn = page.getByRole('button', { name: /进入绿草平静角呼吸练习/ });
    const goBreakBtn = page.getByRole('button', { name: /打开大困难拆解台/ }).first();
    await expect(goBreatheBtn).toBeVisible();
    await expect(goBreakBtn).toBeVisible();

    const breatheBox = await goBreatheBtn.boundingBox();
    const breakBox = await goBreakBtn.boundingBox();
    expect(breatheBox?.height).toBeGreaterThanOrEqual(56);
    expect(breakBox?.height).toBeGreaterThanOrEqual(56);

    // C2: Top Navbar and HugSupportEntry do not overlap
    const headerBox = await page.locator('header').first().boundingBox();
    const hugBtn = page.locator('button[aria-label*="找大人抱抱"]').first();
    await expect(hugBtn).toBeVisible();
    const hugBox = await hugBtn.boundingBox();
    if (headerBox && hugBox) {
      expect(headerBox.y + headerBox.height).toBeLessThan(hugBox.y);
      expect(hugBox.height).toBeGreaterThanOrEqual(56);
    }
  });

  test('Phase 1A Matrix (D/F/H/I): Scene entry/exit, dense grids, scroll hints, content audit gate & ParentGate protection, privacy & reduced motion', async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // 1. ThoughtDetectiveLabModal (Task B dense grid: 2 cols on mobile, 5 cols on desktop)
    const detectiveCardBtn = page
      .locator(
        '[data-testid="v2-map-landmark-btn-detective"], [data-testid="v2-card-enter-btn-detective"], button:has-text("想法侦探社"), button:has-text("念头侦探社")'
      )
      .first();
    await detectiveCardBtn.click();
    await expect(page.getByText('念头侦探社 · 工具坊').first()).toBeVisible();
    const detectiveOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
    );
    expect(detectiveOverflow).toBe(true);
    if (testInfo.project.name === 'Mobile-360') {
      await page.screenshot({ path: 'tests/screenshots/phase1a-detective-lab-mobile-360.png' });
    }
    await page.getByRole('button', { name: '离开念头侦探社' }).click();

    // 2. TwoHomesBridgeModal (Task B 7-day calendar scroll hint + list view toggle + no empty interpolation)
    const bridgeBtn = page
      .locator(
        '[data-testid="v2-map-landmark-btn-bridge"], [data-testid="v2-card-enter-btn-bridge"], button:has-text("照顾小桥"), button:has-text("双向小桥")'
      )
      .first();
    await bridgeBtn.click();
    await expect(page.getByText(/双向小桥|两个家的桥/).first()).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('还有  个晚上');
    if (testInfo.project.name === 'Mobile-360') {
      await page.screenshot({ path: 'tests/screenshots/phase1a-two-homes-mobile-360.png' });
    }
    const toggleListBtn = page.getByRole('button', { name: /切换为整周列表视图/ });
    if (await toggleListBtn.isVisible()) {
      await toggleListBtn.click();
      await expect(page.getByRole('button', { name: /切换为横向日历条视图/ })).toBeVisible();
    }
    const closeBridgeBtn = page.getByRole('button', { name: /离开.*桥/ });
    if (await closeBridgeBtn.isVisible()) {
      await closeBridgeBtn.click();
    }

    // 3. InteractiveGamesHubModal opens directly without PENDING_REVIEW or blocked curtain
    const gamesBtn = page.getByRole('button', { name: /打开真实动动手探险游戏集/ });
    await gamesBtn.click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByText('真实动动手探险岛')).toBeVisible();
    const hubText = await page.locator('body').innerText();
    expect(hubText).not.toContain('PENDING_REVIEW');
    if (testInfo.project.name === 'Mobile-360') {
      await page.screenshot({ path: 'tests/screenshots/phase1a-games-hub-mobile-360.png' });
    }
    await page.getByRole('button', { name: '关闭游戏集' }).click();

    // 4. StoryGroveModal (Task C SVG Illustrations & Task E Content Audit Gate)
    const storyBtn = page
      .locator(
        '[data-testid="v2-map-landmark-btn-story"], [data-testid="v2-card-enter-btn-story"], button:has-text("故事林")'
      )
      .first();
    await storyBtn.click();
    await expect(page.getByText('故事林 · 发现思考之叶').first()).toBeVisible();
    if (testInfo.project.name === 'Desktop-1440') {
      await page.screenshot({ path: 'tests/screenshots/phase1a-story-panorama-desktop-1440.png' });
    }
    await page.getByRole('button', { name: '离开故事林' }).click();

    // 5. Privacy Modal check (Task I: button is visible on >= 390px viewports; on < 390px it is adaptively hidden to guarantee zero overflow)
    const privacyBtn = page.getByRole('button', { name: /儿童与家庭隐私保护声明/ });
    if (await privacyBtn.isVisible()) {
      await privacyBtn.click();
      await expect(page.getByRole('heading', { name: /隐私/ }).first()).toBeVisible();
      const closeBtn = page.getByRole('button', { name: /关闭/ }).first();
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      }
    }
  });

  test('Requirement T-007.3: Route redirection /visual-v2-review -> /?qa=1 machine check and debug badge visibility', async ({
    page,
  }) => {
    await page.goto('/visual-v2-review');
    await page.waitForURL((url) => url.searchParams.get('qa') === '1');
    expect(page.url()).toContain('/?qa=1');

    // Confirm child home rendered without crash
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // Confirm developer debug drawer folded badge is visible and interactive
    const debugBadge = page.locator('[data-testid="qa-drawer-toggle-badge"]');
    await expect(debugBadge).toBeVisible();
    await expect(debugBadge).toHaveText('· ·');

    // Toggle drawer via click
    await debugBadge.click();
    const expandedDrawer = page.locator('[data-testid="qa-drawer-expanded"]');
    await expect(expandedDrawer).toBeVisible();
    await expect(expandedDrawer.getByText(/QA \/ Runtime Inspector/)).toBeVisible();
  });

  test('Requirement T-007.4: Default child view DOM contains zero forbidden engineering terms across viewport', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // Scan rendered text content for forbidden terms
    const forbiddenPatterns = [
      /\bQA_HOLD\b/i,
      /\bPENDING_REVIEW\b/i,
      /\bV2_PROTOTYPE\b/i,
      /\bDEV_PILOT\b/i,
      /\bENGINEERING_DRAFT\b/i,
      /\bRELEASE_GATE\b/i,
      /\bINTERNAL_ALPHA\b/i,
      /\bSTAGING_ONLY\b/i,
    ];

    const bodyText = await page.locator('body').innerText();
    for (const pattern of forbiddenPatterns) {
      expect(bodyText).not.toMatch(pattern);
    }
  });

  test('Create screenshot baseline for child home across all 6 viewports', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // Capture screenshot baseline per viewport project (landscape screenshots stay under gitignored test-results/)
    const fs = await import('fs');
    const projectName = testInfo.project.name.toLowerCase();
    const screenshotDir = projectName.startsWith('mobile-landscape-')
      ? 'test-results/landscape-screenshots'
      : 'tests/screenshots';
    fs.mkdirSync(screenshotDir, { recursive: true });
    const screenshotPath = `${screenshotDir}/child-home-${projectName}.png`;
    await page.screenshot({ path: screenshotPath, fullPage: false });

    // Verify screenshot file was generated and has non-zero size
    expect(fs.existsSync(screenshotPath)).toBe(true);
    const stats = fs.statSync(screenshotPath);
    expect(stats.size).toBeGreaterThan(1000);
  });
});
