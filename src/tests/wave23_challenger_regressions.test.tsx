import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { resetParentAccessForTesting } from '../domain/privacy/parentAccess';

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

function renderTreeText(initialElement: React.ReactElement): string {
  const instances = new Map<string, { hooks: Array<{ tag: string; value?: any; deps?: any }>; hookIndex: number }>();
  const contextStack: Array<{ context: any; value: any }> = [];

  const reactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  function readContext(context: any) {
    for (let i = contextStack.length - 1; i >= 0; i--) {
      if (contextStack[i].context === context) return contextStack[i].value;
    }
    return context._currentValue;
  }

  function createDispatcher(instance: { hooks: any[]; hookIndex: number }) {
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
        return [cell.value, () => {}];
      },
      useRef(initialValue: any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({ tag: 'ref', value: { current: initialValue } });
        }
        return instance.hooks[idx].value;
      },
      useMemo(factory: () => any) {
        const idx = instance.hookIndex++;
        if (idx >= instance.hooks.length) {
          instance.hooks.push({ tag: 'memo', value: factory() });
        }
        return instance.hooks[idx].value;
      },
      useCallback(callback: any) {
        return callback;
      },
      useEffect() {},
      useContext(context: any) {
        return readContext(context);
      },
    };
  }

  function renderNode(node: any, pathKey: string): string {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((c, i) => renderNode(c, `${pathKey}.${i}`)).join(' ');
    if (!React.isValidElement(node)) return '';

    const el = node as React.ReactElement<any>;
    const type: any = el.type;
    if (type === React.Fragment) return renderNode(el.props.children, `${pathKey}.frag`);
    if (typeof type === 'object' && type !== null && ('_context' in type || '$$typeof' in type)) {
      const ctx = type._context || type;
      if ('value' in el.props) {
        contextStack.push({ context: ctx, value: el.props.value });
        try {
          return renderNode(el.props.children, `${pathKey}.ctx`);
        } finally {
          contextStack.pop();
        }
      }
    }
    if (typeof type === 'function') {
      const compName = type.displayName || type.name || 'Anonymous';
      const key = `${pathKey}:${compName}${el.key !== null ? `:${el.key}` : ''}`;
      let inst = instances.get(key);
      if (!inst) {
        inst = { hooks: [], hookIndex: 0 };
        instances.set(key, inst);
      }
      inst.hookIndex = 0;
      const prevH = reactInternals.H;
      reactInternals.H = createDispatcher(inst);
      let child: any;
      try {
        child = type(el.props);
      } finally {
        reactInternals.H = prevH;
      }
      return renderNode(child, key);
    }
    return renderNode(el.props.children, `${pathKey}.${String(type)}`);
  }

  return renderNode(initialElement, 'root');
}

describe('Wave 23 Challenger Shard 2 Regression Probes', () => {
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
    ContentAuditRegistry.resetToDefault();
    resetParentAccessForTesting();
  });

  it('BUG-1: StoryGroveModal live DOM for two-homes-rules must not render retired 小兔米米 while cameo uses 小兔提莫', () => {
    const domText = renderTreeText(
      <AppProvider>
        <StoryGroveModal isOpen={true} onClose={() => {}} initialLeafId="two-homes-rules" />
      </AppProvider>
    );
    expect(domText).not.toContain('小兔米米');
    expect(domText).not.toContain('米米');
  });

  it('BUG-2: .qy-tactile-press must transition color alongside background-color so toggle buttons never flash invisible light-on-light text', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    const match = css.match(/\.qy-tactile-press\s*\{[\s\S]*?\}/);
    expect(match).not.toBeNull();
    const block = match![0];
    if (block.includes('background-color')) {
      expect(block).toMatch(/(?<![-\w])color\s+\d+ms/);
    }
  });
});
