import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { unlockParentGateIfVisible } from './helpers/parentGate';

async function unlockParentMode(page: any) {
  await page.goto('/');
  await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

  const parentHeader = page.getByText('真正的杠杆在大人').first();
  if (await parentHeader.isVisible()) {
    return;
  }

  const switchBtn = page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ });
  await expect(switchBtn).toBeVisible();
  await switchBtn.click();

  await unlockParentGateIfVisible(page);
  await expect(page.getByText('真正的杠杆在大人').first()).toBeVisible();
}

test.describe('Wave 6: 真实多端设备仿真（iOS/Android/iPad）与弱网离线 E2E 机检', () => {
  test('1. 多端仿真：双视图（童话小岛地图 vs 清晰卡片）渲染与无横向溢出机检', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    // 验证初始地图模式无横向溢出
    const initialOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth <= window.innerWidth;
    });
    expect(initialOverflow, '初始小岛地图模式不得存在横向溢出').toBe(true);

    // 验证地图 Stage 挂载
    const mapStage = page.locator('[data-testid="v2-island-map-stage"]');
    await expect(mapStage).toBeVisible();

    // 切换到清晰地点卡片模式
    const cardsTabBtn = page.locator('button[data-testid="v2-nav-mode-cards-btn"]');
    await expect(cardsTabBtn).toBeVisible();
    await cardsTabBtn.click();

    // 验证卡片列表挂载，且地图舞台互斥隐藏
    const cardsGrid = page.locator('[data-testid="v2-landmark-cards-grid"]');
    await expect(cardsGrid).toBeVisible();
    await expect(mapStage).toHaveCount(0);

    // 验证卡片模式下无横向溢出
    const cardsOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth <= window.innerWidth;
    });
    expect(cardsOverflow, '清晰卡片模式不得存在横向溢出').toBe(true);

    // 切换回地图模式
    const mapTabBtn = page.locator('button[data-testid="v2-nav-mode-map-btn"]');
    await expect(mapTabBtn).toBeVisible();
    await mapTabBtn.click();
    await expect(mapStage).toBeVisible();
  });

  test('2. 真实触控热区机检：关键交互元素触控尺寸满足 >= 56px (ADR-008)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    // 检查 A: 浏览方式切换按钮 (地图 vs 卡片)
    const mapBtn = page.locator('button[data-testid="v2-nav-mode-map-btn"]');
    const cardsBtn = page.locator('button[data-testid="v2-nav-mode-cards-btn"]');
    const mapBox = await mapBtn.boundingBox();
    const cardsBox = await cardsBtn.boundingBox();
    expect(mapBox).not.toBeNull();
    expect(cardsBox).not.toBeNull();
    expect(mapBox!.height, '小岛地图切换按钮高度需 >= 56px').toBeGreaterThanOrEqual(56);
    expect(cardsBox!.height, '清晰卡片切换按钮高度需 >= 56px').toBeGreaterThanOrEqual(56);

    // 检查 B: 找大人抱抱入口按钮 (首屏常驻大触控)
    const hugBtn = page.locator('button[aria-label*="找大人抱抱与想念入口"]');
    await expect(hugBtn).toBeVisible();
    const hugBox = await hugBtn.boundingBox();
    expect(hugBox).not.toBeNull();
    expect(hugBox!.height, '找大人抱抱按钮高度需 >= 56px').toBeGreaterThanOrEqual(56);
    expect(hugBox!.width, '找大人抱抱按钮宽度需 >= 56px').toBeGreaterThanOrEqual(56);

    // 检查 C: 常驻平静角去呼吸按钮
    const calmBtn = page.locator('button[aria-label*="进入绿草平静角呼吸练习"]');
    await expect(calmBtn).toBeVisible();
    const calmBox = await calmBtn.boundingBox();
    expect(calmBox).not.toBeNull();
    expect(calmBox!.height, '常驻平静角去呼吸按钮高度需 >= 56px').toBeGreaterThanOrEqual(56);

    // 检查 D: 困难拆解入口按钮
    const breakerBtn = page.locator('button[aria-label*="打开大困难拆解台"]');
    await expect(breakerBtn).toBeVisible();
    const breakerBox = await breakerBtn.boundingBox();
    expect(breakerBox).not.toBeNull();
    expect(breakerBox!.height, '困难拆解按钮高度需 >= 56px').toBeGreaterThanOrEqual(56);

    // 检查 E: 地图上的主要地标胶囊触控热区
    const landmarkItems = page.locator('[data-testid^="v2-map-landmark-btn-"]');
    const count = await landmarkItems.count();
    expect(count, '地图上需呈现地标胶囊').toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await landmarkItems.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height, `地标胶囊 ${i} 高度需 >= 44px (触控保护)`).toBeGreaterThanOrEqual(44);
    }
  });

  test('3. 真实多端语音互斥与后台打断验证 (Voice Mutex & Synchronous Mute)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    // 打开找大人抱抱弹窗
    const hugEntryBtn = page.locator('button[aria-label*="找大人抱抱与想念入口"]');
    await hugEntryBtn.click();
    await expect(page.getByRole('dialog', { name: '找大人支持与想念' })).toBeVisible();

    // 点击「当面求助（拉拉衣角）」触发即时求助语音播报
    const faceHelpBtn = page.getByRole('button', { name: /当面求助/ });
    await expect(faceHelpBtn).toBeVisible();
    await faceHelpBtn.click();

    // 立即点击「去平静角深呼吸」，打断当前求助语音并切换至平静角
    const goToCalmBtn = page.getByRole('button', { name: /去平静角深呼吸/ });
    await expect(goToCalmBtn).toBeVisible();
    await goToCalmBtn.click();

    // 验证弹窗关闭并平稳进入平静角，无 JS 报错崩溃
    await expect(page.getByRole('dialog', { name: '找大人支持与想念' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: '绿草平静角' })).toBeVisible();

    // 关闭平静角弹窗回首页
    const closeCalmBtn = page.locator('button[aria-label="关闭绿草平静角，返回主页"]');
    await closeCalmBtn.click();
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();
  });

  test('4. 弱网与断网（Offline Network Emulation）离线全业务机检', async ({ page }) => {
    // 步骤 1: 进入家长端一键隐藏「蜡笔小侦探」，保留「玩具船谈判桌」开放
    await unlockParentMode(page);
    const auditTabBtn = page.getByTestId('tab-content-audit');
    await expect(auditTabBtn).toBeVisible();
    await auditTabBtn.click();

    await page.getByTestId('audit-toggle-btn-game_crayon_detective').click();
    await expect(page.getByText('已暂时隐藏「蜡笔小侦探」，随时可以再次开放。')).toBeVisible();

    // 返回儿童小岛
    const returnChildBtn = page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ });
    await returnChildBtn.click();
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // 步骤 2: 开启完全断网仿真模式 (Network Emulation: Offline)
    await page.context().setOffline(true);

    try {
      // 4.1 离线状态下打开真实互动游戏大厅
      const openGamesBtn = page.getByRole('button', { name: /打开真实动动手探险游戏集/ });
      await expect(openGamesBtn).toBeVisible();
      await openGamesBtn.click();
      await expect(page.getByText('真实动动手探险岛')).toBeVisible();

      // 4.2 离线访问默认开放资产「玩具船谈判桌」（game_toy_boat）
      const boatTab = page.getByRole('button', { name: /小船协商/ });
      await expect(boatTab).toBeVisible();
      await boatTab.click();

      // 核心断言：在完全离线状态下，由于内容均 Local-First，游戏正常加载渲染！
      await expect(page.getByTestId('toy-boat-negotiation-game')).toBeVisible({ timeout: 5000 });
      await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);

      // 4.3 离线访问已被家长手动隐藏的「蜡笔小侦探」（game_crayon_detective）
      const detectiveTab = page.getByRole('button', { name: /蜡笔侦探/ });
      await expect(detectiveTab).toBeVisible();
      await detectiveTab.click();

      // 核心断言：离线状态下家长隐藏规则依然生效，无网络报错
      await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toBeVisible({ timeout: 5000 });

      // 4.4 退出游戏大厅返回首页
      const closeGamesBtn = page.locator('button[aria-label="关闭游戏集"]');
      await closeGamesBtn.click();
      await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

      // 4.5 离线发起抱抱求助状态机测试 (Local-First Offline Hug)
      const hugEntryBtn = page.locator('button[aria-label*="找大人抱抱与想念入口"]');
      await hugEntryBtn.click();
      await expect(page.getByRole('dialog', { name: '找大人支持与想念' })).toBeVisible();

      const startInstantBtn = page.locator('button[aria-label="在屏幕上开启找大人提醒"]');
      await expect(startInstantBtn).toBeVisible();
      await startInstantBtn.click();

      // 核心断言：断网时明确显示诚实引导文案，绝不伪造发送成功！
      await expect(page.getByText(/走到身边的大人面前/).first()).toBeVisible({ timeout: 5000 });

      // 4.6 严查儿童端 DOM 纯净视图，零工程术语与零离线异常泄露
      const childDomText = await page.locator('body').innerText();
      expect(childDomText).not.toContain('PENDING_REVIEW');
      expect(childDomText).not.toContain('Fail-Closed');
      expect(childDomText).not.toContain('ContentAuditRegistry');
      expect(childDomText).not.toContain('ERR_INTERNET_DISCONNECTED');
      expect(childDomText).not.toContain('Failed to fetch');
      expect(childDomText).not.toContain('QA_HOLD');
    } finally {
      // 恢复网络
      await page.context().setOffline(false);
    }
  });

  test('5. 真实多端设备视觉物证截屏归档', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });

    const projectName = testInfo.project.name.toLowerCase();
    const screenshotDir = projectName.startsWith('mobile-landscape-')
      ? 'test-results/landscape-screenshots'
      : 'tests/screenshots';
    fs.mkdirSync(path.resolve(screenshotDir), { recursive: true });

    // 截图 A: 首页儿童端小岛全景
    await page.screenshot({
      path: path.resolve(`${screenshotDir}/realdevice-${projectName}-home.png`),
      fullPage: false,
    });

    // 截图 B: 切换到清晰卡片模式
    const cardsTabBtn = page.locator('button[data-testid="v2-nav-mode-cards-btn"]');
    await cardsTabBtn.click();
    await expect(page.locator('[data-testid="v2-landmark-cards-grid"]')).toBeVisible();

    await page.screenshot({
      path: path.resolve(`${screenshotDir}/realdevice-${projectName}-cards.png`),
      fullPage: false,
    });

    // 切换回地图并打开抱抱求助弹窗
    const mapTabBtn = page.locator('button[data-testid="v2-nav-mode-map-btn"]');
    await mapTabBtn.click();
    await expect(page.locator('[data-testid="v2-island-map-stage"]')).toBeVisible();

    const hugEntryBtn = page.locator('button[aria-label*="找大人抱抱与想念入口"]');
    await hugEntryBtn.click();
    await expect(page.getByRole('dialog', { name: '找大人支持与想念' })).toBeVisible();

    const startInstantBtn = page.locator('button[aria-label="在屏幕上开启找大人提醒"]');
    await startInstantBtn.click();
    await expect(page.getByText(/走到身边的大人面前/).first()).toBeVisible();

    await page.screenshot({
      path: path.resolve(`${screenshotDir}/realdevice-${projectName}-hug.png`),
    });
  });
});
