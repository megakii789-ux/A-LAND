import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { OfflineHugController } from '../domain/hug/offlineHugService';
import { HugRequestType, CommunicationStatus, CareResponsibility, CoPresenceStatus } from '../domain/hug/types';
import { Interactive3DCard } from '../components/common/Interactive3DCard';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { DifficultyBreakerModal } from '../components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal';
import { StarlightCabinModal } from '../components/ChildIsland/StarlightCabin/StarlightCabinModal';
import { CANONICAL_PREBAKED_ALIASES, speechNarrator } from '../utils/speech';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { COMPANION_SPECIES_MAP, COMPANION_DISPLAY_NAMES } from '../domain/companions/CompanionIdentity';
import { grantParentAccess, lockParentAccess, resetParentAccessForTesting } from '../domain/privacy/parentAccess';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';

interface HookCell {
  tag: 'state' | 'ref' | 'memo' | 'callback' | 'effect';
  value?: any;
  deps?: ReadonlyArray<any>;
  cleanup?: (() => void) | void;
}

interface ComponentInstance {
  hooks: HookCell[];
  hookIndex: number;
}

function areDepsEqual(prev: ReadonlyArray<any> | undefined, next: ReadonlyArray<any> | undefined): boolean {
  if (!prev || !next) return false;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return false;
  }
  return true;
}

function createTreeTestRenderer(initialElement: React.ReactElement) {
  let rootElement = initialElement;
  const instances = new Map<string, ComponentInstance>();
  const pendingEffects: Array<() => void> = [];
  const contextStack: Array<{ context: any; value: any }> = [];
  let latestTree: any = null;

  const reactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  function readContext(context: any) {
    for (let i = contextStack.length - 1; i >= 0; i--) {
      if (contextStack[i].context === context) {
        return contextStack[i].value;
      }
    }
    return context._currentValue;
  }

  function createDispatcher(instance: ComponentInstance) {
    return {
      useState(initialState: any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          const initial = typeof initialState === 'function' ? initialState() : initialState;
          instance.hooks.push({ tag: 'state', value: initial });
        }
        const cell = instance.hooks[idx];
        const setState = (updater: any) => {
          const next = typeof updater === 'function' ? updater(cell.value) : updater;
          if (!Object.is(cell.value, next)) {
            cell.value = next;
          }
        };
        return [cell.value, setState];
      },
      useRef(initialValue: any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({ tag: 'ref', value: { current: initialValue } });
        }
        return instance.hooks[idx].value;
      },
      useMemo(factory: () => any, deps?: ReadonlyArray<any>) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          const value = factory();
          instance.hooks.push({ tag: 'memo', value, deps });
          return value;
        }
        const cell = instance.hooks[idx];
        if (!areDepsEqual(cell.deps, deps)) {
          cell.value = factory();
          cell.deps = deps;
        }
        return cell.value;
      },
      useCallback(callback: any, deps?: ReadonlyArray<any>) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({ tag: 'callback', value: callback, deps });
          return callback;
        }
        const cell = instance.hooks[idx];
        if (!areDepsEqual(cell.deps, deps)) {
          cell.value = callback;
          cell.deps = deps;
        }
        return cell.value;
      },
      useEffect(create: () => (() => void) | void, deps?: ReadonlyArray<any>) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          const cell: HookCell = { tag: 'effect', deps };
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
            if (typeof cell.cleanup === 'function') {
              cell.cleanup();
            }
            cell.cleanup = create();
          });
        }
      },
      useContext(context: any) {
        return readContext(context);
      },
    };
  }

  function renderNode(node: any, path: string, seenPaths: Set<string>): any {
    if (node === null || node === undefined || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) {
      return node.map((child, idx) => renderNode(child, `${path}.${idx}`, seenPaths));
    }
    if (!React.isValidElement(node)) return null;

    const element = node as React.ReactElement<any>;
    const type: any = element.type;

    if (type === React.Fragment) {
      return renderNode(element.props.children, `${path}.frag`, seenPaths);
    }

    if (typeof type === 'object' && type !== null && ('_context' in type || '$$typeof' in type)) {
      const ctx = type._context || type;
      if ('value' in element.props) {
        contextStack.push({ context: ctx, value: element.props.value });
        try {
          return renderNode(element.props.children, `${path}.ctx`, seenPaths);
        } finally {
          contextStack.pop();
        }
      }
    }

    if (typeof type === 'function') {
      const compName = type.displayName || type.name || 'Anonymous';
      const instanceKey = `${path}:${compName}${element.key !== null ? `:${element.key}` : ''}`;
      seenPaths.add(instanceKey);

      let instance = instances.get(instanceKey);
      if (!instance) {
        instance = { hooks: [], hookIndex: 0 };
        instances.set(instanceKey, instance);
      }
      instance.hookIndex = 0;

      const prevDispatcher = reactInternals.H;
      reactInternals.H = createDispatcher(instance);
      let renderedChild: any;
      try {
        renderedChild = type(element.props);
      } finally {
        reactInternals.H = prevDispatcher;
      }
      return renderNode(renderedChild, instanceKey, seenPaths);
    }

    const renderedChildren = renderNode(element.props.children, `${path}.${String(type)}`, seenPaths);
    return {
      type,
      props: element.props,
      children: Array.isArray(renderedChildren)
        ? renderedChildren
        : renderedChildren !== null
          ? [renderedChildren]
          : [],
    };
  }

  function flushRender() {
    for (let pass = 0; pass < 6; pass++) {
      const seenPaths = new Set<string>();
      latestTree = renderNode(rootElement, 'root', seenPaths);

      for (const [key, inst] of Array.from(instances.entries())) {
        if (!seenPaths.has(key)) {
          for (const h of inst.hooks) {
            if (h.tag === 'effect' && typeof h.cleanup === 'function') {
              h.cleanup();
              h.cleanup = undefined;
            }
          }
          instances.delete(key);
        }
      }

      if (pendingEffects.length === 0) break;
      const effectsToRun = pendingEffects.splice(0, pendingEffects.length);
      for (const eff of effectsToRun) {
        eff();
      }
    }
  }

  flushRender();

  function collectText(node: any): string {
    if (node === null || node === undefined) return '';
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(collectText).join(' ');
    if (typeof node === 'object' && node.children) {
      return node.children.map(collectText).join(' ');
    }
    return '';
  }

  function findAll(predicate: (node: { type: any; props: any; text: string }) => boolean): Array<{
    type: any;
    props: any;
    text: string;
  }> {
    const matches: Array<{ type: any; props: any; text: string }> = [];
    function walk(node: any) {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (typeof node === 'object' && node.type) {
        const item = { type: node.type, props: node.props || {}, text: collectText(node) };
        if (predicate(item)) {
          matches.push(item);
        }
        walk(node.children);
      }
    }
    walk(latestTree);
    return matches;
  }

  return {
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
    findAll,
    click(node: { props: any } | null) {
      if (!node || typeof node.props.onClick !== 'function') {
        throw new Error('Node is missing onClick handler');
      }
      node.props.onClick({ preventDefault: () => {}, stopPropagation: () => {} });
      flushRender();
    },
    unmount() {
      for (const inst of instances.values()) {
        for (const h of inst.hooks) {
          if (h.tag === 'effect' && typeof h.cleanup === 'function') {
            h.cleanup();
          }
        }
      }
      instances.clear();
    },
  };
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

describe('Wave 21 Full-Site Audit & Two-Homes Calibration Regressions', () => {
  beforeEach(() => {
    const localMock = createMemoryStorage();
    const sessionMock = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: localMock, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: sessionMock, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: localMock,
        sessionStorage: sessionMock,
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
        matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
        scrollTo: () => {},
      },
      configurable: true,
    });
    ContentAuditRegistry.resetToDefault();
    resetParentAccessForTesting();
  });

  afterEach(() => {
    lockParentAccess();
    resetParentAccessForTesting();
    ContentAuditRegistry.resetToDefault();
  });

  it('clearAllData() clears sessionStorage active_open_hug_state, resets OfflineHugController, and resets presenceTier to A', () => {
    let latestApp: ReturnType<typeof useApp> | null = null;
    const Probe: React.FC = () => {
      latestApp = useApp();
      return <div data-testid="tier-val">{latestApp.presenceTier}</div>;
    };

    const view = createTreeTestRenderer(
      <AppProvider>
        <Probe />
      </AppProvider>
    );

    OfflineHugController.serializeActiveState({
      requestType: HugRequestType.INSTANT_HELP,
      communication: CommunicationStatus.SEND_FAILED,
      care: CareResponsibility.UNASSIGNED,
      coPresence: CoPresenceStatus.UNCONFIRMED,
      targetCaregiverName: '妈妈',
      message: '测试抱抱记录',
    });
    expect(sessionStorage.getItem('active_open_hug_state')).not.toBeNull();
    expect(OfflineHugController.restoreActiveState()).not.toBeNull();

    latestApp!.setPresenceTier('B');
    // Trigger one re-render flush so presenceTier state updates to B
    view.click({
      props: {
        onClick: () => {},
      },
    });
    expect(view.findByTestId('tier-val')?.text).toBe('B');

    // Clear all data via click so flushRender runs right after
    view.click({
      props: {
        onClick: () => {
          latestApp!.clearAllData();
        },
      },
    });

    expect(sessionStorage.getItem('active_open_hug_state')).toBeNull();
    expect(OfflineHugController.restoreActiveState()).toBeNull();
    expect(view.findByTestId('tier-val')?.text).toBe('A');
    view.unmount();
  });

  it('Interactive3DCard renders cleanly under strict 3-Hook sceneTestRenderer without useCallback failure', () => {
    const rendered = renderScene(Interactive3DCard, {
      children: <span data-testid="card-inner">探索地点</span>,
    });
    expect(rendered.testId('card-inner')).toBeTruthy();
    expect(rendered.text()).toContain('探索地点');
    rendered.unmount();
  });

  it("StoryGroveModal respects ContentAuditRegistry.hideContent('family-transition') for leaf 'not-my-fault'", () => {
    expect(ContentAuditRegistry.hideContent('family-transition', 'Wave 21 test hide')).toBe(true);

    const view = createTreeTestRenderer(
      <AppProvider>
        <StoryGroveModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );

    const leafBtn = view.findByTestId('story-catalog-leaf-not-my-fault');
    expect(leafBtn).toBeTruthy();
    expect(leafBtn?.text).toContain('已暂时隐藏');

    view.click(leafBtn);
    const blockedGate = view.findByTestId('story-leaf-audit-gate-blocked');
    expect(blockedGate).toBeTruthy();
    expect(blockedGate?.text).toContain('这片故事叶正在休息中');

    view.unmount();
  });

  it('FriendAsksHomeGame defaults to OWN_EXPRESSION when two-homes schedule is unconfigured', () => {
    grantParentAccess();
    const view = createTreeTestRenderer(
      <AppProvider>
        <FriendAsksHomeGame onExit={() => {}} />
      </AppProvider>
    );

    const framingStatus = view.findByTestId('active-framing-status');
    expect(framingStatus?.props['data-framing-mode']).toBe('OWN_EXPRESSION');
    expect(framingStatus?.props['data-two-homes-configured']).toBe('false');
    view.unmount();
  });

  it('preserves ContentAuditRegistry 16 default items and qiqi_deer companion identity invariants', () => {
    ContentAuditRegistry.resetToDefault();
    expect(ContentAuditRegistry.getAllRecords().length).toBe(16);
    expect(COMPANION_SPECIES_MAP.qiqi_deer).toBe('小梅花鹿');
    expect(COMPANION_DISPLAY_NAMES.qiqi_deer).toBe('小鹿奇奇');
  });

  it('P1-01 DifficultyBreakerModal harm-safety shield clears ordinary stones, blocks mixing, exits without medals', () => {
    let latestApp: ReturnType<typeof useApp> | null = null;
    const AppSpy: React.FC = () => {
      latestApp = useApp();
      return <DifficultyBreakerModal isOpen={true} onClose={() => {}} />;
    };

    const view = createTreeTestRenderer(
      <AppProvider>
        <AppSpy />
      </AppProvider>
    );

    view.click(view.findByTestId('breaker-pick-diff-two-homes'));
    view.click(view.findByTestId('breaker-sub-sub_specific_concern'));
    view.click(view.findByTestId('breaker-step-tab-tong'));
    view.click(view.findByTestId('breaker-step-tab-ze'));

    // First place an ordinary stone (act-th-spec-2)
    view.click(view.findByTestId('breaker-action-act-th-spec-2'));
    expect(view.findByTestId('breaker-stone-slot-0')?.text).toContain('环境过渡');

    // Now trigger harm-safety shield (act-th-spec-4) -> must clear act-th-spec-2 and lock out ordinary actions
    view.click(view.findByTestId('breaker-action-act-th-spec-4'));
    expect(view.findByTestId('breaker-harm-safety-banner')).toBeTruthy();
    expect(view.findByTestId('breaker-stone-slot-0')?.text).toContain('安全护盾');
    expect(view.findByTestId('breaker-stone-slot-1')?.text).not.toContain('环境过渡');

    expect(view.findByTestId('breaker-action-act-th-spec-1')?.props.disabled).toBe(true);
    expect(view.findByTestId('breaker-action-act-th-spec-2')?.props.disabled).toBe(true);
    expect(view.findByTestId('breaker-action-act-th-spec-3')?.props.disabled).toBe(true);

    // Completing goes to dedicated safety exit without ordinary medals or cheerful completion text
    view.click(view.findByTestId('breaker-complete-btn'));
    const completeView = view.findByTestId('breaker-step-complete');
    expect(completeView).toBeTruthy();
    expect(completeView?.props['data-safety-route']).toBe('true');
    expect(completeView?.text).toContain('安全护盾已启动');
    expect(completeView?.text).not.toContain('踏脚石铺好啦');
    expect(completeView?.text).not.toContain('环境过渡');

    const unlockedIds = latestApp!.medals.filter((m) => m.unlocked).map((m) => m.id);
    expect(unlockedIds).not.toContain('breaker-master');
    expect(unlockedIds).not.toContain('action-pioneer');

    view.unmount();
  });

  it('DifficultyBreakerModal preserves normal stepping-stone flow when no harm safety shield is triggered', () => {
    const view = createTreeTestRenderer(
      <AppProvider>
        <DifficultyBreakerModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );

    view.click(view.findByTestId('breaker-pick-diff-two-homes'));
    view.click(view.findByTestId('breaker-sub-sub_specific_concern'));
    view.click(view.findByTestId('breaker-step-tab-tong'));
    view.click(view.findByTestId('breaker-step-tab-ze'));

    view.click(view.findByTestId('breaker-action-act-th-spec-1'));
    expect(view.findByTestId('breaker-action-act-th-spec-2')?.props.disabled).toBe(false);
    view.click(view.findByTestId('breaker-action-act-th-spec-2'));

    expect(view.findByTestId('breaker-stone-slot-0')?.text).toContain('核实日程');
    expect(view.findByTestId('breaker-stone-slot-1')?.text).toContain('环境过渡');

    view.click(view.findByTestId('breaker-complete-btn'));
    const completeView = view.findByTestId('breaker-step-complete');
    expect(completeView?.props['data-safety-route']).toBe('false');
    expect(completeView?.text).toContain('踏脚石铺好啦');
    expect(completeView?.text).toContain('环境过渡');

    view.unmount();
  });

  it('CANONICAL_PREBAKED_ALIASES & StarlightCabinModal keep clean prebaked targets without deleted Red-zone strings', () => {
    expect(CANONICAL_PREBAKED_ALIASES['双向小桥看小住日历收拾小书包与安心想念']).toBe(
      '双向小桥看出行小日历收拾小书包与安心想念'
    );
    expect(
      speechNarrator.findPrebakedEntry(
        '双向小桥。看出行小日历、收拾小书包与安心想念',
        'playful-buddy'
      )
    ).not.toBeNull();

    const starlightView = createTreeTestRenderer(
      <AppProvider>
        <StarlightCabinModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    const replayBtn = starlightView.findAll(
      (n) => typeof n.props['aria-label'] === 'string' && /说一遍/.test(n.props['aria-label'])
    )[0] || null;
    expect(replayBtn).not.toBeNull();
    starlightView.click(replayBtn);
    expect(speechNarrator.getLastText()).toContain('每一块拼图都在照亮闪闪发光的你');
    expect(speechNarrator.getLastText()).not.toContain('家庭只是大拼图里的一片');
    starlightView.unmount();
  });
});
