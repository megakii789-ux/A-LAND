import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import {
  AdventureSmartCoach,
  deriveAdventureSmartCoachAdvice,
} from '../components/InteractiveGames/AdventureSmartCoach';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';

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

function createTreeRenderer(initialElement: React.ReactElement) {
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

  function textOf(node: any = latestTree): string {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (node && typeof node === 'object' && node.children) return textOf(node.children);
    return '';
  }

  return {
    flush: flushRender,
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

describe('Wave 25 Gate 2 Challenger Regression Probes', () => {
  let docListeners: Array<(e: any) => void> = [];

  beforeEach(() => {
    docListeners = [];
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
    Object.defineProperty(globalThis, 'document', {
      value: {
        activeElement: { tagName: 'BODY' },
        addEventListener: (type: string, fn: (e: any) => void) => {
          if (type === 'keydown') docListeners.push(fn);
        },
        removeEventListener: (type: string, fn: (e: any) => void) => {
          if (type === 'keydown') {
            docListeners = docListeners.filter((f) => f !== fn);
          }
        },
      },
      configurable: true,
    });
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    ContentAuditRegistry.resetToDefault();
    vi.restoreAllMocks();
  });

  it('BUG-1: SmartCoach advances to clue-basket / revise-hypothesis when child finds key evidence without first selecting initialHypothesis', () => {
    // Pure state-machine differential check
    const adviceWithKeyEvidence = deriveAdventureSmartCoachAdvice({
      gameId: 'detective',
      companionId: 'guoguo_squirrel',
      hasInitialHypothesis: false,
      inspectedClueCount: 2,
      hasKeyEvidence: true,
      sortedCount: 0,
      hasRevisedHypothesis: false,
      hasChosenAction: false,
      isCaseComplete: false,
    });
    expect(adviceWithKeyEvidence.pulseTarget).toBe('clue-basket');

    // End-to-end component state probe in CrayonDetectiveGame (Scene-First flow without Step 1)
    const view = createTreeRenderer(
      <AppProvider>
        <CrayonDetectiveGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );
    // Tap curtain twice (reveal + collect key evidence) and cat tracks once
    view.fire(view.findByTestId('scene-hotspot-hs_curtain'), 'onClick');
    view.fire(view.findByTestId('scene-hotspot-hs_curtain'), 'onClick');
    view.fire(view.findByTestId('scene-hotspot-hs_cat_tracks'), 'onClick');

    // Goal pill advances to sorting clues, so SmartCoach must match ('clue-basket') instead of getting stuck on 'initial-hypothesis'
    expect(view.textOf(view.findByTestId('detective-current-goal-pill'))).toContain('分一分');
    expect(view.findByTestId('adventure-smart-coach')?.props['data-pulse-target']).toBe('clue-basket');
    view.unmount();
  });

  it('BUG-2: ToyBoatNegotiationGame Task 1 (turn-taking) SmartCoach prompts boat-predict / boat-launch rather than sluice-lever', () => {
    const view = createTreeRenderer(
      <AppProvider>
        <ToyBoatNegotiationGame onExit={() => {}} embeddedInHub={true} />
      </AppProvider>
    );

    const coach = view.findByTestId('adventure-smart-coach');
    expect(coach).toBeTruthy();
    // On Task 1 (task_turn_and_waiting), coach should guide predicting outcome ('boat-predict'), NOT dual sluice levers ('sluice-lever')
    expect(coach?.props['data-pulse-target']).toBe('boat-predict');

    // After predicting outcome, coach should guide launching ('boat-launch'), NOT 'sluice-lever'
    view.fire(view.findByTestId('predict-outcome-BOTH_HAPPY'), 'onClick');
    expect(view.findByTestId('adventure-smart-coach')?.props['data-pulse-target']).toBe('boat-launch');
    view.unmount();
  });

  it('PASS-CHECK: Embedded Hub Escape isolation keeps Hub open when nested Detective Synthesis modal closes via Escape', () => {
    const onCloseHub = vi.fn();
    const view = createTreeRenderer(
      <AppProvider>
        <InteractiveGamesHubModal isOpen={true} onClose={onCloseHub} initialGame="detective" />
      </AppProvider>
    );

    // Open Synthesis modal inside embedded CrayonDetectiveGame
    view.fire(view.findByTestId('open-detective-synthesis-btn'), 'onClick');
    expect(view.findByTestId('synthesis-child-own-judgment')).toBeTruthy();

    // Dispatch Escape key: should close Synthesis modal first without closing Hub
    const stopImmediate = vi.fn();
    for (const fn of [...docListeners]) {
      fn({
        key: 'Escape',
        stopImmediatePropagation: stopImmediate,
        stopPropagation: vi.fn(),
      });
    }
    view.flush();
    expect(onCloseHub).not.toHaveBeenCalled();
    expect(view.findByTestId('synthesis-child-own-judgment')).toBeNull();

    // Next Escape closes Hub
    for (const fn of [...docListeners]) {
      fn({
        key: 'Escape',
        stopImmediatePropagation: vi.fn(),
        stopPropagation: vi.fn(),
      });
    }
    view.flush();
    expect(onCloseHub).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('PASS-CHECK: AdventureSmartCoach reducedMotion toggle clears pulse class and sets data-reduced-motion="true"', () => {
    Object.defineProperty(window, 'matchMedia', {
      value: () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
      configurable: true,
    });
    const view = createTreeRenderer(
      <AppProvider>
        <AdventureSmartCoach
          gameId="friend_asks"
          companionId="qiqi_deer"
          friendIsSafetyActive={true}
          friendIsTerminal={true}
        />
      </AppProvider>
    );
    const coach = view.findByTestId('adventure-smart-coach');
    expect(coach?.props['data-reduced-motion']).toBe('true');
    expect(coach?.props['data-pulse-target']).toBe('friend-safety-shield');
    expect(coach?.props['data-mood']).toBe('protective');
    expect(String(coach?.props.className)).not.toContain('qy-3d-coach-pulse');
    view.unmount();
  });
});
