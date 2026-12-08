import { expect, type Page } from '@playwright/test';

export const TEST_PARENT_PASSCODE = '2468';
export const PARENT_GATE_DIALOG_NAME = '家长端密码验证';
export const PARENT_PASSCODE_STORAGE_KEY = 'sunny_rain_island_v1_parent_passcode';

export async function unlockParentGateIfVisible(
  page: Page,
  passcode: string = TEST_PARENT_PASSCODE,
  options: { waitMs?: number } = {}
): Promise<void> {
  const gateDialog = page.getByRole('dialog', { name: PARENT_GATE_DIALOG_NAME });
  try {
    await gateDialog.waitFor({ state: 'visible', timeout: options.waitMs ?? 1500 });
  } catch {
    return;
  }

  const pinInput = gateDialog.getByTestId('parent-gate-pin-input');
  await expect(pinInput).toBeVisible();
  await pinInput.fill(passcode);

  const confirmInput = gateDialog.getByTestId('parent-gate-pin-confirm-input');
  if ((await confirmInput.count()) > 0 && (await confirmInput.isVisible().catch(() => false))) {
    await confirmInput.fill(passcode);
  }

  const submitBtn = gateDialog.getByTestId('parent-gate-submit-btn');
  await expect(submitBtn).toBeEnabled();
  await submitBtn.click();
  await expect(gateDialog).toHaveCount(0);
}
