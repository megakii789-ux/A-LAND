import { test, expect } from '@playwright/test';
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

test.describe('Wave 17 内容开放与家长一键隐藏/恢复管理 E2E 验收', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('a_land_content_audit_overrides_v1');
      localStorage.removeItem('a_land_content_audit_trail_v1');
    });
  });

  test('全流程验证：默认 16 项直接畅玩 -> 家长端一键隐藏蜡笔侦探 -> 儿童端即时受控隐藏 -> 恢复全部默认开放', async ({ page }) => {
    // Step 1: 儿童端默认即可直接进入所有游戏，无“准备中”阻断
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('现在有 4 个小剧场可以玩')).toBeVisible();

    const openGamesBtn = page.getByRole('button', { name: /打开真实动动手探险游戏集/ });
    await expect(openGamesBtn).toBeVisible();
    await openGamesBtn.click();
    await expect(page.getByText('真实动动手探险岛')).toBeVisible();

    await page.getByRole('button', { name: /小船协商/ }).click();
    await expect(page.getByTestId('toy-boat-negotiation-game')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);

    await page.getByRole('button', { name: /蜡笔侦探/ }).click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await page.getByRole('button', { name: '关闭游戏集' }).click();

    // Step 2: 轻点一次确认进入家长教练端 -> 打开内容开放管理
    await unlockParentMode(page);
    const auditTabBtn = page.getByTestId('tab-content-audit');
    await expect(auditTabBtn).toBeVisible();
    await auditTabBtn.click();

    await expect(page.getByText('内容开放管理')).toBeVisible();
    await expect(page.getByText('16 项').first()).toBeVisible();

    // Step 3: 家长一键隐藏「蜡笔小侦探」
    const hideDetectiveBtn = page.getByTestId('audit-toggle-btn-game_crayon_detective');
    await expect(hideDetectiveBtn).toBeVisible();
    await hideDetectiveBtn.click();

    const overrides = await page.evaluate(() => localStorage.getItem('a_land_content_audit_overrides_v1'));
    expect(overrides).not.toBeNull();
    expect(overrides).toContain('game_crayon_detective');

    // Step 4: 返回儿童小岛（再次切回家长端不再重复弹窗），验证小船仍可玩而蜡笔侦探已暂时隐藏
    const returnChildBtn = page.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ });
    await returnChildBtn.click();
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('现在有 3 个小剧场可以玩')).toBeVisible();

    await openGamesBtn.click();
    await page.getByRole('button', { name: /小船协商/ }).click();
    await expect(page.getByTestId('toy-boat-negotiation-game')).toBeVisible({ timeout: 5000 });

    await page.getByRole('button', { name: /蜡笔侦探/ }).click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: '关闭游戏集' }).click();

    // 验证儿童 DOM 不泄露内部工程词汇
    const childDomText = await page.locator('body').innerText();
    expect(childDomText).not.toContain('PENDING_REVIEW');
    expect(childDomText).not.toContain('Fail-Closed');
    expect(childDomText).not.toContain('ContentAuditRegistry');
    expect(childDomText).not.toContain('versionSha256');
    expect(childDomText).not.toContain('QA_HOLD');

    // Step 5: 返回家长端一键恢复全部默认开放（回小岛已自动上锁，需输密码解锁）
    await page.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ }).click();
    await unlockParentGateIfVisible(page);
    await page.getByTestId('tab-content-audit').click();
    await page.getByTestId('reset-audit-defaults-btn').click();
    await expect(page.getByText('已恢复默认设置，全部 16 项成长内容均已对孩子开放。')).toBeVisible();
  });

  test('响应式视口无横向溢出验证：ContentAuditConsole 在 6 视口下 scrollWidth <= innerWidth', async ({ page }) => {
    const viewports = [
      { name: 'Mobile-360', width: 360, height: 640 },
      { name: 'Mobile-390', width: 390, height: 844 },
      { name: 'Mobile-430', width: 430, height: 932 },
      { name: 'Tablet-768', width: 768, height: 1024 },
      { name: 'Tablet-1024', width: 1024, height: 768 },
      { name: 'Desktop-1440', width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await unlockParentMode(page);

      const auditTabBtn = page.getByTestId('tab-content-audit');
      await auditTabBtn.click();
      await expect(page.getByText('内容开放管理')).toBeVisible();

      const overflowInfo = await page.evaluate(() => {
        const docWidth = window.innerWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        return { hasOverflow: scrollWidth > docWidth, scrollWidth, docWidth };
      });
      expect(overflowInfo.hasOverflow, `视口 ${vp.name} 不得发生横向滚动溢出`).toBe(false);

      const resetBtn = page.getByTestId('reset-audit-defaults-btn');
      const box = await resetBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(56);
    }
  });
});
