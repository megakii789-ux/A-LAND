import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import {
  clearPrebakedTtsManifestForTest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';
import { ANIMAL_COMPANIONS, type AnimalCompanionId } from '../domain/personalization';
import {
  AdventureSmartCoach,
  deriveAdventureSmartCoachAdvice,
  type AdventureGameId,
  type SmartCoachInput,
} from '../components/InteractiveGames/AdventureSmartCoach';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';
import { TransferScenariosModal } from '../components/InteractiveGames/TransferLab/TransferScenariosModal';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { sounds } from '../utils/sound';

const ROOT = process.cwd();

function readRel(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), 'utf8');
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const ALL_COMPANION_IDS: readonly AnimalCompanionId[] = [
  'guoguo_squirrel',
  'beibei_otter',
  'tiantian_raccoon',
  'qiqi_deer',
];

const WAVE25_CHILD_AND_SHARED_TSX_FILES = [
  // M1
  'src/components/InteractiveGames/AdventureSmartCoach.tsx',
  'src/components/InteractiveGames/StorybookPresentation.tsx',
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
  // M2
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
  // M3
  'src/components/ChildIsland/IslandHome.tsx',
  'src/components/ChildIsland/CompanionBanner.tsx',
  'src/components/ChildIsland/AlwaysReachableCalmCard.tsx',
  'src/components/ChildIsland/HugButton.tsx',
  'src/visual-v2/IslandMapV2.tsx',
  'src/visual-v2/LivingStorybookStageOverlay.tsx',
  // M4a
  'src/components/common/StorybookPageDeck.tsx',
  'src/components/common/StorybookStageShell.tsx',
  'src/components/ChildIsland/HugSupportEntry.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/CalmCornerModal.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  // M4b
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
] as const;

const WAVE25_ADVENTURE_GAME_FILES = [
  'src/components/InteractiveGames/AdventureSmartCoach.tsx',
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
] as const;

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

interface TreeNode {
  type: any;
  props: Record<string, any>;
  children: Array<TreeNode | string>;
}

/**
 * Node tree renderer enforcing the React 3-Hook whitelist (useState / useRef / useEffect only)
 * while supporting AppProvider context reads.
 */
function createWave25TreeRenderer(initialElement: React.ReactElement) {
  const instances = new Map<
    string,
    { hooks: Array<{ tag: string; value?: any; deps?: any; cleanup?: any }>; hookIndex: number }
  >();
  const pendingEffects: Array<() => void> = [];
  const contextStack: Array<{ context: any; value: any }> = [];
  let currentElement = initialElement;
  let latestTree: any = null;
  let dirty = false;

  const reactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  function areDepsEqual(prev?: ReadonlyArray<any>, next?: ReadonlyArray<any>): boolean {
    if (!prev || !next || prev.length !== next.length) return false;
    return prev.every((v, i) => Object.is(v, next[i]));
  }

  function readContext(context: any) {
    for (let i = contextStack.length - 1; i >= 0; i--) {
      if (contextStack[i].context === context) return contextStack[i].value;
    }
    return context._currentValue;
  }

  function createDispatcher(instance: { hooks: any[]; hookIndex: number }, compName: string) {
    const reject = (hookName: string) => () => {
      throw new Error(`Disallowed hook ${hookName} called in ${compName}`);
    };
    return {
      useState(initialState: any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({
            tag: 'state',
            value: typeof initialState === 'function' ? initialState() : initialState,
          });
        }
        const cell = instance.hooks[idx];
        return [
          cell.value,
          (updater: any) => {
            const next = typeof updater === 'function' ? updater(cell.value) : updater;
            if (!Object.is(cell.value, next)) {
              cell.value = next;
              dirty = true;
            }
          },
        ];
      },
      useRef(initialValue: any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({ tag: 'ref', value: { current: initialValue } });
        }
        return instance.hooks[idx].value;
      },
      useEffect(create: () => (() => void) | void, deps?: ReadonlyArray<any>) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          const cell: any = { tag: 'effect', deps };
          instance.hooks.push(cell);
          pendingEffects.push(() => {
            cell.cleanup = create();
          });
          return;
        }
        const cell = instance.hooks[idx];
        if (!areDepsEqual(cell.deps, deps)) {
          cell.deps = deps;
          pendingEffects.push(() => {
            if (typeof cell.cleanup === 'function') cell.cleanup();
            cell.cleanup = create();
          });
        }
      },
      useContext(context: any) {
        return readContext(context);
      },
      useCallback: reject('useCallback'),
      useMemo: reject('useMemo'),
      useId: reject('useId'),
      useLayoutEffect: reject('useLayoutEffect'),
      useReducer: reject('useReducer'),
      useSyncExternalStore: reject('useSyncExternalStore'),
      useTransition: reject('useTransition'),
      useDeferredValue: reject('useDeferredValue'),
    };
  }

  function renderNode(node: any, pathKey: string, seen: Set<string>): any {
    if (node === null || node === undefined || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((c, i) => renderNode(c, `${pathKey}.${i}`, seen));
    if (!React.isValidElement(node)) return null;

    const el = node as React.ReactElement<any>;
    const type: any = el.type;
    if (type === React.Fragment) return renderNode(el.props.children, `${pathKey}.frag`, seen);
    if (typeof type === 'object' && type !== null && ('_context' in type || '$$typeof' in type)) {
      const ctx = type._context || type;
      if ('value' in el.props) {
        contextStack.push({ context: ctx, value: el.props.value });
        try {
          return renderNode(el.props.children, `${pathKey}.ctx`, seen);
        } finally {
          contextStack.pop();
        }
      }
    }
    if (typeof type === 'function') {
      const compName = type.displayName || type.name || 'Anonymous';
      const key = `${pathKey}:${compName}${el.key !== null ? `:${el.key}` : ''}`;
      seen.add(key);
      let inst = instances.get(key);
      if (!inst) {
        inst = { hooks: [], hookIndex: 0 };
        instances.set(key, inst);
      }
      inst.hookIndex = 0;
      const prevH = reactInternals.H;
      reactInternals.H = createDispatcher(inst, compName);
      let child: any;
      try {
        child = type(el.props);
      } finally {
        reactInternals.H = prevH;
      }
      return renderNode(child, key, seen);
    }

    const refProp = el.props?.ref;
    if (refProp && typeof refProp === 'object' && 'current' in refProp && !refProp.current) {
      refProp.current = {
        getBoundingClientRect: () => ({
          left: 0,
          top: 0,
          width: 360,
          height: 220,
          right: 360,
          bottom: 220,
        }),
        dataset: {},
        style: {},
        scrollTop: 0,
      };
    }

    const children = renderNode(el.props.children, `${pathKey}.${String(type)}`, seen);
    return {
      type,
      props: el.props,
      children: Array.isArray(children) ? children : children !== null ? [children] : [],
    };
  }

  function flushRender() {
    for (let pass = 0; pass < 10; pass++) {
      dirty = false;
      const seen = new Set<string>();
      latestTree = renderNode(currentElement, 'root', seen);
      for (const [k, inst] of Array.from(instances.entries())) {
        if (!seen.has(k)) {
          inst.hooks.forEach((h) => h.tag === 'effect' && typeof h.cleanup === 'function' && h.cleanup());
          instances.delete(k);
        }
      }
      const effects = pendingEffects.splice(0, pendingEffects.length);
      effects.forEach((fn) => fn());
      if (!dirty && pendingEffects.length === 0) break;
    }
  }

  flushRender();

  function findAll(predicate: (node: TreeNode) => boolean): TreeNode[] {
    const out: TreeNode[] = [];
    function walk(node: any) {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (typeof node === 'object' && node.type) {
        if (predicate(node)) out.push(node);
        walk(node.children);
      }
    }
    walk(latestTree);
    return out;
  }

  return {
    rerender(nextEl: React.ReactElement) {
      currentElement = nextEl;
      flushRender();
    },
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
    findAll,
    fire(node: TreeNode | null, eventName: string, payload: Record<string, any> = {}) {
      if (!node || typeof node.props[eventName] !== 'function') {
        throw new Error(`Missing handler ${eventName}`);
      }
      node.props[eventName]({
        preventDefault: () => {},
        stopPropagation: () => {},
        ...payload,
      });
      flushRender();
    },
    unmount() {
      for (const inst of instances.values()) {
        inst.hooks.forEach((h) => h.tag === 'effect' && typeof h.cleanup === 'function' && h.cleanup());
      }
      instances.clear();
    },
  };
}

describe('Wave 25 Adventure 3D Diorama, Smart Coach & Multi-Viewport Calibration Contracts', () => {
  beforeEach(() => {
    const localMock = createMemoryStorage();
    const sessionMock = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: localMock, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: sessionMock, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: localMock,
        sessionStorage: sessionMock,
        innerWidth: 360,
        innerHeight: 640,
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
        matchMedia: () => ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
        scrollTo: () => {},
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
      },
      configurable: true,
    });
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    ContentAuditRegistry.resetToDefault();
    clearPrebakedTtsManifestForTest();
    vi.restoreAllMocks();
  });

  it('1. deriveAdventureSmartCoachAdvice covers all 4 games × all 4 authoritative companions without judgment/scoring words', () => {
    const gameScenarios: Array<{
      gameId: AdventureGameId;
      cases: Array<{
        label: string;
        input: Omit<SmartCoachInput, 'gameId' | 'companionId'>;
        expectedPulseTarget: string;
        expectedMood: 'curious' | 'gentle' | 'cheering' | 'protective';
      }>;
    }> = [
      {
        gameId: 'detective',
        cases: [
          { label: 'initial hypothesis', input: { hasInitialHypothesis: false }, expectedPulseTarget: 'initial-hypothesis', expectedMood: 'curious' },
          { label: 'explore scene (spotlight off)', input: { hasInitialHypothesis: true, inspectedClueCount: 0, isSpotlightOn: false }, expectedPulseTarget: 'scene-hotspot', expectedMood: 'curious' },
          { label: 'explore scene (spotlight on)', input: { hasInitialHypothesis: true, inspectedClueCount: 0, isSpotlightOn: true }, expectedPulseTarget: 'scene-hotspot', expectedMood: 'curious' },
          { label: 'find key evidence', input: { hasInitialHypothesis: true, inspectedClueCount: 2, hasKeyEvidence: false }, expectedPulseTarget: 'key-hotspot', expectedMood: 'curious' },
          { label: 'sort clues in basket', input: { hasInitialHypothesis: true, inspectedClueCount: 2, hasKeyEvidence: true, sortedCount: 1 }, expectedPulseTarget: 'clue-basket', expectedMood: 'gentle' },
          { label: 'revise hypothesis', input: { hasInitialHypothesis: true, inspectedClueCount: 3, hasKeyEvidence: true, sortedCount: 2, hasRevisedHypothesis: false }, expectedPulseTarget: 'revise-hypothesis', expectedMood: 'gentle' },
          { label: 'choose action', input: { hasInitialHypothesis: true, inspectedClueCount: 3, hasKeyEvidence: true, sortedCount: 2, hasRevisedHypothesis: true, hasChosenAction: false }, expectedPulseTarget: 'next-action', expectedMood: 'cheering' },
          { label: 'case complete', input: { isCaseComplete: true }, expectedPulseTarget: 'case-complete', expectedMood: 'cheering' },
        ],
      },
      {
        gameId: 'toy_boat',
        cases: [
          { label: 'sluice lever coop', input: { boatExecutionPhase: 'PLANNING', upstreamSluiceOpen: true, downstreamSluiceOpen: false }, expectedPulseTarget: 'sluice-lever', expectedMood: 'curious' },
          { label: 'predict outcome', input: { boatExecutionPhase: 'PLANNING', hasPredictedOutcome: false }, expectedPulseTarget: 'boat-predict', expectedMood: 'curious' },
          { label: 'ready to launch', input: { boatExecutionPhase: 'PLANNING', upstreamSluiceOpen: true, downstreamSluiceOpen: true, hasPredictedOutcome: true }, expectedPulseTarget: 'boat-launch', expectedMood: 'cheering' },
          { label: 'sailing', input: { boatExecutionPhase: 'RUNNING' }, expectedPulseTarget: 'boat-waterway', expectedMood: 'gentle' },
          { label: 'observed result', input: { boatExecutionPhase: 'OBSERVED_RESULT' }, expectedPulseTarget: 'boat-observed', expectedMood: 'cheering' },
        ],
      },
      {
        gameId: 'friend_asks',
        cases: [
          { label: 'round 1', input: { friendRoundNumber: 1 }, expectedPulseTarget: 'friend-choice', expectedMood: 'gentle' },
          { label: 'round 2+', input: { friendRoundNumber: 2 }, expectedPulseTarget: 'friend-choice', expectedMood: 'protective' },
          { label: 'safety active', input: { friendIsSafetyActive: true }, expectedPulseTarget: 'friend-safety-shield', expectedMood: 'protective' },
          { label: 'paused voluntarily', input: { friendPausedVoluntarily: true }, expectedPulseTarget: 'friend-paused', expectedMood: 'protective' },
          { label: 'terminal complete', input: { friendIsTerminal: true }, expectedPulseTarget: 'friend-complete', expectedMood: 'cheering' },
        ],
      },
      {
        gameId: 'transfer',
        cases: [
          { label: 'no choices yet', input: { transferChosenCount: 0, transferOutcomeShown: false }, expectedPulseTarget: 'transfer-option', expectedMood: 'curious' },
          { label: 'ready to submit', input: { transferChosenCount: 2, transferOutcomeShown: false }, expectedPulseTarget: 'transfer-submit', expectedMood: 'cheering' },
          { label: 'outcome retry', input: { transferChosenCount: 1, transferOutcomeShown: true, transferTaskStatus: 'ATTEMPTED' }, expectedPulseTarget: 'transfer-option', expectedMood: 'gentle' },
          { label: 'outcome independent', input: { transferChosenCount: 2, transferOutcomeShown: true, transferTaskStatus: 'COMPLETED_INDEPENDENT' }, expectedPulseTarget: 'transfer-outcome', expectedMood: 'cheering' },
        ],
      },
    ];

    const forbiddenJudgmentRe = /得分|扣分|评分|失败了|答错了|\(分\)|（分）|测试/;

    for (const companionId of ALL_COMPANION_IDS) {
      const companionName = ANIMAL_COMPANIONS[companionId].name;
      for (const group of gameScenarios) {
        for (const item of group.cases) {
          const advice = deriveAdventureSmartCoachAdvice({
            gameId: group.gameId,
            companionId,
            ...item.input,
          });
          expect(advice.stepTag.length, `${companionId}/${group.gameId}/${item.label} stepTag`).toBeGreaterThan(0);
          expect(advice.message.length, `${companionId}/${group.gameId}/${item.label} message`).toBeGreaterThan(4);
          expect(advice.pulseTarget, `${companionId}/${group.gameId}/${item.label} pulseTarget`).toBe(item.expectedPulseTarget);
          expect(advice.mood, `${companionId}/${group.gameId}/${item.label} mood`).toBe(item.expectedMood);
          expect(advice.message).not.toMatch(forbiddenJudgmentRe);
          expect(advice.stepTag).not.toMatch(forbiddenJudgmentRe);
        }
      }

      // Render <AdventureSmartCoach /> under 3-hook whitelist and verify chime interaction
      const clickSpy = vi.spyOn(sounds, 'playClick').mockImplementation(() => {});
      const chimeSpy = vi.spyOn(sounds, 'playDiscoveryChime').mockImplementation(() => {});
      const coachView = createWave25TreeRenderer(
        <AppProvider>
          <AdventureSmartCoach
            gameId="detective"
            companionId={companionId}
            hasInitialHypothesis={false}
          />
        </AppProvider>
      );
      const coachNode = coachView.findByTestId('adventure-smart-coach');
      expect(coachNode).toBeTruthy();
      expect(coachNode?.props['data-game-id']).toBe('detective');
      expect(coachNode?.props['data-companion-id']).toBe(companionId);
      expect(coachNode?.props['data-pulse-target']).toBe('initial-hypothesis');

      const chimeBtn = coachView.findAll(
        (n) => n.type === 'button' && String(n.props['aria-label'] || '').includes(companionName)
      )[0];
      expect(chimeBtn).toBeTruthy();
      coachView.fire(chimeBtn, 'onClick');
      expect(chimeSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
      coachView.unmount();
      vi.restoreAllMocks();
    }
  });

  it('2. React 3-Hook whitelist (useState, useRef, useEffect only) holds across all Wave 25 child & shared TSX files', () => {
    const disallowedHooksRe =
      /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore|Transition|DeferredValue)\b/;

    for (const rel of WAVE25_CHILD_AND_SHARED_TSX_FILES) {
      const codeOnly = stripComments(readRel(rel));
      expect(codeOnly, `${rel} uses disallowed React hook`).not.toMatch(disallowedHooksRe);
    }

    // Runtime hook-dispatcher check on AdventureSmartCoach, InteractiveGamesHubModal & TransferScenariosModal
    const hubView = createWave25TreeRenderer(
      <AppProvider>
        <InteractiveGamesHubModal isOpen={true} onClose={() => {}} initialGame="detective" />
      </AppProvider>
    );
    expect(hubView.findByTestId('adventure-smart-coach')).toBeTruthy();
    hubView.unmount();
  });

  it('3. Child-friendly copy hygiene: adventure game JSX never exposes adult academic meta-copy', () => {
    const adultMetaCopyPhrases = [
      '侧重轮流顺序',
      '侧重资源受限',
      '冲突条件：',
      '默认通用家庭设定',
    ] as const;

    for (const rel of WAVE25_ADVENTURE_GAME_FILES) {
      const codeOnly = stripComments(readRel(rel));
      for (const phrase of adultMetaCopyPhrases) {
        expect(codeOnly, `${rel} exposes adult meta-copy "${phrase}"`).not.toContain(phrase);
      }
    }

    // FriendAsksHomeGame preserves data-testid="active-framing-status" & attributes
    const friendHtml = renderToStaticMarkup(
      createElement(AppProvider, null, createElement(FriendAsksHomeGame, { onExit: () => {} }))
    );
    expect(friendHtml).toContain('data-testid="active-framing-status"');
    expect(friendHtml).toContain('data-framing-mode="');
    expect(friendHtml).toContain('data-two-homes-configured="');
    for (const phrase of adultMetaCopyPhrases) {
      expect(friendHtml).not.toContain(phrase);
    }
  });

  it('4. auditGlobalFourCompanionCoverage() stays 100% green with zero missing entries', () => {
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.missingEntries).toEqual([]);
    expect(audit.totalRegisteredLines).toBeGreaterThan(0);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
  });

  it('5. embeddedInHub={true} suppresses duplicate outer headers/banners while embeddedInHub={false} preserves v2-game-stage-* for Stage 12.0 compatibility', () => {
    // Hub embeds games with embeddedInHub={true} and keeps TransferScenariosModal outside .qy-book-cover
    const hubSrc = readRel('src/components/InteractiveGames/InteractiveGamesHubModal.tsx');
    expect(hubSrc).toContain('qy-landscape-hub-header');
    expect(hubSrc).toContain('shrink-0');
    const coverIdx = hubSrc.indexOf('className="qy-book-cover');
    const transferIdx = hubSrc.indexOf('<TransferScenariosModal');
    expect(coverIdx).toBeGreaterThan(-1);
    expect(transferIdx).toBeGreaterThan(coverIdx);

    // TransferScenariosModal preserves v2-game-stage-transfer-lab, transfer-3d-stage, and interactive SmartCoach state updates
    const transferView = createWave25TreeRenderer(
      <AppProvider>
        <TransferScenariosModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    expect(transferView.findByTestId('v2-game-stage-transfer-lab')).toBeTruthy();
    expect(transferView.findByTestId('transfer-3d-stage')).toBeTruthy();
    expect(transferView.findByTestId('transfer-foldable-steps-bar')).toBeTruthy();
    const initialCoach = transferView.findByTestId('adventure-smart-coach');
    expect(initialCoach?.props['data-pulse-target']).toBe('transfer-option');

    const firstTransferOption = transferView.findAll((n) =>
      String(n.props['data-testid'] || '').startsWith('transfer-option-')
    )[0];
    expect(firstTransferOption).toBeTruthy();
    transferView.fire(firstTransferOption, 'onClick');
    expect(transferView.findByTestId('adventure-smart-coach')?.props['data-pulse-target']).toBe(
      'transfer-submit'
    );
    transferView.unmount();

    // Standalone (embeddedInHub={false}) preserves v2-game-stage-* for Stage 12.0
    const detectiveStandalone = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(CrayonDetectiveGame, { onExit: () => {}, embeddedInHub: false })
      )
    );
    expect(detectiveStandalone).toContain('data-testid="v2-game-stage-crayon-detective"');
    expect(detectiveStandalone).toContain('data-testid="crayon-3d-stage"');
    expect(detectiveStandalone).toContain('data-testid="adventure-smart-coach"');

    const boatStandalone = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(ToyBoatNegotiationGame, { onExit: () => {}, embeddedInHub: false })
      )
    );
    expect(boatStandalone).toContain('data-testid="v2-game-stage-toy-boat"');
    expect(boatStandalone).toContain('data-testid="toy-boat-3d-stage"');
    expect(boatStandalone).toContain('data-testid="adventure-smart-coach"');

    const friendStandalone = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(FriendAsksHomeGame, { onExit: () => {}, embeddedInHub: false })
      )
    );
    expect(friendStandalone).toContain('data-testid="v2-game-stage-friend-asks"');
    expect(friendStandalone).toContain('data-testid="friend-asks-3d-stage"');
    expect(friendStandalone).toContain('data-testid="adventure-smart-coach"');

    // Embedded in Hub (embeddedInHub={true}) suppresses duplicate v2-game-stage-* outer hero banner while keeping playable 3D stage & Smart Coach
    const detectiveEmbedded = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(CrayonDetectiveGame, { onExit: () => {}, embeddedInHub: true })
      )
    );
    expect(detectiveEmbedded).not.toContain('data-testid="v2-game-stage-crayon-detective"');
    expect(detectiveEmbedded).toContain('data-testid="crayon-3d-stage"');
    expect(detectiveEmbedded).toContain('data-testid="adventure-smart-coach"');

    const boatEmbedded = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(ToyBoatNegotiationGame, { onExit: () => {}, embeddedInHub: true })
      )
    );
    expect(boatEmbedded).not.toContain('data-testid="v2-game-stage-toy-boat"');
    expect(boatEmbedded).toContain('data-testid="toy-boat-3d-stage"');
    expect(boatEmbedded).toContain('data-testid="adventure-smart-coach"');

    const friendEmbedded = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(FriendAsksHomeGame, { onExit: () => {}, embeddedInHub: true })
      )
    );
    expect(friendEmbedded).not.toContain('data-testid="v2-game-stage-friend-asks"');
    expect(friendEmbedded).toContain('data-testid="friend-asks-3d-stage"');
    expect(friendEmbedded).toContain('data-testid="adventure-smart-coach"');

    // ContentAuditRegistry gate still suppresses v2-game-stage-crayon-detective when blocked
    ContentAuditRegistry.hideContent('game_crayon_detective');
    const blockedDetective = renderToStaticMarkup(
      createElement(
        AppProvider,
        null,
        createElement(CrayonDetectiveGame, { onExit: () => {}, embeddedInHub: false })
      )
    );
    expect(blockedDetective).toContain('data-testid="audit-gate-blocked"');
    expect(blockedDetective).not.toContain('data-testid="v2-game-stage-crayon-detective"');
  });
});
