import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import { AppProvider, useApp } from '../context/AppContext';
import { PrivacyDeclarationModal } from '../components/Privacy/PrivacyDeclarationModal';
import { ParentGateModal } from '../components/ParentGateModal';
import { MedalUnlockedToast } from '../components/ChildIsland/Medals/MedalUnlockedToast';
import { INITIAL_MEDALS } from '../data/mockData';
import type { MedalRecord } from '../types';
import { FORBIDDEN_ENGINEERING_TERMS, FORBIDDEN_ENGINEERING_PATTERNS } from '../domain/childPureView/forbiddenEngineeringTerms';
import {
  PARENT_PASSCODE_STORAGE_KEY,
  grantParentAccess,
  hasParentAccess,
  lockParentAccess,
  resetParentAccessForTesting,
} from '../domain/privacy/parentAccess';
import { getProductExperienceMetrics, resetProductExperienceMetrics, subscribeProductExperienceMetrics, type CompanionSessionMemory } from '../domain/cognitive/productExperienceMetrics';
import { wipeAllCaregiverPersistence } from '../domain/caregiver/caregiverPersistence';
import { sounds, ambientSound } from '../utils/sound';
import { speechNarrator } from '../utils/speech';

// Keep the real provider available for integration; only the isolated scene consumers
// receive the narrow context fixture. Neither the privacy domain nor storage is mocked.
const fixture = vi.hoisted(() => ({
  app: {
    saveLocal: false,
    currentView: 'parent' as 'parent' | 'child',
    isDemoMode: false,
    setSaveLocal: vi.fn<(enabled: boolean) => void>(),
    clearAllData: vi.fn<() => void>(),
    recentUnlockedMedal: null as MedalRecord | null,
    dismissUnlockedMedal: vi.fn<() => void>(),
  },
}));
vi.mock('../context/AppContext', async () => {
  const actual = await vi.importActual<typeof import('../context/AppContext')>('../context/AppContext');
  return { ...actual, useApp: () => fixture.app, useOptionalApp: () => fixture.app };
});

const CHILD_METRICS = 'qingyu_experience_metrics_v1';
const PLAYTEST_METRICS = 'qingyu_experience_metrics_playtest_v1';
const CONSENT = 'sunny_rain_island_v1_consent';
const STATE = 'sunny_rain_island_v1_state';
const PREFS = 'sunny_rain_island_v1_caregiver_prefs';
const PACTS = 'sunny_rain_island_v1_offscreen_pacts';
const WIND = 'sunny_rain_island_v1_wind_down_minutes';
const memory: CompanionSessionMemory = {
  gameId: 'crayon_detective', scenarioTitle: '铅笔线索', eventStage: 'COMPLETED_OBSERVED',
  childChoiceSummary: '查看了铅笔线索', companionReactionText: '我们一起看看线索。',
  updatedAt: '2026-12-02T00:00:00.000Z',
};
const privacyPath = 'src/components/Privacy/PrivacyDeclarationModal.tsx';
const toastPath = 'src/components/ChildIsland/Medals/MedalUnlockedToast.tsx';
const source = (relative: string) => fs.readFileSync(path.resolve(process.cwd(), relative), 'utf8');

function makeStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
}

describe('Wave 16 privacy controls, toast layering and full metrics wipe', () => {
  const cleanups: Array<() => void> = [];
  let storage: Storage;
  const onClose = vi.fn<() => void>();
  function track<T extends { unmount: () => void }>(scene: T): T {
    cleanups.push(scene.unmount);
    return scene;
  }
  function mountPrivacy() {
    return track(renderScene(PrivacyDeclarationModal, { isOpen: true, onClose }));
  }
  function gate(scene: ReturnType<typeof mountPrivacy>) {
    return scene.all(node => node.type === ParentGateModal && node.props.isOpen === true)[0];
  }
  function installExportDocument() {
    const anchor = { href: '', download: '', click: vi.fn() };
    const doc = Object.assign(new EventTarget(), {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
    });
    vi.stubGlobal('document', doc);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:wave16-test');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    return anchor;
  }

  beforeEach(() => {
    storage = makeStorage();
    const browser = Object.assign(new EventTarget(), { localStorage: storage });
    vi.stubGlobal('window', browser);
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', makeStorage());
    vi.spyOn(sounds, 'playClick').mockImplementation(() => {});
    vi.spyOn(sounds, 'playBell').mockImplementation(() => {});
    vi.spyOn(speechNarrator, 'syncWithCompanion').mockImplementation(() => {});
    vi.spyOn(speechNarrator, 'setVoiceEnabled').mockImplementation(() => {});
    vi.spyOn(speechNarrator, 'stop').mockImplementation(() => {});
    vi.spyOn(ambientSound, 'stop').mockImplementation(() => {});
    lockParentAccess();
    resetParentAccessForTesting();
    resetProductExperienceMetrics();
    wipeAllCaregiverPersistence();
    fixture.app.saveLocal = false;
    fixture.app.currentView = 'parent';
    fixture.app.isDemoMode = false;
    fixture.app.recentUnlockedMedal = null;
    fixture.app.setSaveLocal.mockReset();
    fixture.app.clearAllData.mockReset();
    fixture.app.dismissUnlockedMedal.mockReset();
    onClose.mockReset();
  });
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    lockParentAccess();
    resetParentAccessForTesting();
    resetProductExperienceMetrics();
    wipeAllCaregiverPersistence();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('allows direct enabling and pausing of local storage without nested gates', () => {
    grantParentAccess();
    const scene = mountPrivacy();
    expect(scene.text(scene.testId('privacy-save-local-status'))).toContain('已暂停');
    expect(scene.text(scene.testId('privacy-local-storage-control-card'))).toContain('默认在当前设备本地保存');
    scene.click(scene.testId('privacy-save-local-enable-btn'));
    expect(fixture.app.setSaveLocal).toHaveBeenCalledExactlyOnceWith(true);
    expect(gate(scene)).toBeUndefined();
    expect(hasParentAccess()).toBe(true);
    fixture.app.saveLocal = true;
    scene.rerender();
    expect(scene.text(scene.testId('privacy-save-local-status'))).toContain('已开启');
    expect(scene.testId('privacy-save-local-enable-btn')).toBeUndefined();
    scene.click(scene.testId('privacy-save-local-disable-btn'));
    expect(fixture.app.setSaveLocal.mock.calls).toEqual([[true], [false]]);
  });

  it('requires two explicit steps to erase; cancelling preserves data and confirming closes the modal', () => {
    grantParentAccess();
    const scene = mountPrivacy();
    expect(scene.testId('privacy-clear-all-confirm-btn')).toBeUndefined();
    scene.click(scene.testId('privacy-clear-all-btn'));
    expect(fixture.app.clearAllData).not.toHaveBeenCalled();
    scene.click(scene.testId('privacy-clear-all-cancel-btn'));
    expect(scene.testId('privacy-clear-all-confirm-btn')).toBeUndefined();
    expect(fixture.app.clearAllData).not.toHaveBeenCalled();
    scene.click(scene.testId('privacy-clear-all-btn'));
    scene.click(scene.testId('privacy-clear-all-confirm-btn'));
    expect(fixture.app.clearAllData).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('supports direct enable and two-step clear in child view without a nested ParentGateModal', () => {
    fixture.app.currentView = 'child';
    const scene = mountPrivacy();
    expect(scene.text(scene.testId('privacy-save-local-enable-btn'))).toBe('开启本机保存');
    scene.click(scene.testId('privacy-save-local-enable-btn'));
    expect(gate(scene)).toBeUndefined();
    expect(fixture.app.setSaveLocal).toHaveBeenCalledExactlyOnceWith(true);
    scene.click(scene.testId('privacy-clear-all-btn'));
    expect(fixture.app.clearAllData).not.toHaveBeenCalled();
    scene.click(scene.testId('privacy-clear-all-confirm-btn'));
    expect(gate(scene)).toBeUndefined();
    expect(fixture.app.clearAllData).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables opt-in in demo mode even with an unlocked parent', () => {
    grantParentAccess();
    fixture.app.isDemoMode = true;
    const scene = mountPrivacy();
    const enable = scene.testId('privacy-save-local-enable-btn');
    expect(enable.props.disabled).toBe(true);
    // Invoke the handler directly to exercise the defensive guard as well as disabled UI.
    (enable.props.onClick as () => void)();
    scene.rerender();
    expect(fixture.app.setSaveLocal).not.toHaveBeenCalled();
    expect(gate(scene)).toBeUndefined();
  });

  it('real AppProvider clearAllData removes both metrics scopes and caregiver keys without re-persisting', () => {
    storage.setItem(CONSENT, 'yes');
    storage.setItem(PARENT_PASSCODE_STORAGE_KEY, JSON.stringify({ version: 1, alg: 'sha256-iter', salt: '0011223344556677', hash: 'a'.repeat(64), iterations: 2000 }));
    storage.setItem(STATE, JSON.stringify({ completedLeaves: ['fixture-leaf'] }));
    storage.setItem(PREFS, JSON.stringify({ consistencyCheckedIds: ['2'], completedWeeklyAction: true, hasUsedPocketTips: false }));
    storage.setItem(PACTS, JSON.stringify(['medal-breaker-master']));
    storage.setItem(WIND, '15');
    for (const [key, scope] of [[CHILD_METRICS, 'CHILD_SESSION'], [PLAYTEST_METRICS, 'PLAYTEST']] as const) {
      storage.setItem(key, JSON.stringify({ ...getProductExperienceMetrics(scope), completedDetectiveCaseIds: ['case_pencil'], latestCompanionMemory: memory }));
      expect(getProductExperienceMetrics(scope).latestCompanionMemory).toEqual(memory);
      expect(getProductExperienceMetrics(scope).completedDetectiveCaseIds).toEqual(['case_pencil']);
    }
    const provider = track(renderScene(AppProvider, { children: null }));
    const context = () => provider.all(node => Boolean(node.props.value && typeof node.props.value === 'object' && 'clearAllData' in node.props.value))[0].props.value as ReturnType<typeof useApp>;
    expect(context().saveLocal).toBe(true);
    grantParentAccess();
    const published = vi.fn();
    const unsubscribe = subscribeProductExperienceMetrics(published);
    try {
      context().clearAllData();
      provider.rerender();
      expect(context().saveLocal).toBe(false);
      expect(context().currentView).toBe('child');
      expect(hasParentAccess()).toBe(false);
      for (const key of [CONSENT, PARENT_PASSCODE_STORAGE_KEY, STATE, PREFS, PACTS, WIND, CHILD_METRICS, PLAYTEST_METRICS]) expect(storage.getItem(key), key).toBeNull();
      for (const scope of ['CHILD_SESSION', 'PLAYTEST'] as const) {
        expect(getProductExperienceMetrics(scope).latestCompanionMemory).toBeNull();
        expect(getProductExperienceMetrics(scope).completedDetectiveCaseIds).toEqual([]);
      }
      expect(published).toHaveBeenLastCalledWith(expect.objectContaining({ sessionScope: 'CHILD_SESSION', latestCompanionMemory: null, completedDetectiveCaseIds: [] }));
    } finally { unsubscribe(); }
  });

  it('renders the actual fixed toast at z-40 and the parent/privacy dialogs at z-50', () => {
    fixture.app.recentUnlockedMedal = { ...INITIAL_MEDALS[0], unlocked: true };
    const toast = track(renderScene(MedalUnlockedToast, { onOpenMedals: vi.fn() }));
    const outer = toast.all(node => typeof node.props.className === 'string' && node.props.className.includes('fixed bottom-24'))[0];
    expect(outer.props.className).toMatch(/\bz-40\b/);
    expect(outer.props.className).not.toMatch(/\bz-60\b/);
    expect(toast.label('关闭提示')).toBeDefined();
    const parent = track(renderScene(ParentGateModal, { isOpen: true, onClose: vi.fn(), onSuccess: vi.fn() }));
    const privacy = mountPrivacy();
    for (const scene of [parent, privacy]) {
      const dialog = scene.all(node => node.props.role === 'dialog')[0];
      expect(dialog.props.className).toMatch(/\bz-50\b/);
      expect(dialog.props['aria-modal']).toBe('true');
    }
    expect(source('src/components/ChildIsland/Medals/MedalsModal.tsx')).toMatch(/fixed inset-0 z-50/);
  });

  it('clears export timers and expanded confirmation on close and on unmount', () => {
    vi.useFakeTimers();
    const anchor = installExportDocument();
    const scene = mountPrivacy();
    const exportControl = () => scene.all(node => node.type === 'button' && scene.text(node).includes('导出本地配置至本机文件'))[0];
    const baseline = vi.getTimerCount();
    scene.click(exportControl());
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.download).toMatch(/\.json$/);
    expect(scene.text()).toContain('已生成本机下载文件');
    expect(vi.getTimerCount()).toBe(baseline + 1);
    scene.click(scene.testId('privacy-clear-all-btn'));
    scene.rerender({ isOpen: false, onClose });
    expect(vi.getTimerCount()).toBe(baseline);
    scene.rerender({ isOpen: true, onClose });
    expect(scene.testId('privacy-clear-all-confirm-btn')).toBeUndefined();
    expect(scene.testId('privacy-clear-all-btn')).toBeDefined();
    expect(scene.text()).not.toContain('已生成本机下载文件');
    scene.click(exportControl());
    expect(vi.getTimerCount()).toBe(baseline + 1);
    cleanups.pop()?.();
    expect(vi.getTimerCount()).toBe(baseline);
  });

  it('preserves the static 3-hook, low-saturation, touch target, child-language and frozen-file guardrails', () => {
    for (const relative of [privacyPath, toastPath]) {
      const text = source(relative);
      expect(text, relative).not.toMatch(/text-\[(?:9|10|11)px\]/);
      expect(text, relative).not.toMatch(/\bbg-(?:white|(?:indigo|amber|teal|yellow|pink|rose|emerald|sky|slate|blue|orange|purple)-[\w/]+)/);
      expect(text, relative).not.toMatch(/\b(?:useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue)\b/);
      expect(text, relative).not.toMatch(/speechNarrator\s*\.\s*speak\s*\(/);
    }
    const scene = mountPrivacy();
    const text = source(privacyPath);
    expect(text).not.toMatch(/\b(?:window\.confirm|alert)\s*\(/);
    for (const term of FORBIDDEN_ENGINEERING_TERMS) expect(text, term).not.toContain(term);
    for (const pattern of FORBIDDEN_ENGINEERING_PATTERNS) expect(scene.text()).not.toMatch(pattern);
    for (const expanded of [false, true]) {
      if (expanded) scene.click(scene.testId('privacy-clear-all-btn'));
      for (const node of scene.all(item => item.type === 'button')) {
        expect(node.props.className).toContain('min-h-[56px]');
        expect(node.props.className).toContain('min-w-[56px]');
        if (node.props['data-testid']) {
          expect(scene.text(node)).not.toContain('关闭');
          expect(String(node.props['aria-label'] ?? '')).not.toContain('关闭');
        }
      }
      expect(scene.all(node => node.type === 'button' && String(node.props['aria-label'] ?? '').includes('关闭'))).toHaveLength(1);
    }
  });
});
