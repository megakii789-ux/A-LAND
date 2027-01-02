import React, { useEffect, useRef, useState } from 'react';
import { Map, LayoutGrid, Sparkles, Volume2, ArrowRight, X } from 'lucide-react';
import { sounds } from '../utils/sound';
import { speechNarrator, type CompanionVoiceId } from '../utils/speech';
import { useOptionalApp } from '../context/AppContext';
import { LANDMARK_PINYIN_LEXICON } from '../domain/language/pinyinLexicon';
import { CompanionActorV2 } from './CompanionActorV2';
import { companionAvatarUrl } from './AlandVisualAssets';
import {
  LivingStorybookStageOverlay,
  type StorybookSceneTheme,
} from './LivingStorybookStageOverlay';
import { Interactive3DCard } from '../components/common/Interactive3DCard';
import { useReducedMotionFlag } from '../components/common/StorybookStageShell';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../utils/scrollInteractionGuard';

export type ChildPlace =
  | 'weather'
  | 'calm'
  | 'story'
  | 'detective'
  | 'courage'
  | 'bridge'
  | 'breaker'
  | 'starlight';

export interface IslandLandmarkSpecV2 {
  id: ChildPlace;
  title: string;
  pinyin: string;
  subtitle: string;
  voicePrompt: string;
  badgeText: string;
  zoneLabel: string;
  propIcon: string;
  accentClass: string;
  pinBgClass: string;
  themeColor: string;
  glowColor: string;
  overlayTheme: StorybookSceneTheme;
  /** Dedicated 16:9 bespoke 2.5D scene illustration for this landmark */
  sceneImage: string;
  /** Desktop 16:9 (island_map_desktop_16_9.webp) landmark percentage coordinates */
  desktopX: number;
  desktopY: number;
  /** Mobile 3:4 (island_map_mobile_3_4.webp) landmark percentage coordinates */
  mobileX: number;
  mobileY: number;
}

export const V2_ISLAND_LANDMARKS: readonly IslandLandmarkSpecV2[] = [
  {
    id: 'weather',
    pinyin: LANDMARK_PINYIN_LEXICON.weather.pinyin,
    title: '情绪天气站',
    subtitle: '登上云巅琉璃观象台，转动黄铜晴雨仪，看看今天心里的天气光球',
    voicePrompt: '挑选今天头顶的天气。晴、阴、雨、雷、雾，或者不想选，都可以。',
    badgeText: '感知情绪',
    zoneLabel: '云巅琉璃观象台',
    propIcon: '⛅',
    accentClass: 'from-sky-50 to-amber-50 border-sky-400 text-sky-950',
    pinBgClass: 'border-sky-400 text-amber-950',
    themeColor: '#0284C7',
    glowColor: 'rgba(14, 165, 233, 0.45)',
    overlayTheme: 'weather_observatory',
    sceneImage: '/visual-v2/scene-stage/scene_weather_station.webp',
    desktopX: 83,
    desktopY: 31,
    mobileX: 46,
    mobileY: 19,
  },
  {
    id: 'starlight',
    pinyin: LANDMARK_PINYIN_LEXICON.starlight.pinyin,
    title: '星光木屋',
    subtitle: '在树顶星光阁楼点亮许愿瓶，收集闪闪发光的星光脚印与强项嫩芽',
    voicePrompt: '欢迎来到星光木屋，看看今天有哪些温暖的小星光吧。',
    badgeText: '温暖回顾',
    zoneLabel: '树顶星灯阁楼',
    propIcon: '🏮',
    accentClass: 'from-amber-50 to-orange-50 border-amber-400 text-amber-950',
    pinBgClass: 'border-amber-400 text-amber-950',
    themeColor: '#D97706',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    overlayTheme: 'starlight_loft',
    sceneImage: '/visual-v2/scene-stage/scene_starlight_cabin.webp',
    desktopX: 50,
    desktopY: 27,
    mobileX: 25,
    mobileY: 33,
  },
  {
    id: 'detective',
    pinyin: LANDMARK_PINYIN_LEXICON.detective.pinyin,
    title: '念头侦探社',
    subtitle: '在橡木望远镜阁楼里拿起放大镜，找一找事实和猜测有什么不同',
    voicePrompt: '欢迎来到念头侦探社，我们一起找找看哪些是真的线索。',
    badgeText: '找证据',
    zoneLabel: '黄铜望远镜阁楼',
    propIcon: '🔭',
    accentClass: 'from-amber-50 to-yellow-50 border-amber-500 text-amber-950',
    pinBgClass: 'border-amber-500 text-amber-950',
    themeColor: '#B45309',
    glowColor: 'rgba(217, 119, 6, 0.48)',
    overlayTheme: 'detective_telescope',
    sceneImage: '/visual-v2/scene-stage/scene_thought_detective.webp',
    desktopX: 17,
    desktopY: 35,
    mobileX: 73,
    mobileY: 53,
  },
  {
    id: 'bridge',
    pinyin: LANDMARK_PINYIN_LEXICON.bridge.pinyin,
    title: '双向小桥',
    subtitle: '走过鲜花环绕的溪流拱桥，聊聊去长辈家或另一边小住的心情，安心打包小背包',
    voicePrompt: '欢迎来到双向小桥，出门小住还是想念家人，都可以先停下来听听心里的声音。',
    badgeText: '安心连接',
    zoneLabel: '溪流双岸花桥',
    propIcon: '⛵',
    accentClass: 'from-indigo-50 to-amber-50 border-indigo-400 text-indigo-950',
    pinBgClass: 'border-indigo-400 text-amber-950',
    themeColor: '#6366F1',
    glowColor: 'rgba(99, 102, 241, 0.45)',
    overlayTheme: 'empathy_bridge',
    sceneImage: '/visual-v2/scene-stage/scene_two_homes_bridge.webp',
    desktopX: 50,
    desktopY: 52,
    mobileX: 44,
    mobileY: 47,
  },
  {
    id: 'story',
    pinyin: LANDMARK_PINYIN_LEXICON.story.pinyin,
    title: '故事林',
    subtitle: '走进金叶古树洞书屋，坐在高低木凳上看《一只杯子》，换个角度想一想',
    voicePrompt: '欢迎来到故事林，看看小动物们遇到了什么有趣的事吧。',
    badgeText: '多角度思考',
    zoneLabel: '金叶古树书屋',
    propIcon: '📖',
    accentClass: 'from-emerald-50 to-amber-50 border-emerald-400 text-emerald-950',
    pinBgClass: 'border-emerald-400 text-amber-950',
    themeColor: '#059669',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    overlayTheme: 'story_grove',
    sceneImage: '/visual-v2/scene-stage/scene_story_grove.webp',
    desktopX: 83,
    desktopY: 54,
    mobileX: 66,
    mobileY: 36,
  },
  {
    id: 'courage',
    pinyin: LANDMARK_PINYIN_LEXICON.courage.pinyin,
    title: '勇气小屋',
    subtitle: '在玫瑰彩窗木屋里拼好三块发光积木，把感受和需要变成温和清楚的话',
    voicePrompt: '欢迎来到勇气小屋，把你想说的话轻轻拼出来吧。',
    badgeText: '温和表达',
    zoneLabel: '玫瑰彩窗木屋',
    propIcon: '🛡️',
    accentClass: 'from-rose-50 to-amber-50 border-rose-400 text-rose-950',
    pinBgClass: 'border-rose-400 text-amber-950',
    themeColor: '#E11D48',
    glowColor: 'rgba(244, 63, 94, 0.45)',
    overlayTheme: 'courage_house',
    sceneImage: '/visual-v2/scene-stage/scene_courage_house.webp',
    desktopX: 18,
    desktopY: 59,
    mobileX: 27,
    mobileY: 61,
  },
  {
    id: 'breaker',
    pinyin: LANDMARK_PINYIN_LEXICON.breaker.pinyin,
    title: '大困难拆解台',
    subtitle: '在溪畔水车木工坊拿起小木槌，把吓人的大石头拆成三块发光踏脚石',
    voicePrompt: '欢迎来到大困难拆解台，大事情可以先做最小的一步。',
    badgeText: '拆小步',
    zoneLabel: '溪畔水车工坊',
    propIcon: '🔨',
    accentClass: 'from-orange-50 to-amber-50 border-orange-400 text-orange-950',
    pinBgClass: 'border-orange-400 text-amber-950',
    themeColor: '#EA580C',
    glowColor: 'rgba(249, 115, 22, 0.45)',
    overlayTheme: 'difficulty_breaker',
    sceneImage: '/visual-v2/scene-stage/scene_difficulty_breaker.webp',
    desktopX: 50,
    desktopY: 75,
    mobileX: 31,
    mobileY: 75,
  },
  {
    id: 'calm',
    pinyin: LANDMARK_PINYIN_LEXICON.calm.pinyin,
    title: '绿草平静角',
    subtitle: '坐在垂柳凉亭的软垫上，跟着荷花池上的暖光呼吸球慢慢吸气呼气',
    voicePrompt: '来到绿草平静角，跟着呼吸球慢慢吸气、慢慢呼气。',
    badgeText: '随时休息',
    zoneLabel: '垂柳荷池凉亭',
    propIcon: '🌿',
    accentClass: 'from-teal-50 to-amber-50 border-teal-400 text-teal-950',
    pinBgClass: 'border-teal-400 text-amber-950',
    themeColor: '#0D9488',
    glowColor: 'rgba(20, 184, 166, 0.45)',
    overlayTheme: 'calm_pond',
    sceneImage: '/visual-v2/scene-stage/scene_calm_corner.webp',
    desktopX: 83,
    desktopY: 76,
    mobileX: 73,
    mobileY: 75,
  },
] as const;

export interface IslandMapV2Props {
  onSelectPlace?: (place: ChildPlace) => void;
  onOpenBreaker?: () => void;
  defaultNavMode?: 'map' | 'cards';
  className?: string;
}

/**
 * IslandMapV2 — Stage 12.0 2.5D 互动绘本岛屿全景舞台 + 互斥地点卡片画廊
 * 严格保持：
 * 1. 儿童安全触控热区（核心切换/卡片按钮 >= 56×56 CSS px，地标木牌 >= 48/56px）；
 * 2. 移动端 360px 零横向溢出、零遮挡；
 * 3. 与 Wave 1–8 ADR 协议及 E2E 选择器完全兼容。
 */
export const IslandMapV2: React.FC<IslandMapV2Props> = ({
  onSelectPlace,
  onOpenBreaker,
  defaultNavMode = 'map',
  className = '',
}) => {
  const app = useOptionalApp();
  const reducedMotion = useReducedMotionFlag();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [navMode, setNavMode] = useState<'map' | 'cards'>(defaultNavMode);
  const [activeClueText, setActiveClueText] = useState<string>(
    '点海岛上的童话木屋或天上云朵彩蛋直接互动；点小喇叭听伙伴温暖伴读'
  );
  const [parallaxOffset, setParallaxOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stageTilt, setStageTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [specular, setSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });
  const [showNextSuggestion, setShowNextSuggestion] = useState(true);
  const [narratorCompanionId, setNarratorCompanionId] = useState<CompanionVoiceId>(() =>
    speechNarrator.getCommittedCompanionId()
  );
  const [isLandscapeCompact, setIsLandscapeCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );
  const [isSpatialStage, setIsSpatialStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 && window.innerHeight > 520 : true
  );
  const [isDesktopStage, setIsDesktopStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 && window.innerHeight > 520 : true
  );

  const activeCompanionId = app?.personalization.companionId || narratorCompanionId;
  const activeWeatherPrimary = app?.todayWeather?.primary;
  const weatherLabelMap: Record<string, string> = {
    sunny: '☀️ 晴天暖阳',
    cloudy: '⛅ 多云微风',
    rainy: '🌧️ 细雨滴答',
    stormy: '⛈️ 雷雨阵风',
    foggy: '🌫️ 晨雾蒙蒙',
  };
  const weatherTintClass =
    activeWeatherPrimary === 'sunny'
      ? 'qy-sky-tint-sunny'
      : activeWeatherPrimary === 'cloudy'
      ? 'qy-sky-tint-cloudy'
      : activeWeatherPrimary === 'rainy'
      ? 'qy-sky-tint-rainy'
      : activeWeatherPrimary === 'stormy'
      ? 'qy-sky-tint-stormy'
      : activeWeatherPrimary === 'foggy'
      ? 'qy-sky-tint-foggy'
      : '';
  const hasFootprint = (landmarkId: IslandLandmarkSpecV2['id']) => {
    if (landmarkId === 'weather') return Boolean(app?.todayWeather);
    if (landmarkId === 'story') return (app?.completedLeaves?.length ?? 0) > 0;
    if (landmarkId === 'courage') return (app?.completedLeaves?.includes('friend-home') ?? false);
    if (landmarkId === 'starlight') return (app?.starlightTraits?.length ?? 0) > 0;
    return false;
  };

  useEffect(() => {
    const unsub = speechNarrator.subscribe(() => {
      setNarratorCompanionId(speechNarrator.getCommittedCompanionId());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const compactLandscape = window.innerHeight <= 520;
      setIsLandscapeCompact(compactLandscape);
      setIsSpatialStage(window.innerWidth >= 768 && !compactLandscape);
      setIsDesktopStage(window.innerWidth >= 1024 && !compactLandscape);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const resetStageFromPointer = () => {
    setStageTilt({ x: 0, y: 0 });
    setParallaxOffset({ x: 0, y: 0 });
    setSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    if (reducedMotion) {
      resetStageFromPointer();
    }
  }, [reducedMotion]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetStageFromPointer();
    });
  }, []);

  const handleEnterPlace = (lm: IslandLandmarkSpecV2) => {
    sounds.playWoodLatch?.();
    setActiveClueText(`✨ 正在前往「${lm.title}」：${lm.subtitle}`);
    if (lm.id === 'breaker' && onOpenBreaker) {
      onOpenBreaker();
    } else {
      onSelectPlace?.(lm.id);
    }
  };

  const handleSpeakLandmark = (e: React.MouseEvent, lm: IslandLandmarkSpecV2) => {
    e.stopPropagation();
    sounds.playClick();
    setActiveClueText(`🔊 ${lm.title}：${lm.voicePrompt}`);
    speechNarrator.speak(lm.voicePrompt, undefined, undefined, {
      speakerId: activeCompanionId,
      sceneId: 'island_landmarks',
    });
  };

  const updateStageFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !stageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetStageFromPointer();
      }
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('svg, button, input, a, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setStageTilt({
      x: Number((-ny * 3.8).toFixed(3)) || 0,
      y: Number((nx * 3.8).toFixed(3)) || 0,
    });
    if (isSpatialStage) {
      setParallaxOffset({ x: nx * -5, y: ny * -3.5 });
    }
    setSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  return (
    <section
      data-testid="v2-island-navigation-section"
      data-nav-mode={navMode}
      aria-label="晴雨小岛八大探索地点导航"
      className={`w-full space-y-1.5 sm:space-y-3.5 ${className}`}
    >
      {/* 顶部唯一绘本木框模式切换栏（地图模式 vs 卡片模式严格互斥，role="tablist" 按钮均 >= 56px） */}
      <div className="qy-storybook-parchment qy-glass-wood rounded-2xl sm:rounded-full px-2 sm:px-4 py-1 sm:py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B] shadow-2xs text-sm font-black shrink-0">
            岛
          </span>
          <h2 className="text-sm sm:text-base font-black text-[#2A2622] tracking-wide truncate">
            {navMode === 'map'
              ? '晴雨童话岛 · 2.5D 绘本全景舞台'
              : '晴雨小岛 · 8 大独立动态绘本场景'}
          </h2>
          {activeWeatherPrimary && weatherLabelMap[activeWeatherPrimary] ? (
            <span
              data-testid="v2-topbar-weather-pill"
              className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EAF1F5] border border-[#8AAEC3]/70 text-xs font-black text-[#234358] shrink-0"
            >
              {weatherLabelMap[activeWeatherPrimary]}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0">
          <div
            role="tablist"
            aria-label="选择小岛展示方式"
            className="grid grid-cols-2 sm:flex items-center gap-1.5 bg-[#EFECE5]/90 p-1 rounded-2xl sm:rounded-full border border-[#CBBBA0]/80 w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              data-testid="v2-nav-mode-map-btn"
              aria-selected={navMode === 'map'}
              onClick={() => {
                sounds.playClick();
                setNavMode('map');
              }}
              className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                navMode === 'map'
                  ? 'bg-[#FAF7F0] text-[#2A2622] border border-[#CFA66B]'
                  : 'text-[#6C6359] hover:text-[#2A2622] hover:bg-[#FAF7F0]/60'
              }`}
            >
              <Map className="w-4 h-4 shrink-0 text-[#5A3F1B]" />
              <span>童话小岛地图</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="v2-nav-mode-cards-btn"
              aria-label="清晰地点卡片"
              aria-selected={navMode === 'cards'}
              onClick={() => {
                sounds.playClick();
                setNavMode('cards');
              }}
              className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 sm:px-4 py-2 rounded-xl sm:rounded-full text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none ${
                navMode === 'cards'
                  ? 'bg-[#FAF7F0] text-[#2A2622] border border-[#CFA66B]'
                  : 'text-[#6C6359] hover:text-[#2A2622] hover:bg-[#FAF7F0]/60'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0 text-[#5A3F1B]" />
              <span>清晰地点卡片</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="v2-tab-cards"
            onClick={() => {
              sounds.playClick();
              setNavMode('cards');
            }}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
          >
            切换到卡片
          </button>
        </div>
      </div>

      {/* 互斥分支 1：2.5D 互动绘本全景舞台 */}
      {navMode === 'map' ? (
        <div className="space-y-2.5 sm:space-y-3">
        <div
          ref={stageRef}
          data-testid="v2-island-map-stage"
          data-3d-stage="true"
          data-landscape-compact={isLandscapeCompact ? 'true' : 'false'}
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={updateStageFromPointer}
          onPointerMove={updateStageFromPointer}
          onPointerUp={resetStageFromPointer}
          onPointerCancel={resetStageFromPointer}
          onPointerLeave={resetStageFromPointer}
          style={{
            backgroundColor: '#F3EEE3',
            boxShadow:
              '0 20px 44px -14px rgba(56, 40, 24, 0.22), 0 0 0 2px rgba(154, 123, 92, 0.45), inset 0 0 36px rgba(250, 247, 240, 0.5)',
          }}
          className={`qy-3d-diorama-stage touch-pan-y relative w-full overflow-hidden select-none flex flex-col justify-between ${
            isLandscapeCompact
              ? 'rounded-[22px] p-1.5'
              : 'min-h-[420px] md:aspect-[4/3] md:min-h-[580px] lg:aspect-[16/9] lg:min-h-[560px] rounded-[24px] md:rounded-[28px] lg:rounded-[34px] p-2 sm:p-3 md:p-0'
          }`}
        >
          <div
            className={`qy-3d-diorama-plane relative w-full flex-1 flex flex-col ${
              isLandscapeCompact ? 'gap-1.5' : 'gap-2.5 md:gap-0 md:justify-between md:h-full'
            }`}
            style={
              reducedMotion
                ? undefined
                : {
                    transform: `rotateX(${stageTilt.x}deg) rotateY(${stageTilt.y}deg)`,
                  }
            }
          >
          {/* Layer 0 + Layer 1: <768px / 横屏短高 独立绘本全景画窗（不遮挡插画） / 768px+ 全舞台背景与彩蛋 */}
          <div
            className={`relative w-full rounded-2xl overflow-hidden border border-[#CBBBA0]/80 shadow-xs shrink-0 ${
              isLandscapeCompact
                ? 'aspect-[16/9] max-h-[96px]'
                : 'aspect-[4/3] max-h-[240px] md:static md:w-auto md:aspect-auto md:max-h-none md:rounded-none md:overflow-visible md:border-0 md:shadow-none'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              <div
                data-testid="v2-scene-layer-base"
                aria-hidden="true"
                style={{
                  backgroundImage: !isSpatialStage && !isLandscapeCompact
                    ? "url('/visual-v2/scene-stage/island_map_mobile_3_4.webp')"
                    : "url('/visual-v2/scene-stage/island_map_desktop_16_9.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center center',
                  backgroundRepeat: 'no-repeat',
                  transform: reducedMotion
                    ? undefined
                    : `translate3d(${parallaxOffset.x}px, ${parallaxOffset.y}px, -20px) scale(1.03)`,
                  transition: reducedMotion ? 'none' : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={`qy-3d-backdrop absolute inset-0 z-0 ${reducedMotion ? '' : 'qy-scene-breathe'}`}
              />

              {weatherTintClass ? (
                <div
                  data-testid="v2-island-weather-tint"
                  aria-hidden="true"
                  className={`absolute inset-0 z-10 pointer-events-none transition-colors duration-700 motion-reduce:transition-none ${weatherTintClass}`}
                />
              ) : null}

              {/* Layer 0.5: 绘本纸缘柔光景深晕染 */}
              <div
                aria-hidden="true"
                className="qy-stage-vignette absolute inset-0 z-5 pointer-events-none rounded-[inherit]"
              />

              {/* Layer 0.8: 暖色矿物高光随指针/触控移动 */}
              <div
                aria-hidden="true"
                className="qy-3d-specular z-10"
                style={
                  {
                    '--qy-specular-x': `${specular.x}%`,
                    '--qy-specular-y': `${specular.y}%`,
                    opacity: reducedMotion || !specular.active ? 0 : 1,
                  } as React.CSSProperties
                }
              />
            </div>

            {/* Layer 1: 动态氛围与可点触绘本彩蛋 */}
            <LivingStorybookStageOverlay
              theme="island_panoramic"
              flowProps={!isDesktopStage}
              speakerId={activeCompanionId}
              sceneId="island_landmarks"
              onPropTriggered={(prop) =>
                setActiveClueText(`✨ 触发小岛奇景「${prop.label}」：${prop.voiceText}`)
              }
            />
          </div>

          {/* Layer 1.8: 平板与桌面端发光鹅卵石探险步道连线 */}
          {!isLandscapeCompact ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="hidden md:block absolute inset-0 w-full h-full z-20 pointer-events-none opacity-65"
          >
            <path
              d="M 17 35 Q 33 28 50 27 T 83 31 Q 84 43 83 54 T 50 52 Q 34 55 18 59 T 50 75 Q 67 76 83 76"
              fill="none"
              stroke="#FAF7F0"
              strokeOpacity="0.82"
              strokeWidth="0.52"
              strokeDasharray="1.4 1.4"
              strokeLinecap="round"
            />
          </svg>
          ) : null}

          {/* Layer 2.5 (z-25): <768px 2 列 / 横屏短高 2或4列防重叠网格 / 768px+ 16:9 原位悬浮通透宝石木牌 */}
          <div
            data-testid="v2-map-landmarks-grid"
            className={
              isLandscapeCompact
                ? 'qy-3d-foreground relative z-25 grid grid-cols-2 md:grid-cols-4 gap-1.5'
                : 'qy-3d-foreground relative md:absolute md:inset-0 z-25 grid grid-cols-2 gap-2 sm:gap-2.5 md:block md:pointer-events-none'
            }
          >
            {V2_ISLAND_LANDMARKS.map((lm) => {
              const desktopStyle = isSpatialStage
                ? {
                    left: `${lm.desktopX}%`,
                    top: `${lm.desktopY}%`,
                    transform: 'translate(-50%, -50%)',
                  }
                : undefined;

              return (
                <div
                  key={lm.id}
                  data-testid={`v2-map-landmark-item-${lm.id}`}
                  style={{
                    ...desktopStyle,
                    background:
                      'linear-gradient(180deg, rgba(252, 249, 242, 0.90) 0%, rgba(244, 238, 226, 0.86) 100%)',
                    borderColor: lm.themeColor,
                    boxShadow:
                      '0 8px 18px -6px rgba(56, 40, 24, 0.22), 0 2px 0 rgba(138, 108, 78, 0.20), inset 0 1.5px 0 rgba(255, 255, 255, 0.88)',
                  }}
                  className="pointer-events-auto md:absolute md:max-w-[192px] lg:max-w-[230px] xl:max-w-[268px] group flex items-center justify-between gap-0.5 sm:gap-1 px-1 py-1 sm:px-2 sm:py-1.5 md:px-1.5 md:py-1 lg:px-2 lg:py-1 rounded-2xl md:rounded-full backdrop-blur-md border-1.5 transition-colors duration-300 min-w-0"
                >
                  <button
                    type="button"
                    data-testid={`v2-map-landmark-btn-${lm.id}`}
                    onClick={() => handleEnterPlace(lm)}
                    aria-label={`${lm.title}：${lm.subtitle}，点击进入`}
                    className="qy-3d-clay-pill min-h-[56px] min-w-0 flex-1 flex items-center gap-1 sm:gap-1.5 lg:gap-2 px-1 sm:px-1.5 py-0.5 rounded-xl md:rounded-full text-left cursor-pointer hover:ring-2 hover:ring-[#CFA66B]/65 focus-visible:ring-2 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: '#FAF7F0', borderColor: lm.themeColor }}
                      className="sm:hidden w-6 h-6 rounded-full text-xs flex items-center justify-center border shadow-2xs shrink-0"
                    >
                      {lm.propIcon}
                    </span>

                    <span
                      style={{
                        backgroundImage: `url('${lm.sceneImage}')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        borderColor: lm.themeColor,
                      }}
                      className="hidden sm:block relative w-7 h-7 lg:w-9 lg:h-9 rounded-full shrink-0 border-2 shadow-xs"
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: '#FAF7F0', borderColor: lm.themeColor }}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-xs flex items-center justify-center border shadow-2xs"
                      >
                        {lm.propIcon}
                      </span>
                    </span>

                    <div className="min-w-0 leading-tight">
                      <div
                        data-testid={`v2-map-landmark-pinyin-${lm.id}`}
                        className="hidden sm:block md:hidden lg:block text-xs font-bold tracking-wide text-[#6C6359] truncate leading-none mb-0.5"
                      >
                        {lm.pinyin}
                      </div>
                      <div className="text-xs lg:text-sm font-black text-[#2A2622] leading-tight line-clamp-2 sm:truncate">
                        {lm.title}
                      </div>
                      <div
                        style={{ color: lm.themeColor }}
                        className="hidden lg:block text-xs font-extrabold truncate whitespace-nowrap"
                      >
                        {lm.zoneLabel}
                      </div>
                    </div>
                  </button>

                  {/* Legacy sr-only button alias */}
                  <button
                    type="button"
                    data-testid={`map-landmark-${lm.id}`}
                    onClick={() => handleEnterPlace(lm)}
                    className="sr-only"
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    {lm.title}
                  </button>

                  <button
                    type="button"
                    data-testid={`v2-map-landmark-voice-${lm.id}`}
                    onClick={(e) => handleSpeakLandmark(e, lm)}
                    aria-label={`听${lm.title}介绍语音`}
                    title={`听伙伴介绍${lm.title}`}
                    className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-[#F8F0DF] hover:bg-[#EFE0C3] text-[#5A3F1B] border border-[#CFA66B] flex items-center justify-center shrink-0 cursor-pointer transition-transform focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                  >
                    <Volume2 className="w-4 h-4 text-[#5A3F1B]" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* 栈桥前景展示伙伴立绘（仅展示，不拦截触控，实时随全岛伙伴切换） */}
          <div
            data-testid="v2-stage-companion-display-only"
            data-companion-id={activeCompanionId}
            aria-hidden="true"
            className={
              isLandscapeCompact
                ? 'hidden'
                : 'qy-3d-standee hidden lg:flex pointer-events-none select-none absolute z-20 bottom-16 left-4 items-end gap-2'
            }
          >
            <CompanionActorV2
              companionId={activeCompanionId}
              displayOnly={true}
              size="sm"
              testId="v2-boardwalk-companion-sprite"
            />
          </div>

          {/* 舞台底部内嵌式通透木框轻语条 */}
          <div
            data-testid="v2-map-clue-bar"
            style={{
              background:
                'linear-gradient(180deg, rgba(252, 249, 242, 0.92) 0%, rgba(243, 238, 227, 0.90) 100%)',
              boxShadow:
                '0 10px 24px -6px rgba(56, 40, 24, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
            }}
            className={
              isLandscapeCompact
                ? 'qy-3d-foreground relative z-40 mt-0 rounded-full backdrop-blur-md border-1.5 border-[#CFA66B]/75 px-3.5 py-1.5 flex items-center justify-between gap-2 text-xs font-black text-[#2A2622]'
                : 'qy-3d-foreground relative md:absolute md:bottom-3 md:inset-x-6 z-40 mt-0 rounded-full backdrop-blur-md border-1.5 border-[#CFA66B]/75 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 text-xs font-black text-[#2A2622]'
            }
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#A66E2E] shrink-0" />
              <span className="truncate">{activeClueText}</span>
            </div>
            <span className="hidden lg:inline-block text-xs text-[#6C6359] font-extrabold shrink-0">
              切换「清晰地点卡片」可近距离互动 8 大独立动态绘本场景
            </span>
          </div>
          </div>
        </div>

        {/* 可关闭“下一步去哪儿”温和探索引导条（置于舞台之外，绝不与地图徽章碰撞） */}
        {showNextSuggestion && (
          <div
            data-testid="v2-next-step-suggestion"
            className="qy-glass-wood overflow-hidden rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 border border-[#CBBBA0]/85 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <img
                src={companionAvatarUrl(activeCompanionId)}
                alt=""
                aria-hidden="true"
                className="w-10 h-10 rounded-full object-contain bg-[#FAF7F0] border border-[#CFA66B] p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#6C6359] block leading-none mb-0.5">
                  下一步去哪儿 · 柔和建议
                </span>
                <p className="text-xs sm:text-sm font-black text-[#2A2622] truncate">
                  先去「情绪天气站」看看今天心里的云朵，或翻开「故事林」读个绘本小故事
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleEnterPlace(V2_ISLAND_LANDMARKS[0])}
                aria-label="跟着建议去情绪天气站看看"
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[#EAF1F5] hover:bg-[#DCE8EE] text-[#234358] border border-[#8AAEC3] text-xs font-black flex items-center gap-1 cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
              >
                <span>去看看</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowNextSuggestion(false);
                }}
                aria-label="收起下一步探索建议"
                className="qy-3d-clay-pill min-h-[56px] min-w-[56px] p-2 rounded-xl bg-[#FAF7F0] hover:bg-[#EFECE5] text-[#6C6359] border border-[#CBBBA0]/75 flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        </div>
      ) : (
        /* 互斥分支 2：清晰地点卡片画廊（8 张精装水彩绘本章节双页卡） */
        <div data-testid="v2-landmark-cards-grid" className="space-y-3">
          <div
            data-testid="v2-island-cards-fallback"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
          >
            {V2_ISLAND_LANDMARKS.map((lm, idx) => (
              <Interactive3DCard
                key={lm.id}
                maxTilt={6}
                data-testid={`v2-card-landmark-item-${lm.id}`}
                className="qy-glass-wood qy-paper-fiber qy-3d-book-stack rounded-[28px] border-1.5 border-[#CBBBA0]/85 transition-all hover:border-[#9A7B5C]"
              >
                <div className="flex flex-col justify-between h-full">
                  <div data-testid={`v2-location-card-${lm.id}`}>
                    <div className="relative w-full aspect-[16/9] overflow-hidden border-b border-[#CBBBA0]/75">
                      <div
                        data-testid={`v2-card-scene-img-${lm.id}`}
                        aria-hidden="true"
                        style={{
                          backgroundImage: `url('${lm.sceneImage}')`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center center',
                        }}
                        className="absolute inset-0 qy-scene-breathe"
                      />
                      <LivingStorybookStageOverlay theme={lm.overlayTheme} compact={true} mode="ambient-only" />
                      <span className="absolute top-2.5 left-2.5 z-25 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#FAF7F0]/92 text-[#2A2622] border border-[#CBBBA0] shadow-2xs">
                        第{idx + 1}章 · {lm.propIcon} {lm.zoneLabel}
                      </span>
                      <span
                        style={{ backgroundColor: lm.themeColor }}
                        className="absolute top-2.5 right-2.5 z-25 text-xs font-black px-2.5 py-0.5 rounded-full text-[#FAF7F0] shadow-xs"
                      >
                        {lm.badgeText}
                      </span>
                    </div>
                    <div className="p-3.5 sm:p-4">
                      <div
                        data-testid={`v2-card-landmark-pinyin-${lm.id}`}
                        className="text-xs font-bold tracking-wider text-[#6C6359] leading-none mb-1"
                      >
                        {lm.pinyin}
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-[#2A2622]">{lm.title}</h3>
                      <p className="text-xs sm:text-sm text-[#5B5248] font-medium mt-1 line-clamp-2">
                        {lm.subtitle}
                      </p>
                      {hasFootprint(lm.id) ? (
                        <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-[#EBF2EA] border border-[#8EB296] text-xs font-black text-[#254A33]">
                          🌿 已留脚印
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 flex items-center gap-2">
                    <button
                      type="button"
                      data-testid={`v2-card-enter-btn-${lm.id}`}
                      onClick={() => handleEnterPlace(lm)}
                      className="qy-3d-wood-tile flex-1 min-h-[56px] min-w-[56px] px-4 py-2 rounded-2xl bg-[#F8F0DF] hover:bg-[#EFE0C3] text-[#3A280F] text-xs sm:text-sm font-black border-1.5 border-[#CFA66B] cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      aria-label={`${lm.title}：${lm.subtitle}，点击进入`}
                    >
                      进入{lm.title}
                    </button>
                    <button
                      type="button"
                      data-testid={`v2-card-voice-btn-${lm.id}`}
                      onClick={(e) => handleSpeakLandmark(e, lm)}
                      className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#EFECE5] border-1.5 border-[#CBBBA0] text-[#5A3F1B] flex items-center justify-center cursor-pointer focus-visible:ring-4 focus-visible:ring-[#CFA66B] focus-visible:outline-none"
                      aria-label={`朗读${lm.title}的介绍`}
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </Interactive3DCard>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
