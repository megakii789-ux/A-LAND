import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import * as vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import {
  PREBAKED_TTS_BY_DEFAULT_KEY,
  PREBAKED_TTS_BY_PROFILE_KEY,
} from '../data/ttsManifest';
import {
  clearPrebakedTtsManifestForTest,
  getPrebakedTtsManifest,
  hasPrebakedTtsManifestLoaded,
  registerPrebakedTtsManifest,
  type PrebakedTtsEntry,
} from '../domain/voice/ttsTypes';
import {
  VOICE_LINE_REGISTRY,
  auditGlobalFourCompanionCoverage,
  normalizeVoiceLookupKey,
} from '../domain/voice/voiceLineRegistry';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { ParentDashboard } from '../components/ParentCoach/ParentDashboard';
import { COGNITIVE_DEVELOPMENT_DATA } from '../components/ParentCoach/CognitiveDevelopmentEncyclopedia';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { grantParentAccess, lockParentAccess, resetParentAccessForTesting } from '../domain/privacy/parentAccess';

const ROOT = process.cwd();

function readWorkspaceFile(relPath: string): string {
  return fs.readFileSync(path.resolve(ROOT, relPath), 'utf8');
}

function sha256File(absPath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
}

function countWebpRecursive(relDir: string): number {
  const abs = path.resolve(ROOT, relDir);
  let count = 0;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const child = path.join(abs, entry.name);
    if (entry.isDirectory()) {
      count += countWebpRecursive(path.relative(ROOT, child));
    } else if (entry.isFile() && entry.name.endsWith('.webp')) {
      count += 1;
    }
  }
  return count;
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

function createTreeTestRenderer(initialElement: React.ReactElement) {
  const instances = new Map<string, { hooks: Array<{ tag: string; value?: any; deps?: any; cleanup?: any }>; hookIndex: number }>();
  const pendingEffects: Array<() => void> = [];
  const contextStack: Array<{ context: any; value: any }> = [];
  let latestTree: any = null;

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
        return [
          cell.value,
          (updater: any) => {
            const next = typeof updater === 'function' ? updater(cell.value) : updater;
            if (!Object.is(cell.value, next)) cell.value = next;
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
      reactInternals.H = createDispatcher(inst);
      let child: any;
      try {
        child = type(el.props);
      } finally {
        reactInternals.H = prevH;
      }
      return renderNode(child, key, seen);
    }
    const children = renderNode(el.props.children, `${pathKey}.${String(type)}`, seen);
    return {
      type,
      props: el.props,
      children: Array.isArray(children) ? children : children !== null ? [children] : [],
    };
  }

  function flushRender() {
    for (let pass = 0; pass < 5; pass++) {
      const seen = new Set<string>();
      latestTree = renderNode(initialElement, 'root', seen);
      for (const [k, inst] of Array.from(instances.entries())) {
        if (!seen.has(k)) {
          inst.hooks.forEach((h) => h.tag === 'effect' && typeof h.cleanup === 'function' && h.cleanup());
          instances.delete(k);
        }
      }
      if (pendingEffects.length === 0) break;
      pendingEffects.splice(0, pendingEffects.length).forEach((fn) => fn());
    }
  }

  flushRender();

  function findAll(predicate: (node: { type: any; props: any }) => boolean) {
    const out: Array<{ type: any; props: any; children: any[] }> = [];
    function walk(node: any) {
      if (!node) return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (typeof node === 'object' && node.type) {
        if (predicate({ type: node.type, props: node.props || {} })) {
          out.push(node);
        }
        walk(node.children);
      }
    }
    walk(latestTree);
    return out;
  }

  return {
    findByTestId(testId: string) {
      return findAll((n) => n.props['data-testid'] === testId)[0] || null;
    },
    findAll,
    click(node: { props: any } | null) {
      if (!node || typeof node.props.onClick !== 'function') {
        throw new Error('Missing onClick handler');
      }
      node.props.onClick({ preventDefault: () => {}, stopPropagation: () => {} });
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

describe('Wave 23 Comprehensive Polish, Assets, Voice & Sync Contracts', () => {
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
    clearPrebakedTtsManifestForTest();
    vi.restoreAllMocks();
  });

  it('P0-1: compact manifest (<10MB), empty PREBAKED_TTS_BY_DEFAULT_KEY, deferred gesture prewarm & deep-freeze isolation', async () => {
    const manifestJsonPath = path.resolve(ROOT, 'public/audio/tts/manifest.json');
    const manifestTsPath = path.resolve(ROOT, 'src/data/ttsManifest.ts');
    const jsonSize = fs.statSync(manifestJsonPath).size;
    const tsSize = fs.statSync(manifestTsPath).size;
    expect(jsonSize).toBeLessThan(10 * 1024 * 1024);
    expect(tsSize).toBeLessThan(10 * 1024 * 1024);

    const parsedJson = JSON.parse(fs.readFileSync(manifestJsonPath, 'utf8')) as {
      items?: Record<string, unknown>;
      defaultByKey?: Record<string, unknown>;
    };
    expect(Object.keys(parsedJson.items || {}).length).toBeGreaterThanOrEqual(5000);
    expect(parsedJson.defaultByKey).toEqual({});
    expect(PREBAKED_TTS_BY_DEFAULT_KEY).toEqual({});

    const speechSrc = readWorkspaceFile('src/utils/speech.ts');
    const gestureIdx = speechSrc.indexOf('const warmOnFirstGesture');
    expect(gestureIdx).toBeGreaterThan(-1);
    const gestureBlock = speechSrc.slice(gestureIdx, gestureIdx + 400);
    expect(gestureBlock).toContain('scheduleIdlePrewarm()');
    expect(gestureBlock).not.toContain('ensurePrebakedManifestLoaded');

    clearPrebakedTtsManifestForTest();
    const validEntry: PrebakedTtsEntry = {
      id: 'playful-buddy:test',
      normKey: 'test',
      profileId: 'playful-buddy',
      voiceName: 'zh-CN-XiaoyiNeural',
      audioUrl: '/audio/tts/test.mp3',
      durationMs: 320,
      boundaries: [{ offsetMs: 10, durationMs: 90, text: 'test' }],
    };
    const raw: Record<string, PrebakedTtsEntry> = {
      'playful-buddy:test': {
        ...validEntry,
        boundaries: validEntry.boundaries.map((b) => ({ ...b })),
      },
    };
    registerPrebakedTtsManifest(raw);
    expect(hasPrebakedTtsManifestLoaded()).toBe(true);

    raw['playful-buddy:test'].durationMs = -5;
    raw['playful-buddy:test'].boundaries[0].offsetMs = -10;
    const snap = getPrebakedTtsManifest();
    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap['playful-buddy:test'])).toBe(true);
    expect(Object.isFrozen(snap['playful-buddy:test'].boundaries)).toBe(true);
    expect(Object.isFrozen(snap['playful-buddy:test'].boundaries[0])).toBe(true);
    expect(snap['playful-buddy:test'].durationMs).toBe(320);
    expect(() => {
      (snap['playful-buddy:test'] as { durationMs: number }).durationMs = 999;
    }).toThrow(TypeError);
  });

  it('P0-2: public/sw.js upgrades cache to qingyu-island-offline-v2, deletes v1, and serves /audio/tts/manifest.json network-first', async () => {
    const swCode = readWorkspaceFile('public/sw.js');
    expect(swCode).toContain("CACHE_NAME = 'qingyu-island-offline-v2'");
    expect(swCode).toContain("LEGACY_CACHE_NAMES = ['sunny-island-offline-v1']");
    expect(swCode).toContain('/audio/tts/manifest.json');

    const listeners: Record<string, (ev: any) => void> = {};
    const cacheSet = new Set(['sunny-island-offline-v1']);
    const store = new Map<string, Response>();
    const deleted: string[] = [];
    const mockCache = {
      addAll: vi.fn(async (urls: string[]) => {
        urls.forEach((u) => store.set(u, new Response('cached', { status: 200 })));
      }),
      put: vi.fn(async (req: Request | string, res: Response) => {
        const key = typeof req === 'string' ? req : new URL(req.url).pathname;
        store.set(key, res);
      }),
    };
    const fetchMock = vi.fn(async () => {
      const res = new Response('{"items":{"live":true}}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
      Object.defineProperty(res, 'type', { value: 'basic' });
      return res;
    });

    const ctx = vm.createContext({
      Response,
      URL,
      fetch: fetchMock,
      caches: {
        open: async (name: string) => {
          cacheSet.add(name);
          return mockCache;
        },
        keys: async () => [...cacheSet],
        delete: async (k: string) => {
          deleted.push(k);
          return cacheSet.delete(k);
        },
        match: async (req: Request | string) => {
          const key = typeof req === 'string' ? req : new URL(req.url).pathname;
          return store.get(key)?.clone();
        },
      },
      self: {
        location: { origin: 'https://preview.example.test' },
        skipWaiting: vi.fn(async () => undefined),
        clients: { claim: vi.fn(async () => undefined) },
        addEventListener: (type: string, fn: (ev: any) => void) => {
          listeners[type] = fn;
        },
      },
    });
    vm.runInContext(swCode, ctx);

    const actWork: Promise<unknown>[] = [];
    listeners.activate({ waitUntil: (p: Promise<unknown>) => actWork.push(p) });
    await Promise.all(actWork);
    expect(deleted).toContain('sunny-island-offline-v1');

    // Seed stale manifest in cache, confirm online request still uses network-first
    store.set('/audio/tts/manifest.json', new Response('{"stale":true}', { status: 200 }));
    let responsePromise: Promise<Response> | null = null;
    listeners.fetch({
      request: {
        url: 'https://preview.example.test/audio/tts/manifest.json',
        method: 'GET',
        mode: 'cors',
      },
      respondWith: (p: Promise<Response>) => {
        responsePromise = p;
      },
    });
    const liveRes = await responsePromise!;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await liveRes.text()).toContain('"live":true');

    // Offline fallback returns cached manifest instead of failing
    fetchMock.mockRejectedValueOnce(new TypeError('Offline'));
    listeners.fetch({
      request: {
        url: 'https://preview.example.test/audio/tts/manifest.json',
        method: 'GET',
        mode: 'cors',
      },
      respondWith: (p: Promise<Response>) => {
        responsePromise = p;
      },
    });
    const cachedFallback = await responsePromise!;
    expect(cachedFallback.status).toBe(200);
    expect(await cachedFallback.text()).toContain('"live":true');
  });

  it('P0-3: all speechNarrator.speak call sites in target 8 files explicitly pass speakerId', () => {
    const files = [
      'src/visual-v2/LivingStorybookStageOverlay.tsx',
      'src/visual-v2/batch01/CalmCornerSceneArtV2.tsx',
      'src/components/ChildIsland/HugSupportEntry.tsx',
      'src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx',
      'src/components/Audio/VoiceSystemAuditionModal.tsx',
      'src/components/ChildIsland/FairytaleIslandMap.tsx',
      'src/components/ChildIsland/HugButton.tsx',
      'src/components/ChildIsland/LocationCard.tsx',
    ];
    for (const file of files) {
      const src = readWorkspaceFile(file);
      const matches = Array.from(src.matchAll(/speechNarrator\.speak\s*\(/g));
      expect(matches.length).toBeGreaterThan(0);
      for (const m of matches) {
        const snippet = src.slice(m.index!, m.index! + 480);
        expect(snippet, `${file} missing speakerId near index ${m.index}`).toContain('speakerId:');
      }
    }
  });

  it('P0-4 & P0-5: CaregiverHugInbox removes alert(), WeeklyReportView drops legacy bright Tailwind, Personalization hover contrast fixed', () => {
    const inboxSrc = readWorkspaceFile('src/components/ParentCoach/CaregiverHugInbox.tsx');
    expect(inboxSrc).not.toMatch(/\balert\s*\(/);
    expect(inboxSrc).toContain('role="status"');

    const reportSrc = readWorkspaceFile('src/components/ParentCoach/WeeklyReportView.tsx');
    expect(reportSrc).not.toMatch(/\btext-(amber|sky|blue|purple)-500\b/);
    expect(reportSrc).toContain('--qy-ochre-ink');
    expect(reportSrc).toContain('--qy-twilight-ink');

    const persSrc = readWorkspaceFile('src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx');
    expect(persSrc).not.toContain('hover:bg-[var(--qy-ochre-ink)] text-[var(--qy-pebble-ink)]');
    expect(persSrc).not.toMatch(/min-w-\[56px\][^"]*min-w-\[80px\]/);
  });

  it('P1-1 & P2-1: child-friendly adult phrasing, zero medical jargon, zero 小兔米米, legacy HugButton/LocationCard tokenized', () => {
    const calmSrc = readWorkspaceFile('src/components/ChildIsland/CalmSpace.tsx');
    expect(calmSrc).not.toContain('妈妈/爸爸知道');
    expect(calmSrc).not.toContain('副交感神经');
    expect(calmSrc).toContain('家里的大人知道');
    expect(calmSrc).toContain('让身体像小树叶一样慢慢软下来');

    const childFiles = [
      'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
      'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
      'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
      'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
      'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
    ];
    for (const file of childFiles) {
      expect(readWorkspaceFile(file), `${file} still contains 爸爸妈妈`).not.toContain('爸爸妈妈');
    }

    expect(readWorkspaceFile('src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx')).not.toContain('小兔米米');

    for (const legacyFile of [
      'src/components/ChildIsland/HugButton.tsx',
      'src/components/ChildIsland/LocationCard.tsx',
    ]) {
      const src = readWorkspaceFile(legacyFile);
      expect(src).not.toMatch(/\b(bg-emerald-600|bg-stone-100|text-stone-900)\b/);
    }
  });

  it('P1-3 & R3: storybook-v6 manifest integrity (12 assets <=80KB, SHA-256), v3/v4/v5 intact, and 100% 4-companion TTS coverage including Wave 23 lines', () => {
    const v6ManifestPath = path.resolve(ROOT, 'public/visual-v2/storybook-v6/manifest.json');
    const v6Manifest = JSON.parse(fs.readFileSync(v6ManifestPath, 'utf8')) as {
      totalAssets: number;
      assets: Array<{ id: string; publicUrl: string; bytes: number; sha256: string }>;
    };
    expect(v6Manifest.totalAssets).toBe(12);
    expect(v6Manifest.assets).toHaveLength(12);

    for (const asset of v6Manifest.assets) {
      const absAsset = path.resolve(ROOT, 'public', asset.publicUrl.replace(/^\//, ''));
      expect(fs.existsSync(absAsset), `Missing ${asset.publicUrl}`).toBe(true);
      const actualBytes = fs.statSync(absAsset).size;
      expect(actualBytes).toBe(asset.bytes);
      expect(actualBytes).toBeLessThanOrEqual(80 * 1024);
      expect(sha256File(absAsset)).toBe(asset.sha256);
    }

    expect(countWebpRecursive('public/visual-v2/storybook-v3')).toBe(16);
    expect(countWebpRecursive('public/visual-v2/storybook-v4')).toBe(6);
    expect(countWebpRecursive('public/visual-v2/storybook-v5')).toBe(12);

    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.missingEntries).toEqual([]);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);

    const wave23Lines = VOICE_LINE_REGISTRY.filter((l) => l.lineId.startsWith('wave23.voice_polish.'));
    expect(wave23Lines).toHaveLength(51);

    const manifest = getPrebakedTtsManifest();
    for (const line of wave23Lines) {
      expect(line.sharedText).toBeTruthy();
      const normKey = normalizeVoiceLookupKey(line.sharedText!);
      for (const profile of ['playful-buddy', 'warm-sister', 'gentle-guide', 'starlight-companion']) {
        const entry = manifest[`${profile}:${normKey}`];
        expect(entry, `Missing manifest entry for ${line.lineId} (${profile})`).toBeDefined();
        expect(entry.boundaries.length, `Empty boundaries for ${line.lineId} (${profile})`).toBeGreaterThan(0);
        const mp3Path = path.resolve(ROOT, 'public', entry.audioUrl.replace(/^\//, ''));
        expect(fs.existsSync(mp3Path), `Missing MP3 ${entry.audioUrl}`).toBe(true);
      }
    }
  });

  it('P1-3, P1-4 & 3-Hook whitelist: CrayonDetective sports/puzzle testids, ParentDashboard 11 tabs + encyclopedia export, and 3-Hook compliance', () => {
    const detectiveSrc = readWorkspaceFile('src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx');
    expect(detectiveSrc).toContain('data-testid="scene-env-sports"');
    expect(detectiveSrc).toContain('data-testid="scene-env-puzzle"');

    // Render CrayonDetectiveGame and switch theme to sports and puzzle to confirm testids mount cleanly
    const detectiveView = createTreeTestRenderer(
      <AppProvider>
        <CrayonDetectiveGame onExit={() => {}} />
      </AppProvider>
    );
    const sportsThemeBtn = detectiveView.findAll((n) => n.type === 'button' && n.props['aria-label']?.includes('运动'))[0];
    expect(sportsThemeBtn).toBeTruthy();
    detectiveView.click(sportsThemeBtn);
    const sportsImg = detectiveView.findByTestId('scene-env-sports');
    expect(sportsImg).toBeTruthy();
    expect(sportsImg?.props.src).toBe('/visual-v2/storybook-v6/detective_scene_sports.webp');

    const puzzleThemeBtn = detectiveView.findAll((n) => n.type === 'button' && n.props['aria-label']?.includes('拼图'))[0];
    expect(puzzleThemeBtn).toBeTruthy();
    detectiveView.click(puzzleThemeBtn);
    const puzzleImg = detectiveView.findByTestId('scene-env-puzzle');
    expect(puzzleImg).toBeTruthy();
    expect(puzzleImg?.props.src).toBe('/visual-v2/storybook-v6/detective_scene_puzzle.webp');
    detectiveView.unmount();

    // ParentDashboard keeps 11 tabs & COGNITIVE_DEVELOPMENT_DATA export intact
    expect(Object.keys(COGNITIVE_DEVELOPMENT_DATA)).toEqual(['fen', 'tong', 'ze']);
    grantParentAccess();
    const parentView = createTreeTestRenderer(
      <AppProvider>
        <ParentDashboard />
      </AppProvider>
    );
    const tablist = parentView.findAll(
      (n) => n.props.role === 'tablist' && n.props['aria-label'] === '家长教练功能模块导航'
    );
    expect(tablist).toHaveLength(1);
    const tabs = parentView.findAll((n) => n.props.role === 'tab');
    expect(tabs).toHaveLength(11);
    parentView.unmount();

    // 3-Hook whitelist across modified child UI files
    const childHookFiles = [
      'src/components/ChildIsland/CalmSpace.tsx',
      'src/components/ChildIsland/ChildAudioBar.tsx',
      'src/components/ChildIsland/CompanionBanner.tsx',
      'src/components/ChildIsland/CompanionIcons.tsx',
      'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
      'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
      'src/components/ChildIsland/FairytaleIslandMap.tsx',
      'src/components/ChildIsland/HugButton.tsx',
      'src/components/ChildIsland/HugSupportEntry.tsx',
      'src/components/ChildIsland/IslandHome.tsx',
      'src/components/ChildIsland/LocationCard.tsx',
      'src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx',
      'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
      'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
      'src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx',
      'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
      'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
      'src/components/ChildIsland/WeatherStationModal.tsx',
      'src/components/ParentGateModal.tsx',
      'src/components/common/Interactive3DCard.tsx',
      'src/components/common/StorybookPageDeck.tsx',
      'src/components/common/StorybookStageShell.tsx',
      'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
      'src/components/InteractiveGames/StorybookPresentation.tsx',
      'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
      'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
      'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
      'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
      'src/visual-v2/IslandMapV2.tsx',
      'src/visual-v2/LivingStorybookStageOverlay.tsx',
      'src/visual-v2/batch01/CalmCornerSceneArtV2.tsx',
    ];
    const disallowedHookRe = /\buse(Callback|Memo|Id|LayoutEffect|Reducer|SyncExternalStore)\b/;
    for (const file of childHookFiles) {
      expect(readWorkspaceFile(file), `${file} uses disallowed React hook`).not.toMatch(disallowedHookRe);
    }
  });
});
