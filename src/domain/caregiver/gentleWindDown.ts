export const WIND_DOWN_STORAGE_KEY = 'sunny_rain_island_v1_wind_down_minutes';
export type WindDownSetting = '15' | '20' | '30' | 'off';
export const WIND_DOWN_SNOOZE_MS = 5 * 60 * 1000;
export const WIND_DOWN_CHANGE_EVENT = 'qy:wind-down-config-changed';
export const CAREGIVER_WIPE_EVENT = 'qy:caregiver-storage-wiped';
export const WIND_DOWN_SPEECH_LINE = '小眼睛看了好一会儿啦，要不要伸个大懒腰、喝口温水歇一歇？';

const DEFAULT_SETTING: WindDownSetting = '20';
const CONSENT_STORAGE_KEY = 'sunny_rain_island_v1_consent';
let eventSetting: WindDownSetting | undefined;
let boundWindow: Window | undefined;

function isWindDownSetting(value: unknown): value is WindDownSetting {
  return value === '15' || value === '20' || value === '30' || value === 'off';
}

function rememberSetting(event: Event): void {
  const setting: unknown = (event as CustomEvent<{ setting?: unknown }>).detail?.setting;
  if (isWindDownSetting(setting)) eventSetting = setting;
}

function forgetSetting(): void {
  eventSetting = DEFAULT_SETTING;
}

// Keep the in-memory preference even while the child page is unmounted for parent settings.
// The listener belongs to the module (one per window), not to a mounted lantern.
function bindSettingEvents(): void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  if (boundWindow === window) return;
  boundWindow?.removeEventListener(WIND_DOWN_CHANGE_EVENT, rememberSetting);
  boundWindow?.removeEventListener(CAREGIVER_WIPE_EVENT, forgetSetting);
  boundWindow = window;
  eventSetting = undefined;
  window.addEventListener(WIND_DOWN_CHANGE_EVENT, rememberSetting);
  window.addEventListener(CAREGIVER_WIPE_EVENT, forgetSetting);
}

bindSettingEvents();

export function readWindDownSetting(): WindDownSetting {
  bindSettingEvents();
  if (eventSetting !== undefined) return eventSetting;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CONSENT_STORAGE_KEY) !== 'no') {
      const stored = localStorage.getItem(WIND_DOWN_STORAGE_KEY);
      if (isWindDownSetting(stored)) return stored;
    }
  } catch {
    // Storage can be unavailable or blocked; the reminder still works in memory.
  }
  return DEFAULT_SETTING;
}

export function getWindDownDurationMs(setting: WindDownSetting): number | null {
  return setting === 'off' ? null : Number(setting) * 60 * 1000;
}
