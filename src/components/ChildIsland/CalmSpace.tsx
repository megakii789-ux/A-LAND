import React, { useState, useEffect, useRef } from 'react';
import {
  Wind,
  X,
  Heart,
  Volume2,
  VolumeX,
  Sparkles,
  ArrowLeft,
  Users,
  Pause,
  Play
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { LivingStorybookStageOverlay } from '../../visual-v2/LivingStorybookStageOverlay';
import { LANDMARK_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import { LocationBadgeIllustration } from './StoryGrove/StoryIllustrations';
import { Organic3DBreathingSphere } from './Organic3DBreathingSphere';
import { companionAvatarUrl } from '../../visual-v2/AlandVisualAssets';
import type { AnimalCompanionId } from '../../domain/personalization';
import {
  useModalReliability,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../common/StorybookPageDeck';
import {
  ensureGlobalScrollListeners,
  isScrollActivityLocked,
  isTouchPointerEvent,
  subscribeScrollReset,
} from '../../utils/scrollInteractionGuard';

interface CalmSpaceProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateHome?: () => void;
}

export const CalmSpace: React.FC<CalmSpaceProps> = ({
  isOpen,
  onClose,
  onNavigateHome
}) => {
  const appState = useApp();
  const { requestHug, isMuted, toggleMute } = appState;
  const companionId: AnimalCompanionId =
    (appState as unknown as { personalization?: { companionId?: AnimalCompanionId } })?.personalization?.companionId ??
    'guoguo_squirrel';

  // Breathing Rhythm State: 'inhale' (吸气) -> 'hold' (停一停) -> 'exhale' (呼气) -> 'rest' (休息)
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale' | 'rest'>('inhale');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [theme, setTheme] = useState<'grass' | 'bear' | 'balloon'>('grass');
  const [showAdultTips, setShowAdultTips] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sceneStageRef = useRef<HTMLDivElement>(null);
  const pondStageRef = useRef<HTMLDivElement>(null);
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    let mql: MediaQueryList | null = null;
    try {
      mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReduced(mql.matches);
    } catch {
      return;
    }
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql?.removeEventListener('change', handleChange);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(handleChange);
      return () => mql?.removeListener(handleChange);
    }
  }, []);

  const reducedMotion = Boolean(
    (appState as unknown as { reducedMotion?: boolean })?.reducedMotion || prefersReduced
  );
  const [pondTilt, setPondTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pondSpecular, setPondSpecular] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 35,
    active: false,
  });

  useModalReliability({
    isOpen,
    onClose,
    scrollRef,
    pageKey: theme
  });

  // Grounding sensory check state (3 Colors Grounding option)
  const [groundingColors, setGroundingColors] = useState<{ red: boolean; yellow: boolean; blue: boolean }>({
    red: false,
    yellow: false,
    blue: false
  });
  const [pinwheelSpinCount, setPinwheelSpinCount] = useState<number>(0);

  // Reset paused/phase state when closing so reopening starts calmly at inhale
  useEffect(() => {
    if (!isOpen) {
      setIsPaused(false);
      setPhase('inhale');
      setPondTilt({ x: 0, y: 0 });
      setPondSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [isOpen]);

  useEffect(() => {
    if (reducedMotion) {
      setPondTilt({ x: 0, y: 0 });
      setPondSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  }, [reducedMotion]);

  // Breathing Rhythm Timer Loop (Non-incentivized 4-2-4-2 rhythm, speech-coexisting attenuation)
  const resetPondPointer = () => {
    setPondTilt({ x: 0, y: 0 });
    setPondSpecular((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  useEffect(() => {
    ensureGlobalScrollListeners();
    return subscribeScrollReset(() => {
      resetPondPointer();
    });
  }, []);

  useEffect(() => {
    if (!isOpen || isPaused) return;

    let timer: NodeJS.Timeout;
    const triggerBreathingTone = (isInhale: boolean) => {
      const isSpeechActive =
        typeof speechNarrator.getSpeaking === 'function' ? speechNarrator.getSpeaking() : false;
      if (typeof sounds.playBreatheCoexisting === 'function') {
        sounds.playBreatheCoexisting(isInhale, isSpeechActive);
      } else {
        sounds.playBreathe(isInhale, isSpeechActive ? { duckFactor: 0.35, intensity: 0.9 } : undefined);
      }
    };

    if (phase === 'inhale') {
      triggerBreathingTone(true);
      timer = setTimeout(() => setPhase('hold'), 4000);
    } else if (phase === 'hold') {
      timer = setTimeout(() => setPhase('exhale'), 2000);
    } else if (phase === 'exhale') {
      triggerBreathingTone(false);
      timer = setTimeout(() => setPhase('rest'), 4000);
    } else if (phase === 'rest') {
      timer = setTimeout(() => setPhase('inhale'), 2000);
    }

    return () => clearTimeout(timer);
  }, [isOpen, phase, isPaused]);

  if (!isOpen) return null;

  const handleSpeakGuidance = (text: string) => {
    speechNarrator.speak(text, undefined, undefined, { speakerId: companionId });
  };

  const getPhaseText = () => {
    switch (phase) {
      case 'inhale':
        return '深深吸气... 肚子鼓起来';
      case 'hold':
        return '轻轻停一停... 感觉好安静';
      case 'exhale':
        return '缓缓呼气... 把烦恼吹出去';
      case 'rest':
        return '轻松休息... 身体松松的';
    }
  };

  const getScreenReaderAnnouncement = () => {
    if (isPaused) {
      return '呼吸引导已暂停。你可以随时点击继续按钮，跟随圆圈继续呼吸。';
    }
    switch (phase) {
      case 'inhale':
        return '请跟随圆圈，慢慢吸气，肚子像气球一样鼓起来。';
      case 'hold':
        return '请跟随圆圈，轻轻停一停，保住呼吸，感觉好安静。';
      case 'exhale':
        return '请跟随圆圈，缓缓呼气，把心里的烦恼轻轻吹出去。';
      case 'rest':
        return '请跟随圆圈，轻松休息片刻，身体松松的。';
    }
  };

  const getThemeEmoji = () => {
    switch (theme) {
      case 'grass':
        return phase === 'inhale' ? '🌿' : phase === 'exhale' ? '🍃' : '🌱';
      case 'bear':
        return phase === 'inhale' ? '🐻' : phase === 'exhale' ? '😴' : '🧸';
      case 'balloon':
        return phase === 'inhale' ? '🎈' : phase === 'exhale' ? '💨' : '✨';
    }
  };

  const calmSceneKey = isPaused ? 'paused' : phase === 'hold' ? 'inhale' : phase;

  const updatePondPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !pondStageRef.current || isScrollActivityLocked() || isTouchPointerEvent(e)) {
      if (isScrollActivityLocked() || isTouchPointerEvent(e)) {
        resetPondPointer();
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
    const rect = pondStageRef.current.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setPondTilt({
      x: Number((-ny * 4).toFixed(3)) || 0,
      y: Number((nx * 4).toFixed(3)) || 0,
    });
    setPondSpecular({
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
      active: true,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="绿草平静角"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/55 backdrop-blur-md p-2.5 sm:p-6 overflow-y-auto animate-in fade-in duration-300"
    >
      <div
        className="qy-paper-cream qy-landscape-scroll-modal border-2 border-[#8EB296]/85 rounded-[32px] max-w-2xl w-full shadow-2xl relative my-auto text-[#2A2622] flex flex-col max-h-[92dvh] overflow-hidden"
      >
        {/* Top Header & Controls: Row 1 (Icon + Pinyin/Title + Mute + Close), Row 2 (Full-width Badge + Subtitle) */}
        <div className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#8EB296]/40 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-2xl bg-[#EBF2EA] text-[#254A33] flex items-center justify-center p-1 shadow-inner shrink-0 border border-[#8EB296]">
                <LocationBadgeIllustration type="calm" className="w-full h-full" />
              </div>
              <div className="min-w-0 flex-1">
                <span
                  data-testid="v2-calm-header-pinyin"
                  className="text-xs font-bold text-[#3B6E4C] tracking-wide block leading-tight mb-0.5"
                >
                  {LANDMARK_PINYIN_LEXICON.calm.pinyin}
                </span>
                <h2 className="text-[17px] sm:text-2xl leading-snug font-black text-[#254A33]">
                  绿草平静角
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={toggleMute}
                className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] focus-visible:ring-4 flex items-center justify-center rounded-2xl border border-[#8EB296] bg-[#FAF7F0] hover:bg-[#EBF2EA] text-[#254A33] cursor-pointer"
                title={isMuted ? '取消静音，开启语音指导与呼吸音效' : '静音，关闭语音指导与呼吸音效'}
                aria-label={isMuted ? '取消静音，开启语音指导与呼吸音效' : '静音，关闭语音指导与呼吸音效'}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <button
                onClick={onClose}
                className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] focus-visible:ring-4 flex items-center justify-center rounded-2xl border border-[#CBBBA0] bg-[#FAF7F0] text-[#5B5248] hover:text-[#2A2622] hover:bg-[#EFECE5] cursor-pointer"
                aria-label="关闭绿草平静角，返回主页"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs bg-[#EBF2EA] text-[#254A33] border border-[#8EB296]/70 px-2.5 py-0.5 rounded-full font-bold shrink-0">
              非竞争 · 随时可离开
            </span>
            <p className="text-xs sm:text-sm text-[#5B5248] font-medium leading-snug">
              给心里的波浪留一点时间，跟着呼吸节律慢慢松开
            </p>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pb-6 space-y-5"
        >

        {/* 屏幕阅读器呼吸引导专属实时播报区 (Screen Reader Live Region) */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {getScreenReaderAnnouncement()}
        </div>

        {/* Wave 11: 绿草平静角动态暮光森林场景（外层裁剪 + 内层 preserve-3d 分离，含立体背景与前景伙伴牌） */}
        <div
          ref={sceneStageRef}
          data-testid="v2-modal-scene-stage-calm"
          data-calm-phase={calmSceneKey}
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          className="qy-3d-diorama-stage touch-pan-y relative w-full aspect-[16/9] max-h-48 rounded-[26px] overflow-hidden border-1.5 border-[#8EB296]/85 shadow-md bg-[#EBF2EA]"
        >
          <div className="qy-3d-diorama-plane relative w-full h-full">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: `url('/visual-v2/batch01r-art/scenes/calm_${calmSceneKey}_room_desktop.webp'), url('/visual-v2/scene-stage/scene_calm_corner.webp')`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center center',
                }}
                className={`qy-3d-backdrop absolute inset-0 ${reducedMotion ? '' : 'qy-scene-breathe'} transition-all duration-700`}
              />
              <div
                aria-hidden="true"
                style={{
                  backgroundImage: "url('/visual-v2/batch01r-art/layers/calm_front_canopy_desktop.webp')",
                  backgroundSize: 'cover',
                  backgroundPosition: 'center top',
                  opacity: 0.72,
                }}
                className="absolute inset-0 pointer-events-none"
              />
            </div>
            <LivingStorybookStageOverlay theme="calm_pond" compact={true} mode="ambient-only" />
            <div className="qy-3d-foreground qy-3d-standee flex items-center gap-2 absolute top-3 left-3 z-25 qy-glass-wood px-2.5 py-1.5 rounded-full border border-[#8EB296]/70">
              <img
                src={companionAvatarUrl(companionId)}
                alt=""
                aria-hidden="true"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackApplied === 'true') return;
                  img.dataset.fallbackApplied = 'true';
                  img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                }}
                className="w-8 h-8 rounded-full object-contain bg-[#FAF7F0]"
              />
              <span className="text-xs font-black text-[#254A33] pr-1">轻轻陪你呼吸</span>
            </div>
            <div className="qy-3d-foreground absolute bottom-2 inset-x-3 z-25 flex items-center justify-between text-xs font-black text-[#254A33]">
              <span className="px-3 py-1 rounded-full qy-glass-wood border border-[#8EB296]/75 shadow-2xs">
                🌿 暮光森林荷花池与暖光呼吸剧场
              </span>
              <span className="hidden sm:inline px-3 py-1 rounded-full qy-glass-wood border border-[#CFA66B]/75 text-[#5A3F1B] shadow-2xs">
                随时可以休息 · 无计分无压力
              </span>
            </div>
          </div>
        </div>

        {/* Theme Selector (Grass, Bear, Balloon) */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-[#EBF2EA]/80 border border-[#8EB296]/60 rounded-2xl">
          {[
            { id: 'grass' as const, label: '🌿 绿草清风', desc: '感受自然之风' },
            { id: 'bear' as const, label: '🐻 呼吸小熊', desc: '肚皮鼓鼓小熊' },
            { id: 'balloon' as const, label: '🎈 飞翔气球', desc: '慢慢膨胀缩放' }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => {
                sounds.playWoodLatch?.();
                setTheme(item.id);
              }}
              aria-pressed={theme === item.id}
              aria-label={`切换呼吸引导主题为：${item.label}，${item.desc}${theme === item.id ? '（当前正在使用）' : ''}`}
              className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] py-2 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                theme === item.id
                  ? 'bg-[#FAF7F0] text-[#254A33] border border-[#8EB296] ring-2 ring-[#8EB296]/45'
                  : 'text-[#5B5248] hover:text-[#2A2622] hover:bg-[#FAF7F0]/60'
              }`}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Central Animated Breathing Rhythm Display inside Twilight Pond Bowl 3D Stage */}
        <div
          ref={pondStageRef}
          data-testid="calm-twilight-pond-stage"
          data-3d-stage="true"
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          onPointerDown={updatePondPointer}
          onPointerMove={updatePondPointer}
          onPointerUp={resetPondPointer}
          onPointerCancel={resetPondPointer}
          onPointerLeave={resetPondPointer}
          className="qy-3d-diorama-stage touch-pan-y qy-glass-wood border-1.5 border-[#8EB296]/75 rounded-[28px] p-5 sm:p-7 text-center relative overflow-hidden"
        >
          <div
            className="qy-3d-diorama-plane relative space-y-5"
            style={
              reducedMotion
                ? undefined
                : {
                    transform: `rotateX(${pondTilt.x}deg) rotateY(${pondTilt.y}deg)`,
                  }
            }
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              <div
                aria-hidden="true"
                className="qy-3d-specular"
                style={
                  {
                    '--qy-specular-x': `${pondSpecular.x}%`,
                    '--qy-specular-y': `${pondSpecular.y}%`,
                    opacity: reducedMotion || !pondSpecular.active ? 0 : 1,
                  } as React.CSSProperties
                }
              />
            </div>

            {/* Pause / Play Control */}
            <button
              onClick={() => {
                sounds.playClick();
                setIsPaused(!isPaused);
              }}
              className="qy-3d-clay-pill absolute top-0 right-0 min-h-[56px] min-w-[56px] px-3.5 py-2 rounded-xl border border-[#8EB296] bg-[#FAF7F0] text-[#254A33] text-xs font-black flex items-center justify-center gap-1.5 hover:bg-[#EBF2EA] cursor-pointer z-20"
              aria-pressed={isPaused}
              aria-label={isPaused ? '继续呼吸引导节律动画与声音' : '暂停呼吸引导节律动画与声音'}
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              <span>{isPaused ? '继续' : '暂停'}</span>
            </button>

            {/* 3D Organic Tactile Breathing Sphere + Concentric 3D Water-Ripple Depth Rings + Rhythm Bar */}
            <div className="qy-3d-midground py-2 space-y-3 relative">
              <div
                data-testid="calm-pond-water-ripples"
                className="relative flex items-center justify-center"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full border border-[#8EB296]/45 transition-transform duration-[3600ms] ease-in-out motion-reduce:transition-none ${
                    !isPaused && (phase === 'inhale' || phase === 'hold')
                      ? 'scale-105 opacity-75'
                      : 'scale-92 opacity-40'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-64 h-64 sm:w-72 sm:h-72 rounded-full border border-dashed border-[#8AAEC3]/55 transition-transform duration-[3600ms] ease-in-out motion-reduce:transition-none ${
                    !isPaused && (phase === 'inhale' || phase === 'hold')
                      ? 'scale-108 opacity-80'
                      : 'scale-90 opacity-45'
                  }`}
                />
                <div data-no-stage-tilt="true" className="relative z-10">
                  <Organic3DBreathingSphere phase={phase} theme={theme} isPaused={isPaused} />
                </div>
              </div>
              <div
                data-testid="calm-breathing-rhythm-bar"
                aria-hidden="true"
                className="max-w-xs mx-auto grid grid-cols-4 gap-1.5 px-2"
              >
                {([
                  { key: 'inhale', label: '吸气' },
                  { key: 'hold', label: '停住' },
                  { key: 'exhale', label: '呼气' },
                  { key: 'rest', label: '休息' },
                ] as const).map((stepItem) => {
                  const isActiveStep = !isPaused && phase === stepItem.key;
                  return (
                    <div
                      key={stepItem.key}
                      className={`rounded-full py-1 px-2 text-xs font-black border transition-all motion-reduce:transition-none ${
                        isActiveStep
                          ? 'bg-[#3B6E4C] text-[#FAF7F0] border-[#254A33] shadow-2xs'
                          : 'bg-[#FAF7F0]/80 text-[#5B5248] border-[#8EB296]/50'
                      }`}
                    >
                      {stepItem.label}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Readable Phase Text Instruction with aria-live */}
            <div className="qy-3d-foreground space-y-1.5">
              <h3 className="text-lg sm:text-xl font-black text-[#254A33] flex items-center justify-center gap-2">
                <span aria-live="polite" aria-atomic="true">{getPhaseText()}</span>
                <button
                  onClick={() => handleSpeakGuidance(getPhaseText())}
                  className="qy-3d-clay-pill min-w-[56px] min-h-[56px] p-2 bg-[#FAF7F0] text-[#3B6E4C] hover:bg-[#EBF2EA] flex items-center justify-center rounded-xl cursor-pointer"
                  aria-label={`通过语音朗读当前呼吸引导提示：${getPhaseText()}`}
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              </h3>
              <p className="text-xs sm:text-sm text-[#5B5248] font-medium">
                不用跟别人比速度，跟着你舒服的节奏慢慢呼吸就好
              </p>
            </div>
          </div>
        </div>

        {/* Rainbow Wooden Pinwheel Breath Toy */}
        <div
          data-testid="calm-pinwheel-toy"
          data-spin-step={pinwheelSpinCount}
          className="qy-glass-wood qy-3d-book-stack border border-[#8EB296]/75 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-18 h-18 rounded-2xl border flex items-center justify-center p-2 shrink-0 transition-colors motion-reduce:transition-none ${
                pinwheelSpinCount > 0
                  ? 'bg-[#F8F0DF] border-[#CFA66B] ring-2 ring-[#CFA66B]/45'
                  : 'bg-[#FAF7F0] border-[#8EB296]/70'
              }`}
            >
              <img
                src="/visual-v2/storybook-v4/props/calm_rainbow_pinwheel.webp"
                alt="七彩木柄吹气小风车"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackApplied === 'true') return;
                  img.dataset.fallbackApplied = 'true';
                  img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                }}
                style={reducedMotion ? undefined : { transform: `rotate(${pinwheelSpinCount * 144}deg)` }}
                className="qy-3d-standee w-14 h-14 object-contain transition-transform duration-1000 ease-out motion-reduce:transition-none"
              />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-black text-[#254A33] flex items-center gap-1.5">
                <Wind className="w-4 h-4 text-[#3B6E4C] shrink-0" />
                <span>七彩木柄吹气小风车</span>
              </h4>
              <p className="text-xs sm:text-sm text-[#5B5248] mt-0.5 leading-relaxed">
                {pinwheelSpinCount > 0
                  ? '微风拂过木柄风车，把身体里紧绷的气息慢慢吹散啦。'
                  : '嘴巴嘟成小圆圈，像吹蒲公英一样轻轻吹一口长气试试看'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="calm-pinwheel-blow-btn"
            aria-label="轻轻吹一口气转风车，跟随呼气让七彩木柄小风车柔和转动"
            onClick={() => {
              sounds.playPinwheelSpin?.();
              setPinwheelSpinCount((prev) => prev + 1);
              handleSpeakGuidance('呼——轻轻吹一口长长的气，七彩小风车带着烦恼慢慢转起来啦。');
            }}
            className="qy-3d-wood-tile min-h-[56px] min-w-[56px] px-4 py-3 rounded-2xl bg-[#EBF2EA] hover:bg-[#DCEBD9] border-1.5 border-[#8EB296] text-[#254A33] font-black text-xs sm:text-sm cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
          >
            <Wind className="w-4 h-4 shrink-0" />
            <span>轻轻吹一口气转风车</span>
          </button>
        </div>

        {/* Sensory Grounding Task Option (3 Watercolor Grounding Pebbles) */}
        <div className="qy-glass-wood qy-3d-book-stack border border-[#8EB296]/70 rounded-2xl p-4 sm:p-5 space-y-3">
          <h4 className="text-sm font-black text-[#254A33] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C2813B]" />
            <span>三色水彩鹅卵石：找一找身边的颜色</span>
          </h4>
          <p className="text-xs text-[#5B5248]">
            当脑袋里的事情转个不停时，把眼睛看向你现在的房间：
          </p>
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <button
              onClick={() => {
                sounds.playBell();
                sounds.playWaterSplash?.();
                setGroundingColors(prev => ({ ...prev, red: !prev.red }));
              }}
              aria-pressed={groundingColors.red}
              aria-label={groundingColors.red ? '红色物品感知练习：已标记找到红色的东西，点击可取消' : '红色物品感知练习：请在周围房间里找到一件红色的东西，找到后点击'}
              className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] p-2.5 rounded-[20px] border-1.5 font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                groundingColors.red
                  ? 'bg-[#F6ECE8] border-[#C98E80] text-[#6D342B] ring-2 ring-[#C98E80]/55'
                  : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#F6ECE8]/70'
              }`}
            >
              <svg viewBox="0 0 28 24" aria-hidden="true" className="w-7 h-6 shrink-0">
                <path
                  d="M 5 14 C 3 8 8 4 15 4 C 22 4 25 9 24 15 C 23 20 17 21 11 20 C 7 20 6 18 5 14 Z"
                  fill={groundingColors.red ? '#C96A5B' : '#E7A99F'}
                  stroke="#8E4337"
                  strokeWidth="1.4"
                />
                <ellipse cx="11" cy="9" rx="3.2" ry="1.5" transform="rotate(-18 11 9)" fill="#FAF7F0" opacity="0.65" />
                {groundingColors.red ? (
                  <path d="M 10 13 L 13 16 L 19 10" fill="none" stroke="#FAF7F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
              </svg>
              <span>{groundingColors.red ? '找到了红色 ✓' : '找红色'}</span>
            </button>

            <button
              onClick={() => {
                sounds.playBell();
                sounds.playWaterSplash?.();
                setGroundingColors(prev => ({ ...prev, yellow: !prev.yellow }));
              }}
              aria-pressed={groundingColors.yellow}
              aria-label={groundingColors.yellow ? '黄色物品感知练习：已标记找到黄色的东西，点击可取消' : '黄色物品感知练习：请在周围房间里找到一件黄色的东西，找到后点击'}
              className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] p-2.5 rounded-[20px] border-1.5 font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                groundingColors.yellow
                  ? 'bg-[#F8F0DF] border-[#CFA66B] text-[#5A3F1B] ring-2 ring-[#CFA66B]/55'
                  : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#F8F0DF]/70'
              }`}
            >
              <svg viewBox="0 0 28 24" aria-hidden="true" className="w-7 h-6 shrink-0">
                <path
                  d="M 4 13 C 4 7 10 3 16 4 C 22 5 26 10 23 16 C 20 21 12 21 8 19 C 5 18 4 16 4 13 Z"
                  fill={groundingColors.yellow ? '#D59C4B' : '#EDD098'}
                  stroke="#8C6239"
                  strokeWidth="1.4"
                />
                <ellipse cx="11" cy="8.5" rx="3" ry="1.4" transform="rotate(-12 11 8.5)" fill="#FAF7F0" opacity="0.68" />
                {groundingColors.yellow ? (
                  <path d="M 10 13 L 13 16 L 19 10" fill="none" stroke="#FAF7F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
              </svg>
              <span>{groundingColors.yellow ? '找到了黄色 ✓' : '找黄色'}</span>
            </button>

            <button
              onClick={() => {
                sounds.playBell();
                sounds.playWaterSplash?.();
                setGroundingColors(prev => ({ ...prev, blue: !prev.blue }));
              }}
              aria-pressed={groundingColors.blue}
              aria-label={groundingColors.blue ? '蓝色物品感知练习：已标记找到蓝色的东西，点击可取消' : '蓝色物品感知练习：请在周围房间里找到一件蓝色的东西，找到后点击'}
              className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] p-2.5 rounded-[20px] border-1.5 font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                groundingColors.blue
                  ? 'bg-[#EAF1F5] border-[#8AAEC3] text-[#234358] ring-2 ring-[#8AAEC3]/55'
                  : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#EAF1F5]/70'
              }`}
            >
              <svg viewBox="0 0 28 24" aria-hidden="true" className="w-7 h-6 shrink-0">
                <path
                  d="M 4 14 C 3 9 8 4 14 4 C 21 4 25 8 24 14 C 23 19 18 21 12 20 C 7 19 5 18 4 14 Z"
                  fill={groundingColors.blue ? '#497B9B' : '#9DC0D4'}
                  stroke="#234358"
                  strokeWidth="1.4"
                />
                <ellipse cx="10.5" cy="8.8" rx="3.2" ry="1.4" transform="rotate(-16 10.5 8.8)" fill="#FAF7F0" opacity="0.65" />
                {groundingColors.blue ? (
                  <path d="M 10 13 L 13 16 L 19 10" fill="none" stroke="#FAF7F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
              </svg>
              <span>{groundingColors.blue ? '找到了蓝色 ✓' : '找蓝色'}</span>
            </button>
          </div>
          {/* Tactile 3-Pebble Balance Stack Feedback */}
          <div
            data-testid="calm-pebble-balance-stack"
            className="flex items-center justify-center gap-3 px-3 py-2 rounded-xl bg-[#FAF7F0] border border-[#CBBBA0]/65"
          >
            <svg viewBox="0 0 92 44" aria-hidden="true" className="w-22 h-10 shrink-0">
              <ellipse cx="46" cy="39" rx="34" ry="4" fill="#D9CFC0" />
              <ellipse
                cx="46"
                cy="33"
                rx="22"
                ry="6"
                fill={groundingColors.red ? '#C96A5B' : '#E7DCD0'}
                stroke="#8E4337"
                strokeWidth="1.2"
              />
              <ellipse
                cx="46"
                cy="22"
                rx="16"
                ry="5"
                fill={groundingColors.yellow ? '#D59C4B' : '#E7DCD0'}
                stroke="#8C6239"
                strokeWidth="1.2"
              />
              <ellipse
                cx="46"
                cy="12"
                rx="11"
                ry="4.2"
                fill={groundingColors.blue ? '#497B9B' : '#E7DCD0'}
                stroke="#234358"
                strokeWidth="1.2"
              />
            </svg>
            <span className="text-xs font-bold text-[#463E35]">
              {[groundingColors.red, groundingColors.yellow, groundingColors.blue].some(Boolean)
                ? '河岸小鹅卵石正一颗颗稳稳叠好，心也跟着慢慢落回地面。'
                : '每找到一种身边的颜色，河岸小石子就会稳稳叠上一颗'}
            </span>
          </div>
          {groundingColors.red && groundingColors.yellow && groundingColors.blue ? (
            <p
              role="status"
              data-testid="calm-three-pebbles-affirmation"
              className="text-xs sm:text-sm font-bold text-[#254A33] bg-[#EBF2EA]/85 border border-[#8EB296]/70 rounded-xl px-3 py-2 text-center"
            >
              🌿 三颗水彩小鹅卵石都安安静静躺在你手里啦，慢慢看看周围，这里很安全。
            </p>
          ) : null}
        </div>

        {/* Adult Co-Regulation / Co-Play Guidance Card */}
        <div className="qy-glass-wood border border-[#8EB296]/70 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-[#254A33] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#3B6E4C]" />
              <span>给身旁大人的共同调节卡（陪伴在场）</span>
            </h4>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowAdultTips(!showAdultTips);
              }}
              className="min-h-[56px] min-w-[56px] focus-visible:ring-4 text-xs text-[#254A33] font-black px-3.5 py-2 rounded-xl bg-[#EBF2EA]/80 hover:bg-[#DCEBD9] active:scale-[0.97] motion-reduce:active:scale-100 border border-[#8EB296]/60 transition-all cursor-pointer flex items-center"
              aria-expanded={showAdultTips}
              aria-label={showAdultTips ? '收起给身旁大人的共同调节卡陪伴建议' : '展开查看给身旁大人的共同调节卡陪伴建议'}
            >
              {showAdultTips ? '收起提示 ▲' : '查看陪伴建议 ▼'}
            </button>
          </div>

          {showAdultTips && (
            <div className="max-h-[40dvh] overflow-y-auto overscroll-contain space-y-2 pt-2 text-xs text-[#463E35] leading-relaxed border-t border-[#8EB296]/40">
              <div className="flex items-start gap-2">
                <span className="font-bold text-[#3B6E4C] shrink-0">• 触觉锚定：</span>
                <span>把温暖的手轻轻放在孩子的后背或肩膀上，感受规律的呼吸起伏，不催促。</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-[#3B6E4C] shrink-0">• 镜映肯定：</span>
                <span>温和地说：“家里的大人知道你现在不容易，我在这里陪着你，不用急着说话。”</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-[#3B6E4C] shrink-0">• 喝温水调节：</span>
                <span>递给孩子一小口温水，慢慢咽下，让身体像小树叶一样慢慢软下来。</span>
              </div>
              <p className="text-xs text-[#6C6359] font-medium italic pt-1">
                * 核心原则：不纠正、不评判、不抢答。允许孩子暂时不知道或沉默。
              </p>
            </div>
          )}
        </div>

        {/* Bottom Safety & Exit Action Buttons */}
        <div className="pt-2 border-t border-[#8EB296]/40 flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => {
              sounds.playWarmHug?.();
              requestHug();
              onClose();
            }}
            className="qy-3d-wood-tile flex-1 py-3.5 px-4 bg-linear-to-r from-[#BA685A] to-[#A65346] hover:brightness-105 text-[#FAF7F0] font-black rounded-2xl text-xs sm:text-sm border border-[#8E4337]/60 flex items-center justify-center gap-2 min-h-[56px] min-w-[56px] cursor-pointer"
            aria-label="按一下抱抱键，向身边的真人大人请求一个现实中的拥抱并关闭小空间"
          >
            <Heart className="w-5 h-5 fill-[#FAF7F0]" />
            <span>按一下抱抱键，要一个现实拥抱</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              if (onNavigateHome) {
                onNavigateHome();
              }
              onClose();
            }}
            className="qy-3d-clay-pill py-3.5 px-6 bg-[#FAF7F0] border-2 border-[#8EB296] text-[#254A33] hover:bg-[#EBF2EA] font-black rounded-2xl text-xs sm:text-sm flex items-center justify-center gap-2 min-h-[56px] min-w-[56px] cursor-pointer"
            aria-label="我已经感觉平静好点了，安全返回晴雨小岛主页"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>我感觉好点了，回小岛</span>
          </button>
        </div>

        </div>
      </div>
    </div>
  );
};
