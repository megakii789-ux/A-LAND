import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import {
  FOREST_BRIDGE_LEVELS,
  coordKey,
  evaluateBridgePath,
  togglePlankAt,
} from '../domain/games/forestBridgeLogic';
import {
  BLOCK_BUILDER_BLUEPRINTS,
  createInitialBlockGrid,
  getMirroredTargets,
  isBlueprintComplete,
  placeBlockInGrid,
} from '../domain/games/blockBuilderLogic';
import {
  SHAPE_MOSAIC_PUZZLES,
  isMosaicPuzzleComplete,
  placePieceInSlot,
  rotatePiece,
} from '../domain/games/shapeMosaicLogic';
import type { ShapeMosaicRotation } from '../domain/games/types';
import { BlockBuilderGame } from '../components/InteractiveGames/BlockBuilderGame/BlockBuilderGame';
import { ShapeMosaicGame } from '../components/InteractiveGames/ShapeMosaicGame/ShapeMosaicGame';
import { Interactive3DCard } from '../components/common/Interactive3DCard';
import { StorybookStageShell } from '../components/common/StorybookStageShell';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ensureGlobalScrollListeners,
  hasTouchExceededTapThreshold,
  isScrollActivityLocked,
  isWheelActivityLocked,
  markScrollActivity,
  subscribeScrollReset,
} from '../utils/scrollInteractionGuard';

interface TreeNode {
  type: any;
  props: Record<string, any>;
  children: Array<TreeNode | string>;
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

function makeWindowStub() {
  const listeners = new Map<string, Array<() => void>>();
  return {
    listeners,
    windowObj: {
      localStorage: createMemoryStorage(),
      sessionStorage: createMemoryStorage(),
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

function createChallengerRenderer(
  initialElement: React.ReactElement,
  mockRect: { left: number; top: number; width: number; height: number } = {
    left: 0,
    top: 0,
    width: 240,
    height: 160,
  }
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

  return {
    flush: flushRender,
    findAll,
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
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

describe('Wave 26 Challenger Empirical, Solvability & Boundary Regressions', () => {
  let timeMs = Date.UTC(2026, 11, 28, 0, 0, 0);

  beforeEach(() => {
    timeMs += 20_000;
    vi.useFakeTimers();
    vi.setSystemTime(timeMs);
    const { windowObj } = makeWindowStub();
    Object.defineProperty(globalThis, 'localStorage', { value: windowObj.localStorage, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: windowObj.sessionStorage, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: windowObj, configurable: true });
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    vi.useRealTimers();
    ContentAuditRegistry.resetToDefault();
    vi.restoreAllMocks();
  });

  it('empirically solves ALL 3 levels of FOREST_BRIDGE_LEVELS via orthogonal BFS over WATER cells', () => {
    for (const level of FOREST_BRIDGE_LEVELS) {
      const allWaterCoords: Array<{ r: number; c: number }> = [];
      for (let r = 0; r < level.rows; r++) {
        for (let c = 0; c < level.cols; c++) {
          if (level.grid[r][c] === 'WATER') {
            allWaterCoords.push({ r, c });
          }
        }
      }
      // Placing planks on valid WATER cells connects start -> goal
      let planks: string[] = [];
      let history: string[][] = [];
      for (const pt of allWaterCoords) {
        const res = togglePlankAt(level, planks, history, pt.r, pt.c);
        expect(res.changed).toBe(true);
        planks = res.placedPlanks;
        history = res.history;
      }
      const fullEval = evaluateBridgePath(level, planks);
      expect(fullEval.connected, `Level ${level.id} must be solvable`).toBe(true);
      expect(fullEval.path[0]).toEqual(level.start);
      expect(fullEval.path[fullEval.path.length - 1]).toEqual(level.goal);

      // Verify minimal BFS solution using only planks along the shortest valid path
      const minimalPlanks = fullEval.path
        .filter((pt) => level.grid[pt.r][pt.c] === 'WATER')
        .map((pt) => coordKey(pt.r, pt.c));
      expect(minimalPlanks.length).toBeGreaterThan(0);
      expect(evaluateBridgePath(level, minimalPlanks).connected).toBe(true);
    }
  });

  it('empirically solves ALL 3 blueprints of BLOCK_BUILDER_BLUEPRINTS layer-by-layer bottom-up', () => {
    for (const bp of BLOCK_BUILDER_BLUEPRINTS) {
      let grid = createInitialBlockGrid(bp);
      let history: ReturnType<typeof placeBlockInGrid>['history'] = [];
      const targets = [...getMirroredTargets(bp)].sort((a, b) => b.row - a.row || a.col - b.col);

      for (const target of targets) {
        const res = placeBlockInGrid(bp, grid, history, target.row, target.col, target.kind);
        expect(res.placed, `Blueprint ${bp.id} slot (${target.row},${target.col}) must be support-valid`).toBe(true);
        expect(res.status).toBe('PLACED_MATCH');
        grid = res.grid;
        history = res.history;
      }
      expect(isBlueprintComplete(bp, grid), `Blueprint ${bp.id} must reach completion`).toBe(true);
    }
  });

  it('empirically solves ALL 3 puzzles of SHAPE_MOSAIC_PUZZLES using 90deg rotations + placement', () => {
    for (const puzzle of SHAPE_MOSAIC_PUZZLES) {
      let placements = {};
      let history: ReturnType<typeof placePieceInSlot>['history'] = [];
      const remainingPieces = [...puzzle.trayPieces];

      for (const slot of puzzle.slots) {
        const idx = remainingPieces.findIndex((p) => p.kind === slot.kind);
        expect(idx, `Puzzle ${puzzle.id} missing piece for ${slot.slotId}`).toBeGreaterThanOrEqual(0);
        const [piece] = remainingPieces.splice(idx, 1);

        let rot: ShapeMosaicRotation = piece.initialRotation;
        let guard = 0;
        while (!slot.rotationInvariant && rot !== slot.targetRotation && guard < 4) {
          rot = rotatePiece(rot);
          guard++;
        }
        const res = placePieceInSlot(puzzle, placements, history, piece.id, rot, slot.slotId);
        expect(res.placed, `Puzzle ${puzzle.id} failed to place ${piece.id} in ${slot.slotId}`).toBe(true);
        placements = res.placements;
        history = res.history;
      }
      expect(isMosaicPuzzleComplete(puzzle, placements), `Puzzle ${puzzle.id} must complete`).toBe(true);
    }
  });

  it('stress-tests scrollInteractionGuard across window swaps, negative/NaN coords, 0 cooldown, clock rewinds, and rapid subscribe/unsubscribe', () => {
    const winA = makeWindowStub();
    const winB = makeWindowStub();

    Object.defineProperty(globalThis, 'window', { value: winA.windowObj, configurable: true });
    ensureGlobalScrollListeners();
    markScrollActivity();
    expect(isScrollActivityLocked()).toBe(true);
    expect(isScrollActivityLocked(0)).toBe(false);
    expect(isScrollActivityLocked(-50)).toBe(true);
    expect(isScrollActivityLocked(Number.NaN)).toBe(true);

    // Swap to fresh window B -> cooldown must be isolated per window via WeakMap
    Object.defineProperty(globalThis, 'window', { value: winB.windowObj, configurable: true });
    expect(isScrollActivityLocked()).toBe(false);
    ensureGlobalScrollListeners();
    expect(winB.listeners.get('scroll')?.length).toBe(1);

    // Clock rewind must not lock forever
    markScrollActivity();
    expect(isScrollActivityLocked()).toBe(true);
    vi.setSystemTime(timeMs - 60_000);
    expect(isScrollActivityLocked()).toBe(false);
    vi.setSystemTime(timeMs);

    // Negative / NaN / Infinity coordinates in hasTouchExceededTapThreshold
    expect(hasTouchExceededTapThreshold({ x: -100, y: -200 }, -100, -207)).toBe(true);
    expect(hasTouchExceededTapThreshold({ x: -100, y: -200 }, -104, -204)).toBe(false); // 16+16=32 <= 36
    expect(hasTouchExceededTapThreshold({ x: Number.NaN, y: 0 }, 100, 100)).toBe(false);
    expect(hasTouchExceededTapThreshold({ x: 0, y: 0 }, Number.POSITIVE_INFINITY, 0)).toBe(false);

    // Rapid subscribe/unsubscribe inside listener callbacks must not throw
    const calls: string[] = [];
    let unsubSelf: (() => void) | null = null;
    unsubSelf = subscribeScrollReset(() => {
      calls.push('self');
      unsubSelf?.();
    });
    const unsubOther = subscribeScrollReset(() => {
      calls.push('other');
      throw new Error('listener boom');
    });
    expect(() => markScrollActivity()).not.toThrow();
    expect(calls).toEqual(['self', 'other']);
    unsubOther();
  });

  it('REGRESSION: BlockBuilderGame undo after adding an extra block restores completion banner when grid is complete again', () => {
    const view = createChallengerRenderer(
      <AppProvider>
        <BlockBuilderGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );

    for (const [pieceKind, slotId] of [
      ['SQUARE_BASE', 'block-slot-3-3'],
      ['ARCH_DOOR', 'block-slot-3-2'],
      ['WINDOW_BLOCK', 'block-slot-2-3'],
      ['SQUARE_BASE', 'block-slot-2-2'],
      ['ROOF_TRIANGLE', 'block-slot-1-2'],
    ] as const) {
      view.fire(view.findByTestId(`block-piece-${pieceKind}`), 'onClick');
      view.fire(view.findByTestId(slotId), 'onClick');
    }
    expect(view.findByTestId('block-completed-banner')).toBeTruthy();

    // Place an extra block on (0,2) above the completed roof -> blueprint becomes incomplete
    view.fire(view.findByTestId('block-piece-FLAG_TOP'), 'onClick');
    view.fire(view.findByTestId('block-slot-0-2'), 'onClick');
    expect(view.findByTestId('block-completed-banner')).toBeNull();

    // Undo removes the extra block -> grid matches the completed blueprint again, so completion banner MUST reappear
    view.fire(view.findByTestId('block-undo-btn'), 'onClick');
    expect(view.findByTestId('block-completed-banner')).toBeTruthy();
    view.unmount();
  });

  it('REGRESSION: ShapeMosaicGame undo after removing a placed piece restores completion banner when all slots are filled again', () => {
    const view = createChallengerRenderer(
      <AppProvider>
        <ShapeMosaicGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );

    view.fire(view.findByTestId('mosaic-tray-piece-sb_big_tri'), 'onClick');
    view.fire(view.findByTestId('mosaic-rotate-btn'), 'onClick');
    view.fire(view.findByTestId('mosaic-rotate-btn'), 'onClick');
    view.fire(view.findByTestId('mosaic-rotate-btn'), 'onClick');
    view.fire(view.findByTestId('mosaic-slot-sail_top'), 'onClick');

    view.fire(view.findByTestId('mosaic-tray-piece-sb_small_tri'), 'onClick');
    view.fire(view.findByTestId('mosaic-rotate-btn'), 'onClick');
    view.fire(view.findByTestId('mosaic-slot-sail_side'), 'onClick');

    view.fire(view.findByTestId('mosaic-tray-piece-sb_square'), 'onClick');
    view.fire(view.findByTestId('mosaic-slot-hull_mid'), 'onClick');

    view.fire(view.findByTestId('mosaic-tray-piece-sb_para'), 'onClick');
    view.fire(view.findByTestId('mosaic-rotate-btn'), 'onClick');
    view.fire(view.findByTestId('mosaic-slot-hull_bow'), 'onClick');

    expect(view.findByTestId('mosaic-completed-banner')).toBeTruthy();

    // Tap filled slot to pull piece back to tray -> puzzle becomes incomplete
    view.fire(view.findByTestId('mosaic-slot-sail_top'), 'onClick');
    expect(view.findByTestId('mosaic-completed-banner')).toBeNull();

    // Undo puts the piece back -> all 4 slots are filled again, so completion banner MUST reappear
    view.fire(view.findByTestId('mosaic-undo-btn'), 'onClick');
    expect(view.findByTestId('mosaic-completed-banner')).toBeTruthy();
    view.unmount();
  });

  it('probes fromExplicitOrWheel flag, Interactive3DCard/StorybookStageShell <1px vs >=1px rect scroll reset, and StoryGroveModal touch-pan-y on tap-only leaves', () => {
    const winStub = makeWindowStub();
    Object.defineProperty(globalThis, 'window', { value: winStub.windowObj, configurable: true });
    ensureGlobalScrollListeners();

    const flags: Array<boolean | undefined> = [];
    const unsub = subscribeScrollReset((fromExplicitOrWheel) => {
      flags.push(fromExplicitOrWheel);
    });
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    winStub.windowObj.dispatchEvent({ type: 'wheel' });
    markScrollActivity();
    expect(flags).toEqual([false, true, true]);
    unsub();

    // Wait out cooldown before testing Interactive3DCard & StorybookStageShell
    vi.advanceTimersByTime(300);

    const cardRect = { left: 20, top: 100, width: 200, height: 100 };
    const cardView = createChallengerRenderer(
      <Interactive3DCard data-testid="rect-card" maxTilt={8}>
        <span>Rect Card</span>
      </Interactive3DCard>,
      cardRect
    );
    const card = () => cardView.findByTestId('rect-card')!;

    cardView.fire(card(), 'onPointerDown', { pointerType: 'mouse', clientX: 180, clientY: 115 });
    expect(card().props.style.transform).toContain('scale3d(0.975');

    // Inner/stale scroll with < 1px rect delta preserves press tilt
    cardRect.top = 100.5;
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    cardView.flush();
    expect(card().props.style.transform).toContain('scale3d(0.975');

    // Real scroll moving card >= 1px resets press tilt cleanly
    cardRect.top = 104;
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    cardView.flush();
    expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');
    expect(card().props.style.transform).toContain('scale3d(1, 1, 1)');
    cardView.unmount();

    vi.advanceTimersByTime(300);

    const stageRect = { left: 10, top: 50, width: 300, height: 200 };
    const stageView = createChallengerRenderer(
      <StorybookStageShell testId="rect-stage" maxTilt={4.5}>
        <div>Rect Stage</div>
      </StorybookStageShell>,
      stageRect
    );
    const stage = () => stageView.findByTestId('rect-stage')!;
    const plane = () =>
      stageView.findAll((n) => String(n.props.className || '').includes('qy-3d-diorama-plane'))[0];

    stageView.fire(stage(), 'onPointerMove', {
      pointerType: 'mouse',
      clientX: 280,
      clientY: 70,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');

    // < 1px scroll preserves stage tilt
    stageRect.top = 50.4;
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    stageView.flush();
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');

    // >= 1px scroll resets stage tilt
    stageRect.top = 55;
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    stageView.flush();
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // Wheel always resets even with 0px rect shift
    stageView.fire(stage(), 'onPointerMove', {
      pointerType: 'mouse',
      clientX: 280,
      clientY: 70,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');
    winStub.windowObj.dispatchEvent({ type: 'wheel' });
    stageView.flush();
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');
    stageView.unmount();

    // Verify StoryGroveModal tap-only leaves use touch-pan-y (only cup-size uses touch-none)
    const storyModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx'),
      'utf8'
    );
    expect(storyModalSrc).toContain("interactiveLeafDef.id === 'cup-size' ? 'touch-none' : 'touch-pan-y'");
  });

  it('probes isWheelActivityLocked vs passive scroll: StorybookStageShell blocks mouse pointermove during wheel/markScrollActivity cooldown, while passive scroll alone does not block mouse pointermove', () => {
    const winStub = makeWindowStub();
    Object.defineProperty(globalThis, 'window', { value: winStub.windowObj, configurable: true });
    ensureGlobalScrollListeners();

    const stageRect = { left: 0, top: 0, width: 300, height: 200 };
    const stageView = createChallengerRenderer(
      <StorybookStageShell testId="wheel-lock-stage" maxTilt={4.5}>
        <div>Wheel Lock Stage</div>
      </StorybookStageShell>,
      stageRect
    );
    const stage = () => stageView.findByTestId('wheel-lock-stage')!;
    const plane = () =>
      stageView.findAll((n) => String(n.props.className || '').includes('qy-3d-diorama-plane'))[0];

    // 1. Passive scroll sets isScrollActivityLocked() ONLY (not isWheelActivityLocked())
    winStub.windowObj.dispatchEvent({ type: 'scroll' });
    expect(isScrollActivityLocked()).toBe(true);
    expect(isWheelActivityLocked()).toBe(false);

    // Passive scroll blocks pointerdown during cooldown, but does NOT block subsequent mouse pointermove
    stageView.fire(stage(), 'onPointerDown', {
      type: 'pointerdown',
      pointerType: 'mouse',
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    stageView.fire(stage(), 'onPointerMove', {
      type: 'pointermove',
      pointerType: 'mouse',
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');

    // 2. Wheel event sets BOTH isScrollActivityLocked() & isWheelActivityLocked(), resets tilt, and blocks mouse pointermove during cooldown
    winStub.windowObj.dispatchEvent({ type: 'wheel' });
    stageView.flush();
    expect(isWheelActivityLocked()).toBe(true);
    expect(isWheelActivityLocked(0)).toBe(false);
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    stageView.fire(stage(), 'onPointerMove', {
      type: 'pointermove',
      pointerType: 'mouse',
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // 3. markScrollActivity() also triggers wheel lock and blocks mouse pointermove until cooldown expires
    vi.advanceTimersByTime(200);
    expect(isWheelActivityLocked()).toBe(false);
    markScrollActivity();
    expect(isWheelActivityLocked()).toBe(true);
    stageView.fire(stage(), 'onPointerMove', {
      type: 'pointermove',
      pointerType: 'mouse',
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // 4. After cooldown elapses, mouse pointermove tilts normally again
    vi.advanceTimersByTime(200);
    expect(isWheelActivityLocked()).toBe(false);
    stageView.fire(stage(), 'onPointerMove', {
      type: 'pointermove',
      pointerType: 'mouse',
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');

    stageView.unmount();
  });
});
