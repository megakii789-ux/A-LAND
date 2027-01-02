import React, { useState, useEffect, useRef } from 'react';
import {
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudFog,
  Eye,
  Heart,
  Volume2,
  X,
  Sparkles,
  ArrowRight,
  Check,
  HelpCircle,
  Users
} from 'lucide-react';
import { WeatherType } from '../../types';
import type { AnimalCompanionId } from '../../domain/personalization';
import { useApp } from '../../context/AppContext';
import { sounds } from '../../utils/sound';
import { speechNarrator } from '../../utils/speech';
import { isHeavyWeather } from '../../domain/weather/soilWeatherContract';
import { LocationBadgeIllustration } from './StoryGrove/StoryIllustrations';
import { WeatherStationSceneArtV2, renderWeatherHotspotGrid } from '../../visual-v2/batch01/WeatherStationSceneArtV2';
import { companionAvatarUrl } from '../../visual-v2/AlandVisualAssets';
import { LANDMARK_PINYIN_LEXICON } from '../../domain/language/pinyinLexicon';
import {
  useModalReliability,
  renderStorybookPageFooter,
  DEFAULT_STORYBOOK_FALLBACK_PORTRAIT
} from '../common/StorybookPageDeck';
import { StorybookStageShell, CompanionStagePresence, useReducedMotionFlag } from '../common/StorybookStageShell';

interface Props {
  isOpen: boolean;
  onClose: (options?: { preserveSpeech?: boolean }) => void;
  onGoToCalm: () => void;
}

interface WeatherCardItem {
  type: WeatherType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  borderColor: string;
  childPhrase: string;
  intensityPrompt: string;
}

const WEATHERS: WeatherCardItem[] = [
  {
    type: 'sunny',
    label: '晴天',
    icon: Sun,
    color: 'text-[var(--qy-ochre-ink)]',
    bgColor: 'bg-[var(--qy-ochre-bg)]',
    borderColor: 'border-[var(--qy-ochre-border)]',
    childPhrase: '我现在像暖洋洋的太阳，亮堂堂的',
    intensityPrompt: '太阳照在身上：暖暖的，还是热腾腾的？'
  },
  {
    type: 'cloudy',
    label: '阴天',
    icon: Cloud,
    color: 'text-[var(--qy-pebble-ink)]',
    bgColor: 'bg-[var(--qy-pebble-bg)]',
    borderColor: 'border-[var(--qy-pebble-border)]',
    childPhrase: '我现在像慢慢飘的厚云，有一点点心事',
    intensityPrompt: '天上的云朵：是淡淡的一层，还是厚厚的？'
  },
  {
    type: 'rainy',
    label: '雨天',
    icon: CloudRain,
    color: 'text-[var(--qy-twilight-ink)]',
    bgColor: 'bg-[var(--qy-twilight-bg)]',
    borderColor: 'border-[var(--qy-twilight-border)]',
    childPhrase: '我现在像下雨天，眼眶或心里有点湿湿的',
    intensityPrompt: '现在的雨：是毛毛细雨，还是大水滴？'
  },
  {
    type: 'stormy',
    label: '雷雨',
    icon: CloudLightning,
    color: 'text-[var(--qy-moonlit-ink)]',
    bgColor: 'bg-[var(--qy-moonlit-bg)]',
    borderColor: 'border-[var(--qy-moonlit-border)]',
    childPhrase: '我现在像打雷闪电，肚子里有火或者好急好冲',
    intensityPrompt: '雷声的大小：是远远的轰隆，还是近近的巨响？'
  },
  {
    type: 'foggy',
    label: '雾天',
    icon: CloudFog,
    color: 'text-[var(--qy-moss-ink)]',
    bgColor: 'bg-[var(--qy-moss-bg)]',
    borderColor: 'border-[var(--qy-moss-border)]',
    childPhrase: '我现在像在一团雾里，懵懵的看不清',
    intensityPrompt: '周围的雾：是薄薄的一层，还是白茫茫的一片？'
  },
  {
    type: 'opt_out',
    label: '我不想选',
    icon: HelpCircle,
    color: 'text-[var(--qy-pebble-ink)]',
    bgColor: 'bg-[var(--qy-paper-cream-1)]',
    borderColor: 'border-[var(--qy-pebble-border)]',
    childPhrase: '我今天先不挑天气，先自己安安静静呆着',
    intensityPrompt: '没关系，不想选是完全被尊重的。'
  }
];

// 强度级别：3个定性档位，绝不显示 1/2/3/4/5 分数
const INTENSITY_LEVELS: Array<{
  value: number;
  label: string;
  iconVisual: string;
  description: string;
}> = [
  {
    value: 1,
    label: '轻微',
    iconVisual: '🌱',
    description: '一点点，像小微风轻轻吹'
  },
  {
    value: 3,
    label: '明显',
    iconVisual: '🌿',
    description: '很清楚，我明显感觉到'
  },
  {
    value: 5,
    label: '强烈',
    iconVisual: '🌳',
    description: '很大很冲，整个身体都能觉察'
  }
];

const BODY_PARTS = [
  { id: 'head', label: '头热热的' },
  { id: 'chest', label: '胸口堵堵的' },
  { id: 'tummy', label: '肚子紧紧的' },
  { id: 'hands', label: '小手抖抖的' },
  { id: 'relaxed', label: '全身松松的' }
];

const WEATHER_COMFORT_PROPS = [
  {
    id: 'cocoa',
    label: '暖暖热可可',
    emoji: '☕',
    comfortNote: '捧起暖暖热可可，手心和肚子都慢慢暖和起来啦。'
  },
  {
    id: 'blanket',
    label: '云朵软毛毯',
    emoji: '🧸',
    comfortNote: '裹上云朵软毛毯，身体像被轻轻抱住一样安心。'
  },
  {
    id: 'earmuffs',
    label: '安静听雨耳罩',
    emoji: '🎧',
    comfortNote: '戴上安静听雨耳罩，吵闹的声音变远了，心里静悄悄的。'
  }
] as const;

export const WeatherStationModal: React.FC<Props> = ({ isOpen, onClose, onGoToCalm }) => {
  const appState = useApp();
  const { todayWeather, saveTodayWeather } = appState;
  const companionId: AnimalCompanionId =
    (appState as unknown as { personalization?: { companionId?: AnimalCompanionId } })?.personalization?.companionId ??
    'guoguo_squirrel';
  const isReducedMotion = useReducedMotionFlag();

  const [step, setStep] = useState<'camera' | 'select' | 'heavyHolding'>('camera');
  const [selectedPrimary, setSelectedPrimary] = useState<WeatherType>(todayWeather?.primary || 'sunny');
  const [selectedSecondary, setSelectedSecondary] = useState<WeatherType | null>(todayWeather?.secondary || null);
  const [intensity, setIntensity] = useState<number>(todayWeather?.intensity || 3);
  const [bodySensations, setBodySensations] = useState<string[]>(todayWeather?.bodySensations || ['全身松松的']);
  const [allowDualWeather, setAllowDualWeather] = useState<boolean>(!!todayWeather?.secondary);
  const [calmCornerDeclined, setCalmCornerDeclined] = useState<boolean>(false);
  const [withAdultChosen, setWithAdultChosen] = useState<boolean>(false);
  const [selectedComfortPropId, setSelectedComfortPropId] = useState<string | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const speechSessionActiveRef = useRef(false);
  const lastSpokenRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const modalScrollRef = useRef<HTMLDivElement | null>(null);

  const stopSessionSpeech = () => {
    speechSessionActiveRef.current = false;
    // The narrator owns segment, karaoke and prosody timers; stop clears them all.
    speechNarrator.stop();
  };

  useEffect(() => {
    if (!isOpen) return;
    speechNarrator.stop();
    speechSessionActiveRef.current = true;
    return () => {
      // An explicit exit already released audio before the next scene started.
      if (speechSessionActiveRef.current) {
        speechSessionActiveRef.current = false;
        speechNarrator.stop();
      }
    };
  }, [isOpen]);

  const handleClose = () => {
    stopSessionSpeech();
    onClose();
  };

  useModalReliability({
    isOpen,
    onClose: handleClose,
    scrollRef: modalScrollRef,
    pageKey: step
  });

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const nextPrimary = todayWeather?.primary || 'sunny';
      const nextSecondary =
        nextPrimary !== 'opt_out' && todayWeather?.secondary &&
        todayWeather.secondary !== 'opt_out' && todayWeather.secondary !== nextPrimary
          ? todayWeather.secondary
          : null;
      setStep('camera');
      setCalmCornerDeclined(false);
      setWithAdultChosen(false);
      setSelectedComfortPropId(null);
      setSelectedPrimary(nextPrimary);
      setSelectedSecondary(nextSecondary);
      setAllowDualWeather(Boolean(nextSecondary));
      setIntensity(todayWeather?.intensity || 3);
      setBodySensations(todayWeather?.bodySensations || ['全身松松的']);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, todayWeather]);

  if (!isOpen) return null;

  const currentPrimaryConfig = WEATHERS.find(w => w.type === selectedPrimary) || WEATHERS[0];
  const activeSecondaryConfig =
    allowDualWeather &&
    selectedSecondary &&
    selectedSecondary !== 'opt_out' &&
    selectedSecondary !== selectedPrimary
      ? WEATHERS.find(w => w.type === selectedSecondary) || null
      : null;
  const hasSecondary = Boolean(activeSecondaryConfig);
  const activeComfortProp = WEATHER_COMFORT_PROPS.find(p => p.id === selectedComfortPropId) || null;

  const handleSpeak = (text: string) => {
    const now = Date.now();
    if (lastSpokenRef.current.text === text && now - lastSpokenRef.current.at < 350) {
      return;
    }
    lastSpokenRef.current = { text, at: now };
    speechNarrator.speak(text, undefined, undefined, { speakerId: companionId });
  };

  // “我不想选”完整路径处理
  const handleOptOutSubmit = () => {
    sounds.playClick();
    saveTodayWeather({
      primary: 'opt_out',
      secondary: null,
      intensity: 1,
      bodySensations: []
    });
    handleClose();
  };

  const handleFinishSelection = () => {
    if (selectedPrimary === 'opt_out') {
      handleOptOutSubmit();
      return;
    }

    const validSecondary =
      allowDualWeather && selectedSecondary && selectedSecondary !== 'opt_out' && selectedSecondary !== selectedPrimary
        ? selectedSecondary
        : null;

    saveTodayWeather({
      primary: selectedPrimary,
      secondary: validSecondary,
      intensity,
      bodySensations
    });

    const isHeavy = isHeavyWeather(
      selectedPrimary,
      intensity >= 4 ? 'intense' : intensity >= 2 ? 'medium' : 'gentle'
    );

    if (isHeavy) {
      setStep('heavyHolding');
      handleSpeak(
        selectedPrimary === 'stormy'
          ? '你现在像一团暴风雨。可以生气，可以大喊。我在这儿，我们一起等雷声停下来。'
          : '你现在像一场大雨。可以难过，可以哭一哭。我在这儿，我们一起等雨小一点。'
      );
    } else {
      sounds.playBell();
      handleClose();
    }
  };

  const toggleSensation = (label: string) => {
    sounds.playClick();
    setBodySensations(prev =>
      prev.includes(label) ? prev.filter(s => s !== label) : [...prev, label]
    );
  };

  // 孩子拒绝平静角时的处理：尊重拒绝，不反复循环推荐
  const handleDeclineCalmCorner = () => {
    sounds.playClick();
    setCalmCornerDeclined(true);
    handleClose();
  };

  const handleSelectAdultSupport = () => {
    sounds.playClick();
    setWithAdultChosen(true);
    speechNarrator.speak(
      '你真勇敢，愿意和大人在一起。去找身边的爸爸、妈妈或老师抱一抱吧。',
      undefined,
      undefined,
      { speakerId: companionId }
    );
  };

  const renderV2Stage = (showHotspots = true) => (
    <WeatherStationSceneArtV2
      step={step}
      selectedPrimary={selectedPrimary}
      selectedSecondary={selectedSecondary}
      allowDualWeather={allowDualWeather}
      intensity={intensity}
      bodySensations={bodySensations}
      showHotspots={showHotspots}
      onSelectPrimary={(weather) => {
        sounds.playClick();
        if (step === 'camera') {
          setStep('select');
        }
        setSelectedPrimary(weather);
        if (selectedSecondary === weather) {
          setSelectedSecondary(null);
        }
        const found = WEATHERS.find((w) => w.type === weather);
        if (found) {
          handleSpeak(found.childPhrase);
        }
      }}
      onToggleBodySensation={toggleSensation}
    />
  );

  const hasHead = bodySensations.includes('头热热的');
  const hasChest = bodySensations.includes('胸口堵堵的');
  const hasTummy = bodySensations.includes('肚子紧紧的');
  const hasHands = bodySensations.includes('小手抖抖的');
  const hasRelaxed = bodySensations.includes('全身松松的');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="情绪天气站"
      data-testid="v2-weather-station-modal"
      data-reduced-motion={isReducedMotion ? 'true' : 'false'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2622]/50 backdrop-blur-sm p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        className="qy-paper-cream qy-landscape-scroll-modal border-2 border-[#CBBBA0] rounded-[32px] max-w-3xl w-full shadow-2xl relative my-auto animate-in zoom-in-95 duration-200 text-[#2A2622] flex flex-col max-h-[92dvh] overflow-hidden"
      >
        <div
          data-testid="v2-weather-observatory-header"
          className="shrink-0 px-3.5 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#CBBBA0]/50"
        >
          <div className="qy-glass-wood px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-2xl border border-[#CFA66B]/80 shadow-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-xl bg-[#EAF1F5] border border-[#8AAEC3] p-1 shrink-0">
                  <LocationBadgeIllustration type="weather" className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    data-testid="v2-weather-header-pinyin"
                    className="text-xs font-bold text-[#6C6359] tracking-wide block leading-tight mb-0.5"
                  >
                    {LANDMARK_PINYIN_LEXICON.weather.pinyin}
                  </span>
                  <h2
                    data-testid="v2-weather-header-title"
                    className="text-[17px] sm:text-2xl font-black tracking-tight leading-snug text-[#2A2622]"
                  >
                    情绪天气站
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="v2-weather-header-audio-btn"
                  onClick={() =>
                    handleSpeak('挑选今天头顶的天气。晴、阴、雨、雷、雾，或者不想选，都可以。')
                  }
                  className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] rounded-2xl bg-[#F8F0DF] hover:bg-[#EFE0C3] border border-[#CFA66B] text-[#5A3F1B] flex items-center justify-center cursor-pointer shrink-0"
                  title="朗读情绪天气站介绍"
                  aria-label="朗读情绪天气站介绍"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  data-testid="v2-weather-header-close-btn"
                  onClick={handleClose}
                  className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] focus-visible:ring-4 focus-visible:ring-[#CBBBA0] rounded-2xl bg-[#FAF7F0] hover:bg-[#EFECE5] border border-[#CBBBA0] text-[#463E35] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="关闭天气站"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <p
              data-testid="v2-weather-header-subtitle"
              className="text-xs sm:text-sm text-[#6C6359] font-bold leading-snug"
            >
              每种天气都被欢迎 · 只选最像你现在的感觉
            </p>
          </div>
        </div>

        <div
          ref={modalScrollRef}
          className="qy-modal-scroll-body overscroll-contain flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 pb-6 space-y-3 sm:space-y-4"
        >

        <CompanionStagePresence
          sceneKey="weather_station"
          mood={step === 'heavyHolding' ? 'comforting' : step === 'select' ? 'listening' : 'idle'}
          compact
          bubbleText={
            step === 'heavyHolding'
              ? '天气有点大，不用急着动脑筋，我一直陪在你身边等云飘过。'
              : step === 'select'
                ? '今天心里的天气、风有多大、身体哪里有感觉，我们一起慢慢看。'
                : '我陪着你把小镜头升到云端，看看今天头顶飘着什么云朵。'
          }
          onReplaySpeech={() =>
            handleSpeak(
              step === 'heavyHolding'
                ? selectedPrimary === 'stormy'
                  ? '你现在像一团暴风雨。可以生气，可以大喊。我在这儿，我们一起等雷声停下来。'
                  : '你现在像一场大雨。可以难过，可以哭一哭。我在这儿，我们一起等雨小一点。'
                : '挑选今天头顶的天气。晴、阴、雨、雷、雾，或者不想选，都可以。'
            )
          }
        />

        {hasSecondary && activeSecondaryConfig ? (
          <div
            data-testid="weather-dual-sky-banner"
            className="px-4 py-2.5 rounded-2xl bg-linear-to-r from-[#F8F0DF] via-[#EAF1F5] to-[#EBF2EA] border border-[#8AAEC3]/80 flex items-center justify-between gap-2.5 shadow-2xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center -space-x-1.5 shrink-0">
                <span className="w-8 h-8 rounded-full bg-[#FAF7F0] border border-[#CFA66B] flex items-center justify-center">
                  <currentPrimaryConfig.icon className={`w-4 h-4 ${currentPrimaryConfig.color}`} />
                </span>
                <span className="w-8 h-8 rounded-full bg-[#FAF7F0] border border-[#8AAEC3] flex items-center justify-center">
                  <activeSecondaryConfig.icon className={`w-4 h-4 ${activeSecondaryConfig.color}`} />
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#234358] leading-snug">
                🌈 双色柔和天幕：头顶既有「{currentPrimaryConfig.label}」，也飘着一点「{activeSecondaryConfig.label}」，两种感觉可以一起被温柔接住。
              </p>
            </div>
          </div>
        ) : null}

        {/* STEP 1: 天上的眼睛看自己 */}
        {step === 'camera' && (
          <div className="text-center py-2 space-y-4">
            <StorybookStageShell
              testId="weather-camera-diorama-stage"
              backdropUrl="/visual-v2/scene-stage/scene_weather_station.webp"
              dioramaDepth="gentle"
              showSpecular={true}
              topBar={
                <div className="flex justify-center">
                  <div className="inline-flex items-center gap-2 bg-[#EAF1F5] text-[#234358] px-4 py-2 rounded-full text-sm sm:text-base font-black border border-[#8AAEC3]">
                    <Eye className="w-5 h-5 text-[#3A6D8C]" />
                    <span>云端望远镜 · 用天上的眼睛看自己</span>
                  </div>
                </div>
              }
            >
              <div className="space-y-4">
                {/* 2.5D Storybook Weather Observatory Stage */}
                {renderV2Stage()}

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 qy-glass-wood qy-3d-book-stack p-4 rounded-[26px] border border-[#8AAEC3]/70">
                  <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0 flex items-center justify-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-[#8AAEC3]/55"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2 rounded-full border border-[#CFA66B]/45"
                    />
                    <div className="relative w-30 h-30 sm:w-34 sm:h-34 bg-linear-to-b from-[#DCE8EE] via-[#FAF7F0] to-[#F8F0DF] rounded-full flex flex-col items-center justify-center shadow-inner border-4 border-[#FAF7F0] overflow-hidden ring-2 ring-[#8AAEC3]/40">
                      <div className={`qy-3d-standee ${isReducedMotion ? '' : 'animate-bounce duration-1000'}`}>
                        <currentPrimaryConfig.icon className={`w-10 h-10 ${currentPrimaryConfig.color} drop-shadow-xs`} />
                      </div>
                      <div className="qy-3d-standee mt-1 flex items-center justify-center">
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
                          className="w-12 h-12 rounded-full object-contain bg-[#FAF7F0]/90 border border-[#CBBBA0]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-center sm:text-left space-y-1.5 max-w-md">
                    <p className="text-base sm:text-lg font-black text-[#2A2622] leading-relaxed">
                      “把小镜头升到云端：能看见小小的自己，头顶飘着今天的云朵。”
                    </p>
                    <p className="text-xs sm:text-sm text-[#234358] font-bold">
                      天气会变，云会飘走。情绪只是此刻的天气，你永远是你。
                    </p>
                  </div>
                </div>
              </div>
            </StorybookStageShell>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <button
                onClick={() => {
                  sounds.playWoodLatch?.();
                  setStep('select');
                }}
                className="qy-3d-wood-tile w-full sm:w-auto min-h-[64px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#8AAEC3] px-8 py-4 bg-[#3A6D8C] hover:bg-[#2F5A74] text-[#FAF7F0] font-black rounded-2xl text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
                aria-label="看今天头顶的天气"
              >
                <span>看今天头顶的天气</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                onClick={handleOptOutSubmit}
                className="qy-3d-clay-pill w-full sm:w-auto min-h-[56px] min-w-[56px] px-6 py-3 bg-[#EFECE5] hover:bg-[#E4DFD4] text-[#463E35] border border-[#B5AA99] font-bold rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                aria-label="我不想选，直接回小岛"
              >
                <span>我今天不想选</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: 选天气与感受 */}
        {step === 'select' && (
          <div className="space-y-5">
            <StorybookStageShell
              testId="weather-select-diorama-stage"
              backdropUrl="/visual-v2/scene-stage/scene_weather_station.webp"
              dioramaDepth="gentle"
              showSpecular={true}
              topBar={
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black text-[#2A2622] flex items-center gap-2">
                      <span>窗外云朵 · 挑选今天的天气</span>
                      <button
                        onClick={() => handleSpeak("挑选今天头顶的天气。晴、阴、雨、雷、雾，或者不想选，都可以。")}
                        className="qy-3d-clay-pill w-14 h-14 min-w-[56px] min-h-[56px] rounded-xl bg-[#FAF7F0] hover:bg-[#EAF1F5] text-[#234358] flex items-center justify-center cursor-pointer"
                        title="朗读提示"
                        aria-label="朗读提示"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </h3>
                    <p className="text-sm sm:text-base text-[#5B5248] font-medium">每种天气都很好，没有对错，只选最像你的感觉</p>
                  </div>

                  <button
                    onClick={() => setStep('camera')}
                    className="qy-3d-clay-pill text-xs sm:text-sm text-[#234358] hover:bg-[#DCE8EE] flex items-center gap-1.5 bg-[#EAF1F5] border border-[#8AAEC3]/70 px-3.5 py-2.5 rounded-xl font-bold min-h-[56px] min-w-[56px] cursor-pointer shrink-0"
                    aria-label="返回天上的眼睛"
                  >
                    <Eye className="w-4 h-4" />
                    <span>天上的眼睛</span>
                  </button>
                </div>
              }
            >
              {/* 6 个天气选项 (动态观象台窗景) */}
              <div className="space-y-3">
                {renderV2Stage(false)}
                {renderWeatherHotspotGrid(
                  selectedPrimary,
                  (weather) => {
                    sounds.playClick();
                    setSelectedPrimary(weather);
                    if (selectedSecondary === weather) {
                      setSelectedSecondary(null);
                    }
                    const found = WEATHERS.find((cfg) => cfg.type === weather);
                    if (found) {
                      handleSpeak(found.childPhrase);
                    }
                  },
                  'h-14'
                )}

                {/* 儿童句子卡片 */}
                <div className="p-3.5 qy-glass-wood qy-3d-book-stack border border-[#CFA66B]/80 rounded-2xl flex items-center justify-between gap-2">
                  <span className="text-sm sm:text-base text-[#2A2622] font-black">
                    “{currentPrimaryConfig.childPhrase}”
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSpeak(currentPrimaryConfig.childPhrase)}
                    className="qy-3d-clay-pill text-[#5A3F1B] p-2 bg-[#FAF7F0] hover:bg-[#F8F0DF] rounded-xl min-w-[56px] min-h-[56px] flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="朗读天气句子"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </StorybookStageShell>

            {/* 如果选了“我不想选”，直接提供轻柔确认退出按钮 */}
            {selectedPrimary === 'opt_out' ? (
              <div className="qy-glass-wood qy-3d-book-stack p-5 rounded-2xl border border-[#B5AA99] text-center space-y-3">
                <p className="text-base font-bold text-[#463E35]">
                  今天不想选天气，完全没关系。你随时可以去任何地方玩。
                </p>
                <button
                  onClick={handleOptOutSubmit}
                  className="qy-3d-wood-tile min-h-[64px] min-w-[56px] w-full py-4 bg-[#463E35] hover:bg-[#2A2622] text-[#FAF7F0] font-black rounded-2xl text-lg flex items-center justify-center gap-2 cursor-pointer"
                  aria-label="确认完成，回小岛"
                >
                  <Check className="w-6 h-6" />
                  好啦，回小岛玩去
                </button>
              </div>
            ) : (
              <>
                {/* 双重天气支持 */}
                <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#8AAEC3]/70">
                  <label className="flex items-center justify-between cursor-pointer min-h-[56px] gap-3">
                    <span className="text-sm sm:text-base font-bold text-[#2A2622]">
                      🌈 两种天气也能一起在（例如：又有点高兴，又有点想念）
                    </span>
                    <input
                      type="checkbox"
                      checked={allowDualWeather}
                      onChange={(e) => {
                        sounds.playClick();
                        setAllowDualWeather(e.target.checked);
                        if (!e.target.checked) setSelectedSecondary(null);
                      }}
                      className="w-6 h-6 rounded-md text-[#3A6D8C] focus:ring-[#3A6D8C] cursor-pointer shrink-0"
                      aria-label="勾选是否有两种天气同时存在"
                    />
                  </label>

                  {allowDualWeather && (
                    <div className="mt-3 pt-3 border-t border-[#CBBBA0]/50 grid grid-cols-4 gap-2">
                      {WEATHERS.filter(w => w.type !== 'opt_out' && w.type !== selectedPrimary).map((w) => {
                        const Icon = w.icon;
                        const isSec = selectedSecondary === w.type;
                        return (
                          <button
                            key={w.type}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setSelectedSecondary(w.type);
                            }}
                            className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#3A6D8C] p-2 rounded-xl flex flex-col items-center justify-center border-2 text-sm cursor-pointer ${
                              isSec ? 'bg-[#EAF1F5] border-[#3A6D8C] font-black text-[#234358] ring-2 ring-[#8AAEC3]/55' : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#F3EFE8]'
                            }`}
                            aria-label={`第二种天气：${w.label}`}
                          >
                            <Icon className={`w-5 h-5 ${w.color}`} />
                            <span className="text-xs font-bold mt-0.5">{w.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 风铃强度（定性表达，绝不展示数字分数） */}
                <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#CFA66B]/70 space-y-2.5">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const next = intensity >= 5 ? 1 : intensity + 1;
                          sounds.playBell();
                          setIntensity(next);
                        }}
                        aria-label="拨动心情风铃，切换风力大小"
                        className="qy-3d-wood-tile w-14 h-14 min-w-[56px] min-h-[56px] rounded-2xl bg-[#FAF7F0] border border-[#CFA66B]/80 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <svg
                          viewBox="0 0 64 64"
                          data-testid="weather-wind-chime-svg"
                          className="w-11 h-11 overflow-visible"
                        >
                          <path d="M 10 12 Q 32 6 54 12" stroke="#8C6239" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                          <circle cx="32" cy="9" r="3.5" fill="#CFA66B" stroke="#7B562E" strokeWidth="1.5" />
                          <g
                            style={{
                              transformOrigin: '32px 12px',
                              transform: isReducedMotion ? undefined : `rotate(${(intensity - 1) * 3.5}deg)`,
                              transition: isReducedMotion
                                ? 'none'
                                : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                          >
                            <line x1="20" y1="12" x2="20" y2="42" stroke="#9A7B5C" strokeWidth="1.5" />
                            <rect
                              x="16"
                              y="20"
                              width="8"
                              height={16 + intensity * 1.5}
                              rx="4"
                              fill={intensity >= 1 ? '#DFB468' : '#EFECE5'}
                              stroke="#8C6239"
                              strokeWidth="1.4"
                            />
                            <line x1="32" y1="10" x2="32" y2="48" stroke="#9A7B5C" strokeWidth="1.5" />
                            <rect
                              x="27.5"
                              y="18"
                              width="9"
                              height={20 + intensity * 2}
                              rx="4.5"
                              fill={intensity >= 3 ? '#7EA6BF' : '#C8D8E2'}
                              stroke="#3A6D8C"
                              strokeWidth="1.4"
                            />
                            <line x1="44" y1="12" x2="44" y2="40" stroke="#9A7B5C" strokeWidth="1.5" />
                            <rect
                              x="40"
                              y="21"
                              width="8"
                              height={15 + intensity * 1.5}
                              rx="4"
                              fill={intensity >= 4 ? '#E28A7C' : '#E7D8C5'}
                              stroke="#8E4E43"
                              strokeWidth="1.4"
                            />
                            <circle cx="32" cy={46 + intensity} r="4.5" fill="#E9A497" stroke="#8E4E43" strokeWidth="1.4" />
                          </g>
                        </svg>
                      </button>
                      <span className="text-sm font-black text-[#5A3F1B]">
                        🎐 风铃摆动 · 这个感觉大不大？
                      </span>
                    </div>
                    <span className="text-xs text-[#234358] font-bold">
                      {currentPrimaryConfig.intensityPrompt}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {INTENSITY_LEVELS.map((lvl) => {
                      const isSelected = intensity === lvl.value;
                      return (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() => {
                            sounds.playWoodLatch?.();
                            setIntensity(lvl.value);
                          }}
                          className={`qy-3d-wood-tile min-h-[64px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#3A6D8C] p-3 rounded-2xl text-left border-2 flex flex-col justify-between cursor-pointer ${
                            isSelected
                              ? 'bg-[#EAF1F5] border-[#3A6D8C] ring-2 ring-[#8AAEC3]/65'
                              : 'bg-[#FAF7F0] border-[#CBBBA0] hover:border-[#9A7B5C]'
                          }`}
                          aria-label={`感觉程度：${lvl.label}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-base font-black text-[#2A2622]">
                              {lvl.iconVisual} {lvl.label}
                            </span>
                            {isSelected && <span className="text-[#234358] text-xs font-bold">✓</span>}
                          </div>
                          <span className="text-xs text-[#5B5248] mt-1 font-medium leading-snug">
                            {lvl.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 身体感觉互动棉布偶 */}
                <div className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#CBBBA0]/80 space-y-3">
                  <span className="text-sm font-black text-[#2A2622] block">
                    ✨ 身体小地图 · 点一点软棉布偶或按钮，看看感觉停在哪里？
                  </span>
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div
                      className="relative w-52 h-60 rounded-2xl bg-[#FAF7F0] border border-[#CBBBA0]/75 p-2 flex items-center justify-center shrink-0 shadow-inner overflow-hidden"
                    >
                      <img
                        src="/visual-v2/storybook-v5/props/weather_body_map_plush_doll.webp"
                        alt="身体感受软棉小布偶"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied === 'true') return;
                          img.dataset.fallbackApplied = 'true';
                          img.src = DEFAULT_STORYBOOK_FALLBACK_PORTRAIT;
                        }}
                        className="w-full h-full object-contain pointer-events-none select-none"
                      />
                      <svg
                        viewBox="0 0 100 120"
                        data-testid="weather-body-map-svg"
                        role="group"
                        aria-label="身体感受互动小地图"
                        className="absolute inset-0 w-full h-full overflow-visible"
                      >
                        <g
                          role="button"
                          tabIndex={0}
                          aria-pressed={hasRelaxed}
                          aria-label="点击身体光环：全身松松的"
                          data-testid="weather-body-hotspot-relaxed"
                          onClick={() => toggleSensation('全身松松的')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSensation('全身松松的');
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <ellipse
                            cx="50"
                            cy="60"
                            rx="44"
                            ry="53"
                            fill={hasRelaxed ? 'rgba(235, 242, 234, 0.28)' : 'transparent'}
                            stroke={hasRelaxed ? '#688E70' : '#D9CFC0'}
                            strokeWidth={hasRelaxed ? 2.6 : 1.2}
                            strokeDasharray="4 3"
                          />
                        </g>
                        <g
                          role="button"
                          tabIndex={0}
                          aria-pressed={hasHead}
                          aria-label="点击头部区域：头热热的"
                          data-testid="weather-body-hotspot-head"
                          onClick={() => toggleSensation('头热热的')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSensation('头热热的');
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <circle
                            cx="50"
                            cy="27"
                            r="16"
                            fill={hasHead ? 'rgba(240, 213, 155, 0.55)' : 'rgba(250, 247, 240, 0.08)'}
                            stroke={hasHead ? '#C2813B' : 'rgba(154, 123, 92, 0.45)'}
                            strokeDasharray={hasHead ? undefined : '3 2'}
                            strokeWidth={hasHead ? 2.6 : 1.4}
                          />
                        </g>
                        <g
                          role="button"
                          tabIndex={0}
                          aria-pressed={hasChest}
                          aria-label="点击胸口区域：胸口堵堵的"
                          data-testid="weather-body-hotspot-chest"
                          onClick={() => toggleSensation('胸口堵堵的')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSensation('胸口堵堵的');
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <circle
                            cx="50"
                            cy="56"
                            r="18"
                            fill="transparent"
                            pointerEvents="all"
                          />
                          <circle
                            cx="50"
                            cy="56"
                            r="14"
                            fill={hasChest ? 'rgba(233, 164, 151, 0.55)' : 'rgba(250, 247, 240, 0.08)'}
                            stroke={hasChest ? '#B85F52' : 'rgba(184, 95, 82, 0.4)'}
                            strokeDasharray={hasChest ? undefined : '3 2'}
                            strokeWidth={hasChest ? 2.4 : 1.3}
                          />
                        </g>
                        <g
                          role="button"
                          tabIndex={0}
                          aria-pressed={hasTummy}
                          aria-label="点击肚子区域：肚子紧紧的"
                          data-testid="weather-body-hotspot-tummy"
                          onClick={() => toggleSensation('肚子紧紧的')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSensation('肚子紧紧的');
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <ellipse
                            cx="50"
                            cy="78"
                            rx="19"
                            ry="17"
                            fill="transparent"
                            pointerEvents="all"
                          />
                          <ellipse
                            cx="50"
                            cy="78"
                            rx="15"
                            ry="13"
                            fill={hasTummy ? 'rgba(207, 166, 107, 0.55)' : 'rgba(250, 247, 240, 0.08)'}
                            stroke={hasTummy ? '#8C6239' : 'rgba(140, 98, 57, 0.4)'}
                            strokeDasharray={hasTummy ? undefined : '3 2'}
                            strokeWidth={hasTummy ? 2.4 : 1.3}
                          />
                        </g>
                        <g
                          role="button"
                          tabIndex={0}
                          aria-pressed={hasHands}
                          aria-label="点击小手区域：小手抖抖的"
                          data-testid="weather-body-hotspot-hands"
                          onClick={() => toggleSensation('小手抖抖的')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleSensation('小手抖抖的');
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <circle
                            cx="18"
                            cy="68"
                            r="18"
                            fill="transparent"
                            pointerEvents="all"
                          />
                          <circle
                            cx="82"
                            cy="68"
                            r="18"
                            fill="transparent"
                            pointerEvents="all"
                          />
                          <circle
                            cx="18"
                            cy="68"
                            r="14"
                            fill={hasHands ? 'rgba(216, 232, 241, 0.6)' : 'rgba(250, 247, 240, 0.08)'}
                            stroke={hasHands ? '#3A6D8C' : 'rgba(58, 109, 140, 0.4)'}
                            strokeDasharray={hasHands ? undefined : '3 2'}
                            strokeWidth={hasHands ? 2.2 : 1.3}
                          />
                          <circle
                            cx="82"
                            cy="68"
                            r="14"
                            fill={hasHands ? 'rgba(216, 232, 241, 0.6)' : 'rgba(250, 247, 240, 0.08)'}
                            stroke={hasHands ? '#3A6D8C' : 'rgba(58, 109, 140, 0.4)'}
                            strokeDasharray={hasHands ? undefined : '3 2'}
                            strokeWidth={hasHands ? 2.2 : 1.3}
                          />
                        </g>
                      </svg>
                    </div>
                    <div className="flex flex-wrap gap-2 flex-1">
                      {BODY_PARTS.map((bp) => {
                        const active = bodySensations.includes(bp.label);
                        return (
                          <button
                            key={bp.id}
                            type="button"
                            onClick={() => toggleSensation(bp.label)}
                            className={`qy-3d-clay-pill min-h-[56px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#CFA66B] px-4 py-3 rounded-2xl text-sm sm:text-base font-bold border-2 cursor-pointer ${
                              active
                                ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] ring-2 ring-[#F0D59B]/65'
                                : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#EFECE5]'
                            }`}
                            aria-label={`身体感觉：${bp.label}`}
                          >
                            {active ? '✓ ' : ''}{bp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 身体暖心安抚小物托盘 */}
                <div
                  data-testid="weather-comfort-prop-bar"
                  className="qy-glass-wood qy-3d-book-stack p-4 rounded-2xl border border-[#CFA66B]/80 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-black text-[#2A2622]">
                      🫖 身体暖心安抚小物 · 挑一件陪身体歇一歇
                    </span>
                    <span className="text-xs font-bold text-[#6C6359]">
                      可选可不选 · 没有对错
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {WEATHER_COMFORT_PROPS.map((prop) => {
                      const isPicked = selectedComfortPropId === prop.id;
                      return (
                        <button
                          key={prop.id}
                          type="button"
                          data-testid={`weather-comfort-prop-${prop.id}`}
                          aria-pressed={isPicked}
                          aria-label={`暖心安抚小物：${prop.label}`}
                          onClick={() => {
                            sounds.playWarmBloom?.();
                            setSelectedComfortPropId(prop.id);
                            handleSpeak(prop.comfortNote);
                          }}
                          className={`qy-3d-wood-tile min-h-[56px] min-w-[56px] px-3.5 py-2.5 rounded-2xl border-1.5 font-black text-sm flex items-center justify-center gap-2 cursor-pointer ${
                            isPicked
                              ? 'bg-[#F8F0DF] border-[#C2813B] text-[#5A3F1B] ring-2 ring-[#F0D59B]/65'
                              : 'bg-[#FAF7F0] border-[#CBBBA0] text-[#463E35] hover:bg-[#EFECE5]'
                          }`}
                        >
                          <span className="text-xl shrink-0">{prop.emoji}</span>
                          <span>{isPicked ? '✓ ' : ''}{prop.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {activeComfortProp ? (
                    <div
                      role="status"
                      data-testid="weather-comfort-prop-note"
                      className="p-3 rounded-xl bg-[#FAF7F0] border border-[#CFA66B]/75 text-xs sm:text-sm font-bold text-[#5A3F1B]"
                    >
                      💛 {activeComfortProp.comfortNote}
                    </div>
                  ) : null}
                </div>

                {/* 提交主行动按钮 >= 64px */}
                <div className="pt-1">
                  <button
                    onClick={handleFinishSelection}
                    className="qy-3d-wood-tile w-full min-h-[64px] min-w-[56px] focus-visible:ring-4 focus-visible:ring-[#8AAEC3] py-4 bg-[#3A6D8C] hover:bg-[#2F5A74] text-[#FAF7F0] font-black rounded-2xl text-lg flex items-center justify-center gap-2 cursor-pointer"
                    aria-label="记下今天的天气"
                  >
                    <Check className="w-6 h-6" />
                    记下今天的天气
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* STEP 3: 高负荷天气接住环节 (不推新重内容，提供和大人一起、平静角、自由退出) */}
        {step === 'heavyHolding' && (
          <div className="text-center py-4 space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#ECEFF6] border border-[#96A1C7] text-[#2C365C] flex items-center justify-center mx-auto shadow-inner">
              <CloudLightning className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-2xl font-black text-[#2A2622] mb-1">
                先停一停，我们在身边
              </h3>
              <p className="text-base text-[#5B5248] font-medium">天气有点大，现在不忙着动脑筋，感受第一</p>
            </div>

            {/* 接住三句（事实、许可、陪伴） */}
            <div className="qy-glass-wood qy-3d-book-stack bg-[#ECEFF6]/85 border border-[#96A1C7]/80 rounded-2xl p-4 text-left space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="text-lg">🌧️</span>
                <div>
                  <strong className="text-xs text-[#2C365C] block">说出事实 · 我们看见：</strong>
                  <p className="text-base text-[#2A2622] font-bold">
                    {selectedPrimary === 'stormy' ? '“你现在像一团暴风雷电，肚子里有火。”' : '“你现在像一场大雨，心里有点湿。”'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="text-lg">💚</span>
                <div>
                  <strong className="text-xs text-[#254A33] block">情绪许可 · 可以感受：</strong>
                  <p className="text-base text-[#2A2622] font-bold">
                    “可以难过，可以生气，可以大哭。所有的感受都可以有。”
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="text-lg">🤝</span>
                <div>
                  <strong className="text-xs text-[#5A3F1B] block">真实陪伴 · 等云飘过：</strong>
                  <p className="text-base text-[#2A2622] font-bold">
                    “我就在这儿陪着你，我们一起等云朵变轻、等雨小一点。”
                  </p>
                </div>
              </div>
            </div>

            {/* 高强度选项：和大人一起、平静角、以及安全退出 */}
            <div className="space-y-3 pt-1">
              {/* 选项 A: 和大人一起 */}
              <button
                type="button"
                onClick={handleSelectAdultSupport}
                className="qy-3d-wood-tile w-full min-h-[58px] min-w-[56px] py-3.5 px-4 bg-[#C2813B] hover:bg-[#AA6F2F] text-[#FAF7F0] font-black rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                aria-label="我想和大人在一起抱抱"
              >
                <Users className="w-5 h-5" />
                <span>找身边的大人抱一抱</span>
              </button>

              {withAdultChosen && (
                <div className="p-3 bg-[#F8F0DF] border border-[#CFA66B] rounded-xl text-[#5A3F1B] text-sm font-bold text-center">
                  ❤️ 已经准备好啦：把手伸给身边的大人，或者喊一声“我需要抱抱”
                </div>
              )}

              {/* 选项 B: 平静角深呼吸（若未拒绝则展示） */}
              {!calmCornerDeclined && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playBell();
                    stopSessionSpeech();
                    onGoToCalm();
                  }}
                  className="qy-3d-wood-tile w-full min-h-[58px] min-w-[56px] py-3.5 px-4 bg-[#3B6E4C] hover:bg-[#2E583C] text-[#FAF7F0] font-black rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer"
                  aria-label="去绿草平静角深呼吸"
                >
                  <Sparkles className="w-5 h-5 text-[#EBF2EA]" />
                  <span>去“绿草平静角”深呼吸放松</span>
                </button>
              )}

              {/* 选项 C: 拒绝平静角 / 自由留在小岛上（安全退出，不强迫） */}
              <button
                type="button"
                onClick={handleDeclineCalmCorner}
                className="qy-3d-clay-pill w-full min-h-[56px] min-w-[56px] py-3.5 px-4 bg-[#EFECE5] hover:bg-[#E4DFD4] text-[#463E35] border border-[#B5AA99] font-bold rounded-2xl text-base flex items-center justify-center cursor-pointer"
                aria-label="不去平静角，只想在小岛上玩轻巧的东西"
              >
                <span>我想留在小岛上玩轻松的（不去平静角）</span>
              </button>

              {/* 选项 D: 直接结束退出 */}
              <button
                type="button"
                onClick={handleClose}
                className="qy-3d-clay-pill w-full min-h-[56px] min-w-[56px] py-3 text-[#6C6359] hover:text-[#2A2622] text-sm font-bold cursor-pointer flex items-center justify-center rounded-2xl"
                aria-label="直接关闭"
              >
                记好了，先关掉天气站
              </button>
            </div>
          </div>
        )}

        {step !== 'heavyHolding' && (
          <div className="pt-1">
            {renderStorybookPageFooter({
              pageIndex: step === 'camera' ? 0 : 1,
              pageCount: 2,
              onPrev: () => {
                sounds.playClick();
                setStep('camera');
              },
              onNext: () => {
                sounds.playClick();
                setStep('select');
              },
              prevAriaLabel: '上一页 · 天气站',
              nextAriaLabel: '下一页 · 天气站',
              pageDotLabels: ['第 1 页：看看今天的天气', '第 2 页：你现在身体的感觉']
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
