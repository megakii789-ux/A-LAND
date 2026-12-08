import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import { GentleWindDownLantern } from '../components/ChildIsland/GentleWindDownLantern';
import { IslandHome } from '../components/ChildIsland/IslandHome';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { TRANSFER_SCENARIOS } from '../domain/games/transferScenariosLogic';
import { FORBIDDEN_ENGINEERING_TERMS } from '../domain/childPureView/forbiddenEngineeringTerms';
import { ANIMAL_COMPANIONS } from '../domain/personalization/constants';
import type { AnimalCompanionId } from '../domain/personalization/types';
import {
  CAREGIVER_WIPE_EVENT,
  WIND_DOWN_CHANGE_EVENT,
  WIND_DOWN_SNOOZE_MS,
  WIND_DOWN_SPEECH_LINE,
  WIND_DOWN_STORAGE_KEY,
  getWindDownDurationMs,
  readWindDownSetting,
} from '../domain/caregiver/gentleWindDown';
import type { WindDownSetting } from '../domain/caregiver/gentleWindDown';
import { sounds } from '../utils/sound';
import { speechNarrator } from '../utils/speech';

const mocks = vi.hoisted(() => ({
  app: {
    personalization: { companionId: 'guoguo_squirrel' as AnimalCompanionId },
    isMuted: false,
    childPlace: 'island',
    setChildPlace: vi.fn(),
    requestHug: vi.fn(),
    completedLeaves: [],
    medals: [],
  },
}));
vi.mock('../context/AppContext', () => ({
  useApp: () => mocks.app,
  useOptionalApp: () => mocks.app,
}));

const MINUTE = 60 * 1000;
const CONSENT_KEY = 'sunny_rain_island_v1_consent';
const FILES = [
  'src/domain/caregiver/gentleWindDown.ts',
  'src/components/ChildIsland/GentleWindDownLantern.tsx',
  'src/components/ChildIsland/IslandHome.tsx',
];

function source(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

class VisibilityTarget extends EventTarget {
  hidden = false;
}

describe('Wave 15 gentle wind-down lantern and game inventory', () => {
  const cleanups: Array<() => void> = [];
  let browser: EventTarget;
  let page: VisibilityTarget;
  let storage: Map<string, string>;
  let setItem: ReturnType<typeof vi.fn>;

  function track<T extends { unmount: () => void }>(scene: T): T {
    cleanups.push(scene.unmount);
    return scene;
  }

  function changeSetting(setting: WindDownSetting) {
    browser.dispatchEvent(new CustomEvent(WIND_DOWN_CHANGE_EVENT, { detail: { setting } }));
  }

  function setHidden(hidden: boolean) {
    page.hidden = hidden;
    page.dispatchEvent(new Event('visibilitychange'));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    browser = new EventTarget();
    page = new VisibilityTarget();
    storage = new Map();
    setItem = vi.fn((key: string, value: string) => storage.set(key, value));
    vi.stubGlobal('window', browser);
    vi.stubGlobal('document', page);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem,
      removeItem: (key: string) => storage.delete(key),
    });
    mocks.app.personalization.companionId = 'guoguo_squirrel';
    mocks.app.isMuted = false;
    vi.clearAllMocks();
    vi.spyOn(sounds, 'playLanternGlow').mockImplementation(() => {});
    vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});
    vi.spyOn(speechNarrator, 'stopSession').mockImplementation(() => {});
    // Also bind the preference listener before a parent-only configuration event.
    readWindDownSetting();
  });

  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function mount(onOpenCalm = vi.fn()) {
    return track(renderScene(GentleWindDownLantern, { onOpenCalm }));
  }

  it('reads only valid consented preferences, uses event memory before storage, and never writes', () => {
    expect(readWindDownSetting()).toBe('20');
    expect(['15', '20', '30', 'off'].map((value) => getWindDownDurationMs(value as WindDownSetting)))
      .toEqual([900000, 1200000, 1800000, null]);
    storage.set(WIND_DOWN_STORAGE_KEY, '30');
    expect(readWindDownSetting()).toBe('30');
    storage.set(CONSENT_KEY, 'no');
    expect(readWindDownSetting()).toBe('20');
    storage.set(CONSENT_KEY, 'yes');
    expect(readWindDownSetting()).toBe('30');
    storage.set(WIND_DOWN_STORAGE_KEY, 'invalid');
    expect(readWindDownSetting()).toBe('20');
    changeSetting('15');
    expect(readWindDownSetting()).toBe('15');
    browser.dispatchEvent(new CustomEvent(WIND_DOWN_CHANGE_EVENT, { detail: { setting: 'invalid' } }));
    expect(readWindDownSetting()).toBe('15');
    browser.dispatchEvent(new Event(CAREGIVER_WIPE_EVENT));
    expect(readWindDownSetting()).toBe('20');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('lights exactly at the default active interval and plays one gentle sound only', () => {
    const scene = mount();
    vi.advanceTimersByTime(20 * MINUTE - 1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    expect(sounds.playLanternGlow).toHaveBeenCalledTimes(1);
    expect(speechNarrator.speak).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20 * MINUTE);
    scene.rerender();
    expect(sounds.playLanternGlow).toHaveBeenCalledTimes(1);
  });

  it('renders both child choices with large targets and no clock digits or forced blocking', () => {
    const scene = mount();
    vi.advanceTimersByTime(20 * MINUTE);
    scene.rerender();
    expect(scene.text()).toContain(WIND_DOWN_SPEECH_LINE);
    expect(scene.text()).not.toMatch(/\d/);
    expect(scene.testId('gentle-wind-down-lantern').props.role).toBe('region');
    for (const id of ['wind-down-speak-btn', 'wind-down-rest-btn', 'wind-down-snooze-btn']) {
      const button = scene.testId(id);
      expect(button.props.className).toContain('min-h-[56px]');
      expect(button.props.className).toContain('min-w-[56px]');
      expect(button.props.disabled).not.toBe(true);
      expect(button.props['aria-label'] ?? scene.text(button)).not.toMatch(/\d/);
    }
  });

  it('snoozes for exactly five additional active minutes, then allows another rest or snooze', () => {
    const scene = mount();
    vi.advanceTimersByTime(20 * MINUTE);
    scene.rerender();
    scene.click(scene.testId('wind-down-snooze-btn'));
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(WIND_DOWN_SNOOZE_MS - 1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    expect(sounds.playLanternGlow).toHaveBeenCalledTimes(2);
    scene.click(scene.testId('wind-down-snooze-btn'));
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
  });

  it('excludes hidden time during both the initial interval and snooze', () => {
    const scene = mount();
    vi.advanceTimersByTime(9 * MINUTE);
    setHidden(true);
    vi.advanceTimersByTime(60 * MINUTE);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    setHidden(false);
    vi.advanceTimersByTime(11 * MINUTE);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    scene.click(scene.testId('wind-down-snooze-btn'));
    vi.advanceTimersByTime(2 * MINUTE);
    setHidden(true);
    vi.advanceTimersByTime(10 * MINUTE);
    setHidden(false);
    vi.advanceTimersByTime(3 * MINUTE - 1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
  });

  it('honors off immediately, remembers a parent-only setting, and starts a fresh enabled interval', () => {
    changeSetting('15');
    const scene = mount();
    vi.advanceTimersByTime(15 * MINUTE);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    changeSetting('off');
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(60 * MINUTE);
    expect(sounds.playLanternGlow).toHaveBeenCalledTimes(1);
    changeSetting('30');
    vi.advanceTimersByTime(30 * MINUTE - 1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
  });

  it('recalculates from elapsed foreground time on configuration changes and resets on wipe', () => {
    const scene = mount();
    vi.advanceTimersByTime(16 * MINUTE);
    changeSetting('15');
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    browser.dispatchEvent(new Event(CAREGIVER_WIPE_EVENT));
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(20 * MINUTE - 1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
    vi.advanceTimersByTime(1);
    scene.rerender();
    expect(scene.testId('gentle-wind-down-lantern')).toBeDefined();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('uses the selected companion for explicit reading, respects mute and opens calm on request', () => {
    const onOpenCalm = vi.fn();
    mocks.app.isMuted = true;
    const scene = mount(onOpenCalm);
    vi.advanceTimersByTime(20 * MINUTE);
    scene.rerender();
    expect(sounds.playLanternGlow).not.toHaveBeenCalled();
    expect(scene.testId('wind-down-speak-btn').props.disabled).toBe(true);
    mocks.app.isMuted = false;
    for (const companion of Object.values(ANIMAL_COMPANIONS)) {
      mocks.app.personalization.companionId = companion.id;
      scene.rerender();
      expect(scene.text()).toContain(`${companion.name}点亮了暖暖小夜灯`);
      scene.click(scene.testId('wind-down-speak-btn'));
      expect(speechNarrator.speak).toHaveBeenLastCalledWith(WIND_DOWN_SPEECH_LINE, undefined, undefined, {
        speakerId: companion.id, sceneId: 'calm_corner',
      });
    }
    expect(sounds.playLanternGlow).not.toHaveBeenCalled();
    scene.click(scene.testId('wind-down-rest-btn'));
    expect(onOpenCalm).toHaveBeenCalledTimes(1);
    expect(scene.testId('gentle-wind-down-lantern')).toBeUndefined();
  });

  it('unmount cancels its timer and parent events cannot relight a disposed card', () => {
    const scene = renderScene(GentleWindDownLantern, { onOpenCalm: vi.fn() });
    vi.advanceTimersByTime(10 * MINUTE);
    scene.unmount();
    changeSetting('15');
    vi.advanceTimersByTime(60 * MINUTE);
    expect(sounds.playLanternGlow).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('IslandHome counts the transfer group once even if multiple scenarios are available', () => {
    const firstThree = new Set(['game_crayon_detective', 'game_friend_asks_home', 'game_toy_boat']);
    const transferIds = new Set(TRANSFER_SCENARIOS.map((item) => item.id));
    const originalGetRecord = ContentAuditRegistry.getAuditRecord.bind(ContentAuditRegistry);
    vi.spyOn(ContentAuditRegistry, 'getAuditRecord').mockImplementation((id) => {
      if (transferIds.has(id)) {
        return originalGetRecord('game_toy_boat');
      }
      return originalGetRecord(id);
    });
    const approval = vi.spyOn(ContentAuditRegistry, 'canRenderContent');
    approval.mockImplementation((id) => {
      const key = typeof id === 'string' ? id : (id?.id ?? id?.sceneId ?? id?.contentId ?? '');
      return firstThree.has(key) || transferIds.has(key);
    });
    const scene = track(renderScene(IslandHome, {}));
    expect(scene.text()).toContain('现在有 4 个小剧场可以玩');
    expect(scene.text()).toContain('《独立迁移挑战》(生活小情境)');
    approval.mockImplementation((id) => {
      const key = typeof id === 'string' ? id : (id?.id ?? id?.sceneId ?? id?.contentId ?? '');
      return firstThree.has(key);
    });
    scene.rerender();
    expect(scene.text()).toContain('现在有 3 个小剧场可以玩');
    approval.mockReturnValue(false);
    scene.rerender();
    expect(scene.text()).toContain('小剧场暂未开放');
    expect(scene.all((node) => node.type === GentleWindDownLantern)).toHaveLength(1);
  });

  it('keeps the three-hook, child vocabulary, typography, and palette contracts', () => {
    const disallowedHooks = /\b(useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue)\b/;
    const tinyText = /text-\[(9|10|11)px\]/;
    const legacyBg = /bg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+)/;
    for (const rel of FILES) {
      const content = source(rel);
      expect(content, rel).not.toMatch(disallowedHooks);
      expect(content, rel).not.toMatch(tinyText);
      expect(content, rel).not.toMatch(legacyBg);
      expect(content, rel).not.toContain(['甜', '甜'].join(''));
      for (const term of FORBIDDEN_ENGINEERING_TERMS) {
        expect(content, `${rel}: ${term}`).not.toContain(term);
      }
    }
    const home = source(FILES[2]);
    expect(home).toContain('TRANSFER_SCENARIOS.some(');
    expect(home).toContain("<GentleWindDownLantern onOpenCalm={() => handleOpenPlace('calm')} />");
  });
});
