import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import { ParentDashboard } from '../components/ParentCoach/ParentDashboard';
import { ParentMedalsWall } from '../components/ParentCoach/ParentMedalsWall';
import { OffscreenRelayCard } from '../components/ParentCoach/OffscreenRelayCard';
import { INITIAL_LEAF_SCENARIOS, INITIAL_MEDALS } from '../data/mockData';
import type { ParentMedal } from '../types';
import {
  CAREGIVER_PREFS_STORAGE_KEY,
  CAREGIVER_WIPE_EVENT,
  OFFSCREEN_PACTS_STORAGE_KEY,
  PARENT_MEDALS_STORAGE_KEY,
  WIND_DOWN_CHANGE_EVENT,
  WIND_DOWN_STORAGE_KEY,
  loadCaregiverPrefs,
  saveCaregiverPrefs,
  loadCaregiverWindDownSetting,
  saveCaregiverWindDownSetting,
  loadManualParentMedalIds,
  saveManualParentMedalId,
  wipeAllCaregiverPersistence,
} from '../domain/caregiver/caregiverPersistence';
import type { CaregiverPersistedPrefs, WindDownSetting } from '../domain/caregiver/caregiverPersistence';

const mocks = vi.hoisted(() => ({ app: {
  parentObservations: [], incrementSelfInitiated: vi.fn(), presenceTier: 'A',
  setPresenceTier: vi.fn(), activeHugNotice: false, acknowledgeHug: vi.fn(),
  completedLeaves: [], todayWeather: null, weatherHistory: [], hugEvents: [], medals: [],
  hasLegacySensitiveData: false, clearLegacySensitiveStorage: vi.fn(),
  saveLocal: undefined as boolean | undefined, isDemoMode: undefined as boolean | undefined,
} }));
vi.mock('../context/AppContext', () => ({ useApp: () => mocks.app, useOptionalApp: () => mocks.app }));

const CONSENT = 'sunny_rain_island_v1_consent';
const PREFS: CaregiverPersistedPrefs = {
  consistencyCheckedIds: ['2', '5'], completedWeeklyAction: true, hasUsedPocketTips: true,
};
const MANUAL_ID = 'p-medal-presence-haven';
const keys = [CAREGIVER_PREFS_STORAGE_KEY, WIND_DOWN_STORAGE_KEY, OFFSCREEN_PACTS_STORAGE_KEY, PARENT_MEDALS_STORAGE_KEY];
const source = (relative: string) => fs.readFileSync(path.resolve(process.cwd(), relative), 'utf8');

function makeStorage(values: Map<string, string>) {
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
}

describe('Wave 15 caregiver persistence and offscreen relay', () => {
  const cleanups: Array<() => void> = [];
  let values: Map<string, string>;
  let storage: ReturnType<typeof makeStorage>;
  let browser: EventTarget;
  function track<T extends { unmount: () => void }>(scene: T): T {
    cleanups.push(scene.unmount);
    return scene;
  }
  function tab(scene: ReturnType<typeof mountDashboard>, text: string) {
    return scene.all(node => node.props.role === 'tab' && scene.text(node).includes(text))[0];
  }
  function mountDashboard() {
    return track(renderScene(ParentDashboard, {}));
  }
  function unlocked(scene: ReturnType<typeof mountDashboard>, id: string): boolean | undefined {
    const wall = scene.all(node => node.type === ParentMedalsWall)[0];
    return (wall.props.medals as ParentMedal[]).find(medal => medal.id === id)?.unlocked;
  }

  beforeEach(() => {
    values = new Map();
    storage = makeStorage(values);
    browser = new EventTarget();
    vi.stubGlobal('window', browser);
    vi.stubGlobal('localStorage', storage);
    wipeAllCaregiverPersistence();
    storage.getItem.mockClear();
    storage.setItem.mockClear();
    storage.removeItem.mockClear();
    mocks.app.saveLocal = undefined;
    mocks.app.isDemoMode = undefined;
  });
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    wipeAllCaregiverPersistence();
    vi.unstubAllGlobals();
  });

  it('persists by default when enabled and respects paused CONSENT=no marker', () => {
    values.set(CAREGIVER_PREFS_STORAGE_KEY, JSON.stringify(PREFS));
    values.set(CONSENT, 'yes');
    expect(loadCaregiverPrefs(false).hasUsedPocketTips).toBe(false);
    saveCaregiverPrefs(PREFS, false);
    saveCaregiverWindDownSetting('off', false);
    saveManualParentMedalId(MANUAL_ID, false);
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(loadCaregiverPrefs(false).completedWeeklyAction).toBe(true);
    expect(loadCaregiverWindDownSetting(false)).toBe('off');
    values.set(CONSENT, 'no');
    saveCaregiverPrefs(PREFS, true);
    saveCaregiverWindDownSetting('15', true);
    saveManualParentMedalId(MANUAL_ID, true);
    expect(storage.getItem.mock.calls.every(([key]) => key === CONSENT)).toBe(true);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('persists and rehydrates real prefs, wind-down setting and manual confirmations after storage replacement', () => {
    values.set(CONSENT, 'yes');
    saveCaregiverPrefs(PREFS, true);
    saveCaregiverWindDownSetting('30', true);
    saveManualParentMedalId(MANUAL_ID, true);
    expect(JSON.parse(values.get(CAREGIVER_PREFS_STORAGE_KEY)!)).toMatchObject({ ...PREFS, usedPocketTipIds: ['pocketTips'] });
    expect(values.get(WIND_DOWN_STORAGE_KEY)).toBe('30');
    const reopened = makeStorage(new Map(values));
    vi.stubGlobal('localStorage', reopened);
    expect(loadCaregiverPrefs(true)).toMatchObject(PREFS);
    expect(loadCaregiverWindDownSetting(true)).toBe('30');
    expect(loadManualParentMedalIds(true)).toEqual([MANUAL_ID]);
    const copy = loadCaregiverPrefs(true);
    copy.consistencyCheckedIds.push('3');
    expect(loadCaregiverPrefs(true).consistencyCheckedIds).toEqual(['2', '5']);
  });

  it('isolates demo and unauthorized memory from authorized records, and sanitizes legacy corrupted values', () => {
    values.set(CONSENT, 'yes');
    values.set(CAREGIVER_PREFS_STORAGE_KEY, JSON.stringify({ consistencyCheckedIds: ['5', '5', 'unknown', 2], completedWeeklyAction: 'true', usedPocketTipIds: ['tip-a'] }));
    values.set(WIND_DOWN_STORAGE_KEY, '99');
    values.set(PARENT_MEDALS_STORAGE_KEY, JSON.stringify([{ id: MANUAL_ID, unlocked: true, unlockedAt: '抱抱响应解锁' }]));
    expect(loadCaregiverPrefs(true)).toMatchObject({ consistencyCheckedIds: ['5'], completedWeeklyAction: false, hasUsedPocketTips: true });
    expect(loadCaregiverWindDownSetting(true)).toBe('20');
    expect(loadManualParentMedalIds(true)).toEqual([]);
    storage.getItem.mockClear();
    saveCaregiverPrefs(PREFS, true, true);
    saveCaregiverWindDownSetting('off', true, true);
    saveManualParentMedalId(MANUAL_ID, true, true);
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(loadCaregiverPrefs(true).consistencyCheckedIds).toEqual(['5']);
    expect(loadCaregiverPrefs(false).hasUsedPocketTips).toBe(false);
    expect(loadCaregiverWindDownSetting(true)).toBe('20');
  });

  it('wipe removes every owned key without consent, resets all memory scopes and notifies both consumers', () => {
    values.set(CONSENT, 'yes');
    saveCaregiverPrefs(PREFS, true);
    saveCaregiverPrefs(PREFS, false);
    saveCaregiverPrefs(PREFS, false, true);
    saveCaregiverWindDownSetting('30', true);
    saveCaregiverWindDownSetting('15', false);
    saveManualParentMedalId(MANUAL_ID, true);
    values.set(OFFSCREEN_PACTS_STORAGE_KEY, JSON.stringify(['leaf-cup-size']));
    values.delete(CONSENT);
    const events: string[] = [];
    browser.addEventListener(CAREGIVER_WIPE_EVENT, () => events.push('wipe'));
    browser.addEventListener(WIND_DOWN_CHANGE_EVENT, event => events.push((event as CustomEvent<{ setting: string }>).detail.setting));
    storage.setItem.mockClear();
    wipeAllCaregiverPersistence();
    for (const key of keys) expect(values.has(key)).toBe(false);
    expect(events).toEqual(['wipe', '20']);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(loadCaregiverPrefs(false)).toMatchObject({ consistencyCheckedIds: ['1', '2', '3', '4'], completedWeeklyAction: false, hasUsedPocketTips: false });
    expect(loadCaregiverPrefs(false, true).completedWeeklyAction).toBe(false);
    expect(loadCaregiverWindDownSetting()).toBe('20');
    expect(loadManualParentMedalIds(false)).toEqual([]);
    values.set(CONSENT, 'yes');
    expect(loadCaregiverPrefs(true).hasUsedPocketTips).toBe(false);
    expect(loadManualParentMedalIds(true)).toEqual([]);
  });

  it('publishes each wind-down choice in memory even without local authorization', () => {
    const settings: WindDownSetting[] = [];
    browser.addEventListener(WIND_DOWN_CHANGE_EVENT, event => settings.push((event as CustomEvent<{ setting: WindDownSetting }>).detail.setting));
    const scene = mountDashboard();
    expect(scene.all(node => node.props.role === 'tab')).toHaveLength(11);
    expect(scene.testId('wind-down-opt-20').props['aria-pressed']).toBe(true);
    for (const setting of ['15', '30', 'off', '20'] as const) {
      scene.click(scene.testId(`wind-down-opt-${setting}`));
      expect(scene.testId(`wind-down-opt-${setting}`).props['aria-pressed']).toBe(true);
    }
    expect(settings).toEqual(['15', '30', 'off', '20']);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(scene.all(node => node.type === OffscreenRelayCard)).toHaveLength(1);
    scene.click(tab(scene, '一致性清单'));
    expect(scene.testId('parent-wind-down-selector')).toBeDefined();
    expect(scene.all(node => node.type === OffscreenRelayCard)).toHaveLength(1);
  });

  it('calculates real medals from actual checklist and pocket-tip interactions instead of default unlocked catalog', () => {
    const scene = mountDashboard();
    scene.click(tab(scene, '养育勋章'));
    expect(unlocked(scene, 'p-medal-pocket-scholar')).toBe(false);
    expect(unlocked(scene, 'p-medal-fen-fact')).toBe(false);
    expect(unlocked(scene, 'p-medal-consistency-guard')).toBe(true);
    scene.click(tab(scene, '一致性清单'));
    scene.click(scene.testId('parent-consistency-item-1'));
    scene.click(scene.testId('parent-consistency-item-2'));
    scene.click(tab(scene, '养育勋章'));
    expect(unlocked(scene, 'p-medal-consistency-guard')).toBe(false);
    scene.click(scene.label('打开养育小锦囊'));
    scene.click(tab(scene, '养育勋章'));
    expect(unlocked(scene, 'p-medal-pocket-scholar')).toBe(true);
    scene.click(tab(scene, '微课与特别时光'));
    scene.click(scene.testId('parent-weekly-action-toggle'));
    expect(loadCaregiverPrefs(false).completedWeeklyAction).toBe(true);
    const reopened = mountDashboard();
    reopened.click(tab(reopened, '微课与特别时光'));
    expect(reopened.testId('parent-weekly-action-toggle').props['aria-pressed']).toBe(true);
    wipeAllCaregiverPersistence();
    reopened.rerender();
    expect(reopened.testId('parent-weekly-action-toggle').props['aria-pressed']).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('renders an honest empty relay for unknown leaves and locked medals, and only real entries otherwise', () => {
    const empty = track(renderScene(OffscreenRelayCard, { completedLeaves: ['unknown'], medals: INITIAL_MEDALS }));
    expect(empty.testId('parent-offscreen-relay-card')).toBeDefined();
    expect(empty.testId('parent-offscreen-relay-empty')).toBeDefined();
    const leaf = INITIAL_LEAF_SCENARIOS[0];
    const medal = { ...INITIAL_MEDALS[0], unlocked: true };
    empty.rerender({ completedLeaves: [leaf.id, leaf.id], medals: [medal, medal, INITIAL_MEDALS[1]] });
    expect(empty.testId('parent-offscreen-relay-empty')).toBeUndefined();
    expect(empty.all(node => node.type === 'li')).toHaveLength(2);
    expect(empty.text()).toContain(leaf.offscreenTask.action);
    expect(empty.text()).toContain(leaf.offscreenTask.tipForAdult);
    expect(empty.text()).toContain(medal.offscreenAction);
    expect(empty.text()).toContain(medal.meaning);
    expect(empty.text()).not.toContain(INITIAL_MEDALS[1].title);
  });

  it('retains the 11-tab structure, panel placement, both context wipe routes and linen visual guardrails', () => {
    const dashboard = source('src/components/ParentCoach/ParentDashboard.tsx');
    const card = source('src/components/ParentCoach/OffscreenRelayCard.tsx');
    const context = source('src/context/AppContext.tsx');
    expect(dashboard.match(/role="tab"/g)).toHaveLength(11);
    expect(dashboard.match(/<OffscreenRelayCard /g)).toHaveLength(2);
    expect(dashboard.indexOf('<OffscreenRelayCard ')).toBeGreaterThan(dashboard.indexOf('role="tabpanel"'));
    expect(dashboard).not.toMatch(/consistencyItemsCheckedCount:\s*4|hasUsedPocketTips:\s*true\s*\n\s*\}/);
    expect(context.slice(context.indexOf('const setSaveLocal ='), context.indexOf('const setCareScheduleSaveConsent ='))).toContain('wipeAllCaregiverPersistence()');
    expect(context.slice(context.indexOf('const clearAllData ='))).toContain('wipeAllCaregiverPersistence()');
    for (const text of [dashboard, card]) {
      expect(text).not.toMatch(/text-\[(?:9|10|11)px\]/);
      expect(text).not.toMatch(/\bbg-(?:white|(?:indigo|amber|teal|yellow|pink|rose|emerald|sky|slate|blue|orange|purple)-\d+)/);
    }
  });

  it('supports a legacy window stub without event APIs during mount, unmount, save and wipe', () => {
    vi.stubGlobal('window', { localStorage: storage });
    values.set(CONSENT, 'yes');
    expect(() => {
      const scene = renderScene(ParentDashboard, {});
      scene.unmount();
    }).not.toThrow();
    expect(() => saveCaregiverWindDownSetting('30', true)).not.toThrow();
    expect(values.get(WIND_DOWN_STORAGE_KEY)).toBe('30');
    expect(() => wipeAllCaregiverPersistence()).not.toThrow();
    expect(values.has(WIND_DOWN_STORAGE_KEY)).toBe(false);
    expect(loadCaregiverWindDownSetting()).toBe('20');
  });
});
