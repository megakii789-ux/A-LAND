export const CAREGIVER_PREFS_STORAGE_KEY = 'sunny_rain_island_v1_caregiver_prefs';
export const WIND_DOWN_STORAGE_KEY = 'sunny_rain_island_v1_wind_down_minutes';
export const OFFSCREEN_PACTS_STORAGE_KEY = 'sunny_rain_island_v1_offscreen_pacts';
export const PARENT_MEDALS_STORAGE_KEY = 'parent_medals_milestones';
export const CAREGIVER_WIPE_EVENT = 'qy:caregiver-storage-wiped';
export const WIND_DOWN_CHANGE_EVENT = 'qy:wind-down-config-changed';
export type WindDownSetting = '15' | '20' | '30' | 'off';

const CONSENT_KEY = 'sunny_rain_island_v1_consent';
const POCKET_TAB_ID = 'pocketTips';
const MANUAL_UNLOCK = '今日践行点亮';
const CHECKLIST_IDS = ['1', '2', '3', '4', '5'];

export interface CaregiverPersistedPrefs {
  consistencyCheckedIds: string[];
  completedWeeklyAction: boolean;
  hasUsedPocketTips: boolean;
  // Section 2 uses IDs; section 3.3 uses a boolean. Retain both representations.
  usedPocketTipIds?: string[];
}

function defaultPrefs(): CaregiverPersistedPrefs {
  return {
    consistencyCheckedIds: ['1', '2', '3', '4'],
    completedWeeklyAction: false,
    hasUsedPocketTips: false,
    usedPocketTipIds: [],
  };
}

function normalizePrefs(value: unknown): CaregiverPersistedPrefs {
  if (!value || typeof value !== 'object') return defaultPrefs();
  const prefs = value as Partial<CaregiverPersistedPrefs>;
  const checked = Array.isArray(prefs.consistencyCheckedIds)
    ? CHECKLIST_IDS.filter(id => prefs.consistencyCheckedIds?.includes(id))
    : defaultPrefs().consistencyCheckedIds;
  const ids = Array.isArray(prefs.usedPocketTipIds)
    ? [...new Set(prefs.usedPocketTipIds.filter(id => typeof id === 'string' && id.length > 0))]
    : [];
  const used = prefs.hasUsedPocketTips === true || ids.length > 0;
  return {
    consistencyCheckedIds: checked,
    completedWeeklyAction: prefs.completedWeeklyAction === true,
    hasUsedPocketTips: used,
    usedPocketTipIds: used && ids.length === 0 ? [POCKET_TAB_ID] : ids,
  };
}

interface CaregiverMemory {
  prefs: CaregiverPersistedPrefs;
  setting: WindDownSetting;
  manualMedalIds: string[];
}

function freshMemory(): CaregiverMemory {
  return { prefs: defaultPrefs(), setting: '20', manualMedalIds: [] };
}

// Never promote unconsented or demo activity into the durable namespace on consent changes.
let sessionMemory = freshMemory();
let demoMemory = freshMemory();
let durableMemory = freshMemory();
let hydratedStorage: Storage | null = null;
let lastPublishedSetting: WindDownSetting = '20';

function authorizedStorage(canPersist: boolean, isDemoMode: boolean): Storage | null {
  if (canPersist !== true || isDemoMode) return null;
  try {
    if (typeof localStorage === 'undefined') return null;
    const storage = localStorage;
    return storage.getItem(CONSENT_KEY) !== 'no' ? storage : null;
  } catch {
    return null;
  }
}

function readJson(storage: Storage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function validSetting(value: unknown): value is WindDownSetting {
  return value === '15' || value === '20' || value === '30' || value === 'off';
}

function manualIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  // Legacy snapshots include auto-unlocked demo defaults. Only explicit manual confirmations count.
  return [...new Set(value.flatMap((record: unknown) => {
    if (!record || typeof record !== 'object') return [];
    const { id, unlocked, unlockedAt } = record as Record<string, unknown>;
    return typeof id === 'string' && unlocked === true && unlockedAt === MANUAL_UNLOCK ? [id] : [];
  }))];
}

function hydrate(storage: Storage): void {
  if (hydratedStorage === storage) return;
  durableMemory = freshMemory();
  durableMemory.prefs = normalizePrefs(readJson(storage, CAREGIVER_PREFS_STORAGE_KEY));
  try {
    const setting = storage.getItem(WIND_DOWN_STORAGE_KEY);
    if (validSetting(setting)) durableMemory.setting = setting;
  } catch {
    // The current session remains usable when browser storage is blocked.
  }
  durableMemory.manualMedalIds = manualIds(readJson(storage, PARENT_MEDALS_STORAGE_KEY));
  hydratedStorage = storage;
}

function selectMemory(canPersist: boolean, isDemoMode: boolean): { memory: CaregiverMemory; storage: Storage | null } {
  const storage = authorizedStorage(canPersist, isDemoMode);
  if (!storage) return { memory: isDemoMode ? demoMemory : sessionMemory, storage: null };
  hydrate(storage);
  return { memory: durableMemory, storage };
}

function write(storage: Storage | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Keep the updated in-memory value if storage is unavailable or full.
  }
}

export function loadCaregiverPrefs(canPersist: boolean, isDemoMode = false): CaregiverPersistedPrefs {
  return normalizePrefs(selectMemory(canPersist, isDemoMode).memory.prefs);
}

export function saveCaregiverPrefs(prefs: CaregiverPersistedPrefs, canPersist: boolean, isDemoMode = false): void {
  const { memory, storage } = selectMemory(canPersist, isDemoMode);
  memory.prefs = normalizePrefs(prefs);
  write(storage, CAREGIVER_PREFS_STORAGE_KEY, JSON.stringify(memory.prefs));
}

// Without an explicit runtime authorization argument, expose only the last published in-memory setting.
export function loadCaregiverWindDownSetting(canPersist?: boolean, isDemoMode = false): WindDownSetting {
  return canPersist === undefined ? lastPublishedSetting : selectMemory(canPersist, isDemoMode).memory.setting;
}

export function publishCaregiverWindDownSetting(setting: WindDownSetting): void {
  lastPublishedSetting = setting;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(WIND_DOWN_CHANGE_EVENT, { detail: { setting } }));
  }
}

export function saveCaregiverWindDownSetting(setting: WindDownSetting, canPersist: boolean, isDemoMode = false): void {
  if (!validSetting(setting)) return;
  const { memory, storage } = selectMemory(canPersist, isDemoMode);
  memory.setting = setting;
  write(storage, WIND_DOWN_STORAGE_KEY, setting);
  publishCaregiverWindDownSetting(setting);
}

export function loadManualParentMedalIds(canPersist: boolean, isDemoMode = false): string[] {
  return [...selectMemory(canPersist, isDemoMode).memory.manualMedalIds];
}

export function saveManualParentMedalId(id: string, canPersist: boolean, isDemoMode = false): void {
  const { memory, storage } = selectMemory(canPersist, isDemoMode);
  memory.manualMedalIds = [...new Set([...memory.manualMedalIds, id])];
  write(storage, PARENT_MEDALS_STORAGE_KEY, JSON.stringify(memory.manualMedalIds.map(medalId => ({
    id: medalId, unlocked: true, unlockedAt: MANUAL_UNLOCK,
  }))));
}

export function wipeAllCaregiverPersistence(): void {
  sessionMemory = freshMemory();
  demoMemory = freshMemory();
  durableMemory = freshMemory();
  hydratedStorage = null;
  // Removal is the deliberate exception to the authorization gate: revocation must erase even after consent is gone.
  for (const key of [CAREGIVER_PREFS_STORAGE_KEY, WIND_DOWN_STORAGE_KEY, OFFSCREEN_PACTS_STORAGE_KEY, PARENT_MEDALS_STORAGE_KEY]) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      // Try the remaining keys even when an individual removal fails.
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function') window.dispatchEvent(new Event(CAREGIVER_WIPE_EVENT));
  publishCaregiverWindDownSetting('20');
}
