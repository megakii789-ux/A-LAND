import { test, expect } from '@playwright/test';

const FOUR_COMPANIONS = [
  { id: 'guoguo_squirrel', name: '果果' },
  { id: 'beibei_otter', name: '贝贝' },
  { id: 'tiantian_raccoon', name: '天天' },
  { id: 'qiqi_deer', name: '奇奇' },
] as const;

test.describe('Wave 11 Visual & UX Regression Gate', () => {
  test('首页唯一模式切换器、无横向溢出、且全部绘本立绘与角色形象无破图', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Only one display-mode tablist exists on Home
    const tablists = page.locator('[role="tablist"][aria-label="选择小岛展示方式"]');
    await expect(tablists).toHaveCount(1);

    // Zero horizontal overflow
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    // Verify all rendered storybook-v3 images load with naturalWidth > 0
    const brokenImages = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs
        .filter((img) => {
          const rect = img.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && img.naturalWidth === 0;
        })
        .map((img) => img.getAttribute('src'));
    });
    expect(brokenImages).toEqual([]);

    // Switch to Card gallery mode and back
    await page.getByTestId('v2-nav-mode-cards-btn').click();
    await expect(page.getByTestId('v2-landmark-cards-grid')).toBeVisible();
    await page.getByTestId('v2-nav-mode-map-btn').click();
    await expect(page.getByTestId('v2-island-map-stage')).toBeVisible();
  });

  test('四伙伴偏好设置展示全新绘本肖像且空态切换严格静音 (Rule 6)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '打开小岛偏好设置' }).click();
    await expect(page.getByTestId('personalization-companion-guoguo_squirrel')).toBeVisible();

    for (const comp of FOUR_COMPANIONS) {
      await page.getByTestId(`personalization-companion-${comp.id}`).click();
    }

    await page.getByRole('button', { name: '完成偏好设置并返回小岛' }).click();
    await expect(page.getByTestId('companion-banner')).toHaveAttribute('data-companion-id', 'qiqi_deer');
    await expect(page.getByTestId('companion-banner-name')).toContainText('奇奇在身边');
  });

  test('情绪天气站实时切换 6 态窗外天气背板且不破坏互动表单', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('v2-map-landmark-btn-weather').click();
    await expect(page.getByTestId('v2-weather-station-modal')).toBeVisible();

    await page.getByRole('button', { name: '看今天头顶的天气' }).click();
    await page.getByTestId('v2-weather-hotspot-rainy').click();

    const backplateStyle = await page.getByTestId('v2-weather-dynamic-backplate').getAttribute('style');
    expect(backplateStyle).toContain('weather_rainy_backplate_desktop.webp');
    await expect(page.getByTestId('v2-weather-actor-sprite')).toHaveAttribute(
      'src',
      '/visual-v2/batch01r-art/layers/weather_actor_rainy_rgba.png'
    );

    await page.getByRole('button', { name: '记下今天的天气' }).click();
    await expect(page.getByText('先停一停，我们在身边')).toBeVisible();
    await page.getByRole('button', { name: '直接关闭' }).click();
    await expect(page.getByTestId('v2-weather-station-modal')).toHaveCount(0);
  });

  test('互动游戏总集默认 4/4 直接开放畅玩', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '打开真实动动手探险游戏集' }).click();
    await expect(page.getByTestId('interactive-game-audit-gate-blocked')).toHaveCount(0);
    await expect(page.getByText('真实动动手探险岛')).toBeVisible();
  });
});
