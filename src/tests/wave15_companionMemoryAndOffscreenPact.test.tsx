import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import { INITIAL_LEAF_SCENARIOS, INITIAL_MEDALS } from '../data/mockData';
import { ANIMAL_COMPANIONS } from '../domain/personalization/constants';
import type { MedalRecord } from '../types';
import { FORBIDDEN_ENGINEERING_TERMS, FORBIDDEN_ENGINEERING_PATTERNS } from '../domain/childPureView/forbiddenEngineeringTerms';
import { recordFriendHomeSessionProgress, resetProductExperienceMetrics } from '../domain/cognitive/productExperienceMetrics';
import { speechNarrator } from '../utils/speech';
import { sounds } from '../utils/sound';

const mocks = vi.hoisted(() => ({
  app: {
    personalization: {
      companionId: 'guoguo_squirrel' as string,
      primaryInterest: 'drawing',
      accessibility: { voiceEnabled: true, reducedMotion: false },
    },
    isMuted: false,
    saveLocal: false,
    isDemoMode: false,
    completedLeaves: [] as string[],
    medals: [] as MedalRecord[],
    unlockMedal: vi.fn(),
    updatePersonalization: vi.fn(),
  },
}));
vi.mock('../context/AppContext', () => ({ useApp: () => mocks.app, useOptionalApp: () => mocks.app }));

const CONSENT = 'sunny_rain_island_v1_consent';
const PACTS = 'sunny_rain_island_v1_offscreen_pacts';
const data = new Map<string, string>();
const storage = {
  getItem: vi.fn((key: string) => data.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { data.set(key, String(value)); }),
  removeItem: vi.fn((key: string) => { data.delete(key); }),
  clear: () => data.clear(),
  key: (index: number) => [...data.keys()][index] ?? null,
  get length() { return data.size; },
};
const browser = Object.assign(new EventTarget(), {
  localStorage: storage,
  sessionStorage: storage,
  location: new URL('https://example.test/'),
});
let helper: typeof import('../domain/companions/companionEchoHelper');
let CompanionBanner: typeof import('../components/ChildIsland/CompanionBanner').CompanionBanner;
let MedalsModal: typeof import('../components/ChildIsland/Medals/MedalsModal').MedalsModal;
let ThoughtDetectiveLabModal: typeof import('../components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal').ThoughtDetectiveLabModal;
let CourageHouseModal: typeof import('../components/ChildIsland/CourageHouse/CourageHouseModal').CourageHouseModal;
let DifficultyBreakerModal: typeof import('../components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal').DifficultyBreakerModal;
const open = { isOpen: true, onClose: () => {} };
const mounted: Array<() => void> = [];
const keep = <T extends { unmount: () => void }>(scene: T): T => { mounted.push(scene.unmount); return scene; };
const stampId = (id: string) => `pact-stamp-btn-${id}`;
const unlockedMedal: MedalRecord = { ...INITIAL_MEDALS[0], unlocked: true };
const leaf = INITIAL_LEAF_SCENARIOS.find(item => Boolean(item.offscreenTask?.action))!;
const wipe = () => browser.dispatchEvent(new Event('qy:caregiver-storage-wiped'));

beforeAll(async () => {
  // The suite runs in Node: install a browser-shaped event target before importing
  // the module so its real wipe listener is registered, without adding a DOM dependency.
  vi.stubGlobal('window', browser);
  helper = await import('../domain/companions/companionEchoHelper');
  ({ CompanionBanner } = await import('../components/ChildIsland/CompanionBanner'));
  ({ MedalsModal } = await import('../components/ChildIsland/Medals/MedalsModal'));
  ({ ThoughtDetectiveLabModal } = await import('../components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal'));
  ({ CourageHouseModal } = await import('../components/ChildIsland/CourageHouse/CourageHouseModal'));
  ({ DifficultyBreakerModal } = await import('../components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal'));
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  storage.clear();
  helper.resetStampedPactIds();
  helper.resetLandmarkCompanionEcho();
  resetProductExperienceMetrics();
  storage.setItem.mockClear();
  storage.removeItem.mockClear();
  mocks.app.personalization.companionId = 'guoguo_squirrel';
  mocks.app.isMuted = false;
  mocks.app.saveLocal = false;
  mocks.app.isDemoMode = false;
  mocks.app.medals = [];
  mocks.app.completedLeaves = [];
  vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});
  vi.spyOn(speechNarrator, 'stop').mockImplementation(() => {});
  vi.spyOn(speechNarrator, 'syncWithCompanion').mockImplementation(() => {});
  vi.spyOn(speechNarrator, 'setVoiceEnabled').mockImplementation(() => {});
  vi.spyOn(sounds, 'playClick').mockImplementation(() => {});
  vi.spyOn(sounds, 'playPaperFold').mockImplementation(() => {});
  vi.spyOn(sounds, 'playMagnifierChime').mockImplementation(() => {});
  vi.spyOn(sounds, 'playWoodLatch').mockImplementation(() => {});
  vi.spyOn(sounds, 'playLanternGlow').mockImplementation(() => {});
});
afterEach(() => {
  mounted.splice(0).reverse().forEach(unmount => unmount());
  helper.resetLandmarkCompanionEcho();
  helper.resetStampedPactIds();
  resetProductExperienceMetrics();
  storage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
afterAll(() => { vi.unstubAllGlobals(); });

const remember = (placeId: 'detective' | 'courage' | 'breaker', summary: string) => helper.recordLandmarkCompanionEcho({
  placeId,
  childChoiceSummary: summary,
  companionReactionText: `刚才我们一起看到了${summary}。`,
  eventStage: 'ARRANGED_OR_STARTED',
});
const gameMemory = (summary: string) => recordFriendHomeSessionProgress({
  activeScenarioId: 'test-scenario', currentNodeId: 'test-node', historyNodeIds: [],
  chosenExpressionModes: [], chosenChoiceLabels: [], isCompleted: false,
}, {
  gameId: 'friend_asks_home', scenarioTitle: '绘本情境', childChoiceSummary: summary,
  companionReactionText: `伙伴记得${summary}。`, updatedAt: new Date().toISOString(),
  eventStage: 'ARRANGED_OR_STARTED',
});

describe('Wave 15: companion memory and offscreen pact', () => {
  it('keeps the latest landmark memory in RAM, notifies subscribers and window listeners, and resets', () => {
    const listener = vi.fn();
    const windowListener = vi.fn();
    browser.addEventListener('qy:companion-echo-updated', windowListener);
    const unsubscribe = helper.subscribeLandmarkCompanionEcho(listener);
    try {
      remember('detective', '看线索');
      vi.setSystemTime(new Date('2026-01-01T00:00:01Z'));
      remember('courage', '选姿态');
      vi.setSystemTime(new Date('2026-01-01T00:00:02Z'));
      const echo = remember('breaker', '踩石头');
      expect(helper.getLatestLandmarkCompanionEcho()).toEqual(echo);
      expect(listener).toHaveBeenCalledTimes(3);
      expect(windowListener).toHaveBeenCalledTimes(3);
      expect(storage.setItem).not.toHaveBeenCalled();
      helper.resetLandmarkCompanionEcho();
      expect(listener).toHaveBeenLastCalledWith(null);
      expect(helper.getLatestLandmarkCompanionEcho()).toBeNull();
      unsubscribe();
      remember('detective', '再看线索');
      expect(listener).toHaveBeenCalledTimes(4);
    } finally {
      unsubscribe();
      browser.removeEventListener('qy:companion-echo-updated', windowListener);
    }
  });

  it('refreshes the banner from either source by timestamp, reads the newest greeting only on demand, and clears on wipe', () => {
    const scene = keep(renderScene(CompanionBanner, {}));
    expect(scene.testId('companion-session-memory')).toBeUndefined();
    gameMemory('游戏里的选择');
    scene.rerender();
    expect(scene.text(scene.testId('companion-session-memory'))).toContain('游戏里的选择');
    vi.setSystemTime(new Date('2026-01-01T00:00:01Z'));
    remember('detective', '侦探里的选择');
    scene.rerender();
    expect(scene.text(scene.testId('companion-session-memory'))).toContain('侦探里的选择');
    expect(speechNarrator.speak).not.toHaveBeenCalled();
    scene.click(scene.testId('companion-banner-avatar-btn'));
    expect(speechNarrator.speak).toHaveBeenLastCalledWith(expect.stringContaining('侦探里的选择'), undefined, undefined, expect.objectContaining({ speakerId: 'guoguo_squirrel' }));
    vi.setSystemTime(new Date('2026-01-01T00:00:02Z'));
    gameMemory('更新的游戏选择');
    scene.rerender();
    expect(scene.text(scene.testId('companion-session-memory'))).toContain('更新的游戏选择');
    mocks.app.personalization.companionId = 'beibei_otter';
    mocks.app.isMuted = true;
    vi.mocked(speechNarrator.speak).mockClear();
    scene.rerender();
    scene.click(scene.testId('companion-banner-avatar-btn'));
    expect(speechNarrator.speak).not.toHaveBeenCalled();
    resetProductExperienceMetrics();
    wipe();
    scene.rerender();
    expect(scene.testId('companion-session-memory')).toBeUndefined();
  });

  it('aggregates only real completed leaf tasks and unlocked medals, without duplicates or fabricated entries', () => {
    expect(helper.buildOffscreenPactItems([], [])).toEqual([]);
    expect(helper.buildOffscreenPactItems(['missing'], [{ ...unlockedMedal, unlocked: false }])).toEqual([]);
    const items = helper.buildOffscreenPactItems([leaf.id, leaf.id], [unlockedMedal, unlockedMedal]);
    expect(items).toHaveLength(2);
    expect(items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: `leaf-${leaf.id}`, sourceType: 'leaf', actionText: leaf.offscreenTask!.action }),
      expect.objectContaining({ id: `medal-${unlockedMedal.id}`, sourceType: 'medal', actionText: unlockedMedal.offscreenAction }),
    ]));
  });

  it('keeps paused or demo stamps in RAM and permits durable writes when allowed', () => {
    storage.setItem(CONSENT, 'no');
    storage.setItem.mockClear();
    expect(helper.toggleStampedPactId('leaf-a', true)).toEqual(['leaf-a']);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.getItem(PACTS)).toBeNull();
    storage.setItem(CONSENT, 'yes');
    storage.setItem.mockClear();
    expect(helper.toggleStampedPactId('leaf-b', false)).toEqual(['leaf-a', 'leaf-b']);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(helper.loadStampedPactIds(true)).toEqual([]);
    expect(helper.toggleStampedPactId('medal-c', true)).toEqual(['medal-c']);
    expect(JSON.parse(storage.getItem(PACTS)!)).toEqual(['medal-c']);
    expect(helper.toggleStampedPactId('medal-c', true)).toEqual([]);
    expect(JSON.parse(storage.getItem(PACTS)!)).toEqual([]);
  });

  it('hydrates existing authorized stamps, and wipe clears storage, session stamps and memory', () => {
    storage.setItem(CONSENT, 'yes');
    storage.setItem(PACTS, JSON.stringify(['leaf-a', 'leaf-a', 42]));
    expect(helper.loadStampedPactIds(true)).toEqual(['leaf-a']);
    helper.toggleStampedPactId('session-only', false);
    remember('courage', '折信封');
    wipe();
    expect(storage.getItem(PACTS)).toBeNull();
    expect(helper.loadStampedPactIds(true)).toEqual([]);
    expect(helper.loadStampedPactIds(false)).toEqual([]);
    expect(helper.getLatestLandmarkCompanionEcho()).toBeNull();
  });

  it('uses each of the four real companion names and speaker IDs for the original medal wall', () => {
    mocks.app.medals = [unlockedMedal];
    const scene = keep(renderScene(MedalsModal, open));
    for (const companion of Object.values(ANIMAL_COMPANIONS)) {
      mocks.app.personalization.companionId = companion.id;
      scene.rerender();
      expect(scene.testId('medal-3d-token-showcase')).toBeDefined();
      expect(scene.text()).toContain(`${companion.name}悄悄话`);
      expect(scene.text()).not.toContain('伴伴');
      scene.click(scene.label(`朗读${companion.name}的话`));
      expect(speechNarrator.speak).toHaveBeenLastCalledWith(expect.stringContaining(`${companion.name}对你说：`), undefined, undefined, { speakerId: companion.id, sceneId: 'starlight_medals' });
    }
    vi.mocked(speechNarrator.speak).mockClear();
    mocks.app.isMuted = true;
    scene.rerender();
    scene.click(scene.label('朗读奇奇的话'));
    expect(speechNarrator.speak).not.toHaveBeenCalled();
  });

  it('renders the honest empty page and toggles a pact stamp via the page controls without writing in demo mode', () => {
    mocks.app.saveLocal = true;
    mocks.app.isDemoMode = true;
    storage.setItem(CONSENT, 'yes');
    storage.setItem.mockClear();
    const scene = keep(renderScene(MedalsModal, open));
    scene.click(scene.testId('medals-tab-pacts-btn'));
    expect(scene.testId('medals-offscreen-pact-deck')).toBeDefined();
    expect(scene.testId('medals-pacts-empty')).toBeDefined();
    mocks.app.completedLeaves = [leaf.id];
    scene.rerender();
    expect(scene.testId('medals-pacts-empty')).toBeUndefined();
    const id = stampId(`leaf-${leaf.id}`);
    const control = scene.testId(id);
    expect(control.props.className).toContain('min-h-[56px]');
    expect(control.props.className).toContain('min-w-[56px]');
    vi.mocked(sounds.playPaperFold).mockClear();
    scene.click(control);
    expect(scene.testId(id).props['aria-pressed']).toBe(true);
    expect(sounds.playPaperFold).toHaveBeenCalledTimes(1);
    expect(storage.setItem).not.toHaveBeenCalled();
    wipe();
    scene.rerender();
    expect(scene.testId(id).props['aria-pressed']).toBe(false);
    scene.click(scene.testId('medals-tab-wall-btn'));
    expect(scene.testId('medals-offscreen-pact-deck')).toBeUndefined();
  });

  it('records the actual detective mist interaction, courage posture/envelope, and river stones without storing private text', () => {
    const detective = keep(renderScene(ThoughtDetectiveLabModal, open));
    detective.click(detective.testId('detective-mist-bubble-window_sound'));
    expect(helper.getLatestLandmarkCompanionEcho()).toMatchObject({ placeId: 'detective', eventStage: 'COMPLETED_OBSERVED' });
    expect(helper.getLatestLandmarkCompanionEcho()?.companionReactionText).toContain('松树枝');
    const courage = keep(renderScene(CourageHouseModal, open));
    courage.click(courage.testId('courage-posture-firm'));
    expect(helper.getLatestLandmarkCompanionEcho()).toMatchObject({ placeId: 'courage', eventStage: 'ARRANGED_OR_STARTED' });
    courage.click(courage.label('打开不寄出的信心事抽屉'));
    courage.change(courage.label('写下你的小秘密心事'), '仅供本次测试的私密文字');
    courage.click(courage.testId('courage-envelope-fold-btn'));
    expect(helper.getLatestLandmarkCompanionEcho()).toMatchObject({ placeId: 'courage', eventStage: 'COMPLETED_OBSERVED' });
    expect(JSON.stringify(helper.getLatestLandmarkCompanionEcho())).not.toContain('仅供本次测试的私密文字');
    const breaker = keep(renderScene(DifficultyBreakerModal, open));
    breaker.click(breaker.testId('breaker-pick-diff-blocks-broken'));
    breaker.click(breaker.testId('breaker-step-tab-ze'));
    breaker.click(breaker.testId('breaker-hop-stone-1'));
    expect(helper.getLatestLandmarkCompanionEcho()).toMatchObject({ placeId: 'breaker', eventStage: 'ARRANGED_OR_STARTED' });
    breaker.click(breaker.testId('breaker-hop-bank-btn'));
    expect(helper.getLatestLandmarkCompanionEcho()).toMatchObject({ placeId: 'breaker', eventStage: 'COMPLETED_OBSERVED' });
    expect(storage.getItem(PACTS)).toBeNull();
  });

  it('statically guards all touched child modules against banned hooks, small fonts, bright legacy colors and forbidden terms', () => {
    const childFiles = [
      'src/domain/companions/companionEchoHelper.ts',
      'src/components/ChildIsland/CompanionBanner.tsx',
      'src/components/ChildIsland/Medals/MedalsModal.tsx',
      'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
      'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
      'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
    ];
    for (const file of childFiles) {
      const source = fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');
      expect(source, file).not.toMatch(/\b(?:useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue|useImperativeHandle|useInsertionEffect|useDebugValue|useOptimistic|useActionState)\b/);
      expect(source, file).not.toMatch(/text-\[(?:[0-9](?:\.\d+)?|1[01](?:\.\d+)?)px\]/);
      expect(source, file).not.toMatch(/\bbg-(?:white|(?:indigo|amber|teal|yellow|pink|rose|emerald|sky|slate)-\d+)\b/);
      expect(source, file).not.toMatch(/伴伴|甜甜|小水獭/);
      for (const term of FORBIDDEN_ENGINEERING_TERMS) expect(source, file).not.toContain(term);
      for (const pattern of FORBIDDEN_ENGINEERING_PATTERNS) expect(source, file).not.toMatch(pattern);
      if (file.endsWith('Modal.tsx')) {
        expect(source, file).toContain('role="dialog"');
        expect(source, file).toContain('aria-modal="true"');
      }
    }
  });
});
