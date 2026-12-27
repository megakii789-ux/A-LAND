import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Flag,
  Eye,
  Coins,
  Scale,
  ShieldAlert,
  Boxes,
  CircleDot,
  Layers,
  X,
  Volume2,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Info,
  Hammer
} from 'lucide-react';
import { recordLandmarkCompanionEcho } from '../../../domain/companions/companionEchoHelper';
import type { AnimalCompanionId } from '../../../domain/personalization';
import { useOptionalApp } from '../../../context/AppContext';
import { sounds } from '../../../utils/sound';
import { speechNarrator } from '../../../utils/speech';
import { DifficultyBreakerModal } from '../DifficultyBreaker/DifficultyBreakerModal';
import { LANDMARK_PINYIN_LEXICON } from '../../../domain/language/pinyinLexicon';
import {
  RainWeatherIllustration,
  LocationBadgeIllustration,
  DetectiveMagnifierIllustration
} from '../StoryGrove/StoryIllustrations';
import { CrayonDetectiveGame } from '../../InteractiveGames/CrayonDetectiveGame/CrayonDetectiveGame';
import { TransferScenariosModal } from '../../InteractiveGames/TransferLab/TransferScenariosModal';
import { loadProductExperienceMetrics } from '../../../domain/cognitive/productExperienceMetrics';
import {
  type BoxType,
  type ResponsibilityCircle,
  evaluateThreeBoxesPlacement,
  evaluateResponsibilityCirclePlacement,
} from './ThoughtDetectiveLabValidation';
import {
  useModalReliability,
  renderStorybookPageFooter,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../../common/StorybookPageDeck';
import { CompanionStagePresence, useReducedMotionFlag } from '../../common/StorybookStageShell';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../../utils/scrollInteractionGuard';

const DETECTIVE_TABS = ['tools', 'threeBoxes', 'circles', 'fourSteps'] as const;

type MistBubbleId = 'window_sound' | 'friend_wave' | 'desk_droplet';

const DETECTIVE_LENS_INTRO_LINE =
  '拿起黄铜放大镜照一照，拨开吓人的小迷雾，看看眼前真正发生的小事吧！';
const DETECTIVE_LENS_CLEAR_LINE =
  '迷雾拨开啦！把脑子猜的故事放一边，眼前真实的线索一点也不吓人。';

const DETECTIVE_MIST_BUBBLES: ReadonlyArray<{
  id: MistBubbleId;
  title: string;
  mistGuess: string;
  calmFact: string;
  cameoSrc: string;
  cameoAlt: string;
  cameoLine: string;
}> = [
  {
    id: 'window_sound',
    title: '窗边响声',
    mistGuess: '“窗外咔哒响，是不是有什么吓人的怪东西？”',
    calmFact: '微风吹动窗外的松树枝，轻轻碰到了木窗框。',
    cameoSrc: '/visual-v2/storybook-v3/cast/timo_rabbit.webp',
    cameoAlt: '侦探小兔提莫安心微笑',
    cameoLine: '提莫小兔松了一口气：“原来是松树枝在敲窗打招呼呀！”',
  },
  {
    id: 'friend_wave',
    title: '伙伴没招手',
    mistGuess: '“刚刚路过他没理我，是不是生我的气啦？”',
    calmFact: '小伙伴正低着头专心系松开的鞋带，还没抬起头看见你。',
    cameoSrc: '/visual-v2/storybook-v3/cast/bobo_bear.webp',
    cameoAlt: '侦探小熊波波暖心点头',
    cameoLine: '波波小熊笑着点点头：“等他系好鞋带，再去拍拍肩问好吧！”',
  },
  {
    id: 'desk_droplet',
    title: '桌面水滴',
    mistGuess: '“桌上湿了一小块，是谁故意弄湿我的画纸？”',
    calmFact: '水杯外壁凝结的小水珠顺着杯底滑落，画纸边角还干干的。',
    cameoSrc: '/visual-v2/storybook-v3/cast/timo_rabbit.webp',
    cameoAlt: '侦探小兔提莫递纸巾',
    cameoLine: '提莫小兔递来小纸巾：“擦干杯底垫张纸，画作就稳稳当当啦！”',
  },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ThoughtDetectiveLabModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const app = useOptionalApp();
  const companionId: AnimalCompanionId = app?.personalization?.companionId || 'guoguo_squirrel';
  const [activeTab, setActiveTab] = useState<'tools' | 'threeBoxes' | 'circles' | 'fourSteps'>('tools');
  const [isBreakerOpen, setIsBreakerOpen] = useState<boolean>(false);
  const [isCrayonGameOpen, setIsCrayonGameOpen] = useState<boolean>(false);
  const [isTransferLabOpen, setIsTransferLabOpen] = useState<boolean>(false);
  const expMetrics = loadProductExperienceMetrics();

  // Tool Workshop State
  const [activeTool, setActiveTool] = useState<'flag' | 'lenses' | 'coin' | 'scale' | 'fence'>('flag');

  // Flag tool interactive
  const [personFlagRemoved, setPersonFlagRemoved] = useState<boolean>(false);

  // Lenses interactive
  const [currentLens, setCurrentLens] = useState<'my' | 'his' | 'sky'>('my');

  // Coin interactive
  const [coinSide, setCoinSide] = useState<'front' | 'back'>('front');

  // Interactive scale tilt
  const [scaleTilt, setScaleTilt] = useState<'left' | 'balanced' | 'right'>('balanced');

  // Active concentric responsibility zone highlight
  const [activeCircleZone, setActiveCircleZone] = useState<ResponsibilityCircle | null>(null);

  // Three boxes classification state
  const [boxItems, setBoxItems] = useState([
    { id: '1', text: '桌上的牛奶打翻了，地板湿了', target: 'visible', placed: 'visible' },
    { id: '2', text: '心里一阵酸酸的，想掉眼泪', target: 'heart', placed: 'heart' },
    { id: '3', text: '“他肯定是故意让我难看的！”', target: 'guess', placed: null as string | null },
    { id: '4', text: '门被风吹得砰的一声关上了', target: 'visible', placed: null as string | null },
    { id: '5', text: '肚子紧绷绷的，像个小皮球', target: 'heart', placed: null as string | null }
  ]);

  // Responsibility Circles state
  const [circleItems, setCircleItems] = useState([
    { id: 'c1', text: '大人决定工作调动和搬家计划', target: 'adult', placed: 'adult' },
    { id: 'c2', text: '难过了跟大人要一个抱抱', target: 'mine', placed: 'mine' },
    { id: 'c3', text: '周末一起去公园还是去看绘本', target: 'together', placed: null as string | null },
    { id: 'c4', text: '大人之间商量上班时间和家里大额开销', target: 'adult', placed: null as string | null },
    { id: 'c5', text: '晚上按时刷牙洗脸睡觉', target: 'mine', placed: null as string | null },
    { id: 'c6', text: '天空下雨', target: 'outside', placed: null as string | null },
    { id: 'c7', text: '别人心里怎么想', target: 'outside', placed: null as string | null }
  ]);

  // 4 steps of stepping back
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Validation & gentle psychological safety guidance banners (appended after hook index 10)
  const [boxFeedback, setBoxFeedback] = useState<{
    isMatch: boolean;
    message: string;
  } | null>(null);
  const [circleFeedback, setCircleFeedback] = useState<{
    isMatch: boolean;
    isSafetyGuard?: boolean;
    message: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [focusedMistId, setFocusedMistId] = useState<MistBubbleId>('window_sound');
  const [clearedMistIds, setClearedMistIds] = useState<MistBubbleId[]>([]);
  const reducedMotion = useReducedMotionFlag();
  const [dioramaPointer, setDioramaPointer] = useState<{
    stageId: string | null;
    x: number;
    y: number;
    sx: number;
    sy: number;
  }>({ stageId: null, x: 0, y: 0, sx: 50, sy: 35 });

  useModalReliability({
    isOpen,
    onClose,
    scrollRef,
    suppressEscapeWhenNestedOpen: isBreakerOpen || isCrayonGameOpen || isTransferLabOpen,
    pageKey: `${activeTab}-${activeTool}`
  });

  const resetStagePointer = () => {
    setDioramaPointer((prev) =>
      prev.stageId === null && prev.x === 0 && prev.y === 0
        ? prev
        : { stageId: null, x: 0, y: 0, sx: 50, sy: 35 }
    );
  };

  useEffect(() => {
    if (reducedMotion || !isOpen) {
      resetStagePointer();
    }
  }, [reducedMotion, isOpen]);

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetStagePointer();
    });
  }, []);

  if (!isOpen) return null;

  const handleStagePointer = (
    stageId: string,
    maxTilt: number,
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (reducedMotion || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetStagePointer();
      }
      return;
    }
    const targetEl = e?.target as HTMLElement | null;
    if (
      targetEl &&
      typeof targetEl.closest === 'function' &&
      targetEl.closest('svg, button, input, a, [data-no-stage-tilt="true"]')
    ) {
      return;
    }
    const rect = e?.currentTarget?.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setDioramaPointer({
      stageId,
      x: Number((-ny * maxTilt).toFixed(3)) || 0,
      y: Number((nx * maxTilt).toFixed(3)) || 0,
      sx: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      sy: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    });
  };

  const getPlaneStyle = (stageId: string): React.CSSProperties | undefined => {
    if (reducedMotion || dioramaPointer.stageId !== stageId) {
      return undefined;
    }
    return {
      transform: `rotateX(${dioramaPointer.x}deg) rotateY(${dioramaPointer.y}deg)`,
    };
  };

  const getSpecularStyle = (stageId: string): React.CSSProperties =>
    ({
      '--qy-specular-x': `${dioramaPointer.stageId === stageId ? dioramaPointer.sx : 50}%`,
      '--qy-specular-y': `${dioramaPointer.stageId === stageId ? dioramaPointer.sy : 35}%`,
      opacity: reducedMotion || dioramaPointer.stageId !== stageId ? 0 : 1,
    }) as React.CSSProperties;

  const handleSpeak = (text: string) => {
    speechNarrator.speak(text, undefined, undefined, { speakerId: companionId });
  };

  const handleFocusMistBubble = (id: MistBubbleId) => {
    sounds.playMagnifierChime?.();
    setFocusedMistId(id);
    setClearedMistIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const bubble = DETECTIVE_MIST_BUBBLES.find((item) => item.id === id);
    if (bubble) recordLandmarkCompanionEcho({
      placeId: 'detective',
      childChoiceSummary: `在侦探社拨开了${bubble.title}的迷雾`,
      companionReactionText: `刚才我们一起看到了绘本里的线索：${bubble.calmFact}`,
      eventStage: 'COMPLETED_OBSERVED',
    });
    handleSpeak(DETECTIVE_LENS_CLEAR_LINE);
  };

  const activeMistBubble =
    DETECTIVE_MIST_BUBBLES.find((b) => b.id === focusedMistId) || DETECTIVE_MIST_BUBBLES[0];
  const isActiveMistCleared = clearedMistIds.includes(activeMistBubble.id);

  const handlePlaceBox = (itemId: string, boxType: BoxType) => {
    const evalRes = evaluateThreeBoxesPlacement(
      boxItems,
      itemId,
      boxType
    );
    if (evalRes.isMatch) {
      sounds.playWarmBloom();
    } else {
      sounds.playClick();
    }
    setBoxItems(evalRes.updatedItems);
    if (evalRes.feedbackMessage) {
      setBoxFeedback({ isMatch: evalRes.isMatch, message: evalRes.feedbackMessage });
    }
    if (evalRes.spokenGuidance) {
      speechNarrator.speak(evalRes.spokenGuidance, undefined, undefined, { speakerId: companionId });
    }
  };

  const handlePlaceCircle = (itemId: string, circleType: ResponsibilityCircle) => {
    const evalRes = evaluateResponsibilityCirclePlacement(
      circleItems,
      itemId,
      circleType
    );
    if (evalRes.isMatch) {
      sounds.playWarmBloom();
    } else {
      sounds.playClick();
    }
    setCircleItems(evalRes.updatedItems);
    setActiveCircleZone(circleType);
    if (evalRes.feedbackMessage) {
      setCircleFeedback({
        isMatch: evalRes.isMatch,
        isSafetyGuard: evalRes.isPsychologicalSafetyGuard,
        message: evalRes.feedbackMessage,
      });
    }
    if (evalRes.spokenGuidance) {
      speechNarrator.speak(evalRes.spokenGuidance, undefined, undefined, { speakerId: companionId });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="念头侦探社"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        className="qy-paper-cream qy-3d-book-stack qy-landscape-scroll-modal border-2 border-[#CFA66B] rounded-[32px] max-w-2xl w-full shadow-2xl relative my-auto transition-all duration-200 text-[#2A2622] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header (shrink-0, Row 1 + Row 2 anti-orphan layout) */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#CFA66B]/30 bg-[#FAF7F0]/90">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="qy-3d-standee w-10 h-10 sm:w-14 sm:h-14 rounded-2xl bg-[#F8F0DF] text-[#5A3F1B] flex items-center justify-center p-1 sm:p-1.5 shadow-inner shrink-0 border border-[#CFA66B]">
              <LocationBadgeIllustration type="detective" className="w-full h-full" />
            </div>
            <div className="flex-1 min-w-0">
              <span
                data-testid="v2-detective-header-pinyin"
                className="text-xs font-bold text-[#6C6359] tracking-wide block leading-none mb-0.5 truncate"
              >
                {LANDMARK_PINYIN_LEXICON.detective.pinyin}
              </span>
              <h3 className="text-[17px] sm:text-2xl font-black text-[#2A2622] leading-snug">
                <span className="inline-block">念头侦探社</span>{' '}
                <span className="inline-block whitespace-nowrap">· 工具坊</span>
              </h3>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleSpeak(
                    '这里是念头侦探社。在这里当个聪明的小侦探，用放大镜看清楚眼前发生的事情，不凭感觉瞎猜。'
                  )
                }
                className="qy-3d-clay-pill motion-reduce:transition-none p-2 rounded-xl text-[#5A3F1B] bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B]/60 min-w-[56px] min-h-[56px] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="听一听念头侦探社介绍"
              >
                <Volume2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="qy-3d-clay-pill motion-reduce:transition-none text-[#5B5248] hover:text-[#2A2622] p-2 rounded-full bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] transition-colors cursor-pointer min-w-[56px] min-h-[56px] flex items-center justify-center shrink-0"
                aria-label="离开念头侦探社"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-base text-[#5B5248] font-medium mt-1.5 leading-snug">
            工具是拿在手里的把手，帮我们退后一步看清真相
          </p>
        </div>

        {/* Scrollable Body (ref={scrollRef} inside flex-1 min-h-0 overflow-y-auto pb-6) */}
        <div
          ref={scrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pt-3 sm:pt-4 pb-6"
        >

        {/* Storybook Hero Diorama */}
        <div
          data-testid="v2-modal-scene-stage-detective"
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerMove={(e) => handleStagePointer('hero', 4.5, e)}
          onPointerUp={resetStagePointer}
          onPointerCancel={resetStagePointer}
          onPointerLeave={resetStagePointer}
          className="qy-3d-diorama-stage touch-pan-y mb-4 rounded-[26px] overflow-hidden shadow-sm bg-[#F8F0DF] border border-[#CFA66B]/70"
        >
          <div className="qy-3d-diorama-plane relative" style={getPlaneStyle('hero')}>
            <div className="overflow-hidden rounded-[inherit]">
              <DetectiveMagnifierIllustration className="qy-3d-backdrop w-full h-28 sm:h-40 object-cover" />
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="qy-3d-specular" style={getSpecularStyle('hero')} />
            </div>
          </div>
        </div>

        {/* 真实可玩探案互动横幅 & 拆解台独立快捷条 */}
        <div className="space-y-2.5 mb-4">
          <button
            onClick={() => {
              sounds.playWoodLatch?.();
              setIsCrayonGameOpen(true);
            }}
            className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none w-full min-h-[64px] p-3.5 bg-linear-to-r from-[#C2813B] to-[#A66A2B] hover:brightness-105 text-[#FAF7F0] border border-[#8E5B24]/60 rounded-2xl font-black text-sm sm:text-base flex items-center justify-between gap-2 shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="qy-3d-standee text-2xl shrink-0" aria-hidden="true">🔍</span>
              <span className="text-left">
                <span>开始真实探案互动：《蜡笔侦探》（含多案件与新证据反转）</span>
                <span className="block text-xs font-normal text-[#F8F0DF] mt-0.5">
                  {expMetrics.completedDetectiveCaseIds.length > 0
                    ? `已解开 ${expMetrics.completedDetectiveCaseIds.length} 起案件 · 修正判断 ${expMetrics.hypothesisRevisionCount} 次 · 迁移练习 ${expMetrics.completedTransferScenarioIds.length} 个`
                    : '用手指移动放大镜找线索，区分事实与猜测，在发现新证据后修正判断'}
                </span>
              </span>
            </div>
            <span className="text-xs bg-[#FAF7F0]/20 border border-[#FAF7F0]/30 px-3 py-1.5 rounded-full font-bold shrink-0 whitespace-nowrap">
              立刻探索 →
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 qy-glass-wood qy-3d-book-stack px-3.5 py-2.5 rounded-2xl border border-[#CFA66B]/70">
            <span className="text-xs font-bold text-[#5B5248]">
              事情一团乱的时候，还可以把大难题拆成好走的小步子：
            </span>
            <button
              onClick={() => {
                sounds.playWoodLatch?.();
                setIsBreakerOpen(true);
              }}
              className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] px-4 py-2 bg-[#E2B96F] hover:bg-[#D7AA5B] text-[#3A280F] border border-[#B9893C] rounded-xl text-xs sm:text-sm font-black transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer shrink-0"
              aria-label="打开大困难拆解台"
            >
              <span>🔨 大困难拆解台</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isCrayonGameOpen ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsCrayonGameOpen(false)}
                className="qy-3d-wood-tile min-w-[56px] motion-reduce:transition-none min-h-[56px] px-4 py-2 bg-[var(--qy-pebble-bg)] hover:bg-[var(--qy-paper-cream-2)] border border-[var(--qy-pebble-border)] text-[#2A2622] rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                ← 返回念头侦探社
              </button>
            </div>
            <CrayonDetectiveGame
              onExit={() => setIsCrayonGameOpen(false)}
              onOpenTransferLab={() => {
                setIsCrayonGameOpen(false);
                setIsTransferLabOpen(true);
              }}
            />
          </div>
        ) : (
          <>
            <CompanionStagePresence
              sceneKey="thought_detective"
              mood="thinking"
              compact
              className="mb-4"
              bubbleText={
                activeTab === 'circles'
                  ? '大人的安排交给大人自己扛，我们先挑一挑哪些是我的事、哪些可以商量。'
                  : activeTab === 'fourSteps'
                    ? '跟着小踏脚石退后四步，脑子里的小喇叭声就不会吓到我们。'
                    : activeTab === 'threeBoxes'
                      ? '先分清眼睛看到的、心里感受到的、脑子猜测的，放进不同小盒子。'
                      : '我陪你擦亮侦探工具，不急着信脑子里的第一句猜测。'
              }
              onReplaySpeech={() =>
                handleSpeak(
                  '这里是念头侦探社。在这里当个聪明的小侦探，用放大镜看清楚眼前发生的事情，不凭感觉瞎猜。'
                )
              }
            />
            {/* Tab Navigation - min-h-[56px] */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-[#EAF1F5]/90 border border-[#8AAEC3]/70 rounded-2xl mb-6">
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setActiveTab('tools');
            }}
            className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[56px] py-2.5 px-2 rounded-xl text-xs sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'tools'
                ? 'bg-[#FAF7F0] text-[#234358] shadow-sm border border-[#3A6D8C]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="四件工具与围栏"
          >
            <Scale className="w-4 h-4 text-[#3A6D8C] shrink-0" />
            <span>四件工具与围栏</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setActiveTab('threeBoxes');
            }}
            className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[56px] py-2.5 px-2 rounded-xl text-xs sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'threeBoxes'
                ? 'bg-[#FAF7F0] text-[#234358] shadow-sm border border-[#3A6D8C]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="三个分类盒子"
          >
            <Boxes className="w-4 h-4 text-[#3A6D8C] shrink-0" />
            <span>三个分类盒子</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setActiveTab('circles');
            }}
            className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[56px] py-2.5 px-2 rounded-xl text-xs sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'circles'
                ? 'bg-[#FAF7F0] text-[#234358] shadow-sm border border-[#3A6D8C]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="责任圈拼图"
          >
            <CircleDot className="w-4 h-4 text-[#3A6D8C] shrink-0" />
            <span>责任圈拼图</span>
          </button>
          <button
            onClick={() => {
              sounds.playWoodClack?.();
              setActiveTab('fourSteps');
            }}
            className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[56px] py-2.5 px-2 rounded-xl text-xs sm:text-base font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'fourSteps'
                ? 'bg-[#FAF7F0] text-[#234358] shadow-sm border border-[#3A6D8C]'
                : 'text-[#5B5248] hover:text-[#2A2622]'
            }`}
            aria-label="退后一步4台阶"
          >
            <Layers className="w-4 h-4 text-[#3A6D8C] shrink-0" />
            <span>退后4台阶</span>
          </button>
        </div>

        {/* ================= TAB 1: 四件工具与围栏 ================= */}
        {activeTab === 'tools' && (
          <div className="space-y-5">
            {/* 黄铜放大镜 · 拨开脑补小迷雾 3D Diorama 互动舞台 */}
            <div
              data-testid="detective-lens-focus-stage"
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              data-focused-bubble={activeMistBubble.id}
              data-cleared-count={String(clearedMistIds.length)}
              onPointerDown={(e) => handleStagePointer('lens', 4.5, e)}
              onPointerMove={(e) => handleStagePointer('lens', 4.5, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-4 sm:p-5 rounded-2xl border-2 border-[#CFA66B] shadow-2xs"
            >
              <div className="qy-3d-diorama-plane relative space-y-3.5" style={getPlaneStyle('lens')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('lens')} />
                </div>

                <div className="qy-3d-foreground relative z-10 flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-[#5A3F1B]">
                        <Search className="w-4 h-4 text-[#C2813B] shrink-0" />
                        <span>黄铜放大镜 · 拨开脑补小迷雾</span>
                      </span>
                      <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#F8F0DF] text-[#5A3F1B] border border-[#CFA66B]">
                        已看清 {clearedMistIds.length}/3 团
                      </span>
                    </div>
                    <p className="text-xs text-[#5B5248] font-medium">
                      点一点日常小迷雾泡泡，移动黄铜放大镜照亮眼前真正发生的小事
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpeak(DETECTIVE_LENS_INTRO_LINE)}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] px-3 py-2 text-[#5A3F1B] bg-[#FAF7F0] hover:bg-[#F8F0DF] border border-[#CFA66B] rounded-xl text-xs font-black flex items-center justify-center gap-1 cursor-pointer shrink-0 transition-colors motion-reduce:transition-none"
                    aria-label="听一听黄铜放大镜拨雾说明"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>听说明</span>
                  </button>
                </div>

                {/* 3 组日常迷雾泡泡按钮 (.qy-3d-clay-pill) */}
                <div className="qy-3d-midground relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {DETECTIVE_MIST_BUBBLES.map((bubble) => {
                    const isCleared = clearedMistIds.includes(bubble.id);
                    const isFocused = activeMistBubble.id === bubble.id;
                    return (
                      <button
                        key={bubble.id}
                        type="button"
                        data-testid={`detective-mist-bubble-${bubble.id}`}
                        aria-pressed={isCleared}
                        aria-label={`用黄铜放大镜照亮：${bubble.title}`}
                        onClick={() => handleFocusMistBubble(bubble.id)}
                        className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3 py-2.5 rounded-2xl border-2 text-left transition-all motion-reduce:transition-none cursor-pointer flex items-center justify-between gap-2 ${
                          isCleared
                            ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33] shadow-2xs'
                            : isFocused
                              ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B]'
                              : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:border-[#CFA66B]'
                        }`}
                      >
                        <span className="text-xs sm:text-sm font-black flex items-center gap-1.5">
                          <span aria-hidden="true">{isCleared ? '🔍' : '🌫️'}</span>
                          <span>{bubble.title}</span>
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            isCleared
                              ? 'bg-[#3B6E4C] text-[#FAF7F0]'
                              : 'bg-[#EFECE5] text-[#5B5248]'
                          }`}
                        >
                          {isCleared ? '已拨开' : '照一照'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 黄铜放大镜聚焦视窗：脑补迷雾 vs 平静可观察事实 + 角色客串回应 */}
                <div
                  data-testid="detective-lens-viewport"
                  className={`qy-3d-midground qy-3d-book-stack relative z-10 p-3.5 rounded-2xl border-2 transition-all motion-reduce:transition-none space-y-3 ${
                    isActiveMistCleared
                      ? 'bg-[#FAF7F0] border-[#8EB296]'
                      : 'bg-[#F8F0DF]/75 border-[#CFA66B]/85'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="qy-3d-standee relative shrink-0 rounded-full p-0.5">
                      <svg
                        viewBox="0 0 88 88"
                        aria-hidden="true"
                        className="w-20 h-20 shrink-0 drop-shadow-xs"
                      >
                        <line
                          x1="56"
                          y1="56"
                          x2="78"
                          y2="78"
                          stroke="#7A5423"
                          strokeWidth="9"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="38"
                          cy="38"
                          r="27"
                          fill={isActiveMistCleared ? '#EBF2EA' : '#EFECE5'}
                          stroke="#C2813B"
                          strokeWidth="5"
                        />
                        <circle
                          cx="38"
                          cy="38"
                          r="22"
                          fill="none"
                          stroke={isActiveMistCleared ? '#3B6E4C' : '#9A7B5C'}
                          strokeWidth="1.8"
                          strokeDasharray={isActiveMistCleared ? undefined : '4 3'}
                        />
                        <text
                          x="38"
                          y="44"
                          textAnchor="middle"
                          fontSize="18"
                          fontWeight="900"
                          fill={isActiveMistCleared ? '#254A33' : '#5B5248'}
                        >
                          {isActiveMistCleared ? '真事' : '迷雾'}
                        </text>
                      </svg>
                    </div>

                    <div className="flex-1 space-y-2 w-full text-xs sm:text-sm">
                      <div className="p-2.5 rounded-xl bg-[#EFECE5]/85 border border-[#CBBBA0]">
                        <span className="font-black text-[#5A3F1B] block">
                          🌫️ 脑补小迷雾（还没看清时的猜测）：
                        </span>
                        <p className="text-[#463E35] font-medium mt-0.5 leading-relaxed">
                          {activeMistBubble.mistGuess}
                        </p>
                      </div>

                      {isActiveMistCleared ? (
                        <div
                          data-testid="detective-lens-revealed-fact"
                          className="p-2.5 rounded-xl bg-[#EBF2EA] border border-[#8EB296] space-y-2"
                        >
                          <div>
                            <span className="font-black text-[#254A33] block">
                              ✨ 放大镜照见的真实小事：
                            </span>
                            <p className="text-[#254A33] font-bold mt-0.5 leading-relaxed">
                              {activeMistBubble.calmFact}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-[#8EB296]/60 flex items-center gap-2.5">
                            <img
                              src={activeMistBubble.cameoSrc}
                              alt={activeMistBubble.cameoAlt}
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.dataset.fallbackApplied === 'true') return;
                                img.dataset.fallbackApplied = 'true';
                                img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                              }}
                              className="qy-3d-standee w-12 h-12 rounded-2xl object-contain bg-[#FAF7F0] border border-[#CFA66B] p-1 shrink-0"
                            />
                            <p className="text-xs font-bold text-[#2A2622] leading-snug">
                              {activeMistBubble.cameoLine}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#5B5248]">
                            这团小迷雾还没照亮，点按钮对准它看看真事吧：
                          </span>
                          <button
                            type="button"
                            data-testid="detective-lens-focus-trigger"
                            onClick={() => handleFocusMistBubble(activeMistBubble.id)}
                            className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-2 rounded-xl bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] text-xs font-black cursor-pointer transition-colors motion-reduce:transition-none"
                          >
                            🔍 对准小迷雾照一照
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {clearedMistIds.length > 0 ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="detective-lens-reset-btn"
                        onClick={() => {
                          sounds.playClick?.();
                          setClearedMistIds([]);
                        }}
                        className="qy-3d-clay-pill min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] text-xs font-bold text-[#463E35] cursor-pointer transition-colors motion-reduce:transition-none"
                      >
                        🌫️ 重新蒙上小迷雾再玩一次
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Tool Selector Bar: 2 cols on mobile (5th spans 2), 5 cols on sm+ */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setActiveTool('flag');
                }}
                className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[64px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  activeTool === 'flag'
                    ? 'bg-[#F8F0DF] border-[#C2813B] font-extrabold text-[#5A3F1B] shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35] hover:border-[#CFA66B]'
                }`}
                aria-label="选择工具：小旗子"
              >
                <Flag className="w-5 h-5 mx-auto mb-1 text-[#C2813B]" />
                <span className="text-xs sm:text-sm font-bold block whitespace-nowrap">小旗子</span>
              </button>

              <button
                onClick={() => {
                  sounds.playMagnifierChime?.();
                  setActiveTool('lenses');
                }}
                className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[64px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  activeTool === 'lenses'
                    ? 'bg-[#EAF1F5] border-[#3A6D8C] font-extrabold text-[#234358] shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35] hover:border-[#8AAEC3]'
                }`}
                aria-label="选择工具：三个镜头"
              >
                <Eye className="w-5 h-5 mx-auto mb-1 text-[#3A6D8C]" />
                <span className="text-xs sm:text-sm font-bold block whitespace-nowrap">三个镜头</span>
              </button>

              <button
                onClick={() => {
                  sounds.playCoinFlip();
                  setActiveTool('coin');
                }}
                className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[64px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  activeTool === 'coin'
                    ? 'bg-[#EBF2EA] border-[#3B6E4C] font-extrabold text-[#254A33] shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35] hover:border-[#8EB296]'
                }`}
                aria-label="选择工具：双面币"
              >
                <Coins className="w-5 h-5 mx-auto mb-1 text-[#3B6E4C]" />
                <span className="text-xs sm:text-sm font-bold block whitespace-nowrap">双面币</span>
              </button>

              <button
                onClick={() => {
                  sounds.playScaleClink();
                  setActiveTool('scale');
                }}
                className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile min-h-[64px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  activeTool === 'scale'
                    ? 'bg-[#ECEFF6] border-[#4A5580] font-extrabold text-[#2C365C] shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35] hover:border-[#96A1C7]'
                }`}
                aria-label="选择工具：小天平"
              >
                <Scale className="w-5 h-5 mx-auto mb-1 text-[#4A5580]" />
                <span className="text-xs sm:text-sm font-bold block whitespace-nowrap">小天平</span>
              </button>

              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setActiveTool('fence');
                }}
                className={`min-w-[56px] motion-reduce:transition-none qy-3d-wood-tile col-span-2 sm:col-span-1 min-h-[64px] p-2.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  activeTool === 'fence'
                    ? 'bg-[#F6ECE8] border-[#B85F52] font-extrabold text-[#6D342B] shadow-xs'
                    : 'qy-glass-wood border-[#CBBBA0] text-[#463E35] hover:border-[#C98E80]'
                }`}
                aria-label="选择工具：安全围栏"
              >
                <ShieldAlert className="w-5 h-5 mx-auto mb-1 text-[#B85F52]" />
                <span className="text-xs sm:text-sm font-bold block whitespace-nowrap">安全围栏</span>
              </button>
            </div>

            {/* TOOL 1: 小旗子 */}
            {activeTool === 'flag' && (
              <div className="qy-glass-wood qy-3d-book-stack p-4 sm:p-5 rounded-2xl border border-[#CFA66B]/85 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-[#5A3F1B] flex items-center gap-2">
                    <Flag className="w-4 h-4 text-[#C2813B]" />
                    小旗子：挂在事上的 vs 挂在人身上的
                  </h4>
                  <button
                    onClick={() => handleSpeak("小旗子：挂在事上的要清楚，比如打人不可以；挂在人身上的可以摘下来，比如他是坏孩子只是一个标签。")}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 text-[#5A3F1B] hover:bg-[#F8F0DF] rounded-xl flex items-center justify-center cursor-pointer"
                    aria-label="听一听小旗子工具说明"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-[#F8F0DF] rounded-xl border border-[#CFA66B]/80">
                    <span className="font-bold text-[#5A3F1B] block mb-1">🚩 挂在事上的旗子（要清楚）：</span>
                    <p className="text-[#463E35] leading-relaxed font-medium">
                      “打人不可以”、“说谎害人不可以”。规矩要清清楚楚。
                    </p>
                  </div>

                  <div className="p-3 bg-[#FAF7F0] rounded-xl border border-[#CBBBA0]">
                    <span className="font-bold text-[#463E35] block mb-1">🏷️ 挂在人身上的旗子（可以摘）：</span>
                    <p className="text-[#5B5248] leading-relaxed font-medium">
                      “他是坏孩子”、“我是可怜的孩子”。一个人身上有许多面旗子，没有哪一面是他的全部！
                    </p>
                  </div>
                </div>

                {/* Interactive Flag Removal */}
                <div className="p-4 qy-glass-wood bg-[#F8F0DF]/70 rounded-2xl border border-[#CFA66B]/80 text-center">
                  <p className="text-xs text-[#5B5248] font-bold mb-3">动动手：试试把贴在提莫小兔身上的标签旗子摘下来</p>
                  <div className="inline-flex flex-col items-center gap-2">
                    <div className="qy-3d-standee w-20 h-20 bg-[#FAF7F0] rounded-full flex items-center justify-center border-2 border-[#CFA66B] shadow-xs p-1">
                      <img
                        src="/visual-v2/storybook-v3/cast/timo_rabbit.webp"
                        alt="小兔子提莫"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied === 'true') return;
                          img.dataset.fallbackApplied = 'true';
                          img.src = '/visual-v2/storybook-v3/props/fallback_portrait_calm.webp';
                        }}
                        className="w-16 h-16 object-contain"
                      />
                    </div>
                    {personFlagRemoved ? (
                      <div className="bg-[#EBF2EA] border border-[#8EB296] text-[#254A33] px-3 py-1 rounded-full text-xs font-bold animate-in zoom-in">
                        ✨ 旗子摘下啦：小兔子只是今天有点着急，他正在学着控制脾气！
                      </div>
                    ) : (
                      <div className="bg-[#F6ECE8] border border-[#C98E80] text-[#6D342B] px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 animate-pulse motion-reduce:animate-none">
                        🚩 贴着的标签：“坏脾气兔子”
                      </div>
                    )}
                    <button
                      onClick={() => {
                        sounds.playWoodLatch?.();
                        sounds.playBell();
                        setPersonFlagRemoved(!personFlagRemoved);
                      }}
                      className="qy-3d-wood-tile motion-reduce:transition-none mt-2 min-h-[56px] min-w-[56px] px-4 py-2 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] rounded-xl text-xs font-black shadow-xs transition-colors flex items-center justify-center cursor-pointer"
                    >
                      {personFlagRemoved ? '重新贴上看看对比' : '点我把标签旗子摘下来！'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TOOL 2: 三个镜头 */}
            {activeTool === 'lenses' && (
              <div className="qy-glass-wood qy-3d-book-stack p-4 sm:p-5 rounded-2xl border border-[#8AAEC3]/85 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-[#234358] flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#3A6D8C]" />
                    三个镜头：退后一步的切换魔法
                  </h4>
                  <button
                    onClick={() => handleSpeak("三个镜头：我的眼睛、他的眼睛、天上的眼睛。点一下切换，把镜头拉到天上看看自己！")}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 text-[#234358] hover:bg-[#EAF1F5] rounded-xl flex items-center justify-center cursor-pointer"
                    aria-label="听一听三个镜头工具说明"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      sounds.playMagnifierChime?.();
                      setCurrentLens('my');
                    }}
                    className={`min-w-[56px] motion-reduce:transition-none qy-3d-clay-pill min-h-[56px] p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      currentLens === 'my'
                        ? 'bg-[#EAF1F5] border-[#3A6D8C] text-[#234358] font-black shadow-xs'
                        : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'
                    }`}
                  >
                    <span className="text-base block mb-1">👀</span>
                    <span className="text-xs">我的眼睛</span>
                  </button>

                  <button
                    onClick={() => {
                      sounds.playMagnifierChime?.();
                      setCurrentLens('his');
                    }}
                    className={`min-w-[56px] motion-reduce:transition-none qy-3d-clay-pill min-h-[56px] p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      currentLens === 'his'
                        ? 'bg-[#EBF2EA] border-[#3B6E4C] text-[#254A33] font-black shadow-xs'
                        : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'
                    }`}
                  >
                    <span className="text-base block mb-1">🧑‍🤝‍🧑</span>
                    <span className="text-xs">他的眼睛</span>
                  </button>

                  <button
                    onClick={() => {
                      sounds.playMagnifierChime?.();
                      sounds.playBell();
                      setCurrentLens('sky');
                    }}
                    className={`min-w-[56px] motion-reduce:transition-none qy-3d-clay-pill min-h-[56px] p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                      currentLens === 'sky'
                        ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] font-black shadow-xs'
                        : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#5B5248]'
                    }`}
                  >
                    <span className="text-base block mb-1">☁️</span>
                    <span className="text-xs">天上的眼睛</span>
                  </button>
                </div>

                <div className="p-4 bg-[#FAF7F0] rounded-2xl border border-[#8AAEC3]/70 text-xs sm:text-sm">
                  {currentLens === 'my' && (
                    <div className="animate-in fade-in">
                      <strong className="text-[#234358] block mb-1">【我的眼睛】：</strong>
                      <p className="text-[#463E35]">“我辛辛苦苦搭的积木城堡被撞塌了，我好气啊！我想大喊大叫！”</p>
                    </div>
                  )}
                  {currentLens === 'his' && (
                    <div className="animate-in fade-in">
                      <strong className="text-[#254A33] block mb-1">【他的眼睛】：</strong>
                      <p className="text-[#463E35]">“他刚才在急着捡皮球，没看清脚下，他现在也很害怕我会打他，呆在原地。”</p>
                    </div>
                  )}
                  {currentLens === 'sky' && (
                    <div className="animate-in fade-in">
                      <strong className="text-[#5A3F1B] block mb-1">【天上的眼睛（退后一步）】：</strong>
                      <p className="text-[#463E35] leading-relaxed">
                        “从天上往下看：两个小朋友站在积木旁。一个是气红了脸的我，头顶有一朵雷雨云；一个是害怕的他。城堡塌了是事实，但我们俩都还可以重新做选择。”
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TOOL 3: 双面币 (3D Coin Flip) */}
            {activeTool === 'coin' && (
              <div className="qy-glass-wood qy-3d-book-stack p-4 sm:p-5 rounded-2xl border border-[#8EB296]/85 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-[#254A33] flex items-center gap-2">
                    <Coins className="w-4 h-4 text-[#3B6E4C]" />
                    双面币：翻过来看另一面（只问对谁好、对谁不好）
                  </h4>
                  <button
                    onClick={() => handleSpeak("双面币：翻翻看！只问对谁好、对谁不好、什么时候，不问可不可以。")}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 text-[#254A33] hover:bg-[#EBF2EA] rounded-xl flex items-center justify-center cursor-pointer"
                    aria-label="听一听双面币工具说明"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 bg-[#EBF2EA]/70 rounded-2xl border border-[#8EB296]/70 flex flex-col items-center perspective-[900px]">
                  <button
                    onClick={() => {
                      sounds.playCoinFlip();
                      setCoinSide(coinSide === 'front' ? 'back' : 'front');
                    }}
                    style={
                      reducedMotion
                        ? undefined
                        : {
                            transformStyle: 'preserve-3d',
                            transform:
                              coinSide === 'back'
                                ? 'rotateY(180deg) scale(1.03)'
                                : 'rotateY(0deg)',
                          }
                    }
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] motion-reduce:transition-none w-28 h-28 rounded-full bg-linear-to-tr from-[#C2813B] via-[#F2D59B] to-[#DFB468] border-4 border-[#8C6239] shadow-lg flex flex-col items-center justify-center p-2 text-center transition-transform duration-500 cursor-pointer ring-4 ring-[#FAF7F0]/80"
                  >
                    <div
                      style={
                        reducedMotion
                          ? undefined
                          : {
                              transform:
                                coinSide === 'back'
                                  ? 'rotateY(180deg) translateZ(4px)'
                                  : 'translateZ(4px)',
                            }
                      }
                      className="flex flex-col items-center justify-center"
                    >
                      <span className="text-xs font-black text-[#4B3214]">
                        {coinSide === 'front' ? '正面 (下雨天)' : '反面 (下雨天)'}
                      </span>
                      <span className="text-xs text-[#5A3F1B] font-bold mt-1 block">点我翻转 🪙</span>
                    </div>
                  </button>

                  <div className="qy-3d-book-stack mt-4 p-3 bg-[#FAF7F0] rounded-2xl border border-[#8EB296]/75 text-xs w-full text-center space-y-3">
                    <div className="rounded-xl overflow-hidden border border-[#CBBBA0]">
                      <RainWeatherIllustration focusSide={coinSide === 'front' ? 'frog' : 'rabbit'} className="w-full h-32 sm:h-36 object-cover" />
                    </div>

                    {coinSide === 'front' ? (
                      <p className="text-[#463E35] font-medium">
                        <strong className="text-[#254A33]">【对谁好】：</strong>农民伯伯的庄稼喝足了水，荷花池塘里的小青蛙开心极了！
                      </p>
                    ) : (
                      <p className="text-[#463E35] font-medium">
                        <strong className="text-[#8E4337]">【对谁不好】：</strong>准备野餐的小兔子不能去草地放风筝了，小翅膀湿漉漉的。
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TOOL 4: 小天平 (3D Brass Balance Scale) */}
            {activeTool === 'scale' && (
              <div className="qy-glass-wood qy-3d-book-stack p-4 sm:p-5 rounded-2xl border border-[#96A1C7]/85 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-[#2C365C] flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#4A5580]" />
                    小天平：掂量好处与代价
                  </h4>
                  <button
                    onClick={() => handleSpeak("小天平：把不同的做法放上去，看各自的好处与代价。自己选，自己担。")}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 text-[#2C365C] hover:bg-[#ECEFF6] rounded-xl flex items-center justify-center cursor-pointer"
                    aria-label="听一听小天平工具说明"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                {/* Animated Interactive 3D Brass Balance Scale Diorama */}
                <div
                  data-3d-stage="true"
                  data-reduced-motion={reducedMotion ? 'true' : 'false'}
                  onPointerDown={(e) => handleStagePointer('scale', 4, e)}
                  onPointerMove={(e) => handleStagePointer('scale', 4, e)}
                  onPointerUp={resetStagePointer}
                  onPointerCancel={resetStagePointer}
                  onPointerLeave={resetStagePointer}
                  className="qy-3d-diorama-stage touch-pan-y overflow-hidden p-3 bg-[#FAF7F0] rounded-2xl border border-[#CFA66B]/70"
                >
                  <div className="qy-3d-diorama-plane relative flex flex-col items-center gap-2" style={getPlaneStyle('scale')}>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                      <div className="qy-3d-specular" style={getSpecularStyle('scale')} />
                    </div>
                    <div className="qy-3d-midground relative z-10 flex justify-center w-full">
                      <svg
                        viewBox="0 0 240 120"
                        data-testid="detective-interactive-scale"
                        data-scale-tilt={scaleTilt}
                        role="img"
                        aria-label="互动黄铜小天平，点按两侧做法托盘观察倾斜"
                        className="qy-3d-standee w-60 sm:w-68 h-30 sm:h-34 overflow-visible drop-shadow-xs"
                      >
                        <rect x="86" y="102" width="68" height="10" rx="5" fill="#8C6239" stroke="#5A3F1B" strokeWidth="1.5" />
                        <rect x="115" y="34" width="10" height="70" rx="4" fill="#CFA66B" stroke="#7A5423" strokeWidth="1.5" />
                        <circle cx="120" cy="34" r="6.5" fill="#DFB468" stroke="#7A5423" strokeWidth="1.6" />
                        <g
                          style={
                            reducedMotion
                              ? {
                                  transformOrigin: '120px 34px',
                                  transform: `rotate(${scaleTilt === 'left' ? -10 : scaleTilt === 'right' ? 10 : 0}deg)`,
                                }
                              : {
                                  transformOrigin: '120px 34px',
                                  transform: `rotate(${scaleTilt === 'left' ? -10 : scaleTilt === 'right' ? 10 : 0}deg)`,
                                  transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                                }
                          }
                        >
                          <line x1="46" y1="34" x2="194" y2="34" stroke="#8C6239" strokeWidth="4.5" strokeLinecap="round" />
                          {/* Left pan */}
                          <line x1="50" y1="34" x2="36" y2="68" stroke="#9A7B5C" strokeWidth="1.5" />
                          <line x1="50" y1="34" x2="64" y2="68" stroke="#9A7B5C" strokeWidth="1.5" />
                          <path d="M 28 68 Q 50 82 72 68 Z" fill={scaleTilt === 'left' ? '#E9A497' : '#EFECE5'} stroke="#8E4337" strokeWidth="1.6" />
                          <text x="50" y="60" textAnchor="middle" fontSize="14" fontWeight="900" fill="#6D342B">发脾气</text>
                          {/* Right pan */}
                          <line x1="190" y1="34" x2="176" y2="68" stroke="#9A7B5C" strokeWidth="1.5" />
                          <line x1="190" y1="34" x2="204" y2="68" stroke="#9A7B5C" strokeWidth="1.5" />
                          <path d="M 168 68 Q 190 82 212 68 Z" fill={scaleTilt === 'right' ? '#8EB296' : '#EFECE5'} stroke="#254A33" strokeWidth="1.6" />
                          <text x="190" y="60" textAnchor="middle" fontSize="14" fontWeight="900" fill="#254A33">先表达</text>
                        </g>
                      </svg>
                    </div>
                    <div className="qy-3d-foreground relative z-10 flex flex-wrap items-center justify-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playScaleClink();
                          setScaleTilt('left');
                        }}
                        className="min-w-[56px] qy-3d-wood-tile focus-visible:ring-4 focus-visible:ring-[#C98E80] min-h-[56px] px-3 py-1.5 rounded-xl bg-[#F6ECE8] hover:bg-[#EDD8D0] border border-[#C98E80] text-[#6D342B] font-black cursor-pointer transition-all"
                      >
                        把“发脾气”放左边
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playWoodClack?.();
                          setScaleTilt('balanced');
                        }}
                        className="min-w-[56px] qy-3d-wood-tile focus-visible:ring-4 focus-visible:ring-[#CBBBA0] min-h-[56px] px-3 py-1.5 rounded-xl bg-[#EFECE5] hover:bg-[#E4DFD4] border border-[#CBBBA0] text-[#463E35] font-bold cursor-pointer transition-all"
                      >
                        平放看看
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playScaleClink();
                          setScaleTilt('right');
                        }}
                        className="min-w-[56px] qy-3d-wood-tile focus-visible:ring-4 focus-visible:ring-[#8EB296] min-h-[56px] px-3 py-1.5 rounded-xl bg-[#EBF2EA] hover:bg-[#DCEBD9] border border-[#8EB296] text-[#254A33] font-black cursor-pointer transition-all"
                      >
                        把“先表达”放右边
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playScaleClink();
                      setScaleTilt('left');
                    }}
                    className={`min-w-[56px] qy-3d-wood-tile min-h-[56px] p-3.5 rounded-2xl border text-left cursor-pointer ${
                      scaleTilt === 'left'
                        ? 'bg-[#F6ECE8] border-[#B85F52] shadow-xs'
                        : 'bg-[#FAF7F0] border-[#CBBBA0]'
                    }`}
                  >
                    <span className="font-black text-[#6D342B] block mb-1">⚖️ 盘子左边：大声发脾气扔东西</span>
                    <p className="text-[#463E35]">好处：心里的怒气瞬间冲出来了</p>
                    <p className="text-[#8E4337] mt-0.5 font-bold">代价：吓到朋友，玩具可能坏掉，事情还是没解决</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playScaleClink();
                      setScaleTilt('right');
                    }}
                    className={`min-w-[56px] qy-3d-wood-tile min-h-[56px] p-3.5 rounded-2xl border text-left cursor-pointer ${
                      scaleTilt === 'right'
                        ? 'bg-[#EBF2EA] border-[#3B6E4C] shadow-xs'
                        : 'bg-[#FAF7F0] border-[#CBBBA0]'
                    }`}
                  >
                    <span className="font-black text-[#254A33] block mb-1">⚖️ 盘子右边：深呼吸两口并说“我不喜欢这样”</span>
                    <p className="text-[#254A33] font-bold">好处：对方听懂了我的边界，我保护了自己</p>
                    <p className="text-[#5B5248] mt-0.5">代价：需要忍住前3秒的冲动</p>
                  </button>
                </div>
              </div>
            )}

            {/* TOOL 5: 围栏 (FENCE) */}
            {activeTool === 'fence' && (
              <div className="qy-glass-wood qy-3d-book-stack p-4 sm:p-5 rounded-2xl border-2 border-[#C98E80] space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-[#6D342B] flex items-center gap-2">
                    <ShieldAlert className="qy-3d-standee w-4 h-4 text-[#B85F52]" />
                    安全围栏：围栏里的事不上天平，直接说不！
                  </h4>
                  <button
                    onClick={() => handleSpeak("围栏里的事不上天平，直接说不！伤害身体、骗人害人、碰私处，一定要告诉信任的大人！")}
                    className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 text-[#6D342B] hover:bg-[#F6ECE8] rounded-xl flex items-center justify-center cursor-pointer"
                    aria-label="听一听安全围栏说明"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4 bg-[#F6ECE8] border border-[#C98E80] rounded-2xl text-xs space-y-2 text-[#6D342B]">
                  <p className="font-black">🚫 围栏里的铁律（绝对底线，不上天平掂量）：</p>
                  <ul className="list-disc pl-4 space-y-1 font-medium text-[#463E35]">
                    <li>故意伤害别人的身体（打人、推人、咬人）</li>
                    <li>骗人去害人、霸凌别的小朋友</li>
                    <li>碰别人的私处，或让任何人触碰我的私处</li>
                    <li>让我感到害怕、不舒服但有人让我保密的事情</li>
                  </ul>
                  <div className="mt-2 pt-2 border-t border-[#C98E80]/70 font-black text-[#8E4337]">
                    👉 遇到围栏里的事：不用掂量，直接大声说“不！”，并且立刻告诉可信赖的大人！
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: 三个分类盒子 ================= */}
        {activeTab === 'threeBoxes' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-3.5 rounded-2xl border border-[#CBBBA0] flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-[#2A2622]">木质分类收纳匣 · 三个分类盒子</h4>
                <p className="text-xs text-[#5B5248]">把线索卡片放进对应木匣，分清事实、感受与猜测</p>
              </div>
              <button
                onClick={() => handleSpeak("把卡片分进三个盒子：看得见的、心里的、脑子猜的。")}
                className="qy-3d-clay-pill p-2 text-[#5A3F1B] hover:bg-[#F8F0DF] rounded-xl min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                aria-label="朗读三个分类盒子说明"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            {/* Three Tactile Recessed 3D Wood-Grain Sorting Crates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="qy-3d-book-stack p-3 bg-[#EBF2EA] border-2 border-[#8EB296] rounded-2xl shadow-[inset_0_3px_10px_rgba(37,74,51,0.14),0_4px_0_rgba(59,110,76,0.22)] flex sm:flex-col items-center sm:justify-center gap-2 sm:gap-0.5 text-left sm:text-center">
                <span className="qy-3d-standee text-xl block shrink-0">👀</span>
                <div>
                  <span className="text-xs font-black text-[#254A33] block">
                    眼见事实木匣 · 看得见的 ({boxItems.filter((item) => item.placed === 'visible').length})
                  </span>
                  <span className="text-xs text-[#3B6E4C] font-bold">真实发生的事实</span>
                </div>
              </div>

              <div className="qy-3d-book-stack p-3 bg-[#F6ECE8] border-2 border-[#C98E80] rounded-2xl shadow-[inset_0_3px_10px_rgba(109,52,43,0.14),0_4px_0_rgba(142,67,55,0.22)] flex sm:flex-col items-center sm:justify-center gap-2 sm:gap-0.5 text-left sm:text-center">
                <span className="qy-3d-standee text-xl block shrink-0">💓</span>
                <div>
                  <span className="text-xs font-black text-[#6D342B] block">
                    内心感受锦盒 · 心里的 ({boxItems.filter((item) => item.placed === 'heart').length})
                  </span>
                  <span className="text-xs text-[#8E4337] font-bold">当下的身体与情绪感受</span>
                </div>
              </div>

              <div className="qy-3d-book-stack p-3 bg-[#F8F0DF] border-2 border-[#CFA66B] rounded-2xl shadow-[inset_0_3px_10px_rgba(90,63,27,0.14),0_4px_0_rgba(166,110,46,0.22)] flex sm:flex-col items-center sm:justify-center gap-2 sm:gap-0.5 text-left sm:text-center">
                <span className="qy-3d-standee text-xl block shrink-0">💭</span>
                <div>
                  <span className="text-xs font-black text-[#5A3F1B] block">
                    脑中猜测云朵篮 · 猜的 ({boxItems.filter((item) => item.placed === 'guess').length})
                  </span>
                  <span className="text-xs text-[#7A5423] font-bold">大脑编造的故事/猜测</span>
                </div>
              </div>
            </div>

            {boxFeedback ? (
              <div
                data-testid="three-boxes-feedback"
                role="status"
                aria-live="polite"
                className={`p-3 rounded-2xl border text-xs font-bold leading-relaxed transition-all ${
                  boxFeedback.isMatch
                    ? 'bg-[#EBF2EA] border-[#8EB296] text-[#254A33]'
                    : 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B]'
                }`}
              >
                {boxFeedback.message}
              </div>
            ) : null}

            {/* Items to sort */}
            <div className="space-y-2 pt-2">
              {boxItems.map((item) => (
                <div
                  data-testid={`classification-box-${item.id}`}
                  key={item.id}
                  className="qy-glass-wood qy-3d-book-stack p-3 rounded-2xl border border-[#CBBBA0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-2xs"
                >
                  <span className="text-xs sm:text-sm font-medium text-[#2A2622] flex items-center gap-1.5">
                    {item.placed === item.target ? (
                      <CheckCircle2 className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                    ) : null}
                    {item.placed && item.placed !== item.target ? (
                      <Info
                        className="w-4 h-4 text-[#C2813B] shrink-0"
                        aria-label="再想一想提示"
                      />
                    ) : null}
                    {item.text}
                  </span>

                  <div className="flex flex-wrap gap-2 w-full sm:w-auto sm:max-w-[55%]">
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceBox(item.id, 'visible');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'visible'
                          ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                          : 'bg-[#EBF2EA] text-[#254A33] border-[#8EB296] hover:bg-[#DCEBD9]'
                      }`}
                    >
                      看得见
                    </button>
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceBox(item.id, 'heart');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'heart'
                          ? 'bg-[#B85F52] text-[#FAF7F0] border-[#8E4337]'
                          : 'bg-[#F6ECE8] text-[#6D342B] border-[#C98E80] hover:bg-[#EDD8D0]'
                      }`}
                    >
                      心里的
                    </button>
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceBox(item.id, 'guess');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'guess'
                          ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8C6239]'
                          : 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B] hover:bg-[#F0DFBE]'
                      }`}
                    >
                      猜的
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 3: 责任圈拼图 ================= */}
        {activeTab === 'circles' && (
          <div className="space-y-4">
            <div className="qy-glass-wood qy-3d-book-stack p-3.5 rounded-2xl border border-[#CBBBA0] flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-[#2A2622]">责任圈同心图谱</h4>
                <p className="text-xs text-[#5B5248]">有些事我能做，有些事可以商量，还有些事不用我负责</p>
              </div>
              <button
                onClick={() => handleSpeak("大人的事归大人管，我可以照顾自己，也可以和大人商量。下不下雨、别人怎么想，不需要我来负责。")}
                className="qy-3d-clay-pill p-2 text-[#5A3F1B] hover:bg-[#F8F0DF] rounded-xl min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer"
                aria-label="朗读责任圈拼图说明"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            {/* Stepped Concentric 3D Responsibility Garden Mat + 4 Zones */}
            <div
              data-3d-stage="true"
              data-diorama-depth="deep"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('circles', 4.5, e)}
              onPointerMove={(e) => handleStagePointer('circles', 4.5, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-3.5 rounded-2xl border border-[#CBBBA0]/80"
            >
              <div className="qy-3d-diorama-plane relative flex flex-col sm:flex-row items-center gap-4" style={getPlaneStyle('circles')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('circles')} />
                </div>

                <div className="qy-3d-midground relative z-10 flex flex-col items-center gap-2 shrink-0">
                  <div className="qy-3d-backdrop relative w-48 h-48 rounded-full bg-[#EAF1F5] border-2 border-[#8AAEC3]/70 p-2.5 flex items-center justify-center shadow-[0_6px_0_rgba(58,109,140,0.16)]">
                    <div className="qy-3d-midground w-full h-full rounded-full bg-[#EBF2EA] border-2 border-[#8EB296]/80 p-2 flex items-center justify-center shadow-[0_4px_0_rgba(59,110,76,0.16)]">
                      <div className="qy-3d-foreground qy-3d-standee w-full h-full rounded-full bg-[#FAF7F0] border-2 border-[#CFA66B] p-2 flex items-center justify-center shadow-inner">
                        <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                          <img
                            src="/visual-v2/storybook-v5/props/detective_garden_rings_mat.webp"
                            alt="责任花园三圈小垫子：里面我的事、中间一起商量、外面大人的决定"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fallbackApplied === 'true') return;
                              img.dataset.fallbackApplied = 'true';
                              img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                            }}
                            className="w-full h-full object-contain pointer-events-none select-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="qy-3d-foreground flex flex-wrap items-center justify-center gap-1.5">
                    <span className={`qy-3d-clay-pill px-2.5 py-0.5 rounded-full text-xs font-black border ${activeCircleZone === 'mine' ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B]' : 'bg-[#FAF7F0] border-[#CFA66B]/60 text-[#5A3F1B]'}`}>
                      内圈：我的事
                    </span>
                    <span className={`qy-3d-clay-pill px-2.5 py-0.5 rounded-full text-xs font-black border ${activeCircleZone === 'together' ? 'bg-[#D6EAD8] border-[#3B6E4C] text-[#254A33]' : 'bg-[#EBF2EA] border-[#8EB296]/70 text-[#254A33]'}`}>
                      中圈：一起商量
                    </span>
                    <span className={`qy-3d-clay-pill px-2.5 py-0.5 rounded-full text-xs font-black border ${activeCircleZone === 'adult' || activeCircleZone === 'outside' ? 'bg-[#D8E7F0] border-[#3A6D8C] text-[#234358]' : 'bg-[#EAF1F5] border-[#8AAEC3]/70 text-[#234358]'}`}>
                      外圈：大人的决定
                    </span>
                  </div>
                </div>

                <div className="qy-3d-midground relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 w-full">
                  <div className="qy-3d-book-stack p-2.5 bg-[#ECEFF6] border-1.5 border-[#96A1C7] rounded-xl text-left">
                    <span className="text-xs font-black text-[#2C365C] block">大人的事</span>
                    <span className="text-xs text-[#4A5580] leading-relaxed block">
                      大人之间的决定、工作与家务大事<span className="whitespace-nowrap">（不用我扛）</span>
                    </span>
                  </div>
                  <div className="qy-3d-book-stack p-2.5 bg-[#F8F0DF] border-1.5 border-[#CFA66B] rounded-xl text-left">
                    <span className="text-xs font-black text-[#5A3F1B] block">我的事</span>
                    <span className="text-xs text-[#7A5423]">玩耍、表达感受、早睡早起</span>
                  </div>
                  <div className="qy-3d-book-stack p-2.5 bg-[#EBF2EA] border-1.5 border-[#8EB296] rounded-xl text-left">
                    <span className="text-xs font-black text-[#254A33] block">一起商量的事</span>
                    <span className="text-xs text-[#3B6E4C]">周末去哪玩、出门带什么</span>
                  </div>
                  <div className="qy-3d-book-stack p-2.5 bg-[#EAF1F5] border-1.5 border-[#8AAEC3] rounded-xl text-left">
                    <span className="text-xs font-black text-[#234358] block">我决定不了的事</span>
                    <span className="text-xs text-[#3A6D8C]">下不下雨、别人怎么想</span>
                  </div>
                </div>
              </div>
            </div>

            {circleFeedback ? (
              <div
                data-testid="responsibility-circle-feedback"
                role="status"
                aria-live="polite"
                className={`p-3 rounded-2xl border text-xs font-bold leading-relaxed transition-all ${
                  circleFeedback.isMatch
                    ? 'bg-[#EBF2EA] border-[#8EB296] text-[#254A33]'
                    : circleFeedback.isSafetyGuard
                      ? 'bg-[#F6ECE8] border-2 border-[#C98E80] text-[#6D342B]'
                      : 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B]'
                }`}
              >
                {circleFeedback.message}
              </div>
            ) : null}

            {/* Items */}
            <div className="space-y-2 pt-2">
              {circleItems.map((item) => (
                <div
                  data-testid={`classification-circle-${item.id}`}
                  key={item.id}
                  className="qy-glass-wood qy-3d-book-stack p-3 rounded-2xl border border-[#CBBBA0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-2xs"
                >
                  <span className="text-xs sm:text-sm font-medium text-[#2A2622] flex items-center gap-1.5">
                    {item.placed === item.target ? (
                      <CheckCircle2 className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                    ) : null}
                    {item.placed && item.placed !== item.target ? (
                      <Info
                        className="w-4 h-4 text-[#C2813B] shrink-0"
                        aria-label="再想一想提示"
                      />
                    ) : null}
                    {item.text}
                  </span>

                  <div className="flex flex-wrap gap-2 w-full sm:w-auto sm:max-w-[55%]">
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceCircle(item.id, 'adult');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'adult'
                          ? 'bg-[#4A5580] text-[#FAF7F0] border-[#2C365C]'
                          : 'bg-[#ECEFF6] text-[#2C365C] border-[#96A1C7] hover:bg-[#DDE3F0]'
                      }`}
                    >
                      大人的事
                    </button>
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceCircle(item.id, 'mine');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'mine'
                          ? 'bg-[#C2813B] text-[#FAF7F0] border-[#8C6239]'
                          : 'bg-[#F8F0DF] text-[#5A3F1B] border-[#CFA66B] hover:bg-[#F0DFBE]'
                      }`}
                    >
                      我的事
                    </button>
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceCircle(item.id, 'together');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] focus-visible:ring-4 flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        item.placed === 'together'
                          ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33]'
                          : 'bg-[#EBF2EA] text-[#254A33] border-[#8EB296] hover:bg-[#DCEBD9]'
                      }`}
                    >
                      一起商量
                    </button>
                    <button
                      onClick={() => {
                        sounds.playWoodClack?.();
                        handlePlaceCircle(item.id, 'outside');
                      }}
                      className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer focus-visible:ring-4 ${
                        item.placed === 'outside'
                          ? 'bg-[#3A6D8C] text-[#FAF7F0] border-[#234358]'
                          : 'bg-[#EAF1F5] text-[#234358] border-[#8AAEC3] hover:bg-[#DAE8F0]'
                      }`}
                    >
                      我决定不了
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 4: 退后一步的四级台阶 ================= */}
        {activeTab === 'fourSteps' && (
          <div className="space-y-4">
            <div
              data-3d-stage="true"
              data-reduced-motion={reducedMotion ? 'true' : 'false'}
              onPointerDown={(e) => handleStagePointer('steps', 4, e)}
              onPointerMove={(e) => handleStagePointer('steps', 4, e)}
              onPointerUp={resetStagePointer}
              onPointerCancel={resetStagePointer}
              onPointerLeave={resetStagePointer}
              className="qy-glass-wood qy-3d-diorama-stage touch-pan-y overflow-hidden p-3.5 rounded-2xl border border-[#8EB296]"
            >
              <div className="qy-3d-diorama-plane relative space-y-2.5" style={getPlaneStyle('steps')}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
                  <div className="qy-3d-specular" style={getSpecularStyle('steps')} />
                </div>
                <div className="qy-3d-foreground relative z-10">
                  <h4 className="text-sm font-black text-[#254A33]">森林踏脚石步道 · 退后一步的四级台阶</h4>
                  <p className="text-xs text-[#3B6E4C]">顺着苔藓踏脚石慢慢退后一步，把“我”和“我的情绪”分开</p>
                </div>
                <div className="qy-3d-midground relative z-10">
                  <svg
                    viewBox="0 0 360 92"
                    data-testid="detective-stepping-stones-svg"
                    role="img"
                    aria-label="森林踏脚石路径，小兔子正沿着四级台阶退后一步"
                    className="w-full h-22 bg-[#F4F8F2] rounded-xl border border-[#8EB296]/70"
                  >
                    <path d="M 30 62 Q 110 46 180 58 T 330 50" fill="none" stroke="#B7D2C3" strokeWidth="14" strokeLinecap="round" opacity="0.55" />
                    {[1, 2, 3, 4].map((stepNum, idx) => {
                      const sx = 54 + idx * 84;
                      const sy = idx % 2 === 0 ? 58 : 50;
                      const isCurrent = currentStep === stepNum;
                      return (
                        <g
                          key={stepNum}
                          role="button"
                          tabIndex={0}
                          aria-label={`跳到第 ${stepNum} 级台阶`}
                          onClick={() => {
                            sounds.playWoodLatch?.();
                            setCurrentStep(stepNum);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              sounds.playWoodLatch?.();
                              setCurrentStep(stepNum);
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <ellipse
                            cx={sx}
                            cy={sy}
                            rx="38"
                            ry="17"
                            fill={isCurrent ? '#8EB296' : '#EBF2EA'}
                            stroke={isCurrent ? '#254A33' : '#6F8E6F'}
                            strokeWidth={isCurrent ? '2.4' : '1.5'}
                          />
                          <text x={sx} y={sy + 6} textAnchor="middle" fontSize="18" fontWeight="900" fill={isCurrent ? '#FAF7F0' : '#254A33'}>
                            台阶 {stepNum}
                          </text>
                        </g>
                      );
                    })}
                    <image
                      href="/visual-v2/storybook-v3/cast/timo_rabbit.webp"
                      x={54 + (currentStep - 1) * 84 - 18}
                      y={currentStep % 2 === 1 ? 10 : 4}
                      width="36"
                      height="36"
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  step: 1,
                  title: '台阶一 · 命名',
                  where: '情绪天气站',
                  childSays: '“我现在像一团红云，肚子里热热的”',
                  desc: '给情绪起名字，指出身体哪里有感觉。'
                },
                {
                  step: 2,
                  title: '台阶二 · 看变化',
                  where: '情绪天气站、心情小盒子',
                  childSays: '“刚才很气，现在深呼吸后没那么气了”',
                  desc: '比较“刚才”和“现在”，发现情绪会流动。'
                },
                {
                  step: 3,
                  title: '台阶三 · 听见想法',
                  where: '念头侦探社',
                  childSays: '“我脑子里在说：他是故意的”',
                  desc: '听见脑子里的小喇叭在说什么。'
                },
                {
                  step: 4,
                  title: '台阶四 · 想法不一定是真的',
                  where: '念头侦探社、三个镜头',
                  childSays: '“我猜他是故意的，但我并不确定”',
                  desc: '把“看到的”和“猜的”分开。'
                }
              ].map((s) => (
                <button
                  type="button"
                  key={s.step}
                  aria-pressed={currentStep === s.step}
                  onClick={() => {
                    sounds.playWoodLatch?.();
                    setCurrentStep(s.step);
                  }}
                  className={`qy-3d-wood-tile w-full min-h-[56px] min-w-[56px] text-left p-3.5 rounded-2xl border-1.5 cursor-pointer transition-all flex items-start gap-3 focus-visible:ring-4 focus-visible:ring-[#8EB296] ${
                    currentStep === s.step
                      ? 'bg-[#EBF2EA] border-[#3B6E4C] shadow-sm'
                      : 'qy-glass-wood border-[#CBBBA0] hover:border-[#8EB296]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                      currentStep === s.step
                        ? 'bg-[#3B6E4C] text-[#FAF7F0]'
                        : 'bg-[#FAF7F0] text-[#5A3F1B] border border-[#CFA66B]'
                    }`}
                  >
                    {s.step}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#254A33]">{s.title} · 在【{s.where}】练</span>
                      {currentStep === s.step && <span className="text-xs font-black text-[#3B6E4C] shrink-0">当前所在 🌿</span>}
                    </div>
                    <div className="text-xs font-bold text-[#2A2622] mt-1">
                      孩子的话：{s.childSays}
                    </div>
                    <div className="text-xs text-[#5B5248] mt-0.5">
                      {s.desc}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          {renderStorybookPageFooter({
            pageIndex: DETECTIVE_TABS.indexOf(activeTab),
            pageCount: DETECTIVE_TABS.length,
            onPrev: () => {
              sounds.playClick();
              const idx = DETECTIVE_TABS.indexOf(activeTab);
              setActiveTab(DETECTIVE_TABS[Math.max(0, idx - 1)]);
            },
            onNext: () => {
              sounds.playClick();
              const idx = DETECTIVE_TABS.indexOf(activeTab);
              setActiveTab(DETECTIVE_TABS[Math.min(DETECTIVE_TABS.length - 1, idx + 1)]);
            },
            prevAriaLabel: '上一页 · 念头侦探社',
            nextAriaLabel: '下一页 · 念头侦探社',
            pageDotLabels: ['第 1 页：工具箱', '第 2 页：分一分', '第 3 页：画圈圈', '第 4 页：退后四步']
          })}
        </div>
        </>
        )}
        </div>

        {/* Difficulty Breaker Modal */}
        <DifficultyBreakerModal
          isOpen={isBreakerOpen}
          onClose={() => setIsBreakerOpen(false)}
        />

        {/* Transfer Scenarios Modal */}
        <TransferScenariosModal
          isOpen={isTransferLabOpen}
          onClose={() => setIsTransferLabOpen(false)}
        />
      </div>
    </div>
  );
};
