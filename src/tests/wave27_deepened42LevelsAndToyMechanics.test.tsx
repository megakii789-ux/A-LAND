import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { INITIAL_MEDALS } from '../data/mockData';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import {
  getProductExperienceMetrics,
  recordSpatialGameCompletion,
  recordTransferScenarioCompletion,
  resetProductExperienceMetrics,
} from '../domain/cognitive/productExperienceMetrics';
import {
  FORBIDDEN_ENGINEERING_PATTERNS,
  FORBIDDEN_ENGINEERING_TERMS,
} from '../domain/childPureView/forbiddenEngineeringTerms';
import {
  BLOCK_BUILDER_BLUEPRINTS,
  BLOCK_PIECE_PALETTE,
  createInitialBlockGrid,
  getMirroredTargets,
  isBlueprintComplete,
  placeBlockInGrid,
} from '../domain/games/blockBuilderLogic';
import {
  CRAYON_DETECTIVE_CASES,
  adaptCrayonCaseToThemedScenario,
} from '../domain/games/crayonDetectiveLogic';
import {
  FOREST_BRIDGE_LEVELS,
  coordKey,
  evaluateBridgePath,
  isCellWalkable,
  togglePlankAt,
} from '../domain/games/forestBridgeLogic';
import {
  ALL_FRIEND_HOME_SCENARIOS,
  composeScenarioTurnOption,
} from '../domain/games/friendAsksHomeLogic';
import {
  SHAPE_MOSAIC_PUZZLES,
  isMosaicPuzzleComplete,
  placePieceInSlot,
  rotatePiece,
  rotatePieceCounterClockwise,
} from '../domain/games/shapeMosaicLogic';
import {
  ALL_TOY_BOAT_TASKS,
  TOY_BOAT_TASKS,
  WAVE27_EXTRA_TOY_BOAT_TASKS,
} from '../domain/games/toyBoatNegotiationLogic';
import {
  TRANSFER_SCENARIOS,
  evaluateTransferScenarioAttempt,
} from '../domain/games/transferScenariosLogic';
import type { ShapeMosaicRotation } from '../domain/games/types';
import { evaluateHypothesisAgainstEvidence } from '../domain/personalization/contentThemeEngine';
import {
  clearPrebakedTtsManifestForTest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import {
  auditGlobalFourCompanionCoverage,
  normalizeVoiceLookupKey,
} from '../domain/voice/voiceLineRegistry';
import { CompanionBanner } from '../components/ChildIsland/CompanionBanner';
import { AdventureSmartCoach, deriveAdventureSmartCoachAdvice } from '../components/InteractiveGames/AdventureSmartCoach';
import { BlockBuilderGame } from '../components/InteractiveGames/BlockBuilderGame/BlockBuilderGame';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { ForestBridgeGame } from '../components/InteractiveGames/ForestBridgeGame/ForestBridgeGame';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { ShapeMosaicGame } from '../components/InteractiveGames/ShapeMosaicGame/ShapeMosaicGame';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { TransferScenariosModal } from '../components/InteractiveGames/TransferLab/TransferScenariosModal';
import { sounds } from '../utils/sound';
import { speechNarrator } from '../utils/speech';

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

function makeWindowStub(reducedMotionMatches = false) {
  const listeners = new Map<string, Array<() => void>>();
  const localMock = createMemoryStorage();
  const sessionMock = createMemoryStorage();
  return {
    listeners,
    windowObj: {
      localStorage: localMock,
      sessionStorage: sessionMock,
      innerWidth: 360,
      innerHeight: 640,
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
        matches: reducedMotionMatches,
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

interface TreeNode {
  type: unknown;
  props: Record<string, any>;
  children: Array<TreeNode | string>;
}

function createWave27TreeRenderer(initialElement: React.ReactElement) {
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
          width: 300,
          height: 220,
          right: 300,
          bottom: 220,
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
    findAll,
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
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

describe('Wave 27 Deepened 42-Level Adventure Games, Toy Mechanics, Medals & Child Redlines', () => {
  beforeEach(() => {
    const { windowObj } = makeWindowStub(false);
    Object.defineProperty(globalThis, 'localStorage', { value: windowObj.localStorage, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: windowObj.sessionStorage, configurable: true });
    Object.defineProperty(globalThis, 'window', { value: windowObj, configurable: true });
    resetProductExperienceMetrics();
    ContentAuditRegistry.resetToDefault();
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetProductExperienceMetrics();
    ContentAuditRegistry.resetToDefault();
    clearPrebakedTtsManifestForTest();
  });

  it('1. Verifies 7 x 6 = 42 deepened levels across all 7 games with zero lockouts and TOY_BOAT_TASKS === 2 backward compatibility', () => {
    expect(FOREST_BRIDGE_LEVELS).toHaveLength(6);
    expect(BLOCK_BUILDER_BLUEPRINTS).toHaveLength(6);
    expect(SHAPE_MOSAIC_PUZZLES).toHaveLength(6);
    expect(CRAYON_DETECTIVE_CASES).toHaveLength(6);
    expect(TOY_BOAT_TASKS).toHaveLength(2);
    expect(WAVE27_EXTRA_TOY_BOAT_TASKS).toHaveLength(3);
    expect(ALL_TOY_BOAT_TASKS).toHaveLength(6);
    expect(ALL_FRIEND_HOME_SCENARIOS).toHaveLength(6);
    expect(TRANSFER_SCENARIOS).toHaveLength(6);

    const totalLevels =
      FOREST_BRIDGE_LEVELS.length +
      BLOCK_BUILDER_BLUEPRINTS.length +
      SHAPE_MOSAIC_PUZZLES.length +
      CRAYON_DETECTIVE_CASES.length +
      ALL_TOY_BOAT_TASKS.length +
      ALL_FRIEND_HOME_SCENARIOS.length +
      TRANSFER_SCENARIOS.length;
    expect(totalLevels).toBe(42);

    const lists: ReadonlyArray<ReadonlyArray<{ id: string }>> = [
      FOREST_BRIDGE_LEVELS,
      BLOCK_BUILDER_BLUEPRINTS,
      SHAPE_MOSAIC_PUZZLES,
      CRAYON_DETECTIVE_CASES,
      ALL_TOY_BOAT_TASKS,
      ALL_FRIEND_HOME_SCENARIOS,
      TRANSFER_SCENARIOS,
    ];
    for (const list of lists) {
      const ids = new Set(list.map((item) => item.id));
      expect(ids.size).toBe(6);
    }
  });

  it('2. ForestBridge (6 levels): pure WATER BFS solvability + LILYPAD_SWITCH/REED_GATE/BELL_POST mechanics & UI reset', () => {
    expect(FOREST_BRIDGE_LEVELS.slice(3).map((l) => l.id)).toEqual([
      'bridge_lilypad_switch',
      'bridge_bell_island',
      'bridge_twin_creek',
    ]);

    const flatCells = FOREST_BRIDGE_LEVELS.flatMap((l) => l.grid.flat());
    expect(flatCells).toContain('LILYPAD_SWITCH');
    expect(flatCells).toContain('REED_GATE');
    expect(flatCells).toContain('BELL_POST');

    // Pure WATER BFS must succeed on all 6 levels without requiring UI switch activation
    for (const level of FOREST_BRIDGE_LEVELS) {
      let planks: string[] = [];
      let history: string[][] = [];
      for (let r = 0; r < level.rows; r++) {
        for (let c = 0; c < level.cols; c++) {
          if (level.grid[r][c] === 'WATER') {
            const res = togglePlankAt(level, planks, history, r, c);
            expect(res.changed).toBe(true);
            planks = res.placedPlanks;
            history = res.history;
          }
        }
      }
      const solved = evaluateBridgePath(level, planks);
      expect(solved.connected, `Level ${level.id} must be pure-WATER BFS solvable`).toBe(true);
      const minimalPlanks = solved.path
        .filter((pt) => level.grid[pt.r][pt.c] === 'WATER')
        .map((pt) => coordKey(pt.r, pt.c));
      expect(evaluateBridgePath(level, minimalPlanks).connected).toBe(true);
    }

    // REED_GATE walkability toggles via switchActivated
    expect(isCellWalkable('REED_GATE', new Set(), 0, 0, false)).toBe(false);
    expect(isCellWalkable('REED_GATE', new Set(), 0, 0, true)).toBe(true);

    const latchSpy = vi.spyOn(sounds, 'playWoodLatch').mockImplementation(() => {});
    const bellSpy = vi.spyOn(sounds, 'playBell').mockImplementation(() => {});

    const view = createWave27TreeRenderer(
      <AppProvider>
        <ForestBridgeGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );

    // Switch freely to level 4 -> activate LILYPAD_SWITCH -> REED_GATE opens -> switch to level 5 -> reset transient props & ring BELL_POST
    view.fire(view.findByTestId('forest-bridge-level-bridge_lilypad_switch'), 'onClick');
    const switchBtn = view.findByTestId('forest-bridge-switch-btn');
    expect(switchBtn).toBeTruthy();
    const reedBefore = view.findAll((n) => n.props['data-cell-kind'] === 'REED_GATE')[0];
    expect(reedBefore).toBeTruthy();
    expect(reedBefore.props['data-gate-open']).toBe('false');

    view.fire(switchBtn, 'onClick');
    expect(latchSpy).toHaveBeenCalled();
    const reedAfter = view.findAll((n) => n.props['data-cell-kind'] === 'REED_GATE')[0];
    expect(reedAfter.props['data-gate-open']).toBe('true');

    // Switch to level 5 -> transient switch state resets & BELL_POST triggers playBell
    view.fire(view.findByTestId('forest-bridge-level-bridge_bell_island'), 'onClick');
    const bellCell = view.findAll((n) => n.props['data-cell-kind'] === 'BELL_POST')[0];
    expect(bellCell).toBeTruthy();
    view.fire(bellCell, 'onClick');
    expect(bellSpy).toHaveBeenCalled();
    view.unmount();
  });

  it('3. BlockBuilder (6 blueprints): bottom-up support solvability, CHIMNEY_WARM & EAVE_BEAM, lantern toggle & reducedMotion static glow', () => {
    expect(BLOCK_PIECE_PALETTE.map((p) => p.kind)).toContain('CHIMNEY_WARM');
    expect(BLOCK_PIECE_PALETTE.map((p) => p.kind)).toContain('EAVE_BEAM');
    expect(BLOCK_BUILDER_BLUEPRINTS.slice(3).map((b) => b.id)).toEqual([
      'block_chimney_cottage',
      'block_starlight_observatory',
      'block_lantern_pavilion',
    ]);

    for (const bp of BLOCK_BUILDER_BLUEPRINTS) {
      let grid = createInitialBlockGrid(bp);
      let history: ReturnType<typeof placeBlockInGrid>['history'] = [];
      const targets = [...getMirroredTargets(bp)].sort((a, b) => b.row - a.row || a.col - b.col);
      for (const t of targets) {
        const res = placeBlockInGrid(bp, grid, history, t.row, t.col, t.kind);
        expect(res.placed, `Blueprint ${bp.id} (${t.row},${t.col}) must pass gravity support`).toBe(true);
        grid = res.grid;
        history = res.history;
      }
      expect(isBlueprintComplete(bp, grid), `Blueprint ${bp.id} must complete`).toBe(true);
    }

    // Reduced motion + lantern toggle test
    const { windowObj } = makeWindowStub(true);
    Object.defineProperty(globalThis, 'window', { value: windowObj, configurable: true });
    const lanternSpy = vi.spyOn(sounds, 'playLanternGlow').mockImplementation(() => {});

    const view = createWave27TreeRenderer(
      <AppProvider>
        <BlockBuilderGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );
    expect(view.findByTestId('block-builder-game')?.props['data-reduced-motion']).toBe('true');

    view.fire(view.findByTestId('block-builder-blueprint-block_chimney_cottage') ?? view.findByTestId('block-blueprint-block_chimney_cottage'), 'onClick');
    const toggle = view.findByTestId('block-builder-lantern-toggle');
    expect(toggle).toBeTruthy();
    view.fire(toggle, 'onClick');
    expect(lanternSpy).toHaveBeenCalled();

    const litSlots = view.findAll((n) => n.props['data-lantern-lit'] === 'true');
    expect(litSlots.length).toBeGreaterThan(0);

    // Switching blueprint resets isWindowLit to false
    view.fire(view.findByTestId('block-blueprint-block_lantern_pavilion'), 'onClick');
    expect(view.findAll((n) => n.props['data-lantern-lit'] === 'true')).toHaveLength(0);
    view.unmount();
  });

  it('4. ShapeMosaic (6 puzzles): DIAMOND_STAR 180deg symmetry, HALF_MOON_ARCH, CCW rotation, alignment glow & solvability', () => {
    expect(SHAPE_MOSAIC_PUZZLES.slice(3).map((p) => p.id)).toEqual([
      'mosaic_forest_fox',
      'mosaic_harbor_lighthouse',
      'mosaic_starlight_rocket',
    ]);
    expect(rotatePieceCounterClockwise(0)).toBe(270);
    expect(rotatePieceCounterClockwise(270)).toBe(180);
    expect(rotatePieceCounterClockwise(180)).toBe(90);
    expect(rotatePieceCounterClockwise(90)).toBe(0);

    // Check 180-deg symmetry on DIAMOND_STAR in mosaic_forest_fox
    const foxPuzzle = SHAPE_MOSAIC_PUZZLES.find((p) => p.id === 'mosaic_forest_fox')!;
    const diamondSlot = foxPuzzle.slots.find((s) => s.kind === 'DIAMOND_STAR')!;
    const diamondPiece = foxPuzzle.trayPieces.find((p) => p.kind === 'DIAMOND_STAR')!;
    expect(diamondSlot).toBeDefined();
    expect(diamondPiece).toBeDefined();
    const oppositeRot = (((diamondSlot.targetRotation + 180) % 360) as ShapeMosaicRotation);
    const symFit = placePieceInSlot(foxPuzzle, {}, [], diamondPiece.id, oppositeRot, diamondSlot.slotId);
    expect(symFit.placed).toBe(true);
    expect(symFit.status).toBe('MATCHED');

    // Solve all 6 puzzles
    for (const puzzle of SHAPE_MOSAIC_PUZZLES) {
      let placements = {};
      let history: ReturnType<typeof placePieceInSlot>['history'] = [];
      const remaining = [...puzzle.trayPieces];
      for (const slot of puzzle.slots) {
        const idx = remaining.findIndex((p) => p.kind === slot.kind);
        expect(idx).toBeGreaterThanOrEqual(0);
        const [piece] = remaining.splice(idx, 1);
        let rot: ShapeMosaicRotation = piece.initialRotation;
        let guard = 0;
        while (!slot.rotationInvariant && rot !== slot.targetRotation && guard < 4) {
          rot = rotatePiece(rot);
          guard++;
        }
        const res = placePieceInSlot(puzzle, placements, history, piece.id, rot, slot.slotId);
        expect(res.placed, `Puzzle ${puzzle.id} slot ${slot.slotId}`).toBe(true);
        placements = res.placements;
        history = res.history;
      }
      expect(isMosaicPuzzleComplete(puzzle, placements)).toBe(true);
    }

    // UI: CCW rotation button + data-aligned-glow="true"
    const view = createWave27TreeRenderer(
      <AppProvider>
        <ShapeMosaicGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );
    view.fire(view.findByTestId('mosaic-puzzle-mosaic_starlight_rocket'), 'onClick');
    const ccwBtn = view.findByTestId('mosaic-rotate-ccw-btn');
    expect(ccwBtn).toBeTruthy();

    const rocketPuzzle = SHAPE_MOSAIC_PUZZLES.find((p) => p.id === 'mosaic_starlight_rocket')!;
    const firstPiece = rocketPuzzle.trayPieces[0];
    const matchingSlot = rocketPuzzle.slots.find((s) => s.kind === firstPiece.kind)!;
    view.fire(view.findByTestId(`mosaic-tray-piece-${firstPiece.id}`), 'onClick');
    for (let step = 0; step < 4; step++) {
      const slotEl = view.findByTestId(`mosaic-slot-${matchingSlot.slotId}`);
      if (slotEl?.props['data-aligned-glow'] === 'true') break;
      view.fire(ccwBtn, 'onClick');
    }
    expect(view.findByTestId(`mosaic-slot-${matchingSlot.slotId}`)?.props['data-aligned-glow']).toBe('true');
    view.unmount();
  });

  it('5. CrayonDetective (6 cases): Cases 4-6 3+1+1 structure, Case 6 inconclusive honest retention & dual-mode trace magnifier toggle', () => {
    const newCases = CRAYON_DETECTIVE_CASES.slice(3);
    expect(newCases.map((c) => c.id)).toEqual([
      'case_music_tambourine_bell',
      'case_snack_berry_jam_print',
      'case_sandbox_dual_footprints',
    ]);

    for (const c of newCases) {
      expect(c.hotspots).toHaveLength(5);
      const facts = c.hotspots.filter((h) => h.category === 'FACT');
      const inferences = c.hotspots.filter((h) => h.category === 'INFERENCE');
      const unknowns = c.hotspots.filter((h) => h.category === 'UNKNOWN' && h.isPermanentUnknown);
      expect(facts).toHaveLength(3);
      expect(inferences).toHaveLength(1);
      expect(unknowns).toHaveLength(1);
      expect(facts.some((f) => f.requiresObjectReveal && c.requiredKeyClueIds.includes(f.id))).toBe(true);
    }

    const case6 = CRAYON_DETECTIVE_CASES.find((c) => c.id === 'case_sandbox_dual_footprints')!;
    expect(case6.isInconclusiveCase).toBe(true);
    const adapted6 = adaptCrayonCaseToThemedScenario(case6);
    expect(adapted6.isInconclusiveCase).toBe(true);

    // Inspecting all FACT + UNKNOWN clues in Case 6 must remain honest inconclusive with zero "无辜"
    const allFactAndUnknown = case6.hotspots
      .filter((h) => h.category === 'FACT' || h.isPermanentUnknown)
      .map((h) => h.id);
    for (const hyp of adapted6.initialHypotheses ?? []) {
      const evalRes = evaluateHypothesisAgainstEvidence(adapted6, hyp.id, allFactAndUnknown);
      expect(evalRes.spokenFeedback).not.toContain('无辜');
      expect(evalRes.badgeLabel).not.toContain('无辜');
      if (hyp.isUnknownOption) {
        expect(evalRes.isSupported).toBe(true);
      }
    }

    const chimeSpy = vi.spyOn(sounds, 'playMagnifierChime').mockImplementation(() => {});
    const view = createWave27TreeRenderer(
      <AppProvider>
        <CrayonDetectiveGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );
    expect(view.findByTestId('crayon-case-tab-case_sandbox_dual_footprints')).toBeTruthy();
    const lensToggle = view.findByTestId('detective-lens-mode-toggle');
    expect(lensToggle).toBeTruthy();
    view.fire(lensToggle, 'onClick');
    expect(chimeSpy).toHaveBeenCalled();
    expect(view.findByTestId('detective-lens-mode-toggle')?.props['data-lens-mode']).toBe('trace_glow');
    view.unmount();
  });

  it('6. ToyBoat (6 tasks, TOY_BOAT_TASKS === 2): waterwheel & lighthouse toggles + strict taskStatesById isolation', () => {
    expect(TOY_BOAT_TASKS).toHaveLength(2);
    expect(ALL_TOY_BOAT_TASKS).toHaveLength(6);

    const splashSpy = vi.spyOn(sounds, 'playWaterSplash').mockImplementation(() => {});
    const lanternSpy = vi.spyOn(sounds, 'playLanternGlow').mockImplementation(() => {});

    const view = createWave27TreeRenderer(
      <AppProvider>
        <ToyBoatNegotiationGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );

    // Switch to task 4 (waterwheel) and toggle waterwheel
    view.fire(view.findByTestId('boat-task-tab-task_waterwheel_mill_coop'), 'onClick');
    const waterwheelBtn = view.findByTestId('boat-waterwheel-toggle');
    expect(waterwheelBtn).toBeTruthy();
    view.fire(waterwheelBtn, 'onClick');
    expect(splashSpy).toHaveBeenCalled();
    expect(view.findByTestId('boat-waterwheel-toggle')?.props['aria-pressed']).toBe(true);

    // Switch to task 6 (lighthouse) -> waterwheel state MUST NOT leak; toggle lighthouse
    view.fire(view.findByTestId('boat-task-tab-task_twilight_lighthouse_escort'), 'onClick');
    expect(view.findByTestId('boat-waterwheel-toggle')?.props['aria-pressed']).toBe(false);
    const lighthouseBtn = view.findByTestId('boat-lighthouse-toggle');
    expect(lighthouseBtn).toBeTruthy();
    view.fire(lighthouseBtn, 'onClick');
    expect(lanternSpy).toHaveBeenCalled();
    expect(view.findByTestId('boat-lighthouse-toggle')?.props['aria-pressed']).toBe(true);

    // Switch back to task 4 -> waterwheel state preserved, lighthouse false
    view.fire(view.findByTestId('boat-task-tab-task_waterwheel_mill_coop'), 'onClick');
    expect(view.findByTestId('boat-waterwheel-toggle')?.props['aria-pressed']).toBe(true);
    expect(view.findByTestId('boat-lighthouse-toggle')?.props['aria-pressed']).toBe(false);
    view.unmount();
  });

  it('7. FriendAsksHome (6 scenarios): generalized composer across all 6 scenarios, ADR-003 Scenario 4 safety guard & boundary shield prop', () => {
    const amounts = ['NONE', 'LITTLE', 'OPEN'] as const;
    const tones = ['WARM', 'CALM_FIRM', 'ASK_BACK'] as const;
    const topics = ['WHO_PICKS_UP', 'SHIFT_TO_PLAY', 'PRIVATE_MATTER', 'PAUSE_NOW'] as const;

    for (const sc of ALL_FRIEND_HOME_SCENARIOS) {
      for (const amount of amounts) {
        for (const tone of tones) {
          for (const topic of topics) {
            const opt = composeScenarioTurnOption(sc.id, amount, tone, topic, 1);
            expect(sc.nodes[opt.nextNodeId], `${sc.id} missing target ${opt.nextNodeId}`).toBeDefined();
            if (sc.id === 'scenario_bullying_crowd_corridor') {
              // ADR-003: Scenario 4 MUST NOT route to DIRECT_ANSWER, ASK_PEER, or casual PLAY_TOPIC distraction
              expect(['STATE_BOUNDARY', 'PAUSE_CONVERSATION', 'SEEK_ADULT_HELP']).toContain(opt.mode);
            }
          }
        }
      }
    }

    const latchSpy = vi.spyOn(sounds, 'playWoodLatch').mockImplementation(() => {});
    const view = createWave27TreeRenderer(
      <AppProvider>
        <FriendAsksHomeGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );
    expect(view.findByTestId('scenario1-expression-composer')).toBeTruthy();
    const shieldProp = view.findByTestId('friend-boundary-shield-prop');
    expect(shieldProp).toBeTruthy();
    view.fire(shieldProp, 'onClick');
    expect(latchSpy).toHaveBeenCalled();

    // Switch to Scenario 4 & verify ADR-003 safety guard
    view.fire(view.findByTestId('friend-scenario-tab-scenario_bullying_crowd_corridor'), 'onClick');
    expect(view.findByTestId('safety-protection-active-badge')).toBeTruthy();
    view.unmount();
  });

  it('8. TransferLab (6 scenarios): Scenarios 5-6 evaluation, origami clue flaps, reset on switch & AdventureSmartCoach precedence', () => {
    expect(TRANSFER_SCENARIOS.slice(4).map((s) => s.id)).toEqual([
      'transfer_rainy_tent_roles',
      'transfer_secret_sketchbook_boundary',
    ]);

    const tentScenario = TRANSFER_SCENARIOS[4];
    expect(tentScenario.underlyingStructure).toBe('CHOICE_TRADEOFF');
    const tentBad = evaluateTransferScenarioAttempt(
      tentScenario,
      tentScenario.cluesOrChoices.filter((c) => c.categoryOrPath === 'UNFAIR_MONOPOLY').map((c) => c.id)
    );
    expect(tentBad.isGoalMet).toBe(false);
    const tentGoodIds = [
      tentScenario.cluesOrChoices.find((c) =>
        ['TAKE_TURNS', 'ALTERNATIVE_TOGETHER', 'COOPERATE_PUSH'].includes(c.categoryOrPath)
      )!.id,
      tentScenario.cluesOrChoices.find((c) => c.categoryOrPath === 'LIMITATION_RECOGNIZED')!.id,
    ];
    expect(evaluateTransferScenarioAttempt(tentScenario, tentGoodIds).isGoalMet).toBe(true);

    const sketchScenario = TRANSFER_SCENARIOS[5];
    expect(sketchScenario.underlyingStructure).toBe('PRIVACY_BOUNDARY_CHOICE');
    const sketchText = JSON.stringify(sketchScenario);
    for (const jargon of ['事实与猜测', '双面币', '协商模型', '分通择']) {
      expect(sketchText).not.toContain(jargon);
    }

    const foldSpy = vi.spyOn(sounds, 'playPaperFold').mockImplementation(() => {});
    const view = createWave27TreeRenderer(
      <AppProvider>
        <TransferScenariosModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    expect(view.findByTestId('transfer-scenario-tab-5')).toBeTruthy();
    expect(view.findByTestId('transfer-scenario-tab-6')).toBeTruthy();
    view.fire(view.findByTestId('transfer-scenario-tab-5'), 'onClick');
    const flap1 = view.findByTestId('transfer-clue-flap-1');
    const flap2 = view.findByTestId('transfer-clue-flap-2');
    expect(flap1).toBeTruthy();
    expect(flap2).toBeTruthy();
    view.fire(flap1, 'onClick');
    expect(foldSpy).toHaveBeenCalled();

    // Switching scenario resets flipped flaps
    view.fire(view.findByTestId('transfer-scenario-tab-6'), 'onClick');
    expect(view.findByTestId('transfer-clue-flap-1')?.props['aria-expanded']).toBe(false);
    view.unmount();

    // AdventureSmartCoach backward-compatible precedence invariants
    const baseTransfer = deriveAdventureSmartCoachAdvice({
      gameId: 'transfer',
      companionId: 'guoguo_squirrel',
      transferChosenCount: 0,
      transferOutcomeShown: false,
    });
    const withFlapsTransfer = deriveAdventureSmartCoachAdvice({
      gameId: 'transfer',
      companionId: 'guoguo_squirrel',
      transferChosenCount: 0,
      transferOutcomeShown: false,
      unflippedCueCount: 2,
    });
    expect(withFlapsTransfer.pulseTarget).toBe(baseTransfer.pulseTarget);
    expect(withFlapsTransfer.mood).toBe(baseTransfer.mood);

    const baseBoat = deriveAdventureSmartCoachAdvice({
      gameId: 'toy_boat',
      companionId: 'guoguo_squirrel',
      boatExecutionPhase: 'PLANNING',
      hasPredictedOutcome: false,
    });
    const withWaterwheelBoat = deriveAdventureSmartCoachAdvice({
      gameId: 'toy_boat',
      companionId: 'guoguo_squirrel',
      boatExecutionPhase: 'PLANNING',
      hasPredictedOutcome: false,
      waterwheelOpen: false,
    });
    expect(withWaterwheelBoat.pulseTarget).toBe('boat-predict');
    expect(baseBoat.pulseTarget).toBe('boat-predict');
  });

  it('9. Medals (spatial-builder & detective-listener), clearAllData() reset, CompanionSessionMemory, Audit 19/19, TTS 100% & Child Redline Static Scan', () => {
    const newMedals = INITIAL_MEDALS.filter(
      (m) => m.id === 'spatial-builder' || m.id === 'detective-listener'
    );
    expect(newMedals).toHaveLength(2);
    for (const medal of newMedals) {
      expect(medal.category).toBe('adventure');
      expect(medal.unlocked).toBe(false);
      expect(medal.meaning.trim().length).toBeGreaterThan(0);
      expect(medal.offscreenAction.trim().length).toBeGreaterThan(0);
    }

    // CompanionSessionMemory propagation for spatial & transfer games + CompanionBanner echo
    recordSpatialGameCompletion('forest_bridge', 'bridge_lilypad_switch', {
      gameId: 'forest_bridge',
      scenarioTitle: '浮叶开关小水湾',
      eventStage: 'COMPLETED_OBSERVED',
      childChoiceSummary: '搭通了浮叶开关小水湾',
      companionReactionText: '刚刚在小溪搭通了「浮叶开关小水湾」，水车和木桥都稳稳当当！',
      updatedAt: new Date().toISOString(),
    });
    expect(getProductExperienceMetrics().latestCompanionMemory?.gameId).toBe('forest_bridge');

    recordTransferScenarioCompletion(
      'transfer_rainy_tent_roles',
      0,
      {
        status: 'COMPLETED_INDEPENDENT',
        selectedOptionCount: 2,
        isGoalMet: true,
      },
      {
        gameId: 'transfer_lab',
        scenarioTitle: '雨天图书角的布帐篷',
        eventStage: 'COMPLETED_OBSERVED',
        childChoiceSummary: '完成布帐篷协商',
        companionReactionText: '我们刚才在「雨天图书角的布帐篷」想出了大家都能开心的好办法！',
        updatedAt: new Date().toISOString(),
      }
    );
    expect(getProductExperienceMetrics().latestCompanionMemory?.gameId).toBe('transfer_lab');

    const bannerView = createWave27TreeRenderer(
      <AppProvider>
        <CompanionBanner />
      </AppProvider>
    );
    expect(bannerView.textOf()).toContain('雨天图书角的布帐篷');
    bannerView.unmount();

    // AppContext unlockMedal & clearAllData() full reset
    let capturedApp: ReturnType<typeof useApp> | null = null;
    const Probe: React.FC = () => {
      capturedApp = useApp();
      return null;
    };
    const appView = createWave27TreeRenderer(
      <AppProvider>
        <Probe />
      </AppProvider>
    );
    capturedApp!.unlockMedal('spatial-builder');
    capturedApp!.unlockMedal('detective-listener');
    appView.flush();
    expect(capturedApp!.medals.find((m) => m.id === 'spatial-builder')?.unlocked).toBe(true);
    expect(capturedApp!.medals.find((m) => m.id === 'detective-listener')?.unlocked).toBe(true);

    capturedApp!.clearAllData();
    appView.flush();
    expect(capturedApp!.medals.find((m) => m.id === 'spatial-builder')?.unlocked).toBe(false);
    expect(capturedApp!.medals.find((m) => m.id === 'detective-listener')?.unlocked).toBe(false);
    expect(getProductExperienceMetrics().latestCompanionMemory).toBeNull();
    appView.unmount();

    // ContentAuditRegistry 19/19 PASSED
    ContentAuditRegistry.resetToDefault();
    const auditRecords = ContentAuditRegistry.getAllRecords();
    expect(auditRecords).toHaveLength(19);
    expect(auditRecords.every((r) => r.auditStatus === 'PASSED' && !r.isRevoked)).toBe(true);

    // Global 4-companion TTS coverage 100%
    const voiceAudit = auditGlobalFourCompanionCoverage();
    expect(voiceAudit.missingEntries).toEqual([]);
    expect(voiceAudit.fullyCoveredLines).toBe(voiceAudit.totalRegisteredLines);

    // Static Child-View Redline Scan across all Wave 27 modified child components
    const wave27ChildComponents = [
      'src/components/InteractiveGames/ForestBridgeGame/ForestBridgeGame.tsx',
      'src/components/InteractiveGames/BlockBuilderGame/BlockBuilderGame.tsx',
      'src/components/InteractiveGames/ShapeMosaicGame/ShapeMosaicGame.tsx',
      'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
      'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
      'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
      'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
      'src/components/InteractiveGames/AdventureSmartCoach.tsx',
      'src/components/ChildIsland/CompanionBanner.tsx',
      'src/components/ChildIsland/Medals/MedalsModal.tsx',
    ];
    const disallowedHooksRe =
      /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore|Transition|DeferredValue|ImperativeHandle|InsertionEffect|DebugValue|Optimistic|ActionState)\b/;
    const tinyTextRe = /text-\[(?:[0-9](?:\.\d+)?|1[01](?:\.\d+)?)px\]/;
    const legacyBgRe =
      /\bbg-(?:white|(?:indigo|amber|teal|yellow|pink|rose|emerald|sky|slate|blue|orange|purple)-\d+|\[#FFFFFF\])\b/;
    const forbiddenNamesRe = /小水獭|猫头鹰博士|小兔米米|爸爸妈妈|伴伴|甜甜/;

    for (const rel of wave27ChildComponents) {
      const src = readRel(rel);
      const codeOnly = stripComments(src);
      expect(src, `${rel} disallowed React hook`).not.toMatch(disallowedHooksRe);
      expect(src, `${rel} sub-12px font class`).not.toMatch(tinyTextRe);
      expect(src, `${rel} #FFFFFF`).not.toMatch(/#FFFFFF/i);
      expect(src, `${rel} legacy bright bg-*`).not.toMatch(legacyBgRe);
      expect(src, `${rel} forbidden copy`).not.toMatch(forbiddenNamesRe);
      expect(src, `${rel} qy-spring-bounce`).not.toContain('qy-spring-bounce');
      expect(codeOnly, `${rel} overflow-hidden on qy-3d-diorama-plane`).not.toMatch(
        /className\s*=\s*["'`][^"'`]*qy-3d-diorama-plane[^"'`]*overflow-hidden|className\s*=\s*["'`][^"'`]*overflow-hidden[^"'`]*qy-3d-diorama-plane/
      );
      // Exclude internal data-satisfaction="PENDING_OBSERVATION" attribute required by sprint3FairytaleTransfer.test.tsx:514
      const scanText = src.replace(/['"]PENDING_OBSERVATION['"]/g, '""');
      for (const term of FORBIDDEN_ENGINEERING_TERMS) {
        expect(scanText, `${rel} forbidden term ${term}`).not.toContain(term);
      }
      for (const pat of FORBIDDEN_ENGINEERING_PATTERNS) {
        expect(scanText, `${rel} forbidden pattern`).not.toMatch(pat);
      }
      for (const m of src.matchAll(/<text[^>]*\bfontSize=(?:"|\{\s*)([0-9.]+)/g)) {
        expect(Number(m[1]), `${rel} <text fontSize=${m[1]}>`).toBeGreaterThanOrEqual(12);
      }
    }

    // Spatial trio must have zero countdown timers (no setInterval)
    for (const spatialRel of wave27ChildComponents.slice(0, 3)) {
      expect(readRel(spatialRel), `${spatialRel} must have no setInterval`).not.toContain('setInterval');
    }
  });

  it('10. CompanionBanner greetingText for ALL 18 spatial completions + ALL 6 transfer completions is prebaked in PREBAKED_TTS_BY_PROFILE_KEY for all 4 companions', () => {
    const companions = [
      { profileId: 'playful-buddy', companionName: '果果' },
      { profileId: 'warm-sister', companionName: '贝贝' },
      { profileId: 'gentle-guide', companionName: '天天' },
      { profileId: 'starlight-companion', companionName: '奇奇' },
    ] as const;

    const reactionTexts: Array<{ source: string; text: string }> = [
      ...FOREST_BRIDGE_LEVELS.map((level) => ({
        source: `forest_bridge:${level.id}`,
        text: `我们刚才一起在《小溪搭桥大冒险》搭通了「${level.title}」，每块木板都接得稳稳的！`,
      })),
      ...BLOCK_BUILDER_BLUEPRINTS.map((bp) => ({
        source: `block_builder:${bp.id}`,
        text: `我们刚才一起在《积木对称小屋》稳稳搭好了「${bp.title}」，左右两边像照镜子一样齐整！`,
      })),
      ...SHAPE_MOSAIC_PUZZLES.map((puzzle) => ({
        source: `shape_mosaic:${puzzle.id}`,
        text: `我们刚才一起在《七巧星光拼拼乐》拼好了「${puzzle.title}」，每块七巧板都转到了刚好的位置！`,
      })),
      ...TRANSFER_SCENARIOS.map((sc) => ({
        source: `transfer_lab:${sc.id}`,
        text: `我们刚刚在「${sc.title}」用自己的眼睛和思考完成了小挑战！`,
      })),
    ];

    expect(reactionTexts).toHaveLength(24);

    for (const { source, text } of reactionTexts) {
      for (const { profileId, companionName } of companions) {
        const greetingText = `你好呀！我是${companionName}。${text}`;
        const normKey = normalizeVoiceLookupKey(greetingText);
        const manifestKey = `${profileId}:${normKey}`;
        const hit = PREBAKED_TTS_BY_PROFILE_KEY[manifestKey];
        expect(hit, `Missing PREBAKED_TTS_BY_PROFILE_KEY entry for ${source} (${manifestKey}): "${greetingText}"`).toBeDefined();
        expect(hit.audioUrl).toContain('/audio/tts/');
        expect(hit.boundaries.length).toBeGreaterThan(0);
      }
    }
  });
});
