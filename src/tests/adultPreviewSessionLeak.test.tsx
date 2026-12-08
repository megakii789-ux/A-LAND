import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { FriendAsksHomeGame } from '../components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame';
import { ToyBoatNegotiationGame } from '../components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame';
import { TransferScenariosModal } from '../components/InteractiveGames/TransferLab/TransferScenariosModal';
import { ParentGateModal } from '../components/ParentGateModal';
import { AppProvider, useApp } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import {
  PARENT_PASSCODE_STORAGE_KEY,
  hasConfiguredParentPasscode,
  hasParentAccess,
  lockParentAccess,
  resetParentAccessForTesting,
} from '../domain/privacy/parentAccess';

/**
 * Lightweight stateful React 19 component tree test harness for Vitest node environment.
 * Executes real functional components, React Context providers, useState, useEffect,
 * useRef, useMemo, useCallback, and event handlers without mocking component logic.
 */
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

function createStatefulTestRenderer(initialElement: React.ReactElement) {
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

    // React 19 Context Provider (either <Context value={...}> or <Context.Provider value={...}>)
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

    // Host element (div, button, input, form, span, etc.)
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
    for (let pass = 0; pass < 5; pass++) {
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
        if (Array.isArray(node.children)) {
          node.children.forEach(walk);
        }
      }
    }
    walk(latestTree);
    return matches;
  }

  return {
    rerender(nextElement?: React.ReactElement) {
      if (nextElement) {
        rootElement = nextElement;
      }
      flushRender();
    },
    getText() {
      return collectText(latestTree);
    },
    findButtonByText(substring: string) {
      return findAll((n) => n.type === 'button' && n.text.includes(substring))[0] || null;
    },
    findInputs() {
      return findAll((n) => n.type === 'input');
    },
    findForms() {
      return findAll((n) => n.type === 'form');
    },
    click(target: { props: any } | null) {
      if (!target || typeof target.props.onClick !== 'function') {
        throw new Error('Target button has no onClick handler');
      }
      target.props.onClick({
        stopPropagation: () => {},
        preventDefault: () => {},
      });
      flushRender();
    },
    setInput(index: number, value: string) {
      const inputs = findAll((n) => n.type === 'input');
      const target = inputs[index];
      if (!target || typeof target.props.onChange !== 'function') {
        throw new Error(`Input at index ${index} missing onChange handler`);
      }
      target.props.onChange({ target: { value } });
      flushRender();
    },
    async submitForm() {
      const form = findAll((n) => n.type === 'form')[0];
      if (!form || typeof form.props.onSubmit !== 'function') {
        throw new Error('Form missing onSubmit handler');
      }
      await form.props.onSubmit({
        preventDefault: () => {},
        stopPropagation: () => {},
      });
      await Promise.resolve();
      flushRender();
    },
    unmount() {
      for (const [, inst] of Array.from(instances.entries())) {
        for (const h of inst.hooks) {
          if (h.tag === 'effect' && typeof h.cleanup === 'function') {
            h.cleanup();
            h.cleanup = undefined;
          }
        }
      }
      instances.clear();
    },
  };
}

describe('Wave 17 Open Child Access & Lightweight 1-Tap Parent Confirmation', () => {
  beforeEach(() => {
    const localStore = new Map<string, string>();
    const sessionStore = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => localStore.get(k) ?? null,
      setItem: (k: string, v: string) => localStore.set(k, String(v)),
      removeItem: (k: string) => localStore.delete(k),
      clear: () => localStore.clear(),
    });
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => sessionStore.get(k) ?? null,
      setItem: (k: string, v: string) => sessionStore.set(k, String(v)),
      removeItem: (k: string) => sessionStore.delete(k),
      clear: () => sessionStore.clear(),
    });
    vi.stubGlobal('window', {
      localStorage: (globalThis as any).localStorage,
      sessionStorage: (globalThis as any).sessionStorage,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
      matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
      scrollTo: () => {},
    });
    vi.stubGlobal('document', {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    ContentAuditRegistry.resetToDefault();
    resetParentAccessForTesting();
  });

  afterEach(() => {
    resetParentAccessForTesting();
    ContentAuditRegistry.resetToDefault();
    vi.unstubAllGlobals();
  });

  it('Opens InteractiveGamesHubModal & all 4 games directly without PIN preview gates', () => {
    expect(ContentAuditRegistry.getAuditRecord('SCENE_B_PEER_BULLYING_FAMILY_V1')?.auditStatus).toBe('PASSED');
    expect(ContentAuditRegistry.getAuditRecord('SCENE_A_PEER_ASKING_RESIDENCE_V1')?.auditStatus).toBe('PASSED');
    expect(ContentAuditRegistry.getAuditRecord('SCENE_C_RAINY_OUTDOOR_CANCEL_V1')?.auditStatus).toBe('PASSED');

    const onClose = vi.fn();
    const view = createStatefulTestRenderer(
      <AppProvider>
        <InteractiveGamesHubModal isOpen={true} onClose={onClose} />
      </AppProvider>
    );

    expect(view.getText()).not.toContain('这个小游戏正在做最后准备');
    expect(view.getText()).not.toContain('家长 / 审阅人验证预览');
    expect(view.getText()).not.toContain('准备中');
    expect(view.findButtonByText('朋友来做客')).not.toBeNull();
    view.click(view.findButtonByText('朋友来做客'));
    expect(view.getText()).not.toContain('这个小游戏正在做最后准备');
    view.unmount();

    const standaloneView = createStatefulTestRenderer(
      <AppProvider>
        <CrayonDetectiveGame onExit={() => {}} />
        <FriendAsksHomeGame onExit={() => {}} />
        <ToyBoatNegotiationGame onExit={() => {}} />
        <TransferScenariosModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    expect(standaloneView.getText()).not.toContain('正在由大人们做最后的安全检查');
    standaloneView.unmount();
  });

  it('Opens StoryGroveModal directly and shows gentle parent-hidden fallback without PIN button when hidden', () => {
    const storyView = createStatefulTestRenderer(
      <AppProvider>
        <StoryGroveModal isOpen={true} onClose={() => {}} initialLeafId="cup-size" />
      </AppProvider>
    );

    expect(storyView.getText()).not.toContain('准备中 · 需大人陪同');
    storyView.click(storyView.findButtonByText('看看详情'));
    expect(storyView.getText()).not.toContain('这片故事叶正在由大人细心检查中');

    // Explicitly hiding cup-size via ContentAuditRegistry triggers gentle parent-hidden card (no PIN prompt)
    expect(ContentAuditRegistry.hideContent('cup-size')).toBe(true);
    storyView.rerender();
    expect(storyView.getText()).toContain('这片故事叶正在休息中');
    expect(storyView.getText()).not.toContain('需输入家长 PIN');

    ContentAuditRegistry.resetToDefault();
    storyView.rerender();
    expect(storyView.getText()).not.toContain('这片故事叶正在休息中');
    storyView.unmount();
  });

  it('ParentGateModal enforces gentle 4-6 digit setup, unlock, forgot-password reset, and session lock', async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    const gateView = createStatefulTestRenderer(
      <ParentGateModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />
    );

    // 1. Setup mode renders 2 inputs and cancel/save buttons
    expect(gateView.findInputs()).toHaveLength(2);
    expect(gateView.getText()).toContain('设置家长保护密码');

    const closeBtn = gateView.findButtonByText('返回孩子小岛');
    expect(closeBtn).not.toBeNull();
    gateView.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(hasParentAccess()).toBe(false);

    // Mismatched confirm shows error
    gateView.setInput(0, '2468');
    gateView.setInput(1, '1357');
    await gateView.submitForm();
    expect(gateView.getText()).toContain('两次输入的密码不一样');
    expect(hasParentAccess()).toBe(false);

    // Matching 4-6 digit saves hashed passcode & unlocks
    gateView.setInput(0, '2468');
    gateView.setInput(1, '2468');
    await gateView.submitForm();
    expect(hasParentAccess()).toBe(true);
    expect(hasConfiguredParentPasscode()).toBe(true);
    const savedRecord = JSON.parse(localStorage.getItem(PARENT_PASSCODE_STORAGE_KEY)!);
    expect(Object.keys(savedRecord).sort()).toEqual(['alg', 'hash', 'iterations', 'salt', 'version']);
    expect(savedRecord.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(onSuccess).toHaveBeenCalledTimes(1);

    // 2. Lock on return to child -> reopen gate shows single unlock input
    lockParentAccess();
    expect(hasParentAccess()).toBe(false);
    gateView.rerender(<ParentGateModal isOpen={false} onClose={onClose} onSuccess={onSuccess} />);
    gateView.rerender(<ParentGateModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />);
    expect(gateView.getText()).toContain('家长端密码验证');
    expect(gateView.findInputs()).toHaveLength(1);

    // Wrong passcode gives gentle feedback without locking out
    gateView.setInput(0, '9999');
    await gateView.submitForm();
    expect(gateView.getText()).toContain('密码不太对');
    expect(hasParentAccess()).toBe(false);

    // SubtleCrypto failure converges safely without leaving submit spinner stuck
    const rejectSpy = vi
      .spyOn(globalThis.crypto.subtle, 'deriveBits')
      .mockRejectedValueOnce(new Error('derive-failed'));
    try {
      gateView.setInput(0, '2468');
      await gateView.submitForm();
      expect(hasParentAccess()).toBe(false);
      expect(gateView.findButtonByText('验证并进入')).not.toBeNull();
    } finally {
      rejectSpy.mockRestore();
    }

    // Stale async verify cancelled when switching to forgot-password confirmation never calls onSuccess
    let resolveDeferredVerify!: (buf: ArrayBuffer) => void;
    let notifyVerifyStarted!: () => void;
    const verifyStarted = new Promise<void>((r) => {
      notifyVerifyStarted = r;
    });
    const pendingVerifySpy = vi
      .spyOn(globalThis.crypto.subtle, 'deriveBits')
      .mockImplementationOnce(
        () =>
          new Promise<ArrayBuffer>((resolve) => {
            resolveDeferredVerify = resolve;
            notifyVerifyStarted();
          })
      );
    try {
      const validHashBytes = new Uint8Array(
        (savedRecord.hash.match(/.{2}/g) as string[]).map((h: string) => parseInt(h, 16))
      );
      gateView.setInput(0, '2468');
      const submitPromise = gateView.submitForm();
      await verifyStarted;
      const forgotDuringSubmit = gateView.findButtonByText('忘记密码');
      expect(forgotDuringSubmit).not.toBeNull();
      gateView.click(forgotDuringSubmit);
      expect(gateView.getText()).toContain('重设家长密码');
      resolveDeferredVerify(validHashBytes.buffer);
      await submitPromise;
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(hasParentAccess()).toBe(false);
      const cancelResetBtn = gateView.findButtonByText('取消返回');
      expect(cancelResetBtn).not.toBeNull();
      gateView.click(cancelResetBtn);
    } finally {
      pendingVerifySpy.mockRestore();
    }

    // Forgot-password 2-step reset clears old passcode & returns to setup
    const forgotBtn = gateView.findButtonByText('忘记密码');
    expect(forgotBtn).not.toBeNull();
    gateView.click(forgotBtn);
    expect(gateView.getText()).toContain('重设家长密码');
    const confirmResetBtn = gateView.findButtonByText('确认重设密码');
    expect(confirmResetBtn).not.toBeNull();
    gateView.click(confirmResetBtn);
    expect(hasConfiguredParentPasscode()).toBe(false);
    expect(gateView.findInputs()).toHaveLength(2);
    expect(gateView.getText()).toContain('设置家长保护密码');

    gateView.unmount();
  });
});
