import fs from 'node:fs';
import path from 'node:path';
import React, { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScene } from './components/ChildIsland/sceneTestRenderer';
import {
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT,
  renderStorybookPageFooter,
  renderStorybookPageHeader,
  useModalReliability,
} from '../components/common/StorybookPageDeck';
import { HugSupportEntry } from '../components/ChildIsland/HugSupportEntry';
import { ContentAuditRegistry } from '../domain/cognitive/ContentAuditRegistry';
import { auditGlobalFourCompanionCoverage } from '../domain/voice/voiceLineRegistry';

const mocks = vi.hoisted(() => ({
  app: {
    personalization: { companionId: 'guoguo_squirrel' },
    setChildPlace: vi.fn(),
    requestHug: vi.fn(),
  },
  speak: vi.fn(),
  stop: vi.fn(),
  click: vi.fn(),
  bell: vi.fn(),
  createPortalCalls: [] as unknown[],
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
    playWarmHug: vi.fn(),
  },
}));

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode, container: unknown) => {
      mocks.createPortalCalls.push(container);
      return node;
    },
  };
});

const ROOT = path.resolve(process.cwd());

const WAVE13_CHILD_FILES = [
  'src/components/common/StorybookPageDeck.tsx',
  'src/components/Navbar.tsx',
  'src/components/ChildIsland/ChildAudioBar.tsx',
  'src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx',
  'src/components/Audio/VoiceSystemAuditionModal.tsx',
  'src/components/ChildIsland/Medals/MedalsModal.tsx',
  'src/components/ChildIsland/HugSupportEntry.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/components/ChildIsland/CalmCornerModal.tsx',
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/StorybookPresentation.tsx',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
  'src/components/InteractiveGames/FriendAsksHomeGame/FriendAsksHomeGame.tsx',
  'src/components/InteractiveGames/ToyBoatNegotiationGame/ToyBoatNegotiationGame.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
] as const;

const WAVE13_PARENT_FILES = [
  'src/components/ParentCoach/ParentDashboard.tsx',
  'src/components/ParentCoach/WeeklyReportView.tsx',
  'src/components/ParentCoach/CaregiverHugInbox.tsx',
  'src/components/ParentCoach/ParentMedalsWall.tsx',
  'src/components/ParentCoach/ParentingPocketTips.tsx',
  'src/components/ParentCoach/GrowthObservationLog.tsx',
  'src/components/ParentCoach/CognitiveDevelopmentEncyclopedia.tsx',
  'src/components/ParentCoach/CognitiveDimension3DArtifact.tsx',
] as const;

const WAVE13_MODAL_FILES = [
  'src/components/Navbar.tsx',
  'src/components/Audio/VoiceSystemAuditionModal.tsx',
  'src/components/ChildIsland/Personalization/PersonalizationSettingsModal.tsx',
  'src/components/ChildIsland/Medals/MedalsModal.tsx',
  'src/components/ChildIsland/HugSupportEntry.tsx',
  'src/components/ChildIsland/WeatherStationModal.tsx',
  'src/components/ChildIsland/CalmSpace.tsx',
  'src/components/ChildIsland/CalmCornerModal.tsx',
  'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
  'src/components/ChildIsland/StarlightCabin/StarlightCabinModal.tsx',
  'src/components/ChildIsland/ThoughtDetectiveLab/ThoughtDetectiveLabModal.tsx',
  'src/components/ChildIsland/CourageHouse/CourageHouseModal.tsx',
  'src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx',
  'src/components/ChildIsland/DifficultyBreaker/DifficultyBreakerModal.tsx',
  'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
  'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
  'src/components/InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame.tsx',
] as const;

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Wave 13 Paged Storybook, Readability & Modal Reliability Contracts', () => {
  const cleanups: Array<() => void> = [];

  function track<T extends { unmount: () => void }>(scene: T): T {
    cleanups.push(() => scene.unmount());
    return scene;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createPortalCalls.length = 0;
  });

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    vi.unstubAllGlobals();
  });

  it('A1. StorybookPageDeck.tsx 严格仅使用 useState/useRef/useEffect（兼容 sceneTestRenderer）', () => {
    const deckSrc = readRel('src/components/common/StorybookPageDeck.tsx');
    expect(deckSrc).not.toMatch(
      /\b(useCallback|useMemo|useId|useLayoutEffect|useReducer|useSyncExternalStore|useTransition|useDeferredValue)\b/
    );
  });

  it('B1. useModalReliability：打开状态下按 Escape 调用 onClose', () => {
    const listeners: Record<string, Array<(e: { key: string }) => void>> = {};
    vi.stubGlobal('document', {
      activeElement: { tagName: 'BODY' },
      addEventListener: vi.fn((type: string, cb: (e: { key: string }) => void) => {
        (listeners[type] ||= []).push(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: (e: { key: string }) => void) => {
        listeners[type] = (listeners[type] || []).filter((fn) => fn !== cb);
      }),
    });

    const onClose = vi.fn();
    const Harness: React.FC<{ isOpen: boolean; suppress?: boolean; pageKey?: number }> = ({
      isOpen,
      suppress,
      pageKey,
    }) => {
      const scrollRef = useRef<HTMLElement | null>(null);
      useModalReliability({
        isOpen,
        onClose,
        scrollRef,
        suppressEscapeWhenNestedOpen: suppress,
        pageKey,
      });
      return React.createElement('div');
    };

    track(renderScene(Harness, { isOpen: true, suppress: false, pageKey: 0 }));
    expect(listeners.keydown?.length).toBe(1);
    listeners.keydown[0]({ key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
    listeners.keydown[0]({ key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('B2. useModalReliability：suppressEscapeWhenNestedOpen=true 时 Escape 不触发外层关闭', () => {
    const listeners: Record<string, Array<(e: { key: string }) => void>> = {};
    vi.stubGlobal('document', {
      activeElement: { tagName: 'BODY' },
      addEventListener: vi.fn((type: string, cb: (e: { key: string }) => void) => {
        (listeners[type] ||= []).push(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: (e: { key: string }) => void) => {
        listeners[type] = (listeners[type] || []).filter((fn) => fn !== cb);
      }),
    });

    const onClose = vi.fn();
    const Harness: React.FC<{ suppress: boolean }> = ({ suppress }) => {
      useModalReliability({
        isOpen: true,
        onClose,
        suppressEscapeWhenNestedOpen: suppress,
      });
      return React.createElement('div');
    };

    track(renderScene(Harness, { suppress: true }));
    expect(listeners.keydown?.length ?? 0).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('B3. useModalReliability：INPUT/TEXTAREA 聚焦时忽略 Escape；切换 pageKey 自动将 scrollTop 归零', () => {
    const listeners: Record<string, Array<(e: { key: string }) => void>> = {};
    const docStub = {
      activeElement: { tagName: 'INPUT' },
      addEventListener: vi.fn((type: string, cb: (e: { key: string }) => void) => {
        (listeners[type] ||= []).push(cb);
      }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('document', docStub);

    const onClose = vi.fn();
    const fakeScrollNode = { scrollTop: 240 };
    const Harness: React.FC<{ pageKey: number }> = ({ pageKey }) => {
      const scrollRef = useRef<{ scrollTop: number } | null>(fakeScrollNode);
      useModalReliability({
        isOpen: true,
        onClose,
        scrollRef: scrollRef as unknown as React.RefObject<HTMLElement | null>,
        pageKey,
      });
      return React.createElement('div');
    };

    const scene = track(renderScene(Harness, { pageKey: 0 }));
    listeners.keydown[0]({ key: 'Escape' });
    docStub.activeElement.tagName = 'TEXTAREA';
    listeners.keydown[0]({ key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    expect(fakeScrollNode.scrollTop).toBe(0);
    fakeScrollNode.scrollTop = 320;
    scene.rerender({ pageKey: 1 });
    expect(fakeScrollNode.scrollTop).toBe(0);
  });

  it('C1. renderStorybookPageFooter：第 1/3 页呈 3 圆点（1 激活）+ 首页上一页禁用 + 中文化 aria-label', () => {
    const FooterHarness: React.FC<{ pageIndex: number }> = ({ pageIndex }) =>
      renderStorybookPageFooter({
        pageIndex,
        pageCount: 3,
        prevAriaLabel: '上一页 · 故事林',
        nextAriaLabel: '下一页 · 故事林',
        pageDotLabels: ['第 1 页：分', '第 2 页：通', '第 3 页：择'],
      });

    const first = track(renderScene(FooterHarness, { pageIndex: 0 }));
    const dots = first.all(
      (n) => typeof n.props.className === 'string' && n.props.className.includes('qy-page-dot')
    );
    const activeDots = first.all(
      (n) => typeof n.props.className === 'string' && n.props.className.includes('qy-page-dot-active')
    );
    expect(dots).toHaveLength(3);
    expect(activeDots).toHaveLength(1);
    expect(dots[0].props['aria-label']).toBe('第 1 页：分');
    expect(first.label('上一页 · 故事林').props.disabled).toBe(true);
    expect(first.label('下一页 · 故事林').props.disabled).toBe(false);

    first.rerender({ pageIndex: 2 });
    expect(first.label('上一页 · 故事林').props.disabled).toBe(false);
    expect(first.label('下一页 · 故事林').props.disabled).toBe(true);
  });

  it('C2. renderStorybookPageHeader：bad cameo 图片触发一次性 fallback_portrait_calm.webp 且不二次循环', () => {
    const HeaderHarness: React.FC = () =>
      renderStorybookPageHeader({
        titleJSX: '故事林',
        cameoSrc: '/missing-cameo.webp',
        cameoAlt: '果果头像',
      });
    const scene = track(renderScene(HeaderHarness, {}));
    const imgEl = scene.all((n) => n.type === 'img')[0];
    expect(imgEl).toBeDefined();

    const target = {
      src: '/missing-cameo.webp',
      alt: '果果头像',
      dataset: {} as Record<string, string>,
    };
    (imgEl.props.onError as (e: { currentTarget: typeof target }) => void)({ currentTarget: target });
    expect(target.dataset.fallbackApplied).toBe('true');
    expect(target.src).toBe(DEFAULT_STORYBOOK_FALLBACK_PORTRAIT);

    target.src = '/custom-after-fallback.webp';
    (imgEl.props.onError as (e: { currentTarget: typeof target }) => void)({ currentTarget: target });
    expect(target.src).toBe('/custom-after-fallback.webp');
  });

  it('C3. renderStorybookPageHeader 关闭回调与 renderStorybookPageFooter 翻页回调触发准确', () => {
    const onCloseRequest = vi.fn();
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const CombinedHarness: React.FC = () =>
      React.createElement(
        'div',
        null,
        renderStorybookPageHeader({
          titleJSX: '星光小屋',
          subtitleJSX: '第 2 页 · 强项花园',
          onCloseRequest,
          closeAriaLabel: '关闭星光小屋',
        }),
        renderStorybookPageFooter({
          pageIndex: 1,
          pageCount: 3,
          onPrev,
          onNext,
          prevAriaLabel: '上一页 · 星光小屋',
          nextAriaLabel: '下一页 · 星光小屋',
        })
      );

    const scene = track(renderScene(CombinedHarness, {}));
    expect(scene.text()).toContain('第 2 页 · 强项花园');
    scene.click(scene.label('关闭星光小屋'));
    scene.click(scene.label('上一页 · 星光小屋'));
    scene.click(scene.label('下一页 · 星光小屋'));
    expect(onCloseRequest).toHaveBeenCalledTimes(1);
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('D1. 儿童端 22 份 Wave 13 文件清零 text-[9px]/text-[10px]/text-[11px] 过小字号', () => {
    for (const rel of WAVE13_CHILD_FILES) {
      const content = readRel(rel);
      expect(content, `${rel} contains sub-12px font class`).not.toMatch(/text-\[(9|10|11)px\]/);
    }
  });

  it('D2. 家长教练端 8 份展示组件清零 text-[9px]/text-[10px]/text-[11px] 过小字号', () => {
    for (const rel of WAVE13_PARENT_FILES) {
      const content = readRel(rel);
      expect(content, `${rel} contains sub-12px font class`).not.toMatch(/text-\[(9|10|11)px\]/);
    }
  });

  it('E1. 全站 17 份 Wave 13 弹窗组件均完整挂载 role="dialog" 与 aria-modal="true"', () => {
    for (const rel of WAVE13_MODAL_FILES) {
      const content = readRel(rel);
      expect(content, `${rel} missing role="dialog"`).toContain('role="dialog"');
      expect(content, `${rel} missing aria-modal="true"`).toContain('aria-modal="true"');
    }
  });

  it('E2. 弹窗具备 Escape 关闭可靠性防护且 src/index.css 含 Wave 13 翻页样式与减动效守卫', () => {
    const reliabilityOwners = [
      'src/components/ChildIsland/StoryGrove/StoryGroveModal.tsx',
      'src/components/InteractiveGames/InteractiveGamesHubModal.tsx',
      'src/components/InteractiveGames/TransferLab/TransferScenariosModal.tsx',
    ];
    for (const rel of reliabilityOwners) {
      const content = readRel(rel);
      expect(content, `${rel} missing useModalReliability`).toContain('useModalReliability');
    }
    const indexCss = readRel('src/index.css');
    for (const token of ['.qy-book-spread', '.qy-page-dot', '.qy-page-dot-active', '.qy-reading-lead', '.qy-page-turn-btn', 'prefers-reduced-motion']) {
      expect(indexCss, `src/index.css missing ${token}`).toContain(token);
    }
  });

  it('F1. 儿童端 22 份 Wave 13 文件清零遗留刺眼亮白/亮彩类且双家桥零裸水獭 emoji', () => {
    const legacyBgPattern =
      /bg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+)/;
    for (const rel of WAVE13_CHILD_FILES) {
      const content = readRel(rel);
      expect(content, `${rel} contains legacy bright Tailwind bg-*`).not.toMatch(legacyBgPattern);
    }
    expect(readRel('src/components/ChildIsland/TwoHomesBridge/TwoHomesBridgeModal.tsx')).not.toContain('🦦');
  });

  it('F2. 家长教练端 8 份展示组件彻底清零遗留亮白/亮彩 Tailwind 类（且不触碰 ContentAuditConsole）', () => {
    const legacyBgPattern =
      /bg-(white|indigo-\d+|amber-\d+|teal-\d+|yellow-\d+|pink-\d+|rose-\d+|emerald-\d+|sky-\d+|slate-\d+|blue-\d+|orange-\d+|purple-\d+)/;
    for (const rel of WAVE13_PARENT_FILES) {
      const content = readRel(rel);
      expect(content, `${rel} contains legacy bright Tailwind bg-*`).not.toMatch(legacyBgPattern);
    }
  });

  it('G1. 四伙伴 745/745 语音包零缺口守恒', () => {
    const voiceAudit = auditGlobalFourCompanionCoverage();
    expect(voiceAudit.totalRegisteredLines).toBeGreaterThanOrEqual(745);
    expect(voiceAudit.fullyCoveredLines).toBe(voiceAudit.totalRegisteredLines);
    expect(voiceAudit.missingEntries).toHaveLength(0);
  });

  it('H1. ContentAuditRegistry 默认保持 16/16 PASSED 全量开放并支持家长按需隐藏', () => {
    ContentAuditRegistry.resetToDefault();
    const records = ContentAuditRegistry.getAllRecords();
    expect(records).toHaveLength(16);
    expect(records.every((r) => r.auditStatus === 'PASSED')).toBe(true);
    expect(records.filter((r) => ContentAuditRegistry.canRenderContent(r.contentId))).toHaveLength(16);
  });

  it('I1. qy-top-modal-portal-host 单例查找与复用契约（多组件并发开启始终 <= 1 个宿主）', () => {
    const bodyChildren: Array<{ id: string }> = [];
    const createdHost = { id: '' };
    const createElement = vi.fn(() => createdHost);
    const getElementById = vi.fn((id: string) => bodyChildren.find((n) => n.id === id) || null);
    const insertBefore = vi.fn((node: { id: string }) => {
      if (!bodyChildren.includes(node)) {
        bodyChildren.unshift(node);
      }
      return node;
    });

    vi.stubGlobal('window', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('document', {
      activeElement: { tagName: 'BODY' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      getElementById,
      createElement,
      body: {
        nodeType: 1,
        get firstChild() {
          return bodyChildren[0] || null;
        },
        insertBefore,
      },
    });

    const hugOne = track(renderScene(HugSupportEntry, {}));
    hugOne.click(hugOne.label('找大人抱抱与想念入口：点击打开求助与想念窗口'));

    const hugTwo = track(renderScene(HugSupportEntry, {}));
    hugTwo.click(hugTwo.label('找大人抱抱与想念入口：点击打开求助与想念窗口'));

    expect(createElement).toHaveBeenCalledTimes(1);
    expect(insertBefore).toHaveBeenCalledTimes(1);
    expect(bodyChildren.filter((n) => n.id === 'qy-top-modal-portal-host')).toHaveLength(1);
    expect(mocks.createPortalCalls.length).toBeGreaterThanOrEqual(2);
    expect(mocks.createPortalCalls.every((c) => c === createdHost)).toBe(true);
  });
});
