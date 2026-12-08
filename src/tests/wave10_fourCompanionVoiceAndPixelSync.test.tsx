import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {
  speechNarrator,
  COMPANION_TO_VOICE_PROFILE,
  CompanionVoiceId,
  VoiceProfileType,
} from '../utils/speech';
import { sounds } from '../utils/sound';
import { AppProvider, useApp } from '../context/AppContext';
import {
  savePersonalizationProfile,
  resetPersonalizationProfile,
  INTEREST_ACTIVITIES,
} from '../domain/personalization';
import { resetProductExperienceMetrics } from '../domain/cognitive/productExperienceMetrics';
import { resetParentAccessForTesting } from '../domain/privacy/parentAccess';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';
import { verifyTextHasNoForbiddenTypos } from '../domain/language/pinyinLexicon';
import { CompanionBanner } from '../components/ChildIsland/CompanionBanner';
import { ChildAudioBar } from '../components/ChildIsland/ChildAudioBar';
import { PersonalizationSettingsModal } from '../components/ChildIsland/Personalization/PersonalizationSettingsModal';
import { CompanionAvatarSvg } from '../components/ChildIsland/CompanionIcons';
import { IslandMapV2, V2_ISLAND_LANDMARKS } from '../visual-v2/IslandMapV2';
import { LivingStorybookStageOverlay, SCENE_AMBIENT_PROPS } from '../visual-v2/LivingStorybookStageOverlay';
import { CalmCornerSceneArtV2 } from '../visual-v2/batch01/CalmCornerSceneArtV2';
import { INITIAL_MEDALS } from '../data/mockData';

interface HookCell {
  tag: 'state' | 'ref' | 'memo' | 'callback' | 'effect';
  value?: unknown;
  deps?: ReadonlyArray<unknown>;
  cleanup?: (() => void) | void;
}

interface ComponentInstance {
  hooks: HookCell[];
  hookIndex: number;
}

function areDepsEqual(prev?: ReadonlyArray<unknown>, next?: ReadonlyArray<unknown>): boolean {
  if (!prev || !next || prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) return false;
  }
  return true;
}

function createStatefulTestRenderer(initialElement: React.ReactElement) {
  let rootElement = initialElement;
  const instances = new Map<string, ComponentInstance>();
  const pendingEffects: Array<() => void> = [];
  const contextStack: Array<{ context: unknown; value: unknown }> = [];
  let latestTree: any = null;

  const reactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  function readContext(context: any) {
    for (let i = contextStack.length - 1; i >= 0; i--) {
      if (contextStack[i].context === context) return contextStack[i].value;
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

  function renderNode(node: any, p: string): any {
    if (node === null || node === undefined || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) {
      return node.map((child, i) => renderNode(child, `${p}.${i}`)).filter((x) => x !== null);
    }
    if (!React.isValidElement(node)) return null;

    const element = node as React.ReactElement<any>;
    const type = element.type as any;
    if (type === React.Fragment) return renderNode(element.props.children, `${p}.f`);

    if (typeof type === 'object' && type !== null && ('_context' in type || '$$typeof' in type)) {
      const ctx = type._context || type;
      if ('value' in element.props) {
        contextStack.push({ context: ctx, value: element.props.value });
        const rendered = renderNode(element.props.children, `${p}.ctx`);
        contextStack.pop();
        return rendered;
      }
    }

    if (typeof type === 'function') {
      const compName = type.displayName || type.name || 'Anon';
      const instanceKey = `${p}:${compName}${element.key != null ? `:${element.key}` : ''}`;
      let inst = instances.get(instanceKey);
      if (!inst) {
        inst = { hooks: [], hookIndex: 0 };
        instances.set(instanceKey, inst);
      }
      inst.hookIndex = 0;
      const prevDispatcher = reactInternals.H;
      reactInternals.H = createDispatcher(inst);
      let renderedChild: any;
      try {
        renderedChild = type(element.props);
      } finally {
        reactInternals.H = prevDispatcher;
      }
      return renderNode(renderedChild, instanceKey);
    }

    if (typeof type === 'string') {
      const children = renderNode(element.props.children, `${p}.${type}`);
      const flatChildren = Array.isArray(children)
        ? children.flat(Infinity).filter((x) => x !== null)
        : children !== null
          ? [children]
          : [];
      const textContent = flatChildren
        .map((c) => (typeof c === 'string' ? c : c?.text || ''))
        .join('');
      return {
        type,
        props: element.props || {},
        children: flatChildren,
        text: textContent,
      };
    }
    return null;
  }

  function flush() {
    for (let pass = 0; pass < 4; pass++) {
      latestTree = renderNode(rootElement, 'root');
      if (pendingEffects.length === 0) break;
      const toRun = pendingEffects.splice(0, pendingEffects.length);
      for (const fn of toRun) fn();
    }
    latestTree = renderNode(rootElement, 'root');
  }

  function findAll(predicate: (node: any) => boolean, node: any = latestTree): any[] {
    if (!node) return [];
    if (Array.isArray(node)) return node.flatMap((n) => findAll(predicate, n));
    if (typeof node !== 'object') return [];
    const matches: any[] = [];
    if (predicate(node)) matches.push(node);
    if (Array.isArray(node.children)) {
      for (const child of node.children) matches.push(...findAll(predicate, child));
    }
    return matches;
  }

  function findByTestId(testId: string) {
    return findAll((n) => n.props && n.props['data-testid'] === testId)[0] || null;
  }

  function click(target: any) {
    if (!target || !target.props || typeof target.props.onClick !== 'function') {
      throw new Error('Target is not clickable');
    }
    target.props.onClick({ preventDefault: () => {}, stopPropagation: () => {} });
    flush();
  }

  function unmount() {
    for (const inst of instances.values()) {
      for (const h of inst.hooks) {
        if (h.tag === 'effect' && typeof h.cleanup === 'function') h.cleanup();
      }
    }
    instances.clear();
  }

  flush();
  return {
    get tree() {
      return latestTree;
    },
    findAll,
    findByTestId,
    click,
    rerender(nextElement: React.ReactElement) {
      rootElement = nextElement;
      flush();
    },
    unmount,
  };
}

class MockHtmlAudioElement {
  public src: string;
  public playbackRate = 1.0;
  public preservesPitch = true;
  public currentTime = 0;
  public duration = 3.0;
  public paused = false;
  public onplay: (() => void) | null = null;
  public onended: (() => void) | null = null;
  public onerror: (() => void) | null = null;

  constructor(src = '') {
    this.src = src;
  }
  play(): Promise<void> {
    this.paused = false;
    if (this.onplay) this.onplay();
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
}

const FOUR_COMPANIONS: Array<{
  companionId: CompanionVoiceId;
  name: string;
  profileId: VoiceProfileType;
  neuralVoice: string;
  expectedLabelSnippet: string;
}> = [
  {
    companionId: 'guoguo_squirrel',
    name: '果果',
    profileId: 'playful-buddy',
    neuralVoice: 'zh-CN-XiaoyiNeural',
    expectedLabelSnippet: '果果',
  },
  {
    companionId: 'beibei_otter',
    name: '贝贝',
    profileId: 'warm-sister',
    neuralVoice: 'zh-CN-XiaoxiaoNeural',
    expectedLabelSnippet: '贝贝',
  },
  {
    companionId: 'tiantian_raccoon',
    name: '天天',
    profileId: 'gentle-guide',
    neuralVoice: 'zh-CN-YunxiNeural',
    expectedLabelSnippet: '天天',
  },
  {
    companionId: 'qiqi_deer',
    name: '奇奇',
    profileId: 'starlight-companion',
    neuralVoice: 'zh-CN-YunxiaNeural',
    expectedLabelSnippet: '奇奇',
  },
];

describe('Wave 10: 四角色全域同步、全站文音对齐与 2.5D 舞台像素防遮挡单测', () => {
  beforeEach(() => {
    const localStore = new Map<string, string>();
    const sessionStore = new Map<string, string>();
    const storageMock = {
      getItem: (k: string) => localStore.get(k) ?? null,
      setItem: (k: string, v: string) => localStore.set(k, String(v)),
      removeItem: (k: string) => localStore.delete(k),
      clear: () => localStore.clear(),
    };
    const sessionMock = {
      getItem: (k: string) => sessionStore.get(k) ?? null,
      setItem: (k: string, v: string) => sessionStore.set(k, String(v)),
      removeItem: (k: string) => sessionStore.delete(k),
      clear: () => sessionStore.clear(),
    };
    class MockUtterance {
      public text: string;
      public lang = 'zh-CN';
      public rate = 1;
      public pitch = 1;
      public volume = 1;
      public voice: unknown = null;
      public onboundary: unknown = null;
      public onend: unknown = null;
      public onerror: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    const defaultSynth = {
      getVoices: () => [],
      speak: () => {},
      cancel: () => {},
      pause: () => {},
      resume: () => {},
      onvoiceschanged: null,
    };

    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: sessionMock, configurable: true });
    Object.defineProperty(globalThis, 'Audio', { value: MockHtmlAudioElement, configurable: true });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      value: MockUtterance,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: storageMock,
        sessionStorage: sessionMock,
        Audio: MockHtmlAudioElement,
        SpeechSynthesisUtterance: MockUtterance,
        speechSynthesis: defaultSynth,
        setInterval: globalThis.setInterval.bind(globalThis),
        clearInterval: globalThis.clearInterval.bind(globalThis),
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
        matchMedia: () => ({
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }),
        history: { replaceState: () => {} },
        location: { search: '' },
        scrollTo: () => {},
      },
      configurable: true,
    });

    resetParentAccessForTesting();
    resetPersonalizationProfile();
    resetProductExperienceMetrics();
    sounds.setMasterMuted(false);
    sounds.setSfxMuted(false);
    speechNarrator.setVoiceEnabled(true);
    speechNarrator.stop();
    speechNarrator.clearPlaybackHistory();
    speechNarrator.syncWithCompanion('guoguo_squirrel');
  });

  afterEach(() => {
    speechNarrator.stop();
  });

  it('1. 4 角色在 IslandMapV2 栈桥立绘、CompanionBanner、ChildAudioBar 与 idle session label 上 100% 同步（含非果果初始持久化恢复）', () => {
    savePersonalizationProfile({ companionId: 'qiqi_deer' });
    localStorage.setItem('aland_child_personalization_v1', JSON.stringify({ companionId: 'qiqi_deer' }));
    speechNarrator.syncWithCompanion('qiqi_deer');
    // Constructor recovery when non-guoguo companion was persisted in localStorage
    const NarratorCtor = speechNarrator.constructor as new () => typeof speechNarrator;
    const freshNarrator = new NarratorCtor();
    expect(freshNarrator.getNarrationSession().companionId).toBe('qiqi_deer');
    expect(freshNarrator.getNarrationSession().voiceSourceLabel).toContain('奇奇');
    expect(freshNarrator.getNarrationSession().voiceSourceLabel).not.toContain('果果');

    const SyncHarness: React.FC = () => {
      const { updatePersonalization } = useApp();
      return (
        <div>
          <CompanionBanner />
          <ChildAudioBar />
          <IslandMapV2 defaultNavMode="map" />
          {FOUR_COMPANIONS.map((c) => (
            <button
              key={c.companionId}
              type="button"
              data-testid={`switch-companion-${c.companionId}`}
              onClick={() => updatePersonalization({ companionId: c.companionId })}
            >
              {c.name}
            </button>
          ))}
        </div>
      );
    };

    const view = createStatefulTestRenderer(
      <AppProvider>
        <SyncHarness />
      </AppProvider>
    );

    for (const comp of FOUR_COMPANIONS) {
      view.click(view.findByTestId(`switch-companion-${comp.companionId}`));

      const stageCompanion = view.findByTestId('v2-stage-companion-display-only');
      expect(stageCompanion?.props['data-companion-id']).toBe(comp.companionId);

      const banner = view.findByTestId('companion-banner');
      expect(banner?.props['data-companion-id']).toBe(comp.companionId);
      const bannerName = view.findByTestId('companion-banner-name');
      expect(bannerName?.text).toContain(comp.name);

      const audioBadge = view.findByTestId('audio-bar-companion-voice-badge');
      expect(audioBadge?.text).toContain(comp.name);

      const sourceLabel = view.findByTestId('audio-bar-voice-source-label');
      expect(sourceLabel?.text).toContain(comp.name);
      expect(speechNarrator.getNarrationSession().voiceSourceLabel).toContain(comp.name);
      expect(speechNarrator.getProfile()).toBe(comp.profileId);
    }

    view.unmount();
  });

  it('2. speak(options.speakerId) 严格切换到对应伙伴声线，且 findPrebakedEntry 原句精确命中优先于旧 alias', () => {
    speechNarrator.syncWithCompanion('guoguo_squirrel');
    const targetPhrase = '来到绿草平静角，跟着呼吸球慢慢吸气、慢慢呼气。';

    speechNarrator.speak(targetPhrase, undefined, undefined, { speakerId: 'qiqi_deer' });
    const diag = speechNarrator.getLastPlaybackDiagnostics();
    expect(diag?.sourceType).toBe('prebaked-mp3');
    expect(diag?.companionId).toBe('qiqi_deer');
    expect(diag?.requestedVoiceProfile).toBe('starlight-companion');
    expect(diag?.actualSourceProfile).toBe('starlight-companion');
    expect(diag?.neuralVoiceName).toBe('zh-CN-YunxiaNeural');

    // Exact new INTEREST_ACTIVITIES announcement must match its exact normKey rather than stale CANONICAL_PREBAKED_ALIASES
    for (const intr of Object.values(INTEREST_ACTIVITIES)) {
      const exactAnnouncement = `太棒啦，接下来侦探小游戏会优先为你准备${intr.label}的主题场景！`;
      const hit = speechNarrator.findPrebakedEntry(exactAnnouncement, 'gentle-guide');
      expect(hit).not.toBeNull();
      expect(hit?.profileId).toBe('gentle-guide');
      expect(hit?.normKey).toContain(intr.label);
      expect(hit?.boundaries.length).toBeGreaterThan(0);
    }
  });

  it('3. 全站 V2 地标、38 彩蛋道具、平静角四相呼吸与核心弹窗/游戏文案全部具备四声线独立 MP3 与非空 WordBoundary', () => {
    const landmarkPrompts = V2_ISLAND_LANDMARKS.map((l) => l.voicePrompt);
    const ambientPropTexts = Object.values(SCENE_AMBIENT_PROPS)
      .flat()
      .map((p) => p.voiceText);
    const calmPhases = [
      '深深吸气... 肚子鼓起来',
      '轻轻停一停... 感觉好安静',
      '缓缓呼气... 把烦恼吹出去',
      '轻松休息... 身体松松的',
    ];
    const modalAndGameSamples = [
      '心事已经轻轻锁进小抽屉啦，你的感受被好好安放着。',
      '我现在感到难过，我需要一个抱抱。',
      '我喜欢的事：比如画画、看恐龙绘本',
      '周一，住在妈妈家',
      '你把小木船移到了「左岸 · 小兔码头」。',
    ];

    const allCheckedTexts = [
      ...landmarkPrompts,
      ...ambientPropTexts,
      ...calmPhases,
      ...modalAndGameSamples,
    ];

    for (const txt of allCheckedTexts) {
      const hashes = new Set<string>();
      for (const comp of FOUR_COMPANIONS) {
        const hit = speechNarrator.findPrebakedEntry(txt, comp.profileId);
        expect(hit, `Missing [${comp.profileId}] for: ${txt}`).not.toBeNull();
        expect(hit?.profileId).toBe(comp.profileId);
        expect(hit?.voiceName).toBe(comp.neuralVoice);
        expect(hit?.boundaries.length).toBeGreaterThan(0);

        const mp3Path = path.join(process.cwd(), 'public', hit!.audioUrl.replace(/^\//, ''));
        expect(fs.existsSync(mp3Path), `Missing MP3 on disk: ${mp3Path}`).toBe(true);
        const buf = fs.readFileSync(mp3Path);
        expect(buf.byteLength).toBeGreaterThan(1000);
        hashes.add(createHash('sha256').update(buf).digest('hex'));
      }
      expect(hashes.size, `Expected 4 distinct audio files for: ${txt}`).toBe(4);
    }

    const medalHashes = new Set<string>();
    for (const comp of FOUR_COMPANIONS) {
      const medalText = `你获得了${INITIAL_MEDALS[0].type === 'sun' ? '阳光徽章' : '雨滴徽章'}：${INITIAL_MEDALS[0].title}。${INITIAL_MEDALS[0].description}。${comp.name}对你说：${INITIAL_MEDALS[0].meaning}。离屏小任务：${INITIAL_MEDALS[0].offscreenAction}`;
      const hit = speechNarrator.findPrebakedEntry(medalText, comp.profileId);
      expect(hit, `Missing medal TTS for [${comp.profileId}]`).not.toBeNull();
      expect(hit?.voiceName).toBe(comp.neuralVoice);
      const mp3Path = path.join(process.cwd(), 'public', hit!.audioUrl.replace(/^\//, ''));
      const buf = fs.readFileSync(mp3Path);
      expect(buf.byteLength).toBeGreaterThan(1000);
      medalHashes.add(createHash('sha256').update(buf).digest('hex'));
    }
    expect(medalHashes.size).toBe(4);

    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.missingEntries).toEqual([]);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
  });

  it('4. 错字与禁词清零：CompanionIcons / V2_3LayerStageAdapter / CalmCornerSceneArtV2 零“甜甜”或“小水獭”', () => {
    const tiantianHtml = renderToStaticMarkup(
      React.createElement(CompanionAvatarSvg, { companionId: 'tiantian_raccoon', size: 'lg' })
    );
    expect(tiantianHtml).not.toContain('甜甜');

    const calmHtml = renderToStaticMarkup(
      React.createElement(AppProvider, null, React.createElement(CalmCornerSceneArtV2, {
        phase: 'inhale',
        isPaused: false,
        theme: 'grass',
        onTogglePause: () => {},
        groundingItems: [],
      }))
    );
    expect(calmHtml).not.toContain('小水獭');
    expect(calmHtml).not.toContain('甜甜');

    const filesToCheck = [
      'src/components/ChildIsland/CompanionIcons.tsx',
      'src/visual-v2/adapters/V2_3LayerStageAdapter.tsx',
      'src/visual-v2/batch01/CalmCornerSceneArtV2.tsx',
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(content, `${rel} contains forbidden 小水獭`).not.toContain('小水獭');
      // Only allow 甜甜 if none exists anywhere except legacy test fixtures
      expect(content, `${rel} contains typo 甜甜`).not.toContain('甜甜');
      const check = verifyTextHasNoForbiddenTypos(content);
      expect(check.foundTypos).toEqual([]);
    }
  });

  it('5. NEGATIVE-01 与 Rule 6 守恒：角色专属自我介绍不外泄，idle 切换伙伴绝不自动偷播', () => {
    // NEGATIVE-01: Exclusive companion self-intro remains isolated to its own profile, while breathing cue is now 4-voice covered
    expect(speechNarrator.findPrebakedEntry('我是贝贝。', 'starlight-companion')).toBeNull();
    expect(speechNarrator.findPrebakedEntry('我是贝贝。', 'playful-buddy')).toBeNull();
    expect(speechNarrator.findPrebakedEntry('我是贝贝。', 'gentle-guide')).toBeNull();
    expect(speechNarrator.findPrebakedEntry('我是贝贝。', 'warm-sister')).not.toBeNull();
    for (const comp of FOUR_COMPANIONS) {
      expect(speechNarrator.findPrebakedEntry('轻轻屏住呼吸……一、二。', comp.profileId)).not.toBeNull();
    }

    // Rule 6: idle companion switch inside PersonalizationSettingsModal must NOT call speak()
    const speakSpy = vi.spyOn(speechNarrator, 'speak');
    const view = createStatefulTestRenderer(
      <AppProvider>
        <PersonalizationSettingsModal isOpen={true} onClose={() => {}} />
      </AppProvider>
    );
    expect(speechNarrator.getSpeaking()).toBe(false);
    speakSpy.mockClear();

    view.click(view.findByTestId('personalization-companion-tiantian_raccoon'));
    expect(speechNarrator.getCommittedCompanionId()).toBe('tiantian_raccoon');
    expect(speakSpy).not.toHaveBeenCalled();

    view.click(view.findByTestId('personalization-companion-qiqi_deer'));
    expect(speechNarrator.getCommittedCompanionId()).toBe('qiqi_deer');
    expect(speakSpy).not.toHaveBeenCalled();

    speakSpy.mockRestore();
    view.unmount();
  });

  it('6. Wave 18 语音状态机作用域隔离（R01–R03）：临时 speakerId 与试听退出不污染主伙伴与重听队列', () => {
    speechNarrator.syncWithCompanion('guoguo_squirrel');
    const partnerLine = '点击或移动桌上的蓝水杯，让它先后挨着左边的小积木和右边的大水桶，看看会发生什么！';
    speechNarrator.speak(partnerLine, undefined, undefined, { speakerId: 'guoguo_squirrel' });
    const initialAudio = speechNarrator.getActiveAudioElement();
    initialAudio?.onended?.({} as Event);
    expect(speechNarrator.getLastPlaybackDiagnostics()?.neuralVoiceName).toBe('zh-CN-XiaoyiNeural');

    // Temporary cast speaker call (beibei_otter) while committed companion remains guoguo_squirrel
    const cameoLine = '这里是故事林。古老的大树下有一本本好看的绘本，跟小动物们一起看看他们是怎样想办法的。';
    speechNarrator.speak(cameoLine, undefined, undefined, { speakerId: 'beibei_otter' });
    const cameoDiag = speechNarrator.getLastPlaybackDiagnostics();
    expect(cameoDiag?.companionId).toBe('beibei_otter');
    expect(cameoDiag?.requestedVoiceProfile).toBe('warm-sister');
    expect(cameoDiag?.neuralVoiceName).toBe('zh-CN-XiaoxiaoNeural');
    expect(speechNarrator.getCommittedCompanionId()).toBe('guoguo_squirrel');
    expect(speechNarrator.getProfile()).toBe('playful-buddy');

    const cameoAudio = speechNarrator.getActiveAudioElement();
    cameoAudio?.onended?.({} as Event);
    expect(sounds.getTemplate()).toBe('playful-buddy');

    // Default speak() after cameo must STILL speak as committed companion guoguo_squirrel
    speechNarrator.speak(partnerLine);
    expect(speechNarrator.getLastPlaybackDiagnostics()?.companionId).toBe('guoguo_squirrel');
    expect(speechNarrator.getLastPlaybackDiagnostics()?.neuralVoiceName).toBe('zh-CN-XiaoyiNeural');
    speechNarrator.getActiveAudioElement()?.onended?.({} as Event);

    // Replay must repeat partnerLine as guoguo_squirrel, NOT the cameo line or beibei_otter
    speechNarrator.replay();
    const replayDiag = speechNarrator.getLastPlaybackDiagnostics();
    expect(replayDiag?.companionId).toBe('guoguo_squirrel');
    expect(replayDiag?.text).toBe(partnerLine);
    expect(replayDiag?.neuralVoiceName).toBe('zh-CN-XiaoyiNeural');

    // Audition preview exit while idle must increment playbackSessionId and restore committed profile/template
    speechNarrator.stop();
    speechNarrator.startAuditionPreview('starlight-companion');
    const duringPreviewSessionId = speechNarrator.getNarrationSession().playbackSessionId;
    expect(speechNarrator.isAuditionPreviewActive()).toBe(true);
    expect(speechNarrator.getProfile()).toBe('starlight-companion');

    speechNarrator.endAuditionPreview();
    expect(speechNarrator.isAuditionPreviewActive()).toBe(false);
    expect(speechNarrator.getProfile()).toBe('playful-buddy');
    expect(sounds.getTemplate()).toBe('playful-buddy');
    expect(speechNarrator.getNarrationSession().playbackSessionId).toBeGreaterThan(duringPreviewSessionId);
  });
});
