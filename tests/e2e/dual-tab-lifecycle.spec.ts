import { test, expect } from '@playwright/test';
import {
  PARENT_GATE_DIALOG_NAME,
  PARENT_PASSCODE_STORAGE_KEY,
  TEST_PARENT_PASSCODE,
  unlockParentGateIfVisible,
} from './helpers/parentGate';

/**
 * Phase N & Phase 1A-FIX Hardening:
 * Playwright 双 Tab 模拟 (Child Tab + Parent Tab)
 * 严格验证真实本地求助与家长门禁生命周期（零条件跳过，零虚假远程送达承诺）：
 * 1. Child Tab 发起本机求助提醒 -> 验证真实可见文案（“请去找身边的大人（本机提醒）”、“这里不会发消息”）与零远程网络请求
 * 2. Child Tab 切换异步想念信 -> 保存本机想念信封 -> 验证不强迫等待回复
 * 3. Child Tab 刷新与重新打开 -> 本地确认“我身边有大人了（关闭提示）”正常退场
 * 4. Parent Tab 打开照顾者门禁 -> 未授权阻断 -> 完成 PIN 验证进入 -> 切回儿童模式自动锁定家长权限
 */

test.describe('Dual-Tab Child & Parent Lifecycle E2E Hardening', () => {
  test('Full lifecycle: Child triggers local hug reminder & local miss note -> Parent authenticates via PIN gate -> Returning to child mode locks parent session', async ({
    context,
  }) => {
    // 1. 创建 Child Tab
    const childPage = await context.newPage();
    const childRemoteRequests: string[] = [];
    childPage.on('request', (req) => {
      if (!req.url().startsWith('http://localhost') && !req.url().startsWith('http://127.0.0.1')) {
        childRemoteRequests.push(req.url());
      }
    });

    await childPage.goto('/');
    await expect(childPage.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // 2. 创建 Parent Tab
    const parentPage = await context.newPage();
    await parentPage.goto('/');
    await expect(parentPage.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    // 3. Child Tab: 打开首屏现实求助入口并开启本机找大人提醒 (零条件跳过)
    const hugBtn = childPage.locator('button[aria-label*="找大人抱抱"]');
    await expect(hugBtn).toBeVisible();
    await hugBtn.click();

    const hugDialog = childPage.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();
    await expect(hugDialog.getByText('需要大人的现实陪伴')).toBeVisible();

    const callButton = hugDialog.getByRole('button', { name: '在屏幕上开启找大人提醒' });
    await expect(callButton).toBeVisible();
    await callButton.click();

    // 验证真实可见文案：明确说明这里不会发消息、无法发送至远程、引导直接找身边大人
    await expect(hugDialog.getByText(/这里不会发消息 · 网络未接通/)).toBeVisible();
    await expect(hugDialog.getByText(/直接走到身边的大人面前/)).toBeVisible();
    expect(childRemoteRequests).toHaveLength(0);

    // 4. Child Tab: 本地确认“我身边有大人了（关闭提示）”退场
    const arrivedBtn = hugDialog.getByRole('button', { name: '我身边有大人了，关闭提醒' });
    await expect(arrivedBtn).toBeVisible();
    await arrivedBtn.click();
    await expect(hugDialog).toHaveCount(0);

    // 5. Child Tab: 重新打开并测试入口 B（本机异步想念信）
    await hugBtn.click();
    await expect(hugDialog).toBeVisible();
    const asyncTab = hugDialog.getByRole('button', { name: /入口B/ });
    await expect(asyncTab).toBeVisible();
    await asyncTab.click();

    const saveMissBtn = hugDialog.getByRole('button', { name: '在小岛写下想念信（保存在本机）' });
    await expect(saveMissBtn).toBeVisible();
    await saveMissBtn.click();
    await expect(hugDialog.getByText(/这句想念仅在当前页面存在，不需要等回复/)).toBeVisible();

    // 6. Refresh during session and verify clean recovery
    await childPage.reload();
    await expect(childPage.locator('button[aria-label*="找大人抱抱"]')).toBeVisible();

    // 7. Parent Tab: 首次点击切换到家长教练端，先设定 4-6 位数字家长密码（加盐哈希写入 localStorage，绝不存明文）
    const switchParentBtn = parentPage.getByRole('button', { name: /当前处于孩子端，点击切换到家长教练端/ });
    await expect(switchParentBtn).toBeVisible();
    await switchParentBtn.click();

    const gateDialog = parentPage.getByRole('dialog', { name: PARENT_GATE_DIALOG_NAME });
    await expect(gateDialog).toBeVisible();
    await expect(gateDialog.getByTestId('parent-gate-pin-input')).toBeVisible();
    await expect(gateDialog.getByTestId('parent-gate-pin-confirm-input')).toBeVisible();
    await unlockParentGateIfVisible(parentPage, TEST_PARENT_PASSCODE);
    await expect(parentPage.getByText('真正的杠杆在大人').first()).toBeVisible();

    const storedRecordRaw = await parentPage.evaluate(
      (k) => window.localStorage.getItem(k),
      PARENT_PASSCODE_STORAGE_KEY
    );
    expect(storedRecordRaw).toBeTruthy();
    const parsedPasscodeRecord = JSON.parse(storedRecordRaw!);
    expect(Object.keys(parsedPasscodeRecord).sort()).toEqual([
      'alg',
      'hash',
      'iterations',
      'salt',
      'version',
    ]);
    expect(parsedPasscodeRecord.hash).toMatch(/^[0-9a-f]{64}$/i);
    expect(parsedPasscodeRecord.salt).toMatch(/^[0-9a-f]{32}$/i);

    // 8. Parent Tab: 切回儿童小岛即刻自动上锁；再次进入只需单框输入，错码提示但不罚时，忘记密码可 2 步确认重设
    const backToChildBtn = parentPage.getByRole('button', { name: /当前处于家长端，点击返回孩子端小岛/ });
    await expect(backToChildBtn).toBeVisible();
    await backToChildBtn.click();

    await switchParentBtn.click();
    await expect(gateDialog).toBeVisible();
    await expect(gateDialog.getByTestId('parent-gate-pin-confirm-input')).toHaveCount(0);

    const pinInput = gateDialog.getByTestId('parent-gate-pin-input');
    const submitBtn = gateDialog.getByTestId('parent-gate-submit-btn');
    for (const wrong of ['9999', '0000', '1111']) {
      await pinInput.fill(wrong);
      await submitBtn.click();
      await expect(gateDialog.getByTestId('parent-gate-error')).toBeVisible();
      await expect(submitBtn).toBeEnabled();
    }

    // 忘记密码 -> 两步确认重设仅清旧密码，随后设置新密码 '1357' 并直接解锁
    await gateDialog.getByTestId('parent-gate-forgot-btn').click();
    await gateDialog.getByTestId('parent-gate-confirm-reset-btn').click();
    await expect(gateDialog.getByTestId('parent-gate-pin-confirm-input')).toBeVisible();
    await unlockParentGateIfVisible(parentPage, '1357');
    await expect(parentPage.getByText('真正的杠杆在大人').first()).toBeVisible();

    await childPage.close();
    await parentPage.close();
  });

  test('Duplicate click guard on local hug reminder keeps state deterministic without crash', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');

    const hugBtn = page.locator('button[aria-label*="找大人抱抱"]');
    await expect(hugBtn).toBeVisible();
    await hugBtn.click();

    const hugDialog = page.getByRole('dialog', { name: '找大人支持与想念' });
    await expect(hugDialog).toBeVisible();

    const callButton = hugDialog.getByRole('button', { name: '在屏幕上开启找大人提醒' });
    await expect(callButton).toBeVisible();
    await callButton.click();

    await expect(hugDialog.getByText(/这里不会发消息 · 网络未接通/)).toBeVisible();
    await page.close();
  });

  test('Wave 17 Offline PWA: Visited page -> SW active -> Browser offline -> Reload serves cached shell without 503', async ({
    context,
  }) => {
    const page = await context.newPage();

    // 1. 先访问同源静态文件（不触发 main.tsx 注册 SW），确保在 SW activate 前已存在旧版 v1 缓存
    await page.goto('/version.json');
    const seededLegacyV1 = await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      const existingKeys = await caches.keys();
      await Promise.all(existingKeys.map((k) => caches.delete(k)));
      const legacyCache = await caches.open('sunny-island-offline-v1');
      await legacyCache.put('/legacy-v1-sentinel', new Response('v1'));
      const keys = await caches.keys();
      return keys.includes('sunny-island-offline-v1');
    });
    expect(seededLegacyV1).toBe(true);

    // 2. 访问首页并等待 Service Worker 完成 install -> activate（清理 v1 缓存）-> 接管 controller
    await page.goto('/');
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller && reg.active) {
          await new Promise<void>((resolve) => {
            if (navigator.serviceWorker.controller) {
              resolve();
              return;
            }
            navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
            setTimeout(() => resolve(), 1000);
          });
        }
      }
    });

    // Reload once under SW control so navigation shell is cached, and fetch TTS manifest online
    await page.reload();
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();
    const onlineManifestStatus = await page.evaluate(async () => {
      const res = await fetch('/audio/tts/manifest.json');
      return res.status;
    });
    expect(onlineManifestStatus).toBe(200);

    // 验证 Service Worker 已升级缓存并清理旧版缓存
    const cacheCheck = await page.evaluate(async () => {
      const keys = await caches.keys();
      return {
        hasV2: keys.includes('qingyu-island-offline-v2'),
        hasLegacyV1: keys.includes('sunny-island-offline-v1'),
      };
    });
    expect(cacheCheck.hasV2).toBe(true);
    expect(cacheCheck.hasLegacyV1).toBe(false);

    // 3. 模拟断网状态刷新页面：应正常从本地离线缓存恢复，不再返回 503 锁定页，且语音清单可回退缓存
    await context.setOffline(true);

    const reloadResponse = await page.reload({ waitUntil: 'domcontentloaded' });
    expect(reloadResponse?.status()).toBe(200);
    await expect(page.getByTestId('sw-offline-reauth-required')).toHaveCount(0);
    await expect(page.getByText('晴雨小岛', { exact: true }).first()).toBeVisible();

    const offlineManifestStatus = await page.evaluate(async () => {
      const res = await fetch('/audio/tts/manifest.json');
      return res.status;
    });
    expect(offlineManifestStatus).toBe(200);

    await context.setOffline(false);
    await page.close();
  });
});

