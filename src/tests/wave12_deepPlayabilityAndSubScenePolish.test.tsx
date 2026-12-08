import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeatherRecord } from '../types';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import { WeatherStationModal } from '../components/ChildIsland/WeatherStationModal';
import { CalmSpace } from '../components/ChildIsland/CalmSpace';
import { Organic3DBreathingSphere } from '../components/ChildIsland/Organic3DBreathingSphere';
import { StoryGroveModal } from '../components/ChildIsland/StoryGrove/StoryGroveModal';
import { StarlightCabinModal } from '../components/ChildIsland/StarlightCabin/StarlightCabinModal';
import { ThoughtDetectiveLabModal } from '../components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal';
import { CourageHouseModal } from '../components/ChildIsland/CourageHouse/CourageHouseModal';
import { HugSupportEntry } from '../components/ChildIsland/HugSupportEntry';
import { MedalsModal } from '../components/ChildIsland/Medals/MedalsModal';
import { InteractiveGamesHubModal } from '../components/InteractiveGames/InteractiveGamesHubModal';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';

const mocks = vi.hoisted(() => ({
  app: {
    todayWeather: null as WeatherRecord | null,
    starlightTraits: [] as string[],
    completedLeaves: [] as string[],
    childQuotes: {} as Record<string, string>,
    isMuted: false,
    personalization: { companionId: 'guoguo_squirrel' },
    medals: [
      {
        id: 'medal-demo-sun',
        title: '发现不同视角',
        type: 'sun' as const,
        emoji: '☀️',
        category: 'leaves' as const,
        description: '换个位置看看同一个杯子',
        meaning: '懂得站在不同位置看同一件事',
        offscreenAction: '一起看看桌上的水杯',
        unlocked: true,
        unlockedAt: '2026-11-18',
      },
    ],
    saveTodayWeather: vi.fn(),
    addStarlightTrait: vi.fn(),
    removeStarlightTrait: vi.fn(),
    markLeafComplete: vi.fn(),
    requestHug: vi.fn(),
    toggleMute: vi.fn(),
    setChildPlace: vi.fn(),
    unlockMedal: vi.fn(),
  },
  speak: vi.fn(),
  stop: vi.fn(),
  bell: vi.fn(),
  click: vi.fn(),
  bloom: vi.fn(),
  scaleClink: vi.fn(),
  coinFlip: vi.fn(),
  breathe: vi.fn(),
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => mocks.app,
  useOptionalApp: () => mocks.app,
}));

vi.mock('../utils/speech', () => ({
  speechNarrator: {
    speak: mocks.speak,
    stop: mocks.stop,
  },
}));

vi.mock('../utils/sound', () => ({
  sounds: {
    playClick: mocks.click,
    playBell: mocks.bell,
    playWarmBloom: mocks.bloom,
    playKalimbaBloom: mocks.bloom,
    playWarmHug: mocks.bloom,
    playScaleClink: mocks.scaleClink,
    playCoinFlip: mocks.coinFlip,
    playBreathe: mocks.breathe,
  },
}));

const views: Array<{ unmount: () => void }> = [];
function track<T extends { unmount: () => void }>(view: T): T {
  views.push(view);
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.app.todayWeather = null;
  mocks.app.starlightTraits = [];
  mocks.app.completedLeaves = [];
  ContentAuditRegistry.resetToDefault();
});

afterEach(() => {
  views.splice(0).forEach((v) => v.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Wave 12 Deep Sub-Scene Playability & Picture-Book Craft', () => {
  it('1. 天气站内层：拨动黄铜风铃与点击身体五处 SVG 热点双向同步', () => {
    const view = track(
      renderScene(WeatherStationModal, {
        isOpen: true,
        onClose: vi.fn(),
        onGoToCalm: vi.fn(),
      })
    );

    view.click(view.label('看今天头顶的天气'));

    expect(view.testId('weather-wind-chime-svg')).toBeDefined();
    expect(view.testId('weather-body-map-svg')).toBeDefined();

    const chestHotspotBefore = view.testId('weather-body-hotspot-chest');
    expect(chestHotspotBefore.props['aria-pressed']).toBe(false);

    view.click(chestHotspotBefore);

    const chestHotspotAfter = view.testId('weather-body-hotspot-chest');
    expect(chestHotspotAfter.props['aria-pressed']).toBe(true);

    const chestBtn = view.label('身体感觉：胸口堵堵的');
    expect(view.text(chestBtn)).toContain('✓ 胸口堵堵的');
    view.click(chestBtn);
    expect(view.testId('weather-body-hotspot-chest').props['aria-pressed']).toBe(false);
  });

  it('2. 平静角：触摸晶球触发 playBell 与扩散水彩涟漪环，集齐三色河流石呈现温和肯定', () => {
    const sphereView = track(
      renderScene(Organic3DBreathingSphere, {
        phase: 'inhale',
        theme: 'bear',
        isPaused: false,
      })
    );

    const touchEl = sphereView.testId('calm-breathing-sphere-touch');
    (touchEl.props.onPointerDown as (e: unknown) => void)({
      clientX: 100,
      clientY: 100,
      currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }) },
    });
    sphereView.rerender();

    expect(mocks.bell).toHaveBeenCalledTimes(1);
    const rippleRings = sphereView.all(
      (node) =>
        typeof node.props.className === 'string' &&
        (node.props.className as string).includes('qy-water-ripple-ring')
    );
    expect(rippleRings.length).toBeGreaterThanOrEqual(1);

    const calmView = track(
      renderScene(CalmSpace, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );
    calmView.click(
      calmView.all(
        (n) => typeof n.props['aria-label'] === 'string' && (n.props['aria-label'] as string).startsWith('红色物品感知练习')
      )[0]
    );
    calmView.click(
      calmView.all(
        (n) => typeof n.props['aria-label'] === 'string' && (n.props['aria-label'] as string).startsWith('黄色物品感知练习')
      )[0]
    );
    calmView.click(
      calmView.all(
        (n) => typeof n.props['aria-label'] === 'string' && (n.props['aria-label'] as string).startsWith('蓝色物品感知练习')
      )[0]
    );

    expect(calmView.testId('calm-three-pebbles-affirmation')).toBeDefined();
  });

  it('3. 故事林接通 story-cup-pilot 角色真图；星光屋六等分转盘、培养瓶与失败变换全响应', () => {
    vi.spyOn(ContentAuditRegistry, 'canRenderContent').mockReturnValue(true);

    const storyView = track(
      renderScene(StoryGroveModal, {
        isOpen: true,
        onClose: vi.fn(),
        initialLeafId: 'cup-size',
      })
    );
    storyView.click(storyView.testId('story-catalog-leaf-cup-size'));
    const cupSvg = storyView.testId('story-interactive-svg-cup-size');
    expect(cupSvg).toBeDefined();
    const images = storyView.all((n) => n.type === 'image', cupSvg);
    const hrefs = images.map((img) => String(img.props.href || ''));
    expect(hrefs.some((h) => h.includes('tiaotiao_story_squirrel/states/'))).toBe(true);
    expect(hrefs.some((h) => h.includes('pupu_story_elephant/states/'))).toBe(true);

    mocks.app.starlightTraits = ['自己收拾好了小书包', '给难过的小伙伴递了纸巾'];
    const starView = track(
      renderScene(StarlightCabinModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );

    expect(starView.testId('starlight-interactive-wheel')).toBeDefined();
    const wedge2Before = starView.testId('starlight-wheel-wedge-2');
    expect(wedge2Before.props['aria-pressed']).toBe(false);
    starView.click(wedge2Before);
    expect(starView.testId('starlight-wheel-wedge-2').props['aria-pressed']).toBe(true);

    starView.click(starView.label('打开强项花园'));
    expect(starView.testId('starlight-terrarium-jar')).toBeDefined();
    expect(
      starView.all((n) => String(n.props['data-testid'] || '').startsWith('starlight-terrarium-sprout-'))
    ).toHaveLength(2);

    starView.click(starView.label('打开好玩的失败'));
    expect(starView.text(starView.testId('starlight-failure-variant-label'))).toContain('造型 1');
    starView.click(starView.testId('starlight-failure-transform-btn'));
    expect(starView.text(starView.testId('starlight-failure-variant-label'))).toContain('造型 2');
  });

  it('4. 想法侦探社黄铜天平与踏脚石路径、勇气屋可点三层木屋与榫卯拼接全就位', () => {
    const detectiveView = track(
      renderScene(ThoughtDetectiveLabModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );

    detectiveView.click(detectiveView.label('选择工具：小天平'));
    expect(detectiveView.testId('detective-interactive-scale').props['data-scale-tilt']).toBe('balanced');
    detectiveView.click(
      detectiveView.all((n) => typeof n.props.children === 'string' && n.props.children === '把“先表达”放右边')[0]
    );
    expect(detectiveView.testId('detective-interactive-scale').props['data-scale-tilt']).toBe('right');

    detectiveView.click(detectiveView.label('退后一步4台阶'));
    expect(detectiveView.testId('detective-stepping-stones-svg')).toBeDefined();

    const courageView = track(
      renderScene(CourageHouseModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );
    courageView.click(courageView.label('打开信息小房子'));
    const familyFloor = courageView.testId('courage-house-floor-family');
    expect(familyFloor.props['aria-pressed']).toBe(false);
    courageView.click(familyFloor);
    expect(courageView.testId('courage-house-floor-family').props['aria-pressed']).toBe(true);

    courageView.click(courageView.label('打开积木句拼接'));
    expect(courageView.testId('courage-interlocking-blocks-svg')).toBeDefined();

    courageView.click(courageView.label('打开不寄出的信心事抽屉'));
    const stationary = courageView.all(
      (n) => typeof n.props.className === 'string' && (n.props.className as string).includes('qy-paper-stationary')
    )[0];
    expect(stationary).toBeDefined();
  });

  it('5. 抱抱明信片预览、3D 勋章挂载、剧场幕布拦截与 Fail-Closed / 745 语音覆盖零退化', () => {
    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('navigator', {
      onLine: true,
    });

    const hugView = track(renderScene(HugSupportEntry, {}));
    hugView.click(hugView.label('找大人抱抱与想念入口：点击打开求助与想念窗口'));
    hugView.click(hugView.label('入口B：我想告诉 Ta 我想 Ta 了'));
    expect(hugView.testId('hug-async-postcard-preview')).toBeDefined();

    const medalsView = track(
      renderScene(MedalsModal, {
        isOpen: true,
        onClose: vi.fn(),
      })
    );
    expect(medalsView.testId('medal-3d-token-showcase')).toBeDefined();

    const gamesView = track(
      renderScene(InteractiveGamesHubModal, {
        isOpen: true,
        onClose: vi.fn(),
        initialGame: 'detective',
      })
    );
    expect(gamesView.testId('interactive-game-audit-gate-blocked')).toBeUndefined();

    ContentAuditRegistry.hideContent('game_crayon_detective');
    gamesView.rerender();
    expect(gamesView.testId('interactive-game-audit-gate-blocked')).toBeDefined();

    ContentAuditRegistry.resetToDefault();
    const records = ContentAuditRegistry.getAllRecords();
    expect(records).toHaveLength(16);
    expect(records.every((r) => r.auditStatus === 'PASSED')).toBe(true);
    expect(records.filter((r) => ContentAuditRegistry.canRenderContent(r.contentId))).toHaveLength(16);

    const voiceAudit = auditGlobalFourCompanionCoverage();
    expect(voiceAudit.totalRegisteredLines).toBeGreaterThanOrEqual(745);
    expect(voiceAudit.fullyCoveredLines).toBe(voiceAudit.totalRegisteredLines);
    expect(voiceAudit.missingEntries).toHaveLength(0);
  });
});
