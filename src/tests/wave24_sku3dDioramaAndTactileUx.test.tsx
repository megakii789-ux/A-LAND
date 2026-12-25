import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../context/AppContext';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import {
  clearPrebakedTtsManifestForTest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';
import { Interactive3DCard } from '../components/common/Interactive3DCard';
import { Interactive3DMedalToken } from '../components/common/Interactive3DMedalToken';
import { StorybookStageShell } from '../components/common/StorybookStageShell';
import { StorybookSpreadCard } from '../components/common/StorybookPageDeck';
import { DifficultyBreakerModal } from '../components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { TwoHomesBridgeModal } from '../components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal';

const ROOT = process.cwd();

function readRel(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), 'utf8');
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const WAVE24_ALL_30_MODIFIED_FILES = [
  // Package 0
  'src/index.css',
  'src/components/common/StorybookStageShell.tsx',
  'src/components/common/StorybookPageDeck.tsx',
  'src/components/common/Interactive3DCard.tsx',
  'src/visual-v2/LivingStorybookStageOverlay.tsx',
  // Package 1 (SKUs 1-5)
  'src/visual-v2/IslandMapV2.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/CalmCornerModal.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  // Package 2 (SKUs 6-9)
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
  // Package 3 (SKUs 10-14)
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
  'src/components/InteractiveGames/StorybookPresentation.tsx',
  'src/components/InteractiveGames/StorybookPanels.css',
  // Package 4 (SKU 15)
  'src/components/ChildIsland/CompanionBanner.tsx',
  'src/components/ChildIsland/HugButton.tsx',
  'src/components/ChildIsland/HugSupportEntry.tsx',
  'src/components/ChildIsland/GentleWindDownLantern.tsx',
  'src/components/ChildIsland/Medals/MedalsModal.tsx',
  'src/components/ParentCoach/CognitiveDimension3DArtifact.tsx',
  'src/components/ParentCoach/ParentDashboard.tsx',
] as const;

const WAVE24_TSX_FILES = WAVE24_ALL_30_MODIFIED_FILES.filter((f) => !f.endsWith('.css'));

const WAVE24_CHILD_FACING_TSX_FILES = WAVE24_TSX_FILES.filter(
  (f) => !f.startsWith('src/components/ParentCoach/')
);

const SKU_3D_CONTRACT_MATRIX: Array<{
  sku: string;
  file: string;
  requiredTokens: string[];
}> = [
  {
    sku: 'SKU-1 IslandMapV2',
    file: 'src/visual-v2/IslandMapV2.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-backdrop', 'qy-3d-foreground', 'qy-3d-clay-pill', 'qy-3d-standee', 'Interactive3DCard', 'qy-3d-book-stack'],
  },
  {
    sku: 'SKU-2 WeatherStationModal',
    file: 'src/components/ChildIsland/WeatherStationModal.tsx',
    requiredTokens: ['StorybookStageShell', 'qy-3d-standee', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'qy-3d-book-stack'],
  },
  {
    sku: 'SKU-3 CalmCornerModal & CalmSpace',
    file: 'src/components/ChildIsland/CalmSpace.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-backdrop', 'qy-3d-foreground', 'qy-3d-wood-tile', 'qy-3d-clay-pill'],
  },
  {
    sku: 'SKU-3b CalmCornerModal',
    file: 'src/components/ChildIsland/CalmCornerModal.tsx',
    requiredTokens: ['qy-3d-wood-tile', 'qy-3d-clay-pill', 'qy-3d-diorama-stage'],
  },
  {
    sku: 'SKU-4 StoryGroveModal & StoryIllustrations',
    file: 'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
    requiredTokens: ['StorybookStageShell', 'qy-3d-book-stack', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'Interactive3DCard', 'mode="ambient-only"'],
  },
  {
    sku: 'SKU-4b StoryIllustrations',
    file: 'src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-book-stack', 'mode="ambient-only"'],
  },
  {
    sku: 'SKU-5 StarlightCabinModal',
    file: 'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'qy-3d-book-stack', 'qy-3d-specular'],
  },
  {
    sku: 'SKU-6 ThoughtDetectiveLabModal',
    file: 'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-specular', 'qy-3d-clay-pill', 'qy-3d-wood-tile'],
  },
  {
    sku: 'SKU-7 CourageHouseModal',
    file: 'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'qy-3d-book-stack'],
  },
  {
    sku: 'SKU-8 TwoHomesBridgeModal',
    file: 'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-clay-pill', 'qy-3d-wood-tile', 'qy-3d-standee', '离开双向小桥'],
  },
  {
    sku: 'SKU-9 DifficultyBreakerModal',
    file: 'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'isHarmSafetyActive'],
  },
  {
    sku: 'SKU-10 InteractiveGamesHubModal',
    file: 'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
    requiredTokens: ['qy-3d-book-stack', 'qy-3d-wood-tile', 'qy-3d-foreground', 'qy-3d-standee'],
  },
  {
    sku: 'SKU-11 CrayonDetectiveGame',
    file: 'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-backdrop', 'qy-3d-standee', 'qy-3d-specular', 'qy-3d-wood-tile'],
  },
  {
    sku: 'SKU-12 ToyBoatNegotiationGame',
    file: 'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-standee', 'qy-3d-wood-tile', 'qy-3d-clay-pill'],
  },
  {
    sku: 'SKU-13 FriendAsksHomeGame',
    file: 'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-standee', 'qy-3d-clay-pill', 'qy-3d-wood-tile'],
  },
  {
    sku: 'SKU-14 TransferScenariosModal & Presentation',
    file: 'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
    requiredTokens: ['StorybookStageShell', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'qy-3d-book-stack'],
  },
  {
    sku: 'SKU-15a CompanionBanner',
    file: 'src/components/ChildIsland/CompanionBanner.tsx',
    requiredTokens: ['qy-3d-standee', 'qy-3d-clay-pill', 'qy-3d-book-stack'],
  },
  {
    sku: 'SKU-15b HugButton',
    file: 'src/components/ChildIsland/HugButton.tsx',
    requiredTokens: ['qy-3d-clay-pill', 'qy-3d-standee'],
  },
  {
    sku: 'SKU-15c HugSupportEntry',
    file: 'src/components/ChildIsland/HugSupportEntry.tsx',
    requiredTokens: ['qy-3d-clay-pill', 'qy-3d-wood-tile', 'qy-3d-book-stack', 'Interactive3DCard'],
  },
  {
    sku: 'SKU-15d GentleWindDownLantern',
    file: 'src/components/ChildIsland/GentleWindDownLantern.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-standee', 'qy-3d-clay-pill'],
  },
  {
    sku: 'SKU-15e MedalsModal',
    file: 'src/components/ChildIsland/Medals/MedalsModal.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-wood-tile', 'qy-3d-clay-pill', 'Interactive3DMedalToken'],
  },
  {
    sku: 'SKU-15f CognitiveDimension3DArtifact',
    file: 'src/components/ParentCoach/CognitiveDimension3DArtifact.tsx',
    requiredTokens: ['qy-3d-diorama-stage', 'qy-3d-diorama-plane', 'qy-3d-wood-tile', 'qy-3d-specular', 'useReducedMotionFlag'],
  },
  {
    sku: 'SKU-15g ParentDashboard',
    file: 'src/components/ParentCoach/ParentDashboard.tsx',
    requiredTokens: ['qy-3d-book-stack', 'qy-3d-clay-pill'],
  },
];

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
 * Lightweight tree renderer enforcing the React 3-Hook whitelist (useState/useRef/useEffect)
 * on all child/shared components while allowing Context reads from AppProvider,
 * and attaching mock bounding rects to RefObjects so 3D pointer tilt handlers run in Node.
 */
function createWave24TreeRenderer(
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

function setMatchMediaReducedMotion(matches: boolean): Array<(ev: { matches: boolean }) => void> {
  const listeners: Array<(ev: { matches: boolean }) => void> = [];
  (globalThis as any).window.matchMedia = () => ({
    matches,
    addEventListener: (_type: string, fn: (ev: { matches: boolean }) => void) => {
      listeners.push(fn);
    },
    removeEventListener: (_type: string, fn: (ev: { matches: boolean }) => void) => {
      const idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    },
    addListener: (fn: (ev: { matches: boolean }) => void) => {
      listeners.push(fn);
    },
    removeListener: (fn: (ev: { matches: boolean }) => void) => {
      const idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    },
  });
  return listeners;
}

describe('Wave 24 All-15-SKU CSS 3D Diorama & Tactile UX Contracts', () => {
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
        matchMedia: () => ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
        scrollTo: () => {},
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

  it('1. 3-Hook whitelist, zero <12px text, zero legacy bright Tailwind bg, zero .qy-spring-bounce, zero SVG <text>, zero jargon, 4 companions only across all 30 modified files', () => {
    const disallowedHooksRe =
      /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore|Transition|DeferredValue)\b/;
    const tinyTextRe = /text-\[(?:8|9|10|11)px\]/;
    const legacyBgRe =
      /\bbg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+|blue-\d+|orange-\d+|purple-\d+|\[#FFFFFF\])\b/;
    const forbiddenNamesRe = /小水獭|猫头鹰博士|小兔米米|爸爸妈妈/;
    const jargonRe = /结构同构|人工审核|无提示检验|\(分\)|\(通\)|\(择\)|（分）|（通）|（择）/;

    expect(WAVE24_ALL_30_MODIFIED_FILES).toHaveLength(30);

    for (const rel of WAVE24_TSX_FILES) {
      const src = readRel(rel);
      const codeOnly = stripComments(src);

      expect(src, `${rel} uses disallowed React hook`).not.toMatch(disallowedHooksRe);
      expect(src, `${rel} uses < 12px font class`).not.toMatch(tinyTextRe);
      expect(src, `${rel} uses legacy bright Tailwind bg-*`).not.toMatch(legacyBgRe);
      expect(src, `${rel} retains .qy-spring-bounce on upgraded controls`).not.toContain('qy-spring-bounce');
      expect(src, `${rel} uses forbidden/retired companion or parent name`).not.toMatch(forbiddenNamesRe);
      expect(codeOnly, `${rel} has overflow-hidden on .qy-3d-diorama-plane`).not.toMatch(
        /className\s*=\s*["'`][^"'`]*qy-3d-diorama-plane[^"'`]*overflow-hidden|className\s*=\s*["'`][^"'`]*overflow-hidden[^"'`]*qy-3d-diorama-plane/
      );
    }

    for (const rel of WAVE24_CHILD_FACING_TSX_FILES) {
      const codeOnly = stripComments(readRel(rel));
      expect(codeOnly, `${rel} leaks engineering jargon in child UI`).not.toMatch(jargonRe);
    }

    expect(readRel('src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx')).not.toMatch(/<text\b/);
    expect(readRel('src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx')).not.toMatch(/<text\b/);
    expect(readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx')).not.toContain('🦦');
  });

  it('2. CSS 3D class contracts, cascade order, plane non-clipping, clay pill height freedom, and self+descendant reduced-motion suppression in index.css & StorybookPanels.css', () => {
    const indexCss = readRel('src/index.css');
    const panelsCss = readRel('src/components/InteractiveGames/StorybookPanels.css');

    const requiredVars = [
      '--qy-3d-perspective-stage: 1100px',
      '--qy-3d-perspective-card: 900px',
      '--qy-3d-tilt-stage-max: 5deg',
      '--qy-3d-tilt-card-max: 8deg',
      '--qy-3d-specular-warm:',
      '--qy-3d-specular-gold:',
      '--qy-3d-wood-bevel:',
      '--qy-3d-clay-bevel:',
      '--qy-3d-standee-shadow:',
    ];
    for (const cssVar of requiredVars) {
      expect(indexCss, `Missing ${cssVar}`).toContain(cssVar);
    }

    const pageTurnIdx = indexCss.indexOf('.qy-page-turn-btn');
    expect(pageTurnIdx).toBeGreaterThan(-1);

    const requiredClasses = [
      '.qy-3d-diorama-stage',
      '.qy-3d-diorama-plane',
      '.qy-3d-backdrop',
      '.qy-3d-midground',
      '.qy-3d-foreground',
      '.qy-3d-wood-tile',
      '.qy-3d-clay-pill',
      '.qy-3d-standee',
      '.qy-3d-book-stack',
      '.qy-3d-specular',
    ];
    for (const cls of requiredClasses) {
      const idx = indexCss.indexOf(cls, pageTurnIdx);
      expect(idx, `${cls} must appear after .qy-page-turn-btn`).toBeGreaterThan(pageTurnIdx);
    }

    // Plane must NOT contain overflow: hidden
    const planeMatch = indexCss.match(/\.qy-3d-diorama-plane\s*\{[^}]*\}/);
    expect(planeMatch?.[0]).toBeTruthy();
    expect(planeMatch![0]).toContain('transform-style: preserve-3d');
    expect(planeMatch![0]).not.toMatch(/overflow\s*:\s*hidden/);

    // .qy-3d-backdrop has pointer-events: none; .qy-3d-midground & .qy-3d-foreground flattened (no preserve-3d / translateZ)
    const backdropMatch = indexCss.match(/\.qy-3d-backdrop\s*\{[^}]*\}/);
    const midgroundMatch = indexCss.match(/\.qy-3d-midground\s*\{[^}]*\}/);
    const foregroundMatch = indexCss.match(/\.qy-3d-foreground\s*\{[^}]*\}/);
    expect(backdropMatch?.[0]).toContain('pointer-events: none');
    expect(midgroundMatch?.[0]).toContain('z-index: 1');
    expect(midgroundMatch?.[0]).not.toContain('preserve-3d');
    expect(midgroundMatch?.[0]).not.toMatch(/translate3d\([^)]*,\s*[1-9]\d*px/);
    expect(foregroundMatch?.[0]).toContain('z-index: 2');
    expect(foregroundMatch?.[0]).not.toContain('preserve-3d');
    expect(foregroundMatch?.[0]).not.toMatch(/translate3d\([^)]*,\s*[1-9]\d*px/);

    // :hover / :active Z offsets on .qy-3d-wood-tile & .qy-3d-clay-pill must be 0
    const woodHover = indexCss.match(/\.qy-3d-wood-tile:hover:not\(:disabled\)\s*\{[^}]*\}/);
    const woodActive = indexCss.match(/\.qy-3d-wood-tile:active:not\(:disabled\)\s*\{[^}]*\}/);
    const clayHover = indexCss.match(/\.qy-3d-clay-pill:hover:not\(:disabled\)\s*\{[^}]*\}/);
    const clayActive = indexCss.match(/\.qy-3d-clay-pill:active:not\(:disabled\)\s*\{[^}]*\}/);
    expect(woodHover?.[0]).toContain('translate3d(0, -1px, 0)');
    expect(woodActive?.[0]).toContain('translate3d(0, 3px, 0)');
    expect(clayHover?.[0]).toContain('translate3d(0, -1px, 0)');
    expect(clayActive?.[0]).toContain('translate3d(0, 2px, 0)');

    // color 160ms ease on wood-tile & clay-pill, and clay-pill must NOT force min-height: 56px
    const woodTileMatch = indexCss.match(/\.qy-3d-wood-tile\s*\{[^}]*\}/);
    const clayPillMatch = indexCss.match(/\.qy-3d-clay-pill\s*\{[^}]*\}/);
    expect(woodTileMatch?.[0]).toContain('color 160ms ease');
    expect(clayPillMatch?.[0]).toContain('color 160ms ease');
    expect(clayPillMatch?.[0]).not.toMatch(/min-height\s*:\s*56px/);

    // Reduced motion in index.css: @media + self + descendant [data-reduced-motion="true"]
    expect(indexCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(indexCss).toContain('[data-reduced-motion="true"].qy-3d-diorama-plane');
    expect(indexCss).toContain('[data-reduced-motion="true"] .qy-3d-diorama-plane');
    expect(indexCss).toContain('[data-reduced-motion="true"].qy-3d-wood-tile');
    expect(indexCss).toContain('[data-reduced-motion="true"] .qy-3d-wood-tile');
    expect(indexCss).toContain('[data-reduced-motion="true"].qy-3d-clay-pill');
    expect(indexCss).toContain('[data-reduced-motion="true"] .qy-3d-clay-pill');
    expect(indexCss).toContain('[data-reduced-motion="true"].qy-3d-specular');
    expect(indexCss).toContain('[data-reduced-motion="true"] .qy-3d-specular');

    // Reduced motion in StorybookPanels.css: no .qy-book-surface * wildcard, self + descendant [data-reduced-motion="true"], Z=0 hover/active
    expect(panelsCss).not.toMatch(/\.qy-book-surface\s+\*/);
    expect(panelsCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(panelsCss).toContain('[data-reduced-motion="true"].qy-book-surface');
    expect(panelsCss).toContain('[data-reduced-motion="true"] .qy-book-surface');
    expect(panelsCss).toContain('[data-reduced-motion="true"].qy-paper-card');
    expect(panelsCss).toContain('[data-reduced-motion="true"] .qy-paper-card');
    expect(panelsCss).toContain('[data-reduced-motion="true"] .qy-evidence-basket');
    const basketHover = panelsCss.match(/\.qy-evidence-basket:hover\s*\{[^}]*\}/);
    const basketActive = panelsCss.match(/\.qy-evidence-basket:active\s*\{[^}]*\}/);
    expect(basketHover?.[0]).toContain('translate3d(0, -1px, 0)');
    expect(basketActive?.[0]).toContain('translate3d(0, 2px, 0)');

    // IslandMapV2: pin wrapper v2-map-landmark-item-* keeps translate(-50%,-50%) without .qy-3d-clay-pill; button carries .qy-3d-clay-pill
    const islandMapSrc = readRel('src/visual-v2/IslandMapV2.tsx');
    const itemPinMatch = islandMapSrc.match(/data-testid=\{`v2-map-landmark-item-\$\{lm\.id\}`\}[\s\S]{0,600}className="([^"]+)"/);
    const btnPinMatch = islandMapSrc.match(/data-testid=\{`v2-map-landmark-btn-\$\{lm\.id\}`\}[\s\S]{0,300}className="([^"]+)"/);
    expect(itemPinMatch?.[1]).toBeTruthy();
    expect(itemPinMatch![1]).not.toContain('qy-3d-clay-pill');
    expect(btnPinMatch?.[1]).toContain('qy-3d-clay-pill');
  });

  it('3. Interactive3DCard pointerDown/Move tilts with warm glare, pointerUp/Cancel/Leave reset to 0deg, and reducedMotion keeps style.transform empty', () => {
    const view = createWave24TreeRenderer(
      <Interactive3DCard data-testid="card-3d-probe" maxTilt={8}>
        <span>Card Body</span>
      </Interactive3DCard>,
      { mockRect: { left: 0, top: 0, width: 200, height: 100 } }
    );

    const card = () => view.findByTestId('card-3d-probe')!;
    expect(card().props['data-3d-card']).toBe('true');
    expect(card().props['data-reduced-motion']).toBe('false');

    // pointerDown -> tilts toward corner & activates warm specular glare
    view.fire(card(), 'onPointerDown', { clientX: 180, clientY: 15 });
    expect(card().props.style.transform).toContain('rotateX(');
    expect(card().props.style.transform).not.toContain('rotateX(0deg) rotateY(0deg)');
    expect(card().props.style.transform).toContain('scale3d(0.975');
    const glareOverlay = view.findAll(
      (n) => typeof n.props.style?.background === 'string' && n.props.style.background.includes('255, 246, 224')
    )[0];
    expect(glareOverlay).toBeTruthy();
    expect(glareOverlay.props.style.opacity).toBe(1);

    // pointerUp resets tilt & glare
    view.fire(card(), 'onPointerUp');
    expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');
    expect(card().props.style.transform).toContain('scale3d(1, 1, 1)');

    // pointerMove -> tilts, then pointerCancel resets
    view.fire(card(), 'onPointerMove', { clientX: 20, clientY: 85 });
    expect(card().props.style.transform).not.toContain('rotateX(0deg) rotateY(0deg)');
    view.fire(card(), 'onPointerCancel');
    expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');

    // pointerMove -> tilts, then pointerLeave resets
    view.fire(card(), 'onPointerMove', { clientX: 170, clientY: 80 });
    expect(card().props.style.transform).not.toContain('rotateX(0deg) rotateY(0deg)');
    view.fire(card(), 'onPointerLeave');
    expect(card().props.style.transform).toContain('rotateX(0deg) rotateY(0deg)');

    // reducedMotion suppresses inline transform completely (fresh mount + live media change)
    view.unmount();
    setMatchMediaReducedMotion(true);
    const reducedView = createWave24TreeRenderer(
      <Interactive3DCard data-testid="card-3d-probe" maxTilt={8}>
        <span>Card Body</span>
      </Interactive3DCard>,
      { mockRect: { left: 0, top: 0, width: 200, height: 100 } }
    );
    const reducedCard = () => reducedView.findByTestId('card-3d-probe')!;
    expect(reducedCard().props['data-reduced-motion']).toBe('true');
    expect(reducedCard().props.style?.transform).toBeUndefined();
    reducedView.fire(reducedCard(), 'onPointerDown', { clientX: 180, clientY: 15 });
    expect(reducedCard().props.style?.transform).toBeUndefined();
    reducedView.unmount();
  });

  it('4. StorybookStageShell & StorybookSpreadCard: pointer tilt/reset, child svg/button tilt skip, and reducedMotion suppression', () => {
    const mqlListeners = setMatchMediaReducedMotion(false);
    const stageView = createWave24TreeRenderer(
      <StorybookStageShell testId="stage-probe" maxTilt={4.5} dioramaDepth="deep">
        <div>Stage Content</div>
      </StorybookStageShell>,
      { mockRect: { left: 0, top: 0, width: 300, height: 200 } }
    );

    const stage = () => stageView.findByTestId('stage-probe')!;
    const plane = () =>
      stageView.findAll((n) => String(n.props.className || '').includes('qy-3d-diorama-plane'))[0];
    const specular = () =>
      stageView.findAll((n) => String(n.props.className || '').includes('qy-3d-specular'))[0];

    expect(stage().props['data-3d-stage']).toBe('true');
    expect(stage().props['data-diorama-depth']).toBe('deep');
    expect(stage().props['data-reduced-motion']).toBe('false');

    // Non-interactive pointerMove tilts plane & activates specular
    stageView.fire(stage(), 'onPointerMove', {
      clientX: 270,
      clientY: 20,
      target: { closest: () => null },
    });
    expect(plane().props.style.transform).toContain('rotateX(');
    expect(plane().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');
    expect(specular().props.style.opacity).toBe(1);

    // pointerUp resets plane & specular
    stageView.fire(stage(), 'onPointerUp');
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');
    expect(specular().props.style.opacity).toBe(0);

    // Interactive child target (svg / button) MUST skip stage tilt
    stageView.fire(stage(), 'onPointerDown', {
      clientX: 270,
      clientY: 20,
      target: { closest: (sel: string) => (sel.includes('svg') ? {} : null) },
    });
    expect(plane().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // Live matchMedia change event suppresses plane transform & specular
    mqlListeners.forEach((fn) => fn({ matches: true }));
    stageView.rerender(
      <StorybookStageShell testId="stage-probe" maxTilt={4.5} dioramaDepth="deep">
        <div>Stage Content</div>
      </StorybookStageShell>
    );
    expect(stage().props['data-reduced-motion']).toBe('true');
    expect(plane().props.style).toBeUndefined();
    expect(specular().props.style.opacity).toBe(0);
    stageView.unmount();

    // StorybookSpreadCard hinge + reducedMotion contract
    setMatchMediaReducedMotion(false);
    const spreadView = createWave24TreeRenderer(
      <StorybookSpreadCard pageKey="p1" data-testid="spread-probe">
        <span>Spread</span>
      </StorybookSpreadCard>
    );
    const spread = () => spreadView.findByTestId('spread-probe')!;
    expect(spread().props['data-3d-book-stack']).toBe('true');
    expect(spread().props['data-3d-page-hinge']).toBe('true');
    expect(String(spread().props.className)).toContain('qy-3d-book-stack');
    spreadView.unmount();

    setMatchMediaReducedMotion(true);
    const reducedSpreadView = createWave24TreeRenderer(
      <StorybookSpreadCard pageKey="p1" data-testid="spread-probe">
        <span>Spread</span>
      </StorybookSpreadCard>
    );
    const reducedSpread = () => reducedSpreadView.findByTestId('spread-probe')!;
    expect(reducedSpread().props['data-reduced-motion']).toBe('true');
    expect(reducedSpread().props['data-3d-page-hinge']).toBe('false');
    reducedSpreadView.unmount();
  });

  it('5. All 15 SKUs carry 3D diorama/tactile hooks & preserve critical safety redlines and modal containment', () => {
    for (const entry of SKU_3D_CONTRACT_MATRIX) {
      const src = readRel(entry.file);
      for (const token of entry.requiredTokens) {
        expect(src, `${entry.sku} (${entry.file}) missing ${token}`).toContain(token);
      }
    }

    // InteractiveGamesHubModal keeps TransferScenariosModal outside .qy-book-cover and never puts preserve-3d on .qy-book-cover
    const hubSrc = readRel('src/components/InteractiveGames/InteractiveGamesHubModal.tsx');
    const coverIdx = hubSrc.indexOf('className="qy-book-cover');
    const transferIdx = hubSrc.indexOf('<TransferScenariosModal');
    expect(coverIdx).toBeGreaterThan(-1);
    expect(transferIdx).toBeGreaterThan(coverIdx);
    expect(hubSrc.slice(coverIdx, coverIdx + 240)).not.toContain('qy-3d-diorama-stage');

    // Behavioral redline 1: DifficultyBreakerModal isHarmSafetyActive exclusive harm lock
    const breakerView = createWave24TreeRenderer(
      <AppProvider>
        <DifficultyBreakerModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    breakerView.fire(breakerView.findByTestId('breaker-pick-sub-sub_specific_concern'), 'onClick');
    breakerView.fire(breakerView.findByTestId('breaker-step-tab-ze'), 'onClick');
    breakerView.fire(breakerView.findByTestId('breaker-action-act-th-spec-4'), 'onClick');
    expect(breakerView.findByTestId('breaker-harm-safety-banner')).toBeTruthy();
    expect(breakerView.findByTestId('breaker-action-act-th-spec-1')?.props.disabled).toBe(true);
    breakerView.fire(breakerView.findByTestId('breaker-complete-btn'), 'onClick');
    expect(breakerView.findByTestId('breaker-step-complete')?.props['data-safety-route']).toBe('true');
    breakerView.unmount();

    // Behavioral redline 2: StoryGroveModal hitting-boundary non-tradeoff shield
    vi.spyOn(ContentAuditRegistry, 'canRenderContent').mockReturnValue(true);
    const groveView = createWave24TreeRenderer(
      <AppProvider>
        <StoryGroveModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    groveView.fire(groveView.findByTestId('story-catalog-leaf-hitting-boundary'), 'onClick');
    const shieldCard = groveView.findByTestId('story-redline-safety-shield-card');
    expect(shieldCard).toBeTruthy();
    expect(shieldCard?.props['data-can-enter-tradeoff']).toBe('false');
    expect(groveView.findByTestId('story-interactive-svg-hitting-boundary')).toBeNull();
    groveView.unmount();

    // Behavioral redline 3: TwoHomesBridgeModal SLICE_C guard & sticky close button
    const bridgeView = createWave24TreeRenderer(
      <AppProvider>
        <TwoHomesBridgeModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    const closeBtn = bridgeView.findAll((n) => n.props['aria-label'] === '离开双向小桥')[0];
    expect(closeBtn).toBeTruthy();
    bridgeView.fire(bridgeView.findByTestId('transition-slice-tab-SLICE_C_SPECIFIC_FEAR_OR_CONCERN'), 'onClick');
    bridgeView.fire(bridgeView.findByTestId('slice-c-reason-reason_specific_person_or_behavior'), 'onClick');
    expect(bridgeView.findByTestId('slice-c-ordinary-rituals-blocked')).toBeTruthy();
    bridgeView.unmount();
  });

  it('6. auditGlobalFourCompanionCoverage() passes 100% with zero missing entries', () => {
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.missingEntries).toEqual([]);
    expect(audit.totalRegisteredLines).toBeGreaterThan(0);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
  });

  it('7. Interactive3DMedalToken uses useReducedMotionFlag (honoring app.reducedMotion) and resets tilt on pointerCancel & pointerLeave', () => {
    const medalSrc = readRel('src/components/common/Interactive3DMedalToken.tsx');
    expect(medalSrc).toContain('useReducedMotionFlag');
    expect(medalSrc).toContain('onPointerCancel');
    expect(medalSrc).toContain('onPointerLeave');

    const view = createWave24TreeRenderer(
      <AppProvider>
        <Interactive3DMedalToken
          frontIcon="☀️"
          frontTitle="小探索"
          backDescription="测试印记"
        />
      </AppProvider>
    );

    const stage = () =>
      view.findAll((n) => typeof n.props.onPointerDown === 'function' && n.props.role === 'button')[0];
    const rotLayer = () =>
      view.findAll((n) => n.props.style?.transformStyle === 'preserve-3d')[0];

    expect(rotLayer().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // Pointer drag tilts token, then pointerCancel resets
    view.fire(stage(), 'onPointerDown', { clientX: 50, clientY: 50, pointerId: 1 });
    view.fire(stage(), 'onPointerMove', { clientX: 90, clientY: 30, pointerId: 1 });
    expect(rotLayer().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');
    view.fire(stage(), 'onPointerCancel', { pointerId: 1 });
    expect(rotLayer().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');

    // Pointer drag tilts token, then pointerLeave resets
    view.fire(stage(), 'onPointerDown', { clientX: 50, clientY: 50, pointerId: 2 });
    view.fire(stage(), 'onPointerMove', { clientX: 20, clientY: 80, pointerId: 2 });
    expect(rotLayer().props.style.transform).not.toBe('rotateX(0deg) rotateY(0deg)');
    view.fire(stage(), 'onPointerLeave', { pointerId: 2 });
    expect(rotLayer().props.style.transform).toBe('rotateX(0deg) rotateY(0deg)');
    view.unmount();

    // Honoring app.reducedMotion dynamically via AppContext.setReducedMotion(true)
    const ReducedMotionToggleProbe: React.FC = () => {
      const app = useApp();
      return (
        <button
          type="button"
          data-testid="probe-enable-reduced-motion"
          onClick={() => app.setReducedMotion(true)}
        >
          enable
        </button>
      );
    };
    const reducedView = createWave24TreeRenderer(
      <AppProvider>
        <ReducedMotionToggleProbe />
        <Interactive3DMedalToken
          frontIcon="☀️"
          frontTitle="小探索"
          backDescription="测试印记"
        />
      </AppProvider>
    );
    reducedView.fire(reducedView.findByTestId('probe-enable-reduced-motion'), 'onClick');
    const reducedWrapper = reducedView.findAll(
      (n) => n.props['data-reduced-motion'] !== undefined
    )[0];
    expect(reducedWrapper.props['data-reduced-motion']).toBe('true');
    const reducedStage = reducedView.findAll(
      (n) => typeof n.props.onPointerDown === 'function' && n.props.role === 'button'
    )[0];
    const reducedRotLayer = () =>
      reducedView.findAll((n) => n.props.style?.transformStyle === 'preserve-3d')[0];
    reducedView.fire(reducedStage, 'onPointerDown', { clientX: 50, clientY: 50, pointerId: 3 });
    reducedView.fire(reducedStage, 'onPointerMove', { clientX: 110, clientY: 10, pointerId: 3 });
    expect(reducedRotLayer().props.style.transform).toBe('rotateY(0deg)');
    reducedView.unmount();
  });
});
