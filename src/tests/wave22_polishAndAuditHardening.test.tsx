import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { HugSupportEntry } from '../components/ChildIsland/HugSupportEntry';
import { OfflineHugController } from '../domain/hug/offlineHugService';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { getCanonicalContentPayload } from '../domain/cognitive/contentPayloads';
import { INITIAL_LEAF_SCENARIOS } from '../data/mockData';
import { INTERACTIVE_STORY_LEAVES } from '../domain/storyGrove/interactiveStoryLeaves';
import { StarlightCabinModal } from '../components/ChildIsland/StarlightCabin/StarlightCabinModal';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { PersonalizationSettingsModal } from '../components/ChildIsland/Personalization/PersonalizationSettingsModal';
import { TwoHomesBridgeModal } from '../components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal';
import * as LegacyChildIllustrations from '../components/ChildIsland/StoryIllustrations';
import { grantParentAccess, lockParentAccess, resetParentAccessForTesting } from '../domain/privacy/parentAccess';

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
    rerender: flushRender,
    fullText() {
      return collectText(latestTree);
    },
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
    findByAriaLabel(label: string) {
      return findAll((n) => n.props['aria-label'] === label)[0] || null;
    },
    findAll,
    async clickAsync(node: { props: any } | null) {
      if (!node || typeof node.props.onClick !== 'function') {
        throw new Error('Node is missing onClick handler');
      }
      await node.props.onClick({ preventDefault: () => {}, stopPropagation: () => {} });
      await Promise.resolve();
      await Promise.resolve();
      flushRender();
    },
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

describe('Wave 22 Polish & ADR-004 Audit Hardening Regressions', () => {
  let windowListeners: Map<string, Set<(ev: any) => void>>;

  beforeEach(() => {
    const localMock = createMemoryStorage();
    const sessionMock = createMemoryStorage();
    windowListeners = new Map();

    Object.defineProperty(globalThis, 'localStorage', { value: localMock, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: sessionMock, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: localMock,
        sessionStorage: sessionMock,
        addEventListener: (type: string, fn: (ev: any) => void) => {
          if (!windowListeners.has(type)) windowListeners.set(type, new Set());
          windowListeners.get(type)!.add(fn);
        },
        removeEventListener: (type: string, fn: (ev: any) => void) => {
          windowListeners.get(type)?.delete(fn);
        },
        dispatchEvent: (ev: any) => {
          const type = ev?.type;
          if (type && windowListeners.has(type)) {
            for (const fn of Array.from(windowListeners.get(type)!)) {
              fn(ev);
            }
          }
          return true;
        },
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

  it('S-02: real qy:caregiver-storage-wiped event clears both instant & async states inside mounted HugSupportEntry', async () => {
    let latestApp: ReturnType<typeof useApp> | null = null;
    const SpyHost: React.FC = () => {
      latestApp = useApp();
      return <HugSupportEntry />;
    };

    const view = createTreeTestRenderer(
      <AppProvider>
        <SpyHost />
      </AppProvider>
    );

    // Open HugSupportEntry modal and activate both instant help & async miss states
    view.click(view.findByAriaLabel('找大人抱抱与想念入口：点击打开求助与想念窗口'));
    await view.clickAsync(view.findByAriaLabel('在屏幕上开启找大人提醒'));
    expect(view.findByAriaLabel('我身边有大人了，关闭提醒')).toBeTruthy();
    expect(sessionStorage.getItem('active_open_hug_state')).not.toBeNull();

    view.click(view.findByAriaLabel('入口B：我想告诉 Ta 我想 Ta 了'));
    await view.clickAsync(view.findByAriaLabel('在小岛写下想念信（保存在本机）'));
    expect(view.fullText()).toContain('再写一封想念信');

    // Fire clearAllData() -> dispatches real qy:caregiver-storage-wiped event to HugSupportEntry
    view.click({
      props: {
        onClick: () => {
          latestApp!.clearAllData();
        },
      },
    });

    expect(sessionStorage.getItem('active_open_hug_state')).toBeNull();
    expect(OfflineHugController.restoreActiveState()).toBeNull();
    expect(view.findByAriaLabel('我身边有大人了，关闭提醒')).toBeNull();
    expect(view.fullText()).not.toContain('再写一封想念信');

    view.unmount();
  });

  it('S-04: ContentAuditRegistry hide/reopen and canonical payload SHA-256 tamper detection work deterministically', () => {
    for (const id of ['family-transition', 'two-homes-bridge', 'game_friend_asks_home']) {
      expect(ContentAuditRegistry.canRenderContent(id)).toBe(true);
      expect(ContentAuditRegistry.hideContent(id, 'Wave 22 test hide')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent(id)).toBe(false);

      expect(ContentAuditRegistry.openContent(id, 'Wave 22 test reopen')).toBe(true);
      expect(ContentAuditRegistry.canRenderContent(id)).toBe(true);

      const canonical = getCanonicalContentPayload(id);
      expect(canonical).toBeDefined();
      expect(ContentAuditRegistry.isContentAuditValid(id, canonical)).toBe(true);
      expect(
        ContentAuditRegistry.isContentAuditValid(id, {
          ...(canonical as Record<string, unknown>),
          title: '恶意篡改文案',
        })
      ).toBe(false);
    }
  });

  it('SUG-01 & SUG-02: StarlightCabinModal uses positive balanced puzzle copy and legacy dead illustration exports are removed', () => {
    const view = createTreeTestRenderer(
      <AppProvider>
        <StarlightCabinModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    const text = view.fullText();
    expect(text).toContain('每一块星光拼图都同样珍贵，它们一起照亮独一无二的你！');
    expect(text).not.toContain('家庭和其他 5 块一样大');
    view.unmount();

    expect('OwlCompanionIllustration' in LegacyChildIllustrations).toBe(false);
    expect('TwoHomesLanternWarmthIllustration' in LegacyChildIllustrations).toBe(false);
  });

  it('SUG-04: FriendAsksHomeGame replaces legacy title in audit-hidden view and pagination aria-labels', () => {
    expect(ContentAuditRegistry.hideContent('game_friend_asks_home', 'Test hidden wording')).toBe(true);
    const hiddenView = createTreeTestRenderer(
      <AppProvider>
        <FriendAsksHomeGame onExit={() => {}} />
      </AppProvider>
    );
    const hiddenText = hiddenView.fullText();
    expect(hiddenText).toContain('身边的大人在家庭设置里暂时收起了「朋友来做客」');
    expect(hiddenText).not.toContain('朋友问起我的家');
    hiddenView.unmount();

    expect(ContentAuditRegistry.openContent('game_friend_asks_home', 'Reopen')).toBe(true);
    grantParentAccess();
    const openView = createTreeTestRenderer(
      <AppProvider>
        <FriendAsksHomeGame onExit={() => {}} />
      </AppProvider>
    );
    expect(openView.findByAriaLabel('上一页 · 朋友来做客')).toBeTruthy();
    expect(openView.findByAriaLabel('下一页 · 朋友来做客')).toBeTruthy();
    expect(openView.findByAriaLabel('上一页 · 朋友问起我的家')).toBeNull();
    expect(openView.findByAriaLabel('下一页 · 朋友问起我的家')).toBeNull();
    openView.unmount();
  });

  it('SUG-05 / S-03: StoryGroveModal catalog hides summary & character teaser on hidden leaf while preserving resting gate', () => {
    const notMyFaultSummary = INITIAL_LEAF_SCENARIOS.find((l) => l.id === 'not-my-fault')!.summary;
    expect(notMyFaultSummary.length).toBeGreaterThan(10);

    expect(ContentAuditRegistry.hideContent('family-transition', 'Hide teaser')).toBe(true);
    const view = createTreeTestRenderer(
      <AppProvider>
        <StoryGroveModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );

    const card = view.findByTestId('story-catalog-leaf-not-my-fault');
    expect(card).toBeTruthy();
    expect(card?.text).toContain('暂时收起了这片故事叶');
    expect(card?.text).toContain('已由大人暂时收起');
    expect(card?.text).not.toContain(notMyFaultSummary);

    view.click(card);
    expect(view.findByTestId('story-leaf-audit-gate-blocked')).toBeTruthy();
    view.unmount();
  });

  it('SUG-06 & SUG-07: PersonalizationSettingsModal removes engineering jargon and Qiqi/voice badge stay aligned', () => {
    const persView = createTreeTestRenderer(
      <AppProvider>
        <PersonalizationSettingsModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );

    const a11yTab = persView.findAll((n) => n.type === 'button' && n.text.includes('语音与操作'))[0];
    persView.click(a11yTab);
    expect(persView.fullText()).toContain('大尺寸防误触按钮');
    expect(persView.fullText()).not.toContain('>= 56px');

    const privacyTab = persView.findAll((n) => n.type === 'button' && n.text.includes('隐私与重置'))[0];
    persView.click(privacyTab);
    expect(persView.fullText()).not.toContain('localStorage');
    const enableSaveBtn = persView.findAll(
      (n) => n.type === 'button' && n.text.includes('允许保存在本机')
    )[0];
    if (enableSaveBtn) {
      persView.click(enableSaveBtn);
    }
    expect(persView.fullText()).toContain('浏览器存储');
    expect(persView.fullText()).not.toContain('localStorage');
    persView.unmount();

    const notMyFaultStr = JSON.stringify(INTERACTIVE_STORY_LEAVES['not-my-fault']);
    expect(notMyFaultStr).toContain('小鹿奇奇');
    expect(notMyFaultStr).not.toContain('小梅花鹿奇奇');

    const bridgeView = createTreeTestRenderer(
      <AppProvider>
        <TwoHomesBridgeModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    const voiceBadge = bridgeView.findByTestId('transition-voice-badge');
    expect(voiceBadge?.props['data-neural-voice-id']).toBe('zh-CN-XiaoyiNeural');
    expect(voiceBadge?.text).toContain('zh-CN-XiaoyiNeural');
    bridgeView.unmount();
  });
});
