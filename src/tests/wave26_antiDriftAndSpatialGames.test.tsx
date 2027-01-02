import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { getCanonicalContentPayload } from '../domain/cognitive/contentPayloads';
import { computeCanonicalSha256 } from '../domain/cognitive/sha256';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import {
  clearPrebakedTtsManifestForTest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';
import { Interactive3DCard } from '../components/common/Interactive3DCard';
import { StorybookStageShell } from '../components/common/StorybookStageShell';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';
import { IslandHome } from '../components/ChildIsland/IslandHome';
import { CalmSpace } from '../components/ChildIsland/CalmSpace';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { MedalsModal } from '../components/ChildIsland/Medals/MedalsModal';
import { TwoHomesBridgeModal } from '../components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal';
import { CognitiveDevelopmentEncyclopedia } from '../components/ParentCoach/CognitiveDevelopmentEncyclopedia';
import { ParentingPocketTips } from '../components/ParentCoach/ParentingPocketTips';
import { ForestBridgeGame } from '../components/InteractiveGames/ForestBridgeGame/ForestBridgeGame';
import { BlockBuilderGame } from '../components/InteractiveGames/BlockBuilderGame/BlockBuilderGame';
import { ShapeMosaicGame } from '../components/InteractiveGames/ShapeMosaicGame/ShapeMosaicGame';
import {
  SCROLL_LOCK_COOLDOWN_MS,
  TOUCH_SCROLL_DRIFT_THRESHOLD_PX,
  ensureGlobalScrollListeners,
  hasTouchExceededTapThreshold,
  isScrollActivityLocked,
  isTouchPointerEvent,
  markScrollActivity,
  subscribeScrollReset,
} from '../utils/scrollInteractionGuard';
import {
  FOREST_BRIDGE_LEVELS,
  evaluateBridgePath,
  getForestBridgeLevel,
  togglePlankAt,
  undoPlankAction,
} from '../domain/games/forestBridgeLogic';
import {
  BLOCK_BUILDER_BLUEPRINTS,
  createInitialBlockGrid,
  getBlockBuilderBlueprint,
  getMirroredTargets,
  isBlueprintComplete,
  placeBlockInGrid,
  removeBlockAt,
  undoBlockPlacement,
} from '../domain/games/blockBuilderLogic';
import {
  SHAPE_MOSAIC_PUZZLES,
  getShapeMosaicPuzzle,
  isMosaicPuzzleComplete,
  placePieceInSlot,
  removeMosaicPlacement,
  rotatePiece,
  undoMosaicPlacement,
} from '../domain/games/shapeMosaicLogic';

const ROOT = process.cwd();

function readRel(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), 'utf8');
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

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

function createWave26TreeRenderer(
  initialElement: React.ReactElement,
  options: { mockRect?: { left: number; top: number; width: number; height: number } } = {}
) {
  const instances = new Map<
    string,
    { hooks: Array<{ tag: string; value?: any; deps?: any; cleanup?: any }>; hookIndex: number }
  >();
  const pendingEffects: Array<() => void> = [];
  const contextStack: Array<{ context: any; value: any }> = [];
  let currentElement = initialElement;
  let latestTree: any = null;
  let dirty = false;
  const mockRect = options.mockRect ?? { left: 0, top: 0, width: 240, height: 160 };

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
          ...mockRect,
          right: mockRect.left + mockRect.width,
          bottom: mockRect.top + mockRect.height,
        }),
        dataset: {},
        style: {},
        scrollTop: 0,
        scrollIntoView: () => {},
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

  function textOf(node: any = latestTree): string {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (node && typeof node === 'object' && node.children) return textOf(node.children);
    return '';
  }

  return {
    flush: flushRender,
    rerender(nextEl: React.ReactElement) {
      currentElement = nextEl;
      flushRender();
    },
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
    findAll,
    textOf,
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

function makeWindowStub() {
  const listeners = new Map<string, Array<() => void>>();
  const localMock = createMemoryStorage();
  const sessionMock = createMemoryStorage();
  return {
    listeners,
    windowObj: {
      localStorage: localMock,
      sessionStorage: sessionMock,
      innerWidth: 360,
      innerHeight: 800,
      addEventListener: (type: string, fn: () => void) => {
        const arr = listeners.get(type) ?? [];
        arr.push(fn);
        listeners.set(type, arr);
      },
      removeEventListener: (type: string, fn: () => void) => {
        const arr = listeners.get(type) ?? [];
        listeners.set(
          type,
          arr.filter((f) => f !== fn)
        );
      },
      dispatchEvent: (ev: { type: string }) => {
        for (const fn of listeners.get(ev.type) ?? []) {
          fn();
        }
        return true;
      },
      matchMedia: () => ({
        matches: false,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
      scrollTo: () => {},
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      setInterval: globalThis.setInterval.bind(globalThis),
      clearInterval: globalThis.clearInterval.bind(globalThis),
    },
  };
}

describe('Wave 26 Anti-Drift, Scroll-Lock, Anchored Expansion & 3 Spatial Games', () => {
  let monotonicSystemTimeMs = Date.UTC(2026, 11, 27, 0, 0, 0);

  beforeEach(() => {
    monotonicSystemTimeMs += 10_000;
    vi.useFakeTimers();
    vi.setSystemTime(monotonicSystemTimeMs);
    const { windowObj } = makeWindowStub();
    Object.defineProperty(globalThis, 'localStorage', { value: windowObj.localStorage, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: windowObj.sessionStorage, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: windowObj, configurable: true });
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    vi.useRealTimers();
    ContentAuditRegistry.resetToDefault();
    clearPrebakedTtsManifestForTest();
    vi.restoreAllMocks();
  });

  describe('1. scrollInteractionGuard & 3D Anti-Drift Contracts', () => {
    it('binds scroll & wheel once per window object via WeakSet and tracks cooldown + reset subscribers', () => {
      expect(SCROLL_LOCK_COOLDOWN_MS).toBe(180);
      expect(TOUCH_SCROLL_DRIFT_THRESHOLD_PX).toBe(6);

      const first = makeWindowStub();
      Object.defineProperty(globalThis, 'window', { value: first.windowObj, configurable: true });
      ensureGlobalScrollListeners();
      ensureGlobalScrollListeners();
      expect(first.listeners.get('scroll')?.length).toBe(1);
      expect(first.listeners.get('wheel')?.length).toBe(1);

      // Fresh mocked window in subsequent Vitest test MUST receive listeners too
      const second = makeWindowStub();
      Object.defineProperty(globalThis, 'window', { value: second.windowObj, configurable: true });
      ensureGlobalScrollListeners();
      expect(second.listeners.get('scroll')?.length).toBe(1);
      expect(second.listeners.get('wheel')?.length).toBe(1);

      const resetCalls: number[] = [];
      const unsubscribe = subscribeScrollReset(() => resetCalls.push(Date.now()));
      second.windowObj.dispatchEvent({ type: 'wheel' });
      expect(resetCalls).toHaveLength(1);
      expect(isScrollActivityLocked()).toBe(true);

      vi.advanceTimersByTime(SCROLL_LOCK_COOLDOWN_MS - 1);
      expect(isScrollActivityLocked()).toBe(true);
      vi.advanceTimersByTime(1);
      expect(isScrollActivityLocked()).toBe(false);

      unsubscribe();
      markScrollActivity();
      expect(resetCalls).toHaveLength(1);
      vi.advanceTimersByTime(SCROLL_LOCK_COOLDOWN_MS + 10);
      expect(isScrollActivityLocked()).toBe(false);
    });

    it('detects touch pointer events and enforces > 6px touch drift threshold', () => {
      expect(isTouchPointerEvent({ pointerType: 'touch' })).toBe(true);
      expect(isTouchPointerEvent({ pointerType: 'mouse' })).toBe(false);
      expect(isTouchPointerEvent(undefined)).toBe(false);

      const origin = { x: 100, y: 200 };
      expect(hasTouchExceededTapThreshold(null, 200, 300)).toBe(false);
      expect(hasTouchExceededTapThreshold(origin, 100, 206)).toBe(false);
      expect(hasTouchExceededTapThreshold(origin, 100, 207)).toBe(true);
      expect(hasTouchExceededTapThreshold(origin, 105, 204)).toBe(true); // sqrt(25+16)=6.40 > 6
      expect(hasTouchExceededTapThreshold(origin, Number.NaN, 210)).toBe(false);
    });

    it('Interactive3DCard locks touch pointermove tilt/scale, resets on >6px swipe and scroll/wheel, and keeps touch-pan-y', () => {
      const view = createWave26TreeRenderer(
        <Interactive3DCard data-testid="guard-card" maxTilt={8}>
          <span>Card</span>
        </Interactive3DCard>,
        { mockRect: { left: 0, top: 0, width: 200, height: 100 } }
      );

      const card = () => view.findByTestId('guard-card')!;
      expect(String(card().props.className)).toContain('touch-pan-y');

      // Touch pointermove without pointerdown never tilts or scales
      view.fire(card(), 'onPointerMove', { pointerType: 'touch', clientX: 180, clientY: 10 });
      expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');
      expect(card().props.style.transform).toContain('scale3d(1, 1, 1)');

      // Touch pointerdown + small jitter <= 6px keeps press feedback, then > 6px touch move resets cleanly
      view.fire(card(), 'onPointerDown', { pointerType: 'touch', clientX: 100, clientY: 50 });
      expect(card().props.style.transform).toContain('scale3d(0.975');
      view.fire(card(), 'onPointerMove', { pointerType: 'touch', clientX: 100, clientY: 62 });
      expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');
      expect(card().props.style.transform).toContain('scale3d(1, 1, 1)');
      view.fire(card(), 'onPointerUp', { pointerType: 'touch' });

      // Mouse pointermove tilts, then wheel/scroll immediately snaps back to 0deg
      view.fire(card(), 'onPointerMove', { pointerType: 'mouse', clientX: 180, clientY: 15 });
      expect(card().props.style.transform).not.toContain('rotateX(0deg) rotateY(0deg)');
      markScrollActivity();
      view.flush();
      expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');
      expect(card().props.style.transform).toContain('scale3d(1, 1, 1)');

      // During cooldown window, mouse pointerdown/move does not tilt
      view.fire(card(), 'onPointerMove', { pointerType: 'mouse', clientX: 20, clientY: 85 });
      expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');

      vi.advanceTimersByTime(SCROLL_LOCK_COOLDOWN_MS + 10);
      view.unmount();
    });

    it('StorybookStageShell ignores touch pointermove/down, resets on scroll/wheel, and CrayonDetectiveGame toggles touch-pan-y vs touch-none', () => {
      const stageView = createWave26TreeRenderer(
        <StorybookStageShell testId="guard-stage" maxTilt={4.5}>
          <div>Stage</div>
        </StorybookStageShell>,
        { mockRect: { left: 0, top: 0, width: 300, height: 200 } }
      );
      const stage = () => stageView.findByTestId('guard-stage')!;
      const plane = () =>
        stageView.findAll((n) => String(n.props.className || '').includes('qy-3d-diorama-plane'))[0];

      expect(String(stage().props.className)).toContain('touch-pan-y');

      // Touch events never tilt stage
      stageView.fire(stage(), 'onPointerDown', {
        pointerType: 'touch',
        clientX: 270,
        clientY: 20,
        target: { closest: () => null },
      });
      stageView.fire(stage(), 'onPointerMove', {
        pointerType: 'touch',
        clientX: 280,
        clientY: 40,
        target: { closest: () => null },
      });
      expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

      // Mouse tilts, markScrollActivity resets
      stageView.fire(stage(), 'onPointerMove', {
        pointerType: 'mouse',
        clientX: 270,
        clientY: 20,
        target: { closest: () => null },
      });
      expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');
      markScrollActivity();
      stageView.flush();
      expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');
      stageView.unmount();

      // CrayonDetectiveGame: spotlight off -> touch-pan-y; spotlight on -> touch-none
      vi.advanceTimersByTime(SCROLL_LOCK_COOLDOWN_MS + 10);
      const detectiveView = createWave26TreeRenderer(
        <AppProvider>
          <CrayonDetectiveGame onExit={() => {}} embeddedInHub={true} />
        </AppProvider>
      );
      const detStage = () => detectiveView.findByTestId('crayon-3d-stage')!;
      expect(String(detStage().props.className)).toContain('touch-pan-y');
      detectiveView.fire(detectiveView.findByTestId('crayon-spotlight-toggle'), 'onClick');
      expect(String(detStage().props.className)).toContain('touch-none');
      detectiveView.unmount();
      const storyGroveSrc = readRel('src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx');
      expect(storyGroveSrc).toContain("interactiveLeafDef.id === 'cup-size' ? 'touch-none' : 'touch-pan-y'");

      const storyView = createWave26TreeRenderer(
        <AppProvider>
          <StoryGroveModal isOpen={true} onClose={() => {}} />
        </AppProvider>
      );
      storyView.fire(storyView.findByTestId('story-catalog-leaf-cup-size'), 'onClick');
      expect(String(storyView.findByTestId('interactive-leaf-scene-cup-size')?.props.className)).toContain('touch-none');
      storyView.unmount();

      const rainView = createWave26TreeRenderer(
        <AppProvider>
          <StoryGroveModal isOpen={true} onClose={() => {}} />
        </AppProvider>
      );
      rainView.fire(rainView.findByTestId('story-catalog-leaf-rain-weather'), 'onClick');
      expect(String(rainView.findByTestId('interactive-leaf-scene-rain-weather')?.props.className)).toContain('touch-pan-y');
      rainView.unmount();
    });
  });

  describe('2. Anchored Expansion & Reduced Motion Contracts across Modals/Collapsibles', () => {
    it('verifies bounded scroll & anchored headers across ParentDashboard, Encyclopedia, TwoHomesBridgeModal, CalmSpace, StoryGroveModal, MedalsModal, FriendAsksHomeGame & ParentingPocketTips', () => {
      const anchoredModalFiles = [
        'src/components/ParentCoach/ParentDashboard.tsx',
        'src/components/ParentCoach/CognitiveDevelopmentEncyclopedia.tsx',
        'src/components/ParentCoach/ParentingPocketTips.tsx',
        'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
        'src/components/ChildIsland/CalmSpace.tsx',
        'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
        'src/components/ChildIsland/Medals/MedalsModal.tsx',
        'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
      ];
      for (const rel of anchoredModalFiles) {
        const src = readRel(rel);
        expect(src, `${rel} should use overscroll containment`).toMatch(/overscroll-(?:x-)?contain|overscroll-behavior/);
      }

      const indexCss = readRel('src/index.css');
      expect(indexCss).toContain('[data-reduced-motion="true"]');
      expect(indexCss).toContain('prefers-reduced-motion: reduce');
      expect(indexCss).toContain('@media (hover: none), (pointer: coarse)');
      expect(indexCss).toContain('touch-action: pan-y');

      const panelsCss = readRel('src/components/InteractiveGames/StorybookPanels.css');
      expect(panelsCss).toContain('@media (hover: none), (pointer: coarse)');
      expect(panelsCss).toContain('repeat(7, minmax(0, 1fr))');
      expect(panelsCss).toContain('touch-action: pan-x');

      // Runtime reducedMotion & anchored expansion checks across modals/collapsibles
      Object.defineProperty(window, 'matchMedia', {
        value: () => ({
          matches: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
        configurable: true,
      });

      const calmHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(CalmSpace, { isOpen: true, onClose: () => {} }))
      );
      expect(calmHtml).toContain('data-reduced-motion="true"');

      const medalsHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(MedalsModal, { isOpen: true, onClose: () => {} }))
      );
      expect(medalsHtml).toContain('data-reduced-motion="true"');

      const bridgeHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(TwoHomesBridgeModal, { isOpen: true, onClose: () => {} }))
      );
      expect(bridgeHtml).toContain('data-reduced-motion="true"');

      const storyHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(StoryGroveModal, { isOpen: true, onClose: () => {} }))
      );
      expect(storyHtml).toContain('data-reduced-motion="true"');

      const friendHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(FriendAsksHomeGame, { onExit: () => {} }))
      );
      expect(friendHtml).toContain('data-reduced-motion="true"');
      expect(friendHtml).toContain('data-testid="cognitive-reflection-banner"');

      const encHtml = renderToStaticMarkup(
        createElement(CognitiveDevelopmentEncyclopedia, { initialExpanded: true })
      );
      expect(encHtml).toContain('overscroll-contain');

      const tipsHtml = renderToStaticMarkup(createElement(ParentingPocketTips));
      expect(tipsHtml).toContain('data-3d-card="true"');
    });
  });

  describe('3. Pure Domain Unit Tests for 3 New Spatial Games', () => {
    it('forestBridgeLogic: 6 levels, obstacle blocking, plank toggle/undo, orthogonal BFS & acorn collection', () => {
      expect(FOREST_BRIDGE_LEVELS).toHaveLength(6);
      const lvl1 = getForestBridgeLevel('bridge_shallow_stream');

      // Blocked on ROCK & START_DOCK
      const rockRes = togglePlankAt(lvl1, [], [], 1, 2);
      expect(rockRes.changed).toBe(false);
      expect(rockRes.action).toBe('BLOCKED');

      const startRes = togglePlankAt(lvl1, [], [], 1, 0);
      expect(startRes.changed).toBe(false);
      expect(startRes.action).toBe('BLOCKED');

      // Disconnected initial path reports firstGap
      const initialEval = evaluateBridgePath(lvl1, []);
      expect(initialEval.connected).toBe(false);
      expect(initialEval.firstGap).toEqual({ r: 1, c: 1 });

      // Build valid orthogonal path through ACORN_STOP at (2,3)
      let planks: string[] = [];
      let history: string[][] = [];
      for (const [r, c] of [
        [1, 1],
        [2, 1],
        [2, 2],
        [1, 3],
      ] as const) {
        const step = togglePlankAt(lvl1, planks, history, r, c);
        expect(step.changed).toBe(true);
        expect(step.action).toBe('PLACED');
        planks = step.placedPlanks;
        history = step.history;
      }

      const solved = evaluateBridgePath(lvl1, planks);
      expect(solved.connected).toBe(true);
      expect(solved.collectedAcorns).toEqual([{ r: 2, c: 3 }]);
      expect(solved.firstGap).toBeNull();

      // Undo breaks connectivity again
      const undone = undoPlankAction(planks, history);
      expect(undone.undone).toBe(true);
      expect(evaluateBridgePath(lvl1, undone.placedPlanks).connected).toBe(false);

      // Frog obstacle in level 2 is blocked
      const lvl2 = getForestBridgeLevel('bridge_frog_detour');
      expect(togglePlankAt(lvl2, [], [], 1, 2).action).toBe('BLOCKED');
    });

    it('blockBuilderLogic: 6 blueprints, support-order enforcement, mirror symmetry & top-down removal guard', () => {
      expect(BLOCK_BUILDER_BLUEPRINTS).toHaveLength(6);
      const bp = getBlockBuilderBlueprint('block_acorn_hut');
      let grid = createInitialBlockGrid(bp);
      let history: ReturnType<typeof placeBlockInGrid>['history'] = [];

      // Left columns (0..1) are template-only
      const leftAttempt = placeBlockInGrid(bp, grid, history, 3, 1, 'ARCH_DOOR');
      expect(leftAttempt.placed).toBe(false);
      expect(leftAttempt.status).toBe('OUT_OF_BUILD_ZONE');

      // Floating block on row 2 without row 3 support is rejected
      const floatAttempt = placeBlockInGrid(bp, grid, history, 2, 3, 'WINDOW_BLOCK');
      expect(floatAttempt.placed).toBe(false);
      expect(floatAttempt.status).toBe('NEEDS_SUPPORT');

      // Build bottom-up matching all mirrored targets
      const targets = [...getMirroredTargets(bp)].sort((a, b) => b.row - a.row);
      for (const t of targets) {
        const res = placeBlockInGrid(bp, grid, history, t.row, t.col, t.kind);
        expect(res.placed).toBe(true);
        expect(res.status).toBe('PLACED_MATCH');
        grid = res.grid;
        history = res.history;
      }
      expect(isBlueprintComplete(bp, grid)).toBe(true);

      // Removing a lower block that still supports an upper block is blocked
      const removeLower = removeBlockAt(bp, grid, history, 2, 2);
      expect(removeLower.placed).toBe(false);
      expect(removeLower.status).toBe('HAS_ABOVE_BLOCK');

      // Undo reverses last placement and makes blueprint incomplete
      const undone = undoBlockPlacement(grid, history);
      expect(undone.undone).toBe(true);
      expect(isBlueprintComplete(bp, undone.grid)).toBe(false);
    });

    it('shapeMosaicLogic: 6 puzzles, 90deg rotation, shape & rotation matching, rotationInvariant square & undo', () => {
      expect(SHAPE_MOSAIC_PUZZLES).toHaveLength(6);
      expect(rotatePiece(0)).toBe(90);
      expect(rotatePiece(90)).toBe(180);
      expect(rotatePiece(180)).toBe(270);
      expect(rotatePiece(270)).toBe(0);

      const puzzle = getShapeMosaicPuzzle('mosaic_sailboat');
      let placements = {};
      let history: ReturnType<typeof placePieceInSlot>['history'] = [];

      // Wrong shape rejected
      const wrongShape = placePieceInSlot(puzzle, placements, history, 'sb_square', 0, 'sail_top');
      expect(wrongShape.placed).toBe(false);
      expect(wrongShape.status).toBe('WRONG_SHAPE');

      // Right shape but wrong rotation gives gentle rotation guidance
      const wrongRot = placePieceInSlot(puzzle, placements, history, 'sb_big_tri', 90, 'sail_top');
      expect(wrongRot.placed).toBe(false);
      expect(wrongRot.status).toBe('NEEDS_ROTATION');

      // rotationInvariant square fits even when rotated
      const squareFit = placePieceInSlot(puzzle, placements, history, 'sb_square', 90, 'hull_mid');
      expect(squareFit.placed).toBe(true);
      expect(squareFit.status).toBe('MATCHED');
      placements = squareFit.placements;
      history = squareFit.history;

      // Fit remaining 3 sailboat pieces
      for (const [pieceId, rot, slotId] of [
        ['sb_big_tri', 0, 'sail_top'],
        ['sb_small_tri', 270, 'sail_side'],
        ['sb_para', 90, 'hull_bow'],
      ] as const) {
        const res = placePieceInSlot(puzzle, placements, history, pieceId, rot, slotId);
        expect(res.placed).toBe(true);
        placements = res.placements;
        history = res.history;
      }

      expect(isMosaicPuzzleComplete(puzzle, placements)).toBe(true);

      // Remove & undo
      const removed = removeMosaicPlacement(placements, history, 'sail_top');
      expect(removed.removed).toBe(true);
      expect(isMosaicPuzzleComplete(puzzle, removed.placements)).toBe(false);

      const undone = undoMosaicPlacement(removed.placements, removed.history);
      expect(undone.undone).toBe(true);
      expect(isMosaicPuzzleComplete(puzzle, undone.placements)).toBe(true);
    });
  });

  describe('4. Component Rendering, 7-Game Hub, Quick-Entry Shelf, Audit 19/19 & Voice 100%', () => {
    it('renders all 3 new spatial games under 3-hook whitelist and completes interactive flows', () => {
      const bridgeView = createWave26TreeRenderer(
        <AppProvider>
          <ForestBridgeGame onExit={() => {}} embeddedInHub={true} />
        </AppProvider>
      );
      expect(bridgeView.findByTestId('forest-bridge-game')).toBeTruthy();
      for (const id of ['forest-bridge-cell-1-1', 'forest-bridge-cell-2-1', 'forest-bridge-cell-2-2', 'forest-bridge-cell-1-3']) {
        bridgeView.fire(bridgeView.findByTestId(id), 'onClick');
      }
      bridgeView.fire(bridgeView.findByTestId('forest-bridge-walk-btn'), 'onClick');
      vi.advanceTimersByTime(5000);
      bridgeView.flush();
      expect(bridgeView.findByTestId('forest-bridge-completed-banner')).toBeTruthy();
      bridgeView.unmount();

      const blockView = createWave26TreeRenderer(
        <AppProvider>
          <BlockBuilderGame onExit={() => {}} embeddedInHub={true} />
        </AppProvider>
      );
      expect(blockView.findByTestId('block-builder-game')).toBeTruthy();
      for (const [pieceKind, slotId] of [
        ['SQUARE_BASE', 'block-slot-3-3'],
        ['ARCH_DOOR', 'block-slot-3-2'],
        ['WINDOW_BLOCK', 'block-slot-2-3'],
        ['SQUARE_BASE', 'block-slot-2-2'],
        ['ROOF_TRIANGLE', 'block-slot-1-2'],
      ] as const) {
        blockView.fire(blockView.findByTestId(`block-piece-${pieceKind}`), 'onClick');
        blockView.fire(blockView.findByTestId(slotId), 'onClick');
      }
      expect(blockView.findByTestId('block-completed-banner')).toBeTruthy();
      blockView.unmount();

      const mosaicView = createWave26TreeRenderer(
        <AppProvider>
          <ShapeMosaicGame onExit={() => {}} embeddedInHub={true} />
        </AppProvider>
      );
      expect(mosaicView.findByTestId('shape-mosaic-game')).toBeTruthy();

      mosaicView.fire(mosaicView.findByTestId('mosaic-tray-piece-sb_big_tri'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-rotate-btn'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-rotate-btn'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-rotate-btn'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-slot-sail_top'), 'onClick');

      mosaicView.fire(mosaicView.findByTestId('mosaic-tray-piece-sb_small_tri'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-rotate-btn'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-slot-sail_side'), 'onClick');

      mosaicView.fire(mosaicView.findByTestId('mosaic-tray-piece-sb_square'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-slot-hull_mid'), 'onClick');

      mosaicView.fire(mosaicView.findByTestId('mosaic-tray-piece-sb_para'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-rotate-btn'), 'onClick');
      mosaicView.fire(mosaicView.findByTestId('mosaic-slot-hull_bow'), 'onClick');

      expect(mosaicView.findByTestId('mosaic-completed-banner')).toBeTruthy();
      mosaicView.unmount();
    });

    it('InteractiveGamesHubModal renders 7 games and IslandHome exposes quick-entry shelf & ContentAuditRegistry 19/19 gating', () => {
      const homeHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(IslandHome))
      );
      expect(homeHtml).toContain('现在有 7 个小剧场可以玩');
      expect(homeHtml).toContain('data-testid="island-spatial-games-entry"');
      expect(homeHtml).toContain('data-testid="island-quick-enter-forest_bridge"');
      expect(homeHtml).toContain('data-testid="island-quick-enter-block_builder"');
      expect(homeHtml).toContain('data-testid="island-quick-enter-shape_mosaic"');

      const hubHtml = renderToStaticMarkup(
        createElement(
          AppProvider,
          null,
          createElement(InteractiveGamesHubModal, {
            isOpen: true,
            onClose: () => {},
            initialGame: 'forest_bridge',
          })
        )
      );
      expect(hubHtml).toContain('点按切换 7 个游戏');
      expect(hubHtml).toContain('data-testid="forest-bridge-game"');

      // Audit 19/19 + canonical payload sha agreement
      const allRecords = ContentAuditRegistry.getAllRecords();
      expect(allRecords).toHaveLength(19);
      for (const id of ['game_forest_bridge', 'game_block_builder', 'game_shape_mosaic']) {
        const payload = getCanonicalContentPayload(id);
        expect(payload, `Missing canonical payload for ${id}`).toBeDefined();
        expect(ContentAuditRegistry.canRenderContent(id)).toBe(true);
        expect(ContentAuditRegistry.canRenderContent(id, payload)).toBe(true);
        expect(ContentAuditRegistry.canRenderContent(id, computeCanonicalSha256(payload))).toBe(true);
      }

      // Parent hiding a spatial game immediately updates IslandHome count & Hub gate
      ContentAuditRegistry.hideContent('game_forest_bridge');
      const hiddenHomeHtml = renderToStaticMarkup(
        createElement(AppProvider, null, createElement(IslandHome))
      );
      expect(hiddenHomeHtml).toContain('现在有 6 个小剧场可以玩');
      expect(hiddenHomeHtml).not.toContain('data-testid="island-quick-enter-forest_bridge"');

      const blockedHubHtml = renderToStaticMarkup(
        createElement(
          AppProvider,
          null,
          createElement(InteractiveGamesHubModal, {
            isOpen: true,
            onClose: () => {},
            initialGame: 'forest_bridge',
          })
        )
      );
      expect(blockedHubHtml).toContain('data-testid="interactive-game-audit-gate-blocked"');
    });

    it('passes Wave 24/25 static invariants on all 3 new game components + scrollInteractionGuard.ts and 100% 4-companion TTS coverage', () => {
      const wave26Files = [
        'src/utils/scrollInteractionGuard.ts',
        'src/components/InteractiveGames/ForestBridgeGame/ForestBridgeGame.tsx',
        'src/components/InteractiveGames/BlockBuilderGame/BlockBuilderGame.tsx',
        'src/components/InteractiveGames/ShapeMosaicGame/ShapeMosaicGame.tsx',
      ];
      const disallowedHooksRe =
        /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore|Transition|DeferredValue)\b/;
      const tinyTextRe = /text-\[(?:8|9|10|11)px\]/;
      const legacyBgRe =
        /\bbg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+|blue-\d+|orange-\d+|purple-\d+|\[#FFFFFF\])\b/;
      const forbiddenNamesRe = /小水獭|猫头鹰博士|小兔米米|爸爸妈妈/;
      const jargonRe = /结构同构|人工审核|无提示检验|\(分\)|\(通\)|\(择\)|（分）|（通）|（择）/;

      for (const rel of wave26Files) {
        const src = readRel(rel);
        const codeOnly = stripComments(src);
        expect(src, `${rel} disallowed hook`).not.toMatch(disallowedHooksRe);
        expect(src, `${rel} sub-12px text`).not.toMatch(tinyTextRe);
        expect(src, `${rel} legacy bright bg-*`).not.toMatch(legacyBgRe);
        expect(src, `${rel} qy-spring-bounce`).not.toContain('qy-spring-bounce');
        expect(src, `${rel} forbidden companion/parent name`).not.toMatch(forbiddenNamesRe);
        expect(codeOnly, `${rel} adult jargon`).not.toMatch(jargonRe);
        expect(codeOnly, `${rel} overflow-hidden on qy-3d-diorama-plane`).not.toMatch(
          /className\s*=\s*["'`][^"'`]*qy-3d-diorama-plane[^"'`]*overflow-hidden|className\s*=\s*["'`][^"'`]*overflow-hidden[^"'`]*qy-3d-diorama-plane/
        );
      }

      registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
      const voiceAudit = auditGlobalFourCompanionCoverage();
      expect(voiceAudit.missingEntries).toEqual([]);
      expect(voiceAudit.fullyCoveredLines).toBe(voiceAudit.totalRegisteredLines);
    });
  });
});
