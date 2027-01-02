import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import {
  CHILD_SFX_MAX_LINEAR_PEAK,
  CHILD_SFX_NEG_6DB_LINEAR,
  SoundPlayer,
  createBrickwallPeakLimiterCurve,
  runIsolatedOfflineSoundProbe,
  sounds,
} from '../utils/sound';
import { speechNarrator } from '../utils/speech';
import {
  THEMED_SCENARIO_CASES,
  type ThemedDetectiveScenario,
  evaluateHypothesisAgainstEvidence,
} from '../domain/personalization/contentThemeEngine';
import { StructureId } from '../domain/transfer/types';
import {
  INTERACTIVE_STORY_LEAVES,
  type InteractiveStoryLeafId,
} from '../domain/storyGrove/interactiveStoryLeaves';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { CrayonDetectiveGame } from '../components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import {
  CRAYON_DETECTIVE_CASES,
  CRAYON_DETECTIVE_HOTSPOTS,
  evaluateCluePlacement,
} from '../domain/games/crayonDetectiveLogic';
import {
  ALL_FRIEND_HOME_SCENARIOS,
  FRIEND_HOME_SCENARIOS,
} from '../domain/games/friendAsksHomeLogic';
import {
  ALL_TOY_BOAT_TASKS,
  TOY_BOAT_TASKS,
} from '../domain/games/toyBoatNegotiationLogic';
import {
  TRANSFER_SCENARIOS,
  evaluateTransferScenarioAttempt,
} from '../domain/games/transferScenariosLogic';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { PREBAKED_TTS_BY_PROFILE_KEY } from '../data/ttsManifest';
import {
  type PrebakedTtsEntry,
  clearPrebakedTtsManifestForTest,
  getPrebakedTtsManifest,
  hasPrebakedTtsManifestLoaded,
  isValidPrebakedTtsManifest,
  registerPrebakedTtsManifest,
} from '../domain/voice/ttsTypes';
import {
  VOICE_LINE_REGISTRY,
  auditGlobalFourCompanionCoverage,
  normalizeVoiceLookupKey,
} from '../domain/voice/voiceLineRegistry';

const mocks = vi.hoisted(() => ({
  app: {
    personalization: {
      companionId: 'guoguo_squirrel' as const,
      primaryInterest: 'drawing' as const,
      learningStyle: 'hands_on' as const,
      accessibility: {
        voiceEnabled: true,
        reducedMotion: false,
      },
    },
    isMuted: false,
    completedLeaves: [] as string[],
    markLeafComplete: vi.fn(),
    childQuotes: {} as Record<string, string>,
    todayWeather: null,
    setChildPlace: vi.fn(),
    requestHug: vi.fn(),
    unlockMedal: vi.fn(),
  },
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => mocks.app,
  useOptionalApp: () => mocks.app,
}));

const ROOT = path.resolve(process.cwd());

const WAVE14_TOUCHED_UI_AND_DOMAIN_FILES = [
  // T-043 (7 auxiliary child components)
  'src/components/ChildIsland/CompanionBanner.tsx',
  'src/components/ChildIsland/AlwaysReachableCalmCard.tsx',
  'src/components/ChildIsland/Organic3DBreathingSphere.tsx',
  'src/components/ChildIsland/Medals/MedalUnlockedToast.tsx',
  'src/components/common/Interactive3DMedalToken.tsx',
  'src/components/ChildIsland/StoryGrove/StoryIllustrations.tsx',
  'src/components/ChildIsland/FairytaleIslandMap.tsx',
  // T-044 (6 story grove & sensory landmark files)
  'src/domain/storyGrove/interactiveStoryLeaves.ts',
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/components/ChildIsland/CalmCornerModal.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  // T-045 (4 cognitive & connection landmark files)
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
  // T-046 (9 interactive games domain & UI files)
  'src/domain/games/types.ts',
  'src/domain/games/crayonDetectiveLogic.ts',
  'src/domain/games/friendAsksHomeLogic.ts',
  'src/domain/games/toyBoatNegotiationLogic.ts',
  'src/domain/games/transferScenariosLogic.ts',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
] as const;

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Wave 14 Embodied Playability, Storybook-v4 Art, 4-Companion Voice & Perf Contracts', () => {
  const cleanups: Array<() => void> = [];

  function track<T extends { unmount: () => void }>(scene: T): T {
    cleanups.push(() => scene.unmount());
    return scene;
  }

  beforeEach(() => {
    ContentAuditRegistry.resetToDefault();
  });

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    vi.restoreAllMocks();
    ContentAuditRegistry.resetToDefault();
  });

  it('A1. storybook-v4/manifest.json 6 项透明水彩 WebP 资产魔术头、字节数与 SHA-256 100% 匹配，且 storybook-v3 14 项守恒', () => {
    const v4ManifestPath = path.join(ROOT, 'public/visual-v2/storybook-v4/manifest.json');
    expect(fs.existsSync(v4ManifestPath)).toBe(true);
    const v4Manifest = JSON.parse(fs.readFileSync(v4ManifestPath, 'utf8')) as {
      version: string;
      assets: Array<{ id: string; publicUrl: string; bytes: number; sha256: string }>;
    };
    expect(v4Manifest.assets).toHaveLength(6);

    for (const asset of v4Manifest.assets) {
      const diskPath = path.join(ROOT, 'public', asset.publicUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing asset ${diskPath}`).toBe(true);
      const buf = fs.readFileSync(diskPath);
      expect(buf.byteLength).toBe(asset.bytes);
      expect(buf.byteLength).toBeGreaterThanOrEqual(10_240);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('ascii')).toBe('WEBP');
      const digest = crypto.createHash('sha256').update(buf).digest('hex');
      expect(digest).toBe(asset.sha256);
    }

    const v3ManifestPath = path.join(ROOT, 'public/visual-v2/storybook-v3/manifest.json');
    const v3Manifest = JSON.parse(fs.readFileSync(v3ManifestPath, 'utf8')) as {
      items?: unknown[];
      assets?: unknown[];
    };
    const v3Count = (v3Manifest.items ?? v3Manifest.assets ?? []).length;
    expect(v3Count).toBe(14);
  });

  it('B1. sound.ts 完整导出 6 项护耳具身物理音效合成器且在无 WebAudio 的 Node 环境下安全静默不抛错', () => {
    const tactileMethods = [
      'playWoodLatch',
      'playWaterSplash',
      'playPaperFold',
      'playPinwheelSpin',
      'playMagnifierChime',
      'playLanternGlow',
    ] as const;

    for (const methodName of tactileMethods) {
      expect(typeof sounds[methodName], `sounds.${methodName} missing`).toBe('function');
      expect(() => sounds[methodName]()).not.toThrow();
    }
  });

  it('C1. 故事林扩充至全部 6 片可探索故事叶可动定义，且红线叶片 hitting-boundary 严禁混入权衡流', () => {
    const expectedIds: InteractiveStoryLeafId[] = [
      'cup-size',
      'toy-share',
      'rain-weather',
      'rain-play',
      'not-my-fault',
      'two-homes-rules',
    ];

    expect(Object.keys(INTERACTIVE_STORY_LEAVES).sort()).toEqual([...expectedIds].sort());
    expect('hitting-boundary' in INTERACTIVE_STORY_LEAVES).toBe(false);

    for (const id of expectedIds) {
      const def = INTERACTIVE_STORY_LEAVES[id];
      expect(def.id).toBe(id);
      expect(def.hotspots.length).toBeGreaterThanOrEqual(4);
      expect(def.actions.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('C2. StoryGroveModal 渲染新增故事叶 rain-weather 可动 SVG 舞台，且 hitting-boundary 展示非权衡安全护盾卡', () => {
    vi.spyOn(ContentAuditRegistry, 'canRenderContent').mockReturnValue(true);

    const groveScene = track(
      renderScene(StoryGroveModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );

    groveScene.click(groveScene.testId('story-catalog-leaf-rain-weather'));
    expect(groveScene.testId('story-interactive-svg-rain-weather')).toBeDefined();

    // 打开红线叶片 hitting-boundary：必须直接展示安全护盾卡且绝不出现权衡实验室
    const redlineScene = track(
      renderScene(StoryGroveModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );
    redlineScene.click(redlineScene.testId('story-catalog-leaf-hitting-boundary'));
    expect(redlineScene.testId('story-redline-safety-shield-card')).toBeDefined();
    expect(redlineScene.testId('story-redline-shield-trigger')).toBeDefined();
    expect(
      redlineScene.all((n) => n.props['data-testid'] === 'story-interactive-svg-hitting-boundary')
    ).toHaveLength(0);
    redlineScene.click(redlineScene.testId('story-redline-shield-trigger'));
    expect(redlineScene.testId('story-redline-shield-active-note')).toBeDefined();
  });

  it('D1. 四大互动绘本游戏关卡扩充契约与向后兼容守恒（蜡笔6案 / 问家6幕 / 小船6关 / 迁移6幕）', () => {
    expect(CRAYON_DETECTIVE_HOTSPOTS).toHaveLength(5);
    expect(CRAYON_DETECTIVE_CASES.map((c) => c.id)).toEqual([
      'case_green_crayon_studio',
      'case_watering_can_trail',
      'case_block_tower_breeze',
      'case_music_tambourine_bell',
      'case_snack_berry_jam_print',
      'case_sandbox_dual_footprints',
    ]);

    expect(FRIEND_HOME_SCENARIOS).toHaveLength(5);
    expect(ALL_FRIEND_HOME_SCENARIOS).toHaveLength(6);
    expect(
      ALL_FRIEND_HOME_SCENARIOS.some((s) => s.id === 'scenario_weekend_invite_two_homes')
    ).toBe(true);

    expect(TOY_BOAT_TASKS).toHaveLength(2);
    expect(ALL_TOY_BOAT_TASKS).toHaveLength(6);
    expect(ALL_TOY_BOAT_TASKS.some((t) => t.id === 'task_rain_canal_sluice_coop')).toBe(true);
    expect(ALL_TOY_BOAT_TASKS.some((t) => t.id === 'task_waterwheel_mill_coop')).toBe(true);
    expect(ALL_TOY_BOAT_TASKS.some((t) => t.id === 'task_rainbow_ferry_order')).toBe(true);
    expect(ALL_TOY_BOAT_TASKS.some((t) => t.id === 'task_twilight_lighthouse_escort')).toBe(true);

    expect(TRANSFER_SCENARIOS).toHaveLength(6);
    const tornPage = TRANSFER_SCENARIOS.find((s) => s.id === 'transfer_library_torn_page');
    expect(tornPage).toBeDefined();
    expect(tornPage?.castPortraitSrc).toBe('/visual-v2/storybook-v4/cast/rongrong_hedgehog.webp');

    const blameEval = evaluateTransferScenarioAttempt(tornPage!, [
      'l1_loose_binding',
      'l3_blame_classmate',
    ]);
    expect(blameEval.isGoalMet).toBe(false);

    const repairEval = evaluateTransferScenarioAttempt(tornPage!, [
      'l1_loose_binding',
      'l4_unknown_ask_teacher_tape',
    ]);
    expect(repairEval.isGoalMet).toBe(true);
    expect(repairEval.hasSelectedUnknownOption).toBe(true);
  });

  it('E1. Wave 14 全部 26 份触碰 UI/领域文件零 <12px 小字、零旧高饱和亮色、零禁用 Hook、双家桥零裸水獭 emoji', () => {
    const legacyBgPattern =
      /bg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+)/;
    const bannedHookPattern =
      /\b(useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue)\b/;

    for (const rel of WAVE14_TOUCHED_UI_AND_DOMAIN_FILES) {
      const src = readRel(rel);
      expect(src, `${rel} contains sub-12px font`).not.toMatch(/text-\[(9|10|11)px\]/);
      expect(src, `${rel} contains legacy bright bg-*`).not.toMatch(legacyBgPattern);
      expect(src, `${rel} contains banned React hook`).not.toMatch(bannedHookPattern);
    }

    expect(readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx')).not.toContain(
      '🦦'
    );
  });

  it('F1. Vite 8 Rolldown 首屏分包与 App.tsx 仅对家长/调试抽屉启用 React.lazy（儿童主岛保持同步零 Suspense 阻塞）', () => {
    const viteCfg = readRel('vite.config.ts');
    expect(viteCfg).toContain('rolldownOptions');
    expect(viteCfg).toContain('codeSplitting');
    expect(viteCfg).toContain('vendor-react');
    expect(viteCfg).toContain('tts-manifest');
    expect(viteCfg).toContain('voice-registry');
    expect(viteCfg).toContain('interactive-games');
    expect(viteCfg).toContain('parent-coach');

    const appSrc = readRel('src/App.tsx');
    expect(appSrc).toMatch(/import\s+\{\s*IslandHome\s*\}\s+from\s+'\.\/components\/ChildIsland\/IslandHome'/);
    expect(appSrc).toContain('React.lazy');
    expect(appSrc).toContain("import('./components/ParentCoach/ParentDashboard')");
    expect(appSrc).toContain("import('./components/debug/DeveloperDebugDrawer')");
  });

  it('G1. 四伙伴 Neural TTS 真声覆盖率 778/778 零缺口，且 Wave 14 新增 33 条台词四声线 MP3 物理存在且 SHA-256 互异', () => {
    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.totalRegisteredLines).toBeGreaterThanOrEqual(778);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
    expect(audit.missingEntries).toEqual([]);

    const wave14Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave14.'));
    expect(wave14Entries).toHaveLength(33);

    const profiles = [
      'playful-buddy',
      'warm-sister',
      'gentle-guide',
      'starlight-companion',
    ] as const;

    for (const entry of wave14Entries) {
      expect(entry.sharedText).toBeTruthy();
      const normKey = normalizeVoiceLookupKey(entry.sharedText!);
      const digests = new Set<string>();

      for (const pid of profiles) {
        const hit = PREBAKED_TTS_BY_PROFILE_KEY[`${pid}:${normKey}`];
        expect(hit, `Missing manifest hit for ${entry.lineId} (${pid})`).toBeDefined();
        expect(hit.boundaries.length).toBeGreaterThan(0);

        const mp3Path = path.join(ROOT, 'public', hit.audioUrl.replace(/^\//, ''));
        expect(fs.existsSync(mp3Path), `Missing MP3 ${mp3Path}`).toBe(true);
        const buf = fs.readFileSync(mp3Path);
        expect(buf.byteLength).toBeGreaterThan(1000);
        digests.add(crypto.createHash('sha256').update(buf).digest('hex'));
      }

      expect(digests.size, `${entry.lineId} must have 4 distinct neural voice MP3s`).toBe(4);
    }
  });

  it('B2. T-048R 声学防爆削顶硬限幅器单调性/C1平滑性、异常 fail-closed 静音汇流排与同步静音门控', () => {
    const curve = createBrickwallPeakLimiterCurve();
    expect(curve.length).toBe(65537);
    expect(curve[32768]).toBe(0);
    expect(CHILD_SFX_MAX_LINEAR_PEAK).toBe(0.495);
    expect(CHILD_SFX_MAX_LINEAR_PEAK).toBeLessThan(CHILD_SFX_NEG_6DB_LINEAR);

    let maxAbs = 0;
    const kneeBound = CHILD_SFX_MAX_LINEAR_PEAK * 0.7;
    for (let i = 0; i < curve.length; i++) {
      maxAbs = Math.max(maxAbs, Math.abs(curve[i]));
      if (i > 0) {
        expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1]);
        if (Math.abs(curve[i]) <= kneeBound) {
          expect(curve[i]).toBeGreaterThan(curve[i - 1]);
        }
      }
    }
    expect(curve[65536]).toBeGreaterThan(curve[32768]);
    expect(curve[32768]).toBeGreaterThan(curve[0]);
    expect(maxAbs).toBeLessThanOrEqual(CHILD_SFX_MAX_LINEAR_PEAK);

    // 验证当 WaveShaperNode 不可用或抛错时，绝不直连 ctx.destination（严格 fail-closed 接入 0 增益静音汇流排）
    let destinationConnectCalls = 0;
    let zeroGainSetCount = 0;
    const makeGainNode = () => ({
      gain: {
        value: 1,
        setValueAtTime(v: number) {
          if (v === 0) zeroGainSetCount += 1;
        },
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {},
      },
      connect(target: unknown) {
        if (target === fakeDestination) destinationConnectCalls += 1;
        return target;
      },
      disconnect() {},
    });
    const fakeDestination = { channelCount: 2 };
    const fakeFailClosedCtx = {
      currentTime: 0,
      sampleRate: 44100,
      length: 44100,
      oncomplete: null,
      suspend: async () => {},
      resume: async () => {},
      startRendering: async () => ({} as AudioBuffer),
      destination: fakeDestination,
      createGain: makeGainNode,
      createOscillator: () => ({
        type: 'sine',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
        onended: null,
      }),
      // Intentionally omit createWaveShaper to force limiter allocation failure
    } as unknown as OfflineAudioContext;

    expect(() =>
      runIsolatedOfflineSoundProbe({ currentTime: 0 } as unknown as OfflineAudioContext, () => {})
    ).toThrow(/OfflineAudioContext/);

    sounds.setMasterMuted(false);
    sounds.setSfxMuted(false);
    runIsolatedOfflineSoundProbe(fakeFailClosedCtx, (probe) => {
      probe.playWoodLatch();
    });
    expect(destinationConnectCalls).toBe(0);
    expect(zeroGainSetCount).toBeGreaterThan(0);

    // 验证 createWaveShaper / createGain / connect / reverb 半途失败均 strict fail-closed（0 残留连接且主动 .disconnect()）
    let midInitDisconnectCount = 0;
    const makeCountingNode = (connectFn?: (target: unknown) => unknown) => ({
      buffer: null as AudioBuffer | null,
      curve: null as Float32Array | null,
      oversample: 'none',
      gain: {
        value: 1,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {},
      },
      connect(target: unknown) {
        return connectFn ? connectFn(target) : target;
      },
      disconnect() {
        midInitDisconnectCount += 1;
      },
    });
    const reverbHalfFailCtx = {
      currentTime: 0,
      sampleRate: 44100,
      length: 44100,
      destination: fakeDestination,
      createGain: () => makeCountingNode(),
      createDynamicsCompressor: () => ({
        threshold: { setValueAtTime() {} },
        knee: { setValueAtTime() {} },
        ratio: { setValueAtTime() {} },
        attack: { setValueAtTime() {} },
        release: { setValueAtTime() {} },
        connect(t: unknown) {
          return t;
        },
        disconnect() {
          midInitDisconnectCount += 1;
        },
      }),
      createWaveShaper: () =>
        makeCountingNode((target) => {
          if (target === fakeDestination) destinationConnectCalls += 1;
          return target;
        }),
      createBuffer: () => ({
        getChannelData: () => new Float32Array(2048),
      }),
      createConvolver: () =>
        makeCountingNode(() => {
          throw new Error('Reverb convolver connect failure mid-init');
        }),
      createOscillator: fakeFailClosedCtx.createOscillator,
    } as unknown as BaseAudioContext;
    destinationConnectCalls = 0;
    const halfFailPlayer = new SoundPlayer(reverbHalfFailCtx);
    halfFailPlayer.playWoodLatch();
    expect(midInitDisconnectCount).toBeGreaterThanOrEqual(5);

    const throwingContexts: BaseAudioContext[] = [
      {
        currentTime: 0,
        sampleRate: 44100,
        destination: fakeDestination,
        createGain: makeGainNode,
        createWaveShaper: () => {
          throw new Error('WaveShaper allocation denied');
        },
        createOscillator: fakeFailClosedCtx.createOscillator,
      } as unknown as BaseAudioContext,
      {
        currentTime: 0,
        sampleRate: 44100,
        destination: fakeDestination,
        createGain: () => {
          throw new Error('GainNode allocation denied');
        },
        createOscillator: fakeFailClosedCtx.createOscillator,
      } as unknown as BaseAudioContext,
      {
        currentTime: 0,
        sampleRate: 44100,
        destination: fakeDestination,
        createGain: makeGainNode,
        createWaveShaper: () => ({
          curve: null,
          oversample: 'none',
          connect(target: unknown) {
            if (target === fakeDestination) {
              throw new Error('Destination connect denied');
            }
            return target;
          },
          disconnect() {},
        }),
        createOscillator: fakeFailClosedCtx.createOscillator,
      } as unknown as BaseAudioContext,
    ];
    for (const badCtx of throwingContexts) {
      destinationConnectCalls = 0;
      const badProbe = new SoundPlayer(badCtx);
      badProbe.playLanternGlow();
      expect(destinationConnectCalls).toBe(0);
    }

    // 验证 live 播放尾音期间执行离线探针，绝不破坏/重置 live 单总线引用或造成双限幅器叠加，且生产不暴露 __QY_SOUND_ENGINE__
    const soundSrc = readRel('src/utils/sound.ts');
    expect(soundSrc).not.toContain('__QY_SOUND_ENGINE__');
    expect(soundSrc).not.toContain('renderWithContext');
    expect((globalThis as unknown as Record<string, unknown>).__QY_SOUND_ENGINE__).toBeUndefined();

    let liveDestConnectCount = 0;
    let liveMuteGateWrites: number[] = [];
    const liveDest = { id: 'live-dest' };
    const makeLiveCtx = () => ({
      currentTime: 0.25,
      sampleRate: 44100,
      destination: liveDest,
      state: 'running',
      suspend: async () => {},
      resume: async () => {},
      createDynamicsCompressor: () => ({
        threshold: { setValueAtTime() {} },
        knee: { setValueAtTime() {} },
        ratio: { setValueAtTime() {} },
        attack: { setValueAtTime() {} },
        release: { setValueAtTime() {} },
        connect(t: unknown) {
          return t;
        },
        disconnect() {},
      }),
      createWaveShaper: () => ({
        curve: null as Float32Array | null,
        oversample: 'none',
        connect(target: unknown) {
          if (target === liveDest) liveDestConnectCount += 1;
          return target;
        },
        disconnect() {},
      }),
      createGain: () => {
        const idx = liveMuteGateWrites.length;
        return {
          gain: {
            value: 1,
            setValueAtTime(v: number) {
              liveMuteGateWrites[idx] = v;
            },
            exponentialRampToValueAtTime() {},
            linearRampToValueAtTime() {},
          },
          connect(t: unknown) {
            return t;
          },
          disconnect() {},
        };
      },
      createOscillator: () => ({
        type: 'sine',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
        onended: null,
      }),
    });

    const livePlayer = new SoundPlayer(makeLiveCtx() as unknown as BaseAudioContext);
    livePlayer.playWoodLatch();
    expect(liveDestConnectCount).toBe(1);

    // 在 live 播放尾音期间运行隔离离线探针
    const offlineDest = { id: 'offline-dest' };
    let offlineDestConnects = 0;
    runIsolatedOfflineSoundProbe(
      {
        currentTime: 0,
        sampleRate: 44100,
        length: 44100,
        oncomplete: null,
        suspend: async () => {},
        resume: async () => {},
        startRendering: async () => ({} as AudioBuffer),
        destination: offlineDest,
        createWaveShaper: () => ({
          curve: null as Float32Array | null,
          oversample: 'none',
          connect(target: unknown) {
            if (target === offlineDest) offlineDestConnects += 1;
            return target;
          },
          disconnect() {},
        }),
        createGain: makeGainNode,
        createOscillator: fakeFailClosedCtx.createOscillator,
      } as unknown as OfflineAudioContext,
      (probe) => {
        probe.playLanternGlow();
      }
    );
    expect(offlineDestConnects).toBe(1);

    // 探针结束回到 live 再次发声：destination 必须保持严格单一连接 (1)，并分别验证 SFX mute 与 Master mute
    livePlayer.playWaterSplash();
    expect(liveDestConnectCount).toBe(1);

    liveMuteGateWrites = [];
    livePlayer.setSfxMuted(true);
    expect(liveMuteGateWrites).toContain(0);
    livePlayer.setSfxMuted(false);
    expect(liveMuteGateWrites).toContain(1);

    liveMuteGateWrites = [];
    livePlayer.setMasterMuted(true);
    expect(liveMuteGateWrites).toContain(0);
  });

  it('C3. P0-01 边界红线叶片 hitting-boundary / not-my-fault / two-homes-rules 全路径禁止三扇门利弊权衡（cup-size 保留）', () => {
    vi.spyOn(ContentAuditRegistry, 'canRenderContent').mockReturnValue(true);

    // 1. hitting-boundary（含安全退场点击 & 屏外绝不渲染“跨情境连连看”）
    const hittingOnClose = vi.fn();
    const hitting = track(
      renderScene(StoryGroveModal, { isOpen: true, onClose: hittingOnClose })
    );
    hitting.click(hitting.testId('story-catalog-leaf-hitting-boundary'));
    expect(hitting.testId('story-redline-safety-shield-card')).toBeDefined();
    expect(hitting.all((n) => typeof n.props?.children === 'string' && n.props.children.includes('三扇门卡片'))).toHaveLength(0);
    expect(hitting.all((n) => typeof n.props?.children === 'string' && n.props.children.includes('分 · 看事实猜测'))).toHaveLength(0);

    hitting.click(hitting.testId('story-redline-shield-trigger'));
    hitting.click(hitting.testId('story-redline-go-offscreen'));
    expect(hitting.text()).toContain('后退');
    expect(hitting.text()).not.toContain('跨情境连连看');
    expect(hitting.text()).not.toContain('有时候打人很好');
    const [finishExploreBtn] = hitting.all(
      (n) =>
        n.type === 'button' &&
        (JSON.stringify(n.props.children) ?? '').includes('完成本次探索，回小岛')
    );
    expect(finishExploreBtn).toBeDefined();
    hitting.click(finishExploreBtn);
    expect(hittingOnClose).toHaveBeenCalledTimes(1);

    // 2. not-my-fault & two-homes-rules: ADULT_RESPONSIBILITY_CROSSING 不允许进入 classicDoors 三扇门卡片
    for (const boundaryLeafId of ['not-my-fault', 'two-homes-rules'] as const) {
      const leafScene = track(
        renderScene(StoryGroveModal, { isOpen: true, onClose: vi.fn() })
      );
      leafScene.click(leafScene.testId(`story-catalog-leaf-${boundaryLeafId}`));
      expect(leafScene.testId('story-boundary-guard-pill')).toBeDefined();
      expect(
        leafScene.all((n) => typeof n.props?.children === 'string' && n.props.children.includes('三扇门卡片'))
      ).toHaveLength(0);
      expect(
        leafScene.all((n) => typeof n.props?.children === 'string' && n.props.children.includes('分 · 看事实猜测'))
      ).toHaveLength(0);
    }

    // 3. cup-size 普通情境仍可正常切换到三扇门卡片
    const cupScene = track(
      renderScene(StoryGroveModal, { isOpen: true, onClose: vi.fn() })
    );
    cupScene.click(cupScene.testId('story-catalog-leaf-cup-size'));
    const [classicSwitchBtn] = cupScene.all(
      (n) =>
        n.type === 'button' &&
        (JSON.stringify(n.props.children) ?? '').includes('三扇门卡片')
    );
    expect(classicSwitchBtn).toBeDefined();
    cupScene.click(classicSwitchBtn);
    expect(cupScene.text()).toContain('分 · 看事实猜测');
  });

  it('D2. P1-04R/04R3 CrayonDetectiveGame 全入口零剧透、部分证据集诚实门控、Stage 5、提前参考确认及声文同源', () => {
    vi.spyOn(ContentAuditRegistry, 'canRenderContent').mockReturnValue(true);
    const speakSpy = vi.spyOn(speechNarrator, 'speak').mockImplementation(() => {});

    const gameScene = track(renderScene(CrayonDetectiveGame, { onExit: vi.fn() }));
    const case2 = CRAYON_DETECTIVE_CASES.find((c) => c.id === 'case_watering_can_trail')!;
    const case3 = CRAYON_DETECTIVE_CASES.find((c) => c.id === 'case_block_tower_breeze')!;
    const allSpokenSince = (startIdx: number) =>
      speakSpy.mock.calls.slice(startIdx).map((call) => String(call[0]));

    // 1. 0 条证据直接评估同桌猜想：不得剧透任何未看物证
    const zeroEval = evaluateHypothesisAgainstEvidence(
      {
        id: case2.id,
        structureId: StructureId.FACT_VS_INFERENCE,
        themeId: 'drawing',
        themeTitle: '画画',
        sceneTitle: case2.sceneTitle,
        auditStatus: 'AUDITED_FROZEN_V1',
        auditorSignOff: 'test',
        frozenVersion: 'v1',
        sceneDescription: case2.sceneDescription,
        spokenIntro: case2.spokenIntro,
        missingItemLabel: case2.missingItemLabel,
        requiredKeyClueIds: [...case2.requiredKeyClueIds],
        hotspots: case2.hotspots,
        sortingBaskets: case2.sortingBaskets,
        initialHypotheses: case2.initialHypotheses,
      },
      'hyp_water_deskmate',
      []
    );
    expect(zeroEval.spokenFeedback).toBe(
      '我们还一条现场线索都没查看呢！先去场景里点一点物体找证据，再来检验这个猜想吧。'
    );

    // 2. Case 2 从 0 线索起全程不中途清空 speakSpy：初判 -> 调查方向 -> 第1普通热点 -> 已获线索卡 -> 第2普通热点 -> Stage 4/5
    const case2Start = speakSpy.mock.calls.length;
    gameScene.click(gameScene.testId('crayon-case-tab-case_watering_can_trail'));

    for (const hypId of ['hyp_water_deskmate', 'hyp_water_unknown', 'hyp_water_turtle_crawl']) {
      gameScene.click(gameScene.testId(`initial-hypothesis-${hypId}`));
    }
    for (const leadId of ['lead_water_can_and_puddle', 'lead_water_check_ivy', 'lead_water_thought_unknown']) {
      gameScene.click(gameScene.testId(`investigation-lead-${leadId}`));
    }
    // 0 线索点遍初判与调查方向：绝不得剧透隐藏关键线索
    for (const utter of allSpokenSince(case2Start)) {
      expect(utter).not.toContain('湿爪印');
      expect(utter).not.toContain('龟爪印');
      expect(utter).not.toContain('小乌龟');
    }
    expect(gameScene.text()).not.toContain('绿萝叶下还有一串湿漉漉');

    // 点击第 1 个普通热点 hs_water_can_tipped 与线索卡：只陈述水壶自身事实
    gameScene.click(gameScene.testId('scene-hotspot-hs_water_can_tipped'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      case2.hotspots[0].spokenText,
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    const [canCardBtn] = gameScene.all(
      (n) =>
        n.type === 'button' &&
        (JSON.stringify(n.props.children) ?? '').includes('歪倒的小水壶') &&
        !String(n.props['data-testid'] || '').startsWith('scene-hotspot-')
    );
    expect(canCardBtn).toBeDefined();
    gameScene.click(canCardBtn);
    expect(speakSpy).toHaveBeenLastCalledWith(
      case2.hotspots[0].spokenText,
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    for (const utter of allSpokenSince(case2Start)) {
      expect(utter).not.toContain('湿爪印');
      expect(utter).not.toContain('龟爪印');
    }

    // 再点第 2 个普通热点 hs_water_puddle_trail -> Stage 4 & Stage 5 全字段均不得泄露绿萝下龟爪印
    gameScene.click(gameScene.testId('scene-hotspot-hs_water_puddle_trail'));
    for (const hypId of ['hyp_water_deskmate', 'hyp_water_unknown', 'hyp_water_turtle_crawl']) {
      gameScene.click(gameScene.testId(`revise-hypothesis-${hypId}`));
    }
    for (const actId of ['act_water_wipe_together', 'act_water_tray_guard', 'act_water_blame_peer']) {
      gameScene.click(gameScene.testId(`next-action-${actId}`));
      const cardText = JSON.stringify(gameScene.testId('detective-action-consequence'));
      expect(cardText).not.toContain('湿爪印');
      expect(cardText).not.toContain('龟爪印');
      expect(cardText).not.toContain('小乌龟');
      expect(cardText).not.toContain('没有碰水壶');
    }
    for (const utter of allSpokenSince(case2Start)) {
      expect(utter).not.toContain('湿爪印');
      expect(utter).not.toContain('龟爪印');
      expect(utter).not.toContain('小乌龟抱回');
      expect(utter).not.toContain('指着绿萝叶下的龟爪印');
    }
    expect(gameScene.text()).not.toContain('小乌龟抱回观察箱');

    // 3. 提前打开参考手册：默认隐藏完整复盘、未查验线索及弹窗行动区，须点击 confirm-reveal-early-reference-btn 才标注参考答案展开
    gameScene.click(gameScene.testId('open-detective-synthesis-btn'));
    const earlyMsgCall = speakSpy.mock.calls.at(-1)?.[0] || '';
    expect(earlyMsgCall).toContain('你打开了侦探参考手册！目前还差一步：');
    expect(earlyMsgCall).not.toBe(case2.spokenIntro);
    expect(gameScene.testId('synthesis-early-peek-banner')).toBeDefined();
    expect(gameScene.testId('synthesis-missing-steps-guide')).toBeDefined();
    expect(gameScene.text()).not.toContain(case2.resolutionSummary);
    expect(gameScene.text()).not.toContain('绿萝藤叶，底下有一串湿漉漉的小乌龟爪印');
    expect(
      gameScene.all((n) => String(n.props['data-testid'] || '').startsWith('modal-next-action-'))
    ).toHaveLength(0);

    gameScene.click(gameScene.testId('confirm-reveal-early-reference-btn'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '已展开完整参考答案：标着尚未亲手观察的内容只是参考提示，不算小眼睛亲手拍到的现场物证哦！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    expect(
      gameScene.all((n) => String(n.props['data-testid'] || '').startsWith('modal-next-action-')).length
    ).toBeGreaterThan(0);
    expect(gameScene.text()).toContain('【📖 参考答案 · 尚未亲手观察】');
    expect(gameScene.text()).toContain('【✓ 已亲手查验】');
    const [closeSynBtn] = gameScene.all(
      (n) => n.type === 'button' && n.props['aria-label'] === '关闭总结'
    );
    gameScene.click(closeSynBtn);

    // 4. Case 2 完成 2 步揭示 + 全 3 条物证 -> Stage 4/5 完整版解锁
    gameScene.click(gameScene.testId('scene-hotspot-hs_water_turtle_tracks'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '拨开绿萝垂叶露出了湿爪印，再点一次把物证记进线索册吧！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    gameScene.click(gameScene.testId('scene-hotspot-hs_water_turtle_tracks'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      case2.hotspots[2].spokenText,
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );

    gameScene.click(gameScene.testId('revise-hypothesis-hyp_water_deskmate'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '现场查验了歪倒的水壶、地砖水痕和小乌龟湿爪印，没有任何证据支持是同桌撞倒的，不能凭猜测责怪同桌哦！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    gameScene.click(gameScene.testId('revise-hypothesis-hyp_water_turtle_crawl'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '存在真实物证支持！歪倒的小水壶旁连着水痕，绿萝叶下还有小乌龟湿爪印，两条事实串起来啦！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    gameScene.click(gameScene.testId('next-action-act_water_wipe_together'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '做得真稳妥！根据现场物证照顾好植物角，也不冤枉身边的伙伴！ 植物角重新变得干净整洁，小水壶稳稳放回深托盘里，小乌龟安心晒太阳！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );

    // 5. Case 3 从 0 线索起全程不清空 spy：初判/方向/前两热点/Stage 4/5 绝不泄露“扫过桌边/纱帘/扫落”
    const case3Start = speakSpy.mock.calls.length;
    gameScene.click(gameScene.testId('crayon-case-tab-case_block_tower_breeze'));
    for (const hypId of ['hyp_tower_friend_pushed', 'hyp_tower_unknown', 'hyp_tower_breeze_curtain']) {
      gameScene.click(gameScene.testId(`initial-hypothesis-${hypId}`));
    }
    for (const leadId of ['lead_tower_window_blocks', 'lead_tower_curtain', 'lead_tower_thought_unknown']) {
      gameScene.click(gameScene.testId(`investigation-lead-${leadId}`));
    }
    gameScene.click(gameScene.testId('scene-hotspot-hs_tower_open_window'));
    gameScene.click(gameScene.testId('scene-hotspot-hs_tower_fallen_blocks'));
    for (const hypId of ['hyp_tower_friend_pushed', 'hyp_tower_unknown', 'hyp_tower_breeze_curtain']) {
      gameScene.click(gameScene.testId(`revise-hypothesis-${hypId}`));
    }
    for (const actId of ['act_tower_tie_curtain_rebuild', 'act_tower_move_table_inward', 'act_tower_blame_passerby']) {
      gameScene.click(gameScene.testId(`next-action-${actId}`));
      const cardText = JSON.stringify(gameScene.testId('detective-action-consequence'));
      expect(cardText).not.toContain('扫过桌边');
      expect(cardText).not.toContain('继续把桌上的积木扫落');
      expect(cardText).not.toContain('用窗帘扣系好长窗纱');
    }
    for (const utter of allSpokenSince(case3Start)) {
      expect(utter).not.toContain('扫过桌边');
      expect(utter).not.toContain('扫过积木');
      expect(utter).not.toContain('纱帘下摆');
      expect(utter).not.toContain('扫落');
    }

    // 2 步揭示 hs_tower_curtain_brush 后解锁完整支持表达
    gameScene.click(gameScene.testId('scene-hotspot-hs_tower_curtain_brush'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '长窗纱已经拉开啦，再点一次把窗纱扫桌边的物证收进线索册吧！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    gameScene.click(gameScene.testId('scene-hotspot-hs_tower_curtain_brush'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      case3.hotspots[2].spokenText,
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    gameScene.click(gameScene.testId('revise-hypothesis-hyp_tower_friend_pushed'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '现场查验了敞开的木窗、顺风散落的木块和扫过桌边的长窗纱，没有任何证据支持是小伙伴推倒的，不能凭空指责朋友哦！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    expect(speakSpy.mock.calls.at(-1)?.[0]).not.toBe(case3.resolutionSpokenText);

    // 6. 独立场景验证 Case 2 部分子集 {hs_water_turtle_tracks, hs_water_puddle_trail}：Stage 4/5 不宣称未查验水壶且 COMPLETED 仍保留逐条参考徽章
    const keyOnlyScene = track(renderScene(CrayonDetectiveGame, { onExit: vi.fn() }));
    keyOnlyScene.click(keyOnlyScene.testId('crayon-case-tab-case_watering_can_trail'));
    keyOnlyScene.click(keyOnlyScene.testId('scene-hotspot-hs_water_turtle_tracks'));
    keyOnlyScene.click(keyOnlyScene.testId('scene-hotspot-hs_water_turtle_tracks'));
    keyOnlyScene.click(keyOnlyScene.testId('scene-hotspot-hs_water_puddle_trail'));

    const partialStart = speakSpy.mock.calls.length;
    keyOnlyScene.click(keyOnlyScene.testId('revise-hypothesis-hyp_water_deskmate'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '目前已查验到的绿萝叶下湿爪印与现场线索没有任何证据支持是同桌撞倒的；不能凭猜测责怪同桌，再去把剩余现场线索也看全吧！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    expect(speakSpy.mock.calls.at(-1)?.[0]).not.toContain('歪倒的水壶');
    expect(speakSpy.mock.calls.at(-1)?.[0]).not.toContain('只发现');

    keyOnlyScene.click(keyOnlyScene.testId('revise-hypothesis-hyp_water_turtle_crawl'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '存在真实物证支持！绿萝叶下的小乌龟湿爪印与刚查验的现场物证相互印证，支持了这个猜想；再去把最后一条现场线索也补齐吧！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    expect(speakSpy.mock.calls.at(-1)?.[0]).not.toContain('歪倒的小水壶');

    // Stage 5 全三项在 {turtle_tracks, puddle_trail} 下绝不声称“还没查看绿萝叶”或“只发现了小乌龟湿爪印”或“歪倒的水壶”
    for (const actId of ['act_water_wipe_together', 'act_water_tray_guard', 'act_water_blame_peer'] as const) {
      const btn = keyOnlyScene.testId(`next-action-${actId}`);
      const btnText = JSON.stringify(btn);
      expect(btnText).not.toContain('还没查看绿萝叶');
      expect(btnText).not.toContain('只发现了小乌龟湿爪印');
      keyOnlyScene.click(btn);
      const cardText = JSON.stringify(keyOnlyScene.testId('detective-action-consequence'));
      expect(cardText).not.toContain('还没查看绿萝叶');
      expect(cardText).not.toContain('只发现了小乌龟湿爪印');
      expect(cardText).not.toContain('歪倒的水壶');
    }
    for (const utter of allSpokenSince(partialStart)) {
      expect(utter).not.toContain('还没查看绿萝叶');
      expect(utter).not.toContain('只发现了小乌龟湿爪印');
      expect(utter).not.toContain('歪倒的水壶');
      expect(utter).not.toContain('歪倒的小水壶');
    }

    // 在仅查验 2 条 FACT（未查验 hs_water_can_tipped）下完成归类 + 选推荐行动 -> COMPLETED 仍保留逐条【✓ 已亲手查验】与【📖 参考答案 · 尚未亲手观察】
    keyOnlyScene.click(keyOnlyScene.testId('scene-hotspot-hs_water_puddle_trail'));
    keyOnlyScene.click(keyOnlyScene.testId('quick-sort-hs_water_puddle_trail-EYES_OBSERVED'));
    keyOnlyScene.click(keyOnlyScene.testId('next-action-act_water_wipe_together'));
    keyOnlyScene.click(keyOnlyScene.testId('open-detective-synthesis-btn'));
    const partialCompletedText = keyOnlyScene.text();
    expect(partialCompletedText).toContain('【✓ 已亲手查验】');
    expect(partialCompletedText).toContain('【📖 参考答案 · 尚未亲手观察】');

    // 7. 次级主题 0 线索点 investigation-lead 绝不提前剧透未查验发现
    const sportsScene = track(
      renderScene(CrayonDetectiveGame, { initialTheme: 'sports', onExit: vi.fn() })
    );
    sportsScene.click(sportsScene.testId('investigation-lead-lead_sports_bush'));
    expect(speakSpy).toHaveBeenLastCalledWith(
      '已经为你点亮这组调查目标的光圈啦！请直接在场景里点一点闪光的位置亲手查看线索吧。',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );

    // 8. Case 1（DRAWING_SCENARIO）双事实真子集 {hs_curtain, hs_easel} 未查 hs_cat_tracks 时：
    // 全三项 Stage 5 行动必须保持 unverified*；补齐第 3 条 FACT (hs_cat_tracks) 后才切换完整版
    const case1Scene = track(renderScene(CrayonDetectiveGame, { onExit: vi.fn() }));
    case1Scene.click(case1Scene.testId('scene-hotspot-hs_curtain'));
    case1Scene.click(case1Scene.testId('scene-hotspot-hs_curtain'));
    case1Scene.click(case1Scene.testId('quick-sort-hs_curtain-EYES_OBSERVED'));
    case1Scene.click(case1Scene.testId('scene-hotspot-hs_easel'));
    case1Scene.click(case1Scene.testId('quick-sort-hs_easel-EYES_OBSERVED'));

    expect(JSON.stringify(case1Scene.testId('next-action-act_pickup_and_apologize'))).toContain(
      '先不凭猜测怪皮皮，和大家一起把美术角全部线索查清后再决定'
    );
    expect(JSON.stringify(case1Scene.testId('next-action-act_put_pen_box_rule'))).toContain(
      '先整理画架桌面留出稳固笔筒位置，再继续查齐剩余现场线索'
    );
    expect(JSON.stringify(case1Scene.testId('next-action-act_still_blame'))).toContain(
      '还没查齐现场物证，就凭猜测去责怪皮皮'
    );
    case1Scene.click(case1Scene.testId('next-action-act_still_blame'));
    expect(JSON.stringify(case1Scene.testId('detective-action-consequence'))).toContain(
      '现场线索尚未查齐'
    );
    expect(speakSpy).toHaveBeenLastCalledWith(
      '在现场全部线索还没找齐、也没有足够证据支持时就这样行动，容易误会伙伴或错失真相哦，先把线索查齐吧！ 波波熊轻轻提醒大家退后一步，先把场景里其余的现场线索找齐再做决定。',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
    case1Scene.click(case1Scene.testId('next-action-act_pickup_and_apologize'));
    expect(JSON.stringify(case1Scene.testId('detective-action-consequence'))).toContain(
      '先稳住现场也不凭猜测下结论'
    );
    expect(speakSpy).toHaveBeenLastCalledWith(
      '做得真稳妥！先稳住现场也不凭猜测下结论，再去把场景里其余的现场线索全部查齐吧！ 大家先把现场护稳当，波波熊陪着小侦探继续把还没查看过的线索一一找齐。',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );

    // 补齐第 3 条 FACT (hs_cat_tracks) -> 全 3 项解锁完整 verified 版
    case1Scene.click(case1Scene.testId('scene-hotspot-hs_cat_tracks'));
    expect(JSON.stringify(case1Scene.testId('next-action-act_pickup_and_apologize'))).toContain(
      '捡起窗帘下的蜡笔，温和地告诉大家物证支持是小猫拨落的，没有证据支持是皮皮拿的'
    );
    expect(JSON.stringify(case1Scene.testId('next-action-act_put_pen_box_rule'))).toContain(
      '把蜡笔收进稳固的高处笔筒，和大家约定用完立刻放回'
    );
    expect(JSON.stringify(case1Scene.testId('next-action-act_still_blame'))).toContain(
      '不看窗帘下的物证，还是凭猜测大声怪皮皮'
    );
    case1Scene.click(case1Scene.testId('next-action-act_pickup_and_apologize'));
    expect(JSON.stringify(case1Scene.testId('detective-action-consequence'))).toContain(
      '绿色蜡笔给向日葵涂上了饱满的绿叶'
    );
    expect(speakSpy).toHaveBeenLastCalledWith(
      '太棒啦！既说清了有物证支持的解释，也不凭缺乏证据的猜测冤枉伙伴！ 奇奇明白了没有证据支持就不能乱猜皮皮，绿色蜡笔给向日葵涂上了饱满的绿叶，美术角充满欢笑！',
      undefined,
      undefined,
      expect.objectContaining({ speakerId: 'guoguo_squirrel' })
    );
  });

  it('E2. P1-02 全量儿童端 SVG 组件零 <12 逻辑字号 <text>', () => {
    const collectChildTsx = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (['ParentCoach', 'debug', '__tests__'].includes(entry.name)) continue;
          out.push(...collectChildTsx(full));
        } else if (entry.name.endsWith('.tsx')) {
          out.push(full);
        }
      }
      return out;
    };
    const childFiles = collectChildTsx(path.join(ROOT, 'src/components'));
    expect(childFiles.length).toBeGreaterThan(20);
    for (const filePath of childFiles) {
      const txt = fs.readFileSync(filePath, 'utf8');
      const matches = [...txt.matchAll(/<text[^>]*\bfontSize=(?:"|\{\s*)([0-9.]+)/g)];
      for (const m of matches) {
        expect(
          Number(m[1]),
          `${path.relative(ROOT, filePath)} contains <text fontSize=${m[1]}>`
        ).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('F2. ttsManifest 冷启动零静态导入 + manifest.json HTTP500/空对象/畸形项不锁死 + 弱网恢复与竞态取消', async () => {
    const speechSrc = readRel('src/utils/speech.ts');
    const registrySrc = readRel('src/domain/voice/voiceLineRegistry.ts');
    const staticManifestImport = /^import\b[^;]*from\s+['"][^'"]*ttsManifest['"]/m;

    expect(speechSrc).not.toMatch(staticManifestImport);
    expect(registrySrc).not.toMatch(staticManifestImport);
    expect(speechSrc).toContain("import('../data/ttsManifest')");
    expect(speechSrc).toContain('ensurePrebakedManifestLoaded');

    // 验证真实 chunk import 失败后的 /audio/tts/manifest.json (cache: no-store) 回退链：
    // HTTP 500 -> HTTP 200 `{ items: {} }` -> HTTP 200 `{ items: { bad: {} } }` -> 竞态取消 -> 合法 manifest 恢复 prebaked-mp3
    sounds.setMasterMuted(false);
    sounds.setSfxMuted(false);
    speechNarrator.setVoiceEnabled(true);
    speechNarrator.stop();
    speechNarrator.clearPlaybackHistory();

    class FakeAudio {
      public src: string;
      public preload = '';
      public playbackRate = 1;
      public preservesPitch = true;
      public onended: (() => void) | null = null;
      public onerror: (() => void) | null = null;
      public constructor(src = '') {
        this.src = src;
      }
      public load(): void {}
      public async play(): Promise<void> {}
      public pause(): void {}
    }

    const prevWindow =
      typeof globalThis.window === 'object'
        ? (globalThis.window as unknown as Record<string, unknown>)
        : undefined;
    let fetchAttempt = 0;
    const fetchHold: { resolve: ((resp: Response) => void) | null } = { resolve: null };

    try {
      clearPrebakedTtsManifestForTest();
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      // Schema 卫兵反例穷举：涵盖 T-R14R4 四组探针样本、正反键序混合坏清单、两字段半结构及 boundaries/duration/identity 畸形
      const validEntry: PrebakedTtsEntry = {
        id: 'gentle-guide:x',
        normKey: 'x',
        profileId: 'gentle-guide',
        voiceName: 'zh-CN-YunxiNeural',
        audioUrl: '/audio/tts/x.mp3',
        durationMs: 100,
        boundaries: [{ offsetMs: 10, durationMs: 40, text: '好' }],
      };
      const mixedValidFirst = { 'gentle-guide:x': validEntry, bad: {} };
      const mixedInvalidFirst = { bad: {}, 'gentle-guide:x': validEntry };
      const partialTwoFields = {
        'gentle-guide:x': { profileId: 'gentle-guide', audioUrl: '/audio/tts/x.mp3' },
      };

      const invalidManifestProbes: Record<string, unknown> = {
        empty: {},
        onlyBad: { bad: {} },
        tR14R4MixedKeyMismatch: {
          first: {
            id: 'x',
            normKey: 'x',
            profileId: 'gentle-guide',
            voiceName: 'v',
            audioUrl: '/audio/tts/x.mp3',
            durationMs: 100,
            boundaries: [],
          },
          bad: {},
        },
        mixedValidFirst,
        mixedInvalidFirst,
        partialTwoFields,
        wrongKeyPrefix: { 'warm-sister:x': validEntry },
        wrongEntryId: { 'gentle-guide:x': { ...validEntry, id: 'wrong' } },
        zeroDuration: { 'gentle-guide:x': { ...validEntry, durationMs: 0 } },
        badBoundariesType: { 'gentle-guide:x': { ...validEntry, boundaries: 'oops' } },
        badBoundaryItem: {
          'gentle-guide:x': {
            ...validEntry,
            boundaries: [{ offsetMs: -1, durationMs: 20, text: '好' }],
          },
        },
        emptyBoundaryText: {
          'gentle-guide:x': {
            ...validEntry,
            boundaries: [{ offsetMs: 0, durationMs: 20, text: '' }],
          },
        },
      };

      for (const [label, probeManifest] of Object.entries(invalidManifestProbes)) {
        clearPrebakedTtsManifestForTest();
        const accepted = isValidPrebakedTtsManifest(probeManifest);
        expect(accepted, `${label} must be rejected by isValidPrebakedTtsManifest`).toBe(false);
        registerPrebakedTtsManifest(
          probeManifest as Parameters<typeof registerPrebakedTtsManifest>[0]
        );
        expect(
          hasPrebakedTtsManifestLoaded(),
          `${label} must keep hasPrebakedTtsManifestLoaded() === false`
        ).toBe(false);
      }

      // 合法清单可正常注册，且深冻结不可变快照隔离原对象篡改、拒绝原地改写、并在全局替换/删除后双向失效且可恢复
      clearPrebakedTtsManifestForTest();
      const sourceManifest: Record<string, PrebakedTtsEntry> = {
        'gentle-guide:x': {
          ...validEntry,
          boundaries: validEntry.boundaries.map((b) => ({ ...b })),
        },
      };
      expect(isValidPrebakedTtsManifest(sourceManifest)).toBe(true);
      registerPrebakedTtsManifest(sourceManifest);
      expect(hasPrebakedTtsManifestLoaded()).toBe(true);

      // (1) 原引用后续被原地篡改（增补坏项/负时长/负边界），绝不污染已注册深冻结快照
      (sourceManifest as Record<string, unknown>).bad = {};
      sourceManifest['gentle-guide:x'].durationMs = -1;
      sourceManifest['gentle-guide:x'].boundaries[0].offsetMs = -99;
      sourceManifest['gentle-guide:x'].boundaries.push({ offsetMs: 1, durationMs: 1, text: 'x' });
      expect(isValidPrebakedTtsManifest(sourceManifest)).toBe(false);
      expect(hasPrebakedTtsManifestLoaded()).toBe(true);
      const frozenSnap = getPrebakedTtsManifest();
      expect(isValidPrebakedTtsManifest(frozenSnap)).toBe(true);
      expect('bad' in frozenSnap).toBe(false);
      expect(frozenSnap['gentle-guide:x'].durationMs).toBe(100);
      expect(frozenSnap['gentle-guide:x'].boundaries).toHaveLength(1);
      expect(frozenSnap['gentle-guide:x'].boundaries[0].offsetMs).toBe(10);

      // (2) 注册后返回与全局持有的快照自身各层级完全深冻结，拒绝 getter/全局原地篡改
      expect(Object.isFrozen(frozenSnap)).toBe(true);
      expect(Object.isFrozen(frozenSnap['gentle-guide:x'])).toBe(true);
      expect(Object.isFrozen(frozenSnap['gentle-guide:x'].boundaries)).toBe(true);
      expect(Object.isFrozen(frozenSnap['gentle-guide:x'].boundaries[0])).toBe(true);
      expect(() => {
        (getPrebakedTtsManifest() as Record<string, unknown>).bad = {};
      }).toThrow(TypeError);
      expect(() => {
        (getPrebakedTtsManifest()['gentle-guide:x'] as { durationMs: number }).durationMs = -1;
      }).toThrow(TypeError);
      expect(() => {
        (getPrebakedTtsManifest()['gentle-guide:x'].boundaries[0] as { offsetMs: number }).offsetMs = -1;
      }).toThrow(TypeError);
      expect(getPrebakedTtsManifest()['gentle-guide:x'].durationMs).toBe(100);
      expect(hasPrebakedTtsManifestLoaded()).toBe(true);

      vi.stubGlobal('window', {
        ...(prevWindow ?? {}),
        Audio: FakeAudio,
        setInterval: globalThis.setInterval.bind(globalThis),
        clearInterval: globalThis.clearInterval.bind(globalThis),
      });

      // (3) 先调用 getPrebakedTtsManifest() 核对全局句柄被替换/删除时立即双向失效，再验证 ensurePrebakedManifestLoaded() 真实重拉恢复
      let recoveryFetchCount = 0;
      speechNarrator.setChunkImporterForTest(() => Promise.reject(new Error('Simulated chunk failure')));
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          recoveryFetchCount += 1;
          return new Response(JSON.stringify({ items: PREBAKED_TTS_BY_PROFILE_KEY }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        })
      );
      (globalThis as Record<string, unknown>).__QY_PREBAKED_TTS_BY_PROFILE__ = {
        'gentle-guide:x': validEntry,
        bad: {},
      };
      expect(getPrebakedTtsManifest()).toEqual({});
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);
      await speechNarrator.ensurePrebakedManifestLoaded();
      expect(recoveryFetchCount).toBe(1);
      expect(hasPrebakedTtsManifestLoaded()).toBe(true);

      // 删除全局句柄后 getter 与 hasLoaded 同步失效
      delete (globalThis as Record<string, unknown>).__QY_PREBAKED_TTS_BY_PROFILE__;
      expect(getPrebakedTtsManifest()).toEqual({});
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      clearPrebakedTtsManifestForTest();
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      // 当 dynamic import() 正常 resolve 但携带混合坏清单时，亦必须回退 fetch('/audio/tts/manifest.json')
      speechNarrator.setChunkImporterForTest(() =>
        Promise.resolve({
          PREBAKED_TTS_BY_PROFILE_KEY: mixedValidFirst as unknown as typeof PREBAKED_TTS_BY_PROFILE_KEY,
        })
      );

      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          fetchAttempt += 1;
          expect(String(input)).toContain('/audio/tts/manifest.json');
          expect(init?.cache).toBe('no-store');
          if (fetchAttempt === 1) {
            return new Response('Internal Error', { status: 500 });
          }
          if (fetchAttempt === 2) {
            return new Response(JSON.stringify({ items: {} }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (fetchAttempt === 3) {
            return new Response(JSON.stringify({ items: mixedValidFirst }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (fetchAttempt === 4) {
            return new Response(JSON.stringify({ items: partialTwoFields }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          if (fetchAttempt === 5) {
            return new Promise<Response>((resolve) => {
              fetchHold.resolve = resolve;
            });
          }
          return new Response(JSON.stringify({ items: PREBAKED_TTS_BY_PROFILE_KEY }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        })
      );

      // 第 1 次 HTTP 500：不注册空清单、不锁死重试
      await speechNarrator.ensurePrebakedManifestLoaded();
      expect(fetchAttempt).toBe(1);
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      // 第 2 次 HTTP 200 `{ items: {} }`：被 schema 卫兵拒收，不假阴性锁死
      await speechNarrator.ensurePrebakedManifestLoaded();
      expect(fetchAttempt).toBe(2);
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      // 第 3 次 HTTP 200 `{ items: mixedValidFirst }`：首项合法后项坏清单被整份拒收，依然不锁死
      await speechNarrator.ensurePrebakedManifestLoaded();
      expect(fetchAttempt).toBe(3);
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);

      // 第 4 次 HTTP 200 `{ items: partialTwoFields }`：缺必需字段的两字段半结构样本被整份拒收
      await speechNarrator.ensurePrebakedManifestLoaded();
      expect(fetchAttempt).toBe(4);
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);
      expect(speechNarrator.findPrebakedEntry('太棒了', 'playful-buddy')).toBeNull();

      // 第 5 次切换为 chunk failure 并触发语音 A（manifest fetch 悬停期间）取消旧 session：迟到响应不得抢播 staleText
      speechNarrator.setChunkImporterForTest(() =>
        Promise.reject(new Error('Simulated chunk import failure'))
      );
      const staleText = '你好呀！我是果果。我是小松鼠果果，有什么开心或者纠结的小事，都可以跟我说说。';
      const newerText = '这里是情绪天气站。站在山顶吹着微风，看看头顶的天空，也抱抱自己身体里正在流动的感觉。';
      speechNarrator.speak(staleText);
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(fetchAttempt).toBe(5);
      expect(fetchHold.resolve).not.toBeNull();
      const staleSessionId = speechNarrator.getPlaybackSessionId();
      speechNarrator.stop('cancelled');
      expect(speechNarrator.getPlaybackSessionId()).toBeGreaterThan(staleSessionId);
      fetchHold.resolve?.(
        new Response(JSON.stringify({ items: PREBAKED_TTS_BY_PROFILE_KEY }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(speechNarrator.getNarrationSession().playbackStatus).toBe('cancelled');
      expect(speechNarrator.getNarrationSession().text).not.toBe(staleText);

      // 第 6 次清空清单后再次正常发起 speak()：自动走 /audio/tts/manifest.json 恢复并命中 prebaked-mp3
      clearPrebakedTtsManifestForTest();
      expect(hasPrebakedTtsManifestLoaded()).toBe(false);
      speechNarrator.speak(newerText);
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(fetchAttempt).toBe(6);
      expect(hasPrebakedTtsManifestLoaded()).toBe(true);
      expect(speechNarrator.findPrebakedEntry(newerText, 'playful-buddy')).not.toBeNull();
      expect(speechNarrator.getNarrationSession().sourceType).toBe('prebaked-mp3');
      expect(speechNarrator.getNarrationSession().text).toBe(newerText);
    } finally {
      speechNarrator.stop();
      speechNarrator.setChunkImporterForTest(null);
      speechNarrator.setManifestLoaderForTest(null);
      vi.unstubAllGlobals();
      registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    }
  });

  it('G2. Wave 14R/14R2/14R3/14R4 全量 ≥989 注册台词及 10 独立案（11 定义）× 32 子集 4 伙伴 MP3 与全 FACT 诚实契约 100% 覆盖', () => {
    const audit = auditGlobalFourCompanionCoverage();
    expect(audit.totalRegisteredLines).toBeGreaterThanOrEqual(989);
    expect(audit.fullyCoveredLines).toBe(audit.totalRegisteredLines);
    expect(audit.missingEntries).toEqual([]);

    const wave14rEntries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave14r.'));
    expect(wave14rEntries).toHaveLength(17);

    const wave14r2Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave14r2.'));
    expect(wave14r2Entries).toHaveLength(13);

    const wave14r3Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave14r3.'));
    expect(wave14r3Entries).toHaveLength(63);

    const wave14r4Entries = VOICE_LINE_REGISTRY.filter((e) => e.lineId.startsWith('wave14r4.'));
    expect(wave14r4Entries).toHaveLength(118);

    const profiles = [
      'playful-buddy',
      'warm-sister',
      'gentle-guide',
      'starlight-companion',
    ] as const;

    for (const entry of [
      ...wave14rEntries,
      ...wave14r2Entries,
      ...wave14r3Entries,
      ...wave14r4Entries,
    ]) {
      expect(entry.sharedText).toBeTruthy();
      const normKey = normalizeVoiceLookupKey(entry.sharedText!);
      const digests = new Set<string>();
      for (const pid of profiles) {
        const hit = PREBAKED_TTS_BY_PROFILE_KEY[`${pid}:${normKey}`];
        expect(hit, `Missing manifest hit for ${entry.lineId} (${pid})`).toBeDefined();
        const mp3Path = path.join(ROOT, 'public', hit.audioUrl.replace(/^\//, ''));
        expect(fs.existsSync(mp3Path), `Missing MP3 ${mp3Path}`).toBe(true);
        digests.add(crypto.createHash('sha256').update(fs.readFileSync(mp3Path)).digest('hex'));
      }
      expect(digests.size, `${entry.lineId} must have 4 distinct neural voice MP3s`).toBe(4);
    }

    // 穷举全 14 份侦探定义（含 Case 1 双定义镜像，对应正好 13 个独立侦探案 × 32 子集 = 416 独立证据态 + 32 镜像 = 448 态）：
    // 1) 所有 nextActionChoices requiredClueIds 严格等于该案全部 FACT ID 集合，且 5 项 unverified* 字段全量非空
    // 2) 按 relation / findingState 校验未证实/未知态 0“无辜”，绝不反向否定已查证据或泄露未查遮挡物
    // 3) 全量可达台词 + 5 条 earlyMsg + 归类反馈均 100% 命中四伙伴预烘焙 MP3
    registerPrebakedTtsManifest(PREBAKED_TTS_BY_PROFILE_KEY);
    const reachableFixedUtterances = new Set<string>([
      ...CRAYON_DETECTIVE_CASES.map((c) => c.resolutionSpokenText),
      '已重新整理场景，拿起放大镜重新找找吧！',
      '有些事情我们暂时还不知道，这是很正常的！不用急着猜。',
      '太棒了小侦探！我们完成了完整的现场取证与破案闭环。',
      '你打开了侦探参考手册！目前还差一步：亲手查验现场关键物证（需掀开遮挡物并收集至少 2 条相关线索）。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。',
      '你打开了侦探参考手册！目前还差一步：将至少 1 条已获得的线索放进正确的分类盒（区分事实、猜想与未知）。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。',
      '你打开了侦探参考手册！目前还差一步：在「4 · 辨一辨」中依据已发现的物证重新核对判断（或诚实保留“还不知道”）。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。',
      '你打开了侦探参考手册！目前还差一步：在「5 · 试行动」中选择与现有证据相称的建设性行动。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。',
      '你打开了侦探参考手册！目前还差一步：完成关键物证查验、线索归类、判断核对与行动选择。提前看参考不会直接算作独立破案完成哦，随时可以回现场继续探索。',
      '已展开完整参考答案：标着尚未亲手观察的内容只是参考提示，不算小眼睛亲手拍到的现场物证哦！',
    ]);
    const typedScenarios: ThemedDetectiveScenario[] = [
      ...CRAYON_DETECTIVE_CASES.map(
        (c): ThemedDetectiveScenario => ({
          id: c.id,
          caseNumber: c.caseNumber === 1 ? 1 : 2,
          caseBadge: c.caseBadge,
          structureId: StructureId.FACT_VS_INFERENCE,
          themeId: 'drawing',
          themeTitle: '画画',
          sceneTitle: c.sceneTitle,
          auditStatus: 'AUDITED_FROZEN_V1',
          auditorSignOff: 'audit',
          frozenVersion: '1',
          sceneDescription: c.sceneDescription,
          spokenIntro: c.spokenIntro,
          missingItemLabel: c.missingItemLabel,
          requiredKeyClueIds: c.requiredKeyClueIds,
          isInconclusiveCase: Boolean(c.isInconclusiveCase),
          hotspots: c.hotspots,
          sortingBaskets: c.sortingBaskets,
          initialHypotheses: c.initialHypotheses,
          investigationLeads: c.investigationLeads,
          resolutionSummary: c.resolutionSummary,
          nextActionChoices: c.nextActionChoices,
        })
      ),
      ...Object.values(THEMED_SCENARIO_CASES).flat(),
    ];

    expect(typedScenarios).toHaveLength(14);
    const uniqueLogicalCaseIds = new Set(
      typedScenarios.map((sc) =>
        sc.id === 'scenario_detective_drawing_v1' ? 'case_green_crayon_studio' : sc.id
      )
    );
    expect([...uniqueLogicalCaseIds].sort()).toEqual(
      [
        'case_block_tower_breeze',
        'case_green_crayon_studio',
        'case_music_tambourine_bell',
        'case_sandbox_dual_footprints',
        'case_snack_berry_jam_print',
        'case_watering_can_trail',
        'scenario_detective_drawing_v2',
        'scenario_detective_nature_v1',
        'scenario_detective_nature_v2',
        'scenario_detective_puzzle_v1',
        'scenario_detective_puzzle_v2',
        'scenario_detective_sports_v1',
        'scenario_detective_sports_v2',
      ].sort()
    );
    expect(uniqueLogicalCaseIds.size).toBe(13);

    // 验证 Case 1 双定义镜像（case_green_crayon_studio 与 scenario_detective_drawing_v1）全 FACT 与行动 req 严格一致
    const classicCase1 = typedScenarios.find((s) => s.id === 'case_green_crayon_studio')!;
    const themedCase1 = typedScenarios.find((s) => s.id === 'scenario_detective_drawing_v1')!;
    expect(
      classicCase1.hotspots.map((h) => [h.id, h.category]).sort((a, b) => a[0].localeCompare(b[0]))
    ).toEqual(
      themedCase1.hotspots.map((h) => [h.id, h.category]).sort((a, b) => a[0].localeCompare(b[0]))
    );
    expect(classicCase1.nextActionChoices?.map((a) => [a.id, a.requiredClueIds])).toEqual(
      themedCase1.nextActionChoices?.map((a) => [a.id, a.requiredClueIds])
    );

    let evaluatedSubsetStates = 0;
    const partialOnlyLeakTermsByScenario: Record<string, Record<string, string[]>> = {
      case_watering_can_trail: {
        hs_water_turtle_tracks: ['还没查看绿萝叶', '只发现了小乌龟湿爪印'],
        hs_water_puddle_trail: ['只发现了绿萝叶下', '只发现了小乌龟湿爪印', '只查验了绿萝'],
      },
      case_block_tower_breeze: {
        hs_tower_curtain_brush: ['只看到扫过桌边'],
      },
    };

    for (const sc of typedScenarios) {
      const factIds = sc.hotspots.filter((h) => h.category === 'FACT').map((h) => h.id);
      expect(factIds.length, `${sc.id} must have >= 3 FACTs`).toBeGreaterThanOrEqual(3);
      const factIdsSet = new Set(factIds);
      const expectedActionReqIds = sc.isInconclusiveCase
        ? [
            ...factIds,
            ...sc.hotspots.filter((h) => h.category === 'UNKNOWN').map((h) => h.id),
          ]
        : factIds;
      const expectedActionReqSet = new Set(expectedActionReqIds);

      const actions = sc.nextActionChoices ?? [];
      expect(actions.length, `${sc.id} must define >= 2 nextActionChoices`).toBeGreaterThanOrEqual(2);
      for (const a of actions) {
        const req = a.requiredClueIds || [];
        expect(
          req.length,
          `${sc.id}/${a.id} requiredClueIds must match full FACT (+ inconclusive UNKNOWN) count`
        ).toBe(expectedActionReqIds.length);
        expect(
          new Set(req),
          `${sc.id}/${a.id} requiredClueIds must equal full expected clue set`
        ).toEqual(expectedActionReqSet);
        const requiredUnverifiedFields = [
          a.unverifiedLabel,
          a.unverifiedFeedbackText,
          a.unverifiedConsequenceBenefit,
          a.unverifiedConsequenceTradeoff,
          a.unverifiedWorldChangeSummary,
        ];
        for (const fVal of requiredUnverifiedFields) {
          expect(typeof fVal, `${sc.id}/${a.id} missing unverified field`).toBe('string');
          expect(fVal!.trim().length, `${sc.id}/${a.id} empty unverified field`).toBeGreaterThan(0);
          expect(fVal!, `${sc.id}/${a.id} unverified field contains “无辜”`).not.toContain('无辜');
        }
      }

      reachableFixedUtterances.add(sc.spokenIntro);
      if (sc.resolutionSummary) reachableFixedUtterances.add(`太棒了小侦探！${sc.resolutionSummary}`);
      for (const h of sc.hotspots) {
        reachableFixedUtterances.add(h.spokenText);
        if (h.unrevealedPrompt) {
          expect(h.unrevealedPrompt.trim().length).toBeGreaterThan(0);
          expect(h.unrevealedPrompt).not.toContain('无辜');
          reachableFixedUtterances.add(h.unrevealedPrompt);
        }
        for (const basket of ['EYES_OBSERVED', 'MIND_GUESSED', 'STILL_UNKNOWN'] as const) {
          reachableFixedUtterances.add(evaluateCluePlacement(h.category, basket).spokenFeedback);
        }
      }

      const allHotspotIds = sc.hotspots.map((h) => h.id);
      const maskCount = 1 << allHotspotIds.length;
      for (let mask = 0; mask < maskCount; mask++) {
        evaluatedSubsetStates += 1;
        const inspectedSubset = allHotspotIds.filter((_, idx) => (mask & (1 << idx)) !== 0);
        const subset = inspectedSubset.filter((id) => factIdsSet.has(id));
        const hasAllRequired = expectedActionReqIds.every((id) => inspectedSubset.includes(id));

        for (const l of sc.investigationLeads || []) {
          const req = l.targetHotspotIds || [];
          const hasAll = req.length > 0 && req.every((id) => inspectedSubset.includes(id));
          const leadText = hasAll
            ? l.discoverySpokenText
            : l.unverifiedDiscoverySpokenText || l.discoverySpokenText;
          if (!hasAll) {
            expect(leadText, `${sc.id}/${l.id} unverified lead must not leak outcome`).not.toContain(
              '无辜'
            );
          }
          reachableFixedUtterances.add(leadText);
        }

        for (const hyp of sc.initialHypotheses || []) {
          reachableFixedUtterances.add(hyp.feedbackText);
          const ev = evaluateHypothesisAgainstEvidence(
            sc,
            hyp.id,
            sc.isInconclusiveCase ? inspectedSubset : subset
          );
          reachableFixedUtterances.add(ev.spokenFeedback);
          if (
            ev.relation === 'INSUFFICIENT_EVIDENCE' ||
            ev.relation === 'NOT_INVESTIGATED_YET' ||
            ev.findingState === 'INSUFFICIENT_EVIDENCE' ||
            ev.findingState === 'LACK_OF_SUPPORTING_EVIDENCE' ||
            ev.findingState === 'MULTIPLE_PLAUSIBLE_EXPLANATIONS' ||
            ev.findingState === 'INCONCLUSIVE_AFTER_KEY_EVIDENCE' ||
            ev.findingState === 'NOT_INVESTIGATED_YET'
          ) {
            expect(
              ev.spokenFeedback,
              `${sc.id}/${hyp.id} (${ev.relation}/${ev.findingState}) feedback contains “无辜”`
            ).not.toContain('无辜');
            expect(
              ev.badgeLabel,
              `${sc.id}/${hyp.id} (${ev.relation}/${ev.findingState}) badgeLabel contains “无辜”`
            ).not.toContain('无辜');
          }
          for (const [inspectedId, forbiddenPhrases] of Object.entries(
            partialOnlyLeakTermsByScenario[sc.id] || {}
          )) {
            if (subset.includes(inspectedId) && subset.length >= 2) {
              for (const phrase of forbiddenPhrases) {
                expect(
                  ev.spokenFeedback,
                  `${sc.id}/${hyp.id} subset=${subset.join(',')} leaked "${phrase}"`
                ).not.toContain(phrase);
              }
            }
          }
        }

        for (const a of actions) {
          const req = a.requiredClueIds || [];
          const hasAll = req.length === 0 || req.every((id) => inspectedSubset.includes(id));
          expect(hasAll, `${sc.id}/${a.id} partial subset must align with full gate`).toBe(
            hasAllRequired
          );
          const label = hasAll ? a.label : a.unverifiedLabel || a.label;
          const fb = hasAll ? a.feedbackText : a.unverifiedFeedbackText || a.feedbackText;
          const ws = hasAll
            ? a.worldChangeSummary
            : a.unverifiedWorldChangeSummary || a.worldChangeSummary;
          const ben = hasAll
            ? a.consequenceBenefit
            : a.unverifiedConsequenceBenefit || a.consequenceBenefit;
          const trd = hasAll
            ? a.consequenceTradeoff
            : a.unverifiedConsequenceTradeoff || a.consequenceTradeoff;
          const spoken = ws ? `${fb} ${ws}` : fb;
          reachableFixedUtterances.add(spoken);

          const combined = `${label} ${fb} ${ws || ''} ${ben || ''} ${trd || ''}`;
          if (!hasAll) {
            expect(combined, `${sc.id}/${a.id} unverified copy contains “无辜”`).not.toContain('无辜');
            for (const inspectedId of subset) {
              if (inspectedId === 'hs_water_turtle_tracks') {
                expect(combined).not.toContain('还没查看绿萝叶');
              }
              if (inspectedId === 'hs_tower_curtain_brush') {
                expect(combined).not.toContain('再去拉开');
              }
              if (inspectedId === 'hs_cat_tracks') {
                expect(combined).not.toContain('还没看地面脚印');
              }
            }
          }
        }
      }
    }

    expect(evaluatedSubsetStates).toBe(
      typedScenarios.reduce((sum, s) => sum + (1 << s.hotspots.length), 0)
    );
    expect(evaluatedSubsetStates).toBe(448);

    for (const line of reachableFixedUtterances) {
      for (const pid of profiles) {
        const hit = speechNarrator.findPrebakedEntry(line, pid);
        expect(hit, `Missing 4-companion MP3 lookup for (${pid}): ${line}`).not.toBeNull();
      }
    }
  });

  it('H1. ContentAuditRegistry 默认保持 19/19 PASSED 全部开放零退化', () => {
    ContentAuditRegistry.resetToDefault();
    const all = ContentAuditRegistry.getAllRecords();
    expect(all).toHaveLength(19);
    expect(all.every((r) => r.auditStatus === 'PASSED')).toBe(true);
    expect(all.filter((r) => ContentAuditRegistry.canRenderContent(r.contentId))).toHaveLength(19);
  });
});
